import type { ChatMessage, StructuredTask } from "@/lib/conversational/schema";
import { finishPlanningPhrase } from "@/lib/conversational/schema";

type ParsedTaskDraft = {
  title: string;
  duration_min: number | null;
  priority: StructuredTask["priority"] | null;
  description: string;
  source_order: number;
};

function splitCandidateTasks(rawTaskInput: string, messages: ChatMessage[]): string[] {
  const explicit = rawTaskInput
    .split(/\n|;|•|·/)
    .map((chunk) => chunk.replace(/^\s*[-*0-9.)]+\s*/, "").trim())
    .filter(Boolean);

  if (explicit.length > 0) {
    return explicit;
  }

  return messages
    .filter((message) => message.role === "user" && message.content.trim() !== finishPlanningPhrase)
    .flatMap((message) =>
      message.content
        .split(/\n|;|•|·/)
        .map((chunk) => chunk.replace(/^\s*[-*0-9.)]+\s*/, "").trim())
        .filter(Boolean),
    );
}

function extractDurationMinutes(text: string): number | null {
  const hourMatch = text.match(/(\d+)\s*(h|hr|hrs|hour|hours|小时)/i);
  if (hourMatch) {
    return Number(hourMatch[1]) * 60;
  }

  const minuteMatch = text.match(/(\d+)\s*(m|min|mins|minute|minutes|分钟)/i);
  if (minuteMatch) {
    return Number(minuteMatch[1]);
  }

  return null;
}

function extractPriority(text: string): StructuredTask["priority"] | null {
  const normalized = text.toLowerCase();
  if (/(high|p1|urgent|top priority|高优先级|高优先)/.test(normalized)) {
    return "high";
  }
  if (/(medium|med|p2|normal priority|中优先级|中优先)/.test(normalized)) {
    return "medium";
  }
  if (/(low|p3|later|low priority|低优先级|低优先)/.test(normalized)) {
    return "low";
  }
  return null;
}

function cleanTitle(text: string): string {
  return text
    .replace(/\b(\d+)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/gi, "")
    .replace(/(\d+)\s*(小时|分钟)/g, "")
    .replace(/\b(high|medium|low|urgent|top priority|later|p1|p2|p3)\b/gi, "")
    .replace(/(高优先级|高优先|中优先级|中优先|低优先级|低优先)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseTaskDrafts(rawTaskInput: string, messages: ChatMessage[]): ParsedTaskDraft[] {
  return splitCandidateTasks(rawTaskInput, messages).map((taskText, index) => ({
    title: cleanTitle(taskText) || `Task ${index + 1}`,
    duration_min: extractDurationMinutes(taskText),
    priority: extractPriority(taskText),
    description: `Captured from conversational intake: ${taskText.trim()}`,
    source_order: index,
  }));
}

function buildClarifyingQuestion(drafts: ParsedTaskDraft[]): string {
  if (drafts.length === 0) {
    return "Please list the tasks you want to plan, one per line if possible.";
  }

  const missingPriority = drafts.filter((draft) => !draft.priority);
  const missingDuration = drafts.filter((draft) => !draft.duration_min);

  if (missingPriority.length === 0 && missingDuration.length === 0) {
    return "I have enough detail to plan. When you're ready, click the finish button and I will turn this into structured tasks only.";
  }

  const target = drafts.find((draft) => !draft.priority || !draft.duration_min) ?? drafts[0];
  const asks: string[] = [];

  if (!target.priority) {
    asks.push(`what priority should "${target.title}" have (high, medium, or low)?`);
  }
  if (!target.duration_min) {
    asks.push(`how many minutes should I reserve for "${target.title}"?`);
  }

  if (drafts.length > 1 && (missingPriority.length > 1 || missingDuration.length > 1)) {
    asks.push("You can answer for the remaining tasks in the same reply.");
  }

  const sentence = asks.join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export function buildClarifyResponse(rawTaskInput: string, messages: ChatMessage[]): string {
  return buildClarifyingQuestion(parseTaskDrafts(rawTaskInput, messages));
}

export function buildStructuredTasks(rawTaskInput: string, messages: ChatMessage[]): StructuredTask[] {
  return parseTaskDrafts(rawTaskInput, messages).map((draft, index) => ({
    id: `task-${index + 1}`,
    title: draft.title,
    duration_min: draft.duration_min ?? 45,
    priority: draft.priority ?? "medium",
    description: draft.description,
    source_order: draft.source_order,
  }));
}
