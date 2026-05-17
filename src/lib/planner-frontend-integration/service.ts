import { z } from "zod";

import {
  runAgentPlannerV1,
  type AgentPlannerV1Input,
  type AgentPlannerV1Output,
  type PlannerTaskInput,
} from "@/lib/agent-planner-v1";
import { assertPlannerTaskDependencies } from "@/lib/agent-planner-v1/scheduler";
import { formatLocalIso, minutesToTime, todayDateString } from "@/lib/utils";
import { readPlannerState, resolvePlannerStatePaths, writePlannerState, type PlannerStatePaths } from "@/lib/planner-state/store";
import { type PlannerState } from "@/lib/planner-state/schema";

import {
  createEmptyPlannerFrontendIntegrationState,
  plannerConflictChoiceRequestSchema,
  plannerDailyStateRequestSchema,
  plannerFrontendIntegrationStateSchema,
  plannerFrontendSnapshotSchema,
  plannerGeneratePreviewRequestSchema,
  plannerTaskCreateRequestSchema,
  plannerTaskUpdateRequestSchema,
  type PlannerConflictOption,
  type PlannerFrontendIntegrationState,
  type PlannerFrontendSnapshot,
  type PlannerFrontendTrigger,
} from "@/lib/planner-frontend-integration/schema";
import { resolvePlannerFrontendSlice } from "@/lib/planner-frontend-integration/store";

type MutateResult = {
  state: PlannerState;
  snapshot: PlannerFrontendSnapshot;
};

type ConflictState = PlannerFrontendIntegrationState["conflict_state"];

const DEFAULT_TIME_BLOCK_TEMPLATE = [
  { id: "morning-focus", label: "Morning focus", start: "09:00", end: "12:00" },
  { id: "afternoon-focus", label: "Afternoon focus", start: "13:00", end: "17:00" },
  { id: "evening-wrap", label: "Evening wrap-up", start: "18:00", end: "21:00" },
] as const;

