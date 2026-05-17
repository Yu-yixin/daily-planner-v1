import type { ChatRequest, ChatResponse } from "@/lib/conversational/schema";
import { buildClarifyResponse, buildStructuredTasks } from "@/lib/conversational/mock";
import { askClarifyingQuestion, extractStructuredTasks, hasDeepSeekApiKey } from "@/lib/conversational/deepseek";
import { finishPlanningPhrase } from "@/lib/conversational/schema";

export function isFinishPlanningMessage(message: string): boolean {
  return message.trim() === finishPlanningPhrase;
}

function lastUserMessage(request: ChatRequest): string {
  return [...request.messages].reverse().find((message) => message.role === "user")?.content ?? "";
}

export async function runConversationalPlanner(request: ChatRequest): Promise<ChatResponse> {
  const finalize = isFinishPlanningMessage(lastUserMessage(request));
  const useDeepSeek = hasDeepSeekApiKey();

  if (finalize) {
    if (useDeepSeek) {
      try {
        const tasks = await extractStructuredTasks(request.messages, request.rawTaskInput);
        return {
          mode: "structured_tasks",
          tasks,
        };
      } catch {
        // Keep local-first behavior intact when the remote planner is unavailable.
      }
    }

    return {
      mode: "structured_tasks",
      tasks: buildStructuredTasks(request.rawTaskInput, request.messages),
    };
  }

  if (useDeepSeek) {
    try {
      const assistantMessage = await askClarifyingQuestion(request.messages, request.rawTaskInput);
      return {
        mode: "clarify",
        assistantMessage,
      };
    } catch {
      // Keep local-first behavior intact when the remote planner is unavailable.
    }
  }

  return {
    mode: "clarify",
    assistantMessage: buildClarifyResponse(request.rawTaskInput, request.messages),
  };
}
