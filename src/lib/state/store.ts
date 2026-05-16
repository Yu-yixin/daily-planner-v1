import { existsSync } from "node:fs";

import type { AppState, ConversationEntry, ScheduleItem, Task, UserState } from "@/lib/state/schema";

import { appStateToPlannerState, createEmptyPlannerState, plannerStateToAppState } from "@/lib/planner-state/adapters";
import {
  ensurePlannerState,
  readPlannerState,
  resolvePlannerStatePaths,
  type PlannerStatePaths,
  writePlannerState,
} from "@/lib/planner-state/store";

export type StatePaths = PlannerStatePaths;

export function resolveStatePaths(baseDir = process.cwd()): StatePaths {
  return resolvePlannerStatePaths(baseDir);
}

export async function ensureStateFiles(paths = resolveStatePaths(), now = new Date()): Promise<void> {
  await ensurePlannerState(paths, now);
}

export async function readAppState(paths = resolveStatePaths(), now = new Date()): Promise<AppState> {
  const state = await readPlannerState(paths, now);
  return plannerStateToAppState(state);
}

export async function writeAppState(state: AppState, paths = resolveStatePaths()): Promise<void> {
  const existing = existsSync(paths.currentDayPath)
    ? await readPlannerState(paths, new Date(state.user_state.last_updated))
    : createEmptyPlannerState(new Date(state.user_state.last_updated));
  await writePlannerState(appStateToPlannerState(state, existing), paths);
}

export async function writeTaskState(tasks: Task[], paths = resolveStatePaths()): Promise<void> {
  const current = await readAppState(paths);
  await writeAppState({ ...current, tasks }, paths);
}

export async function writeScheduleState(schedule: ScheduleItem[], paths = resolveStatePaths()): Promise<void> {
  const current = await readAppState(paths);
  await writeAppState({ ...current, schedule }, paths);
}

export async function writeConversationState(
  conversation: ConversationEntry[],
  paths = resolveStatePaths(),
): Promise<void> {
  const current = await readAppState(paths);
  await writeAppState({ ...current, conversation }, paths);
}

export async function writeUserState(userState: UserState, paths = resolveStatePaths()): Promise<void> {
  const current = await readAppState(paths);
  await writeAppState({ ...current, user_state: userState }, paths);
}
