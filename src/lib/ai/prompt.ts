import type { AppState, ConversationEntry } from "@/lib/state/schema";

export type DeepSeekApiMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type BuildDeepSeekPromptParams = {
  state: AppState;
  userMessage: string;
  now?: string;
};

function contractInstructions(): string {
  return [
    "You are planning a single user's day.",
    "Reply with JSON only. No markdown, no code fences, no commentary outside JSON.",
    "Return exactly this object shape:",
    "{",
    '  "assistant_message": string,',
    '  "needs_user_reply": boolean,',
    '  "questions": string[],',
    '  "task_updates": [{"operation":"create|update|delete","task":{...full task object}}],',
    '  "schedule_updates": [{"operation":"create|update|delete","item":{...full schedule item object}}],',
    '  "rest_suggestion": {"should_insert": boolean, "reason": string, "suggested_minutes": number|null}',
    "}",
    "Task category must be one of: study, project, life, health, admin, relationship, other.",
    "Task priority, energy_required, anxiety_level must be one of: low, medium, high.",
    "Task status must be one of: pending, active, done, skipped.",
    "Schedule lock_level must be one of: soft, hard.",
    "Schedule type must be one of: deep_work, admin, rest, meal, exercise, flexible.",
    "Schedule flexible must always be true.",
    "Times must use HH:mm 24-hour format.",
    "If you need clarification, set needs_user_reply to true, ask short concrete questions, and leave update arrays empty.",
    "If the user says they are tired or fatigued, prefer reducing scope, delaying high-energy work, and suggesting rest before aggressive scheduling.",
    "Do not create overlapping hard blocks.",
    "Do not reference a source_task_id that does not exist in the final task set.",
  ].join("\n");
}

function serializeConversation(conversation: ConversationEntry[]): DeepSeekApiMessage[] {
  return conversation.slice(-12).map((entry) => ({
    role: entry.role,
    content: entry.content,
  }));
}

export function buildDeepSeekMessages({
  state,
  userMessage,
  now = new Date().toISOString(),
}: BuildDeepSeekPromptParams): DeepSeekApiMessage[] {
  return [
    {
      role: "system",
      content: contractInstructions(),
    },
    {
      role: "system",
      content: `Current timestamp: ${now}`,
    },
    {
      role: "system",
      content: `Current app state JSON:\n${JSON.stringify(state)}`,
    },
    ...serializeConversation(state.conversation),
    {
      role: "user",
      content: userMessage,
    },
  ];
}
