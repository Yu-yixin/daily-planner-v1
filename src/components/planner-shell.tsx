"use client";

import { startTransition, useEffect, useState } from "react";

import type { PlanCurrentTaskResponse, StructuredTask } from "@/lib/conversational/schema";
import { finishPlanningPhrase } from "@/lib/conversational/schema";
import type { MessageCatalog } from "@/i18n/messages";
import { useLanguage } from "@/i18n/useLanguage";
import type { DayState, PlannerContractOutput, PlannerTask, TaskStatus } from "@/lib/schema";
import { buildId, sortByTime } from "@/lib/utils";

type Mode = "next" | "global";
type ChatBusyAction = "send" | "finish" | null;
type ChatPanelMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};
type StatusMessage =
  | { kind: "loading" }
  | { kind: "plannerLoaded" }
  | { kind: "loadFailed" }
  | { kind: "addAtLeastOneTask" }
  | { kind: "createFailed" }
  | { kind: "createdFreshDay" }
  | { kind: "regenerateFailed" }
  | { kind: "remainingTasksRescheduled" }
  | { kind: "startFailed" }
  | { kind: "currentTaskStarted" }
  | { kind: "noCurrentTaskToUpdate" }
  | { kind: "feedbackFailed" }
  | { kind: "chatRequestFailed" }
  | { kind: "planCurrentTaskFailed" }
  | { kind: "conversationPlanReady" }
  | { kind: "taskMarked"; status: TaskStatus };

async function parseJson(response: Response): Promise<DayState | PlannerContractOutput> {
  const payload = (await response.json()) as DayState | PlannerContractOutput;
  return payload;
}

async function requestDay(): Promise<DayState> {
  const response = await fetch("/api/day", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to load planner day.");
  }
  return (await parseJson(response)) as DayState;
}

function normalizeResult(payload: DayState | PlannerContractOutput): DayState {
  return "updated_state" in payload ? payload.updated_state : payload;
}

function actionClasses(tone: "primary" | "muted" | "warning" | "danger"): string {
  const tones = {
    primary: "bg-ink text-white hover:bg-slate-800",
    muted: "bg-white text-ink hover:bg-slate-100",
    warning: "bg-amber-600 text-white hover:bg-amber-700",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
  };
  return `rounded-full px-4 py-2 text-sm font-semibold transition ${tones[tone]}`;
}

function pillClasses(active: boolean): string {
  return active
    ? "rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
    : "rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-ink";
}

function formatTaskStatus(status: TaskStatus, t: MessageCatalog): string {
  return t.taskStatuses[status];
}

function formatTaskPriority(priority: StructuredTask["priority"], t: MessageCatalog): string {
  return t.taskPriorities[priority];
}

function formatEnergyLevel(level: PlannerTask["energy_required"], t: MessageCatalog): string {
  return t.energyLevels[level];
}

function getStatusMessage(statusMessage: StatusMessage, t: MessageCatalog): string {
  switch (statusMessage.kind) {
    case "loading":
      return t.loadingPlannerState;
    case "plannerLoaded":
      return t.plannerLoaded;
    case "loadFailed":
      return t.failedLoadPlannerState;
    case "addAtLeastOneTask":
      return t.addAtLeastOneTask;
    case "createFailed":
      return t.failedCreatePlannerDay;
    case "createdFreshDay":
      return t.createdFreshDay;
    case "regenerateFailed":
      return t.failedRegenerateSchedule;
    case "remainingTasksRescheduled":
      return t.remainingTasksRescheduled;
    case "startFailed":
      return t.failedStartTask;
    case "currentTaskStarted":
      return t.currentTaskStarted;
    case "noCurrentTaskToUpdate":
      return t.noCurrentTaskToUpdate;
    case "feedbackFailed":
      return t.failedSubmitFeedback;
    case "chatRequestFailed":
      return t.failedChatRequest;
    case "planCurrentTaskFailed":
      return t.failedPlanCurrentTask;
    case "conversationPlanReady":
      return t.conversationPlanReady;
    case "taskMarked":
      return t.taskMarkedAs(formatTaskStatus(statusMessage.status, t));
    default:
      return t.loadingPlannerState;
  }
}

