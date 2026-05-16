import { describe, expect, it } from "vitest";

import { runAgentPlannerV1, type AgentPlannerV1Input } from "@/lib/agent-planner-v1";

function buildBaseInput(): AgentPlannerV1Input {
  return {
    date: "2026-05-16",
    timezone: "Europe/London",
    now: "2026-05-16T09:00:00+01:00",
    tasks: [
      {
        id: "task-a",
        title: "Write architecture note",
        dependency: [],
        deadline: "2026-05-16T12:00:00+01:00",
        duration: 60,
        focus_requirement: 4,
        reasoning_requirement: 4,
        neural_arousal_requirement: 3,
      },
      {
        id: "task-b",
        title: "Reply to partner team",
        dependency: [],
        deadline: "2026-05-16T18:00:00+01:00",
        duration: 30,
        focus_requirement: 2,
        reasoning_requirement: 2,
        neural_arousal_requirement: 2,
      },
      {
        id: "task-c",
        title: "Prepare follow-up summary",
        dependency: ["task-a"],
        deadline: "2026-05-16T19:00:00+01:00",
        duration: 30,
        focus_requirement: 3,
        reasoning_requirement: 3,
        neural_arousal_requirement: 2,
      },
    ],
    user_state: {
      current_focus_capacity: 4,
      current_reasoning_capacity: 4,
      current_neural_arousal: 3,
    },
    time_blocks: [
      {
        id: "block-morning",
        start: "2026-05-16T09:00:00+01:00",
        end: "2026-05-16T11:00:00+01:00",
        label: "Morning",
      },
      {
        id: "block-afternoon",
        start: "2026-05-16T13:00:00+01:00",
        end: "2026-05-16T16:00:00+01:00",
        label: "Afternoon",
      },
    ],
    completed_task_ids: [],
  };
}

describe("agent planner v1", () => {
  it("schedules deterministic single-day output with explicit traces", () => {
    const result = runAgentPlannerV1(buildBaseInput());

    expect(result.schedule_format).toBe("hybrid_timeblock_queue");
    expect(result.scheduled.map((entry) => entry.task_id)).toEqual(["task-a", "task-b", "task-c"]);
    expect(result.unschedulable_task_ids).toEqual([]);
    expect(result.conflicts).toEqual([]);
    expect(result.decision_trace).toHaveLength(3);
    expect(result.decision_trace[0]).toMatchObject({
      task_id: "task-a",
      outcome: "scheduled",
    });
  });

  it("returns identical output for identical input", () => {
    const input = buildBaseInput();

    expect(runAgentPlannerV1(input)).toEqual(runAgentPlannerV1(input));
  });

  it("rejects cyclic dependencies", () => {
    const input = buildBaseInput();
    input.tasks = input.tasks.map((task) => ({ ...task }));
    input.tasks[0] = {
      ...input.tasks[0],
      dependency: ["task-c"],
    };

    expect(() => runAgentPlannerV1(input)).toThrow(/Cyclic dependency detected/);
  });

  it("filters overload tasks before ranking", () => {
    const input = buildBaseInput();
    input.tasks.push({
      id: "task-overload",
      title: "Deep research sprint",
      dependency: [],
      deadline: "2026-05-16T17:00:00+01:00",
      duration: 45,
      focus_requirement: 5,
      reasoning_requirement: 5,
      neural_arousal_requirement: 5,
    });

    const result = runAgentPlannerV1(input);

    expect(result.unschedulable_task_ids).toContain("task-overload");
    expect(result.scheduled.map((entry) => entry.task_id)).not.toContain("task-overload");
    expect(result.decision_trace.find((trace) => trace.task_id === "task-overload")).toMatchObject({
      outcome: "unschedulable",
      failure_reasons: expect.arrayContaining([
        "focus_requirement_exceeds_current_capacity",
        "reasoning_requirement_exceeds_current_capacity",
        "neural_arousal_requirement_exceeds_current_capacity",
      ]),
    });
  });

  it("returns explicit tradeoff conflicts when an urgent task cannot fit the current block", () => {
    const input = buildBaseInput();
    input.tasks = [
      {
        id: "task-urgent",
        title: "Finish deadline brief",
        dependency: [],
        deadline: "2026-05-16T10:30:00+01:00",
        duration: 90,
        focus_requirement: 3,
        reasoning_requirement: 3,
        neural_arousal_requirement: 3,
      },
      {
        id: "task-small",
        title: "Send short update",
        dependency: [],
        deadline: "2026-05-16T16:00:00+01:00",
        duration: 30,
        focus_requirement: 2,
        reasoning_requirement: 2,
        neural_arousal_requirement: 2,
      },
    ];
    input.time_blocks = [
      {
        id: "block-current",
        start: "2026-05-16T09:00:00+01:00",
        end: "2026-05-16T10:00:00+01:00",
        label: "Current block",
      },
    ];

    const result = runAgentPlannerV1(input);

    expect(result.scheduled).toEqual([]);
    expect(result.conflicts).toEqual([
      expect.objectContaining({
        type: "duration_vs_deadline",
        task_id: "task-urgent",
        competing_task_id: "task-small",
      }),
    ]);
    expect(result.decision_trace.find((trace) => trace.task_id === "task-urgent")).toMatchObject({
      outcome: "conflict",
    });
  });
});
