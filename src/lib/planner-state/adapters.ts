import { createBaseDay } from "@/lib/default-day";
import type { RestSuggestion } from "@/lib/state/schema";
import type { AppState, ScheduleItem, Task, UserState } from "@/lib/state/schema";
import type { DayState, FeedbackEntry, PlannerTask as LegacyPlannerTask } from "@/lib/schema";
import { buildId, formatLocalIso } from "@/lib/utils";
import { createEmptyPlannerFrontendIntegrationState } from "@/lib/planner-frontend-integration/schema";

import {
  PLANNER_STATE_VERSION,
  type ConversationalIntakeSnapshot,
  type ExecutionFeedbackEntry,
  type PlannerState,
  type PlannerEnergy,
  type PlannerMetadata,
  type PlannerScheduleItem,
  type PlannerTask,
  type PlannerTaskStatus,
} from "@/lib/planner-state/schema";

function resolveTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

function defaultRestSuggestion(): RestSuggestion | null {
  return null;
}

export function createEmptyConversationalSnapshot(): ConversationalIntakeSnapshot {
  return {
    messages: [],
    raw_task_input: "",
    latest_questions: [],
    latest_rest_suggestion: defaultRestSuggestion(),
  };
}

export function createPlannerMetadata(now = new Date()): PlannerMetadata {
  const timestamp = formatLocalIso(now);
  return {
    status: "active",
    timezone: resolveTimezone(),
    energy: "medium",
    anxiety: null,
    last_updated: timestamp,
    created_at: timestamp,
    updated_at: timestamp,
    last_runtime: null,
  };
}

export function createEmptyPlannerState(now = new Date()): PlannerState {
  const date = now.toISOString().slice(0, 10);
  return {
    version: PLANNER_STATE_VERSION,
    date,
    tasks: [],
    schedule: [],
    conversational_intake_snapshot: createEmptyConversationalSnapshot(),
    execution_feedback: [],
    planner_metadata: createPlannerMetadata(now),
    frontend_integration_v1: createEmptyPlannerFrontendIntegrationState(),
  };
}

function toPlannerEnergy(value: string): PlannerEnergy {
  if (value === "normal") {
    return "normal";
  }

  if (value === "low" || value === "medium" || value === "high") {
    return value;
  }

  return "medium";
}

function toAppEnergy(value: PlannerEnergy): "low" | "medium" | "high" {
  if (value === "normal") {
    return "medium";
  }

  if (value === "low" || value === "high") {
    return value;
  }

  return "medium";
}

function toLegacyEnergy(value: PlannerEnergy): "low" | "normal" | "high" {
  if (value === "medium") {
    return "normal";
  }

  if (value === "low" || value === "high") {
    return value;
  }

  return "normal";
}

function priorityFromImportance(importance: number | null, urgency: number | null): "low" | "medium" | "high" {
  const score = (importance ?? 3) + (urgency ?? 3);
  if (score >= 8) {
    return "high";
  }
  if (score <= 4) {
    return "low";
  }
  return "medium";
}

function appStatusFromPlanner(status: PlannerTaskStatus): Task["status"] {
  if (status === "doing" || status === "active") {
    return "active";
  }
  if (status === "done") {
    return "done";
  }
  if (status === "skipped") {
    return "skipped";
  }
  return "pending";
}

function plannerStatusFromApp(status: Task["status"]): PlannerTaskStatus {
  if (status === "active") {
    return "active";
  }
  return status;
}

function plannerStatusFromLegacy(status: LegacyPlannerTask["status"]): PlannerTaskStatus {
  if (status === "doing") {
    return "doing";
  }

  if (status === "pending" || status === "done" || status === "blocked" || status === "skipped" || status === "not_done" || status === "rescheduled") {
    return status;
  }

  return "pending";
}

function scheduleForTask(task: PlannerTask, existing: Map<string, PlannerScheduleItem>): PlannerScheduleItem | null {
  const matched = existing.get(task.id);
  if (matched) {
    return {
      ...matched,
      task_id: task.id,
      title: task.title,
      status: task.status,
    };
  }

  return null;
}

function feedbackHistoryForTask(state: PlannerState, taskId: string): FeedbackEntry[] {
  return state.execution_feedback
    .filter((entry) => entry.task_id === taskId)
    .map((entry) => ({
      created_at: entry.created_at,
      new_status: entry.new_status as LegacyPlannerTask["status"],
      actual_minutes: entry.actual_minutes,
      energy: entry.energy,
      anxiety: entry.anxiety,
      note: entry.note,
    }));
}