function parseMs(value: string): number {
  const parsed = new Date(value).getTime();
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid datetime "${value}".`);
  }
  return parsed;
}

function addMinutesIso(value: string, minutes: number): string {
  return new Date(parseMs(value) + minutes * 60000).toISOString();
}

function normalizeLocalIso(date: string, hhmm: string): string {
  return formatLocalIso(new Date(`${date}T${hhmm}:00`));
}

function createPlanningContext(base: PlannerState): NonNullable<PlannerFrontendIntegrationState["planning_context"]> {
  const date = base.date || todayDateString();
  const timezone = base.planner_metadata.timezone || "UTC";
  const now = formatLocalIso(new Date(`${date}T09:00:00`));

  return {
    date,
    timezone,
    now,
    time_blocks: DEFAULT_TIME_BLOCK_TEMPLATE.map((block) => ({
      id: block.id,
      label: block.label,
      start: normalizeLocalIso(date, block.start),
      end: normalizeLocalIso(date, block.end),
    })),
  };
}

function syncPlanningContextNow(
  state: PlannerFrontendIntegrationState,
  now: Date,
): PlannerFrontendIntegrationState {
  if (!state.planning_context) {
    return state;
  }

  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const refreshedNow = formatLocalIso(new Date(`${state.planning_context.date}T${hh}:${mm}:${ss}`));

  if (state.planning_context.now === refreshedNow) {
    return state;
  }

  return {
    ...state,
    planning_context: {
      ...state.planning_context,
      now: refreshedNow,
    },
  };
}

function ensureFrontendState(base: PlannerState): PlannerFrontendIntegrationState {
  const resolved = resolvePlannerFrontendSlice(base);
  return plannerFrontendIntegrationStateSchema.parse({
    ...resolved,
    planning_context: resolved.planning_context ?? createPlanningContext(base),
  });
}

function ensureTaskIdsKnown(tasks: PlannerTaskInput[], completedTaskIds: string[]): void {
  const ids = new Set(tasks.map((task) => task.id));
  completedTaskIds.forEach((taskId) => {
    if (!ids.has(taskId)) {
      throw new Error(`completed_task_ids contains unknown task "${taskId}".`);
    }
  });
}

function createConflictState(overrides: Partial<ConflictState> = {}): ConflictState {
  return {
    pending_conflict: null,
    last_submitted_choice: null,
    requires_state_update: false,
    requires_manual_split: false,
    ...overrides,
  };
}

function withClearedConflictState(state: PlannerFrontendIntegrationState): PlannerFrontendIntegrationState {
  return {
    ...state,
    conflict_state: createConflictState(),
  };
}

function validateFrontendTasks(state: PlannerFrontendIntegrationState): void {
  assertPlannerTaskDependencies(state.tasks);
  ensureTaskIdsKnown(state.tasks, state.completed_task_ids);
}

function findCurrentConflict(
  state: PlannerFrontendIntegrationState,
  option: PlannerConflictOption,
) {
  const conflict =
    state.latest_schedule_preview?.response.conflicts.find(
      (candidate) =>
        candidate.type === option.type &&
        candidate.task_id === option.task_id &&
        candidate.competing_task_id === option.competing_task_id,
    ) ?? null;

  if (!conflict) {
    throw new Error("Conflict choice does not match the latest preview.");
  }

  if (!conflict.options.includes(option.choice)) {
    throw new Error(`Choice "${option.choice}" is not valid for the current conflict.`);
  }

  return conflict;
}

function buildPreviewInput(state: PlannerFrontendIntegrationState): AgentPlannerV1Input {
  if (!state.daily_state) {
    throw new Error("Daily state must be submitted before generating a schedule.");
  }

  if (state.tasks.length === 0) {
    throw new Error("At least one task is required before generating a schedule.");
  }

  validateFrontendTasks(state);

  return {
    date: state.planning_context?.date ?? todayDateString(),
    timezone: state.planning_context?.timezone ?? "UTC",
    now: state.planning_context?.now ?? formatLocalIso(new Date()),
    tasks: state.tasks,
    user_state: state.daily_state,
    time_blocks: state.planning_context?.time_blocks ?? [],
    completed_task_ids: state.completed_task_ids,
  };
}

function applyConflictChoice(
  input: AgentPlannerV1Input,
  option: PlannerConflictOption,
): { mode: "preview"; input: AgentPlannerV1Input } | { mode: "needs_state_update" | "needs_manual_split" } {
  if (option.choice === "update_state") {
    return { mode: "needs_state_update" };
  }

  if (option.choice === "split_task_manually") {
    return { mode: "needs_manual_split" };
  }

  if (option.choice === "deadline_first" || option.choice === "unlock_first") {
    return {
      mode: "preview",
      input: {
        ...input,
        tasks: input.tasks.filter((task) => task.id !== option.competing_task_id),
      },
    };
  }

  if (option.choice === "state_first" || option.choice === "do_smaller_complete_task") {
    return {
      mode: "preview",
      input: {
        ...input,
        tasks: input.tasks.filter((task) => task.id !== option.task_id),
      },
    };
  }

  if (option.choice === "extend_time_block") {
    const targetTask = input.tasks.find((task) => task.id === option.task_id);
    if (!targetTask) {
      throw new Error(`Unknown conflict task "${option.task_id}".`);
    }

    const nowMs = parseMs(input.now);
    const blocks = input.time_blocks
      .map((block) => ({
        ...block,
        startMs: parseMs(block.start),
        endMs: parseMs(block.end),
      }))
      .sort((left, right) => left.startMs - right.startMs || left.id.localeCompare(right.id));

    const activeIndex = blocks.findIndex((block) => block.startMs <= nowMs && nowMs < block.endMs);
    if (activeIndex === -1) {
      throw new Error("No active time block can be extended for the current planning context.");
    }

    const targetEndMs = nowMs + targetTask.duration * 60000;
    const day = input.date;
    const extended = blocks.flatMap((block, index) => {
      if (index < activeIndex) {
        return [block];
      }

      if (index === activeIndex) {
        return [
          {
            ...block,
            endMs: Math.max(block.endMs, targetEndMs),
          },
        ];
      }

      if (block.endMs <= targetEndMs) {
        return [];
      }

      if (block.startMs < targetEndMs) {
        return [
          {
            ...block,
            startMs: targetEndMs,
          },
        ];
      }

      return [block];
    });

    const normalizedBlocks = extended.map((block) => {
      const start = new Date(block.startMs).toISOString();
      const end = new Date(block.endMs).toISOString();
      if (start.slice(0, 10) !== day || end.slice(0, 10) !== day) {
        throw new Error("Extended time block would cross midnight.");
      }
      if (block.startMs >= block.endMs) {
        throw new Error("Extended time block would create an invalid schedule window.");
      }

      return {
        id: block.id,
        label: block.label,
        start,
        end,
      };
    });

    return {
      mode: "preview",
      input: {
        ...input,
        time_blocks: normalizedBlocks,
      },
    };
  }

  throw new Error(`Unsupported conflict choice "${option.choice}".`);
}

function buildCurrentAction(state: PlannerFrontendIntegrationState): PlannerFrontendSnapshot["current_action"] {
  if (state.tasks.length === 0) {
    return {
      kind: "create_task",
      title: "Create your first task",
      detail: "Add at least one structured task before asking the scheduler to build today’s queue.",
    };
  }

  if (!state.daily_state) {
    return {
      kind: "set_daily_state",
      title: "Set today’s sustainable capacity",
      detail: "Enter your current focus, reasoning, and activation capacity before scheduling.",
    };
  }

  if (state.conflict_state.requires_state_update) {
    return {
      kind: "update_state",
      title: "Update your daily state",
      detail: "This tradeoff needs an explicit state update before the scheduler can continue.",
    };
  }

  if (state.conflict_state.requires_manual_split) {
    return {
      kind: "split_task_manually",
      title: "Split or shorten the task",
      detail: "This tradeoff requires a manual task update before the scheduler can continue.",
    };
  }

  if (state.conflict_state.pending_conflict) {
    return {
      kind: "resolve_conflict",
      title: "Resolve the current tradeoff",
      detail: state.conflict_state.pending_conflict.explanation,
    };
  }

  if (!state.latest_schedule_preview) {
    return {
      kind: "generate_schedule",
      title: "Generate today’s schedule",
      detail: "The scheduler has enough explicit input. Run a preview to build the hybrid timeblock queue.",
    };
  }

  return {
    kind: "follow_schedule",
    title: "Follow the current queue",
    detail: "The first scheduled task is your current action. Recompute whenever tasks or state change.",
  };
}

function buildSnapshot(state: PlannerFrontendIntegrationState): PlannerFrontendSnapshot {
  return plannerFrontendSnapshotSchema.parse({
    state,
    current_action: buildCurrentAction(state),
  });
}

async function persistState(base: PlannerState, nextSlice: PlannerFrontendIntegrationState, paths: PlannerStatePaths): Promise<MutateResult> {
  const nextState = {
    ...base,
    frontend_integration_v1: plannerFrontendIntegrationStateSchema.parse(nextSlice),
  };
  await writePlannerState(nextState, paths);
  return {
    state: nextState,
    snapshot: buildSnapshot(nextState.frontend_integration_v1),
  };
}

function buildPreviewState(
  state: PlannerFrontendIntegrationState,
  trigger: PlannerFrontendTrigger,
  request: AgentPlannerV1Input,
  response: AgentPlannerV1Output,
  lastSubmittedChoice: PlannerConflictOption | null,
): PlannerFrontendIntegrationState {
  return {
    ...state,
    latest_schedule_preview: {
      trigger,
      request,
      response,
    },
    conflict_state: createConflictState({
      pending_conflict: response.conflicts[0] ?? null,
      last_submitted_choice: lastSubmittedChoice,
    }),
  };
}

async function recomputeAndPersist(
  base: PlannerState,
  current: PlannerFrontendIntegrationState,
  trigger: PlannerFrontendTrigger,
  paths: PlannerStatePaths,
  option: PlannerConflictOption | null = null,
  now = new Date(),
): Promise<MutateResult> {
  const cleanState = syncPlanningContextNow(withClearedConflictState(current), now);
  const baseInput = buildPreviewInput(cleanState);

  if (option) {
    const mapping = applyConflictChoice(baseInput, option);
    if (mapping.mode !== "preview") {
      return persistState(
        base,
        {
          ...cleanState,
          conflict_state: createConflictState({
            pending_conflict: cleanState.latest_schedule_preview?.response.conflicts[0] ?? null,
            last_submitted_choice: option,
            requires_state_update: mapping.mode === "needs_state_update",
            requires_manual_split: mapping.mode === "needs_manual_split",
          }),
        },
        paths,
      );
    }

    const preview = runAgentPlannerV1(mapping.input);
    return persistState(base, buildPreviewState(cleanState, trigger, mapping.input, preview, option), paths);
  }

  const preview = runAgentPlannerV1(baseInput);
  return persistState(base, buildPreviewState(cleanState, trigger, baseInput, preview, null), paths);
}

async function readBaseState(paths = resolvePlannerStatePaths(), now = new Date()): Promise<{
  base: PlannerState;
  frontend: PlannerFrontendIntegrationState;
  paths: PlannerStatePaths;
}> {
  const base = await readPlannerState(paths, now);
  const frontend = ensureFrontendState(base);
  return { base, frontend, paths };
}

function createTaskId(title: string, existingIds: Set<string>): string {
  const prefix = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24) || "task";

  let index = 1;
  while (existingIds.has(`${prefix}-${index}`)) {
    index += 1;
  }

  return `${prefix}-${index}`;
}

function ensureNoTaskDependents(tasks: PlannerTaskInput[], taskId: string): void {
  const dependent = tasks.find((task) => task.dependency.includes(taskId));
  if (dependent) {
    throw new Error(`Task "${taskId}" cannot be deleted while "${dependent.id}" depends on it.`);
  }
}

export async function readPlannerFrontendSnapshot(
  paths = resolvePlannerStatePaths(),
  now = new Date(),
): Promise<PlannerFrontendSnapshot> {
  const { frontend } = await readBaseState(paths, now);
  return buildSnapshot(frontend);
}

export async function createPlannerTask(raw: unknown, paths = resolvePlannerStatePaths(), now = new Date()) {
  const body = plannerTaskCreateRequestSchema.parse(raw);
  const { base, frontend } = await readBaseState(paths, now);
  const existingIds = new Set(frontend.tasks.map((task) => task.id));
  const nextTask = {
    ...body,
    id: createTaskId(body.title, existingIds),
  };
  const next = {
    ...withClearedConflictState(frontend),
    tasks: [...frontend.tasks, nextTask],
  };
  validateFrontendTasks(next);

  if (!next.daily_state) {
    return persistState(base, next, paths);
  }

  return recomputeAndPersist(base, next, "task_added", paths, null, now);
}

export async function updatePlannerTask(taskId: string, raw: unknown, paths = resolvePlannerStatePaths(), now = new Date()) {
  const body = plannerTaskUpdateRequestSchema.parse(raw);
  const { base, frontend } = await readBaseState(paths, now);
  if (!frontend.tasks.some((task) => task.id === taskId)) {
    throw new Error(`Unknown task "${taskId}".`);
  }

  const next = {
    ...withClearedConflictState(frontend),
    tasks: frontend.tasks.map((task) => (task.id === taskId ? { ...body, id: taskId } : task)),
    completed_task_ids: frontend.completed_task_ids.filter((id) => id !== taskId),
  };
  validateFrontendTasks(next);

  if (!next.daily_state) {
    return persistState(base, next, paths);
  }

  return recomputeAndPersist(base, next, "task_updated", paths, null, now);
}

export async function deletePlannerTask(taskId: string, paths = resolvePlannerStatePaths(), now = new Date()) {
  const { base, frontend } = await readBaseState(paths, now);
  if (!frontend.tasks.some((task) => task.id === taskId)) {
    throw new Error(`Unknown task "${taskId}".`);
  }

  ensureNoTaskDependents(frontend.tasks, taskId);
  const next = {
    ...withClearedConflictState(frontend),
    tasks: frontend.tasks.filter((task) => task.id !== taskId),
    completed_task_ids: frontend.completed_task_ids.filter((id) => id !== taskId),
    latest_schedule_preview: null,
  };

  if (next.tasks.length === 0 || !next.daily_state) {
    return persistState(base, {
      ...next,
      latest_schedule_preview: null,
    }, paths);
  }

  return recomputeAndPersist(base, next, "task_removed", paths, null, now);
}

export async function submitPlannerDailyState(raw: unknown, paths = resolvePlannerStatePaths(), now = new Date()) {
  const body = plannerDailyStateRequestSchema.parse(raw);
  const { base, frontend } = await readBaseState(paths, now);
  const next = {
    ...withClearedConflictState(frontend),
    daily_state: body,
  };

  if (next.tasks.length === 0) {
    return persistState(base, next, paths);
  }

  return recomputeAndPersist(base, next, "state_updated", paths, null, now);
}

export async function generatePlannerPreview(raw: unknown, paths = resolvePlannerStatePaths(), now = new Date()) {
  plannerGeneratePreviewRequestSchema.parse(raw);
  const { base, frontend } = await readBaseState(paths, now);
  return recomputeAndPersist(base, frontend, "manual_recompute", paths, null, now);
}

export async function submitPlannerConflictChoice(raw: unknown, paths = resolvePlannerStatePaths(), now = new Date()) {
  const body = plannerConflictChoiceRequestSchema.parse(raw);
  const { base, frontend } = await readBaseState(paths, now);
  findCurrentConflict(frontend, body);
  return recomputeAndPersist(base, frontend, "conflict_choice_submitted", paths, body, now);
}
