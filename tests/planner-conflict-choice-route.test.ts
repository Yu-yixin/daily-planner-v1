// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as submitConflictChoice } from "@/app/api/planner/conflict-choice/route";
import { readPlannerFrontendSnapshot } from "@/lib/planner-frontend-integration/service";
import { createEmptyPlannerState } from "@/lib/planner-state/adapters";
import { resolvePlannerStatePaths, writePlannerState } from "@/lib/planner-state/store";
import { buildConflictState } from "./helpers/planner-fixtures";

describe("POST /api/planner/conflict-choice", () => {
  let tempDir: string;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-17T09:15:00+01:00"));
    tempDir = await mkdtemp(path.join(os.tmpdir(), "planner-conflict-choice-"));
    process.env.PLANNER_DATA_DIR = tempDir;
    const state = createEmptyPlannerState(new Date("2026-05-17T09:00:00+01:00"));
    await writePlannerState(
      {
        ...state,
        date: "2026-05-17",
        planner_metadata: {
          ...state.planner_metadata,
          timezone: "Europe/London",
        },
        frontend_integration_v1: buildConflictState(),
      },
      resolvePlannerStatePaths(tempDir),
    );
  });

  afterEach(async () => {
    vi.useRealTimers();
    delete process.env.PLANNER_DATA_DIR;
    await rm(tempDir, { recursive: true, force: true });
  });

  it("applies a conflict choice and recomputes the preview deterministically", async () => {
    const initial = await readPlannerFrontendSnapshot();
    const conflict = initial.state.conflict_state.pending_conflict;

    const request = new NextRequest("http://localhost/api/planner/conflict-choice", {
      method: "POST",
      body: JSON.stringify({
        type: conflict?.type,
        task_id: conflict?.task_id,
        competing_task_id: conflict?.competing_task_id,
        choice: "do_smaller_complete_task",
      }),
      headers: { "Content-Type": "application/json" },
    });

    const response = await submitConflictChoice(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.snapshot.state.latest_schedule_preview.response.scheduled[0].task_id).toBe("task-small");
  });
});
