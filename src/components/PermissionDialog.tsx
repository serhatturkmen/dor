import { useState } from "react";

import type { PermissionDecision, PermissionRequest, Session } from "../types";
import { Modal } from "./Modal";

interface PermissionDialogProps {
  request: PermissionRequest;
  session?: Session;
  /** Aynı anda bekleyen başka onay var mı? */
  queued: number;
  onDecide: (decision: PermissionDecision, message?: string) => void;
}

function inputText(input: unknown): string {
  if (input == null) return "";
  if (typeof input === "string") return input;
  try {
    return JSON.stringify(input, null, 2);
  } catch {
    return String(input);
  }
}

/** Araç girdisinden en anlamlı tek satırı seçer (komut, dosya yolu vb.). */
function primaryLine(input: unknown): string {
  if (!input || typeof input !== "object") return "";
  const obj = input as Record<string, unknown>;
  for (const key of ["command", "file_path", "path", "url", "pattern", "query"]) {
    const value = obj[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export function PermissionDialog({ request, session, queued, onDecide }: PermissionDialogProps) {
  const [reason, setReason] = useState("");
  const hasAlways = request.suggestions.length > 0;
  const headline = primaryLine(request.input);
  const detail = inputText(request.input);

  return (
    <Modal
      title="İzin gerekiyor"
      subtitle={`${session?.name ?? "Oturum"} · ${request.tool}`}
      onClose={() => onDecide("deny", reason.trim() || "Pencere kapatıldı")}
      width={620}
      footer={
        <>
          <button className="ghost-btn lg" onClick={() => onDecide("deny", reason.trim() || undefined)}>
            Reddet
          </button>
          <button className="secondary-btn" onClick={() => onDecide("allow")}>
            Bu kez izin ver
          </button>
          {hasAlways ? (
            <button className="primary-btn" onClick={() => onDecide("always")}>
              Her zaman izin ver
            </button>
          ) : null}
        </>
      }
    >
      <div className="permission-body">
        <p className="permission-text">
          Claude <b>{request.tool}</b> aracını kullanmak istiyor. Devam etmesine izin veriyor musun?
        </p>

        {headline ? (
          <pre className="permission-code">
            <code>{headline}</code>
          </pre>
        ) : null}

        {detail && detail !== headline ? (
          <details className="permission-details">
            <summary>Araç girdisini göster</summary>
            <pre className="permission-code">
              <code>{detail}</code>
            </pre>
          </details>
        ) : null}

        {request.blockedPath ? (
          <div className="permission-meta">
            <span>Engellenen yol</span>
            <span className="mono">{request.blockedPath}</span>
          </div>
        ) : null}

        <label className="permission-reason">
          <span>Reddetme gerekçesi (isteğe bağlı)</span>
          <input
            className="permission-input"
            value={reason}
            placeholder="Örn. bu komutu çalıştırma, önce planı göster"
            onChange={(event) => setReason(event.target.value)}
          />
        </label>

        <div className="permission-hint">
          {hasAlways
            ? "“Her zaman izin ver” bu araç için Claude'un önerdiği kuralı oturuma ekler. "
            : "“Bu kez izin ver” yalnızca bu çağrı için geçerlidir. "}
          Pencereyi kapatmak reddetmek anlamına gelir.
          {queued > 0 ? ` · ${queued} onay daha bekliyor` : ""}
        </div>
      </div>
    </Modal>
  );
}
