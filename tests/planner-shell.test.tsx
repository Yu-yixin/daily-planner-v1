import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlannerShell } from "@/components/planner-shell";
import type { AppState } from "@/lib/state/schema";

const finishPlanningPhrase = "好了，可以去计划了";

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
          if (body.message === "use mock please") {
            return new Response(
              JSON.stringify({
                assistant_message: "Mock planner is asking one more question.",
                mode: "clarify",
                needs_user_reply: true,
                questions: ["Which task matters most if you only finish one?"],
                rest_suggestion: {
                  should_insert: false,
                  reason: "",
                  suggested_minutes: null,
                },
                runtime: {
                  runtime_mode: "mock",
                  model: "deepseek-chat",
                  used_mock: true,
                  error: null,
                },
                state: {
                  ...initialState,
                  conversation: [
                    {
                      id: "msg-1",
                      role: "user",
                      content: body.message,
                      created_at: "2026-05-16T10:05:00.000Z",
                    },
                    {
                      id: "msg-2",
                      role: "assistant",
                      content: "Mock planner is asking one more question.",
                      created_at: "2026-05-16T10:05:01.000Z",
                    },
                  ],
                },
              }),
              { status: 200 },
            );
          }

          if (body.message === "explode") {
            return new Response("<html>not json</html>", {
              status: 502,
              headers: {
                "Content-Type": "text/html",
              },
            });
          }

          if (body.message === finishPlanningPhrase) {
            return new Response(
              JSON.stringify({
                assistant_message: "Planning complete.",
                mode: "planned",
                needs_user_reply: false,
                questions: [],
                rest_suggestion: {
                  should_insert: false,
                  reason: "",
                  suggested_minutes: null,
                },
                runtime: {
                  runtime_mode: "real",
                  model: "deepseek-chat",
                  used_mock: false,
                  error: null,
                },
                state: {
                  ...initialState,
                  conversation: [
                    {
                      id: "msg-1",
                      role: "user",
                      content: body.message,
                      created_at: "2026-05-16T10:10:00.000Z",
                    },
                    {
                      id: "msg-2",
                      role: "assistant",
                      content: "Planning complete.",
                      created_at: "2026-05-16T10:10:01.000Z",
                    },
                  ],
                  schedule: [
                    ...initialState.schedule,
                    {
                      id: "slot-2",
                      title: "AI app build",
                      start: "11:30",
                      end: "13:00",
                      flexible: true,
                      earliest_start: "11:30",
                      latest_end: "13:00",
                      lock_level: "soft",
                      type: "deep_work",
                      status: "pending",
                      source_task_id: null,
                    },
                  ],
                },
              }),
              { status: 200 },
            );
          }

          return new Response(
            JSON.stringify({
              assistant_message: "What should get the first focus block?",
              mode: "clarify",
              needs_user_reply: true,
              questions: ["What should get the first focus block?"],
              rest_suggestion: {
                should_insert: false,
                reason: "",
                suggested_minutes: null,
              },
              runtime: {
                runtime_mode: "real",
                model: "deepseek-chat",
                used_mock: false,
                error: null,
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
          const body = JSON.parse(String(init?.body ?? "{}"));
          if (body.item_id === "slot-2") {
            return new Response(
              JSON.stringify({
                state: {
                  ...initialState,
                  schedule: [
                    initialState.schedule[0],
                    {
                      id: "slot-2",
                      title: "AI app build",
                      start: "13:30",
                      end: "15:00",
                      flexible: true,
                      earliest_start: "13:30",
                      latest_end: "15:00",
                      lock_level: "hard",
                      type: "deep_work",
                      status: "pending",
                      source_task_id: null,
                    },
                  ],
                },
              }),
              { status: 200 },
            );
          }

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
    expect(screen.getByText(finishPlanningPhrase)).toBeInTheDocument();
  });

  it("supports multi-turn clarification through /api/chat and renders the assistant reply", async () => {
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
    expect(screen.getByText("Clarify First")).toBeInTheDocument();
    expect(screen.getByText("Conversation clarify")).toBeInTheDocument();
    expect(screen.getByText("Runtime real")).toBeInTheDocument();
    expect(screen.getByText("1 schedule blocks")).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: "The app is higher priority than probability." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(screen.getAllByText("What should get the first focus block?").length).toBeGreaterThan(0);
    });
    expect(screen.getByText("The app is higher priority than probability.")).toBeInTheDocument();
  });

  it("only exposes the finalize action for the exact finalize phrase", () => {
    render(<PlannerShell initialState={initialState} />);

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: `${finishPlanningPhrase}。` },
    });
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: `  ${finishPlanningPhrase}  ` },
    });
    expect(screen.getByRole("button", { name: "Finalize plan" })).toBeInTheDocument();
  });

  it("refreshes the schedule immediately when /api/chat returns planned state and keeps the new block draggable", async () => {
    const fetchMock = vi.mocked(fetch);
    render(<PlannerShell initialState={initialState} />);

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: finishPlanningPhrase },
    });

    expect(screen.getByRole("button", { name: "Finalize plan" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Finalize plan" }));

    await waitFor(() => {
      expect(screen.getByText("AI app build")).toBeInTheDocument();
    });

    expect(screen.getByText("11:30 - 13:00")).toBeInTheDocument();
    expect(screen.getByText("Conversation planned")).toBeInTheDocument();
    expect(screen.getByText("2 schedule blocks")).toBeInTheDocument();

    const finalizeCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith("/api/chat") && JSON.parse(String(init?.body ?? "{}")).message === finishPlanningPhrase,
    );
    expect(JSON.parse(String(finalizeCall?.[1]?.body ?? "{}"))).toEqual({
      message: finishPlanningPhrase,
    });

    fireEvent.dragStart(screen.getByLabelText("Schedule block AI app build"));
    fireEvent.drop(screen.getByRole("button", { name: "Drop at 13:30" }));

    await waitFor(() => {
      expect(screen.getByText("13:30 - 15:00")).toBeInTheDocument();
    });
    expect(screen.getAllByText("hard").length).toBeGreaterThan(0);
  });

  it("shows mock runtime explicitly instead of silently blending into the real flow", async () => {
    render(<PlannerShell initialState={initialState} />);

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: "use mock please" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(screen.getAllByText("Mock planner is asking one more question.").length).toBeGreaterThan(0);
    });

    expect(screen.getByText("Runtime mock")).toBeInTheDocument();
    expect(screen.getByText("Model deepseek-chat")).toBeInTheDocument();
    expect(screen.getByText(/Which task matters most if you only finish one\?/)).toBeInTheDocument();
  });

  it("surfaces runtime errors explicitly when the backend returns invalid JSON", async () => {
    render(<PlannerShell initialState={initialState} />);

    fireEvent.change(screen.getByLabelText("Message"), {
      target: { value: "explode" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByText("Runtime error: invalid_json_error");

    expect(screen.getByText("Runtime error")).toBeInTheDocument();
    expect(screen.getByText("The planner rejected that response and kept your saved state unchanged.")).toBeInTheDocument();
    expect(screen.getByText("1 schedule blocks")).toBeInTheDocument();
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
