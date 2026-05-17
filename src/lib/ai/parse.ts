import type { DeepSeekResponse } from "@/lib/state/schema";
import { deepSeekResponseSchema } from "@/lib/state/schema";

export type DeepSeekFallbackReason = "invalid-json" | "invalid-contract" | "missing-content";

function stripCodeFence(raw: string): string {
  return raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
}

function extractJsonObject(raw: string): string {
  const trimmed = stripCodeFence(raw);
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return trimmed;
  }

  return trimmed.slice(firstBrace, lastBrace + 1);
}

export function buildDeepSeekFallback(reason: DeepSeekFallbackReason = "invalid-json"): DeepSeekResponse {
  const assistantMessageByReason: Record<DeepSeekFallbackReason, string> = {
    "invalid-json": "I couldn't safely parse DeepSeek's reply, so I didn't change your schedule. Please restate the task or timing change.",
    "invalid-contract": "I couldn't safely validate DeepSeek's reply, so I left your state unchanged. Please restate the task or timing change.",
    "missing-content": "DeepSeek returned an empty reply, so I left your state unchanged. Please try again.",
  };

  return {
    assistant_message: assistantMessageByReason[reason],
    needs_user_reply: true,
    questions: ["What task or schedule change should I apply?"],
    task_updates: [],
    schedule_updates: [],
    rest_suggestion: {
      should_insert: false,
      reason: "No safe rest suggestion was available because the model response was invalid.",
      suggested_minutes: null,
    },
  };
}

export function parseDeepSeekResponse(raw: string): DeepSeekResponse {
  const parsed = JSON.parse(extractJsonObject(raw));
  return deepSeekResponseSchema.parse(parsed);
}

export function parseDeepSeekResponseWithFallback(raw: string): DeepSeekResponse {
  try {
    return parseDeepSeekResponse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return buildDeepSeekFallback("invalid-json");
    }
    return buildDeepSeekFallback("invalid-contract");
  }
}
