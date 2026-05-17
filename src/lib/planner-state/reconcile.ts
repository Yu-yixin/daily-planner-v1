import type { PlannerScheduleLike, PlannerStateLike, PlannerTaskLike } from "@/lib/planner-state/derived";

export type ReconciliationIssueType =
  | "overlapping_tasks"
  | "invalid_times"
  | "duplicate_ids"
  | "orphan_schedule_references";

export type ReconciliationIssue = {
  type: ReconciliationIssueType;
  message: string;
  path: string;
};

type TimedWindow = {
  id: string;
  path: string;
  start: number;
  end: number;
};

const HH_MM_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function buildIssue(type: ReconciliationIssueType, path: string, message: string): ReconciliationIssue {
  return { type, path, message };
}

function toTimestamp(baseDate: string, value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }

  const normalized = HH_MM_PATTERN.test(value) ? `${baseDate}T${value}:00` : value;
  const parsed = new Date(normalized);
  const time = parsed.getTime();

  return Number.isNaN(time) ? null : time;
}

function normalizeBaseDate(state: PlannerStateLike): string {
  return state.date ?? "1970-01-01";
}

function taskWindow(task: PlannerTaskLike, index: number, baseDate: string): TimedWindow | null {
  const start = toTimestamp(baseDate, task.start_at ?? task.planned_start ?? null);
  const end = toTimestamp(baseDate, task.end_at ?? task.planned_end ?? null);

  if (start === null || end === null) {
    return null;
  }

  return {
    id: task.id,
    path: `tasks[${index}]`,
    start,
    end,
  };
}

function scheduleWindow(item: PlannerScheduleLike, index: number, baseDate: string): TimedWindow | null {
  const start = toTimestamp(baseDate, item.start_at ?? item.start);
  const end = toTimestamp(baseDate, item.end_at ?? item.end);

  if (start === null || end === null) {
    return null;
  }

  return {
    id: item.id,
    path: `schedule[${index}]`,
    start,
    end,
  };
}

export function detectDuplicateIds(state: PlannerStateLike): ReconciliationIssue[] {
  const issues: ReconciliationIssue[] = [];
  const seenTaskIds = new Set<string>();
  const seenScheduleIds = new Set<string>();

  state.tasks.forEach((task, index) => {
    if (seenTaskIds.has(task.id)) {
      issues.push(buildIssue("duplicate_ids", `tasks[${index}].id`, `Duplicate task id "${task.id}".`));
    }

    seenTaskIds.add(task.id);
  });

  (state.schedule ?? []).forEach((item, index) => {
    if (seenScheduleIds.has(item.id)) {
      issues.push(buildIssue("duplicate_ids", `schedule[${index}].id`, `Duplicate schedule id "${item.id}".`));
    }

    seenScheduleIds.add(item.id);
  });

  return issues;
}

export function detectInvalidTimes(state: PlannerStateLike): ReconciliationIssue[] {
  const issues: ReconciliationIssue[] = [];
  const baseDate = normalizeBaseDate(state);

  state.tasks.forEach((task, index) => {
    const startValue = task.start_at ?? task.planned_start ?? null;
    const endValue = task.end_at ?? task.planned_end ?? null;

    if (!startValue && !endValue) {
      return;
    }

    const start = toTimestamp(baseDate, startValue);
    const end = toTimestamp(baseDate, endValue);

    if (start === null || end === null || start >= end) {
      issues.push(
        buildIssue("invalid_times", `tasks[${index}]`, `Task "${task.id}" must have a valid start that is before end.`),
      );
    }
  });

  (state.schedule ?? []).forEach((item, index) => {
    const startValue = item.start_at ?? item.start;
    const endValue = item.end_at ?? item.end;
    const start = toTimestamp(baseDate, startValue);
    const end = toTimestamp(baseDate, endValue);

    if (start === null || end === null || start >= end) {
      issues.push(
        buildIssue(
          "invalid_times",
          `schedule[${index}]`,
          `Schedule item "${item.id}" must have a valid start that is before end.`,
        ),
      );
    }
  });

  return issues;
}

export function detectOverlappingTasks(state: PlannerStateLike): ReconciliationIssue[] {
  const issues: ReconciliationIssue[] = [];
  const baseDate = normalizeBaseDate(state);
  const windows = (state.schedule ?? [])
    .map((item, index) => scheduleWindow(item, index, baseDate))
    .filter((item): item is TimedWindow => item !== null)
    .sort((left, right) => left.start - right.start);

  for (let index = 1; index < windows.length; index += 1) {
    const previous = windows[index - 1];
    const current = windows[index];

    if (previous.end > current.start) {
      issues.push(
        buildIssue(
          "overlapping_tasks",
          current.path,
          `Schedule item "${current.id}" overlaps schedule item "${previous.id}".`,
        ),
      );
    }
  }

  return issues;
}

export function detectOrphanScheduleReferences(state: PlannerStateLike): ReconciliationIssue[] {
  const issues: ReconciliationIssue[] = [];
  const taskIds = new Set(state.tasks.map((task) => task.id));

  (state.schedule ?? []).forEach((item, index) => {
    const taskId = item.task_id ?? item.source_task_id ?? null;

    if (taskId && !taskIds.has(taskId)) {
      issues.push(
        buildIssue(
          "orphan_schedule_references",
          `schedule[${index}]`,
          `Schedule item "${item.id}" references missing task "${taskId}".`,
        ),
      );
    }
  });

  return issues;
}

export function reconcilePlannerState(state: PlannerStateLike): ReconciliationIssue[] {
  return [
    ...detectDuplicateIds(state),
    ...detectInvalidTimes(state),
    ...detectOverlappingTasks(state),
    ...detectOrphanScheduleReferences(state),
  ].sort((left, right) => left.path.localeCompare(right.path) || left.type.localeCompare(right.type));
}
