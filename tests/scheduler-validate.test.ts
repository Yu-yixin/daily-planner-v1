import { describe, expect, it } from "vitest";

import { applyDeepSeekUpdates, applyDraggedScheduleItem } from "@/lib/scheduler/apply-updates";
import { validateScheduleState } from "@/lib/scheduler/validate";
import type { DeepSeekResponse, ScheduleItem, Task } from "@/lib/state/schema";

const baseTasks: Task[] = [
  {
    id: "task-1",
    title: "Probability review",
    description: "Study probability.",
    category: "study",
    priority: "high",
    estimated_minutes: 120,
    energy_required: "medium",
    anxiety_level: "medium",
    status: "pending",
    due: null,
  },
];

const baseSchedule: ScheduleItem[] = [
  {
    id: "hard-1",
    title: "Lunch",
    start: "12:00",
    end: "13:00",
    flexible: true,
    earliest_start: "12:00",
    latest_end: "13:00",
    lock_level: "hard",
    type: "meal",
    status: "pending",
    source_task_id: null,
  },
];

describe("scheduler validation", () => {
  it("rejects invalid HH:mm values", () => {
    const result = validateScheduleState({
      tasks: baseTasks,
      schedule: [
        {
          ...baseSchedule[0],
          start: "9:00",
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected invalid schedule result.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "invalid_time",
          path: "schedule[0].start",
        }),
      ]),
    );
  });

  it("rejects linked source_task_id values that do not exist", () => {
    const result = validateScheduleState({
      tasks: baseTasks,
      schedule: [
        {
          ...baseSchedule[0],
          id: "slot-1",
          title: "Ghost link",
          start: "09:00",
          end: "10:00",
          earliest_start: "09:00",
          latest_end: "10:00",
          lock_level: "soft",
          type: "deep_work",
          source_task_id: "missing-task",
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected invalid schedule result.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "unknown_source_task",
          path: "schedule[0].source_task_id",
        }),
      ]),
    );
  });

  it("rejects overlaps with hard blocks", () => {
    const result = validateScheduleState({
      tasks: baseTasks,
      schedule: [
        ...baseSchedule,
        {
          id: "slot-1",
          title: "Overlapping focus",
          start: "12:30",
          end: "13:30",
          flexible: true,
          earliest_start: "12:30",
          latest_end: "13:30",
          lock_level: "soft",
          type: "deep_work",
          status: "pending",
          source_task_id: "task-1",
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected invalid schedule result.");
    }

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "overlapping_hard_block",
          path: "schedule[1]",
        }),
      ]),
    );
  });

  it("applies valid chat-driven updates", () => {
    const response: DeepSeekResponse = {
      assistant_message: "Planned your focus block.",
      needs_user_reply: false,
      questions: [],
      task_updates: [
        {
          operation: "create",
          task: {
            id: "task-2",
            title: "Run schedule app",
            description: "Ship the interaction loop.",
            category: "project",
            priority: "high",
            estimated_minutes: 90,
            energy_required: "medium",
            anxiety_level: "medium",
            status: "pending",
            due: null,
          },
        },
      ],
      schedule_updates: [
        {
          operation: "create",
          item: {
            id: "slot-2",
            title: "Run schedule app",
            start: "14:00",
            end: "15:30",
            flexible: true,
            earliest_start: "14:00",
            latest_end: "16:00",
            lock_level: "soft",
            type: "deep_work",
            status: "pending",
            source_task_id: "task-2",
          },
        },
      ],
      rest_suggestion: {
        should_insert: false,
        reason: "",
        suggested_minutes: null,
      },
    };

    const result = applyDeepSeekUpdates({
      tasks: baseTasks,
      schedule: baseSchedule,
      response,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(`Expected valid update path, got ${JSON.stringify(result.issues)}.`);
    }

    expect(result.tasks).toHaveLength(2);
    expect(result.schedule[1]?.source_task_id).toBe("task-2");
  });

  it("locks dragged items as hard and validates the new placement", () => {
    const result = applyDraggedScheduleItem({
      tasks: baseTasks,
      schedule: [
        ...baseSchedule,
        {
          id: "slot-1",
          title: "Probability review",
          start: "09:00",
          end: "11:00",
          flexible: true,
          earliest_start: "09:00",
          latest_end: "11:00",
          lock_level: "soft",
          type: "deep_work",
          status: "pending",
          source_task_id: "task-1",
        },
      ],
      itemId: "slot-1",
      start: "13:30",
      end: "15:30",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(`Expected dragged update to be valid, got ${JSON.stringify(result.issues)}.`);
    }

    expect(result.schedule.find((item) => item.id === "slot-1")?.lock_level).toBe("hard");
  });
});
