import { useEffect, useMemo, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

import { IS_TAURI, fmtClock, fmtDate, fmtInt, fmtTokens } from "../api";
import type { UsageSnapshot } from "../types";
import {
  IconClose,
  IconDownload,
  IconGear,
  IconMaximize,
  IconMinimize,
  IconPlus,
  IconRefresh,
} from "./Icons";

export type UpdatePhase = "idle" | "checking" | "ready" | "updating";

interface TopBarProps {
  usage: UsageSnapshot | null;
  onNew: () => void;
  onSettings: () => void;
  onUpdate: () => void;
  updatePhase: UpdatePhase;
  /** İndirme yüzdesi (0–100); yoksa null. */
  updatePercent?: number | null;
}

function UsageRing({ percent }: { percent: number }) {
  const radius = 9.2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference * (1 - clamped / 100);
  return (
    <svg className="usage-ring" width="24" height="24" viewBox="0 0 24 24">
      <defs>
        <linearGradient id="usageGradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r={radius} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="3.2" />
      <circle
        cx="12"
        cy="12"
        r={radius}
        fill="none"
        stroke="url(#usageGradient)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 12 12)"
      />
    </svg>
  );
}

export function TopBar({
  usage,
  onNew,
  onSettings,
  onUpdate,
  updatePhase,
  updatePercent,
}: TopBarProps) {
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isEvren = !!usage?.isEvren;
  // Evren seçiliyken yerel bütçe tahmini "kalan" sayılmaz; gerçek kota
  // okunamadıysa değer bilinmiyordur.
  const hasQuota = !!usage && usage.quotaRemaining != null;
  const quotaPercent =
    usage && hasQuota && usage.quotaLimit && usage.quotaLimit > 0
      ? Math.round(Math.min(1, usage.quotaRemaining! / usage.quotaLimit) * 100)
      : null;

  const percent = useMemo(() => {
    if (!usage) return 0;
    if (isEvren) return quotaPercent ?? 0;
    if (usage.budget <= 0) return 0;
    return Math.round((1 - Math.min(1, usage.todayTokens / usage.budget)) * 100);
  }, [isEvren, quotaPercent, usage]);

  const win = IS_TAURI ? getCurrentWindow() : null;

  const control = (action: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!win) return;
    try {
      action();
    } catch (err) {
      console.warn("pencere işlemi", err);
    }
  };

  return (
    <header
      className="topbar"
      data-tauri-drag-region
      onDoubleClick={() => {
        if (win) win.toggleMaximize();
      }}
    >
      <div className="topbar-left" data-tauri-drag-region>
        <img className="brand-logo" src="/logo.svg" alt="Dot Orkestraci" data-tauri-drag-region />
        <div className="brand" data-tauri-drag-region>
          <span className="brand-title" data-tauri-drag-region>Dot Orkestraci</span>
          <span className="brand-sub" data-tauri-drag-region>ROBOT</span>
        </div>
        <div className="topbar-divider" />
        <div className="clock" data-tauri-drag-region>
          <span className="clock-time">{fmtClock(clock)}</span>
          <span className="clock-date">{fmtDate(clock)}</span>
        </div>
      </div>

      <div className="topbar-spacer" data-tauri-drag-region />

      <div className="topbar-right">
        <button className="new-btn" onClick={onNew}>
          <IconPlus size={15} />
          <span>Yeni Oturum</span>
        </button>

        <div
          className="chip usage-chip"
          title={
            usage
              ? [
                  isEvren
                    ? usage.quotaRemaining != null
                      ? usage.quotaLimit
                        ? `Sağlayıcı kotası: ${fmtInt(usage.quotaRemaining)} / ${fmtInt(usage.quotaLimit)} token kaldı`
                        : `Sağlayıcı kotası: ${fmtInt(usage.quotaRemaining)} token kaldı`
                      : "Sağlayıcı kotası okunamadı"
                    : "",
                  usage.quotaResetAt ? `Sıfırlanma: ${usage.quotaResetAt}` : "",
                  usage.quotaError ? `Kota okunamadı: ${usage.quotaError}` : "",
                  `Bugün (yerel): ${fmtInt(usage.todayTokens)} token`,
                  `Girdi: ${fmtInt(usage.todayInput)} · Çıktı: ${fmtInt(usage.todayOutput)}`,
                  `Günlük bütçe: ${fmtInt(usage.budget)} token`,
                  usage.commandText ? `Komut: ${usage.commandText}` : "",
                ]
                  .filter(Boolean)
                  .join("\n")
              : "Kullanım bilgisi yükleniyor"
          }
        >
          <UsageRing percent={percent} />
          <div className="chip-text">
            <span className="chip-title">{isEvren ? "KALAN KOTA" : "KALAN"}</span>
            <span className="chip-value">
              {usage ? (isEvren ? (quotaPercent != null ? `${quotaPercent}%` : "—") : `${percent}%`) : "—"}
            </span>
          </div>
          <span className="chip-sub">
            {usage
              ? isEvren
                ? hasQuota
                  ? usage.quotaLimit
                    ? `${fmtTokens(usage.quotaRemaining!)} kaldı · ${fmtTokens(usage.quotaLimit)}`
                    : `${fmtTokens(usage.quotaRemaining!)} token kaldı`
                  : "kota okunamadı"
                : `${fmtTokens(usage.todayTokens)} / ${fmtTokens(usage.budget)}`
              : "token"}
          </span>
        </div>

        <div
          className="chip outputs-chip"
          title={usage ? `Bugün ${fmtInt(usage.todayOutputs)} yanıt üretildi` : "Çıktı sayısı"}
        >
          <div className="chip-text">
            <span className="chip-title">ÇIKTI</span>
            <span className="chip-value">{usage ? fmtInt(usage.totalOutputs) : "—"}</span>
          </div>
          <span className="chip-sub">{usage ? `bugün ${fmtInt(usage.todayOutputs)}` : "yanıt"}</span>
        </div>

        <button
          className={`icon-btn update-btn ${updatePhase}`}
          onClick={onUpdate}
          disabled={updatePhase === "checking" || updatePhase === "updating"}
          title={
            updatePhase === "checking"
              ? "Güncelleme sunucusu kontrol ediliyor…"
              : updatePhase === "updating"
                ? updatePercent != null
                  ? `İndiriliyor… %${Math.round(updatePercent)}`
                  : "Güncelleniyor…"
                : updatePhase === "ready"
                  ? "Yeni sürüm hazır — indir ve kur"
                  : "Güncellemeyi kontrol et"
          }
        >
          {updatePhase === "updating" && updatePercent != null ? (
            <span className="update-percent">{Math.round(updatePercent)}%</span>
          ) : updatePhase === "ready" || updatePhase === "updating" ? (
            <IconDownload size={17} />
          ) : (
            <IconRefresh size={17} />
          )}
        </button>

        <button className="icon-btn" onClick={onSettings} title="Ayarlar">
          <IconGear size={18} />
        </button>

        <div className="win-controls">
          <button className="win-btn" onClick={control(() => win?.minimize())} title="Küçült">
            <IconMinimize />
          </button>
          <button className="win-btn" onClick={control(() => win?.toggleMaximize())} title="Büyüt">
            <IconMaximize />
          </button>
          <button className="win-btn close" onClick={control(() => win?.close())} title="Kapat">
            <IconClose size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}