export function plannerStateToAppState(state: PlannerState): AppState {
  return {
    tasks: state.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority ?? priorityFromImportance(task.importance, task.urgency),
      estimated_minutes: task.estimated_minutes,
      energy_required: toAppEnergy(task.energy_required),
      anxiety_level: task.anxiety_level ?? "medium",
      status: appStatusFromPlanner(task.status),
      due: task.due,
    })),
    schedule: state.schedule.map((item) => ({
      id: item.id,
      title: item.title,
      start: item.start_at,
      end: item.end_at,
      flexible: true,
      earliest_start: item.earliest_start_at,
      latest_end: item.latest_end_at,
      lock_level: item.lock_level,
      type: item.type,
      status: appStatusFromPlanner(item.status),
      source_task_id: item.task_id,
    })),
    conversation: [...state.conversational_intake_snapshot.messages],
    user_state: {
      date: state.date,
      timezone: state.planner_metadata.timezone,
      energy: state.planner_metadata.energy,
      last_updated: state.planner_metadata.last_updated,
    },
  };
}

export function appStateToPlannerState(appState: AppState, existingState?: PlannerState): PlannerState {
  const base = existingState ?? createEmptyPlannerState(new Date(appState.user_state.last_updated));

  const taskIds = new Set(appState.tasks.map((task) => task.id));
  const existingScheduleByTaskId = new Map(
    base.schedule.filter((item) => item.task_id).map((item) => [item.task_id as string, item]),
  );

  const tasks: PlannerTask[] = appState.tasks.map((task) => ({
    id: task.id,
    title: task.title,
    description: task.description,
    category: task.category,
    priority: task.priority,
    estimated_minutes: task.estimated_minutes,
    energy_required: toPlannerEnergy(task.energy_required),
    anxiety_level: task.anxiety_level,
    status: plannerStatusFromApp(task.status),
    due: task.due,
    source_order: existingState?.tasks.find((candidate) => candidate.id === task.id)?.source_order ?? null,
    importance: existingState?.tasks.find((candidate) => candidate.id === task.id)?.importance ?? null,
    urgency: existingState?.tasks.find((candidate) => candidate.id === task.id)?.urgency ?? null,
    type: existingState?.tasks.find((candidate) => candidate.id === task.id)?.type ?? null,
    tags: existingState?.tasks.find((candidate) => candidate.id === task.id)?.tags ?? [],
    actual_minutes: existingState?.tasks.find((candidate) => candidate.id === task.id)?.actual_minutes ?? null,
    ai_reason_hidden: existingState?.tasks.find((candidate) => candidate.id === task.id)?.ai_reason_hidden ?? null,
  }));

  const schedule: PlannerScheduleItem[] = appState.schedule
    .filter((item) => item.source_task_id === null || taskIds.has(item.source_task_id))
    .map((item) => ({
      id: item.id,
      task_id: item.source_task_id,
      title: item.title,
      start_at: item.start,
      end_at: item.end,
      earliest_start_at: item.earliest_start,
      latest_end_at: item.latest_end,
      lock_level: item.lock_level,
      type: item.type,
      status:
        item.source_task_id && taskIds.has(item.source_task_id)
          ? tasks.find((task) => task.id === item.source_task_id)?.status ?? plannerStatusFromApp(item.status)
          : plannerStatusFromApp(item.status),
      flexible: true,
    }));

  const unscheduledTaskEntries = tasks
    .filter((task) => !schedule.some((item) => item.task_id === task.id))
    .map((task) => scheduleForTask(task, existingScheduleByTaskId))
    .filter((item): item is PlannerScheduleItem => item !== null);

  const latestRestSuggestion =
    base.conversational_intake_snapshot.latest_rest_suggestion ?? defaultRestSuggestion();

  return {
    version: PLANNER_STATE_VERSION,
    date: appState.user_state.date,
    tasks,
    schedule: [...schedule, ...unscheduledTaskEntries]
      .filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index)
      .sort((left, right) => left.start_at.localeCompare(right.start_at) || left.id.localeCompare(right.id)),
    conversational_intake_snapshot: {
      ...base.conversational_intake_snapshot,
      messages: [...appState.conversation],
      latest_rest_suggestion: latestRestSuggestion,
    },
    execution_feedback: base.execution_feedback.filter((entry) => taskIds.has(entry.task_id)),
    planner_metadata: {
      ...base.planner_metadata,
      timezone: appState.user_state.timezone,
      energy: appState.user_state.energy,
      last_updated: appState.user_state.last_updated,
      updated_at: appState.user_state.last_updated,
    },
    frontend_integration_v1: base.frontend_integration_v1 ?? createEmptyPlannerFrontendIntegrationState(),
  };
}

