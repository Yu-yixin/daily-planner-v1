// @vitest-environment node

import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { POST } from "@/app/api/plan-current-task/route";

function buildValidBody() {
  return {
    date: "2026-05-16",
    timezone: "Europe/London",
    now: "2026-05-16T09:00:00+01:00",
    tasks: [
      {
        id: "task-1",
        title: "Write planner schema",
        dependency: [],
        deadline: "2026-05-16T12:00:00+01:00",
        duration: 60,
        focus_requirement: 4,
        reasoning_requirement: 4,
        neural_arousal_requirement: 3,
      },
    ],
    user_state: {
      current_focus_capacity: 4,
      current_reasoning_capacity: 4,
      current_neural_arousal: 3,
    },
    time_blocks: [
      {
        id: "block-1",
        start: "2026-05-16T09:00:00+01:00",
        end: "2026-05-16T11:00:00+01:00",
        label: "Morning",
      },
    ],
    completed_task_ids: [],
  };
}

async function postJson(body: unknown) {
  const request = new NextRequest("http://localhost/api/plan-current-task", {
    method: "POST",
    body: JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
    },
  });

  return POST(request);
}

describe("POST /api/plan-current-task audit mapping", () => {
  it("maps duplicate ids, overlapping blocks, missing dependencies, and invalid scales to 400", async () => {
    const duplicateTaskResponse = await postJson({
      ...buildValidBody(),
      tasks: [
        ...buildValidBody().tasks,
        {
          ...buildValidBody().tasks[0],
        },
      ],
    });
    const overlappingBlocksResponse = await postJson({
      ...buildValidBody(),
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
    });
    const missingDependencyResponse = await postJson({
      ...buildValidBody(),
      tasks: [
        {
          ...buildValidBody().tasks[0],
          dependency: ["missing-task"],
        },
      ],
    });
    const invalidScaleResponse = await postJson({
      ...buildValidBody(),
      user_state: {
        current_focus_capacity: 6,
        current_reasoning_capacity: 4,
        current_neural_arousal: 3,
      },
    });

    expect(duplicateTaskResponse.status).toBe(400);
    expect(overlappingBlocksResponse.status).toBe(400);
    expect(missingDependencyResponse.status).toBe(400);
    expect(invalidScaleResponse.status).toBe(400);
  });

  it("maps unknown completed task ids and date mismatch to 400", async () => {
    const unknownCompletedTaskResponse = await postJson({
      ...buildValidBody(),
      completed_task_ids: ["ghost-task"],
    });
    const dateMismatchResponse = await postJson({
      ...buildValidBody(),
      now: "2026-05-17T09:00:00+01:00",
    });

    expect(unknownCompletedTaskResponse.status).toBe(400);
    expect(dateMismatchResponse.status).toBe(400);
  });
});
