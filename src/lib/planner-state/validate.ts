import { timeToMinutes } from "@/lib/utils";

import { plannerStateSchema, PLANNER_STATE_VERSION, type PlannerState } from "@/lib/planner-state/schema";

function invariant(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

export function validatePlannerState(input: PlannerState): PlannerState {
  const state = plannerStateSchema.parse(input);

  invariant(state.version === PLANNER_STATE_VERSION, `Unsupported planner state version "${state.version}".`);

  const taskIds = new Set<string>();
  state.tasks.forEach((task) => {
    invariant(!taskIds.has(task.id), `Duplicate task id "${task.id}" detected.`);
    taskIds.add(task.id);
  });

  const scheduleIds = new Set<string>();
  const scheduledTaskIds = new Set<string>();
  let previousStart = -1;

  state.schedule.forEach((item) => {
    invariant(!scheduleIds.has(item.id), `Duplicate schedule id "${item.id}" detected.`);
    scheduleIds.add(item.id);

    const start = timeToMinutes(item.start_at);
    const end = timeToMinutes(item.end_at);
    const earliestStart = timeToMinutes(item.earliest_start_at);
    const latestEnd = timeToMinutes(item.latest_end_at);

    invariant(start < end, `Schedule item "${item.id}" must end after it starts.`);
    invariant(earliestStart < latestEnd, `Schedule window for "${item.id}" must end after it starts.`);
    invariant(previousStart <= start, `Schedule must stay sorted by time. Item "${item.id}" is out of order.`);
    previousStart = start;

    if (item.task_id !== null) {
      invariant(taskIds.has(item.task_id), `Schedule item "${item.id}" references missing task "${item.task_id}".`);
      invariant(!scheduledTaskIds.has(item.task_id), `Duplicate scheduled task id "${item.task_id}" detected.`);
      scheduledTaskIds.add(item.task_id);
    }
  });

  return state;
}
