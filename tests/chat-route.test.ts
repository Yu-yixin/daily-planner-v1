// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/chat/route";
import { writeAppState } from "@/lib/state/store";

const requestDeepSeekPlanMock = vi.fn();

vi.mock("@/lib/ai/deepseek", () => ({
  buildDeepSeekErrorReply: (reason: "invalid-json" | "invalid-contract" | "missing-content") => ({
    assistant_message: `fallback:${reason}`,
    needs_user_reply: true,
    questions: ["What task or schedule change should I apply?"],
    task_updates: [],
    schedule_updates: [],
    rest_suggestion: {
      should_insert: false,
      reason: "fallback",
      suggested_minutes: null,
    },
  }),
  requestDeepSeekPlan: (...args: unknown[]) => requestDeepSeekPlanMock(...args),
}));

describe("POST /api/chat", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "chat-route-"));
    process.env.PLANNER_DATA_DIR = tempDir;
    requestDeepSeekPlanMock.mockReset();

    await writeAppState({
      tasks: [],
      schedule: [],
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
    vi.clearAllMocks();
  });

  it("returns 400 for an invalid request body", async () => {
    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({ rawTaskInput: "Missing message" }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
  });

  it("persists a clarification reply without mutating tasks or schedule", async () => {
    requestDeepSeekPlanMock.mockResolvedValue({
      assistant_message: "What should get the first two-hour focus block?",
      needs_user_reply: true,
      questions: ["What should get the first two-hour focus block?"],
      task_updates: [],
      schedule_updates: [],
      rest_suggestion: {
        should_insert: false,
        reason: "",
        suggested_minutes: null,
      },
    });

    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: "我今天要复习概率、写AI日程app，还要健身，但我现在有点累",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.needs_user_reply).toBe(true);
    expect(payload.questions).toEqual(["What should get the first two-hour focus block?"]);
    expect(payload.state.tasks).toEqual([]);
    expect(payload.state.schedule).toEqual([]);
    expect(payload.state.conversation).toHaveLength(2);
  });

  it("rejects invalid proposed patches and keeps persisted state safe", async () => {
    requestDeepSeekPlanMock.mockResolvedValue({
      assistant_message: "I created a schedule block.",
      needs_user_reply: false,
      questions: [],
      task_updates: [],
      schedule_updates: [
        {
          operation: "create",
          item: {
            id: "slot-1",
            title: "Invalid block",
            start: "09:00",
            end: "10:00",
            flexible: true,
            earliest_start: "09:00",
            latest_end: "10:00",
            lock_level: "soft",
            type: "deep_work",
            status: "pending",
            source_task_id: "missing-task",
          },
        },
      ],
      rest_suggestion: {
        should_insert: false,
        reason: "",
        suggested_minutes: null,
      },
    });

    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: "Please schedule a task that does not exist yet.",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.needs_user_reply).toBe(true);
    expect(payload.assistant_message).toContain("left your state unchanged");
    expect(payload.state.tasks).toEqual([]);
    expect(payload.state.schedule).toEqual([]);
  });
});
