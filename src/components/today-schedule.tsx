"use client";

import { useState } from "react";

import type { ScheduleItem } from "@/lib/state/schema";
import { minutesToTime, timeToMinutes } from "@/lib/utils";

type TodayScheduleProps = {
  busyItemId: string | null;
  onMove: (itemId: string, start: string, end: string) => Promise<void>;
  schedule: ScheduleItem[];
};

function buildSlots(): string[] {
  const slots: string[] = [];
  for (let minutes = 6 * 60; minutes <= 22 * 60; minutes += 30) {
    slots.push(minutesToTime(minutes));
  }
  return slots;
}

function getDurationMinutes(item: ScheduleItem): number {
  return timeToMinutes(item.end) - timeToMinutes(item.start);
}

function sortSchedule(schedule: ScheduleItem[]): ScheduleItem[] {
  return [...schedule].sort((left, right) => left.start.localeCompare(right.start));
}

export function TodaySchedule({ busyItemId, onMove, schedule }: TodayScheduleProps): React.ReactElement {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const slots = buildSlots();
  const orderedSchedule = sortSchedule(schedule);

  return (
    <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_18px_60px_rgba(15,23,42,0.08)]">
      <div className="mb-4 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-700">Today</p>
        <h2 className="text-2xl font-semibold text-slate-950">Schedule blocks</h2>
        <p className="text-sm text-slate-600">Drag a block onto a time slot. Saved drags become hard-locked.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_220px]">
        <div className="space-y-3">
          {orderedSchedule.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-sm text-slate-500">
              No schedule blocks yet. Ask DeepSeek to plan your day first.
            </div>
          ) : null}

          {orderedSchedule.map((item) => (
            <article
              key={item.id}
              aria-label={`Schedule block ${item.title}`}
              className="rounded-[24px] border border-slate-200 bg-slate-50 p-4 shadow-sm"
              draggable={busyItemId !== item.id}
              onDragStart={() => setDraggingId(item.id)}
              onDragEnd={() => setDraggingId(null)}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {item.start} - {item.end}
                  </p>
                </div>
                <div className="rounded-full bg-slate-950 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-white">
                  {item.lock_level}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                <span className="rounded-full bg-white px-3 py-1">{item.type}</span>
                <span className="rounded-full bg-white px-3 py-1">{item.status}</span>
                {busyItemId === item.id ? <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">Saving…</span> : null}
              </div>
            </article>
          ))}
        </div>

        <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-3">
          <div className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Drop Targets</div>
          <div className="grid max-h-[560px] gap-2 overflow-y-auto pr-1">
            {slots.map((slot) => (
              <button
                key={slot}
                className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left text-sm text-slate-700 transition hover:border-slate-950 hover:bg-slate-950 hover:text-white"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (!draggingId) {
                    return;
                  }

                  const item = orderedSchedule.find((candidate) => candidate.id === draggingId);
                  if (!item) {
                    setDraggingId(null);
                    return;
                  }

                  const durationMinutes = getDurationMinutes(item);
                  const nextEnd = minutesToTime(timeToMinutes(slot) + durationMinutes);
                  void onMove(item.id, slot, nextEnd);
                  setDraggingId(null);
                }}
                type="button"
              >
                Drop at {slot}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
