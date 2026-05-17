import { z } from "zod";

import {
  agentPlannerV1InputSchema,
  agentPlannerV1OutputSchema,
  plannerTaskInputSchema,
  plannerTimeBlockInputSchema,
  plannerUserStateInputSchema,
  tradeoffDecisionSchema,
} from "@/lib/agent-planner-v1/schema";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const isoDateTimeSchema = z.string().datetime({ offset: true });

export const plannerFrontendTriggerSchema = z.enum([
  "task_added",
  "task_removed",
  "task_updated",
  "state_updated",
  "conflict_choice_submitted",
  "manual_recompute",
]);

export const plannerConflictOptionSchema = z.object({
  type: tradeoffDecisionSchema.shape.type,
  task_id: z.string().min(1),
  competing_task_id: z.string().min(1).nullable(),
  choice: z.string().min(1),
}).strict();

export const plannerPlanningContextSchema = z.object({
  date: dateSchema,
  timezone: z.string().min(1),
  now: isoDateTimeSchema,
  time_blocks: z.array(plannerTimeBlockInputSchema).min(1),
}).strict();

export const plannerLatestPreviewSchema = z.object({
  trigger: plannerFrontendTriggerSchema,
  request: agentPlannerV1InputSchema,
  response: agentPlannerV1OutputSchema,
}).strict();

export const plannerConflictStateSchema = z.object({
  pending_conflict: tradeoffDecisionSchema.nullable(),
  last_submitted_choice: plannerConflictOptionSchema.nullable(),
  requires_state_update: z.boolean(),
  requires_manual_split: z.boolean(),
}).strict();

export const plannerFrontendIntegrationStateSchema = z.object({
  tasks: z.array(plannerTaskInputSchema),
  daily_state: plannerUserStateInputSchema.nullable(),
  completed_task_ids: z.array(z.string().min(1)),
  planning_context: plannerPlanningContextSchema.nullable(),
  latest_schedule_preview: plannerLatestPreviewSchema.nullable(),
  conflict_state: plannerConflictStateSchema,
}).strict();

export function createEmptyPlannerFrontendIntegrationState() {
  return plannerFrontendIntegrationStateSchema.parse({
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
  });
}

export const plannerFrontendSnapshotSchema = z.object({
  state: plannerFrontendIntegrationStateSchema,
  current_action: z.object({
    kind: z.enum([
      "create_task",
      "set_daily_state",
      "generate_schedule",
      "resolve_conflict",
      "update_state",
      "split_task_manually",
      "follow_schedule",
    ]),
    title: z.string().min(1),
    detail: z.string().min(1),
  }).strict(),
}).strict();

export const plannerTaskCreateRequestSchema = plannerTaskInputSchema
  .omit({ id: true })
  .extend({
    dependency: z.array(z.string().min(1)).default([]),
  })
  .strict();

export const plannerTaskUpdateRequestSchema = plannerTaskCreateRequestSchema;
export const plannerDailyStateRequestSchema = plannerUserStateInputSchema;
export const plannerGeneratePreviewRequestSchema = z.object({}).strict();
export const plannerConflictChoiceRequestSchema = plannerConflictOptionSchema;

export type PlannerFrontendTrigger = z.infer<typeof plannerFrontendTriggerSchema>;
export type PlannerConflictOption = z.infer<typeof plannerConflictOptionSchema>;
export type PlannerPlanningContext = z.infer<typeof plannerPlanningContextSchema>;
export type PlannerLatestPreview = z.infer<typeof plannerLatestPreviewSchema>;
export type PlannerConflictState = z.infer<typeof plannerConflictStateSchema>;
export type PlannerFrontendIntegrationState = z.infer<typeof plannerFrontendIntegrationStateSchema>;
export type PlannerFrontendSnapshot = z.infer<typeof plannerFrontendSnapshotSchema>;
export type PlannerTaskCreateRequest = z.infer<typeof plannerTaskCreateRequestSchema>;
export type PlannerTaskUpdateRequest = z.infer<typeof plannerTaskUpdateRequestSchema>;