function buildRawTaskInput(messages: ChatPanelMessage[]): string {
  return messages
    .filter((message) => message.role === "user" && message.content.trim() !== finishPlanningPhrase)
    .map((message) => message.content.trim())
    .filter(Boolean)
    .join("\n");
}

export function PlannerShell(): React.ReactElement {
  const { language, setLanguage, t } = useLanguage();
  const [day, setDay] = useState<DayState | null>(null);
  const [mode, setMode] = useState<Mode>("next");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatPanelMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusyAction, setChatBusyAction] = useState<ChatBusyAction>(null);
  const [structuredTasks, setStructuredTasks] = useState<StructuredTask[]>([]);
  const [plannedCurrentTask, setPlannedCurrentTask] = useState<PlanCurrentTaskResponse["current_task"] | null>(null);
  const [actualMinutes, setActualMinutes] = useState("");
  const [energy, setEnergy] = useState("3");
  const [anxiety, setAnxiety] = useState("2");
  const [note, setNote] = useState("");
  const [statusMessage, setStatusMessage] = useState<StatusMessage>({ kind: "loading" });
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    void loadDay();
  }, []);

  async function loadDay(successMessage: StatusMessage = { kind: "plannerLoaded" }): Promise<void> {
    setBusyKey("load");
    try {
      const nextDay = await requestDay();
      setDay(nextDay);
      setSelectedTaskId(nextDay.current_task_id ?? nextDay.tasks[0]?.id ?? null);
      setStatusMessage(successMessage);
    } catch {
      setStatusMessage({ kind: "loadFailed" });
    } finally {
      setBusyKey(null);
    }
  }

  async function refreshFromResponse(response: Response, successMessage: StatusMessage): Promise<void> {
    const payload = normalizeResult((await parseJson(response)) as DayState | PlannerContractOutput);
    startTransition(() => {
      setDay(payload);
      setSelectedTaskId(payload.current_task_id ?? payload.tasks[0]?.id ?? null);
      setStatusMessage(successMessage);
    });
  }

  async function regenerate(): Promise<void> {
    setBusyKey("regenerate");
    try {
      const response = await fetch("/api/regenerate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        throw new Error("Failed to regenerate schedule.");
      }
      await refreshFromResponse(response, { kind: "remainingTasksRescheduled" });
    } catch {
      setStatusMessage({ kind: "regenerateFailed" });
    } finally {
      setBusyKey(null);
    }
  }

  async function startTask(taskId: string): Promise<void> {
    setBusyKey(`start:${taskId}`);
    try {
      const response = await fetch("/api/event", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "start_task",
          task_id: taskId,
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to start task.");
      }
      await refreshFromResponse(response, { kind: "currentTaskStarted" });
    } catch {
      setStatusMessage({ kind: "startFailed" });
    } finally {
      setBusyKey(null);
    }
  }

  async function submitFeedback(newStatus: TaskStatus): Promise<void> {
    if (!day?.current_task_id) {
      setStatusMessage({ kind: "noCurrentTaskToUpdate" });
      return;
    }

    setBusyKey(`feedback:${newStatus}`);
    try {
      const response = await fetch("/api/event", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "task_feedback",
          task_id: day.current_task_id,
          payload: {
            new_status: newStatus,
            actual_minutes: actualMinutes ? Number(actualMinutes) : null,
            energy: Number(energy),
            anxiety: Number(anxiety),
            note,
          },
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to submit feedback.");
      }
      await refreshFromResponse(response, { kind: "taskMarked", status: newStatus });
      setActualMinutes("");
      setNote("");
    } catch {
      setStatusMessage({ kind: "feedbackFailed" });
    } finally {
      setBusyKey(null);
    }
  }

  async function sendChatMessage(): Promise<void> {
    if (!chatInput.trim()) {
      return;
    }

    const userMessage: ChatPanelMessage = {
      id: buildId("chat", chatMessages.length),
      role: "user",
      content: chatInput.trim(),
    };
    const nextMessages = [...chatMessages, userMessage];

    setChatMessages(nextMessages);
    setChatInput("");
    setChatBusyAction("send");
    setStructuredTasks([]);
    setPlannedCurrentTask(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
          rawTaskInput: buildRawTaskInput(nextMessages),
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to clarify tasks.");
      }

      const payload = (await response.json()) as
        | { mode: "clarify"; assistantMessage: string }
        | { mode: "structured_tasks"; tasks: StructuredTask[] };

      if (payload.mode !== "clarify") {
        throw new Error("Expected clarify mode before finish.");
      }

      startTransition(() => {
        setChatMessages([
          ...nextMessages,
          {
            id: buildId("chat", nextMessages.length),
            role: "assistant",
            content: payload.assistantMessage,
          },
        ]);
      });
    } catch {
      setStatusMessage({ kind: "chatRequestFailed" });
    } finally {
      setChatBusyAction(null);
    }
  }

  async function finishPlanning(): Promise<void> {
    if (!buildRawTaskInput(chatMessages) && !chatInput.trim()) {
      setStatusMessage({ kind: "addAtLeastOneTask" });
      return;
    }

    const carryMessage = chatInput.trim()
      ? [
          {
            id: buildId("chat", chatMessages.length),
            role: "user" as const,
            content: chatInput.trim(),
          },
        ]
      : [];
    const finishMessage: ChatPanelMessage = {
      id: buildId("chat", chatMessages.length + carryMessage.length + 1),
      role: "user",
      content: finishPlanningPhrase,
    };
    const nextMessages = [...chatMessages, ...carryMessage, finishMessage];

    setChatMessages(nextMessages);
    setChatInput("");
    setChatBusyAction("finish");

    try {
      const chatResponse = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
          rawTaskInput: buildRawTaskInput(nextMessages),
        }),
      });
      if (!chatResponse.ok) {
        throw new Error("Failed to finalize structured tasks.");
      }

      const chatPayload = (await chatResponse.json()) as
        | { mode: "clarify"; assistantMessage: string }
        | { mode: "structured_tasks"; tasks: StructuredTask[] };

      if (chatPayload.mode !== "structured_tasks") {
        throw new Error("Expected structured tasks after finish phrase.");
      }

      const planResponse = await fetch("/api/plan-current-task", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tasks: chatPayload.tasks,
        }),
      });
      if (!planResponse.ok) {
        throw new Error("Failed to schedule current task.");
      }

      const planPayload = (await planResponse.json()) as PlanCurrentTaskResponse;
      startTransition(() => {
        setStructuredTasks(chatPayload.tasks);
        setPlannedCurrentTask(planPayload.current_task);
        setMode("next");
      });
      await loadDay({ kind: "conversationPlanReady" });
    } catch (error) {
      if (error instanceof Error && error.message.includes("schedule current task")) {
        setStatusMessage({ kind: "planCurrentTaskFailed" });
      } else {
        setStatusMessage({ kind: "chatRequestFailed" });
      }
    } finally {
      setChatBusyAction(null);
    }
  }

  const tasks = sortByTime(day?.tasks ?? []);
  const currentTask = tasks.find((task) => task.id === day?.current_task_id) ?? tasks[0] ?? null;
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? currentTask ?? null;
  const statusMessageText = getStatusMessage(statusMessage, t);

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <section className="rounded-[32px] border border-white/70 bg-white/80 p-6 shadow-card backdrop-blur">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-teal-700">{t.appEyebrow}</p>
            <div className="space-y-2">
              <h1 className="font-display text-4xl text-ink md:text-5xl">{t.heroTitle}</h1>
              <p className="max-w-2xl text-sm leading-6 text-slate-600">
                {t.heroDescription}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 self-start lg:items-end">
            <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
              <span>{t.language}</span>
              <select
                aria-label={t.language}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-ink outline-none transition focus:border-teal-500"
                onChange={(event) => setLanguage(event.target.value as "en" | "zh")}
                value={language}
              >
                <option value="en">{t.languageEnglish}</option>
                <option value="zh">{t.languageChinese}</option>
              </select>
            </label>

            <div className="grid gap-3 rounded-[28px] bg-slate-950 px-5 py-4 text-white sm:grid-cols-3">
              <Metric label={t.date} value={day?.date ?? t.noDayYet} />
              <Metric label={t.currentEnergy} value={String(day?.current_user_state.energy ?? 3)} />
              <Metric label={t.openTasks} value={String(tasks.filter((task) => task.status !== "done").length)} />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.9fr]">
        <div className="space-y-6">
          <div className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-card">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-3">
                <button className={pillClasses(mode === "next")} onClick={() => setMode("next")} type="button">
                  {t.nextTaskMode}
                </button>
                <button className={pillClasses(mode === "global")} onClick={() => setMode("global")} type="button">
                  {t.globalDayMode}
                </button>
              </div>

              <div className="flex flex-wrap gap-3">
                <button className={actionClasses("muted")} onClick={() => void loadDay()} type="button">
                  {t.reloadJson}
                </button>
                <button className={actionClasses("primary")} onClick={() => void regenerate()} type="button">
                  {t.regenerate}
                </button>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-600">{statusMessageText}</p>
          </div>

          {mode === "next" ? (
            <NextTaskPanel
              busyKey={busyKey}
              currentTask={currentTask}
              actualMinutes={actualMinutes}
              anxiety={anxiety}
              energy={energy}
              note={note}
              t={t}
              onActualMinutesChange={setActualMinutes}
              onAnxietyChange={setAnxiety}
              onEnergyChange={setEnergy}
              onNoteChange={setNote}
              onSelectTask={setSelectedTaskId}
              onStartTask={startTask}
              onSubmitFeedback={submitFeedback}
            />
          ) : (
            <GlobalDayPanel
              t={t}
              tasks={tasks}
              selectedTaskId={selectedTaskId}
              onSelectTask={setSelectedTaskId}
            />
          )}

          <TaskDetailPanel t={t} task={selectedTask} />
        </div>

        <div className="space-y-6">
          <ConversationPanel
            chatBusyAction={chatBusyAction}
            chatInput={chatInput}
            messages={chatMessages}
            plannedCurrentTask={plannedCurrentTask}
            structuredTasks={structuredTasks}
            t={t}
            onChatInputChange={setChatInput}
            onFinishPlanning={finishPlanning}
            onSendMessage={sendChatMessage}
          />
        </div>
      </section>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-slate-300">{label}</p>
      <p className="mt-2 text-lg font-semibold">{value}</p>
    </div>
  );
}

