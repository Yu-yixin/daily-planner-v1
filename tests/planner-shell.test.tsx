import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlannerShell } from "@/components/planner-shell";
import type { AppState } from "@/lib/state/schema";

const initialState: AppState = {
  tasks: [
    {
      id: "task-1",
      title: "Probability review",
      description: "Study probability.",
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
      title: "Probability review",
      start: "09:00",
      end: "11:00",
      flexible: true,
      earliest_start: "09:00",
      latest_end: "11:00",
      lock_level: "soft",
      type: "deep_work",
      status: "pending",
      source_task_id: "task-1",
    },
  ],
  conversation: [],
  user_state: {
    date: "2026-05-16",
    timezone: "Europe/London",
    energy: "medium",
    last_updated: "2026-05-16T08:00:00.000Z",
  },
};

describe("PlannerShell", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url.endsWith("/api/chat")) {
          const body = JSON.parse(String(init?.body ?? "{}"));
          return new Response(
            JSON.stringify({
              assistant_message: "What should get the first focus block?",
              needs_user_reply: true,
              questions: ["What should get the first focus block?"],
              rest_suggestion: {
                should_insert: false,
                reason: "",
                suggested_minutes: null,
              },
              state: {
                ...initialState,
                conversation: [
                  {
                    id: "msg-1",
                    role: "user",
                    content: body.message,
                    created_at: "2026-05-16T10:00:00.000Z",
                  },
                  {
                    id: "msg-2",
                    role: "assistant",
                    content: "What should get the first focus block?",
                    created_at: "2026-05-16T10:00:01.000Z",
                  },
                ],
              },
            }),
            { status: 200 },
          );
        }

        if (url.endsWith("/api/schedule/drag")) {
          return new Response(
            JSON.stringify({
              state: {
                ...initialState,
                schedule: [
                  {
                    ...initialState.schedule[0],
                    start: "13:30",
                    end: "15:30",
                    earliest_start: "13:30",
                    latest_end: "15:30",
                    lock_level: "hard",
                  },
                ],
              },
            }),
            { status: 200 },
          );
        }

        throw new Error(`Unexpected fetch: ${url}`);
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the initial schedule and chat guidance", async () => {
    render(<PlannerShell initialState={initialState} />);

    expect(screen.getByText("Schedule blocks")).toBeInTheDocument();
    expect(screen.getByText("Probability review")).toBeInTheDocument();
    expect(screen.getByText("Try: “我今天要复习概率、写AI日程app，还要健身，但我现在有点累”")).toBeInTheDocument();
  });

  it("sends chat messages to /api/chat and renders the assistant reply", async () => {
    const fetchMock = vi.mocked(fetch);
    render(<PlannerShell initialState={initialState} />);

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: "I have two hours now and the app must work today." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findAllByText("What should get the first focus block?");

    const chatCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/api/chat"));
    expect(JSON.parse(String(chatCall?.[1]?.body ?? "{}"))).toEqual({
      message: "I have two hours now and the app must work today.",
    });
    expect(screen.getAllByText("What should get the first focus block?").length).toBeGreaterThan(0);
  });

  it("persists a dragged block through /api/schedule/drag and updates the card", async () => {
    render(<PlannerShell initialState={initialState} />);

    fireEvent.dragStart(screen.getByLabelText("Schedule block Probability review"));
    fireEvent.drop(screen.getByRole("button", { name: "Drop at 13:30" }));

    await waitFor(() => {
      expect(screen.getByText("13:30 - 15:30")).toBeInTheDocument();
    });

    expect(screen.getByText("hard")).toBeInTheDocument();
  });
});
