"use client";

import { startTransition, useState } from "react";

import { ChatPanel } from "@/components/chat-panel";
import { TodaySchedule } from "@/components/today-schedule";
import type { AppState, RestSuggestion } from "@/lib/state/schema";

const FINALIZE_MESSAGE = "好了，可以去计划了";

type PlannerRuntime = {
  runtime_mode: "real" | "mock" | "error";
  model: string;
  used_mock: boolean;
  error: string | null;
};

type ChatResponse = {
  assistant_message?: string;
  error?: string | null;
  mode?: string;
  needs_user_reply?: boolean;
  questions?: string[];
  rest_suggestion?: RestSuggestion | null;
  runtime?: PlannerRuntime | null;
  state?: AppState;
  tasks_created?: number;
};

type DragResponse = {
  state: AppState;
};

type PlannerShellProps = {
  initialState: AppState;
};

function buildRuntimeErrorPayload(reason: string): ChatResponse {
  return {
    error: reason,
    runtime: {
      runtime_mode: "error",
      model: "unknown",
      used_mock: false,
      error: reason,
    },
  };
}

async function parseChatResponse(response: Response): Promise<ChatResponse> {
  const raw = await response.text();

  if (!raw.trim()) {
    return buildRuntimeErrorPayload(response.ok ? "empty_response" : "empty_error_response");
  }

  try {
    return JSON.parse(raw) as ChatResponse;
  } catch {
    return buildRuntimeErrorPayload(response.ok ? "invalid_json_response" : "invalid_json_error");
  }
}

function inferResponseMode(payload: ChatResponse): "clarify" | "planned" | null {
  if (payload.mode === "clarify" || payload.mode === "planned") {
    return payload.mode;
  }

  if (payload.needs_user_reply === true) {
    return "clarify";
  }

  if (payload.needs_user_reply === false) {
    return "planned";
  }

  return null;
}

function buildStatusMessage(payload: ChatResponse): string {
  if (payload.runtime?.runtime_mode === "mock") {
    return payload.assistant_message?.trim() || "Mock planner is active, so you can keep iterating before switching to the real runtime.";
  }

  if (payload.runtime?.runtime_mode === "error") {
    return payload.assistant_message?.trim() || "The planner rejected that response and kept your saved state unchanged.";
  }

  if (payload.assistant_message?.trim()) {
    return payload.assistant_message;
  }

  const mode = inferResponseMode(payload);

  if (mode === "planned") {
    return "Planning complete and your schedule was refreshed.";
  }

  if (mode === "clarify") {
    return "Answer the follow-up questions so the planner can finish shaping your day.";
  }

  return "The planner replied without a usable status message.";
}

export function PlannerShell({ initialState }: PlannerShellProps): React.ReactElement {
  const [state, setState] = useState(initialState);
  const [message, setMessage] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [latestQuestions, setLatestQuestions] = useState<string[]>([]);
  const [latestRestSuggestion, setLatestRestSuggestion] = useState<RestSuggestion | null>(null);
  const [latestRuntime, setLatestRuntime] = useState<PlannerRuntime | null>(null);
  const [latestMode, setLatestMode] = useState<"clarify" | "planned" | null>(null);
  const [statusMessage, setStatusMessage] = useState("Chat with DeepSeek to shape today's plan.");

  async function sendMessage(): Promise<void> {
    const trimmed = message.trim();
    if (!trimmed) {
      return;
    }

    setBusyKey("chat");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: trimmed }),
      });

      const payload = await parseChatResponse(response);
      const nextMode = inferResponseMode(payload);

      startTransition(() => {
        if (payload.state) {
          setState(payload.state);
        }
        setLatestQuestions(payload.questions ?? []);
        setLatestRestSuggestion(payload.rest_suggestion ?? null);
        setLatestRuntime(payload.runtime ?? null);
        setLatestMode(nextMode);
        setStatusMessage(buildStatusMessage(payload));
        if (response.ok) {
          setMessage("");
        }
      });

      if (!response.ok) {
        return;
      }
    } catch {
      startTransition(() => {
        setLatestMode(null);
        setLatestRuntime({
          runtime_mode: "error",
          model: "unknown",
          used_mock: false,
          error: "network_error",
        });
        setStatusMessage("The chat request failed before a safe planner response came back, so your state was left unchanged.");
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function moveScheduleItem(itemId: string, start: string, end: string): Promise<void> {
    setBusyKey(`drag:${itemId}`);
    try {
      const response = await fetch("/api/schedule/drag", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          item_id: itemId,
          start,
          end,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to move schedule item.");
      }

      const payload = (await response.json()) as DragResponse;
      startTransition(() => {
        setState(payload.state);
        setStatusMessage("Dragged block saved and locked as hard.");
      });
    } catch {
      setStatusMessage("That drag would create an invalid schedule, so it was not saved.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <section className="rounded-[28px] border border-white/70 bg-white/90 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">DeepSeek Schedule Loop</p>
            <h1 className="text-3xl font-semibold text-slate-950">Chat-first planning with persistent flexible blocks</h1>
            <p className="max-w-3xl text-sm leading-6 text-slate-600">
              Every chat message flows through the backend validator, and every drag saves back to local JSON with a hard
              lock.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-950 px-4 py-3 text-sm text-white">
            <div>{state.tasks.length} tasks</div>
            <div>{state.schedule.length} schedule blocks</div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(360px,0.95fr)]">
        <TodaySchedule
          schedule={state.schedule}
          onMove={moveScheduleItem}
          busyItemId={busyKey?.startsWith("drag:") ? busyKey.slice(5) : null}
        />
        <ChatPanel
          conversation={state.conversation}
          finalizePhrase={FINALIZE_MESSAGE}
          interactionMode={latestMode}
          runtime={latestRuntime}
          latestQuestions={latestQuestions}
          latestRestSuggestion={latestRestSuggestion}
          message={message}
          onMessageChange={setMessage}
          onSend={sendMessage}
          isSending={busyKey === "chat"}
          statusMessage={statusMessage}
        />
      </section>
    </main>
  );
}
