import { describe, expect, it } from "vitest";

import { PLANNER_STATE_VERSION, type PlannerState } from "@/lib/planner-state/schema";
import { createEmptyPlannerFrontendIntegrationState } from "@/lib/planner-frontend-integration/schema";
import { validatePlannerState } from "@/lib/planner-state/validate";

function buildValidState(): PlannerState {
  return {
    version: PLANNER_STATE_VERSION,
    date: "2026-05-16",
    tasks: [
      {
        id: "task-1",
        title: "Write planner schema",
        description: "Define the planner state contract.",
        category: "project",
        priority: "high",
        estimated_minutes: 60,
        energy_required: "high",
        anxiety_level: "medium",
        status: "pending",
        due: null,
        source_order: 0,
        importance: 5,
        urgency: 5,
        type: "coding",
        tags: ["architecture"],
        actual_minutes: null,
        ai_reason_hidden: "Important setup work.",
      },
      {
        id: "task-2",
        title: "Add validation tests",
        description: "Cover planner-state invariants.",
        category: "project",
        priority: "medium",
        estimated_minutes: 45,
        energy_required: "medium",
        anxiety_level: "low",
        status: "pending",
        due: null,
        source_order: 1,
        importance: 3,
        urgency: 3,
        type: "coding",
        tags: ["tests"],
        actual_minutes: null,
        ai_reason_hidden: null,
      },
    ],
    schedule: [
      {
        id: "slot-1",
        task_id: "task-1",
        title: "Write planner schema",
        start_at: "09:00",
        end_at: "10:00",
        earliest_start_at: "09:00",
        latest_end_at: "10:00",
        lock_level: "soft",
        type: "deep_work",
        status: "pending",
        flexible: true,
      },
      {
        id: "slot-2",
        task_id: "task-2",
        title: "Add validation tests",
        start_at: "10:30",
        end_at: "11:15",
        earliest_start_at: "10:30",
        latest_end_at: "11:15",
        lock_level: "soft",
        type: "deep_work",
        status: "pending",
        flexible: true,
      },
    ],
    conversational_intake_snapshot: {
      messages: [
        {
          id: "msg-1",
          role: "user",
          content: "I need to stabilize planner state.",
          created_at: "2026-05-16T08:55:00+01:00",
        },
      ],
      raw_task_input: "Write planner schema, then add tests.",
      latest_questions: [],
      latest_rest_suggestion: null,
    },
    execution_feedback: [
      {
        id: "feedback-1",
        created_at: "2026-05-16T11:20:00+01:00",
        task_id: "task-1",
        new_status: "done",
        actual_minutes: 65,
        energy: 3,
        anxiety: 2,
        note: "Schema landed with targeted tests.",
      },
    ],
    planner_metadata: {
      status: "active",
      timezone: "Europe/London",
      energy: "medium",
      anxiety: 2,
      last_updated: "2026-05-16T11:20:00+01:00",
      created_at: "2026-05-16T08:50:00+01:00",
      updated_at: "2026-05-16T11:20:00+01:00",
      last_runtime: "mock",
    },
    frontend_integration_v1: createEmptyPlannerFrontendIntegrationState(),
  };
}

describe("planner state validation", () => {
  it("accepts a valid versioned planner state", () => {
    expect(validatePlannerState(buildValidState())).toEqual(buildValidState());
  });

  it("rejects duplicate task ids", () => {
    const state = buildValidState();
    state.tasks.push({ ...state.tasks[0] });

    expect(() => validatePlannerState(state)).toThrow(/Duplicate task id/);
  });

  it("rejects duplicate scheduled task ids", () => {
    const state = buildValidState();
    state.schedule.push({
      ...state.schedule[0],
      id: "slot-3",
      start_at: "12:00",
      end_at: "13:00",
      earliest_start_at: "12:00",
      latest_end_at: "13:00",
    });

    expect(() => validatePlannerState(state)).toThrow(/Duplicate scheduled task id/);
  });

  it("rejects duplicate schedule ids", () => {
    const state = buildValidState();
    state.schedule.push({
      ...state.schedule[0],
      task_id: null,
      start_at: "12:00",
      end_at: "13:00",
      earliest_start_at: "12:00",
      latest_end_at: "13:00",
    });

    expect(() => validatePlannerState(state)).toThrow(/Duplicate schedule id/);
  });

  it("rejects orphan schedule references", () => {
    const state = buildValidState();
    state.schedule[1] = {
      ...state.schedule[1],
      task_id: "missing-task",
    };

    expect(() => validatePlannerState(state)).toThrow(/references missing task/);
  });

  it("rejects invalid time ordering", () => {
    const state = buildValidState();
    state.schedule[0] = {
      ...state.schedule[0],
      start_at: "10:00",
      end_at: "10:00",
    };

    expect(() => validatePlannerState(state)).toThrow(/must end after it starts/);
  });

  it("rejects schedules that are not sorted by time", () => {
    const state = buildValidState();
    state.schedule = [state.schedule[1], state.schedule[0]];

    expect(() => validatePlannerState(state)).toThrow(/Schedule must stay sorted by time/);
  });

  it("rejects persisted derived state like current_task", () => {
    const state = {
      ...buildValidState(),
      current_task: {
        id: "task-1",
      },
    };

    expect(() => validatePlannerState(state as PlannerState)).toThrow();
  });
});