export function plannerStateToDayState(state: PlannerState): DayState {
  const baseDay = createBaseDay(new Date(`${state.date}T09:00:00`));
  const scheduleByTaskId = new Map(
    state.schedule.filter((item) => item.task_id).map((item) => [item.task_id as string, item]),
  );

  return {
    ...baseDay,
    date: state.date,
    day_status: state.planner_metadata.status,
    current_user_state: {
      energy:
        state.planner_metadata.energy === "high"
          ? 5
          : state.planner_metadata.energy === "low"
            ? 2
            : 3,
      anxiety: state.planner_metadata.anxiety ?? 2,
      last_updated: state.planner_metadata.last_updated,
    },
    tasks: state.tasks.map((task) => {
      const scheduled = scheduleByTaskId.get(task.id);
      return {
        id: task.id,
        title: task.title,
        description: task.description,
        type: task.type ?? "general",
        tags: task.tags,
        importance: task.importance ?? (task.priority === "high" ? 5 : task.priority === "low" ? 1 : 3),
        urgency: task.urgency ?? (task.priority === "high" ? 5 : task.priority === "low" ? 1 : 3),
        estimated_minutes: task.estimated_minutes,
        energy_required: toLegacyEnergy(task.energy_required),
        status: task.status === "active" ? "doing" : (task.status as LegacyPlannerTask["status"]),
        planned_start: scheduled?.start_at ?? null,
        planned_end: scheduled?.end_at ?? null,
        actual_minutes: task.actual_minutes,
        feedback_history: feedbackHistoryForTask(state, task.id),
        ai_reason_hidden: task.ai_reason_hidden ?? "",
      };
    }),
    current_task_id: scheduleByTaskId.keys().next().value ?? null,
    events: [],
  };
}

export function dayStateToPlannerState(dayState: DayState, existingState?: PlannerState): PlannerState {
  const base = existingState ?? createEmptyPlannerState(new Date(dayState.current_user_state.last_updated));
  const tasks: PlannerTask[] = dayState.tasks.map((task, index) => ({
    id: task.id,
    title: task.title,
    description: task.description,
    category: "other",
    priority: priorityFromImportance(task.importance, task.urgency),
    estimated_minutes: task.estimated_minutes,
    energy_required: toPlannerEnergy(task.energy_required),
    anxiety_level: "medium",
    status: plannerStatusFromLegacy(task.status),
    due: null,
    source_order: index,
    importance: task.importance,
    urgency: task.urgency,
    type: task.type,
    tags: task.tags,
    actual_minutes: task.actual_minutes,
    ai_reason_hidden: task.ai_reason_hidden,
  }));

  const schedule: PlannerScheduleItem[] = dayState.tasks
    .filter((task) => task.planned_start && task.planned_end)
    .map((task) => ({
      id: `slot-${task.id}`,
      task_id: task.id,
      title: task.title,
      start_at: task.planned_start as string,
      end_at: task.planned_end as string,
      earliest_start_at: task.planned_start as string,
      latest_end_at: task.planned_end as string,
      lock_level: "soft",
      type: "flexible",
      status: plannerStatusFromLegacy(task.status),
      flexible: true,
    }));

  const executionFeedback: ExecutionFeedbackEntry[] = dayState.tasks.flatMap((task) =>
    task.feedback_history.map((entry, index) => ({
      id: `${task.id}-feedback-${index + 1}`,
      task_id: task.id,
      created_at: entry.created_at,
      new_status: plannerStatusFromLegacy(entry.new_status),
      actual_minutes: entry.actual_minutes,
      energy: entry.energy,
      anxiety: entry.anxiety,
      note: entry.note,
    })),
  );

  return {
    version: PLANNER_STATE_VERSION,
    date: dayState.date,
    tasks,
    schedule,
    conversational_intake_snapshot: base.conversational_intake_snapshot,
    execution_feedback: executionFeedback,
    planner_metadata: {
      ...base.planner_metadata,
      status: dayState.day_status,
      anxiety: dayState.current_user_state.anxiety,
      energy:
        dayState.current_user_state.energy >= 4 ? "high" : dayState.current_user_state.energy <= 2 ? "low" : "medium",
      last_updated: dayState.current_user_state.last_updated,
      updated_at: dayState.current_user_state.last_updated,
      last_runtime: "legacy",
    },
    frontend_integration_v1: base.frontend_integration_v1 ?? createEmptyPlannerFrontendIntegrationState(),
  };
}

export function mergeConversationState(
  state: PlannerState,
  input: {
    message?: string;
    questions?: string[];
    rawTaskInput?: string;
    restSuggestion?: RestSuggestion | null;
  },
): PlannerState {
  return {
    ...state,
    conversational_intake_snapshot: {
      ...state.conversational_intake_snapshot,
      raw_task_input: input.rawTaskInput ?? state.conversational_intake_snapshot.raw_task_input,
      latest_questions: input.questions ?? state.conversational_intake_snapshot.latest_questions,
      latest_rest_suggestion:
        input.restSuggestion === undefined
          ? state.conversational_intake_snapshot.latest_rest_suggestion
          : input.restSuggestion,
      messages:
        input.message === undefined
          ? state.conversational_intake_snapshot.messages
          : [
              ...state.conversational_intake_snapshot.messages,
              {
                id: buildId("msg"),
                role: "assistant",
                content: input.message,
                created_at: formatLocalIso(),
              },
            ],
    },
  };
}
