export type PlannerTaskLike = {
  id: string;
  title?: string;
  description?: string;
  planned_start?: string | null;
  planned_end?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  estimated_minutes?: number;
  duration_min?: number;
};

export type PlannerScheduleLike = {
  id: string;
  title?: string;
  task_id?: string | null;
  source_task_id?: string | null;
  start?: string;
  end?: string;
  start_at?: string;
  end_at?: string;
};

export type PlannerStateLike = {
  date?: string;
  tasks: readonly PlannerTaskLike[];
  schedule?: readonly PlannerScheduleLike[];
};

export type DerivedTask = {
  task: PlannerTaskLike | null;
  schedule: PlannerScheduleLike | null;
  task_id: string | null;
  schedule_id: string;
  title: string;
  start_at: string;
  end_at: string;
  duration_min: number;
};

type NormalizedWindow = {
  task: PlannerTaskLike | null;
  schedule: PlannerScheduleLike | null;
  task_id: string | null;
  schedule_id: string;
  title: string;
  start_at: string;
  end_at: string;
  start_date: Date;
  end_date: Date;
  duration_min: number;
};

const HH_MM_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function dateKeyFromNow(now: Date): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toIsoLike(baseDate: string, value: string): string {
  if (HH_MM_PATTERN.test(value)) {
    return `${baseDate}T${value}:00`;
  }

  return value;
}

function toDate(baseDate: string, value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const normalized = HH_MM_PATTERN.test(value) ? `${baseDate}T${value}:00` : value;
  const parsed = new Date(normalized);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function resolveBaseDate(state: PlannerStateLike, now: Date): string {
  return state.date ?? dateKeyFromNow(now);
}

function deriveFromSchedule(state: PlannerStateLike, baseDate: string): NormalizedWindow[] {
  const tasksById = new Map(state.tasks.map((task) => [task.id, task]));

  const windows: NormalizedWindow[] = [];

  for (const item of state.schedule ?? []) {
    const taskId = item.task_id ?? item.source_task_id ?? null;
    const startValue = item.start_at ?? item.start;
    const endValue = item.end_at ?? item.end;
    const startDate = toDate(baseDate, startValue);
    const endDate = toDate(baseDate, endValue);

    if (!startValue || !endValue || !startDate || !endDate || endDate <= startDate) {
      continue;
    }

    windows.push({
      task: taskId ? tasksById.get(taskId) ?? null : null,
      schedule: item,
      task_id: taskId,
      schedule_id: item.id,
      title: item.title ?? tasksById.get(taskId ?? "")?.title ?? "",
      start_at: toIsoLike(baseDate, startValue),
      end_at: toIsoLike(baseDate, endValue),
      start_date: startDate,
      end_date: endDate,
      duration_min: Math.round((endDate.getTime() - startDate.getTime()) / 60000),
    });
  }

  return windows.sort((left, right) => left.start_date.getTime() - right.start_date.getTime());
}

function deriveFromTasks(state: PlannerStateLike, baseDate: string): NormalizedWindow[] {
  const windows: NormalizedWindow[] = [];

  for (const task of state.tasks) {
    const startValue = task.start_at ?? task.planned_start ?? null;
    const endValue = task.end_at ?? task.planned_end ?? null;
    const startDate = toDate(baseDate, startValue);
    const endDate = toDate(baseDate, endValue);

    if (!startValue || !endValue || !startDate || !endDate || endDate <= startDate) {
      continue;
    }

    windows.push({
      task,
      schedule: null,
      task_id: task.id,
      schedule_id: task.id,
      title: task.title ?? "",
      start_at: toIsoLike(baseDate, startValue),
      end_at: toIsoLike(baseDate, endValue),
      start_date: startDate,
      end_date: endDate,
      duration_min: Math.round((endDate.getTime() - startDate.getTime()) / 60000),
    });
  }

  return windows.sort((left, right) => left.start_date.getTime() - right.start_date.getTime());
}

function collectWindows(state: PlannerStateLike, now: Date): NormalizedWindow[] {
  const baseDate = resolveBaseDate(state, now);
  const scheduled = deriveFromSchedule(state, baseDate);

  if (scheduled.length > 0) {
    return scheduled;
  }

  return deriveFromTasks(state, baseDate);
}

function toDerivedTask(window: NormalizedWindow): DerivedTask {
  return {
    task: window.task,
    schedule: window.schedule,
    task_id: window.task_id,
    schedule_id: window.schedule_id,
    title: window.title,
    start_at: window.start_at,
    end_at: window.end_at,
    duration_min: window.duration_min,
  };
}

export function getCurrentTask(state: PlannerStateLike, now: Date): DerivedTask | null {
  const active = collectWindows(state, now).find(
    (window) => now.getTime() >= window.start_date.getTime() && now.getTime() < window.end_date.getTime(),
  );

  return active ? toDerivedTask(active) : null;
}

export function getNextTask(state: PlannerStateLike, now: Date): DerivedTask | null {
  const next = collectWindows(state, now).find((window) => window.start_date.getTime() > now.getTime());

  return next ? toDerivedTask(next) : null;
}

export function getRemainingDuration(state: PlannerStateLike, now: Date): number {
  const currentTask = collectWindows(state, now).find(
    (window) => now.getTime() >= window.start_date.getTime() && now.getTime() < window.end_date.getTime(),
  );

  if (!currentTask) {
    return 0;
  }

  return Math.max(0, Math.ceil((currentTask.end_date.getTime() - now.getTime()) / 60000));
}