function ConversationPanel({
  chatBusyAction,
  chatInput,
  messages,
  plannedCurrentTask,
  structuredTasks,
  t,
  onChatInputChange,
  onFinishPlanning,
  onSendMessage,
}: {
  chatBusyAction: ChatBusyAction;
  chatInput: string;
  messages: ChatPanelMessage[];
  plannedCurrentTask: PlanCurrentTaskResponse["current_task"] | null;
  structuredTasks: StructuredTask[];
  t: MessageCatalog;
  onChatInputChange: (value: string) => void;
  onFinishPlanning: () => Promise<void>;
  onSendMessage: () => Promise<void>;
}): React.ReactElement {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-card">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">{t.chatPanelEyebrow}</p>
        <h2 className="font-display text-3xl text-ink">{t.chatPanelTitle}</h2>
        <p className="text-sm leading-6 text-slate-600">{t.chatPanelDescription}</p>
      </div>

      <div aria-label={t.chatTranscriptLabel} className="mt-4 min-h-72 space-y-3 rounded-[24px] bg-slate-50 p-4">
        {messages.length === 0 ? <p className="text-sm leading-6 text-slate-600">{t.chatEmptyState}</p> : null}
        {messages.map((message) => (
          <div
            className={`max-w-[90%] rounded-[22px] px-4 py-3 text-sm leading-6 ${
              message.role === "user"
                ? "ml-auto bg-slate-950 text-white"
                : "bg-white text-slate-700 shadow-sm"
            }`}
            key={message.id}
          >
            {message.content}
          </div>
        ))}
      </div>

      <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="chat-input">
        {t.chatInputLabel}
      </label>
      <textarea
        className="mt-2 min-h-32 w-full rounded-[24px] border border-slate-200 bg-white px-4 py-4 text-sm leading-6 outline-none transition focus:border-teal-500"
        id="chat-input"
        onChange={(event) => onChatInputChange(event.target.value)}
        placeholder={t.chatInputPlaceholder}
        value={chatInput}
      />

      <p className="mt-3 text-xs leading-5 text-slate-500">{t.finishPlanningHint}</p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button
          className={`${actionClasses("primary")} flex-1 justify-center`}
          disabled={chatBusyAction !== null || !chatInput.trim()}
          onClick={() => void onSendMessage()}
          type="button"
        >
          {chatBusyAction === "send" ? t.sendingMessage : t.sendMessage}
        </button>
        <button
          className={`${actionClasses("muted")} flex-1 justify-center`}
          disabled={chatBusyAction !== null}
          onClick={() => void onFinishPlanning()}
          type="button"
        >
          {chatBusyAction === "finish" ? t.sendingMessage : finishPlanningPhrase}
        </button>
      </div>

      {structuredTasks.length > 0 ? (
        <div className="mt-5 rounded-[24px] bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-900">{t.chatStructuredTasksReady(structuredTasks.length)}</p>
          {plannedCurrentTask ? (
            <div className="mt-3 space-y-2 text-sm text-slate-600">
              <p className="font-semibold text-slate-900">{plannedCurrentTask.title}</p>
              <p>
                {t.priorityLabel}: {formatTaskPriority(plannedCurrentTask.priority, t)}
              </p>
              <p>{t.estimateChip(plannedCurrentTask.duration_min)}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function NextTaskPanel({
  busyKey,
  currentTask,
  actualMinutes,
  anxiety,
  energy,
  note,
  t,
  onActualMinutesChange,
  onAnxietyChange,
  onEnergyChange,
  onNoteChange,
  onSelectTask,
  onStartTask,
  onSubmitFeedback,
}: {
  busyKey: string | null;
  currentTask: PlannerTask | null;
  actualMinutes: string;
  anxiety: string;
  energy: string;
  note: string;
  t: MessageCatalog;
  onActualMinutesChange: (value: string) => void;
  onAnxietyChange: (value: string) => void;
  onEnergyChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onSelectTask: (taskId: string) => void;
  onStartTask: (taskId: string) => Promise<void>;
  onSubmitFeedback: (status: TaskStatus) => Promise<void>;
}): React.ReactElement {
  if (!currentTask) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white/80 p-6 text-slate-600 shadow-card">
        {t.noScheduledTaskYet}
      </section>
    );
  }

  return (
    <section className="rounded-[28px] border border-slate-200 bg-white/90 p-6 shadow-card">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">{t.currentFocus}</p>
            <button className="text-left" onClick={() => onSelectTask(currentTask.id)} type="button">
              <h2 className="font-display text-3xl text-ink">{currentTask.title}</h2>
            </button>
            <p className="max-w-2xl text-sm leading-6 text-slate-600">{currentTask.description}</p>
          </div>

          <div className="flex flex-wrap gap-3 text-sm text-slate-600">
            <MetaChip label={`${currentTask.planned_start ?? "--:--"} - ${currentTask.planned_end ?? "--:--"}`} />
            <MetaChip label={t.estimateChip(currentTask.estimated_minutes)} />
            <MetaChip label={t.energyChip(formatEnergyLevel(currentTask.energy_required, t))} />
            <MetaChip label={t.statusChip(formatTaskStatus(currentTask.status, t))} />
          </div>

          <div className="flex flex-wrap gap-2">
            {currentTask.tags.map((tag) => (
              <button
                className="rounded-full bg-mist px-3 py-1 text-xs font-semibold text-sky-900"
                key={tag}
                onClick={() => onSelectTask(currentTask.id)}
                type="button"
              >
                #{tag}
              </button>
            ))}
          </div>

          <details className="max-w-2xl rounded-[20px] bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <summary className="cursor-pointer font-semibold text-slate-800">{t.whyPlannerChoseThis}</summary>
            <p className="mt-3 leading-6">{currentTask.ai_reason_hidden}</p>
          </details>
        </div>

        <div className="rounded-[24px] bg-slate-950 p-5 text-white">
          <p className="text-sm text-slate-300">{t.startFreshHint}</p>
          <button
            className="mt-4 w-full rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-950"
            disabled={busyKey === `start:${currentTask.id}`}
            onClick={() => void onStartTask(currentTask.id)}
            type="button"
          >
            {busyKey === `start:${currentTask.id}` ? t.starting : t.startFocus}
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <label className="text-sm font-medium text-slate-700">
          {t.actualMinutes}
          <input
            className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2"
            onChange={(event) => onActualMinutesChange(event.target.value)}
            placeholder="45"
            type="number"
            value={actualMinutes}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          {t.energyScale}
          <select
            className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2"
            onChange={(event) => onEnergyChange(event.target.value)}
            value={energy}
          >
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          {t.anxietyScale}
          <select
            className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2"
            onChange={(event) => onAnxietyChange(event.target.value)}
            value={anxiety}
          >
            {[1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="mt-4 block text-sm font-medium text-slate-700">
        {t.feedbackNote}
        <textarea
          className="mt-2 min-h-28 w-full rounded-[20px] border border-slate-200 bg-slate-50 px-3 py-3"
          onChange={(event) => onNoteChange(event.target.value)}
          placeholder={t.feedbackNotePlaceholder}
          value={note}
        />
      </label>

      <div className="mt-5 flex flex-wrap gap-3">
        <button className={actionClasses("primary")} onClick={() => void onSubmitFeedback("done")} type="button">
          {busyKey === "feedback:done" ? t.saving : t.taskStatuses.done}
        </button>
        <button className={actionClasses("warning")} onClick={() => void onSubmitFeedback("blocked")} type="button">
          {busyKey === "feedback:blocked" ? t.saving : t.taskStatuses.blocked}
        </button>
        <button className={actionClasses("danger")} onClick={() => void onSubmitFeedback("not_done")} type="button">
          {busyKey === "feedback:not_done" ? t.saving : t.taskStatuses.not_done}
        </button>
        <button className={actionClasses("muted")} onClick={() => void onSubmitFeedback("skipped")} type="button">
          {busyKey === "feedback:skipped" ? t.saving : t.taskStatuses.skipped}
        </button>
      </div>
    </section>
  );
}

function MetaChip({ label }: { label: string }): React.ReactElement {
  return <span className="rounded-full bg-slate-100 px-3 py-1">{label}</span>;
}

function GlobalDayPanel({
  t,
  tasks,
  selectedTaskId,
  onSelectTask,
}: {
  t: MessageCatalog;
  tasks: PlannerTask[];
  selectedTaskId: string | null;
  onSelectTask: (taskId: string) => void;
}): React.ReactElement {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-white/90 p-6 shadow-card">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">{t.globalDay}</p>
        <h2 className="font-display text-3xl text-ink">{t.fullPlannedSchedule}</h2>
      </div>

      <div className="mt-5 space-y-4">
        {tasks.map((task) => (
          <button
            className={`w-full rounded-[24px] border p-4 text-left transition ${
              selectedTaskId === task.id
                ? "border-teal-500 bg-teal-50"
                : "border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white"
            }`}
            key={task.id}
            onClick={() => onSelectTask(task.id)}
            type="button"
          >
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.16em] text-slate-500">
                  {task.planned_start ?? "--:--"} - {task.planned_end ?? "--:--"}
                </p>
                <h3 className="text-lg font-semibold text-ink">{task.title}</h3>
                <div className="flex flex-wrap gap-2">
                  {task.tags.map((tag) => (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700" key={tag}>
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-sm text-slate-600">
                <MetaChip label={formatTaskStatus(task.status, t)} />
                <MetaChip label={formatEnergyLevel(task.energy_required, t)} />
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

function TaskDetailPanel({ t, task }: { t: MessageCatalog; task: PlannerTask | null }): React.ReactElement {
  if (!task) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white/80 p-5 text-slate-600 shadow-card">
        {t.selectTaskToInspect}
      </section>
    );
  }

  return (
    <section className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-card">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">{t.taskDetail}</p>
        <h2 className="font-display text-3xl text-ink">{task.title}</h2>
        <p className="text-sm leading-6 text-slate-600">{task.description}</p>
      </div>

      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
        <DetailRow label={t.status} value={formatTaskStatus(task.status, t)} />
        <DetailRow label={t.energyRequired} value={formatEnergyLevel(task.energy_required, t)} />
        <DetailRow label={t.plannedStart} value={task.planned_start ?? "--:--"} />
        <DetailRow label={t.plannedEnd} value={task.planned_end ?? "--:--"} />
        <DetailRow label={t.estimatedMinutes} value={String(task.estimated_minutes)} />
        <DetailRow label={t.actualMinutesDetail} value={task.actual_minutes ? String(task.actual_minutes) : t.noneYet} />
      </dl>

      <div className="mt-5 flex flex-wrap gap-2">
        {task.tags.map((tag) => (
          <span className="rounded-full bg-mist px-3 py-1 text-xs font-semibold text-sky-900" key={tag}>
            #{tag}
          </span>
        ))}
      </div>

      <details className="mt-5 rounded-[20px] bg-slate-50 px-4 py-3 text-sm text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-800">{t.hiddenAiReason}</summary>
        <p className="mt-3 leading-6">{task.ai_reason_hidden}</p>
      </details>

      <div className="mt-5">
        <p className="text-sm font-semibold text-slate-800">{t.feedbackHistory}</p>
        {task.feedback_history.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">{t.noFeedbackSubmitted}</p>
        ) : (
          <div className="mt-3 space-y-3">
            {task.feedback_history.map((entry) => (
              <div className="rounded-[20px] bg-slate-50 px-4 py-3" key={`${entry.created_at}-${entry.new_status}`}>
                <p className="text-sm font-semibold text-slate-800">
                  {t.feedbackEntryTitle(formatTaskStatus(entry.new_status, t), entry.created_at)}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {t.feedbackEntrySummary(
                    String(entry.actual_minutes ?? "-"),
                    String(entry.energy ?? "-"),
                    String(entry.anxiety ?? "-"),
                  )}
                </p>
                {entry.note ? <p className="mt-2 text-sm text-slate-600">{entry.note}</p> : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <div className="rounded-[20px] bg-slate-50 px-4 py-3">
      <dt className="text-xs uppercase tracking-[0.16em] text-slate-500">{label}</dt>
      <dd className="mt-2 text-sm font-semibold text-slate-900">{value}</dd>
    </div>
  );
}
