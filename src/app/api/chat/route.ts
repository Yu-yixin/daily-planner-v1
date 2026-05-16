import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";

import type { PlannerRuntimeMetadata } from "@/lib/ai/deepseek";
import { buildDayStateFromStructuredTasks } from "@/lib/current-task-planner";
import { buildClarifyResponse, buildStructuredTasks } from "@/lib/conversational/mock";
import { hasDeepSeekApiKey, askClarifyingQuestion, extractStructuredTasks } from "@/lib/conversational/deepseek";
import { finishPlanningPhrase } from "@/lib/conversational/schema";
import { appStateToPlannerState, dayStateToPlannerState, plannerStateToAppState } from "@/lib/planner-state/adapters";
import { readPlannerState, writePlannerState } from "@/lib/planner-state/store";
import type { AppState, ConversationEntry } from "@/lib/state/schema";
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

type ChatRouteResponse = {
  mode: "clarify" | "planned";
  assistant_message: string;
  needs_user_reply: boolean;
  questions: string[];
  rest_suggestion: {
    should_insert: boolean;
    reason: string;
    suggested_minutes: number | null;
  };
  runtime: PlannerRuntimeMetadata;
  state: AppState;
  error: string | null;
  tasks_created?: number;
};

type PersistConversationOptions = {
  basePlannerState: Awaited<ReturnType<typeof readPlannerState>>;
  baseState: AppState;
  conversation: ConversationEntry[];
  rawTaskInput: string;
  assistantMessage: string;
  latestQuestions: string[];
  runtime: PlannerRuntimeMetadata;
};

function buildRuntime(
  runtime_mode: PlannerRuntimeMetadata["runtime_mode"],
  model: string,
  error: PlannerRuntimeMetadata["error"],
): PlannerRuntimeMetadata {
  return {
    runtime_mode,
    model,
    used_mock: runtime_mode === "mock",
    error,
  };
}

function plannerRuntimeLabel(runtime: PlannerRuntimeMetadata): "mock" | "deepseek" {
  return runtime.runtime_mode === "mock" ? "mock" : "deepseek";
}

async function persistConversationState({
  basePlannerState,
  baseState,
  conversation,
  rawTaskInput,
  assistantMessage,
  latestQuestions,
  runtime,
}: PersistConversationOptions): Promise<AppState> {
  const assistantEntry = buildConversationEntry("assistant", assistantMessage, new Date().toISOString());
  const nextState: AppState = {
    ...baseState,
    conversation: [...conversation, assistantEntry],
    user_state: baseState.user_state,
  };

  const nextPlannerState = appStateToPlannerState(nextState, basePlannerState);
  nextPlannerState.conversational_intake_snapshot = {
    ...nextPlannerState.conversational_intake_snapshot,
    raw_task_input: rawTaskInput,
    latest_questions: latestQuestions,
    latest_rest_suggestion: null,
  };
  nextPlannerState.planner_metadata = {
    ...nextPlannerState.planner_metadata,
    last_updated: baseState.user_state.last_updated,
    updated_at: baseState.user_state.last_updated,
    last_runtime: plannerRuntimeLabel(runtime),
  };

  await writePlannerState(nextPlannerState);
  return plannerStateToAppState(nextPlannerState);
}

