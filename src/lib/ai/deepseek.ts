import { buildDeepSeekMessages } from "@/lib/ai/prompt";
import { buildDeepSeekFallback, parseDeepSeekResponse, type DeepSeekFallbackReason } from "@/lib/ai/parse";
import type { AppState, DeepSeekResponse } from "@/lib/state/schema";

type DeepSeekCompletionChoice = {
  message?: {
    content?: string | null;
  };
};

type DeepSeekCompletionResponse = {
  choices?: DeepSeekCompletionChoice[];
};

export type RequestDeepSeekPlanParams = {
  state: AppState;
  userMessage: string;
  now?: string;
};

export type DeepSeekClientOptions = {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  model?: string;
  timeoutMs?: number;
};

export type PlannerRuntimeMode = "real" | "mock" | "error";
export type DeepSeekFailureReason = "missing_api_key" | "api_error" | "timeout" | "invalid_json" | "contract_invalid";

export type PlannerRuntimeMetadata = {
  runtime_mode: PlannerRuntimeMode;
  model: string;
  used_mock: boolean;
  error: DeepSeekFailureReason | null;
};

export type DeepSeekPlanSuccess = {
  ok: true;
  response: DeepSeekResponse;
  runtime: PlannerRuntimeMetadata;
};

export type DeepSeekPlanFailure = {
  ok: false;
  response: DeepSeekResponse;
  runtime: PlannerRuntimeMetadata;
};

export type DeepSeekPlanResult = DeepSeekPlanSuccess | DeepSeekPlanFailure;

function resolveConfig(options: DeepSeekClientOptions): {
  apiKey: string;
  baseUrl: string;
  model: string;
} {
  const apiKey = options.apiKey ?? process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error("DEEPSEEK_API_KEY is not configured.");
  }

  return {
    apiKey,
    baseUrl: (options.baseUrl ?? process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com").replace(/\/$/, ""),
    model: options.model ?? process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
  };
}

async function readAssistantContent(response: Response): Promise<string | null> {
  const payload = (await response.json()) as DeepSeekCompletionResponse;
  return payload.choices?.[0]?.message?.content?.trim() ?? null;
}

function buildRuntimeMetadata(
  runtime_mode: PlannerRuntimeMode,
  model: string,
  error: DeepSeekFailureReason | null,
): PlannerRuntimeMetadata {
  return {
    runtime_mode,
    model,
    used_mock: runtime_mode === "mock",
    error,
  };
}

function buildFailure(reason: DeepSeekFailureReason, model: string, fallbackReason: DeepSeekFallbackReason): DeepSeekPlanFailure {
  return {
    ok: false,
    response: buildDeepSeekFallback(fallbackReason),
    runtime: buildRuntimeMetadata(reason === "missing_api_key" ? "mock" : "error", model, reason),
  };
}

export async function requestDeepSeekPlan(
  params: RequestDeepSeekPlanParams,
  options: DeepSeekClientOptions = {},
): Promise<DeepSeekPlanResult> {
  const model = options.model ?? process.env.DEEPSEEK_MODEL ?? "deepseek-chat";
  const timeoutMs = options.timeoutMs ?? 30_000;
  const fetchImpl = options.fetch ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    throw new Error("A fetch implementation is required.");
  }

  if (!(options.apiKey ?? process.env.DEEPSEEK_API_KEY)) {
    return buildFailure("missing_api_key", model, "missing-content");
  }

  const { apiKey, baseUrl } = resolveConfig(options);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: {
          type: "json_object",
        },
        messages: buildDeepSeekMessages(params),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return buildFailure("api_error", model, "missing-content");
    }

    const content = await readAssistantContent(response);
    if (!content) {
      return buildFailure("invalid_json", model, "missing-content");
    }

    try {
      return {
        ok: true,
        response: parseDeepSeekResponse(content),
        runtime: buildRuntimeMetadata("real", model, null),
      };
    } catch (error) {
      if (error instanceof SyntaxError) {
        return buildFailure("invalid_json", model, "invalid-json");
      }

      return buildFailure("contract_invalid", model, "invalid-contract");
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return buildFailure("timeout", model, "missing-content");
    }

    return buildFailure("api_error", model, "missing-content");
  } finally {
    clearTimeout(timeoutId);
  }
}

export function buildDeepSeekErrorReply(reason: DeepSeekFallbackReason): DeepSeekResponse {
  return buildDeepSeekFallback(reason);
}
