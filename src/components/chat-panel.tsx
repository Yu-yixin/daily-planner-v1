import type { ConversationEntry, RestSuggestion } from "@/lib/state/schema";

type PlannerRuntime = {
  runtime_mode: "real" | "mock" | "error";
  model: string;
  used_mock: boolean;
  error: string | null;
};

type ChatPanelProps = {
  conversation: ConversationEntry[];
  finalizePhrase: string;
  interactionMode: "clarify" | "planned" | null;
  isSending: boolean;
  latestQuestions: string[];
  latestRestSuggestion: RestSuggestion | null;
  message: string;
  onMessageChange: (value: string) => void;
  onSend: () => Promise<void>;
  runtime: PlannerRuntime | null;
  statusMessage: string;
};

export function ChatPanel({
  conversation,
  finalizePhrase,
  interactionMode,
  isSending,
  latestQuestions,
  latestRestSuggestion,
  message,
  onMessageChange,
  onSend,
  runtime,
  statusMessage,
}: ChatPanelProps): React.ReactElement {
  const isFinalizeMessage = message.trim() === finalizePhrase;
  const runtimeLabel =
    runtime?.runtime_mode === "real"
      ? "Live DeepSeek"
      : runtime?.runtime_mode === "mock"
        ? "Intentional mock"
        : runtime?.runtime_mode === "error"
          ? "Planner error"
          : "Waiting";

  return (
    <section className="flex min-h-[680px] flex-col rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_18px_60px_rgba(15,23,42,0.08)]">
      <div className="mb-4 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">Chat</p>
        <h2 className="text-2xl font-semibold text-slate-950">Plan through natural language</h2>
        <p className="text-sm text-slate-600">{statusMessage}</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-[0.16em]">
        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
          Conversation {interactionMode ?? "idle"}
        </span>
        <span
          className={
            runtime?.runtime_mode === "real"
              ? "rounded-full bg-emerald-100 px-3 py-1 text-emerald-900"
              : runtime?.runtime_mode === "mock"
                ? "rounded-full bg-amber-100 px-3 py-1 text-amber-900"
                : runtime?.runtime_mode === "error"
                  ? "rounded-full bg-rose-100 px-3 py-1 text-rose-900"
                  : "rounded-full bg-slate-100 px-3 py-1 text-slate-700"
          }
        >
          Runtime {runtime?.runtime_mode ?? "pending"}
        </span>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">Model {runtime?.model ?? "not-run-yet"}</span>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{runtimeLabel}</span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto rounded-3xl bg-slate-50 p-4">
        {conversation.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-6 text-sm text-slate-500">
            Try: “我今天要复习概率、写AI日程app，还要健身，但我现在有点累”
          </div>
        ) : null}

        {conversation.map((entry) => (
          <article
            key={entry.id}
            className={
              entry.role === "assistant"
                ? "mr-8 rounded-3xl bg-white px-4 py-3 text-sm text-slate-700 shadow-sm"
                : "ml-8 rounded-3xl bg-slate-950 px-4 py-3 text-sm text-white shadow-sm"
            }
          >
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] opacity-70">{entry.role}</div>
            <div className="whitespace-pre-wrap leading-6">{entry.content}</div>
          </article>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
        Send exactly <span className="font-semibold text-slate-950">{finalizePhrase}</span> when you are ready to turn the clarified
        conversation into scheduled blocks.
      </div>

      {runtime?.runtime_mode === "mock" ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Mock fallback is active on purpose. Your next reply will still stay in the same conversation, but this run is not using the
          live DeepSeek backend.
        </div>
      ) : null}

      {latestQuestions.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-800">Clarify First</div>
          <ul className="mt-2 space-y-1 text-sm text-amber-950">
            {latestQuestions.map((question) => (
              <li key={question}>• {question}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {latestRestSuggestion?.should_insert ? (
        <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          Rest suggestion: {latestRestSuggestion.reason}
          {latestRestSuggestion.suggested_minutes ? ` (${latestRestSuggestion.suggested_minutes} min)` : ""}
        </div>
      ) : null}

      {runtime?.error ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-950">
          Runtime error: {runtime.error}
        </div>
      ) : null}

      <form
        className="mt-4 flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void onSend();
        }}
      >
        <label className="text-sm font-medium text-slate-700" htmlFor="planner-message">
          Message
        </label>
        <textarea
          id="planner-message"
          className="min-h-28 rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-950"
          placeholder="Tell the planner what matters, what can move, and how you're feeling."
          value={message}
          onChange={(event) => onMessageChange(event.target.value)}
        />
        <button
          className="rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          disabled={isSending || message.trim().length === 0}
          type="submit"
        >
          {isSending ? "Sending..." : isFinalizeMessage ? "Finalize plan" : "Send"}
        </button>
      </form>
    </section>
  );
}
