import { describe, expect, it } from "vitest";

import { planCurrentTask, scheduleStructuredTasks } from "@/lib/current-task-planner";
import type { StructuredTask } from "@/lib/conversational/schema";

const tasks: StructuredTask[] = [
  {
    id: "task-1",
    title: "Reply to emails",
    duration_min: 30,
    priority: "low",
    description: "Inbox cleanup.",
    source_order: 1,
  },
  {
    id: "task-2",
    title: "Write planner schema",
    duration_min: 60,
    priority: "high",
    description: "Define the contract.",
    source_order: 2,
  },
  {
    id: "task-3",
    title: "Ship API tests",
    duration_min: 45,
    priority: "high",
    description: "Add backend coverage.",
    source_order: 5,
  },
  {
    id: "task-4",
    title: "Review notes",
    duration_min: 20,
    priority: "medium",
    description: "Look through notes.",
    source_order: 0,
  },
];

describe("current-time scheduler", () => {
  it("schedules from the exact injected server time", () => {
    const now = new Date("2026-05-16T10:15:00+01:00");
    const result = planCurrentTask(tasks, now);

    expect(result.generated_at).toBe("2026-05-16T10:15:00+01:00");
    expect(result.current_task.start_at).toBe("2026-05-16T10:15:00+01:00");
    expect(result.current_task.end_at).toBe("2026-05-16T11:15:00+01:00");
  });

  it("orders high before medium before low and preserves source order within priority", () => {
    const now = new Date("2026-05-16T10:15:00+01:00");
    const scheduled = scheduleStructuredTasks(tasks, now);

    expect(scheduled.map((task) => task.id)).toEqual(["task-2", "task-3", "task-4", "task-1"]);
  });

  it("sets the first scheduled task as current task", () => {
    const now = new Date("2026-05-16T10:15:00+01:00");
    const result = planCurrentTask(tasks, now);

    expect(result.current_task.id).toBe("task-2");
    expect(result.current_task.title).toBe("Write planner schema");
  });

  it("chains start_at and end_at from task durations", () => {
    const now = new Date("2026-05-16T10:15:00+01:00");
    const scheduled = scheduleStructuredTasks(tasks, now);

    expect(scheduled[1]).toMatchObject({
      id: "task-3",
      start_at: "2026-05-16T11:15:00+01:00",
      end_at: "2026-05-16T12:00:00+01:00",
    });
    expect(scheduled[3]).toMatchObject({
      id: "task-1",
      start_at: "2026-05-16T12:20:00+01:00",
      end_at: "2026-05-16T12:50:00+01:00",
    });
  });

  it("rejects empty task lists through the request schema", async () => {
    const now = new Date("2026-05-16T10:15:00+01:00");

    expect(() => planCurrentTask([], now)).toThrow("At least one structured task is required.");
  });

  it("pulls the queue earlier to keep legacy planning inside a single day", () => {
    const now = new Date("2026-05-16T23:30:00+01:00");
    const scheduled = scheduleStructuredTasks(
      [
        {
          id: "task-night-1",
          title: "Late task one",
          duration_min: 60,
          priority: "high",
          description: "First late task.",
          source_order: 0,
        },
        {
          id: "task-night-2",
          title: "Late task two",
          duration_min: 30,
          priority: "medium",
          description: "Second late task.",
          source_order: 1,
        },
      ],
      now,
    );

    expect(scheduled).toMatchObject([
      {
        id: "task-night-1",
        start_at: "2026-05-16T22:29:00+01:00",
        end_at: "2026-05-16T23:29:00+01:00",
      },
      {
        id: "task-night-2",
        start_at: "2026-05-16T23:29:00+01:00",
        end_at: "2026-05-16T23:59:00+01:00",
      },
    ]);
  });
});
