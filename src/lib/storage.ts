import { existsSync } from "node:fs";

import type { DayState, PlannerEvent, TaskStatus } from "@/lib/schema";

import { createEmptyPlannerState, dayStateToPlannerState, plannerStateToDayState } from "@/lib/planner-state/adapters";
import {
  ensurePlannerState,
  readPlannerState,
  resolvePlannerStatePaths,
  type PlannerStatePaths as StoragePaths,
  writePlannerState,
} from "@/lib/planner-state/store";
import { canTransition } from "@/lib/state-machine";
import { timeToMinutes } from "@/lib/utils";

export type { StoragePaths };

export function resolveStoragePaths(baseDir = process.cwd()): StoragePaths {
  return resolvePlannerStatePaths(baseDir);
}

export async function ensureCurrentDay(paths = resolveStoragePaths()): Promise<DayState> {
  const state = await ensurePlannerState(paths);
  return plannerStateToDayState(state);
}

export async function readCurrentDay(paths = resolveStoragePaths()): Promise<DayState> {
  const state = await readPlannerState(paths);
  return plannerStateToDayState(state);
}

function activeStatuses(): TaskStatus[] {
  return ["pending", "doing", "blocked", "not_done", "rescheduled"];
}

function allowsExplicitReopen(eventType: PlannerEvent["type"] | undefined): boolean {
  return eventType === "task_feedback";
}

function validateCurrentTask(state: DayState): void {
  if (state.current_task_id === null) {
    const hasActive = state.tasks.some((task) => activeStatuses().includes(task.status));
    if (hasActive) {
      throw new Error("current_task_id cannot be null while active tasks remain.");
    }
    return;
  }

  if (!state.tasks.some((task) => task.id === state.current_task_id)) {
    throw new Error(`current_task_id "${state.current_task_id}" does not reference a real task.`);
  }
}

function validateTaskWindows(state: DayState): void {
  const windows = state.tasks
    .filter((task) => task.planned_start && task.planned_end)
    .map((task) => ({
      id: task.id,
      start: timeToMinutes(task.planned_start as string),
      end: timeToMinutes(task.planned_end as string),
    }))
    .sort((left, right) => left.start - right.start);

  for (let index = 0; index < windows.length; index += 1) {
    const current = windows[index];
    if (current.start >= current.end) {
      throw new Error(`Task "${current.id}" has an invalid planned time range.`);
    }

    const previous = windows[index - 1];
    if (previous && previous.end > current.start) {
      throw new Error(`Task "${current.id}" overlaps task "${previous.id}".`);
    }
  }
}

function validateLegacyTransition(previous: DayState | null, next: DayState): void {
  validateCurrentTask(next);
  validateTaskWindows(next);

  const ids = new Set<string>();
  next.tasks.forEach((task) => {
    if (ids.has(task.id)) {
      throw new Error(`Duplicate task id "${task.id}" detected.`);
    }
    ids.add(task.id);
  });

  if (!previous) {
    return;
  }

  const latestEventType = next.events.at(-1)?.type;
  const previousEvents = new Set(previous.events.map((event) => event.id));
  for (const eventId of previousEvents) {
    if (!next.events.some((event) => event.id === eventId)) {
      throw new Error(`Event history was not preserved for event "${eventId}".`);
    }
  }

  const previousTasks = new Map(previous.tasks.map((task) => [task.id, task]));
  next.tasks.forEach((task) => {
    const prior = previousTasks.get(task.id);
    if (!prior) {
      return;
    }

    if (task.feedback_history.length < prior.feedback_history.length) {
      throw new Error(`Feedback history was not preserved for task "${task.id}".`);
    }

    if (prior.status === "done" && task.status === "pending" && !allowsExplicitReopen(latestEventType)) {
      throw new Error(`Done task "${task.id}" cannot become pending without an explicit reopening event.`);
    }

    if (prior.status !== task.status && !canTransition(prior.status, task.status)) {
      const explicitViaDoing = canTransition(prior.status, "doing") && canTransition("doing", task.status);
      if (!explicitViaDoing) {
        throw new Error(`Invalid status transition for task "${task.id}": ${prior.status} -> ${task.status}.`);
      }
    }
  });
}

export async function writeCurrentDay(state: DayState, paths = resolveStoragePaths()): Promise<void> {
  const previous = existsSync(paths.currentDayPath) ? await readCurrentDay(paths) : null;
  validateLegacyTransition(previous, state);
  const existing = existsSync(paths.currentDayPath)
    ? await readPlannerState(paths, new Date(state.current_user_state.last_updated))
    : createEmptyPlannerState(new Date(state.current_user_state.last_updated));
  await writePlannerState(dayStateToPlannerState(state, existing), paths);
}
