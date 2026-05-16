// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/plan-current-task/route";

const validBody = {
  tasks: [
    {
      id: "task-1",
      title: "Write planner schema",
      duration_min: 60,
      priority: "high",
      description: "Define the V2 planner data contract.",
      source_order: 0,
    },
  ],
};

describe("POST /api/plan-current-task", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-16T10:15:00+01:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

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
    expect(payload).toEqual({
      generated_at: "2026-05-16T10:15:00+01:00",
      current_task: {
        id: "task-1",
        title: "Write planner schema",
        priority: "high",
        duration_min: 60,
        description: "Define the V2 planner data contract.",
        start_at: "2026-05-16T10:15:00+01:00",
        end_at: "2026-05-16T11:15:00+01:00",
      },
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
      body: JSON.stringify({ tasks: [] }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const malformedResponse = await POST(malformed);
    const emptyResponse = await POST(empty);

    expect(malformedResponse.status).toBe(400);
    expect(emptyResponse.status).toBe(400);
  });
});
