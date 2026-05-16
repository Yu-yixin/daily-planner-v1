import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isFinishPlanningMessage, runConversationalPlanner } from "@/lib/conversational";
import { finishPlanningPhrase } from "@/lib/conversational/schema";

describe("chat service", () => {
  const originalApiKey = process.env.DEEPSEEK_API_KEY;
  const originalBaseUrl = process.env.DEEPSEEK_BASE_URL;
  const originalModel = process.env.DEEPSEEK_MODEL;
  const originalOpenAiApiKey = process.env.OPENAI_API_KEY;
  const originalPublicApiKey = process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY;

  beforeEach(() => {
    delete process.env.DEEPSEEK_API_KEY;
    delete process.env.DEEPSEEK_BASE_URL;
    delete process.env.DEEPSEEK_MODEL;
    delete process.env.OPENAI_API_KEY;
    delete process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY;
  });

  afterEach(() => {
    process.env.DEEPSEEK_API_KEY = originalApiKey;
    process.env.DEEPSEEK_BASE_URL = originalBaseUrl;
    process.env.DEEPSEEK_MODEL = originalModel;
    process.env.OPENAI_API_KEY = originalOpenAiApiKey;
    process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY = originalPublicApiKey;
    vi.unstubAllGlobals();
  });

  it("matches the exact finish phrase only", () => {
    expect(isFinishPlanningMessage(finishPlanningPhrase)).toBe(true);
    expect(isFinishPlanningMessage(`  ${finishPlanningPhrase}  `)).toBe(true);
    expect(isFinishPlanningMessage("好了，可以去计划了。")).toBe(false);
    expect(isFinishPlanningMessage("我觉得好了，可以去计划了")).toBe(false);
  });

  it("asks about priority and duration when they are missing", async () => {
    const result = await runConversationalPlanner({
      messages: [{ role: "user", content: "Write planner schema" }],
      rawTaskInput: "Write planner schema",
    });

    expect(result.mode).toBe("clarify");
    if (result.mode === "clarify") {
      expect(result.assistantMessage.toLowerCase()).toContain("priority");
      expect(result.assistantMessage.toLowerCase()).toMatch(/minutes|reserve|long/);
    }
  });

  it("uses mock fallback when there is no API key", async () => {
    const result = await runConversationalPlanner({
      messages: [{ role: "user", content: finishPlanningPhrase }],
      rawTaskInput: "Write planner schema 60m high",
    });

    expect(result).toMatchObject({
      mode: "structured_tasks",
      tasks: [
        expect.objectContaining({
          id: "task-1",
          title: "Write planner schema",
          duration_min: 60,
          priority: "high",
        }),
      ],
    });
  });

  it("uses the deterministic mock when only frontend or legacy env vars exist", async () => {
    process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY = "public-key";
    process.env.OPENAI_API_KEY = "legacy-key";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await runConversationalPlanner({
      messages: [{ role: "user", content: finishPlanningPhrase }],
      rawTaskInput: "Reply to customer emails 30m low",
    });

    expect(result).toMatchObject({
      mode: "structured_tasks",
      tasks: [
        expect.objectContaining({
          title: "Reply to customer emails",
          duration_min: 30,
          priority: "low",
        }),
      ],
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to mock tasks when DeepSeek returns malformed JSON", async () => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "{bad json" } }] }), { status: 200 })),
    );

    const result = await runConversationalPlanner({
      messages: [{ role: "user", content: finishPlanningPhrase }],
      rawTaskInput: "Reply to customer emails 30m low",
    });

    expect(result).toMatchObject({
      mode: "structured_tasks",
      tasks: [
        expect.objectContaining({
          title: "Reply to customer emails",
          duration_min: 30,
          priority: "low",
        }),
      ],
    });
  });

  it("returns validated model tasks when DeepSeek succeeds", async () => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    process.env.DEEPSEEK_BASE_URL = "https://deepseek.example/v1/";
    process.env.DEEPSEEK_MODEL = "deepseek-test-model";
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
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
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runConversationalPlanner({
      messages: [{ role: "user", content: finishPlanningPhrase }],
      rawTaskInput: "Write planner schema 60m high",
    });

    expect(result).toEqual({
      mode: "structured_tasks",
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
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const finalizeCall = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(finalizeCall[0])).toBe("https://deepseek.example/v1/chat/completions");

    const request = JSON.parse(String(finalizeCall[1].body));
    expect(finalizeCall[1].headers).toMatchObject({
      "Content-Type": "application/json",
      Authorization: "Bearer test-key",
    });
    expect(request.model).toBe("deepseek-test-model");
    expect(request.response_format).toEqual({ type: "json_object" });
    expect(request.messages[0]?.content).toContain("Return only valid JSON.");
    expect(request.messages[0]?.content).toContain("Do not include a schedule.");
  });

  it("uses DeepSeek for clarification when the server key exists", async () => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "Which task is highest priority, and how many minutes should I reserve for it?",
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await runConversationalPlanner({
      messages: [{ role: "user", content: "Write planner schema" }],
      rawTaskInput: "Write planner schema",
    });

    expect(result).toEqual({
      mode: "clarify",
      assistantMessage: "Which task is highest priority, and how many minutes should I reserve for it?",
    });

    const clarifyCall = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const request = JSON.parse(String(clarifyCall[1].body));
    expect(request.model).toBe("deepseek-chat");
    expect(request.response_format).toBeUndefined();
    expect(request.messages[0]?.content).toContain("ask for priority when it is missing");
    expect(request.messages[0]?.content).toContain("ask for duration when it is missing");
    expect(request.messages[0]?.content).toContain("Never generate a schedule");
  });

  it("falls back to mock clarification when DeepSeek returns empty content", async () => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 })),
    );

    const result = await runConversationalPlanner({
      messages: [{ role: "user", content: "Write planner schema" }],
      rawTaskInput: "Write planner schema",
    });

    expect(result.mode).toBe("clarify");
    if (result.mode === "clarify") {
      expect(result.assistantMessage.toLowerCase()).toContain("priority");
      expect(result.assistantMessage.toLowerCase()).toContain("minutes");
    }
  });
});
