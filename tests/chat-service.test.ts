import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runConversationalPlanner, isFinishPlanningMessage } from "@/lib/conversational";
import { finishPlanningPhrase } from "@/lib/conversational/schema";

describe("chat service", () => {
  const originalApiKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    process.env.OPENAI_API_KEY = originalApiKey;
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
      messages: [{ role: "user", content: `${finishPlanningPhrase}` }],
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

  it("falls back to mock tasks when OpenAI returns malformed JSON", async () => {
    process.env.OPENAI_API_KEY = "test-key";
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

  it("returns validated model tasks when OpenAI succeeds", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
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
      ),
    );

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
  });
});
