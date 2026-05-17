import type { ChatMessage, StructuredTask } from "@/lib/conversational/schema";
import { structuredTaskEnvelopeSchema } from "@/lib/conversational/schema";

type ChatCompletionChoice = {
  message?: {
    content?: string | null;
  };
};

type ChatCompletionResponse = {
  choices?: ChatCompletionChoice[];
};

type DeepSeekConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

type RuntimePhase = "clarify" | "finalize";

function stripCodeFence(raw: string): string {
  return raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
}

async function readContent(response: Response): Promise<string> {
  const payload = (await response.json()) as ChatCompletionResponse;
  const raw = payload.choices?.[0]?.message?.content;
  if (!raw) {
    throw new Error("Conversational planner response did not include message content.");
  }
  return stripCodeFence(raw);
}

export function hasDeepSeekApiKey(): boolean {
  return Boolean(process.env.DEEPSEEK_API_KEY);
}

function deepSeekConfig(): DeepSeekConfig {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error("DEEPSEEK_API_KEY is not configured.");
  }

  return {
    apiKey,
    baseUrl: process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com",
    model: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
  };
}

function basePrompt(phase: RuntimePhase): string {
  const shared = [
    "You are a task intake assistant for a daily planner.",
    "The chat API is stateless, so rely only on the provided conversation and raw task input.",
    "Never generate a schedule, timeline, calendar, or time slots.",
  ];

  if (phase === "clarify") {
    return [
      ...shared,
      "Before finalization:",
      "- ask short useful clarification questions only",
      "- ask for priority when it is missing",
      "- ask for duration when it is missing",
      "- keep the reply concise",
      "- do not output JSON",
    ].join("\n");
  }

  return [
    ...shared,
    'The user has sent exactly "好了，可以去计划了".',
    "Return only valid JSON.",
    "Do not include markdown.",
    "Do not include explanation.",
    "Do not include a schedule.",
    'Return exactly one object with shape {"tasks":[{"id":"task-1","title":"...","duration_min":60,"priority":"high","description":"...","source_order":0}]}.',
  ].join("\n");
}

function buildMessages(messages: ChatMessage[], rawTaskInput: string, phase: RuntimePhase) {
  const promptMessages = [
    {
      role: "system" as const,
      content: basePrompt(phase),
    },
    {
      role: "system" as const,
      content: `Raw task input so far:\n${rawTaskInput || "(empty)"}`,
    },
  ];

  if (phase === "finalize") {
    promptMessages.splice(1, 0, {
      role: "system" as const,
      content:
        'Return JSON with shape {"tasks":[{"id":"task-1","title":"...","duration_min":60,"priority":"high","description":"...","source_order":0}]}.',
    });
  }

  return [...promptMessages, ...messages];
}

async function createChatCompletion(messages: ChatMessage[], rawTaskInput: string, phase: RuntimePhase): Promise<string> {
  const { apiKey, baseUrl, model } = deepSeekConfig();
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: phase === "finalize" ? 0 : 0.2,
      response_format: phase === "finalize" ? { type: "json_object" } : undefined,
      messages: buildMessages(messages, rawTaskInput, phase),
    }),
  });

  if (!response.ok) {
    throw new Error(`Conversational planner ${phase} call failed with status ${response.status}.`);
  }

  return readContent(response);
}

export async function askClarifyingQuestion(messages: ChatMessage[], rawTaskInput: string): Promise<string> {
  return createChatCompletion(messages, rawTaskInput, "clarify");
}

export async function extractStructuredTasks(messages: ChatMessage[], rawTaskInput: string): Promise<StructuredTask[]> {
  const raw = await createChatCompletion(messages, rawTaskInput, "finalize");
  return structuredTaskEnvelopeSchema.parse(JSON.parse(raw)).tasks;
}
