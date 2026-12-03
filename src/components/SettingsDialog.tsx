import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";

import { APP_VERSION, IS_TAURI, PERMISSION_MODES, api, fmtInt } from "../api";
import type { Settings } from "../types";
import { Modal } from "./Modal";
import { IconFolder } from "./Icons";

interface SettingsDialogProps {
  settings: Settings;
  onClose: () => void;
  onSave: (settings: Settings) => void;
}

type Tab = "general" | "provider" | "sessions" | "usage" | "update" | "about";

const TABS: { id: Tab; label: string }[] = [
  { id: "general", label: "Genel" },
  { id: "provider", label: "Sağlayıcı" },
  { id: "sessions", label: "Oturumlar" },
  { id: "usage", label: "Kullanım" },
  { id: "update", label: "Güncelleme" },
  { id: "about", label: "Hakkında" },
];

/** Claude Code sürecine aktarılan sağlayıcı değişkenleri. */
const ENV = {
  baseUrl: "ANTHROPIC_BASE_URL",
  token: "ANTHROPIC_AUTH_TOKEN",
  model: "ANTHROPIC_MODEL",
  opus: "ANTHROPIC_DEFAULT_OPUS_MODEL",
  sonnet: "ANTHROPIC_DEFAULT_SONNET_MODEL",
  haiku: "ANTHROPIC_DEFAULT_HAIKU_MODEL",
  subagent: "CLAUDE_CODE_SUBAGENT_MODEL",
  noTraffic: "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC",
} as const;

const PROVIDER_KEYS: string[] = Object.values(ENV);

/** `voxcpm2` modelinin hazır konuşmacı sesleri. */
const SPEECH_VOICES: { id: string; label: string }[] = [
  { id: "deniz", label: "Deniz" },
  { id: "ece", label: "Ece" },
  { id: "emre", label: "Emre" },
  { id: "kaan", label: "Kaan" },
];

const EVREN_PRESET: Record<string, string> = {
  [ENV.baseUrl]: "https://evren-llmapi.ssyz.org.tr",
  [ENV.model]: "glm-5.3",
  [ENV.opus]: "glm-5.3",
  [ENV.sonnet]: "glm-5.3",
  [ENV.haiku]: "qwen3.8-flash-next",
  [ENV.subagent]: "glm-5.3",
  [ENV.noTraffic]: "1",
};

const MODEL_FIELDS: { key: string; label: string; placeholder: string }[] = [
  { key: ENV.model, label: "Ana model", placeholder: "ANTHROPIC_MODEL — örn. glm-5.3" },
  { key: ENV.opus, label: "Opus modeli", placeholder: "ANTHROPIC_DEFAULT_OPUS_MODEL" },
  { key: ENV.sonnet, label: "Sonnet modeli", placeholder: "ANTHROPIC_DEFAULT_SONNET_MODEL" },
  { key: ENV.haiku, label: "Haiku modeli", placeholder: "ANTHROPIC_DEFAULT_HAIKU_MODEL" },
  { key: ENV.subagent, label: "Alt ajan modeli", placeholder: "CLAUDE_CODE_SUBAGENT_MODEL" },
];

