import { z } from "zod";

export const finishPlanningPhrase = "好了，可以去计划了";

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1),
}).strict();

export const structuredTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  duration_min: z.number().int().positive(),
  priority: z.enum(["high", "medium", "low"]),
  description: z.string(),
  source_order: z.number().int().min(0),
}).strict();

export const structuredTaskEnvelopeSchema = z.object({
  tasks: z.array(structuredTaskSchema).min(1),
}).strict();

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema),
  rawTaskInput: z.string(),
}).strict();

export const clarifyResponseSchema = z.object({
  mode: z.literal("clarify"),
  assistantMessage: z.string().min(1),
}).strict();

export const structuredTasksResponseSchema = z.object({
  mode: z.literal("structured_tasks"),
  tasks: z.array(structuredTaskSchema).min(1),
}).strict();

export const chatResponseSchema = z.union([clarifyResponseSchema, structuredTasksResponseSchema]);

export const planCurrentTaskRequestSchema = z.object({
  tasks: z.array(structuredTaskSchema).min(1),
}).strict();

export const scheduledStructuredTaskSchema = structuredTaskSchema.extend({
  start_at: z.string(),
  end_at: z.string(),
});

export const planCurrentTaskResponseSchema = z.object({
  generated_at: z.string(),
  current_task: scheduledStructuredTaskSchema.pick({
    id: true,
    title: true,
    priority: true,
    duration_min: true,
    description: true,
    start_at: true,
    end_at: true,
  }),
}).strict();

export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type StructuredTask = z.infer<typeof structuredTaskSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatResponse = z.infer<typeof chatResponseSchema>;
export type PlanCurrentTaskRequest = z.infer<typeof planCurrentTaskRequestSchema>;
export type ScheduledStructuredTask = z.infer<typeof scheduledStructuredTaskSchema>;
export type PlanCurrentTaskResponse = z.infer<typeof planCurrentTaskResponseSchema>;
