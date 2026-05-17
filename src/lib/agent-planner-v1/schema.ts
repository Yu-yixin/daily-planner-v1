import { z } from "zod";

const isoDateTimeSchema = z.string().datetime({ offset: true });
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const scaleSchema = z.number().int().min(1).max(5);

export const plannerTaskInputSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    dependency: z.array(z.string().min(1)),
    deadline: isoDateTimeSchema,
    duration: z.number().int().positive(),
    focus_requirement: scaleSchema,
    reasoning_requirement: scaleSchema,
    neural_arousal_requirement: scaleSchema,
  })
  .strict();

export const plannerUserStateInputSchema = z
  .object({
    current_focus_capacity: scaleSchema,
    current_reasoning_capacity: scaleSchema,
    current_neural_arousal: scaleSchema,
  })
  .strict();

export const plannerTimeBlockInputSchema = z
  .object({
    id: z.string().min(1),
    start: isoDateTimeSchema,
    end: isoDateTimeSchema,
    label: z.string().min(1),
  })
  .strict();

export const agentPlannerV1InputSchema = z
  .object({
    date: dateSchema,
    timezone: z.string().min(1),
    now: isoDateTimeSchema,
    tasks: z.array(plannerTaskInputSchema).min(1),
    user_state: plannerUserStateInputSchema,
    time_blocks: z.array(plannerTimeBlockInputSchema).min(1),
    completed_task_ids: z.array(z.string().min(1)),
  })
  .strict();

export const hardConstraintResultsSchema = z
  .object({
    dependencies_completed: z.boolean(),
    duration_fits_available_time_block: z.boolean(),
    focus_rule_passed: z.boolean(),
    reasoning_rule_passed: z.boolean(),
    neural_arousal_rule_passed: z.boolean(),
  })
  .strict();

export const rankingVectorSchema = z
  .object({
    deadline_pressure: z.number().int().nonnegative(),
    dependency_unlocking_priority: z.number().int().nonnegative(),
    state_match_quality: z.number().int().nonnegative(),
    duration_fit: z.number().int().nonnegative(),
    stable_tiebreaker: z.string().min(1),
  })
  .strict();

export const taskTraceSchema = z
  .object({
    task_id: z.string().min(1),
    outcome: z.enum(["scheduled", "unschedulable", "conflict", "deferred"]),
    hard_constraint_results: hardConstraintResultsSchema,
    failure_reasons: z.array(z.string()),
    ranking_vector: rankingVectorSchema.nullable(),
    explanation: z.string().min(1),
  })
  .strict();

export const scheduledEntrySchema = z
  .object({
    task_id: z.string().min(1),
    title: z.string().min(1),
    block_id: z.string().min(1),
    start: isoDateTimeSchema,
    end: isoDateTimeSchema,
    queue_position: z.number().int().positive(),
    explanation: z.string().min(1),
  })
  .strict();

export const tradeoffDecisionSchema = z
  .object({
    type: z.enum(["deadline_vs_state_match", "dependency_vs_state_match", "duration_vs_deadline"]),
    task_id: z.string().min(1),
    competing_task_id: z.string().min(1).nullable(),
    options: z.array(z.string().min(1)).min(1),
    explanation: z.string().min(1),
  })
  .strict();

export const recomputeTriggerSchema = z.enum([
  "new_task_added",
  "task_completed",
  "task_skipped",
  "task_failed",
  "deadline_changed",
  "manual_recompute",
  "user_state_updated",
]);

export const agentPlannerV1OutputSchema = z
  .object({
    schedule_format: z.literal("hybrid_timeblock_queue"),
    generated_at: isoDateTimeSchema,
    date: dateSchema,
    timezone: z.string().min(1),
    recompute_triggers: z.array(recomputeTriggerSchema),
    scheduled: z.array(scheduledEntrySchema),
    unschedulable_task_ids: z.array(z.string().min(1)),
    conflicts: z.array(tradeoffDecisionSchema),
    decision_trace: z.array(taskTraceSchema),
  })
  .strict();

export type PlannerTaskInput = z.infer<typeof plannerTaskInputSchema>;
export type PlannerUserStateInput = z.infer<typeof plannerUserStateInputSchema>;
export type PlannerTimeBlockInput = z.infer<typeof plannerTimeBlockInputSchema>;
export type AgentPlannerV1Input = z.infer<typeof agentPlannerV1InputSchema>;
export type HardConstraintResults = z.infer<typeof hardConstraintResultsSchema>;
export type RankingVector = z.infer<typeof rankingVectorSchema>;
export type TaskTrace = z.infer<typeof taskTraceSchema>;
export type ScheduledEntry = z.infer<typeof scheduledEntrySchema>;
export type TradeoffDecision = z.infer<typeof tradeoffDecisionSchema>;
export type AgentPlannerV1Output = z.infer<typeof agentPlannerV1OutputSchema>;
