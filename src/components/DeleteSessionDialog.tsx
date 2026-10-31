import { Modal } from "./Modal";
import type { Session } from "../types";

interface DeleteSessionDialogProps {
  session: Session;
  running: boolean;
  onClose: () => void;
  onRemove: () => void;
  onDeleteAll: () => void;
}

export function DeleteSessionDialog({
  session,
  running,
  onClose,
  onRemove,
  onDeleteAll,
}: DeleteSessionDialogProps) {
  return (
    <Modal
      title="Oturumu sil"
      subtitle={session.name}
      onClose={onClose}
      width={520}
      footer={
        <>
          <button className="ghost-btn lg" onClick={onClose}>
            Vazgeç
          </button>
          <button className="secondary-btn" onClick={onRemove}>
            Sadece panodan kaldır
          </button>
          <button className="danger-btn" onClick={onDeleteAll}>
            Geçmişiyle birlikte sil
          </button>
        </>
      }
    >
      <div className="delete-body">
        <p className="delete-text">
          <b>Sadece panodan kaldır</b> kartı bu uygulamadan siler; Claude Code geçmişi ve transkript
          dosyası yerinde kalır. Daha sonra “İçe aktar” ile geri getirebilirsin.
        </p>
        <p className="delete-text">
          <b>Geçmişiyle birlikte sil</b> kartı kaldırır ve oturumun transkript dosyasını diskten siler.
          <span className="delete-warn"> Bu işlem geri alınamaz.</span>
        </p>
        <div className="delete-meta">
          <div className="delete-row">
            <span>Çalışma klasörü</span>
            <span className="mono">{session.cwd || "—"}</span>
          </div>
          <div className="delete-row">
            <span>Oturum kimliği</span>
            <span className="mono">{session.id}</span>
          </div>
        </div>
        {running ? (
          <div className="delete-note">
            Oturum şu an çalışıyor; silmeden önce süreç durdurulacak.
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
