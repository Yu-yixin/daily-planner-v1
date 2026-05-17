"use client";

import type { MessageCatalog } from "@/i18n/messages";
import type { TradeoffDecision } from "@/lib/agent-planner-v1";

type ConflictResolutionModalProps = {
  conflict: TradeoffDecision | null;
  taskTitle: string;
  competingTaskTitle: string | null;
  choice: string;
  onChoiceChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  busy: boolean;
  t: MessageCatalog;
};

function optionLabel(option: string, t: MessageCatalog): string {
  return t.conflictOptionLabels[option] ?? option.replace(/_/g, " ");
}

export function ConflictResolutionModal({
  conflict,
  taskTitle,
  competingTaskTitle,
  choice,
  onChoiceChange,
  onClose,
  onSubmit,
  busy,
  t,
}: ConflictResolutionModalProps): React.ReactElement | null {
  if (!conflict) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 px-4 py-8">
      <div className="w-full max-w-xl rounded-[28px] border border-white/60 bg-white p-6 shadow-[0_32px_90px_rgba(15,23,42,0.18)]">
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-700">{t.conflictResolutionEyebrow}</p>
          <h2 className="text-2xl font-semibold text-slate-950">{t.chooseTradeoffForReplan}</h2>
          <p className="text-sm leading-6 text-slate-600">{conflict.explanation}</p>
          <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <div>{t.primaryTask}: {taskTitle}</div>
            {competingTaskTitle ? <div>{t.competingTask}: {competingTaskTitle}</div> : null}
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {conflict.options.map((option) => (
            <label
              key={option}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 ${
                choice === option ? "border-teal-600 bg-teal-50" : "border-slate-200 bg-white"
              }`}
            >
              <input
                type="radio"
                name="conflict-choice"
                value={option}
                checked={choice === option}
                onChange={(event) => onChoiceChange(event.target.value)}
                className="mt-1"
              />
              <span className="text-sm font-medium text-slate-900">{optionLabel(option, t)}</span>
            </label>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onSubmit}
            disabled={!choice || busy}
            className="rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {busy ? t.applyingChoice : t.applyChoice}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
