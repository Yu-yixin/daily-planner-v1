import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { buildDeepSeekErrorReply, requestDeepSeekPlan } from "@/lib/ai/deepseek";
import { applyDeepSeekUpdates } from "@/lib/scheduler/apply-updates";
import type { AppState, ConversationEntry, DeepSeekResponse } from "@/lib/state/schema";
import { readAppState, writeAppState } from "@/lib/state/store";
import { buildId } from "@/lib/utils";

const chatRequestSchema = z
  .object({
    message: z.string().trim().min(1),
  })
  .strict();

function buildConversationEntry(role: ConversationEntry["role"], content: string, createdAt: string): ConversationEntry {
  return {
    id: buildId("msg"),
    role,
    content,
    created_at: createdAt,
  };
}

function buildValidationReply(issues: Array<{ message: string }>): DeepSeekResponse {
  const firstIssue = issues[0]?.message ?? "The proposed update was invalid.";
  return {
    assistant_message: `I left your state unchanged because the proposed schedule patch was invalid. ${firstIssue}`,
    needs_user_reply: true,
    questions: ["What should I adjust instead?"],
    task_updates: [],
    schedule_updates: [],
    rest_suggestion: {
      should_insert: false,
      reason: "The proposed updates failed validation.",
      suggested_minutes: null,
    },
  };
}

function buildUnavailableReply(): DeepSeekResponse {
  return {
    assistant_message: "DeepSeek is unavailable right now, so I did not change your tasks or schedule.",
    needs_user_reply: true,
    questions: ["Please try again in a moment, or restate the task you want to plan."],
    task_updates: [],
    schedule_updates: [],
    rest_suggestion: {
      should_insert: false,
      reason: "The model request could not be completed.",
      suggested_minutes: null,
    },
  };
}

function withUpdatedUserState(state: AppState, now: Date): AppState {
  return {
    ...state,
    user_state: {
      ...state.user_state,
      date: now.toISOString().slice(0, 10),
      last_updated: now.toISOString(),
    },
  };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = chatRequestSchema.parse(await request.json());
    const now = new Date();
    const baseState = withUpdatedUserState(await readAppState(undefined, now), now);
    const userEntry = buildConversationEntry("user", body.message, now.toISOString());
    const stateWithUser = {
      ...baseState,
      conversation: [...baseState.conversation, userEntry],
    };

    let modelReply: DeepSeekResponse;
    try {
      modelReply = await requestDeepSeekPlan({
        state: stateWithUser,
        userMessage: body.message,
        now: now.toISOString(),
      });
    } catch (error) {
      modelReply =
        error instanceof Error && error.message.includes("DEEPSEEK_API_KEY")
          ? buildUnavailableReply()
          : buildDeepSeekErrorReply("missing-content");
    }

    const applied = applyDeepSeekUpdates({
      tasks: baseState.tasks,
      schedule: baseState.schedule,
      response: modelReply,
    });

    const safeReply = applied.ok ? modelReply : buildValidationReply(applied.issues);
    const nextState: AppState = {
      tasks: applied.ok ? applied.tasks : baseState.tasks,
      schedule: applied.ok ? applied.schedule : baseState.schedule,
      conversation: [
        ...stateWithUser.conversation,
        buildConversationEntry("assistant", safeReply.assistant_message, new Date().toISOString()),
      ],
      user_state: stateWithUser.user_state,
    };

    await writeAppState(nextState);

    return NextResponse.json({
      assistant_message: safeReply.assistant_message,
      needs_user_reply: safeReply.needs_user_reply,
      questions: safeReply.questions,
      rest_suggestion: safeReply.rest_suggestion,
      state: nextState,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
    }

    throw error;
  }
}
