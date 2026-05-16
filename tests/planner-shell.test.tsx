import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlannerShell } from "@/components/planner-shell";
import type { DayState } from "@/lib/schema";

const sampleDay: DayState = {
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
  tasks: [
    {
      id: "task_001",
      title: "Write planner schema",
      description: "Design the JSON schema for planner state.",
      type: "coding",
      tags: ["coding", "high_energy", "architecture"],
      importance: 4,
      urgency: 3,
      estimated_minutes: 60,
      energy_required: "high",
      status: "pending",
      planned_start: "09:20",
      planned_end: "10:20",
      actual_minutes: null,
      feedback_history: [],
      ai_reason_hidden: "Fits the morning focus window.",
    },
  ],
  current_task_id: "task_001",
  events: [],
};

describe("PlannerShell", () => {
  beforeEach(() => {
    window.localStorage.clear();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/api/day")) {
          return new Response(JSON.stringify(sampleDay), { status: 200 });
        }

        if (url.endsWith("/api/event")) {
          return new Response(
            JSON.stringify({
              updated_state: {
                ...sampleDay,
                tasks: [
                  {
                    ...sampleDay.tasks[0],
                    status: "done",
                    feedback_history: [
                      {
                        created_at: "2026-05-16T10:25:00+01:00",
                        new_status: "done",
                        actual_minutes: 45,
                        energy: 3,
                        anxiety: 2,
                        note: "Wrapped up.",
                      },
                    ],
                  },
                ],
                current_task_id: null,
              },
            }),
            { status: 200 },
          );
        }

        if (url.endsWith("/api/regenerate")) {
          return new Response(JSON.stringify({ updated_state: sampleDay }), { status: 200 });
        }

        if (url.endsWith("/api/day/create")) {
          return new Response(JSON.stringify({ updated_state: sampleDay }), { status: 200 });
        }

        throw new Error(`Unexpected fetch: ${url} ${init?.method ?? "GET"}`);
      }),
    );
  });

  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("defaults to English and shows the language selector", async () => {
    render(<PlannerShell />);

    await screen.findByText("Current Focus");
    expect(screen.getByRole("heading", { name: "What should I do next?" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
    expect(screen.getByText("Current Focus")).toBeInTheDocument();
  });

  it("switches key UI labels to Chinese", async () => {
    render(<PlannerShell />);

    await screen.findByText("Current Focus");
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "zh" } });

    expect(screen.getByRole("heading", { name: "我接下来该做什么？" })).toBeInTheDocument();
    expect(screen.getByText("当前重点")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "全天模式" })).toBeInTheDocument();
  });

  it("switches back to English after selecting Chinese", async () => {
    render(<PlannerShell />);

    await screen.findByText("Current Focus");
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "zh" } });
    fireEvent.change(screen.getByRole("combobox", { name: "语言" }), { target: { value: "en" } });

    expect(screen.getByRole("heading", { name: "What should I do next?" })).toBeInTheDocument();
    expect(screen.getByText("Current Focus")).toBeInTheDocument();
  });

  it("persists the language after remount", async () => {
    const { unmount } = render(<PlannerShell />);

    await screen.findByText("Current Focus");
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "zh" } });

    expect(window.localStorage.getItem("daily-planner-v1.language")).toBe("zh");

    unmount();
    render(<PlannerShell />);

    await screen.findByText("当前重点");
    expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue("zh");
  });

  it("keeps task content unchanged when the language changes", async () => {
    render(<PlannerShell />);

    await screen.findByText("Current Focus");
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "zh" } });
    fireEvent.click(screen.getByRole("button", { name: "全天模式" }));
    fireEvent.click(screen.getAllByRole("button", { name: /Write planner schema/i })[0]);

    expect(screen.getByText("任务详情")).toBeInTheDocument();
    expect(screen.getAllByText("Write planner schema")[0]).toBeInTheDocument();
    expect(screen.queryByText("编写 planner schema")).not.toBeInTheDocument();
  });

  it("submits feedback to the event API", async () => {
    const fetchMock = vi.mocked(fetch);
    render(<PlannerShell />);

    await screen.findByText("Current Focus");
    fireEvent.change(screen.getByLabelText("Actual minutes"), { target: { value: "45" } });
    fireEvent.change(screen.getByLabelText("Feedback note"), { target: { value: "Wrapped up." } });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/event",
        expect.objectContaining({
          method: "POST",
        }),
      );
    });
  });
});
