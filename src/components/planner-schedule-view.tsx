"use client";

import type { AgentPlannerV1Output, PlannerTimeBlockInput } from "@/lib/agent-planner-v1";
import type { PlannerFrontendSnapshot } from "@/lib/planner-frontend-integration/schema";

type PlannerScheduleViewProps = {
  snapshot: PlannerFrontendSnapshot;
  onRecompute: () => void;
  busy: boolean;
  onOpenConflict: () => void;
};

function formatClock(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function groupedSchedule(output: AgentPlannerV1Output, blocks: PlannerTimeBlockInput[]) {
  return blocks.map((block) => ({
    block,
    items: output.scheduled.filter((entry) => entry.block_id === block.id),
  }));
}

export function PlannerScheduleView({
  snapshot,
  onRecompute,
  busy,
  onOpenConflict,
}: PlannerScheduleViewProps): React.ReactElement {
  const preview = snapshot.state.latest_schedule_preview;
  const blocks = preview?.request.time_blocks ?? snapshot.state.planning_context?.time_blocks ?? [];
  const scheduleGroups = preview ? groupedSchedule(preview.response, blocks) : [];
  const currentItem = preview?.response.scheduled[0] ?? null;
  const hasConflict = Boolean(snapshot.state.conflict_state.pending_conflict);

  return (
    <section className="space-y-5 rounded-[28px] border border-white/70 bg-white/92 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-700">Schedule View</p>
          <h2 className="text-2xl font-semibold text-slate-950">Hybrid timeblock queue</h2>
          <p className="text-sm leading-6 text-slate-600">{snapshot.current_action.detail}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {hasConflict ? (
            <button
              type="button"
              onClick={onOpenConflict}
              className="rounded-full border border-amber-300 bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-900"
            >
              Resolve conflict
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRecompute}
            disabled={busy}
            className="rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {busy ? "Recomputing..." : "Recompute schedule"}
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-[24px] bg-slate-950 p-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-200">Current Action</p>
          <h3 className="mt-2 text-2xl font-semibold">
            {currentItem ? currentItem.title : snapshot.current_action.title}
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-200">
            {currentItem
              ? `${formatClock(currentItem.start)} to ${formatClock(currentItem.end)} in queue position ${currentItem.queue_position}.`
              : "No scheduled task yet. Create tasks, set state, and generate a preview to populate the queue."}
          </p>
        </div>

        <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Planner Context</p>
          <dl className="mt-3 space-y-2 text-sm text-slate-700">
            <div className="flex justify-between gap-3">
              <dt>Date</dt>
              <dd>{snapshot.state.planning_context?.date ?? "Not set"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Timezone</dt>
              <dd>{snapshot.state.planning_context?.timezone ?? "Not set"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Anchor time</dt>
              <dd>{snapshot.state.planning_context ? formatClock(snapshot.state.planning_context.now) : "Not set"}</dd>
            </div>
          </dl>
        </div>
      </div>

      {hasConflict ? (
        <div className="rounded-[24px] border border-amber-300 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-950">
          <strong className="block">Tradeoff visible</strong>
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
                    {formatClock(block.start)} to {formatClock(block.end)}
                  </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                  Flexible block
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {items.length > 0 ? (
                  items.map((item) => (
                    <div key={item.task_id} className="rounded-2xl bg-white px-4 py-3 shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <strong className="text-slate-900">{item.title}</strong>
                        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">
                          Queue {item.queue_position}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {formatClock(item.start)} to {formatClock(item.end)}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No task is placed in this block yet.</p>
                )}
              </div>
            </article>
          ))}
        </div>

        <aside className="rounded-[24px] border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Ordered Queue</p>
          <div className="mt-4 space-y-3">
            {preview?.response.scheduled.length ? (
              preview.response.scheduled.map((entry) => (
                <div key={entry.task_id} className="rounded-2xl bg-slate-50 px-4 py-3">
                  <div className="text-sm font-semibold text-slate-900">{entry.title}</div>
                  <div className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                    {formatClock(entry.start)} to {formatClock(entry.end)}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">The queue will appear here after preview generation.</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
