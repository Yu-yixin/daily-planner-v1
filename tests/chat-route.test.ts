// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { POST } from "@/app/api/chat/route";
import { finishPlanningPhrase } from "@/lib/conversational/schema";
import { readAppState, writeAppState } from "@/lib/state/store";

const hasDeepSeekApiKeyMock = vi.fn();
const askClarifyingQuestionMock = vi.fn();
const extractStructuredTasksMock = vi.fn();

vi.mock("@/lib/conversational/deepseek", () => ({
  hasDeepSeekApiKey: () => hasDeepSeekApiKeyMock(),
  askClarifyingQuestion: (...args: unknown[]) => askClarifyingQuestionMock(...args),
  extractStructuredTasks: (...args: unknown[]) => extractStructuredTasksMock(...args),
}));

describe("POST /api/chat", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "chat-route-"));
    process.env.PLANNER_DATA_DIR = tempDir;
    hasDeepSeekApiKeyMock.mockReset();
    askClarifyingQuestionMock.mockReset();
    extractStructuredTasksMock.mockReset();
    hasDeepSeekApiKeyMock.mockReturnValue(true);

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
    askClarifyingQuestionMock.mockResolvedValue("What should get the first two-hour focus block?");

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
    expect(payload.mode).toBe("clarify");
    expect(payload.needs_user_reply).toBe(true);
    expect(payload.questions).toEqual(["What should get the first two-hour focus block?"]);
    expect(payload.runtime).toEqual({
      runtime_mode: "real",
      model: "deepseek-chat",
      used_mock: false,
      error: null,
    });
    expect(payload.state.tasks).toEqual([]);
    expect(payload.state.schedule).toEqual([]);
    expect(payload.state.conversation).toHaveLength(2);
    expect(askClarifyingQuestionMock).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          role: "user",
          content: "我今天要复习概率、写AI日程app，还要健身，但我现在有点累",
        }),
      ],
      "我今天要复习概率、写AI日程app，还要健身，但我现在有点累",
    );

    const persisted = await readAppState();
    expect(persisted.tasks).toEqual([]);
    expect(persisted.schedule).toEqual([]);
    expect(persisted.conversation).toHaveLength(2);
  });

  it("treats near matches to the finalize phrase as clarification, not planning", async () => {
    askClarifyingQuestionMock.mockResolvedValue("Please confirm the first task priority.");

    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: `我觉得${finishPlanningPhrase}`,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.mode).toBe("clarify");
    expect(payload.needs_user_reply).toBe(true);
    expect(askClarifyingQuestionMock).toHaveBeenCalledOnce();
    expect(extractStructuredTasksMock).not.toHaveBeenCalled();

    const persisted = await readAppState();
    expect(persisted.conversation).toHaveLength(2);
    expect(persisted.tasks).toEqual([]);
    expect(persisted.schedule).toEqual([]);
  });

  it("treats finalize-like near matches as clarification instead of planning", async () => {
    askClarifyingQuestionMock.mockResolvedValue("Please confirm which task should come first.");

    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: `${finishPlanningPhrase}。`,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.mode).toBe("clarify");
    expect(payload.needs_user_reply).toBe(true);
    expect(payload.questions).toEqual(["Please confirm which task should come first."]);
    expect(askClarifyingQuestionMock).toHaveBeenCalledOnce();
    expect(extractStructuredTasksMock).not.toHaveBeenCalled();

    const persisted = await readAppState();
    expect(persisted.tasks).toEqual([]);
    expect(persisted.schedule).toEqual([]);
    expect(persisted.conversation.at(-1)?.content).toBe("Please confirm which task should come first.");
  });

  it("finalizes the exact phrase into planned schedule state with explicit runtime metadata", async () => {
    askClarifyingQuestionMock.mockResolvedValue('What priority should "Write planner schema" have?');
    extractStructuredTasksMock.mockResolvedValue([
      {
        id: "task-1",
        title: "Write planner schema",
        duration_min: 60,
        priority: "high",
        description: "Define the contract.",
        source_order: 0,
      },
      {
        id: "task-2",
        title: "Review tests",
        duration_min: 30,
        priority: "medium",
        description: "Check the test matrix.",
        source_order: 1,
      },
    ]);

    const clarifyRequest = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: "Write planner schema 60m high",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });
    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: finishPlanningPhrase,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const clarifyResponse = await POST(clarifyRequest);
    expect(clarifyResponse.status).toBe(200);

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.mode).toBe("planned");
    expect(payload.needs_user_reply).toBe(false);
    expect(payload.tasks_created).toBe(2);
    expect(payload.runtime).toEqual({
      runtime_mode: "real",
      model: "deepseek-chat",
      used_mock: false,
      error: null,
    });
    expect(payload.state.tasks).toHaveLength(2);
    expect(payload.state.schedule).toHaveLength(2);
    expect(payload.state.schedule).toEqual([
      expect.objectContaining({
        id: "slot-task-1",
        title: "Write planner schema",
        source_task_id: "task-1",
      }),
      expect.objectContaining({
        id: "slot-task-2",
        title: "Review tests",
        source_task_id: "task-2",
      }),
    ]);
    expect(extractStructuredTasksMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ role: "user", content: "Write planner schema 60m high" }),
        expect.objectContaining({ role: "user", content: finishPlanningPhrase }),
      ]),
      "Write planner schema 60m high",
    );

    const persisted = await readAppState();
    expect(persisted.tasks).toHaveLength(2);
    expect(persisted.schedule).toEqual([
      expect.objectContaining({
        id: "slot-task-1",
        source_task_id: "task-1",
      }),
      expect.objectContaining({
        id: "slot-task-2",
        source_task_id: "task-2",
      }),
    ]);
  });

  it("finalizes in explicit mock mode when no DeepSeek key is configured", async () => {
    hasDeepSeekApiKeyMock.mockReturnValue(false);

    const intakeRequest = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: "Write planner schema for 60 minutes and review tests for 30 minutes",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });
    const finalizeRequest = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: finishPlanningPhrase,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const intakeResponse = await POST(intakeRequest);
    expect(intakeResponse.status).toBe(200);

    const response = await POST(finalizeRequest);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.mode).toBe("planned");
    expect(payload.needs_user_reply).toBe(false);
    expect(payload.runtime).toEqual({
      runtime_mode: "mock",
      model: "deepseek-chat",
      used_mock: true,
      error: null,
    });
    expect(payload.tasks_created).toBeGreaterThan(0);
    expect(askClarifyingQuestionMock).not.toHaveBeenCalled();
    expect(extractStructuredTasksMock).not.toHaveBeenCalled();
    expect(payload.state.schedule.length).toBe(payload.state.tasks.length);

    const persisted = await readAppState();
    expect(persisted.tasks.length).toBeGreaterThan(0);
    expect(persisted.schedule.length).toBe(persisted.tasks.length);
  });

  it("surfaces mock runtime explicitly instead of silently falling back", async () => {
    hasDeepSeekApiKeyMock.mockReturnValue(false);

    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: "Reply to customer emails 30m low",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.mode).toBe("clarify");
    expect(payload.runtime).toEqual({
      runtime_mode: "mock",
      model: "deepseek-chat",
      used_mock: true,
      error: null,
    });
    expect(payload.assistant_message).toContain("ready");
    expect(askClarifyingQuestionMock).not.toHaveBeenCalled();
    expect(extractStructuredTasksMock).not.toHaveBeenCalled();
  });

  it("returns explicit error mode, preserves the conversation, and leaves tasks and schedule unchanged when the real runtime fails", async () => {
    extractStructuredTasksMock.mockRejectedValue(new Error("bad json"));

    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: finishPlanningPhrase,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(502);
    expect(payload.mode).toBe("clarify");
    expect(payload.runtime).toEqual({
      runtime_mode: "error",
      model: "deepseek-chat",
      used_mock: false,
      error: "api_error",
    });
    expect(payload.state.tasks).toEqual([]);
    expect(payload.state.schedule).toEqual([]);
    expect(payload.state.conversation).toHaveLength(2);
    expect(payload.assistant_message).toContain("saved your latest conversation");

    const persisted = await readAppState();
    expect(persisted.tasks).toEqual([]);
    expect(persisted.schedule).toEqual([]);
    expect(persisted.conversation).toHaveLength(2);
  });

  it("reports contract_invalid when DeepSeek returns structured task JSON that fails validation", async () => {
    extractStructuredTasksMock.mockRejectedValue(new ZodError([]));

    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message: finishPlanningPhrase,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(502);
    expect(payload.mode).toBe("clarify");
    expect(payload.runtime).toEqual({
      runtime_mode: "error",
      model: "deepseek-chat",
      used_mock: false,
      error: "contract_invalid",
    });
    expect(payload.state.tasks).toEqual([]);
    expect(payload.state.schedule).toEqual([]);
    expect(payload.state.conversation).toHaveLength(2);
  });
});
