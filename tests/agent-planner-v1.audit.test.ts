import { readFileSync } from "node:fs";
import path from "node:path";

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

function stableBytes(value: unknown): string {
  return JSON.stringify(value);
}

describe("agent planner v1 audit matrix", () => {
  it("keeps dependency-blocked tasks out of ranking and preserves stable dependency unlocking order", () => {
    const input = buildBaseInput();
    input.tasks = [
      {
        id: "task-unlocker",
        title: "Unlock downstream work",
        dependency: [],
        deadline: "2026-05-16T12:00:00+01:00",
        duration: 30,
        focus_requirement: 3,
        reasoning_requirement: 3,
        neural_arousal_requirement: 3,
      },
      {
        id: "task-child",
        title: "Child task",
        dependency: ["task-unlocker"],
        deadline: "2026-05-16T14:00:00+01:00",
        duration: 30,
        focus_requirement: 3,
        reasoning_requirement: 3,
        neural_arousal_requirement: 3,
      },
      {
        id: "task-disconnected",
        title: "Disconnected task",
        dependency: [],
        deadline: "2026-05-16T18:00:00+01:00",
        duration: 30,
        focus_requirement: 2,
        reasoning_requirement: 2,
        neural_arousal_requirement: 2,
      },
    ];
    input.time_blocks = [
      {
        id: "block-1",
        start: "2026-05-16T09:00:00+01:00",
        end: "2026-05-16T11:00:00+01:00",
        label: "Morning",
      },
    ];

    const result = runAgentPlannerV1(input);

    expect(result.scheduled.map((entry) => entry.task_id)).toEqual([
      "task-unlocker",
      "task-child",
      "task-disconnected",
    ]);

    const childTrace = result.decision_trace.find((trace) => trace.task_id === "task-child");
    expect(childTrace).toMatchObject({
      outcome: "scheduled",
      hard_constraint_results: {
        dependencies_completed: true,
      },
    });

    const pendingBeforeUnlock = runAgentPlannerV1({
      ...input,
      time_blocks: [
        {
          id: "block-1",
          start: "2026-05-16T09:00:00+01:00",
          end: "2026-05-16T09:20:00+01:00",
          label: "First block",
        },
      ],
    });
    const blockedTrace = pendingBeforeUnlock.decision_trace.find((trace) => trace.task_id === "task-child");
    expect(blockedTrace).toMatchObject({
      outcome: "deferred",
      hard_constraint_results: {
        dependencies_completed: false,
      },
      ranking_vector: null,
    });
  });

  it("rejects direct, indirect, and deep cycles deterministically", () => {
    const cases: AgentPlannerV1Input[] = [
      {
        ...buildBaseInput(),
        tasks: [
          {
            id: "a",
            title: "A",
            dependency: ["b"],
            deadline: "2026-05-16T12:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
          {
            id: "b",
            title: "B",
            dependency: ["a"],
            deadline: "2026-05-16T13:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
        ],
      },
      {
        ...buildBaseInput(),
        tasks: [
          {
            id: "a",
            title: "A",
            dependency: ["b"],
            deadline: "2026-05-16T12:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
          {
            id: "b",
            title: "B",
            dependency: ["c"],
            deadline: "2026-05-16T13:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
          {
            id: "c",
            title: "C",
            dependency: ["a"],
            deadline: "2026-05-16T14:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
        ],
      },
      {
        ...buildBaseInput(),
        tasks: [
          {
            id: "a",
            title: "A",
            dependency: ["b"],
            deadline: "2026-05-16T12:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
          {
            id: "b",
            title: "B",
            dependency: ["c"],
            deadline: "2026-05-16T13:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
          {
            id: "c",
            title: "C",
            dependency: ["d"],
            deadline: "2026-05-16T14:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
          {
            id: "d",
            title: "D",
            dependency: ["a"],
            deadline: "2026-05-16T15:00:00+01:00",
            duration: 30,
            focus_requirement: 1,
            reasoning_requirement: 1,
            neural_arousal_requirement: 1,
          },
        ],
      },
    ];

    for (const input of cases) {
      const first = () => runAgentPlannerV1(input);
      const second = () => runAgentPlannerV1(input);

      expect(first).toThrow(/Cyclic dependency detected/);
      expect(second).toThrow(/Cyclic dependency detected/);
      try {
        first();
      } catch (error) {
        const firstMessage = error instanceof Error ? error.message : String(error);
        try {
          second();
        } catch (innerError) {
          const secondMessage = innerError instanceof Error ? innerError.message : String(innerError);
          expect(secondMessage).toBe(firstMessage);
        }
      }
    }
  });

  it("rejects illegal time blocks deterministically", () => {
    const invalidCases: Array<{ name: string; mutate: (input: AgentPlannerV1Input) => AgentPlannerV1Input; pattern: RegExp }> = [
      {
        name: "cross-midnight",
        mutate: (input) => ({
          ...input,
          time_blocks: [
            {
              id: "block-1",
              start: "2026-05-16T23:30:00+01:00",
              end: "2026-05-17T00:30:00+01:00",
              label: "Late",
            },
          ],
        }),
        pattern: /must stay on 2026-05-16/,
      },
      {
        name: "zero-length",
        mutate: (input) => ({
          ...input,
          time_blocks: [
            {
              id: "block-1",
              start: "2026-05-16T09:00:00+01:00",
              end: "2026-05-16T09:00:00+01:00",
              label: "Zero",
            },
          ],
        }),
        pattern: /must end after it starts/,
      },
      {
        name: "overlap",
        mutate: (input) => ({
          ...input,
          time_blocks: [
            {
              id: "block-1",
              start: "2026-05-16T09:00:00+01:00",
              end: "2026-05-16T10:00:00+01:00",
              label: "One",
            },
            {
              id: "block-2",
              start: "2026-05-16T09:30:00+01:00",
              end: "2026-05-16T10:30:00+01:00",
              label: "Two",
            },
          ],
        }),
        pattern: /overlaps time block/,
      },
      {
        name: "now-date-mismatch",
        mutate: (input) => ({
          ...input,
          now: "2026-05-17T09:00:00+01:00",
        }),
        pattern: /now must stay on 2026-05-16/,
      },
    ];

    for (const testCase of invalidCases) {
      expect(() => runAgentPlannerV1(testCase.mutate(buildBaseInput()))).toThrow(testCase.pattern);
    }
  });

  it("returns deadline vs state-match conflicts with ranking vectors tied to real candidates", () => {
    const input = buildBaseInput();
    input.tasks = [
      {
        id: "task-urgent",
        title: "Urgent but lighter-match task",
        dependency: [],
        deadline: "2026-05-16T10:30:00+01:00",
        duration: 30,
        focus_requirement: 3,
        reasoning_requirement: 3,
        neural_arousal_requirement: 3,
      },
      {
        id: "task-perfect",
        title: "Perfect state match task",
        dependency: [],
        deadline: "2026-05-16T16:30:00+01:00",
        duration: 30,
        focus_requirement: 4,
        reasoning_requirement: 4,
        neural_arousal_requirement: 4,
      },
    ];
    input.user_state = {
      current_focus_capacity: 4,
      current_reasoning_capacity: 4,
      current_neural_arousal: 4,
    };
    input.time_blocks = [
      {
        id: "block-1",
        start: "2026-05-16T09:00:00+01:00",
        end: "2026-05-16T10:00:00+01:00",
        label: "Conflict block",
      },
    ];

    const result = runAgentPlannerV1(input);

    expect(result.conflicts).toEqual([
      expect.objectContaining({
        type: "deadline_vs_state_match",
        task_id: "task-urgent",
        competing_task_id: "task-perfect",
      }),
    ]);
    expect(result.decision_trace).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          task_id: "task-urgent",
          outcome: "conflict",
          ranking_vector: expect.objectContaining({
            deadline_pressure: 90,
            state_match_quality: 3,
          }),
        }),
        expect.objectContaining({
          task_id: "task-perfect",
          outcome: "conflict",
          ranking_vector: expect.objectContaining({
            state_match_quality: 0,
          }),
        }),
      ]),
    );
  });

  it("returns dependency vs state-match conflicts with deterministic candidate selection", () => {
    const input = buildBaseInput();
    input.tasks = [
      {
        id: "task-unlocker",
        title: "Unlocks downstream task",
        dependency: [],
        deadline: "2026-05-16T14:00:00+01:00",
        duration: 30,
        focus_requirement: 3,
        reasoning_requirement: 3,
        neural_arousal_requirement: 3,
      },
      {
        id: "task-child",
        title: "Child task",
        dependency: ["task-unlocker"],
        deadline: "2026-05-16T15:00:00+01:00",
        duration: 30,
        focus_requirement: 3,
        reasoning_requirement: 3,
        neural_arousal_requirement: 3,
      },
      {
        id: "task-perfect",
        title: "Perfect state match",
        dependency: [],
        deadline: "2026-05-16T14:00:00+01:00",
        duration: 30,
        focus_requirement: 4,
        reasoning_requirement: 4,
        neural_arousal_requirement: 4,
      },
    ];
    input.user_state = {
      current_focus_capacity: 4,
      current_reasoning_capacity: 4,
      current_neural_arousal: 4,
    };
    input.time_blocks = [
      {
        id: "block-1",
        start: "2026-05-16T09:00:00+01:00",
        end: "2026-05-16T10:00:00+01:00",
        label: "Conflict block",
      },
    ];

    const result = runAgentPlannerV1(input);

    expect(result.conflicts).toEqual([
      expect.objectContaining({
        type: "dependency_vs_state_match",
        task_id: "task-unlocker",
        competing_task_id: "task-perfect",
      }),
    ]);
    expect(result.decision_trace).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          task_id: "task-unlocker",
          outcome: "conflict",
          ranking_vector: expect.objectContaining({
            dependency_unlocking_priority: 1,
            state_match_quality: 3,
          }),
        }),
        expect.objectContaining({
          task_id: "task-perfect",
          outcome: "conflict",
          ranking_vector: expect.objectContaining({
            dependency_unlocking_priority: 0,
            state_match_quality: 0,
          }),
        }),
      ]),
    );
  });

  it("never mutates input and does not retain hidden state between recomputes", () => {
    const input = buildBaseInput();
    const before = stableBytes(input);

    const first = stableBytes(runAgentPlannerV1(input));
    runAgentPlannerV1({
      ...buildBaseInput(),
      tasks: [
        {
          id: "other-task",
          title: "Other",
          dependency: [],
          deadline: "2026-05-16T11:00:00+01:00",
          duration: 30,
          focus_requirement: 1,
          reasoning_requirement: 1,
          neural_arousal_requirement: 1,
        },
      ],
    });
    const second = stableBytes(runAgentPlannerV1(input));
    const after = stableBytes(input);

    expect(second).toBe(first);
    expect(after).toBe(before);
  });

  it("publishes all recompute triggers and one stable trace per non-completed task", () => {
    const result = runAgentPlannerV1(buildBaseInput());

    expect(result.recompute_triggers).toEqual([
      "new_task_added",
      "task_completed",
      "task_skipped",
      "task_failed",
      "deadline_changed",
      "manual_recompute",
      "user_state_updated",
    ]);
    expect(result.decision_trace.map((trace) => trace.task_id)).toEqual(["task-a", "task-b", "task-c"]);
  });

  it("contains no forbidden nondeterminism primitives in the scheduler source", () => {
    const files = [
      path.join(process.cwd(), "src/lib/agent-planner-v1/index.ts"),
      path.join(process.cwd(), "src/lib/agent-planner-v1/schema.ts"),
      path.join(process.cwd(), "src/lib/agent-planner-v1/scheduler.ts"),
    ];

    const source = files.map((file) => readFileSync(file, "utf8")).join("\n");

    expect(source).not.toContain("Date.now(");
    expect(source).not.toContain("Math.random(");
    expect(source).not.toContain("globalThis.");
    expect(source).not.toContain("setTimeout(");
    expect(source).not.toContain("setInterval(");
  });
});
