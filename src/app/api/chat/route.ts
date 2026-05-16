import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { requestDeepSeekPlan, type PlannerRuntimeMetadata } from "@/lib/ai/deepseek";
import { appStateToPlannerState, plannerStateToAppState } from "@/lib/planner-state/adapters";
import { readPlannerState, writePlannerState } from "@/lib/planner-state/store";
import { applyDeepSeekUpdates } from "@/lib/scheduler/apply-updates";
import type { AppState, ConversationEntry, DeepSeekResponse } from "@/lib/state/schema";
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
    const basePlannerState = await readPlannerState(undefined, now);
    const baseState = withUpdatedUserState(plannerStateToAppState(basePlannerState), now);
    const userEntry = buildConversationEntry("user", body.message, now.toISOString());
    const stateWithUser = {
      ...baseState,
      conversation: [...baseState.conversation, userEntry],
    };

    const runtimeResult = await requestDeepSeekPlan({
      state: stateWithUser,
      userMessage: body.message,
      now: now.toISOString(),
    });

    if (!runtimeResult.ok) {
      const message =
        runtimeResult.runtime.runtime_mode === "mock"
          ? "DeepSeek is not configured, so I kept your state unchanged and stayed on the explicit mock path."
          : "DeepSeek failed before a valid planner update was produced, so your state was left unchanged.";

      const status = runtimeResult.runtime.runtime_mode === "mock" ? 200 : 502;

      return NextResponse.json(
        {
          assistant_message: message,
          needs_user_reply: true,
          questions: runtimeResult.response.questions,
          rest_suggestion: runtimeResult.response.rest_suggestion,
          runtime: runtimeResult.runtime,
          state: baseState,
          error: runtimeResult.runtime.error,
        },
        { status },
      );
    }

    const modelReply = runtimeResult.response;
    const runtime = runtimeResult.runtime;

    const applied = applyDeepSeekUpdates({
      tasks: baseState.tasks,
      schedule: baseState.schedule,
      response: modelReply,
    });

    if (!applied.ok) {
      const runtime: PlannerRuntimeMetadata = {
        ...runtimeResult.runtime,
        runtime_mode: "error",
        used_mock: false,
        error: "contract_invalid",
      };

      return NextResponse.json(
        {
          assistant_message: buildValidationReply(applied.issues).assistant_message,
          needs_user_reply: true,
          questions: ["What should I adjust instead?"],
          rest_suggestion: {
            should_insert: false,
            reason: "The proposed updates failed validation.",
            suggested_minutes: null,
          },
          runtime,
          state: baseState,
          error: "contract_invalid",
        },
        { status: 422 },
      );
    }

    const safeReply: DeepSeekResponse = modelReply;
    const nextState: AppState = {
      tasks: applied.tasks,
      schedule: applied.schedule,
      conversation: [
        ...stateWithUser.conversation,
        buildConversationEntry("assistant", safeReply.assistant_message, new Date().toISOString()),
      ],
      user_state: stateWithUser.user_state,
    };

    const nextPlannerState = appStateToPlannerState(nextState, basePlannerState);
    nextPlannerState.conversational_intake_snapshot = {
      ...nextPlannerState.conversational_intake_snapshot,
      raw_task_input: [basePlannerState.conversational_intake_snapshot.raw_task_input, body.message].filter(Boolean).join("\n"),
      latest_questions: safeReply.questions,
      latest_rest_suggestion: safeReply.rest_suggestion,
    };
    nextPlannerState.planner_metadata = {
      ...nextPlannerState.planner_metadata,
      last_updated: stateWithUser.user_state.last_updated,
      updated_at: stateWithUser.user_state.last_updated,
      last_runtime: runtime.runtime_mode === "real" ? "deepseek" : "mock",
    };

    await writePlannerState(nextPlannerState);

    return NextResponse.json({
      assistant_message: safeReply.assistant_message,
      needs_user_reply: safeReply.needs_user_reply,
      questions: safeReply.questions,
      rest_suggestion: safeReply.rest_suggestion,
      runtime,
      state: nextState,
      error: null,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
    }

    throw error;
  }
}
