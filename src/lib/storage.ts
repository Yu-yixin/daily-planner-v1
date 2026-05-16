import { existsSync } from "node:fs";

import type { DayState } from "@/lib/schema";

import { createEmptyPlannerState, dayStateToPlannerState, plannerStateToDayState } from "@/lib/planner-state/adapters";
import {
  ensurePlannerState,
  readPlannerState,
  resolvePlannerStatePaths,
  type PlannerStatePaths as StoragePaths,
  writePlannerState,
} from "@/lib/planner-state/store";

export type { StoragePaths };

export function resolveStoragePaths(baseDir = process.cwd()): StoragePaths {
  return resolvePlannerStatePaths(baseDir);
}

export async function ensureCurrentDay(paths = resolveStoragePaths()): Promise<DayState> {
  const state = await ensurePlannerState(paths);
  return plannerStateToDayState(state);
}

export async function readCurrentDay(paths = resolveStoragePaths()): Promise<DayState> {
  const state = await readPlannerState(paths);
  return plannerStateToDayState(state);
}

export async function writeCurrentDay(state: DayState, paths = resolveStoragePaths()): Promise<void> {
  const existing = existsSync(paths.currentDayPath)
    ? await readPlannerState(paths, new Date(state.current_user_state.last_updated))
    : createEmptyPlannerState(new Date(state.current_user_state.last_updated));
  await writePlannerState(dayStateToPlannerState(state, existing), paths);
}
