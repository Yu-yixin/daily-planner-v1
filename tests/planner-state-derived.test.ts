import { describe, expect, it } from "vitest";

import {
  getCurrentTask,
  getNextTask,
  getRemainingDuration,
  type PlannerStateLike,
} from "@/lib/planner-state/derived";
import {
  detectDuplicateIds,
  detectInvalidTimes,
  detectOrphanScheduleReferences,
  detectOverlappingTasks,
  reconcilePlannerState,
} from "@/lib/planner-state/reconcile";

describe("planner derived state", () => {
  it("derives the current task from schedule blocks", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [
        { id: "task-1", title: "Write schema" },
        { id: "task-2", title: "Review test plan" },
      ],
      schedule: [
        {
          id: "slot-1",
          task_id: "task-1",
          title: "Write schema",
          start_at: "2026-05-16T09:00:00.000Z",
          end_at: "2026-05-16T10:00:00.000Z",
        },
        {
          id: "slot-2",
          task_id: "task-2",
          title: "Review test plan",
          start_at: "2026-05-16T10:30:00.000Z",
          end_at: "2026-05-16T11:15:00.000Z",
        },
      ],
    };

    const current = getCurrentTask(state, new Date("2026-05-16T09:20:00.000Z"));

    expect(current).toMatchObject({
      task_id: "task-1",
      schedule_id: "slot-1",
      title: "Write schema",
      duration_min: 60,
    });
  });

  it("derives the next task from schedule order", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [
        { id: "task-1", title: "Write schema" },
        { id: "task-2", title: "Review test plan" },
      ],
      schedule: [
        {
          id: "slot-1",
          task_id: "task-1",
          title: "Write schema",
          start_at: "2026-05-16T09:00:00.000Z",
          end_at: "2026-05-16T10:00:00.000Z",
        },
        {
          id: "slot-2",
          task_id: "task-2",
          title: "Review test plan",
          start_at: "2026-05-16T10:30:00.000Z",
          end_at: "2026-05-16T11:15:00.000Z",
        },
      ],
    };

    const next = getNextTask(state, new Date("2026-05-16T10:05:00.000Z"));

    expect(next).toMatchObject({
      task_id: "task-2",
      schedule_id: "slot-2",
      title: "Review test plan",
      duration_min: 45,
    });
  });

  it("computes the remaining duration for the active task", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [{ id: "task-1", title: "Write schema" }],
      schedule: [
        {
          id: "slot-1",
          task_id: "task-1",
          title: "Write schema",
          start_at: "2026-05-16T09:00:00.000Z",
          end_at: "2026-05-16T10:00:00.000Z",
        },
      ],
    };

    expect(getRemainingDuration(state, new Date("2026-05-16T09:41:00.000Z"))).toBe(19);
    expect(getRemainingDuration(state, new Date("2026-05-16T10:15:00.000Z"))).toBe(0);
  });

  it("falls back to task planned times when schedule is absent", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [
        {
          id: "task-1",
          title: "Write schema",
          planned_start: "09:00",
          planned_end: "10:00",
        },
      ],
    };

    const current = getCurrentTask(state, new Date("2026-05-16T09:20:00"));

    expect(current).toMatchObject({
      task_id: "task-1",
      schedule_id: "task-1",
      title: "Write schema",
      duration_min: 60,
    });
  });
});

describe("planner reconciliation", () => {
  it("detects duplicate ids across tasks and schedule items", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [{ id: "task-1" }, { id: "task-1" }],
      schedule: [
        { id: "slot-1", task_id: "task-1", start: "09:00", end: "10:00" },
        { id: "slot-1", task_id: "task-1", start: "10:30", end: "11:00" },
      ],
    };

    expect(detectDuplicateIds(state)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "duplicate_ids", path: "tasks[1].id" }),
        expect.objectContaining({ type: "duplicate_ids", path: "schedule[1].id" }),
      ]),
    );
  });

  it("detects invalid times for tasks and schedule items", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [
        {
          id: "task-1",
          planned_start: "11:00",
          planned_end: "10:00",
        },
      ],
      schedule: [{ id: "slot-1", task_id: "task-1", start: "nope", end: "10:00" }],
    };

    expect(detectInvalidTimes(state)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "invalid_times", path: "tasks[0]" }),
        expect.objectContaining({ type: "invalid_times", path: "schedule[0]" }),
      ]),
    );
  });

  it("detects overlapping schedule items", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [{ id: "task-1" }, { id: "task-2" }],
      schedule: [
        { id: "slot-1", task_id: "task-1", start: "09:00", end: "10:00" },
        { id: "slot-2", task_id: "task-2", start: "09:30", end: "10:15" },
      ],
    };

    expect(detectOverlappingTasks(state)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "overlapping_tasks", path: "schedule[1]" }),
      ]),
    );
  });

  it("detects orphan schedule references", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [{ id: "task-1" }],
      schedule: [{ id: "slot-1", task_id: "task-2", start: "09:00", end: "10:00" }],
    };

    expect(detectOrphanScheduleReferences(state)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "orphan_schedule_references", path: "schedule[0]" }),
      ]),
    );
  });

  it("aggregates reconciliation issues in a stable order", () => {
    const state: PlannerStateLike = {
      date: "2026-05-16",
      tasks: [{ id: "task-1" }, { id: "task-1" }],
      schedule: [
        { id: "slot-1", task_id: "missing-task", start: "09:00", end: "10:00" },
        { id: "slot-2", task_id: "missing-task", start: "09:30", end: "10:30" },
      ],
    };

    expect(reconcilePlannerState(state).map((issue) => issue.type)).toEqual([
      "orphan_schedule_references",
      "orphan_schedule_references",
      "overlapping_tasks",
      "duplicate_ids",
    ]);
  });
});
