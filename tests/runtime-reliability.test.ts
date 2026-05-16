import { describe, expect, it } from "vitest";

import { createBaseDay } from "@/lib/default-day";
import { runMockPlanner, buildPlannerInput, createEvent } from "@/lib/planner/mock";
import type { DayState, PlannerEvent, PlannerTask, TaskStatus } from "@/lib/schema";
import { canTransition } from "@/lib/state-machine";
import { timeToMinutes } from "@/lib/utils";

function assertNoDuplicateTaskIds(state: DayState): void {
  expect(new Set(state.tasks.map((task) => task.id)).size).toBe(state.tasks.length);
}

function assertCurrentTaskValid(state: DayState): void {
  const activeStatuses: TaskStatus[] = ["pending", "doing", "blocked", "not_done", "rescheduled"];
  if (state.current_task_id === null) {
    expect(state.tasks.some((task) => activeStatuses.includes(task.status))).toBe(false);
    return;
  }

  expect(state.tasks.some((task) => task.id === state.current_task_id)).toBe(true);
}

function assertNoScheduleOverlap(state: DayState): void {
  const windows = state.tasks
    .filter((task) => task.planned_start && task.planned_end)
    .map((task) => ({
      id: task.id,
      start: timeToMinutes(task.planned_start as string),
      end: timeToMinutes(task.planned_end as string),
    }))
    .sort((left, right) => left.start - right.start);

  for (let index = 1; index < windows.length; index += 1) {
    expect(windows[index - 1].end <= windows[index].start).toBe(true);
  }
}

function assertFeedbackAndEventsPreserved(previous: DayState, next: DayState): void {
  const previousTasks = new Map(previous.tasks.map((task) => [task.id, task]));

  next.tasks.forEach((task) => {
    const prior = previousTasks.get(task.id);
    if (!prior) {
      return;
    }

    expect(task.feedback_history.length).toBeGreaterThanOrEqual(prior.feedback_history.length);
  });

  expect(next.events.length).toBeGreaterThanOrEqual(previous.events.length);
  previous.events.forEach((event) => {
    expect(next.events.some((candidate) => candidate.id === event.id)).toBe(true);
  });
}

function assertNoInvalidStatusTransition(previous: DayState, next: DayState): void {
  const previousTasks = new Map(previous.tasks.map((task) => [task.id, task]));

  next.tasks.forEach((task) => {
    const prior = previousTasks.get(task.id);
    if (!prior || prior.status === task.status) {
      return;
    }

    const direct = canTransition(prior.status, task.status);
    const viaDoing = canTransition(prior.status, "doing") && canTransition("doing", task.status);
    expect(direct || viaDoing).toBe(true);
  });
}

function applyEvent(current: DayState, event: PlannerEvent): DayState {
  return runMockPlanner(buildPlannerInput(current, event)).updated_state;
}

function findTask(tasks: PlannerTask[], title: string): PlannerTask {
  const task = tasks.find((candidate) => candidate.title.includes(title));
  if (!task) {
    throw new Error(`Missing task with title containing "${title}".`);
  }
  return task;
}

describe("runtime reliability stress replay", () => {
  it("preserves planner invariants across repeated mutations", () => {
    const initial = createBaseDay(new Date("2026-05-16T09:00:00+01:00"));
    let state = applyEvent(
      initial,
      createEvent({
        type: "add_tasks_from_natural_language",
        task_id: null,
        payload: {
          raw_input: "Write planner schema 60m\nReply to emails 30m\nGo to gym 45m\nReview test plan 40m",
        },
      }),
    );

    const firstTask = findTask(state.tasks, "Write planner schema");
    const secondTask = findTask(state.tasks, "Reply to emails");
    const thirdTask = findTask(state.tasks, "Go to gym");

    const actions: PlannerEvent[] = [
      createEvent({
        type: "task_feedback",
        task_id: firstTask.id,
        payload: {
          new_status: "done",
          actual_minutes: 65,
          energy: 3,
          anxiety: 2,
          note: "Finished cleanly.",
        },
      }),
      createEvent({
        type: "task_feedback",
        task_id: secondTask.id,
        payload: {
          new_status: "blocked",
          actual_minutes: 10,
          energy: 2,
          anxiety: 3,
          note: "Waiting on a reply.",
        },
      }),
      createEvent({
        type: "task_feedback",
        task_id: thirdTask.id,
        payload: {
          new_status: "skipped",
          actual_minutes: null,
          energy: 2,
          anxiety: 2,
          note: "Skipping for today.",
        },
      }),
      createEvent({
        type: "update_user_state",
        task_id: null,
        payload: {
          energy: 4,
          anxiety: 1,
          note: "Feeling more focused.",
        },
      }),
      ...Array.from({ length: 20 }, () =>
        createEvent({
          type: "regenerate_schedule",
          task_id: null,
          payload: {
            note: "Stress replay regeneration.",
          },
        }),
      ),
    ];

    for (const action of actions) {
      const previous = state;
      state = applyEvent(state, action);
      assertNoDuplicateTaskIds(state);
      assertCurrentTaskValid(state);
      assertNoScheduleOverlap(state);
      assertFeedbackAndEventsPreserved(previous, state);
      assertNoInvalidStatusTransition(previous, state);
    }
  });
});
