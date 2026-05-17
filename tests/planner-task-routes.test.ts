// @vitest-environment node

import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { POST as createTask } from "@/app/api/planner/tasks/route";
import { PATCH as updateTask, DELETE as deleteTask } from "@/app/api/planner/tasks/[taskId]/route";
import { readPlannerFrontendSnapshot } from "@/lib/planner-frontend-integration/service";

describe("planner task routes", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "planner-task-routes-"));
    process.env.PLANNER_DATA_DIR = tempDir;
  });

  afterEach(async () => {
    delete process.env.PLANNER_DATA_DIR;
    await rm(tempDir, { recursive: true, force: true });
  });

  it("creates and updates a task through the explicit frontend state slice", async () => {
    const createRequest = new NextRequest("http://localhost/api/planner/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: "Write planner contract",
        dependency: [],
        deadline: "2026-05-17T12:00:00+01:00",
        duration: 60,
        focus_requirement: 4,
        reasoning_requirement: 4,
        neural_arousal_requirement: 3,
      }),
      headers: { "Content-Type": "application/json" },
    });

    const createResponse = await createTask(createRequest);
    const createPayload = await createResponse.json();

    expect(createResponse.status).toBe(200);
    expect(createPayload.snapshot.state.tasks).toHaveLength(1);

    const taskId = createPayload.snapshot.state.tasks[0].id as string;
    const updateRequest = new NextRequest(`http://localhost/api/planner/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: "Update planner contract",
        dependency: [],
        deadline: "2026-05-17T13:00:00+01:00",
        duration: 45,
        focus_requirement: 3,
        reasoning_requirement: 4,
        neural_arousal_requirement: 3,
      }),
      headers: { "Content-Type": "application/json" },
    });

    const updateResponse = await updateTask(updateRequest, { params: Promise.resolve({ taskId }) });
    const updatePayload = await updateResponse.json();

    expect(updateResponse.status).toBe(200);
    expect(updatePayload.snapshot.state.tasks[0].title).toBe("Update planner contract");
  });

  it("rejects cyclic dependency submissions and protects delete operations with dependents", async () => {
    const seedA = new NextRequest("http://localhost/api/planner/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: "Task A",
        dependency: [],
        deadline: "2026-05-17T12:00:00+01:00",
        duration: 60,
        focus_requirement: 4,
        reasoning_requirement: 4,
        neural_arousal_requirement: 3,
      }),
      headers: { "Content-Type": "application/json" },
    });
    const seedAResponse = await createTask(seedA);
    const taskA = (await seedAResponse.json()).snapshot.state.tasks[0];

    const seedB = new NextRequest("http://localhost/api/planner/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: "Task B",
        dependency: [taskA.id],
        deadline: "2026-05-17T14:00:00+01:00",
        duration: 30,
        focus_requirement: 2,
        reasoning_requirement: 2,
        neural_arousal_requirement: 2,
      }),
      headers: { "Content-Type": "application/json" },
    });
    await createTask(seedB);

    const invalidUpdate = new NextRequest(`http://localhost/api/planner/tasks/${taskA.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: "Task A",
        dependency: ["task-b-1"],
        deadline: "2026-05-17T12:00:00+01:00",
        duration: 60,
        focus_requirement: 4,
        reasoning_requirement: 4,
        neural_arousal_requirement: 3,
      }),
      headers: { "Content-Type": "application/json" },
    });

    const invalidResponse = await updateTask(invalidUpdate, { params: Promise.resolve({ taskId: taskA.id }) });
    expect(invalidResponse.status).toBe(400);

    const deleteResponse = await deleteTask(new NextRequest(`http://localhost/api/planner/tasks/${taskA.id}`, { method: "DELETE" }), {
      params: Promise.resolve({ taskId: taskA.id }),
    });
    expect(deleteResponse.status).toBe(400);

    const snapshot = await readPlannerFrontendSnapshot();
    expect(snapshot.state.tasks).toHaveLength(2);
  });
});