function classifyFinalizeError(error: unknown): PlannerRuntimeMetadata["error"] {
  if (error instanceof SyntaxError) {
    return "invalid_json";
  }

  if (error instanceof ZodError) {
    return "contract_invalid";
  }

  return "api_error";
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
    const runtimeModel = process.env.DEEPSEEK_MODEL ?? "deepseek-chat";
    const finalize = body.message.trim() === finishPlanningPhrase;
    const useDeepSeek = hasDeepSeekApiKey();
    const userEntry = buildConversationEntry("user", body.message, now.toISOString());
    const conversation = [...baseState.conversation, userEntry];
    const rawTaskInput = [...basePlannerState.conversational_intake_snapshot.messages, userEntry]
      .filter((entry) => entry.role === "user" && entry.content.trim() !== finishPlanningPhrase)
      .map((entry) => entry.content.trim())
      .join("\n");

    if (!finalize) {
      let assistantMessage: string;
      let runtime: PlannerRuntimeMetadata;

      if (useDeepSeek) {
        try {
          assistantMessage = await askClarifyingQuestion(conversation, rawTaskInput);
          runtime = buildRuntime("real", runtimeModel, null);
        } catch {
          const runtime = buildRuntime("error", runtimeModel, "api_error");
          const assistantMessage = "DeepSeek failed during clarification, so I saved your latest message and left tasks and schedule unchanged.";
          const nextState = await persistConversationState({
            basePlannerState,
            baseState,
            conversation,
            rawTaskInput,
            assistantMessage,
            latestQuestions: ["Please try again."],
            runtime,
          });

          return NextResponse.json(
            {
              mode: "clarify",
              assistant_message: assistantMessage,
              needs_user_reply: true,
              questions: ["Please try again."],
              rest_suggestion: {
                should_insert: false,
                reason: "Clarification failed before a valid reply was produced.",
                suggested_minutes: null,
              },
              runtime,
              state: nextState,
              error: "api_error",
            } satisfies ChatRouteResponse,
            { status: 502 },
          );
        }
      } else {
        assistantMessage = buildClarifyResponse(rawTaskInput, conversation);
        runtime = buildRuntime("mock", runtimeModel, null);
      }

      const nextState = await persistConversationState({
        basePlannerState,
        baseState,
        conversation,
        rawTaskInput,
        assistantMessage,
        latestQuestions: [assistantMessage],
        runtime,
      });

      return NextResponse.json({
        mode: "clarify",
        assistant_message: assistantMessage,
        needs_user_reply: true,
        questions: [assistantMessage],
        rest_suggestion: {
          should_insert: false,
          reason: "",
          suggested_minutes: null,
        },
        runtime,
        state: nextState,
        error: null,
      } satisfies ChatRouteResponse);
    }

    let structuredTasks;
    let runtime: PlannerRuntimeMetadata;

    if (useDeepSeek) {
      try {
        structuredTasks = await extractStructuredTasks(conversation, rawTaskInput);
        runtime = buildRuntime("real", runtimeModel, null);
      } catch (error) {
        const errorCode = classifyFinalizeError(error);
        const runtime = buildRuntime("error", runtimeModel, errorCode);
        const assistantMessage =
          "DeepSeek failed before planning completed, so I saved your latest conversation and left tasks and schedule unchanged.";
        const nextState = await persistConversationState({
          basePlannerState,
          baseState,
          conversation,
          rawTaskInput,
          assistantMessage,
          latestQuestions: ["Please try finalizing again."],
          runtime,
        });

        return NextResponse.json(
          {
            mode: "clarify",
            assistant_message: assistantMessage,
            needs_user_reply: true,
            questions: ["Please try finalizing again."],
            rest_suggestion: {
              should_insert: false,
              reason: "Finalization failed before a valid structured task set was produced.",
              suggested_minutes: null,
            },
            runtime,
            state: nextState,
            error: errorCode,
          } satisfies ChatRouteResponse,
          { status: 502 },
        );
      }
    } else {
      structuredTasks = buildStructuredTasks(rawTaskInput, conversation);
      runtime = buildRuntime("mock", runtimeModel, null);
    }

    const plannedDayState = buildDayStateFromStructuredTasks(structuredTasks, now);
    const assistantMessage = "Planning complete.";
    const assistantEntry = buildConversationEntry("assistant", assistantMessage, new Date().toISOString());
    const nextPlannerState = dayStateToPlannerState(plannedDayState, basePlannerState);
    nextPlannerState.conversational_intake_snapshot = {
      ...basePlannerState.conversational_intake_snapshot,
      messages: [...conversation, assistantEntry],
      raw_task_input: rawTaskInput,
      latest_questions: [],
      latest_rest_suggestion: null,
    };
    nextPlannerState.planner_metadata = {
      ...nextPlannerState.planner_metadata,
      last_updated: baseState.user_state.last_updated,
      updated_at: baseState.user_state.last_updated,
      last_runtime: plannerRuntimeLabel(runtime),
    };

    await writePlannerState(nextPlannerState);
    const nextState = plannerStateToAppState(nextPlannerState);

    return NextResponse.json({
      mode: "planned",
      assistant_message: assistantMessage,
      needs_user_reply: false,
      questions: [],
      rest_suggestion: {
        should_insert: false,
        reason: "",
        suggested_minutes: null,
      },
      runtime,
      state: nextState,
      error: null,
      tasks_created: structuredTasks.length,
    } satisfies ChatRouteResponse);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
    }

    throw error;
  }
}
