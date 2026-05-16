// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { POST } from "@/app/api/schedule/drag/route";
import { writeAppState } from "@/lib/state/store";

describe("POST /api/schedule/drag", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "drag-route-"));
    process.env.PLANNER_DATA_DIR = tempDir;

    await writeAppState({
      tasks: [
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
      ],
      schedule: [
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
      conversation: [],
      user_state: {
        date: "2026-05-16",
        timezone: "Europe/London",
        energy: "medium",
        last_updated: "2026-05-16T08:00:00.000Z",
      },
    });
  });

  afterEach(async () => {
    delete process.env.PLANNER_DATA_DIR;
    await rm(tempDir, { recursive: true, force: true });
  });

  it("persists a dragged block and upgrades lock_level to hard", async () => {
    const request = new NextRequest("http://localhost/api/schedule/drag", {
      method: "POST",
      body: JSON.stringify({
        item_id: "slot-1",
        start: "13:30",
        end: "15:30",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.state.schedule.find((item: { id: string }) => item.id === "slot-1")).toMatchObject({
      start: "13:30",
      end: "15:30",
      lock_level: "hard",
    });
  });

  it("rejects an overlapping drag against a hard block", async () => {
    const request = new NextRequest("http://localhost/api/schedule/drag", {
      method: "POST",
      body: JSON.stringify({
        item_id: "slot-1",
        start: "12:30",
        end: "14:30",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(422);
    expect(payload.issues[0].code).toBe("overlapping_hard_block");
  });
});
