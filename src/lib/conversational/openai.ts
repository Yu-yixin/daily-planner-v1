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

function openAiConfig(): { apiKey: string; baseUrl: string; model: string } {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  return {
    apiKey,
    baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
    model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
  };
}

function basePrompt(): string {
  return [
    "You are a task intake assistant for a daily planner.",
    "",
    "Your job is to clarify the user's tasks before planning.",
    "",
    "Before finalization:",
    "- ask short useful questions",
    "- always clarify priority when missing",
    "- clarify duration when missing",
    "- do not generate a schedule",
    "",
    "When the user says exactly \"好了，可以去计划了\":",
    "- return only valid JSON",
    "- output structured tasks only",
    "- do not include markdown",
    "- do not include explanation",
    "- do not generate a schedule",
  ].join("\n");
}

export async function askClarifyingQuestion(messages: ChatMessage[], rawTaskInput: string): Promise<string> {
  const { apiKey, baseUrl, model } = openAiConfig();
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content: basePrompt(),
        },
        {
          role: "system",
          content: `Raw task input so far:\n${rawTaskInput || "(empty)"}`,
        },
        ...messages,
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Conversational planner clarify call failed with status ${response.status}.`);
  }

  return readContent(response);
}

export async function extractStructuredTasks(messages: ChatMessage[], rawTaskInput: string): Promise<StructuredTask[]> {
  const { apiKey, baseUrl, model } = openAiConfig();
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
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
      messages: [
        {
          role: "system",
          content: basePrompt(),
        },
        {
          role: "system",
          content:
            'Return JSON with shape {"tasks":[{"id":"task-1","title":"...","duration_min":60,"priority":"high","description":"...","source_order":0}]}.',
        },
        {
          role: "system",
          content: `Raw task input so far:\n${rawTaskInput || "(empty)"}`,
        },
        ...messages,
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Conversational planner finalize call failed with status ${response.status}.`);
  }

  const raw = await readContent(response);
  return structuredTaskEnvelopeSchema.parse(JSON.parse(raw)).tasks;
}
