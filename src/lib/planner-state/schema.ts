import { z } from "zod";

import {
  conversationRoleSchema,
  lockLevelSchema,
  restSuggestionSchema,
  scheduleTypeSchema,
  taskCategorySchema,
} from "@/lib/state/schema";
import { plannerFrontendIntegrationStateSchema } from "@/lib/planner-frontend-integration/schema";

export const PLANNER_STATE_VERSION = "1.0";

export const plannerTimeSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Expected HH:mm");
export const plannerPrioritySchema = z.enum(["low", "medium", "high"]);
export const plannerEnergySchema = z.enum(["low", "medium", "normal", "high"]);
export const plannerTaskStatusSchema = z.enum([
  "pending",
  "active",
  "doing",
  "done",
  "blocked",
  "skipped",
  "not_done",
  "rescheduled",
]);

export const plannerTaskSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    description: z.string(),
    category: taskCategorySchema.catch("other"),
    priority: plannerPrioritySchema,
    estimated_minutes: z.number().int().positive(),
    energy_required: plannerEnergySchema,
    anxiety_level: plannerPrioritySchema.nullable(),
    status: plannerTaskStatusSchema,
    due: z.string().nullable(),
    source_order: z.number().int().min(0).nullable(),
    importance: z.number().int().min(1).max(5).nullable(),
    urgency: z.number().int().min(1).max(5).nullable(),
    type: z.string().nullable(),
    tags: z.array(z.string()),
    actual_minutes: z.number().int().nonnegative().nullable(),
    ai_reason_hidden: z.string().nullable(),
  })
  .strict();

export const plannerScheduleItemSchema = z
  .object({
    id: z.string().min(1),
    task_id: z.string().min(1).nullable(),
    title: z.string().min(1),
    start_at: plannerTimeSchema,
    end_at: plannerTimeSchema,
    earliest_start_at: plannerTimeSchema,
    latest_end_at: plannerTimeSchema,
    lock_level: lockLevelSchema,
    type: scheduleTypeSchema,
    status: plannerTaskStatusSchema,
    flexible: z.literal(true),
  })
  .strict();

export const plannerConversationMessageSchema = z
  .object({
    id: z.string().min(1),
    role: conversationRoleSchema,
    content: z.string().min(1),
    created_at: z.string().min(1),
  })
  .strict();

export const executionFeedbackEntrySchema = z
  .object({
    id: z.string().min(1),
    task_id: z.string().min(1),
    created_at: z.string().min(1),
    new_status: plannerTaskStatusSchema,
    actual_minutes: z.number().int().nonnegative().nullable(),
    energy: z.number().int().min(1).max(5).nullable(),
    anxiety: z.number().int().min(1).max(5).nullable(),
    note: z.string(),
  })
  .strict();

export const conversationalIntakeSnapshotSchema = z
  .object({
    messages: z.array(plannerConversationMessageSchema),
    raw_task_input: z.string(),
    latest_questions: z.array(z.string()),
    latest_rest_suggestion: restSuggestionSchema.nullable(),
  })
  .strict();

export const plannerMetadataSchema = z
  .object({
    status: z.enum(["draft", "active", "completed"]),
    timezone: z.string().min(1),
    energy: plannerPrioritySchema,
    anxiety: z.number().int().min(1).max(5).nullable(),
    last_updated: z.string().min(1),
    created_at: z.string().min(1),
    updated_at: z.string().min(1),
    last_runtime: z.enum(["mock", "deepseek", "legacy"]).nullable(),
  })
  .strict();

export const plannerStateSchema = z
  .object({
    version: z.literal(PLANNER_STATE_VERSION),
    date: z.string().min(1),
    tasks: z.array(plannerTaskSchema),
    schedule: z.array(plannerScheduleItemSchema),
    conversational_intake_snapshot: conversationalIntakeSnapshotSchema,
    execution_feedback: z.array(executionFeedbackEntrySchema),
    planner_metadata: plannerMetadataSchema,
    frontend_integration_v1: plannerFrontendIntegrationStateSchema.optional().default({
      tasks: [],
      daily_state: null,
      completed_task_ids: [],
      planning_context: null,
      latest_schedule_preview: null,
      conflict_state: {
        pending_conflict: null,
        last_submitted_choice: null,
        requires_state_update: false,
        requires_manual_split: false,
      },
    }),
  })
  .strict();

export type PlannerPriority = z.infer<typeof plannerPrioritySchema>;
export type PlannerEnergy = z.infer<typeof plannerEnergySchema>;
export type PlannerTaskStatus = z.infer<typeof plannerTaskStatusSchema>;
export type PlannerTask = z.infer<typeof plannerTaskSchema>;
export type PlannerScheduleItem = z.infer<typeof plannerScheduleItemSchema>;
export type PlannerConversationMessage = z.infer<typeof plannerConversationMessageSchema>;
export type ExecutionFeedbackEntry = z.infer<typeof executionFeedbackEntrySchema>;
export type ConversationalIntakeSnapshot = z.infer<typeof conversationalIntakeSnapshotSchema>;
export type PlannerMetadata = z.infer<typeof plannerMetadataSchema>;
export type PlannerState = z.infer<typeof plannerStateSchema>;
