import type {
  DeepSeekResponse,
  DeepSeekScheduleUpdate,
  DeepSeekTaskUpdate,
  ScheduleItem,
  Task,
} from "@/lib/state/schema";
import {
  type SchedulerValidationFailure,
  type SchedulerValidationResult,
  type ValidationIssue,
  validateScheduleState,
} from "@/lib/scheduler/validate";

function buildIssue(
  code: ValidationIssue["code"],
  path: string,
  message: string,
): ValidationIssue {
  return { code, path, message };
}

function applyTaskUpdates(tasks: readonly Task[], updates: readonly DeepSeekTaskUpdate[]): Task[] | SchedulerValidationFailure {
  const nextTasks = tasks.map((task) => ({ ...task }));
  const issues: ValidationIssue[] = [];

  updates.forEach((update, index) => {
    const targetIndex = nextTasks.findIndex((task) => task.id === update.task.id);

    if (update.operation === "create") {
      if (targetIndex !== -1) {
        issues.push(buildIssue("duplicate_id", `task_updates[${index}].task.id`, `Duplicate task id "${update.task.id}".`));
        return;
      }
      nextTasks.push({ ...update.task });
      return;
    }

    if (targetIndex === -1) {
      issues.push(buildIssue("missing_target", `task_updates[${index}].task.id`, `Missing task "${update.task.id}".`));
      return;
    }

    if (update.operation === "delete") {
      nextTasks.splice(targetIndex, 1);
      return;
    }

    nextTasks[targetIndex] = { ...update.task };
  });

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return nextTasks;
}

function applyScheduleUpdates(
  schedule: readonly ScheduleItem[],
  updates: readonly DeepSeekScheduleUpdate[],
): ScheduleItem[] | SchedulerValidationFailure {
  const nextSchedule = schedule.map((item) => ({ ...item }));
  const issues: ValidationIssue[] = [];

  updates.forEach((update, index) => {
    const targetIndex = nextSchedule.findIndex((item) => item.id === update.item.id);

    if (update.operation === "create") {
      if (targetIndex !== -1) {
        issues.push(
          buildIssue("duplicate_id", `schedule_updates[${index}].item.id`, `Duplicate schedule id "${update.item.id}".`),
        );
        return;
      }
      nextSchedule.push({ ...update.item });
      return;
    }

    if (targetIndex === -1) {
      issues.push(
        buildIssue("missing_target", `schedule_updates[${index}].item.id`, `Missing schedule item "${update.item.id}".`),
      );
      return;
    }

    if (update.operation === "delete") {
      nextSchedule.splice(targetIndex, 1);
      return;
    }

    nextSchedule[targetIndex] = { ...update.item };
  });

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return nextSchedule;
}

export function applyDeepSeekUpdates(input: {
  tasks: readonly Task[];
  schedule: readonly ScheduleItem[];
  response: DeepSeekResponse;
}): SchedulerValidationResult {
  const nextTasks = applyTaskUpdates(input.tasks, input.response.task_updates);
  if (!Array.isArray(nextTasks)) {
    return nextTasks;
  }

  const nextSchedule = applyScheduleUpdates(input.schedule, input.response.schedule_updates);
  if (!Array.isArray(nextSchedule)) {
    return nextSchedule;
  }

  return validateScheduleState({
    tasks: nextTasks,
    schedule: nextSchedule,
  });
}

export function applyDraggedScheduleItem(input: {
  tasks: readonly Task[];
  schedule: readonly ScheduleItem[];
  itemId: string;
  start: string;
  end: string;
}): SchedulerValidationResult {
  const targetIndex = input.schedule.findIndex((item) => item.id === input.itemId);
  if (targetIndex === -1) {
    return {
      ok: false,
      issues: [buildIssue("missing_target", "item_id", `Missing schedule item "${input.itemId}".`)],
    };
  }

  const nextSchedule = input.schedule.map((item, index) =>
    index === targetIndex
      ? {
          ...item,
          start: input.start,
          end: input.end,
          earliest_start: input.start,
          latest_end: input.end,
          lock_level: "hard" as const,
        }
      : { ...item },
  );

  return validateScheduleState({
    tasks: input.tasks.map((task) => ({ ...task })),
    schedule: nextSchedule,
  });
}
