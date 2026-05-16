import { z } from "zod";

export const taskCategorySchema = z.enum([
  "study",
  "project",
  "life",
  "health",
  "admin",
  "relationship",
  "other",
]);

export const taskPrioritySchema = z.enum(["low", "medium", "high"]);
export const effortLevelSchema = z.enum(["low", "medium", "high"]);
export const taskStatusSchema = z.enum(["pending", "active", "done", "skipped"]);
export const lockLevelSchema = z.enum(["soft", "hard"]);
export const scheduleTypeSchema = z.enum(["deep_work", "admin", "rest", "meal", "exercise", "flexible"]);
export const conversationRoleSchema = z.enum(["user", "assistant"]);

export const timeStringSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Expected HH:mm");

export const taskSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string(),
    category: taskCategorySchema,
    priority: taskPrioritySchema,
    estimated_minutes: z.number().int().positive(),
    energy_required: effortLevelSchema,
    anxiety_level: effortLevelSchema,
    status: taskStatusSchema,
    due: z.string().nullable(),
  })
  .strict();

export const scheduleItemSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    start: timeStringSchema,
    end: timeStringSchema,
    flexible: z.literal(true),
    earliest_start: timeStringSchema,
    latest_end: timeStringSchema,
    lock_level: lockLevelSchema,
    type: scheduleTypeSchema,
    status: taskStatusSchema,
    source_task_id: z.string().nullable(),
  })
  .strict();

export const conversationEntrySchema = z
  .object({
    id: z.string().min(1),
    role: conversationRoleSchema,
    content: z.string().min(1),
    created_at: z.string().min(1),
  })
  .strict();

export const userStateSchema = z
  .object({
    date: z.string().min(1),
    timezone: z.string().min(1),
    energy: effortLevelSchema,
    last_updated: z.string().min(1),
  })
  .strict();

export const deepSeekTaskUpdateSchema = z
  .object({
    operation: z.enum(["create", "update", "delete"]),
    task: taskSchema,
  })
  .strict();

export const deepSeekScheduleUpdateSchema = z
  .object({
    operation: z.enum(["create", "update", "delete"]),
    item: scheduleItemSchema,
  })
  .strict();

export const restSuggestionSchema = z
  .object({
    should_insert: z.boolean(),
    reason: z.string(),
    suggested_minutes: z.number().int().positive().nullable(),
  })
  .strict();

export const deepSeekResponseSchema = z
  .object({
    assistant_message: z.string().min(1),
    needs_user_reply: z.boolean(),
    questions: z.array(z.string()),
    task_updates: z.array(deepSeekTaskUpdateSchema),
    schedule_updates: z.array(deepSeekScheduleUpdateSchema),
    rest_suggestion: restSuggestionSchema,
  })
  .strict();

export const appStateSchema = z
  .object({
    tasks: z.array(taskSchema),
    schedule: z.array(scheduleItemSchema),
    conversation: z.array(conversationEntrySchema),
    user_state: userStateSchema,
  })
  .strict();

export type Task = z.infer<typeof taskSchema>;
export type ScheduleItem = z.infer<typeof scheduleItemSchema>;
export type ConversationEntry = z.infer<typeof conversationEntrySchema>;
export type UserState = z.infer<typeof userStateSchema>;
export type AppState = z.infer<typeof appStateSchema>;
export type DeepSeekTaskUpdate = z.infer<typeof deepSeekTaskUpdateSchema>;
export type DeepSeekScheduleUpdate = z.infer<typeof deepSeekScheduleUpdateSchema>;
export type RestSuggestion = z.infer<typeof restSuggestionSchema>;
export type DeepSeekResponse = z.infer<typeof deepSeekResponseSchema>;
