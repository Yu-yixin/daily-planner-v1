import { buildDeepSeekMessages } from "@/lib/ai/prompt";
import { buildDeepSeekFallback, parseDeepSeekResponseWithFallback, type DeepSeekFallbackReason } from "@/lib/ai/parse";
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
};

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
    model: options.model ?? process.env.DEEPSEEK_MODEL ?? "deepseek-v4-flash",
  };
}

async function readAssistantContent(response: Response): Promise<string | null> {
  const payload = (await response.json()) as DeepSeekCompletionResponse;
  return payload.choices?.[0]?.message?.content?.trim() ?? null;
}

export async function requestDeepSeekPlan(
  params: RequestDeepSeekPlanParams,
  options: DeepSeekClientOptions = {},
): Promise<DeepSeekResponse> {
  const { apiKey, baseUrl, model } = resolveConfig(options);
  const fetchImpl = options.fetch ?? globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    throw new Error("A fetch implementation is required.");
  }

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
  });

  if (!response.ok) {
    throw new Error(`DeepSeek request failed with status ${response.status}.`);
  }

  let content: string | null = null;
  try {
    content = await readAssistantContent(response);
  } catch {
    return buildDeepSeekFallback("missing-content");
  }

  if (!content) {
    return buildDeepSeekFallback("missing-content");
  }

  const parsed = parseDeepSeekResponseWithFallback(content);
  return parsed;
}

export function buildDeepSeekErrorReply(reason: DeepSeekFallbackReason): DeepSeekResponse {
  return buildDeepSeekFallback(reason);
}
