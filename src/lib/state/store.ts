import { existsSync, promises as fs } from "node:fs";
import path from "node:path";

import {
  appStateSchema,
  conversationEntrySchema,
  scheduleItemSchema,
  taskSchema,
  userStateSchema,
  type AppState,
  type ConversationEntry,
  type ScheduleItem,
  type Task,
  type UserState,
} from "@/lib/state/schema";

type StatePaths = {
  dataDir: string;
  tasksPath: string;
  schedulePath: string;
  conversationPath: string;
  userStatePath: string;
};

function todayString(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function defaultUserState(now = new Date()): UserState {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return {
    date: todayString(now),
    timezone,
    energy: "medium",
    last_updated: now.toISOString(),
  };
}

function defaultTasks(): Task[] {
  return [];
}

function defaultSchedule(): ScheduleItem[] {
  return [];
}

function defaultConversation(): ConversationEntry[] {
  return [];
}

export function resolveStatePaths(baseDir = process.cwd()): StatePaths {
  const dataDir = process.env.PLANNER_DATA_DIR ?? path.join(baseDir, "data");
  return {
    dataDir,
    tasksPath: path.join(dataDir, "tasks.json"),
    schedulePath: path.join(dataDir, "schedule.json"),
    conversationPath: path.join(dataDir, "conversation.json"),
    userStatePath: path.join(dataDir, "user_state.json"),
  };
}

async function ensureDir(paths: StatePaths): Promise<void> {
  await fs.mkdir(paths.dataDir, { recursive: true });
}

async function writeAtomic(filePath: string, value: unknown): Promise<void> {
  const serialized = JSON.stringify(value, null, 2);
  const tempPath = `${filePath}.tmp`;

  await fs.writeFile(tempPath, serialized, "utf8");
  await fs.rename(tempPath, filePath);
}

async function ensureFile<T>(filePath: string, fallback: T): Promise<void> {
  if (!existsSync(filePath)) {
    await writeAtomic(filePath, fallback);
  }
}

async function readJsonFile<T>(filePath: string, schema: { parse: (value: unknown) => T }): Promise<T> {
  const raw = await fs.readFile(filePath, "utf8");
  return schema.parse(JSON.parse(raw));
}

export async function ensureStateFiles(paths = resolveStatePaths(), now = new Date()): Promise<void> {
  await ensureDir(paths);
  await Promise.all([
    ensureFile(paths.tasksPath, defaultTasks()),
    ensureFile(paths.schedulePath, defaultSchedule()),
    ensureFile(paths.conversationPath, defaultConversation()),
    ensureFile(paths.userStatePath, defaultUserState(now)),
  ]);
}

export async function readAppState(paths = resolveStatePaths(), now = new Date()): Promise<AppState> {
  await ensureStateFiles(paths, now);

  const [tasks, schedule, conversation, user_state] = await Promise.all([
    readJsonFile(paths.tasksPath, taskSchema.array()),
    readJsonFile(paths.schedulePath, scheduleItemSchema.array()),
    readJsonFile(paths.conversationPath, conversationEntrySchema.array()),
    readJsonFile(paths.userStatePath, userStateSchema),
  ]);

  return appStateSchema.parse({
    tasks,
    schedule,
    conversation,
    user_state,
  });
}

export async function writeAppState(state: AppState, paths = resolveStatePaths()): Promise<void> {
  const parsed = appStateSchema.parse(state);
  await ensureDir(paths);

  await Promise.all([
    writeAtomic(paths.tasksPath, parsed.tasks),
    writeAtomic(paths.schedulePath, parsed.schedule),
    writeAtomic(paths.conversationPath, parsed.conversation),
    writeAtomic(paths.userStatePath, parsed.user_state),
  ]);
}

export async function writeTaskState(tasks: Task[], paths = resolveStatePaths()): Promise<void> {
  await ensureDir(paths);
  await writeAtomic(paths.tasksPath, taskSchema.array().parse(tasks));
}

export async function writeScheduleState(schedule: ScheduleItem[], paths = resolveStatePaths()): Promise<void> {
  await ensureDir(paths);
  await writeAtomic(paths.schedulePath, scheduleItemSchema.array().parse(schedule));
}

export async function writeConversationState(
  conversation: ConversationEntry[],
  paths = resolveStatePaths(),
): Promise<void> {
  await ensureDir(paths);
  await writeAtomic(paths.conversationPath, conversationEntrySchema.array().parse(conversation));
}

export async function writeUserState(userState: UserState, paths = resolveStatePaths()): Promise<void> {
  await ensureDir(paths);
  await writeAtomic(paths.userStatePath, userStateSchema.parse(userState));
}
