import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { api, onRunnerEvent, shorten } from "../api";
import type { Message, RunnerEvent, Session, Settings, ToolRef } from "../types";
import { IconClose, IconRefresh, IconSend, IconStop, IconTerminal, IconTrash } from "./Icons";
import { ModelPicker } from "./ModelPicker";
import { SlashMenu } from "./SlashMenu";
import { applySlash, matchSlash, type SlashMatch } from "../slash";

interface ChatItem {
  role: "user" | "assistant" | "system" | "error";
  text: string;
  tools: ToolRef[];
  streaming?: boolean;
}

interface ChatDialogProps {
  session: Session;
  settings: Settings;
  running: boolean;
  initialMessage?: string;
  onClose: () => void;
  onSend: (text: string) => void;
  onStop: () => void;
  onOpenTerminal: () => void;
  onModelChange: (model: string) => void;
  onDelete: () => void;
}

const ROLE_LABEL: Record<string, string> = {
  user: "SEN",
  assistant: "CLAUDE",
  system: "SİSTEM",
  error: "HATA",
};

function RichText({ text, streaming }: { text: string; streaming?: boolean }) {
  const parts = (text || "").split("```");
  return (
    <div className="bubble-content">
      {parts.map((part, index) => {
        if (!part.trim()) return null;
        if (index % 2 === 1) {
          let body = part;
          const firstLine = part.split("\n")[0];
          if (firstLine.trim() && firstLine.trim().length < 20 && !firstLine.includes(" ")) {
            body = part.split("\n").slice(1).join("\n");
          }
          return (
            <pre className="code-block" key={index}>
              <code>{body.replace(/^\n+|\n+$/g, "")}</code>
            </pre>
          );
        }
        return (
          <p className="bubble-text" key={index}>
            {part.trim()}
          </p>
        );
      })}
      {streaming ? <span className="caret">▍</span> : null}
    </div>
  );
}

function toItems(messages: Message[]): ChatItem[] {
  return messages
    .filter((message) => message.role === "user" || message.role === "assistant" || message.role === "system")
    .map((message) => ({
      role: message.role,
      text: message.text,
      tools: message.tools || [],
    }));
}

function withStreaming(prev: ChatItem[], text: string): ChatItem[] {
  const next = [...prev];
  const last = next[next.length - 1];
  if (last && last.role === "assistant" && last.streaming) {
    next[next.length - 1] = { ...last, text };
  } else {
    next.push({ role: "assistant", text, tools: [], streaming: true });
  }
  return next;
}

function finalizeAssistant(prev: ChatItem[], text: string, tools?: ToolRef[]): ChatItem[] {
  const next = [...prev];
  const last = next[next.length - 1];
  if (last && last.role === "assistant" && last.streaming) {
    next[next.length - 1] = {
      ...last,
      text: text || last.text,
      tools: tools && tools.length ? tools : last.tools,
      streaming: false,
    };
    return next;
  }
  // `assistant` ve `result` olayları aynı metni taşıyabilir; tekrar balon açma.
  if (last && last.role === "assistant" && !last.streaming && text && last.text.trim() === text.trim()) {
    if (tools && tools.length) {
      next[next.length - 1] = { ...last, tools: tools.length ? tools : last.tools };
    }
    return next;
  }
  if (text || (tools && tools.length)) {
    next.push({ role: "assistant", text, tools: tools || [] });
  }
  return next;
}

