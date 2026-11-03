import type { CompanyRun, CompanyStage } from "../types";
import { STAGE_LABEL, STAGE_ORDER, STAGE_ROLE } from "../company";
import { IconSpark, IconStop } from "./Icons";

interface CompanyBarProps {
  run: CompanyRun | null;
  onStop: () => void;
  onResume: () => void;
}

const STAGE_INDEX: Record<CompanyStage, number> = {
  idle: -1,
  ceo: 0,
  po: 1,
  assign: 2,
  dev: 3,
  review: 4,
  test: 5,
  final: 6,
  done: 7,
  error: -1,
};

/** Şirket portalı sayfasının üstündeki otomatik çalışma çubuğu. */
export function CompanyBar({ run, onStop, onResume }: CompanyBarProps) {
  if (!run) {
    return (
      <div className="company-bar idle">
        <div className="company-bar-left">
          <span className="company-badge">
            <IconSpark size={13} />
            ŞİRKET PORTALI
          </span>
          <span className="company-message">
            Henüz bir proje yok. Aşağıdaki kutuya uygulama fikrini yaz ve ekibi başlat.
          </span>
        </div>
      </div>
    );
  }

  // Plan aşamasından sonra görev döngüsü başlar; önceki aşamaları "bitti" say.
  const planDone = run.taskTotal > 0 || STAGE_INDEX[run.stage] >= STAGE_INDEX.assign;
  const active = STAGE_INDEX[run.stage] ?? -1;
  const done = run.status === "done";
  const failed = run.status === "error";
  // Hata, aşama korunarak kaydedilir; böylece aynı ajan sürdürülebilir.
  const resumable = run.status === "paused" || (failed && STAGE_ROLE[run.stage] !== null);
  const total = run.taskTotal || run.tasks.length;
  const showTask = total > 0 && (run.stage === "assign" || planDone);

  return (
    <div className={`company-bar ${run.status}`}>
      <div className="company-bar-left">
        <span className="company-badge">
          <IconSpark size={13} />
          ŞİRKET PORTALI
        </span>
        <div className="company-stages">
          {STAGE_ORDER.map((stage, index) => {
            let state: "done" | "active" | "todo" | "error";
            if (done) state = "done";
            else if (failed && index === active) state = "error";
            else if (stage === "po" && planDone && run.stage !== "po") state = "done";
            else if (index < active) state = "done";
            else if (index === active) state = "active";
            else state = "todo";
            return (
              <span key={stage} className={`company-stage ${state}`} title={STAGE_LABEL[stage]}>
                <span className="company-stage-dot" />
                {STAGE_LABEL[stage]}
              </span>
            );
          })}
        </div>
      </div>

      <div className="company-bar-right">
        <span className="company-message" title={run.message}>
          {showTask ? `Görev ${Math.min(run.taskIndex + 1, total)}/${total}` : ""}
          {showTask && run.taskTitle ? ` · ${run.taskTitle}` : ""}
          {run.message ? ` · ${run.message}` : ""}
        </span>
        {run.status === "running" && total > 0 ? (
          <span className="company-iter">
            tur {run.iteration}/{run.maxIterations}
          </span>
        ) : null}
        {run.status === "running" || run.status === "paused" ? (
          <button className="stop-btn" onClick={onStop} title="Otomatik çalışmayı durdur">
            <IconStop size={13} />
            Durdur
          </button>
        ) : null}
        {resumable ? (
          <button
            className="ghost-btn"
            onClick={onResume}
            title={
              failed
                ? "Hata alan ajanı kaldığı yerden sürdür"
                : "Duraklatılan çalışmayı sürdür"
            }
          >
            Sürdür
          </button>
        ) : null}
        {done ? <span className="company-done">✓ deploya hazır</span> : null}
        {failed ? <span className="company-failed">hata</span> : null}
      </div>
    </div>
  );
}
