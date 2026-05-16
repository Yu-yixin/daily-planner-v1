// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, readFile, rm } from "node:fs/promises";

import { afterEach, describe, expect, it } from "vitest";

import { readAppState, resolveStatePaths, writeAppState } from "@/lib/state/store";

const tempDirs: string[] = [];

describe("state store", () => {
  afterEach(async () => {
    await Promise.all(
      tempDirs.splice(0).map(async (dir) => {
        await rm(dir, { recursive: true, force: true });
      }),
    );
  });

  it("initializes missing files with valid defaults", async () => {
    const baseDir = await mkdtemp(path.join(os.tmpdir(), "state-store-"));
    tempDirs.push(baseDir);

    const state = await readAppState(resolveStatePaths(baseDir), new Date("2026-05-16T08:00:00.000Z"));

    expect(state.tasks).toEqual([]);
    expect(state.schedule).toEqual([]);
    expect(state.conversation).toEqual([]);
    expect(state.user_state.date).toBe("2026-05-16");
  });

  it("persists app state through current_day.json consistently", async () => {
    const baseDir = await mkdtemp(path.join(os.tmpdir(), "state-store-"));
    tempDirs.push(baseDir);
    const paths = resolveStatePaths(baseDir);

    await writeAppState({
      tasks: [
        {
          id: "task-1",
          title: "Review probability",
          description: "Study probability for two focused hours.",
          category: "study",
          priority: "high",
          estimated_minutes: 120,
          energy_required: "medium",
          anxiety_level: "medium",
          status: "pending",
          due: null,
        },
      ],
      schedule: [
        {
          id: "slot-1",
          title: "Review probability",
          start: "09:00",
          end: "11:00",
          flexible: true,
          earliest_start: "09:00",
          latest_end: "12:00",
          lock_level: "soft",
          type: "deep_work",
          status: "pending",
          source_task_id: "task-1",
        },
      ],
      conversation: [
        {
          id: "msg-1",
          role: "assistant",
          content: "Let's plan your day.",
          created_at: "2026-05-16T08:00:00.000Z",
        },
      ],
      user_state: {
        date: "2026-05-16",
        timezone: "Europe/London",
        energy: "medium",
        last_updated: "2026-05-16T08:00:00.000Z",
      },
    }, paths);

    const roundTrip = await readAppState(paths);
    const persistedState = JSON.parse(await readFile(paths.currentDayPath, "utf8"));

    expect(roundTrip.tasks).toHaveLength(1);
    expect(roundTrip.schedule[0]?.source_task_id).toBe("task-1");
    expect(roundTrip.conversation[0]?.content).toBe("Let's plan your day.");
    expect(persistedState.tasks[0].title).toBe("Review probability");
    expect(persistedState.conversational_intake_snapshot.messages[0].content).toBe("Let's plan your day.");
  });
});
