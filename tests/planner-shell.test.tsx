import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlannerShell } from "@/components/planner-shell";
import { finishPlanningPhrase } from "@/lib/conversational/schema";
import type { DayState } from "@/lib/schema";

const emptyDay: DayState = {
  version: "0.1.0",
  date: "2026-05-16",
  day_status: "active",
  energy_template: {
    high: [
      { start: "09:00", end: "11:20" },
      { start: "15:00", end: "18:00" },
    ],
    low: [{ start: "12:00", end: "14:00" }],
    normal: [
      { start: "08:00", end: "09:00" },
      { start: "11:20", end: "12:00" },
      { start: "14:00", end: "15:00" },
      { start: "18:00", end: "22:00" },
    ],
  },
  current_user_state: {
    energy: 3,
    anxiety: 2,
    last_updated: "2026-05-16T09:00:00+01:00",
  },
  tasks: [],
  current_task_id: null,
  events: [],
};

const plannedDay: DayState = {
  ...emptyDay,
  tasks: [
    {
      id: "task-1",
      title: "Write planner schema",
      description: "Define the V2 planner data contract.",
      type: "general",
      tags: ["high", "conversational_v2"],
      importance: 5,
      urgency: 5,
      estimated_minutes: 60,
      energy_required: "normal",
      status: "pending",
      planned_start: "10:15",
      planned_end: "11:15",
      actual_minutes: null,
      feedback_history: [],
      ai_reason_hidden: "Scheduled from conversational planning V2.",
    },
  ],
  current_task_id: "task-1",
};

describe("PlannerShell", () => {
  beforeEach(() => {
    let currentDay = emptyDay;

    window.localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url.endsWith("/api/day")) {
          return new Response(JSON.stringify(currentDay), { status: 200 });
        }

        if (url.endsWith("/api/chat")) {
          const body = JSON.parse(String(init?.body ?? "{}")) as {
            messages: Array<{ role: "user" | "assistant"; content: string }>;
            rawTaskInput: string;
          };
          const lastUserMessage = [...body.messages].reverse().find((message) => message.role === "user");

          if (lastUserMessage?.content === finishPlanningPhrase) {
            return new Response(
              JSON.stringify({
                mode: "structured_tasks",
                tasks: [
                  {
                    id: "task-1",
                    title: "Write planner schema",
                    duration_min: 60,
                    priority: "high",
                    description: "Define the V2 planner data contract.",
                    source_order: 0,
                  },
                ],
              }),
              { status: 200 },
            );
          }

          return new Response(
            JSON.stringify({
              mode: "clarify",
              assistantMessage: "What priority should I assign, and how many minutes should I reserve?",
            }),
            { status: 200 },
          );
        }

        if (url.endsWith("/api/plan-current-task")) {
          currentDay = plannedDay;
          return new Response(
            JSON.stringify({
              generated_at: "2026-05-16T10:15:00+00:00",
              current_task: {
                id: "task-1",
                title: "Write planner schema",
                priority: "high",
                duration_min: 60,
                description: "Define the V2 planner data contract.",
                start_at: "2026-05-16T10:15:00+00:00",
                end_at: "2026-05-16T11:15:00+00:00",
              },
            }),
            { status: 200 },
          );
        }

        throw new Error(`Unexpected fetch: ${url} ${init?.method ?? "GET"}`);
      }),
    );
  });

  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("defaults to English and shows the language selector plus chat panel", async () => {
    render(<PlannerShell />);

    await screen.findByText("Clarify tasks before scheduling");
    expect(screen.getByRole("heading", { name: "What should I do next?" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: finishPlanningPhrase })).toBeInTheDocument();
  });

  it("switches the new chat UI labels to Chinese", async () => {
    render(<PlannerShell />);

    await screen.findByText("Clarify tasks before scheduling");
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "zh" } });

    expect(screen.getByRole("heading", { name: "我接下来该做什么？" })).toBeInTheDocument();
    expect(screen.getByText("先澄清任务，再开始排程")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "发送" })).toBeInTheDocument();
  });

  it("persists the language after remount", async () => {
    const { unmount } = render(<PlannerShell />);

    await screen.findByText("Clarify tasks before scheduling");
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "zh" } });

    expect(window.localStorage.getItem("daily-planner-v1.language")).toBe("zh");

    unmount();
    render(<PlannerShell />);

    await screen.findByText("先澄清任务，再开始排程");
    expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue("zh");
  });

  it("sends a normal message to /api/chat with messages and rawTaskInput", async () => {
    const fetchMock = vi.mocked(fetch);
    render(<PlannerShell />);

    await screen.findByText("Clarify tasks before scheduling");
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Write planner schema" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/chat",
        expect.objectContaining({
          method: "POST",
          body: expect.any(String),
        }),
      );
    });

    const chatCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/api/chat"));
    const requestBody = JSON.parse(String(chatCall?.[1]?.body ?? "{}"));

    expect(requestBody.rawTaskInput).toBe("Write planner schema");
    expect(requestBody.messages.at(-1)).toEqual({
      role: "user",
      content: "Write planner schema",
    });
    expect(await screen.findByText("What priority should I assign, and how many minutes should I reserve?")).toBeInTheDocument();
  });

  it("clicking finish sends the exact phrase and updates the current task display", async () => {
    const fetchMock = vi.mocked(fetch);
    render(<PlannerShell />);

    await screen.findByText("Clarify tasks before scheduling");
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Write planner schema 60m high" } });
    fireEvent.click(screen.getByRole("button", { name: finishPlanningPhrase }));

    await waitFor(() => {
      expect(screen.getByText("Conversational planning is ready and the first scheduled task is now the current task.")).toBeInTheDocument();
    });

    const chatCalls = fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/api/chat"));
    const finishBody = JSON.parse(String(chatCalls.at(-1)?.[1]?.body ?? "{}"));

    expect(finishBody.messages.at(-1)).toEqual({
      role: "user",
      content: finishPlanningPhrase,
    });
    expect(screen.getByText("Current Focus")).toBeInTheDocument();
  });

  it("keeps chat message content unchanged when the language changes", async () => {
    render(<PlannerShell />);

    await screen.findByText("Clarify tasks before scheduling");
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Write planner schema" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByText("Write planner schema");
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "zh" } });

    expect(screen.getByText("Write planner schema")).toBeInTheDocument();
    expect(screen.queryByText("编写 planner schema")).not.toBeInTheDocument();
  });
});