export function ChatDialog({
  session,
  settings,
  running,
  initialMessage,
  onClose,
  onSend,
  onStop,
  onOpenTerminal,
  onModelChange,
  onDelete,
}: ChatDialogProps) {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [isRunning, setIsRunning] = useState(running);
  const [effectiveModel, setEffectiveModel] = useState(session.model);
  const [statusNote, setStatusNote] = useState("");
  const [slashIndex, setSlashIndex] = useState(0);
  const [slashHidden, setSlashHidden] = useState(false);
  const slashOpenRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const autoScroll = useRef(true);
  const sentInitial = useRef(false);
  const itemsRef = useRef<ChatItem[]>([]);

  itemsRef.current = items;

  const scrollToBottom = useCallback((force = false) => {
    const el = scrollRef.current;
    if (!el) return;
    if (force || autoScroll.current) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  }, []);

  const loadHistory = useCallback(
    (showSpinner = true) => {
      if (showSpinner) setLoading(true);
      api
        .loadHistory(session.id, session.cwd, settings)
        .then((messages) => {
          setItems(toItems(messages));
          setLoading(false);
          scrollToBottom(true);
        })
        .catch(() => setLoading(false));
    },
    [session.id, session.cwd, settings, scrollToBottom],
  );

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    setIsRunning(running);
  }, [running]);

  // Komut menüsü açıkken Esc yalnızca menüyü kapatsın.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (slashOpenRef.current) {
        setSlashHidden(true);
        event.preventDefault();
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // ------------------------------------------------------------------
  useEffect(() => {
    return onRunnerEvent((event: RunnerEvent) => {
      if (event.sessionId !== session.id) return;
      switch (event.kind) {
        case "started":
          setIsRunning(true);
          break;
        case "init":
          if (event.model) setEffectiveModel(event.model);
          break;
        case "delta":
          setItems((prev) => withStreaming(prev, event.text || ""));
          scrollToBottom();
          break;
        case "tool":
          setItems((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            const tool = { name: event.name || "araç", detail: event.detail || "" };
            if (last && last.role === "assistant" && last.streaming) {
              next[next.length - 1] = { ...last, tools: [...last.tools, tool] };
            } else {
              next.push({ role: "assistant", text: "", tools: [tool], streaming: true });
            }
            return next;
          });
          scrollToBottom();
          break;
        case "assistant":
          setItems((prev) => finalizeAssistant(prev, event.text || "", event.tools));
          scrollToBottom();
          break;
        case "result":
          setIsRunning(false);
          setStatusNote("");
          if (event.isError) {
            setItems((prev) => {
              const last = prev[prev.length - 1];
              const text = event.text || "Claude hata döndürdü.";
              // Aynı metin hem asistan hem hata olarak gelirse tekrar balon açma.
              if (last && last.role === "assistant" && last.text.trim() === text.trim()) {
                return [...prev.slice(0, -1), { ...last, role: "error" }];
              }
              return [...prev, { role: "error", text, tools: [] }];
            });
          } else {
            setItems((prev) => finalizeAssistant(prev, event.text || "", undefined));
          }
          scrollToBottom();
          break;
        case "error":
          setIsRunning(false);
          setItems((prev) => [...prev, { role: "error", text: event.text || "Bilinmeyen hata", tools: [] }]);
          scrollToBottom(true);
          break;
        case "stderr":
          if (event.text) setStatusNote(shorten(event.text, 160));
          break;
        case "exit":
          setIsRunning(false);
          if (event.code && event.code !== 0) {
            setStatusNote(`Claude süreci kapandı (kod ${event.code})`);
          }
          break;
        default:
          break;
      }
    });
  }, [session.id, scrollToBottom]);

  // ------------------------------------------------------------------
  const sendText = useCallback(
    (text: string) => {
      const value = text.trim();
      if (!value || isRunning) return;
      setDraft("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      setItems((prev) => [...prev, { role: "user", text: value, tools: [] }]);
      setIsRunning(true);
      scrollToBottom(true);
      onSend(value);
    },
    [isRunning, onSend, scrollToBottom],
  );

  useEffect(() => {
    if (!loading && initialMessage && !sentInitial.current) {
      sentInitial.current = true;
      sendText(initialMessage);
    }
  }, [loading, initialMessage, sendText]);

  const slashItems = useMemo(() => (slashHidden ? null : matchSlash(draft)), [
    draft,
    slashHidden,
  ]);

  useEffect(() => {
    setSlashIndex(0);
    setSlashHidden(false);
  }, [draft]);

  slashOpenRef.current = Boolean(slashItems && slashItems.length > 0);

  const pickSlash = (item: SlashMatch) => {
    setDraft(applySlash(item.command));
    setSlashHidden(true);
    textareaRef.current?.focus();
  };

  const handleKey = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashItems && slashItems.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSlashIndex((value) => (value + 1) % slashItems.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSlashIndex((value) => (value - 1 + slashItems.length) % slashItems.length);
        return;
      }
      if (event.key === "Tab" || (event.key === "Enter" && !event.shiftKey)) {
        event.preventDefault();
        const item = slashItems[slashIndex] ?? slashItems[0];
        if (item) pickSlash(item);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setSlashHidden(true);
        return;
      }
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendText(draft);
    }
  };

  const grow = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(event.target.value);
    const el = event.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(160, el.scrollHeight)}px`;
  };

  const statusLabel = isRunning
    ? "ÇALIŞIYOR"
    : session.status === "error"
      ? "HATA"
      : session.status === "done"
        ? "TAMAM"
        : "HAZIR";
  const statusClass = isRunning ? "running" : session.status;

  return (
    <div className="modal-backdrop chat-backdrop">
      <div className="chat-dialog">
        <header className="chat-head">
          <div className="chat-head-left">
            <span className={`dot dot-${session.accent}`} />
            <div className="chat-head-text">
              <div className="chat-title">{session.name}</div>
              <div className="chat-sub" title={session.cwd}>
                {shorten(session.cwd || "—", 64)} · {session.model || effectiveModel || "varsayılan model"} · {session.permissionMode}
              </div>
            </div>
          </div>
          <div className="chat-head-right">
            <span className={`pill ${statusClass}`}>{statusLabel}</span>
            {isRunning ? (
              <button className="stop-btn" onClick={onStop}>
                <IconStop size={13} />
                Durdur
              </button>
            ) : null}
            <button className="icon-btn" onClick={onOpenTerminal} title="Terminalde sürdür">
              <IconTerminal />
            </button>
            <button className="icon-btn" onClick={() => loadHistory(true)} title="Geçmişi yenile">
              <IconRefresh />
            </button>
            <button className="icon-btn danger" onClick={onDelete} title="Oturumu sil">
              <IconTrash />
            </button>
            <button className="icon-btn" onClick={onClose} title="Kapat">
              <IconClose />
            </button>
          </div>
        </header>

        <div
          className="chat-body"
          ref={scrollRef}
          onScroll={(event) => {
            const el = event.currentTarget;
            autoScroll.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          }}
        >
          {loading ? (
            <div className="chat-placeholder">
              <div className="spinner" />
              <span>Geçmiş yükleniyor…</span>
            </div>
          ) : items.length === 0 ? (
            <div className="chat-placeholder">
              <div className="empty-glyph">◆</div>
              <div className="empty-title">Bu oturumda henüz mesaj yok</div>
              <div className="empty-sub">
                Aşağıya ilk mesajını yaz; Claude <code>{shorten(session.cwd, 40)}</code> klasöründe çalışmaya başlasın.
              </div>
            </div>
          ) : (
            items.map((item, index) => (
              <div className={`bubble-row ${item.role}`} key={index}>
                <div className={`bubble ${item.role}`}>
                  <div className="bubble-role">{ROLE_LABEL[item.role] || item.role.toUpperCase()}</div>
                  <RichText text={item.text} streaming={item.streaming} />
                  {item.tools.length ? (
                    <div className="tool-chips">
                      {item.tools.map((tool, toolIndex) => (
                        <span className="tool-chip" key={toolIndex} title={tool.detail}>
                          {tool.name}
                          {tool.detail ? ` · ${shorten(tool.detail, 38)}` : ""}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ))
          )}
          {isRunning ? (
            <div className="bubble-row assistant">
              <div className="typing">
                <span className="typing-dot" />
                Claude çalışıyor
              </div>
            </div>
          ) : null}
        </div>

        <footer className="composer">
          <div className="composer-box">
            {slashItems && slashItems.length > 0 ? (
              <SlashMenu
                items={slashItems}
                active={slashIndex}
                onPick={pickSlash}
                onHover={setSlashIndex}
              />
            ) : null}
            <ModelPicker
              model={session.model}
              settings={settings}
              onChange={onModelChange}
            />

            <textarea
              ref={textareaRef}
              className="composer-input"
              placeholder="Mesaj yaz…  (Enter gönder · Shift+Enter yeni satır)"
              value={draft}
              onChange={grow}
              onKeyDown={handleKey}
              rows={1}
            />
            <button
              className="send-btn"
              disabled={isRunning || !draft.trim()}
              onClick={() => sendText(draft)}
              title="Gönder (Enter)"
            >
              <IconSend />
            </button>
          </div>
          <div className="composer-hint">
            {statusNote || (isRunning ? "Claude çalışıyor… durdurmak için Durdur'a bas." : "Hazır · Enter ile gönder")}
          </div>
        </footer>
      </div>
    </div>
  );
}
