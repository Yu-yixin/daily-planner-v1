import { NextRequest } from "next/server";
import { vi } from "vitest";

import { POST as postConflictChoice } from "@/app/api/planner/conflict-choice/route";
import { POST as postDailyState } from "@/app/api/planner/daily-state/route";
import { POST as postPreview } from "@/app/api/planner/preview/route";
import { PATCH as patchTask, DELETE as deleteTask } from "@/app/api/planner/tasks/[taskId]/route";
import { POST as postTask } from "@/app/api/planner/tasks/route";

export function createPlannerRouteFetch() {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const method = init?.method ?? "GET";
    const request = new NextRequest(url.toString(), {
      method,
      body: init?.body as BodyInit | null | undefined,
      headers: init?.headers,
    });

    if (url.pathname === "/api/planner/tasks" && method === "POST") {
      return postTask(request);
    }

    const taskMatch = url.pathname.match(/^\/api\/planner\/tasks\/([^/]+)$/);
    if (taskMatch && method === "PATCH") {
      return patchTask(request, { params: Promise.resolve({ taskId: taskMatch[1] }) });
    }
    if (taskMatch && method === "DELETE") {
      return deleteTask(request, { params: Promise.resolve({ taskId: taskMatch[1] }) });
    }

    if (url.pathname === "/api/planner/daily-state" && method === "POST") {
      return postDailyState(request);
    }

    if (url.pathname === "/api/planner/preview" && method === "POST") {
      return postPreview(request);
    }

    if (url.pathname === "/api/planner/conflict-choice" && method === "POST") {
      return postConflictChoice(request);
    }

    throw new Error(`Unexpected fetch: ${method} ${url.pathname}`);
  });
}
