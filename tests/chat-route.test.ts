// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/chat/route";
import { finishPlanningPhrase } from "@/lib/conversational/schema";

describe("POST /api/chat", () => {
  afterEach(() => {
    delete process.env.OPENAI_API_KEY;
    vi.unstubAllGlobals();
  });

  it("returns 400 for an invalid request body", async () => {
    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({ rawTaskInput: "Missing messages" }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
  });

  it("returns clarify mode before finish", async () => {
    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        messages: [{ role: "user", content: "Write planner schema" }],
        rawTaskInput: "Write planner schema",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.mode).toBe("clarify");
    expect(payload.assistantMessage).toEqual(expect.any(String));
  });

  it("returns structured tasks after the exact finish phrase", async () => {
    const request = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      body: JSON.stringify({
        messages: [{ role: "user", content: finishPlanningPhrase }],
        rawTaskInput: "Write planner schema 60m high",
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      mode: "structured_tasks",
      tasks: [
        expect.objectContaining({
          id: "task-1",
          title: "Write planner schema",
          duration_min: 60,
          priority: "high",
        }),
      ],
    });
  });
});
