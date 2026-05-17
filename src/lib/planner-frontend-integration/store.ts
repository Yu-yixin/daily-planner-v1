import { readPlannerState, resolvePlannerStatePaths, writePlannerState, type PlannerStatePaths } from "@/lib/planner-state/store";
import { type PlannerState } from "@/lib/planner-state/schema";

import {
  createEmptyPlannerFrontendIntegrationState,
  plannerFrontendIntegrationStateSchema,
  type PlannerFrontendIntegrationState,
} from "@/lib/planner-frontend-integration/schema";

export type PlannerFrontendPaths = PlannerStatePaths;

export function resolvePlannerFrontendPaths(baseDir = process.cwd()): PlannerFrontendPaths {
  return resolvePlannerStatePaths(baseDir);
}

export function resolvePlannerFrontendSlice(state: PlannerState): PlannerFrontendIntegrationState {
  return plannerFrontendIntegrationStateSchema.parse(
    state.frontend_integration_v1 ?? createEmptyPlannerFrontendIntegrationState(),
  );
}

export async function readPlannerFrontendState(
  paths = resolvePlannerFrontendPaths(),
  now = new Date(),
): Promise<PlannerFrontendIntegrationState> {
  const state = await readPlannerState(paths, now);
  return resolvePlannerFrontendSlice(state);
}

export async function writePlannerFrontendState(
  next: PlannerFrontendIntegrationState,
  paths = resolvePlannerFrontendPaths(),
  now = new Date(),
): Promise<void> {
  const base = await readPlannerState(paths, now);
  await writePlannerState({
    ...base,
    frontend_integration_v1: plannerFrontendIntegrationStateSchema.parse(next),
  }, paths);
}
