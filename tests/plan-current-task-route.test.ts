// @vitest-environment node

import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { POST } from "@/app/api/plan-current-task/route";

const validBody = {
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

describe("POST /api/plan-current-task", () => {
  it("returns 200 with the expected shape", async () => {
    const request = new NextRequest("http://localhost/api/plan-current-task", {
      method: "POST",
      body: JSON.stringify(validBody),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      schedule_format: "hybrid_timeblock_queue",
      generated_at: "2026-05-16T09:00:00+01:00",
      date: "2026-05-16",
      timezone: "Europe/London",
      scheduled: [
        {
          task_id: "task-1",
          title: "Write planner schema",
          block_id: "block-1",
          queue_position: 1,
        },
      ],
    });
  });

  it("returns 400 for malformed bodies or empty task arrays", async () => {
    const malformed = new NextRequest("http://localhost/api/plan-current-task", {
      method: "POST",
      body: JSON.stringify({ nope: true }),
      headers: {
        "Content-Type": "application/json",
      },
    });
    const empty = new NextRequest("http://localhost/api/plan-current-task", {
      method: "POST",
      body: JSON.stringify({ ...validBody, tasks: [] }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const malformedResponse = await POST(malformed);
    const emptyResponse = await POST(empty);

    expect(malformedResponse.status).toBe(400);
    expect(emptyResponse.status).toBe(400);
  });

  it("returns 200 with explicit conflicts when tradeoff is required", async () => {
    const request = new NextRequest("http://localhost/api/plan-current-task", {
      method: "POST",
      body: JSON.stringify({
        ...validBody,
        tasks: [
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
        ],
        time_blocks: [
          {
            id: "block-1",
            start: "2026-05-16T09:00:00+01:00",
            end: "2026-05-16T10:00:00+01:00",
            label: "Current block",
          },
        ],
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.conflicts).toEqual([
      expect.objectContaining({
        type: "duration_vs_deadline",
        task_id: "task-urgent",
      }),
    ]);
  });
});
