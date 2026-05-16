"use client";

import { startTransition, useState } from "react";

import { ChatPanel } from "@/components/chat-panel";
import { TodaySchedule } from "@/components/today-schedule";
import type { AppState, RestSuggestion } from "@/lib/state/schema";

type ChatResponse = {
  assistant_message: string;
  needs_user_reply: boolean;
  questions: string[];
  rest_suggestion: RestSuggestion;
  state: AppState;
};

type DragResponse = {
  state: AppState;
};

type PlannerShellProps = {
  initialState: AppState;
};

export function PlannerShell({ initialState }: PlannerShellProps): React.ReactElement {
  const [state, setState] = useState(initialState);
  const [message, setMessage] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [latestQuestions, setLatestQuestions] = useState<string[]>([]);
  const [latestRestSuggestion, setLatestRestSuggestion] = useState<RestSuggestion | null>(null);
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

      if (!response.ok) {
        throw new Error("Failed to send chat message.");
      }

      const payload = (await response.json()) as ChatResponse;
      startTransition(() => {
        setState(payload.state);
        setLatestQuestions(payload.questions);
        setLatestRestSuggestion(payload.rest_suggestion);
        setStatusMessage(payload.assistant_message);
        setMessage("");
      });
    } catch {
      setStatusMessage("The chat request failed, so your state was left unchanged.");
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
