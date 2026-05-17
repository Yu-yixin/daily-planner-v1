import { runAgentPlannerV1, type PlannerTaskInput } from "@/lib/agent-planner-v1";
import {
  createEmptyPlannerFrontendIntegrationState,
  type PlannerFrontendIntegrationState,
  type PlannerFrontendSnapshot,
} from "@/lib/planner-frontend-integration/schema";

export function buildPlanningContext() {
  return {
    date: "2026-05-17",
    timezone: "Europe/London",
    now: "2026-05-17T09:00:00+01:00",
    time_blocks: [
      {
        id: "morning-focus",
        label: "Morning focus",
        start: "2026-05-17T09:00:00+01:00",
        end: "2026-05-17T12:00:00+01:00",
      },
      {
        id: "afternoon-focus",
        label: "Afternoon focus",
        start: "2026-05-17T13:00:00+01:00",
        end: "2026-05-17T17:00:00+01:00",
      },
    ],
  };
}

export function buildDailyState(overrides: Partial<PlannerFrontendIntegrationState["daily_state"]> = {}) {
  return {
    current_focus_capacity: 4,
    current_reasoning_capacity: 4,
    current_neural_arousal: 3,
    ...overrides,
  };
}

export function buildTask(overrides: Partial<PlannerTaskInput> = {}): PlannerTaskInput {
  return {
    id: "task-1",
    title: "Write planner contract",
    dependency: [],
    deadline: "2026-05-17T12:00:00+01:00",
    duration: 60,
    focus_requirement: 4,
    reasoning_requirement: 4,
    neural_arousal_requirement: 3,
    ...overrides,
  };
}

export function buildFrontendState(
  overrides: Partial<PlannerFrontendIntegrationState> = {},
): PlannerFrontendIntegrationState {
  return {
    ...createEmptyPlannerFrontendIntegrationState(),
    planning_context: buildPlanningContext(),
    ...overrides,
  };
}

export function buildSnapshot(stateOverrides: Partial<PlannerFrontendIntegrationState> = {}): PlannerFrontendSnapshot {
  const state = buildFrontendState(stateOverrides);

  return {
    state,
    current_action: state.tasks.length === 0
      ? {
          kind: "create_task",
          title: "Create your first task",
          detail: "Add at least one structured task before asking the scheduler to build today’s queue.",
        }
      : state.daily_state === null
        ? {
            kind: "set_daily_state",
            title: "Set today’s sustainable capacity",
            detail: "Enter your current focus, reasoning, and activation capacity before scheduling.",
          }
        : {
            kind: "generate_schedule",
            title: "Generate today’s schedule",
            detail: "The scheduler has enough explicit input. Run a preview to build the hybrid timeblock queue.",
          },
  };
}

export function buildPreviewState(tasks: PlannerTaskInput[] = [buildTask()]): PlannerFrontendIntegrationState {
  const planning_context = buildPlanningContext();
  const daily_state = buildDailyState();
  const request = {
    date: planning_context.date,
    timezone: planning_context.timezone,
    now: planning_context.now,
    tasks,
    user_state: daily_state,
    time_blocks: planning_context.time_blocks,
    completed_task_ids: [],
  };
  const response = runAgentPlannerV1(request);

  return buildFrontendState({
    tasks,
    daily_state,
    planning_context,
    latest_schedule_preview: {
      trigger: "manual_recompute",
      request,
      response,
    },
    conflict_state: {
      pending_conflict: response.conflicts[0] ?? null,
      last_submitted_choice: null,
      requires_state_update: false,
      requires_manual_split: false,
    },
  });
}

export function buildConflictState(): PlannerFrontendIntegrationState {
  const tasks = [
    buildTask({
      id: "task-urgent",
      title: "Finish deadline brief",
      deadline: "2026-05-17T10:30:00+01:00",
      duration: 90,
      focus_requirement: 3,
      reasoning_requirement: 3,
      neural_arousal_requirement: 3,
    }),
    buildTask({
      id: "task-small",
      title: "Send short update",
      deadline: "2026-05-17T16:00:00+01:00",
      duration: 30,
      focus_requirement: 2,
      reasoning_requirement: 2,
      neural_arousal_requirement: 2,
    }),
  ];
  const planning_context = {
    ...buildPlanningContext(),
    time_blocks: [
      {
        id: "morning-focus",
        label: "Morning focus",
        start: "2026-05-17T09:00:00+01:00",
        end: "2026-05-17T10:00:00+01:00",
      },
    ],
  };
  const daily_state = buildDailyState();
  const request = {
    date: planning_context.date,
    timezone: planning_context.timezone,
    now: planning_context.now,
    tasks,
    user_state: daily_state,
    time_blocks: planning_context.time_blocks,
    completed_task_ids: [],
  };
  const response = runAgentPlannerV1(request);

  return buildFrontendState({
    tasks,
    daily_state,
    planning_context,
    latest_schedule_preview: {
      trigger: "manual_recompute",
      request,
      response,
    },
    conflict_state: {
      pending_conflict: response.conflicts[0] ?? null,
      last_submitted_choice: null,
      requires_state_update: false,
      requires_manual_split: false,
    },
  });
}
