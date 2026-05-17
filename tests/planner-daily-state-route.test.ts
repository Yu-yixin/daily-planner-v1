// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as createTask } from "@/app/api/planner/tasks/route";
import { POST as submitDailyState } from "@/app/api/planner/daily-state/route";

describe("POST /api/planner/daily-state", () => {
  let tempDir: string;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-17T14:20:00+01:00"));
    tempDir = await mkdtemp(path.join(os.tmpdir(), "planner-daily-state-"));
    process.env.PLANNER_DATA_DIR = tempDir;

    await createTask(
      new NextRequest("http://localhost/api/planner/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: "Write planner contract",
          dependency: [],
          deadline: "2026-05-17T12:00:00+01:00",
          duration: 60,
          focus_requirement: 4,
          reasoning_requirement: 4,
          neural_arousal_requirement: 3,
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );
  });

  afterEach(async () => {
    vi.useRealTimers();
    delete process.env.PLANNER_DATA_DIR;
    await rm(tempDir, { recursive: true, force: true });
  });

  it("rejects invalid state values and recomputes when the payload is valid", async () => {
    const invalidRequest = new NextRequest("http://localhost/api/planner/daily-state", {
      method: "POST",
      body: JSON.stringify({
        current_focus_capacity: 6,
        current_reasoning_capacity: 4,
        current_neural_arousal: 3,
      }),
      headers: { "Content-Type": "application/json" },
    });

    const invalidResponse = await submitDailyState(invalidRequest);
    expect(invalidResponse.status).toBe(400);

    const validRequest = new NextRequest("http://localhost/api/planner/daily-state", {
      method: "POST",
      body: JSON.stringify({
        current_focus_capacity: 4,
        current_reasoning_capacity: 4,
        current_neural_arousal: 3,
      }),
      headers: { "Content-Type": "application/json" },
    });

    const validResponse = await submitDailyState(validRequest);
    const payload = await validResponse.json();

    expect(validResponse.status).toBe(200);
    expect(payload.snapshot.state.latest_schedule_preview.response.scheduled).toHaveLength(1);
    expect(payload.snapshot.state.planning_context.now).toMatch(/^2026-05-17T14:20:00[+-]\d{2}:\d{2}$/);
  });
});
