import { afterEach, describe, expect, it, vi } from "vitest";

import { requestDeepSeekPlan } from "@/lib/ai/deepseek";
import { parseDeepSeekResponseWithFallback } from "@/lib/ai/parse";
import type { AppState } from "@/lib/state/schema";

const baseState: AppState = {
  tasks: [
    {
      id: "task-1",
      title: "Probability review",
      description: "Review probability notes.",
      category: "study",
      priority: "high",
      estimated_minutes: 120,
      energy_required: "medium",
      anxiety_level: "medium",
      status: "pending",
      due: null,
    },
  ],
  schedule: [],
  conversation: [],
  user_state: {
    date: "2026-05-16",
    timezone: "Europe/London",
    energy: "medium",
    last_updated: "2026-05-16T10:00:00.000Z",
  },
};

describe("DeepSeek AI contract", () => {
  const originalApiKey = process.env.DEEPSEEK_API_KEY;

  afterEach(() => {
    process.env.DEEPSEEK_API_KEY = originalApiKey;
    vi.unstubAllGlobals();
  });

  it("returns validated structured output for a valid DeepSeek response", async () => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  assistant_message: "I added the app work block and kept gym later.",
                  needs_user_reply: false,
                  questions: [],
                  task_updates: [
                    {
                      operation: "create",
                      task: {
                        id: "task-2",
                        title: "Run schedule app interaction flow",
                        description: "Get the app interaction loop working end to end.",
                        category: "project",
                        priority: "high",
                        estimated_minutes: 90,
                        energy_required: "medium",
                        anxiety_level: "medium",
                        status: "pending",
                        due: null,
                      },
                    },
                  ],
                  schedule_updates: [
                    {
                      operation: "create",
                      item: {
                        id: "slot-1",
                        title: "Run schedule app interaction flow",
                        start: "14:00",
                        end: "15:30",
                        flexible: true,
                        earliest_start: "13:30",
                        latest_end: "18:00",
                        lock_level: "soft",
                        type: "deep_work",
                        status: "pending",
                        source_task_id: "task-2",
                      },
                    },
                  ],
                  rest_suggestion: {
                    should_insert: true,
                    reason: "The user said they are tired.",
                    suggested_minutes: 15,
                  },
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const result = await requestDeepSeekPlan(
      {
        state: baseState,
        userMessage: "I have two hours now, probability matters, gym can be later, and the app must work today.",
        now: "2026-05-16T10:00:00.000Z",
      },
      { fetch: fetchMock },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error("Expected real DeepSeek result.");
    }

    expect(result.response.assistant_message).toContain("app work block");
    expect(result.response.needs_user_reply).toBe(false);
    expect(result.response.task_updates).toHaveLength(1);
    expect(result.response.schedule_updates[0]?.item.start).toBe("14:00");
    expect(result.runtime).toEqual({
      runtime_mode: "real",
      model: "deepseek-chat",
      used_mock: false,
      error: null,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns explicit mock mode when the API key is missing", async () => {
    delete process.env.DEEPSEEK_API_KEY;

    const result = await requestDeepSeekPlan({
      state: baseState,
      userMessage: "Please help plan my day.",
      now: "2026-05-16T10:00:00.000Z",
    });

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected missing-key failure.");
    }

    expect(result.runtime).toEqual({
      runtime_mode: "mock",
      model: "deepseek-chat",
      used_mock: true,
      error: "missing_api_key",
    });
  });

  it("returns explicit timeout mode when the API request aborts", async () => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    const timeoutError = new Error("Timed out");
    timeoutError.name = "AbortError";

    const result = await requestDeepSeekPlan(
      {
        state: baseState,
        userMessage: "Please help plan my day.",
        now: "2026-05-16T10:00:00.000Z",
      },
      {
        fetch: vi.fn(async () => {
          throw timeoutError;
        }),
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected timeout failure.");
    }

    expect(result.runtime).toEqual({
      runtime_mode: "error",
      model: "deepseek-chat",
      used_mock: false,
      error: "timeout",
    });
  });

  it("returns explicit contract_invalid mode when the JSON shape is wrong", async () => {
    process.env.DEEPSEEK_API_KEY = "test-key";

    const result = await requestDeepSeekPlan(
      {
        state: baseState,
        userMessage: "Please help plan my day.",
        now: "2026-05-16T10:00:00.000Z",
      },
      {
        fetch: vi.fn(async () =>
          new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      assistant_message: "Bad contract",
                      needs_user_reply: false,
                    }),
                  },
                },
              ],
            }),
            { status: 200 },
          ),
        ),
      },
    );

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected contract-invalid failure.");
    }

    expect(result.runtime).toEqual({
      runtime_mode: "error",
      model: "deepseek-chat",
      used_mock: false,
      error: "contract_invalid",
    });
  });

  it("falls back safely when the model returns invalid JSON", () => {
    const result = parseDeepSeekResponseWithFallback("{bad json");

    expect(result).toEqual({
      assistant_message:
        "I couldn't safely parse DeepSeek's reply, so I didn't change your schedule. Please restate the task or timing change.",
      needs_user_reply: true,
      questions: ["What task or schedule change should I apply?"],
      task_updates: [],
      schedule_updates: [],
      rest_suggestion: {
        should_insert: false,
        reason: "No safe rest suggestion was available because the model response was invalid.",
        suggested_minutes: null,
      },
    });
  });
});
