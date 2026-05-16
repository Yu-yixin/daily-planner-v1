// @vitest-environment node

import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

import { describe, expect, it } from "vitest";

import { runAgentPlannerV1, type AgentPlannerV1Input } from "@/lib/agent-planner-v1";

function buildReplayInput(): AgentPlannerV1Input {
  return {
    date: "2026-05-16",
    timezone: "Europe/London",
    now: "2026-05-16T09:00:00+01:00",
    tasks: [
      {
        id: "task-1",
        title: "Write planner schema",
        dependency: [],
        deadline: "2026-05-16T12:00:00+01:00",
        duration: 60,
        focus_requirement: 4,
        reasoning_requirement: 4,
        neural_arousal_requirement: 3,
      },
      {
        id: "task-2",
        title: "Review tests",
        dependency: ["task-1"],
        deadline: "2026-05-16T16:00:00+01:00",
        duration: 30,
        focus_requirement: 3,
        reasoning_requirement: 3,
        neural_arousal_requirement: 2,
      },
    ],
    user_state: {
      current_focus_capacity: 4,
      current_reasoning_capacity: 4,
      current_neural_arousal: 3,
    },
    time_blocks: [
      {
        id: "block-1",
        start: "2026-05-16T09:00:00+01:00",
        end: "2026-05-16T11:00:00+01:00",
        label: "Morning",
      },
      {
        id: "block-2",
        start: "2026-05-16T13:00:00+01:00",
        end: "2026-05-16T15:00:00+01:00",
        label: "Afternoon",
      },
    ],
    completed_task_ids: [],
  };
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

describe("agent planner v1 replay suite", () => {
  it("produces byte-equivalent output across identical in-process runs", () => {
    const input = buildReplayInput();
    const runs = Array.from({ length: 5 }, () => JSON.stringify(runAgentPlannerV1(input)));

    expect(new Set(runs).size).toBe(1);
    expect(sha256(runs[0])).toBe(sha256(runs[4]));
  });

  it("replays the same input identically after process restart", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "agent-planner-v1-replay-"));

    try {
      const inputPath = path.join(tempDir, "input.json");
      const input = buildReplayInput();
      await writeFile(inputPath, JSON.stringify(input, null, 2), "utf8");

      const args = [
        "--experimental-strip-types",
        "--experimental-specifier-resolution=node",
        "scripts/replay-agent-planner-v1.mjs",
        inputPath,
      ];

      const first = execFileSync(process.execPath, args, {
        cwd: process.cwd(),
        encoding: "utf8",
      }).trim();
      const second = execFileSync(process.execPath, args, {
        cwd: process.cwd(),
        encoding: "utf8",
      }).trim();
      const local = JSON.stringify(runAgentPlannerV1(input));

      expect(first).toBe(second);
      expect(first).toBe(local);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("keeps input, output, trace, and conflict snapshots stable after recompute", () => {
    const input = buildReplayInput();
    const inputSnapshot = JSON.stringify(input);
    const first = runAgentPlannerV1(input);
    const second = runAgentPlannerV1(JSON.parse(JSON.stringify(input)) as AgentPlannerV1Input);

    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(JSON.stringify(second.decision_trace)).toBe(JSON.stringify(first.decision_trace));
    expect(JSON.stringify(second.conflicts)).toBe(JSON.stringify(first.conflicts));
    expect(JSON.stringify(input)).toBe(inputSnapshot);
  });
});
