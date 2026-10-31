import { useCallback, useEffect, useState } from "react";

import { api } from "../api";
import type { Settings, UpdateCheck } from "../types";
import { Modal } from "./Modal";
import { IconRefresh, IconSpark } from "./Icons";

interface UpdateDialogProps {
  settings: Settings;
  version: string;
  onClose: () => void;
  onChecked?: (check: UpdateCheck) => void;
  onOpenSettings: () => void;
}

const MODE_LABEL: Record<string, string> = {
  off: "Kapalı",
  manifest: "Manifest (.deb)",
  git: "Git deposu",
};

export function UpdateDialog({ settings, version, onClose, onChecked, onOpenSettings }: UpdateDialogProps) {
  const [check, setCheck] = useState<UpdateCheck | null>(null);
  const [busy, setBusy] = useState<"check" | "install" | "git" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [source, setSource] = useState("");

  const runCheck = useCallback(async () => {
    setBusy("check");
    setError("");
    setMessage("");
    try {
      const result = await api.updateCheck(settings);
      setCheck(result);
      setSource(result.downloadUrl);
      onChecked?.(result);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(null);
    }
  }, [settings, onChecked]);

  useEffect(() => {
    void runCheck();
    // Yalnızca pencere açıldığında bir kez kontrol edilir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const install = async () => {
    const target = source.trim() || check?.downloadUrl || "";
    if (!target) {
      setError("İndirme adresi yok. Manifest içine \"url\" alanı ekle.");
      return;
    }
    setBusy("install");
    setError("");
    setMessage("");
    try {
      const text = await api.updateInstall(settings, target);
      setMessage(text);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(null);
    }
  };

  const pullGit = async () => {
    setBusy("git");
    setError("");
    setMessage("");
    try {
      const text = await api.updateGitPull(settings);
      setMessage(text);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(null);
    }
  };

  const mode = check?.mode || settings.updateMode;
  const git = check?.git;

  return (
    <Modal
      title="Güncelleme"
      subtitle={`Kaynak: ${MODE_LABEL[mode] || mode} · Mevcut sürüm ${check?.currentVersion || version}`}
      onClose={onClose}
      width={620}
      footer={
        <>
          <button className="ghost-btn lg" onClick={onClose}>
            Kapat
          </button>
          <button
            className="secondary-btn"
            onClick={runCheck}
            disabled={busy !== null || mode === "off"}
          >
            <IconRefresh size={14} />
            {busy === "check" ? "Kontrol ediliyor…" : "Yeniden kontrol et"}
          </button>
          {mode === "git" ? (
            <button
              className="primary-btn"
              onClick={pullGit}
              disabled={busy !== null || !git?.repo || (git?.behind ?? 0) === 0}
            >
              {busy === "git" ? "Çekiliyor…" : "Git'ten çek"}
            </button>
          ) : (
            <button
              className="primary-btn"
              onClick={install}
              disabled={busy !== null || !check?.available}
            >
              {busy === "install" ? "Kuruluyor…" : "İndir ve kur"}
            </button>
          )}
        </>
      }
    >
      <div className="update-body">
        {mode === "off" ? (
          <div className="update-empty">
            <IconSpark size={18} />
            <div>
              <div className="update-empty-title">Güncelleme kaynağı kapalı</div>
              <div className="update-empty-sub">
                Manifest adresi veya git deposu tanımlayarak güncelleme kontrolünü açabilirsin.
              </div>
            </div>
            <button
              className="secondary-btn"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
            >
              Ayarları aç
            </button>
          </div>
        ) : null}

        {check ? (
          <>
            <div className={`update-card ${check.available ? "available" : ""}`}>
              <div className="update-versions">
                <div className="update-version">
                  <span className="update-version-label">MEVCUT</span>
                  <span className="update-version-value mono">{check.currentVersion}</span>
                </div>
                <span className="update-arrow">→</span>
                <div className="update-version">
                  <span className="update-version-label">SON</span>
                  <span className="update-version-value mono">
                    {check.latestVersion || "—"}
                  </span>
                </div>
                <span className={`pill ${check.available ? "running" : ""}`}>
                  {check.available ? "GÜNCELLEME VAR" : "GÜNCEL"}
                </span>
              </div>
              {check.published ? (
                <div className="update-meta">Yayın: {check.published}</div>
              ) : null}
              {check.notes ? <div className="update-notes">{check.notes}</div> : null}
            </div>

            {git && git.repo ? (
              <div className="update-meta-grid">
                <div className="update-row">
                  <span>Depo</span>
                  <span className="mono">{git.dir}</span>
                </div>
                <div className="update-row">
                  <span>Dal</span>
                  <span className="mono">
                    {git.branch} · {git.commit}
                  </span>
                </div>
                <div className="update-row">
                  <span>Durum</span>
                  <span className="mono">
                    {git.behind > 0 ? `${git.behind} commit geride` : "güncel"}
                    {git.ahead > 0 ? ` · ${git.ahead} yerel commit` : ""}
                    {git.dirty ? " · değişiklikler var" : ""}
                  </span>
                </div>
              </div>
            ) : null}

            {mode === "manifest" ? (
              <label className="field">
                <span className="field-label">Paket adresi</span>
                <input
                  className="input mono"
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                  placeholder="https://…/dot-orkestraci-1.1.0.deb veya yerel .deb yolu"
                />
                <span className="field-hint">
                  Kurulum `pkexec apt-get install` ile yapılır; yönetici parolası sorulur.
                </span>
              </label>
            ) : null}

            {mode === "git" ? (
              <div className="field-hint">
                Git'ten çekme yalnızca depoyu günceller (`git pull --ff-only`). Yeni sürümü kullanmak
                için yeniden derleyip kurmak gerekir: <code>npm run app:build</code>
              </div>
            ) : null}
          </>
        ) : busy === "check" ? (
          <div className="update-empty">
            <div className="spinner" />
            <div>
              <div className="update-empty-title">Güncelleme kontrol ediliyor…</div>
              <div className="update-empty-sub">
                {MODE_LABEL[mode] || mode} kaynağı sorgulanıyor.
              </div>
            </div>
          </div>
        ) : null}

        {check?.error ? <div className="update-error">{check.error}</div> : null}
        {error ? <div className="update-error">{error}</div> : null}
        {message ? <div className="update-success">{message}</div> : null}
      </div>
    </Modal>
  );
}
