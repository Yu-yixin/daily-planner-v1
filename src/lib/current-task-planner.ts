import { createBaseDay } from "@/lib/default-day";
import type {
  PlanCurrentTaskResponse,
  ScheduledStructuredTask,
  StructuredTask,
} from "@/lib/conversational/schema";
import type { DayState, PlannerTask } from "@/lib/schema";
import { formatLocalIso, minutesToTime } from "@/lib/utils";

const priorityWeight: Record<StructuredTask["priority"], number> = {
  high: 0,
  medium: 1,
  low: 2,
};

function resolveSchedulingStartMinutes(now: Date, tasks: StructuredTask[]): number {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const totalMinutes = tasks.reduce((sum, task) => sum + task.duration_min, 0);
  const latestSameDayStart = Math.max(0, 23 * 60 + 59 - totalMinutes);

  // Keep the exact current time when the queue fits today. Otherwise pull the
  // queue earlier so the legacy conversational planner still stays single-day.
  return Math.min(nowMinutes, latestSameDayStart);
}

function toIsoAtMinute(base: Date, totalMinutes: number): string {
  const next = new Date(base);
  next.setHours(0, totalMinutes, 0, 0);
  return formatLocalIso(next);
}

function isoToClockTime(value: string): string {
  const parsed = new Date(value);
  return minutesToTime(parsed.getHours() * 60 + parsed.getMinutes());
}

function plannerTaskPriority(priority: StructuredTask["priority"]): Pick<PlannerTask, "importance" | "urgency"> {
  switch (priority) {
    case "high":
      return { importance: 5, urgency: 5 };
    case "medium":
      return { importance: 3, urgency: 3 };
    case "low":
      return { importance: 1, urgency: 1 };
    default:
      return { importance: 3, urgency: 3 };
  }
}

export function scheduleStructuredTasks(tasks: StructuredTask[], now: Date): ScheduledStructuredTask[] {
  const ordered = tasks
    .map((task, index) => ({ task, index }))
    .sort((left, right) => {
      const priorityDelta = priorityWeight[left.task.priority] - priorityWeight[right.task.priority];
      if (priorityDelta !== 0) {
        return priorityDelta;
      }

      const sourceDelta = left.task.source_order - right.task.source_order;
      if (sourceDelta !== 0) {
        return sourceDelta;
      }

      return left.index - right.index;
    })
    .map(({ task }) => task);

  let cursor = resolveSchedulingStartMinutes(now, ordered);

  return ordered.map((task) => {
    const start = cursor;
    const end = start + task.duration_min;
    cursor = end;

    return {
      ...task,
      start_at: toIsoAtMinute(now, start),
      end_at: toIsoAtMinute(now, end),
    };
  });
}

export function buildDayStateFromStructuredTasks(tasks: StructuredTask[], now: Date): DayState {
  const scheduled = scheduleStructuredTasks(tasks, now);
  const baseDay = createBaseDay(now);

  const plannerTasks: PlannerTask[] = scheduled.map((task) => {
    const priority = plannerTaskPriority(task.priority);
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      type: "general",
      tags: [task.priority, "conversational_v2"],
      importance: priority.importance,
      urgency: priority.urgency,
      estimated_minutes: task.duration_min,
      energy_required: "normal",
      status: "pending",
      planned_start: isoToClockTime(task.start_at),
      planned_end: isoToClockTime(task.end_at),
      actual_minutes: null,
      feedback_history: [],
      ai_reason_hidden:
        "Scheduled from conversational planning V2 using current server time, priority ordering, and source order.",
    };
  });

  return {
    ...baseDay,
    tasks: plannerTasks,
    current_task_id: plannerTasks[0]?.id ?? null,
  };
}

export function planCurrentTask(tasks: StructuredTask[], now: Date): PlanCurrentTaskResponse {
  const scheduled = scheduleStructuredTasks(tasks, now);
  const currentTask = scheduled[0];

  if (!currentTask) {
    throw new Error("At least one structured task is required.");
  }

  return {
    generated_at: formatLocalIso(now),
    current_task: {
      id: currentTask.id,
      title: currentTask.title,
      priority: currentTask.priority,
      duration_min: currentTask.duration_min,
      description: currentTask.description,
      start_at: currentTask.start_at,
      end_at: currentTask.end_at,
    },
  };
}
