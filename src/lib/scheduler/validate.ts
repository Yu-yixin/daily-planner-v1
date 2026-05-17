import { timeToMinutes } from "@/lib/utils";
import type { ScheduleItem, Task } from "@/lib/state/schema";

export type ValidationIssueCode =
  | "duplicate_id"
  | "invalid_time"
  | "invalid_time_range"
  | "missing_target"
  | "overlapping_hard_block"
  | "unknown_source_task";

export type ValidationIssue = {
  code: ValidationIssueCode;
  message: string;
  path: string;
};

export type SchedulerValidationSuccess = {
  ok: true;
  tasks: Task[];
  schedule: ScheduleItem[];
};

export type SchedulerValidationFailure = {
  ok: false;
  issues: ValidationIssue[];
};

export type SchedulerValidationResult = SchedulerValidationSuccess | SchedulerValidationFailure;

const HH_MM_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function buildIssue(code: ValidationIssueCode, path: string, message: string): ValidationIssue {
  return { code, path, message };
}

function isValidTime(value: string): boolean {
  return HH_MM_PATTERN.test(value);
}

function overlaps(left: { start: number; end: number }, right: { start: number; end: number }): boolean {
  return left.start < right.end && right.start < left.end;
}

export function validateScheduleState(input: {
  tasks: readonly Task[];
  schedule: readonly ScheduleItem[];
}): SchedulerValidationResult {
  const tasks = input.tasks.map((task) => ({ ...task }));
  const schedule = input.schedule.map((item) => ({ ...item }));
  const issues: ValidationIssue[] = [];

  const seenTaskIds = new Set<string>();
  tasks.forEach((task, index) => {
    if (seenTaskIds.has(task.id)) {
      issues.push(buildIssue("duplicate_id", `tasks[${index}].id`, `Duplicate task id "${task.id}".`));
    }
    seenTaskIds.add(task.id);
  });

  const taskIds = new Set(tasks.map((task) => task.id));
  const hardWindows: Array<{ id: string; index: number; start: number; end: number }> = [];

  schedule.forEach((item, index) => {
    if (schedule.findIndex((candidate) => candidate.id === item.id) !== index) {
      issues.push(buildIssue("duplicate_id", `schedule[${index}].id`, `Duplicate schedule id "${item.id}".`));
    }

    const fields: Array<keyof Pick<ScheduleItem, "start" | "end" | "earliest_start" | "latest_end">> = [
      "start",
      "end",
      "earliest_start",
      "latest_end",
    ];

    fields.forEach((field) => {
      if (!isValidTime(item[field])) {
        issues.push(
          buildIssue("invalid_time", `schedule[${index}].${field}`, `Invalid time "${item[field]}". Use HH:mm.`),
        );
      }
    });

    if (
      isValidTime(item.start) &&
      isValidTime(item.end) &&
      timeToMinutes(item.end) <= timeToMinutes(item.start)
    ) {
      issues.push(
        buildIssue("invalid_time_range", `schedule[${index}]`, "Schedule items must end after they start."),
      );
    }

    if (
      isValidTime(item.earliest_start) &&
      isValidTime(item.latest_end) &&
      timeToMinutes(item.latest_end) <= timeToMinutes(item.earliest_start)
    ) {
      issues.push(
        buildIssue(
          "invalid_time_range",
          `schedule[${index}]`,
          "Schedule windows must end after their earliest start.",
        ),
      );
    }

    if (item.source_task_id !== null && !taskIds.has(item.source_task_id)) {
      issues.push(
        buildIssue(
          "unknown_source_task",
          `schedule[${index}].source_task_id`,
          `Unknown source task "${item.source_task_id}".`,
        ),
      );
    }

    if (item.lock_level === "hard" && isValidTime(item.start) && isValidTime(item.end)) {
      hardWindows.push({
        id: item.id,
        index,
        start: timeToMinutes(item.start),
        end: timeToMinutes(item.end),
      });
    }
  });

  schedule.forEach((item, index) => {
    if (!isValidTime(item.start) || !isValidTime(item.end)) {
      return;
    }

    const itemWindow = {
      start: timeToMinutes(item.start),
      end: timeToMinutes(item.end),
    };

    for (const hardWindow of hardWindows) {
      if (hardWindow.id === item.id) {
        continue;
      }

      if (overlaps(itemWindow, hardWindow)) {
        issues.push(
          buildIssue(
            "overlapping_hard_block",
            `schedule[${index}]`,
            `Schedule item "${item.id}" overlaps hard block "${hardWindow.id}".`,
          ),
        );
        break;
      }
    }
  });

  if (issues.length > 0) {
    return {
      ok: false,
      issues: issues.sort((left, right) => left.path.localeCompare(right.path) || left.code.localeCompare(right.code)),
    };
  }

  return {
    ok: true,
    tasks,
    schedule,
  };
}