export function SettingsDialog({ settings, onClose, onSave }: SettingsDialogProps) {
  // Eski demo kayıtlarında `speechVoice` bulunmayabilir; varsayılana düş.
  const [draft, setDraft] = useState<Settings>({
    ...settings,
    speechVoice: settings.speechVoice || "deniz",
  });
  const [tab, setTab] = useState<Tab>("general");
  const [probe, setProbe] = useState("");
  const [installing, setInstalling] = useState(false);
  const [resolved, setResolved] = useState("");
  const [envText, setEnvText] = useState(() => JSON.stringify(settings.envExtra || {}, null, 2));
  const [envError, setEnvError] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [updateBusy, setUpdateBusy] = useState<"" | "check" | "apply" | "pull" | "build">(
    "",
  );
  const [updateNote, setUpdateNote] = useState("");
  const [updateError, setUpdateError] = useState("");
  /** Kurulum tamamlandıktan sonra yeniden başlatma düğmesi gösterilsin mi? */
  const [updateRestart, setUpdateRestart] = useState(false);

  const envValue = (key: string) => draft.envExtra[key] ?? "";

  const applyEnv = (mutate: (env: Record<string, string>) => void) => {
    const next = { ...draft.envExtra };
    mutate(next);
    setDraft((prev) => ({ ...prev, envExtra: next }));
    setEnvText(JSON.stringify(next, null, 2));
    setEnvError("");
  };

  const setEnv = (key: string, value: string) => {
    applyEnv((env) => {
      if (value.trim() === "") delete env[key];
      else env[key] = value;
    });
  };

  const applyPreset = (preset: "anthropic" | "evren") => {
    applyEnv((env) => {
      for (const key of PROVIDER_KEYS) delete env[key];
      if (preset === "evren") Object.assign(env, EVREN_PRESET);
    });
    // Evren'in belgelenmiş günlük kotası; kota ucu okunamazsa yedek olarak kullanılır.
    if (preset === "evren") patch("dailyBudgetTokens", 15_000_000);
  };

  const parseEnv = (text: string): Record<string, string> | null => {
    try {
      const parsed = JSON.parse(text.trim() || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        out[key] = String(value);
      }
      return out;
    } catch {
      return null;
    }
  };

  const submit = () => {
    const parsed = parseEnv(envText);
    if (!parsed) {
      setEnvError("Geçersiz JSON — düzeltmeden kaydedilemez.");
      return;
    }
    onSave({ ...draft, envExtra: parsed });
  };

  const patch = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  /** Elle güncelleme adımları: denetle, indir+kur (release) veya çek/derle (git). */
  const runUpdateStep = async (step: "check" | "apply" | "pull" | "build") => {
    if (updateBusy) return;
    setUpdateBusy(step);
    setUpdateError("");
    setUpdateRestart(false);
    setUpdateNote(
      step === "check"
        ? "Denetleniyor…"
        : step === "apply"
          ? "Paket indirilip kuruluyor…"
          : step === "pull"
            ? "Git’ten çekiliyor…"
            : "Derleniyor… birkaç dakika sürebilir.",
    );
    try {
      if (step === "check") {
        const result = await api.updateCheck(draft);
        if (result.error) {
          setUpdateNote("");
          setUpdateError(result.error);
          return;
        }
        if (draft.updateMode === "release") {
          const sha = result.sha256 ? `\nSHA-256: ${result.sha256.slice(0, 16)}…` : "";
          const target = result.target ? ` · ${result.target}` : "";
          setUpdateNote(
            result.available
              ? `Yeni sürüm hazır: ${result.currentVersion} → ${result.latestVersion}${target}.${sha}\n\n${result.notes}`
              : `Uygulama güncel (sürüm ${result.currentVersion}).`,
          );
          return;
        }
        const behind = result.git?.behind ?? 0;
        const repo = result.git?.dir ? `\nDepo: ${result.git.dir}` : "";
        setUpdateNote(
          result.available
            ? `Yeni sürüm hazır: ${result.currentVersion} → ${result.latestVersion}${
                behind > 0 ? ` · ${behind} commit geride` : ""
              }. “Derle ve kur” ile yükle.${repo}`
            : `Depo güncel görünüyor (sürüm ${result.currentVersion}). Sürüm numarası artmadıysa “Derle ve kur” ile mevcut kodu yine de kurabilirsin.${repo}`,
        );
      } else if (step === "apply") {
        const note = await api.updateApply(draft);
        setUpdateNote(note);
        // Kurulum (release) veya derleme (git) bittiyse yeniden başlatma sunulur.
        // Windows'ta kurulum uygulamayı kendi kapatır; bu düğme zararsızdır.
        setUpdateRestart(true);
      } else if (step === "pull") {
        setUpdateNote(await api.updateGitPull(draft));
      } else {
        setUpdateNote(await api.updateBuildInstall(draft));
        setUpdateRestart(true);
      }
    } catch (err) {
      setUpdateNote("");
      setUpdateError(String(err));
    } finally {
      setUpdateBusy("");
    }
  };

  const pickFolder = async (key: "defaultCwd" | "updateGitDir") => {
    const label = key === "defaultCwd" ? "Varsayılan çalışma klasörü" : "Git deposu klasörü";
    if (!IS_TAURI) {
      const typed = window.prompt(label, draft[key] || "/home/");
      if (typed) patch(key, typed);
      return;
    }
    try {
      const picked = await open({
        directory: true,
        multiple: false,
        title: label,
        defaultPath: draft[key] || undefined,
      });
      if (typeof picked === "string") patch(key, picked);
    } catch (err) {
      console.warn(err);
    }
  };

  const testClaude = async () => {
    setProbe("sınanıyor…");
    try {
      const bin = await api.resolveClaude(draft);
      setResolved(bin);
      const version = await api.claudeVersion(draft);
      setProbe(`${version}`);
    } catch (err) {
      setProbe(`hata: ${String(err)}`);
    }
  };

  /** Claude Code eksikse sessiz kurulumu elle tetikler. */
  const installClaude = async () => {
    setInstalling(true);
    setProbe("kuruluyor… ilk seferde birkaç dakika sürebilir.");
    try {
      const message = await api.ensureClaude(draft);
      setProbe(message);
      setResolved(await api.resolveClaude(draft));
    } catch (err) {
      setProbe(`kurulamadı: ${String(err)}`);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <Modal
      title="Ayarlar"
      subtitle="Uygulama, sağlayıcı ve kullanım tercihleri"
      onClose={onClose}
      width={780}
      height={700}
      footer={
        <>
          <button className="ghost-btn lg" onClick={onClose}>
            Vazgeç
          </button>
          <button className="primary-btn" onClick={submit}>
            Kaydet
          </button>
        </>
      }
    >
      <div className="settings">
        <nav className="settings-tabs">
          {TABS.map((item) => (
            <button
              key={item.id}
              className={`settings-tab ${tab === item.id ? "active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="settings-pane">
          {tab === "general" ? (
            <>
              <section className="settings-section">
                <h4>Claude Code</h4>
                <label className="field">
                  <span className="field-label">Çalıştırılabilir dosya yolu</span>
                  <div className="input-row">
                    <input
                      className="input mono"
                      value={draft.claudeBin}
                      onChange={(event) => patch("claudeBin", event.target.value)}
                      placeholder="Boş = otomatik bul (~/.local/bin/claude)"
                    />
                    <button className="secondary-btn" onClick={testClaude} type="button">
                      Sına
                    </button>
                    <button
                      className="secondary-btn"
                      onClick={installClaude}
                      type="button"
                      disabled={installing}
                    >
                      {installing ? "Kuruluyor…" : "Kur / Onar"}
                    </button>
                  </div>
                  <span className="field-hint">{probe || resolved || "Otomatik bulunur; gerekirse tam yolu yaz."}</span>
                </label>
                <label className="field">
                  <span className="field-label">Transkript klasörü</span>
                  <input
                    className="input mono"
                    value={draft.projectsDir}
                    onChange={(event) => patch("projectsDir", event.target.value)}
                    placeholder="~/.claude/projects"
                  />
                </label>
              </section>

              <section className="settings-section">
                <h4>Görünüm</h4>
                <label className="field">
                  <span className="field-label">Varsayılan çalışma klasörü</span>
                  <div className="input-row">
                    <input
                      className="input mono"
                      value={draft.defaultCwd}
                      onChange={(event) => patch("defaultCwd", event.target.value)}
                      placeholder="Ev dizini"
                    />
                    <button className="secondary-btn" onClick={() => pickFolder("defaultCwd")} type="button">
                      <IconFolder size={14} />
                      Seç
                    </button>
                  </div>
                </label>
                <div className="field-row">
                  <label className="field">
                    <span className="field-label">Izgara aralığı (px)</span>
                    <input
                      className="input"
                      type="number"
                      min={0}
                      max={96}
                      step={8}
                      value={draft.snap}
                      onChange={(event) => patch("snap", Number(event.target.value))}
                    />
                    <span className="field-hint">
                      Kartlar sürüklenirken ve boyutlandırılırken bu adıma hizalanır; tuvaldeki
                      noktalar da aynı aralıkta çizilir. 0 = serbest.
                    </span>
                  </label>
                  <label className="field">
                    <span className="field-label">Tema</span>
                    <select
                      className="input"
                      value={draft.theme}
                      onChange={(event) => patch("theme", event.target.value as Settings["theme"])}
                    >
                      <option value="dark">Koyu</option>
                      <option value="light">Açık</option>
                      <option value="system">Sistem</option>
                    </select>
                  </label>
                </div>
                <div className="switch-row">
                  <div>
                    <div className="switch-title">Noktalı ızgara</div>
                    <div className="switch-sub">Tuvalde hizalama noktalarını göster</div>
                  </div>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={draft.showGrid}
                    onChange={(event) => patch("showGrid", event.target.checked)}
                  />
                </div>
                <div className="switch-row">
                  <div>
                    <div className="switch-title">Animasyonlar</div>
                    <div className="switch-sub">Kart ve pencere geçişlerinde yumuşak efektler</div>
                  </div>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={draft.animate}
                    onChange={(event) => patch("animate", event.target.checked)}
                  />
                </div>
              </section>

              <section className="settings-section">
                <h4>Seslendirme</h4>
                <label className="field">
                  <span className="field-label">Konuşmacı sesi</span>
                  <select
                    className="input"
                    value={draft.speechVoice || "deniz"}
                    onChange={(event) => patch("speechVoice", event.target.value)}
                  >
                    {SPEECH_VOICES.map((voice) => (
                      <option key={voice.id} value={voice.id}>
                        {voice.label}
                      </option>
                    ))}
                  </select>
                  <span className="field-hint">
                    Sohbetteki “Dinle” ve “İndir” düğmeleri metni bu sesle okur. Değişiklik
                    kaydedildikten sonraki seslendirmelerde geçerli olur.
                  </span>
                </label>
              </section>
            </>
          ) : null}

          {tab === "provider" ? (
            <>
              <section className="settings-section">
                <h4>Sağlayıcı</h4>
                <div className="field">
                  <span className="field-label">Hazır ayar</span>
                  <div className="input-row">
                    <button
                      className="secondary-btn"
                      type="button"
                      onClick={() => applyPreset("anthropic")}
                    >
                      Anthropic (resmî)
                    </button>
                    <button
                      className="secondary-btn"
                      type="button"
                      onClick={() => applyPreset("evren")}
                    >
                      Evren LLM API
                    </button>
                  </div>
                  <span className="field-hint">
                    Hazır ayar yalnızca alanları doldurur; “Kaydet”e basmadan etkinleşmez.
                  </span>
                </div>
                <label className="field">
                  <span className="field-label">API adresi (ANTHROPIC_BASE_URL)</span>
                  <input
                    className="input mono"
                    value={envValue(ENV.baseUrl)}
                    onChange={(event) => setEnv(ENV.baseUrl, event.target.value)}
                    placeholder="https://… — boş = Anthropic resmî adresi"
                  />
                </label>
                <label className="field">
                  <span className="field-label">
                    Kimlik doğrulama belirteci (ANTHROPIC_AUTH_TOKEN)
                  </span>
                  <div className="input-row">
                    <input
                      className="input mono"
                      type={showToken ? "text" : "password"}
                      value={envValue(ENV.token)}
                      onChange={(event) => setEnv(ENV.token, event.target.value)}
                      placeholder="evren_llm_…"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button
                      className="secondary-btn"
                      type="button"
                      onClick={() => setShowToken((value) => !value)}
                    >
                      {showToken ? "Gizle" : "Göster"}
                    </button>
                  </div>
                  <span className="field-hint">
                    Belirteç yalnızca Claude Code sürecine aktarılır; state.json içinde düz metin
                    olarak saklanır (dosya izni 600).
                  </span>
                </label>
              </section>

              <section className="settings-section">
                <h4>Modeller</h4>
                {MODEL_FIELDS.map((field) => (
                  <label className="field" key={field.key}>
                    <span className="field-label">
                      {field.label} <span className="mono field-env">({field.key})</span>
                    </span>
                    <input
                      className="input mono"
                      value={envValue(field.key)}
                      onChange={(event) => setEnv(field.key, event.target.value)}
                      placeholder={field.placeholder}
                    />
                  </label>
                ))}
                <div className="switch-row">
                  <div>
                    <div className="switch-title">Kart modelini yok say</div>
                    <div className="switch-sub">
                      Açıksa oturumlardaki model adı geçilmez; ANTHROPIC_MODEL kullanılır
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={draft.ignoreSessionModel}
                    onChange={(event) => patch("ignoreSessionModel", event.target.checked)}
                  />
                </div>
                <span className="field-hint">
                  Boş bırakılan alan Claude Code'un kendi varsayılanını kullanır. Oturumda model
                  seçilmemişse ANTHROPIC_MODEL geçerli olur.
                </span>
              </section>

              <section className="settings-section">
                <h4>Gelişmiş</h4>
                <div className="switch-row">
                  <div>
                    <div className="switch-title">Gereksiz trafiği kapat</div>
                    <div className="switch-sub">CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1</div>
                  </div>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={envValue(ENV.noTraffic) === "1"}
                    onChange={(event) => setEnv(ENV.noTraffic, event.target.checked ? "1" : "")}
                  />
                </div>
                <label className="field">
                  <span className="field-label">Ek ortam değişkenleri (JSON)</span>
                  <textarea
                    className="input textarea mono"
                    rows={4}
                    value={envText}
                    onChange={(event) => {
                      const text = event.target.value;
                      setEnvText(text);
                      const parsed = parseEnv(text);
                      setEnvError(parsed ? "" : "Geçersiz JSON — kaydetmeden düzelt.");
                      if (parsed) setDraft((prev) => ({ ...prev, envExtra: parsed }));
                    }}
                  />
                  <span className={`field-hint ${envError ? "error" : ""}`}>
                    {envError ||
                      'Yukarıdaki alanların dışında kalan değişkenler. Örn. {"ANTHROPIC_API_KEY": "…"}'}
                  </span>
                </label>
              </section>
            </>
          ) : null}

          {tab === "sessions" ? (
            <>
              <section className="settings-section">
                <h4>Yeni oturum varsayılanları</h4>
                <label className="field">
                  <span className="field-label">Model</span>
                  <input
                    className="input"
                    value={draft.defaultModel}
                    onChange={(event) => patch("defaultModel", event.target.value)}
                    placeholder="Boş = Claude varsayılanı (örn. sonnet, opus)"
                  />
                </label>
                <label className="field">
                  <span className="field-label">İzin modu</span>
                  <select
                    className="input"
                    value={draft.defaultPermissionMode}
                    onChange={(event) => patch("defaultPermissionMode", event.target.value)}
                  >
                    {PERMISSION_MODES.map((mode) => (
                      <option key={mode.value} value={mode.value}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                  <span className="field-hint">
                    `bypassPermissions` tüm izin kontrollerini atlar; yalnızca güvendiğin klasörlerde kullan.
                  </span>
                </label>
                <div className="switch-row">
                  <div>
                    <div className="switch-title">Otomatik içe aktarma</div>
                    <div className="switch-sub">İlk açılışta en son Claude oturumlarını panoya ekle</div>
                  </div>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={draft.autoImport}
                    onChange={(event) => patch("autoImport", event.target.checked)}
                  />
                </div>
                <div className="switch-row">
                  <div>
                    <div className="switch-title">Şirket portalında bağlam sıfırlama</div>
                    <div className="switch-sub">
                      Her görev bitince ajan oturumu temiz bağlamla devam eder; bilgi
                      docs/agents/ altındaki devir notlarında korunur
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={draft.companyContextReset !== false}
                    onChange={(event) => patch("companyContextReset", event.target.checked)}
                  />
                </div>
              </section>
            </>
          ) : null}

          {tab === "usage" ? (
            <>
              <section className="settings-section">
                <h4>Kalan kullanım göstergesi</h4>
                <label className="field">
                  <span className="field-label">Kaynak</span>
                  <select
                    className="input"
                    value={draft.usageMode}
                    onChange={(event) => patch("usageMode", event.target.value as Settings["usageMode"])}
                  >
                    <option value="local">Yerel token bütçesi (transkriptlerden)</option>
                    <option value="command">Özel komut çıktısı</option>
                  </select>
                  <span className="field-hint">
                    Yerel mod, ~/.claude/projects altındaki transkriptlerdeki token kullanımını toplar.
                    Sağlayıcı Evren LLM ise kalan kota otomatik olarak <code>/v1/quota</code> ucundan
                    okunur ve üst çubukta gerçek değer gösterilir.
                  </span>
                </label>
                <label className="field">
                  <span className="field-label">Günlük token bütçesi</span>
                  <input
                    className="input"
                    type="number"
                    step={100000}
                    min={0}
                    value={draft.dailyBudgetTokens}
                    onChange={(event) => patch("dailyBudgetTokens", Number(event.target.value))}
                  />
                  <span className="field-hint">
                    Şu an: {fmtInt(draft.dailyBudgetTokens)} token / gün
                  </span>
                </label>
                <label className="field">
                  <span className="field-label">Kullanım komutu (isteğe bağlı)</span>
                  <input
                    className="input mono"
                    value={draft.usageCommand}
                    onChange={(event) => patch("usageCommand", event.target.value)}
                    placeholder="örn. claude usage --json"
                  />
                  <span className="field-hint">Üst çubuktaki rozetin ipucunda gösterilir.</span>
                </label>
                <label className="field">
                  <span className="field-label">Yenileme aralığı (sn)</span>
                  <input
                    className="input"
                    type="number"
                    min={5}
                    max={600}
                    value={draft.usageRefreshS}
                    onChange={(event) => patch("usageRefreshS", Number(event.target.value))}
                  />
                </label>
              </section>
            </>
          ) : null}

          {tab === "update" ? (
            <>
              <section className="settings-section">
                <h4>Güncelleme kaynağı</h4>
                <label className="field">
                  <span className="field-label">Yöntem</span>
                  <select
                    className="input"
                    value={draft.updateMode}
                    onChange={(event) =>
                      patch("updateMode", event.target.value as Settings["updateMode"])
                    }
                  >
                    <option value="release">Güvenli sunucu — imzalı güncelleme (önerilen)</option>
                    <option value="git">Geliştirici: Git deposundan çek ve derle</option>
                    <option value="off">Kapalı</option>
                  </select>
                  <span className="field-hint">
                    Güvenli modda uygulama, public GitHub Release deposundan güncelleme manifestini ve
                    paketini indirir. GitHub token'ı istemciye hiçbir zaman verilmez;
                    paketler Tauri dijital imzası ve SHA-256 ile doğrulanır.
                  </span>
                </label>
                <div className="switch-row">
                  <div>
                    <div className="switch-title">Açılışta kontrol et</div>
                    <div className="switch-sub">Yeni sürüm varsa sağ üstteki butonda rozet göster</div>
                  </div>
                  <input
                    type="checkbox"
                    className="switch"
                    checked={draft.updateAutoCheck}
                    onChange={(event) => patch("updateAutoCheck", event.target.checked)}
                  />
                </div>
              </section>

              <section className="settings-section">
                <h4>{draft.updateMode === "release" ? "Güncelleme manifesti" : "Geliştirici deposu"}</h4>
                {draft.updateMode === "release" ? (
                  <>
                    <label className="field">
                      <span className="field-label">Manifest adresi</span>
                      <input
                        className="input mono"
                        value={draft.updateServerUrl ?? ""}
                        onChange={(event) => patch("updateServerUrl", event.target.value)}
                        placeholder="https://github.com/serhatturkmen/dor/releases/download/v1.0.21/update-windows-x86_64-nsis.json"
                      />
                      <span className="field-hint">
                        Güncelleme manifestinin HTTPS adresi. Boş bırakılırsa tauri.conf.json
                        içindeki varsayılan adres kullanılır. GitHub kullanıcı adı, şifre veya
                        token'ı buraya girilmez.
                      </span>
                    </label>
                    <p className="field-hint">
                      Manifest, platforma uygun imzalı paketi ve SHA-256 özetini içerir.
                      İstemci yalnızca bu adresten manifesti indirir; paket ise doğrudan
                      GitHub Releases'dan gelir.
                    </p>
                  </>
                ) : (
                  <>
                    <label className="field">
                      <span className="field-label">Depo klasörü</span>
                      <div className="input-row">
                        <input
                          className="input mono"
                          value={draft.updateGitDir}
                          onChange={(event) => patch("updateGitDir", event.target.value)}
                          placeholder="Boş = otomatik bul"
                        />
                        <button
                          className="secondary-btn"
                          onClick={() => pickFolder("updateGitDir")}
                          type="button"
                        >
                          <IconFolder size={14} />
                          Seç
                        </button>
                      </div>
                      <span className="field-hint">
                        Bu mod yalnızca geliştirici içindir. Boş bırakılırsa sırasıyla çalışma
                        klasörü, ~/.local/share/dot-orkestraci/repo ve derleme klasörü denenir.
                      </span>
                    </label>
                    <label className="field">
                      <span className="field-label">Dal</span>
                      <input
                        className="input mono"
                        value={draft.updateGitBranch}
                        onChange={(event) => patch("updateGitBranch", event.target.value)}
                        placeholder="master"
                      />
                      <span className="field-hint">
                        Varsayılan master. Dal bulunamazsa sırasıyla master ve main denenir.
                      </span>
                    </label>
                    <label className="field">
                      <span className="field-label">Geliştirici GitHub token'ı (isteğe bağlı)</span>
                      <input
                        className="input mono"
                        type="password"
                        autoComplete="off"
                        spellCheck={false}
                        value={draft.updateGitToken}
                        onChange={(event) => patch("updateGitToken", event.target.value)}
                        placeholder="ghp_… / github_pat_…"
                      />
                      <span className="field-hint">
                        Yalnızca geliştirici git modu içindir; son kullanıcı güncellemelerinde
                        kullanılmaz ve paketlere gömülmez.
                      </span>
                    </label>
                  </>
                )}
              </section>

              <section className="settings-section">
                <h4>Bakım</h4>
                <p className="field-hint">
                  {draft.updateMode === "release"
                    ? "“Güncellemeyi denetle” GitHub Releases'dan son sürüm manifestini sorgular; “İndir ve kur” paketi indirir, Tauri imzasını ve SHA-256 özetini doğrular, ardından kurar. Windows'ta NSIS/MSI, Linux'ta AppImage/deb güncellemesi kullanılır."
                    : "“Derle ve kur”, seçili depo klasöründeki mevcut kodu derleyip platform paketini kurar. Bu geliştirici yoludur; son kullanıcılar güvenli sunucu modunu kullanmalıdır."}
                </p>
                <div className="input-row">
                  <button
                    className="secondary-btn"
                    type="button"
                    disabled={updateBusy !== ""}
                    onClick={() => void runUpdateStep("check")}
                  >
                    {updateBusy === "check" ? "Denetleniyor…" : "Güncellemeyi denetle"}
                  </button>
                  {draft.updateMode === "git" ? (
                    <>
                      <button
                        className="secondary-btn"
                        type="button"
                        disabled={updateBusy !== ""}
                        onClick={() => void runUpdateStep("pull")}
                      >
                        {updateBusy === "pull" ? "Çekiliyor…" : "Git’ten çek"}
                      </button>
                      <button
                        className="primary-btn"
                        type="button"
                        disabled={updateBusy !== ""}
                        onClick={() => void runUpdateStep("build")}
                      >
                        {updateBusy === "build" ? "Derleniyor…" : "Derle ve kur"}
                      </button>
                    </>
                  ) : (
                    <button
                      className="primary-btn"
                      type="button"
                      disabled={updateBusy !== "" || draft.updateMode === "off"}
                      onClick={() => void runUpdateStep("apply")}
                    >
                      {updateBusy === "apply" ? "Kuruluyor…" : "İndir ve kur"}
                    </button>
                  )}
                </div>
                {updateNote ? (
                  <div className="field-hint mono" style={{ whiteSpace: "pre-wrap" }}>
                    {updateNote}
                  </div>
                ) : null}
                {updateError ? <div className="field-hint error">{updateError}</div> : null}
                {!updateBusy && updateRestart ? (
                  <button
                    className="secondary-btn"
                    type="button"
                    onClick={() => void api.restartApp()}
                  >
                    Yeniden başlat
                  </button>
                ) : null}
              </section>
            </>
          ) : null}

          {tab === "about" ? (
            <section className="settings-section">
              <h4>Dot Orkestraci Robot</h4>
              <p className="about-text">
                Claude Code oturumlarını taşınabilir kartlar halinde yöneten, sohbet geçmişini gösteren ve
                yeni mesaj göndermeyi sağlayan Linux masaüstü uygulaması.
              </p>
              <div className="about-rows">
                <div className="about-row">
                  <span>Sürüm</span>
                  <span className="mono">{APP_VERSION}</span>
                </div>
                <div className="about-row">
                  <span>Teknoloji</span>
                  <span className="mono">Tauri 2 · React 19 · Rust</span>
                </div>
                <div className="about-row">
                  <span>Durum dosyası</span>
                  <span className="mono">~\.config\dot-orkestraci\state.json</span>
                </div>
                <div className="about-row">
                  <span>Claude transkriptleri</span>
                  <span className="mono">{draft.projectsDir || "~\.claude\projects"}</span>
                </div>
              </div>
              <button className="secondary-btn" onClick={testClaude} type="button">
                Claude kurulumunu sına
              </button>
              {probe ? <div className="field-hint">{probe}</div> : null}
            </section>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
