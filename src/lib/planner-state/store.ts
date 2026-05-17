import { existsSync, promises as fs } from "node:fs";
import path from "node:path";

import { dayStateSchema } from "@/lib/schema";
import { appStateSchema, conversationEntrySchema, scheduleItemSchema, taskSchema, userStateSchema } from "@/lib/state/schema";

import {
  appStateToPlannerState,
  createEmptyPlannerState,
  dayStateToPlannerState,
  plannerStateToAppState,
} from "@/lib/planner-state/adapters";
import { plannerStateSchema, type PlannerState } from "@/lib/planner-state/schema";
import { reconcilePlannerState } from "@/lib/planner-state/reconcile";
import { validatePlannerState } from "@/lib/planner-state/validate";

export type PlannerStatePaths = {
  dataDir: string;
  backupsDir: string;
  currentDayPath: string;
  tasksPath: string;
  schedulePath: string;
  conversationPath: string;
  userStatePath: string;
};

function resolveDataDir(baseDir: string): string {
  const configured = process.env.PLANNER_DATA_DIR;
  if (configured) {
    return configured;
  }

  const directDataDir = path.join(baseDir, "data");
  const nestedDataDir = path.join(baseDir, "apps", "daily-planner-v1", "data");

  if (existsSync(path.join(directDataDir, "current_day.example.json")) || existsSync(directDataDir)) {
    return directDataDir;
  }

  if (existsSync(path.join(nestedDataDir, "current_day.example.json"))) {
    return nestedDataDir;
  }

  return directDataDir;
}

export function resolvePlannerStatePaths(baseDir = process.cwd()): PlannerStatePaths {
  const dataDir = resolveDataDir(baseDir);
  return {
    dataDir,
    backupsDir: path.join(dataDir, "backups"),
    currentDayPath: path.join(dataDir, "current_day.json"),
    tasksPath: path.join(dataDir, "tasks.json"),
    schedulePath: path.join(dataDir, "schedule.json"),
    conversationPath: path.join(dataDir, "conversation.json"),
    userStatePath: path.join(dataDir, "user_state.json"),
  };
}

async function ensureDirs(paths: PlannerStatePaths): Promise<void> {
  await fs.mkdir(paths.dataDir, { recursive: true });
  await fs.mkdir(paths.backupsDir, { recursive: true });
}

async function readJsonFile<T>(filePath: string): Promise<T> {
  return JSON.parse(await fs.readFile(filePath, "utf8")) as T;
}

async function readSplitAppState(paths: PlannerStatePaths): Promise<PlannerState | null> {
  if (![paths.tasksPath, paths.schedulePath, paths.conversationPath, paths.userStatePath].every((filePath) => existsSync(filePath))) {
    return null;
  }

  const [tasks, schedule, conversation, user_state] = await Promise.all([
    readJsonFile(paths.tasksPath),
    readJsonFile(paths.schedulePath),
    readJsonFile(paths.conversationPath),
    readJsonFile(paths.userStatePath),
  ]);

  const appState = appStateSchema.parse({
    tasks: taskSchema.array().parse(tasks),
    schedule: scheduleItemSchema.array().parse(schedule),
    conversation: conversationEntrySchema.array().parse(conversation),
    user_state: userStateSchema.parse(user_state),
  });

  return appStateToPlannerState(appState);
}

async function migrateRawState(raw: unknown): Promise<PlannerState> {
  const parsedPlanner = plannerStateSchema.safeParse(raw);
  if (parsedPlanner.success) {
    return parsedPlanner.data;
  }

  const parsedDay = dayStateSchema.safeParse(raw);
  if (parsedDay.success) {
    return dayStateToPlannerState(parsedDay.data);
  }

  throw new Error("Unable to migrate current_day.json into the planner state contract.");
}

async function seedPlannerState(paths: PlannerStatePaths, now = new Date()): Promise<PlannerState> {
  const fromSplitFiles = await readSplitAppState(paths);
  if (fromSplitFiles) {
    await writePlannerState(fromSplitFiles, paths);
    return fromSplitFiles;
  }

  const examplePath = path.join(paths.dataDir, "current_day.example.json");
  if (existsSync(examplePath)) {
    const rawExample = await readJsonFile<unknown>(examplePath);
    const migrated = await migrateRawState(rawExample);
    await writePlannerState(migrated, paths);
    return migrated;
  }

  const empty = createEmptyPlannerState(now);
  await writePlannerState(empty, paths);
  return empty;
}

export async function ensurePlannerState(paths = resolvePlannerStatePaths(), now = new Date()): Promise<PlannerState> {
  await ensureDirs(paths);

  if (!existsSync(paths.currentDayPath)) {
    return seedPlannerState(paths, now);
  }

  return readPlannerState(paths, now);
}

export async function readPlannerState(paths = resolvePlannerStatePaths(), now = new Date()): Promise<PlannerState> {
  await ensureDirs(paths);

  if (!existsSync(paths.currentDayPath)) {
    return seedPlannerState(paths, now);
  }

  const raw = await readJsonFile<unknown>(paths.currentDayPath);
  const migrated = await migrateRawState(raw);

  if (plannerStateSchema.safeParse(raw).success) {
    validatePlannerState(migrated);
    return migrated;
  }

  await writePlannerState(migrated, paths);
  return migrated;
}

export async function writePlannerState(state: PlannerState, paths = resolvePlannerStatePaths()): Promise<void> {
  const parsed = plannerStateSchema.parse(state);
  validatePlannerState(parsed);
  const reconciliationIssues = reconcilePlannerState(parsed);
  if (reconciliationIssues.length > 0) {
    throw new Error(`Planner state reconciliation failed: ${reconciliationIssues[0]?.message ?? "unknown issue"}`);
  }
  await ensureDirs(paths);

  const serialized = JSON.stringify(parsed, null, 2);
  const tempPath = `${paths.currentDayPath}.${process.pid}.${Date.now()}.tmp`;
  const backupPath = path.join(paths.backupsDir, `current_day.${Date.now()}.json`);

  if (existsSync(paths.currentDayPath)) {
    await fs.copyFile(paths.currentDayPath, backupPath);
  }

  try {
    await fs.writeFile(tempPath, serialized, "utf8");
    const roundTrip = plannerStateSchema.parse(JSON.parse(await fs.readFile(tempPath, "utf8")));
    validatePlannerState(roundTrip);
    await fs.rename(tempPath, paths.currentDayPath);
  } finally {
    await fs.rm(tempPath, { force: true });
  }
}

export async function readPlannerAppState(paths = resolvePlannerStatePaths(), now = new Date()) {
  const state = await readPlannerState(paths, now);
  return plannerStateToAppState(state);
}
