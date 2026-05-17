"use client";

import { useEffect, useState } from "react";

import type { AgentPlannerV1Output, PlannerTimeBlockInput } from "@/lib/agent-planner-v1";
import type { MessageCatalog } from "@/i18n/messages";
import type { PlannerFrontendSnapshot } from "@/lib/planner-frontend-integration/schema";

type PlannerScheduleViewProps = {
  snapshot: PlannerFrontendSnapshot;
  onRecompute: () => void;
  busy: boolean;
  onOpenConflict: () => void;
  t: MessageCatalog;
  currentActionTitle: string;
  currentActionDetail: string;
};

function formatClock(value: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: timezone,
  }).format(new Date(value));
}

function groupedSchedule(output: AgentPlannerV1Output, blocks: PlannerTimeBlockInput[]) {
  return blocks.map((block) => ({
    block,
    items: output.scheduled.filter((entry) => entry.block_id === block.id),
  }));
}

function resolveCurrentItem(output: AgentPlannerV1Output | null, now: Date) {
  if (!output) {
    return null;
  }

  const nowMs = now.getTime();
  const active = output.scheduled.find((entry) => {
    const start = new Date(entry.start).getTime();
    const end = new Date(entry.end).getTime();
    return start <= nowMs && nowMs < end;
  });
  if (active) {
    return active;
  }

  return output.scheduled.find((entry) => new Date(entry.start).getTime() > nowMs) ?? null;
}

export function PlannerScheduleView({
  snapshot,
  onRecompute,
  busy,
  onOpenConflict,
  t,
  currentActionTitle,
  currentActionDetail,
}: PlannerScheduleViewProps): React.ReactElement {
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  const preview = snapshot.state.latest_schedule_preview;
  const blocks = preview?.request.time_blocks ?? snapshot.state.planning_context?.time_blocks ?? [];
  const scheduleGroups = preview ? groupedSchedule(preview.response, blocks) : [];
  const timezone = snapshot.state.planning_context?.timezone ?? preview?.response.timezone ?? "UTC";
  const currentItem = resolveCurrentItem(preview?.response ?? null, currentTime);
  const hasConflict = Boolean(snapshot.state.conflict_state.pending_conflict);
  const currentActionCopy = currentItem
    ? new Date(currentItem.start).getTime() <= currentTime.getTime() && currentTime.getTime() < new Date(currentItem.end).getTime()
      ? t.currentActionRunning(
          formatClock(currentItem.start, timezone),
          formatClock(currentItem.end, timezone),
          currentItem.queue_position,
        )
      : t.currentActionUpNext(
          formatClock(currentItem.start, timezone),
          formatClock(currentItem.end, timezone),
          currentItem.queue_position,
        )
    : t.noScheduledTaskYetPlanner;

  return (
    <section className="space-y-5 rounded-[28px] border border-white/70 bg-white/92 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-700">{t.scheduleViewEyebrow}</p>
          <h2 className="text-2xl font-semibold text-slate-950">{t.hybridTimeblockQueue}</h2>
          <p className="text-sm leading-6 text-slate-600">{currentActionDetail}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {hasConflict ? (
            <button
              type="button"
              onClick={onOpenConflict}
              className="rounded-full border border-amber-300 bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-900"
            >
              {t.resolveConflict}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRecompute}
            disabled={busy}
            className="rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {busy ? t.recomputing : t.recomputeSchedule}
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-[24px] bg-slate-950 p-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-200">{t.currentAction}</p>
          <h3 className="mt-2 text-2xl font-semibold" data-testid="planner-current-action-title">
            {currentItem ? currentItem.title : currentActionTitle}
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-200">{currentActionCopy}</p>
        </div>

        <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">{t.plannerContext}</p>
          <dl className="mt-3 space-y-2 text-sm text-slate-700">
            <div className="flex justify-between gap-3">
              <dt>{t.date}</dt>
              <dd>{snapshot.state.planning_context?.date ?? t.notSet}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{t.timezone}</dt>
              <dd>{snapshot.state.planning_context?.timezone ?? t.notSet}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{t.currentTime}</dt>
              <dd data-testid="planner-current-time">{formatClock(currentTime.toISOString(), timezone)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{t.anchorTime}</dt>
              <dd>{snapshot.state.planning_context ? formatClock(snapshot.state.planning_context.now, timezone) : t.notSet}</dd>
            </div>
          </dl>
        </div>
      </div>

      {hasConflict ? (
        <div className="rounded-[24px] border border-amber-300 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-950">
          <strong className="block">{t.tradeoffVisible}</strong>
          {snapshot.state.conflict_state.pending_conflict?.explanation}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_320px]">
        <div className="space-y-4">
          {scheduleGroups.map(({ block, items }) => (
            <article key={block.id} className="rounded-[24px] border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{block.label}</h3>
                  <p className="text-sm text-slate-500">
                    {formatClock(block.start, timezone)} to {formatClock(block.end, timezone)}
                  </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                  {t.flexibleBlock}
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {items.length > 0 ? (
                  items.map((item) => (
                    <div key={item.task_id} className="rounded-2xl bg-white px-4 py-3 shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <strong className="text-slate-900">{item.title}</strong>
                        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">
                          {t.queuePositionLabel(item.queue_position)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {formatClock(item.start, timezone)} to {formatClock(item.end, timezone)}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">{t.noTaskPlacedInBlockYet}</p>
                )}
              </div>
            </article>
          ))}
        </div>

        <aside className="rounded-[24px] border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">{t.orderedQueue}</p>
          <div className="mt-4 space-y-3">
            {preview?.response.scheduled.length ? (
              preview.response.scheduled.map((entry) => (
                <div key={entry.task_id} className="rounded-2xl bg-slate-50 px-4 py-3">
                  <div className="text-sm font-semibold text-slate-900">{entry.title}</div>
                  <div className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                    {formatClock(entry.start, timezone)} to {formatClock(entry.end, timezone)}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">{t.queueWillAppearAfterPreviewGeneration}</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
