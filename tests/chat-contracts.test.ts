import { describe, expect, it } from "vitest";

import { structuredTaskEnvelopeSchema, structuredTaskSchema } from "@/lib/conversational/schema";

describe("chat contracts", () => {
  it("accepts a valid structured task", () => {
    expect(() =>
      structuredTaskSchema.parse({
        id: "task-1",
        title: "Write planner schema",
        duration_min: 60,
        priority: "high",
        description: "Define the V2 planner data contract.",
        source_order: 0,
      }),
    ).not.toThrow();
  });

  it("rejects invalid structured tasks", () => {
    expect(() =>
      structuredTaskSchema.parse({
        id: "task-1",
        title: "Write planner schema",
        priority: "high",
        description: "Missing duration.",
        source_order: 0,
      }),
    ).toThrow();

    expect(() =>
      structuredTaskSchema.parse({
        id: "task-1",
        title: "Write planner schema",
        duration_min: 0,
        priority: "high",
        description: "Invalid duration.",
        source_order: 0,
      }),
    ).toThrow();

    expect(() =>
      structuredTaskSchema.parse({
        id: "task-1",
        title: "Write planner schema",
        duration_min: 45.5,
        priority: "high",
        description: "Non integer duration.",
        source_order: 0,
      }),
    ).toThrow();

    expect(() =>
      structuredTaskSchema.parse({
        id: "task-1",
        title: "Write planner schema",
        duration_min: 45,
        priority: "urgent",
        description: "Invalid priority.",
        source_order: 0,
      }),
    ).toThrow();
  });

  it("rejects extra keys on task objects and response envelopes", () => {
    expect(() =>
      structuredTaskSchema.parse({
        id: "task-1",
        title: "Write planner schema",
        duration_min: 45,
        priority: "medium",
        description: "Extra key present.",
        source_order: 0,
        schedule: "09:00",
      }),
    ).toThrow();

    expect(() =>
      structuredTaskEnvelopeSchema.parse({
        tasks: [
          {
            id: "task-1",
            title: "Write planner schema",
            duration_min: 45,
            priority: "medium",
            description: "Extra top-level key.",
            source_order: 0,
          },
        ],
        explanation: "not allowed",
      }),
    ).toThrow();
  });
});
