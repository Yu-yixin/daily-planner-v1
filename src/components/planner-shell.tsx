"use client";

import { startTransition, useState } from "react";

import { ConflictResolutionModal } from "@/components/conflict-resolution-modal";
import { FiveDotRating } from "@/components/five-dot-rating";
import { PlannerScheduleView } from "@/components/planner-schedule-view";
import { useLanguage } from "@/i18n/useLanguage";
import type { PlannerTaskInput } from "@/lib/agent-planner-v1";
import {
  plannerConflictChoiceRequestSchema,
  plannerDailyStateRequestSchema,
  plannerFrontendSnapshotSchema,
  plannerTaskCreateRequestSchema,
  type PlannerFrontendSnapshot,
} from "@/lib/planner-frontend-integration/schema";

type PlannerShellProps = {
  initialSnapshot: PlannerFrontendSnapshot;
};

type TaskFormState = {
  title: string;
  dependency: string[];
  deadline: string;
  duration: string;
  focus_requirement: number;
  reasoning_requirement: number;
  neural_arousal_requirement: number;
};

type JsonResponse = {
  snapshot?: PlannerFrontendSnapshot;
  error?: string;
};

const INITIAL_TASK_FORM: TaskFormState = {
  title: "",
  dependency: [],
  deadline: "",
  duration: "60",
  focus_requirement: 3,
  reasoning_requirement: 3,
  neural_arousal_requirement: 3,
};

function isoToLocalInput(value: string): string {
  const date = new Date(value);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}

function resolveCurrentActionCopy(
  action: PlannerFrontendSnapshot["current_action"],
  t: ReturnType<typeof useLanguage>["t"],
): { title: string; detail: string } {
  switch (action.kind) {
    case "create_task":
      return {
        title: t.actionCreateTaskTitle,
        detail: t.actionCreateTaskDetail,
      };
    case "set_daily_state":
      return {
        title: t.actionSetDailyStateTitle,
        detail: t.actionSetDailyStateDetail,
      };
    case "update_state":
      return {
        title: t.actionUpdateStateTitle,
        detail: t.actionUpdateStateDetail,
      };
    case "split_task_manually":
      return {
        title: t.actionSplitTaskTitle,
        detail: t.actionSplitTaskDetail,
      };
    case "resolve_conflict":
      return {
        title: t.actionResolveConflictTitle,
        detail: action.detail,
      };
    case "generate_schedule":
      return {
        title: t.actionGenerateScheduleTitle,
        detail: t.actionGenerateScheduleDetail,
      };
    case "follow_schedule":
      return {
        title: t.actionFollowScheduleTitle,
        detail: t.actionFollowScheduleDetail,
      };
    default:
      return {
        title: action.title,
        detail: action.detail,
      };
  }
}

function buildTaskFormFromTask(task: PlannerTaskInput): TaskFormState {
  return {
    title: task.title,
    dependency: task.dependency,
    deadline: isoToLocalInput(task.deadline),
    duration: String(task.duration),
    focus_requirement: task.focus_requirement,
    reasoning_requirement: task.reasoning_requirement,
    neural_arousal_requirement: task.neural_arousal_requirement,
  };
}

async function parseJsonResponse(response: Response): Promise<JsonResponse> {
  const text = await response.text();
  if (!text.trim()) {
    return { error: "empty_response" };
  }

  try {
    const parsed = JSON.parse(text) as JsonResponse;
    if (parsed.snapshot) {
      return {
        snapshot: plannerFrontendSnapshotSchema.parse(parsed.snapshot),
      };
    }

    return parsed;
  } catch {
    return { error: "invalid_json_response" };
  }
}

export function PlannerShell({ initialSnapshot }: PlannerShellProps): React.ReactElement {
  const { language, setLanguage, t } = useLanguage();
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [taskForm, setTaskForm] = useState<TaskFormState>(INITIAL_TASK_FORM);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [dailyState, setDailyState] = useState(
    initialSnapshot.state.daily_state ?? {
      current_focus_capacity: 3,
      current_reasoning_capacity: 3,
      current_neural_arousal: 3,
    },
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(Boolean(initialSnapshot.state.conflict_state.pending_conflict));
  const [conflictChoice, setConflictChoice] = useState(initialSnapshot.state.conflict_state.pending_conflict?.options[0] ?? "");

  const tasks = snapshot.state.tasks;
  const conflict = snapshot.state.conflict_state.pending_conflict;
  const editingTask = tasks.find((task) => task.id === editingTaskId) ?? null;
  const currentActionCopy = resolveCurrentActionCopy(snapshot.current_action, t);

  function applySnapshot(nextSnapshot: PlannerFrontendSnapshot, message: string): void {
    startTransition(() => {
      setSnapshot(nextSnapshot);
      setStatusMessage(message);
      setDailyState(
        nextSnapshot.state.daily_state ?? {
          current_focus_capacity: 3,
          current_reasoning_capacity: 3,
          current_neural_arousal: 3,
        },
      );
      setModalOpen(Boolean(nextSnapshot.state.conflict_state.pending_conflict));
      setConflictChoice(nextSnapshot.state.conflict_state.pending_conflict?.options[0] ?? "");
    });
  }

  async function postJson(url: string, body: unknown, busyLabel: string, init?: RequestInit): Promise<PlannerFrontendSnapshot | null> {
    setBusyKey(busyLabel);
    setStatusMessage(t.savingExplicitPlannerState);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        ...init,
      });
      const payload = await parseJsonResponse(response);
      if (!response.ok || !payload.snapshot) {
        setStatusMessage(payload.error ?? t.plannerRejectedRequest);
        return null;
      }

      return payload.snapshot;
    } catch {
      setStatusMessage(t.requestFailedBeforeSafeSnapshot);
      return null;
    } finally {
      setBusyKey(null);
    }
  }

  async function submitTask(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const payload = plannerTaskCreateRequestSchema.parse({
      ...taskForm,
      deadline: localInputToIso(taskForm.deadline),
      duration: Number(taskForm.duration),
    });

    const nextSnapshot = editingTaskId
      ? await postJson(`/api/planner/tasks/${editingTaskId}`, payload, "task", { method: "PATCH" })
      : await postJson("/api/planner/tasks", payload, "task");
    if (!nextSnapshot) {
      return;
    }

    applySnapshot(nextSnapshot, editingTaskId ? t.taskUpdatedAndScheduleRefreshed : t.taskCreatedAndExplicitStateSaved);
    setEditingTaskId(null);
    setTaskForm(INITIAL_TASK_FORM);
  }

  async function removeTask(taskId: string): Promise<void> {
    const nextSnapshot = await postJson(`/api/planner/tasks/${taskId}`, {}, `delete:${taskId}`, { method: "DELETE" });
    if (!nextSnapshot) {
      return;
    }

    applySnapshot(nextSnapshot, t.taskRemovedAndScheduleRefreshed);
    if (editingTaskId === taskId) {
      setEditingTaskId(null);
      setTaskForm(INITIAL_TASK_FORM);
    }
  }

  async function submitDailyState(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const payload = plannerDailyStateRequestSchema.parse(dailyState);
    const nextSnapshot = await postJson("/api/planner/daily-state", payload, "daily-state");
    if (!nextSnapshot) {
      return;
    }

    applySnapshot(nextSnapshot, t.dailyStateSavedAndScheduleRecomputed);
  }

  async function recomputeSchedule(): Promise<void> {
    const nextSnapshot = await postJson("/api/planner/preview", {}, "preview");
    if (!nextSnapshot) {
      return;
    }

    applySnapshot(nextSnapshot, t.schedulePreviewRefreshed);
  }

  async function submitConflictChoice(): Promise<void> {
    if (!conflict || !conflictChoice) {
      return;
    }

    const payload = plannerConflictChoiceRequestSchema.parse({
      type: conflict.type,
      task_id: conflict.task_id,
      competing_task_id: conflict.competing_task_id,
      choice: conflictChoice,
    });
    const nextSnapshot = await postJson("/api/planner/conflict-choice", payload, "conflict");
    if (!nextSnapshot) {
      return;
    }

    applySnapshot(nextSnapshot, t.tradeoffAppliedForReplan);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <section className="rounded-[32px] border border-white/75 bg-white/92 p-6 shadow-[0_24px_90px_rgba(15,23,42,0.08)] backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-teal-700">{t.plannerEyebrow}</p>
            <h1 className="text-3xl font-semibold text-slate-950">{t.plannerHeroTitle}</h1>
            <p className="max-w-3xl text-sm leading-6 text-slate-600">{t.plannerHeroDescription}</p>
          </div>
          <div className="flex flex-col gap-3 self-start lg:items-end">
            <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
              <span>{t.language}</span>
              <select
                aria-label={t.language}
                value={language}
                onChange={(event) => setLanguage(event.target.value as typeof language)}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-500"
              >
                <option value="en">{t.languageEnglish}</option>
                <option value="zh">{t.languageChinese}</option>
              </select>
            </label>

            <div className="rounded-[24px] bg-slate-950 px-5 py-4 text-sm text-white">
              <div>{t.structuredTasksMetric(snapshot.state.tasks.length)}</div>
              <div>{t.queuedTasksMetric(snapshot.state.latest_schedule_preview?.response.scheduled.length ?? 0)}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[28px] border border-teal-100 bg-teal-50/80 px-5 py-4 text-sm text-teal-950">
        <strong className="block">{currentActionCopy.title}</strong>
        {statusMessage ?? currentActionCopy.detail}
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.25fr)]">
        <div className="space-y-6">
          <section className="rounded-[28px] border border-white/70 bg-white/92 p-6 shadow-[0_20px_80px_rgba(15,23,42,0.07)]">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-700">{t.taskCreationViewEyebrow}</p>
              <h2 className="text-2xl font-semibold text-slate-950">
                {editingTask ? t.updateStructuredTask : t.createStructuredTask}
              </h2>
              <p className="text-sm leading-6 text-slate-600">{t.taskFormDescription}</p>
            </div>

            <form className="mt-6 space-y-5" onSubmit={submitTask}>
              <label className="block space-y-2">
                <span className="text-sm font-semibold text-slate-900">{t.titleLabel}</span>
                <input
                  required
                  value={taskForm.title}
                  onChange={(event) => setTaskForm((current) => ({ ...current, title: event.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
                />
              </label>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="block space-y-2">
                  <span className="text-sm font-semibold text-slate-900">{t.deadlineLabel}</span>
                  <input
                    required
                    type="datetime-local"
                    value={taskForm.deadline}
                    onChange={(event) => setTaskForm((current) => ({ ...current, deadline: event.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-sm font-semibold text-slate-900">{t.durationMinutesLabel}</span>
                  <input
                    required
                    min={1}
                    type="number"
                    value={taskForm.duration}
                    onChange={(event) => setTaskForm((current) => ({ ...current, duration: event.target.value }))}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
                  />
                </label>
              </div>

              <div className="space-y-3">
                <div className="text-sm font-semibold text-slate-900">{t.dependenciesLabel}</div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  {tasks.filter((task) => task.id !== editingTaskId).length > 0 ? (
                    <div className="grid gap-3">
                      {tasks
                        .filter((task) => task.id !== editingTaskId)
                        .map((task) => (
                          <label key={task.id} className="flex items-center gap-3 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={taskForm.dependency.includes(task.id)}
                              onChange={(event) =>
                                setTaskForm((current) => ({
                                  ...current,
                                  dependency: event.target.checked
                                    ? [...current.dependency, task.id]
                                    : current.dependency.filter((id) => id !== task.id),
                                }))
                              }
                            />
                            <span>{task.title}</span>
                          </label>
                        ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">{t.noDependencyCandidatesYet}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4">
                <FiveDotRating
                  id="task-focus"
                  label={t.focusRequirementLabel}
                  value={taskForm.focus_requirement}
                  onChange={(value) => setTaskForm((current) => ({ ...current, focus_requirement: value }))}
                  hint={t.focusRequirementHint}
                />
                <FiveDotRating
                  id="task-reasoning"
                  label={t.reasoningRequirementLabel}
                  value={taskForm.reasoning_requirement}
                  onChange={(value) => setTaskForm((current) => ({ ...current, reasoning_requirement: value }))}
                  hint={t.reasoningRequirementHint}
                />
                <FiveDotRating
                  id="task-arousal"
                  label={t.neuralArousalRequirementLabel}
                  value={taskForm.neural_arousal_requirement}
                  onChange={(value) => setTaskForm((current) => ({ ...current, neural_arousal_requirement: value }))}
                  hint={t.neuralArousalRequirementHint}
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busyKey === "task"}
                  className="rounded-full bg-slate-950 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {editingTask ? t.updateTaskAction : t.createTaskAction}
                </button>
                {editingTask ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTaskId(null);
                      setTaskForm(INITIAL_TASK_FORM);
                    }}
                    className="rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700"
                  >
                    {t.cancelEditing}
                  </button>
                ) : null}
              </div>
            </form>

            <div className="mt-6 space-y-3">
              {tasks.map((task) => (
                <article key={task.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{task.title}</h3>
                      <p className="text-sm text-slate-500">
                        {t.taskSummary(task.duration, isoToLocalInput(task.deadline).replace("T", " "))}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTaskId(task.id);
                          setTaskForm(buildTaskFormFromTask(task));
                        }}
                        className="rounded-full border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
                      >
                        {t.editAction}
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeTask(task.id)}
                        className="rounded-full border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"
                      >
                        {t.deleteAction}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-[28px] border border-white/70 bg-white/92 p-6 shadow-[0_20px_80px_rgba(15,23,42,0.07)]">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-teal-700">{t.dailyStateEyebrow}</p>
              <h2 className="text-2xl font-semibold text-slate-950">{t.sustainableCapacityTitle}</h2>
              <p className="text-sm leading-6 text-slate-600">{t.sustainableCapacityDescription}</p>
            </div>

            <form className="mt-6 space-y-5" onSubmit={submitDailyState}>
              <FiveDotRating
                id="daily-focus"
                label={t.currentFocusCapacityLabel}
                value={dailyState.current_focus_capacity}
                onChange={(value) => setDailyState((current) => ({ ...current, current_focus_capacity: value }))}
                hint={t.currentFocusCapacityHint}
              />
              <FiveDotRating
                id="daily-reasoning"
                label={t.currentReasoningCapacityLabel}
                value={dailyState.current_reasoning_capacity}
                onChange={(value) => setDailyState((current) => ({ ...current, current_reasoning_capacity: value }))}
                hint={t.currentReasoningCapacityHint}
              />
              <FiveDotRating
                id="daily-arousal"
                label={t.currentNeuralArousalLabel}
                value={dailyState.current_neural_arousal}
                onChange={(value) => setDailyState((current) => ({ ...current, current_neural_arousal: value }))}
                hint={t.currentNeuralArousalHint}
              />

              <button
                type="submit"
                disabled={busyKey === "daily-state"}
                className="rounded-full bg-teal-700 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-teal-300"
              >
                {t.saveDailyStateAction}
              </button>
            </form>
          </section>
        </div>

        <PlannerScheduleView
          snapshot={snapshot}
          onRecompute={() => void recomputeSchedule()}
          busy={busyKey === "preview"}
          onOpenConflict={() => setModalOpen(true)}
          t={t}
          currentActionTitle={currentActionCopy.title}
          currentActionDetail={currentActionCopy.detail}
        />
      </section>

      <ConflictResolutionModal
        conflict={modalOpen ? conflict : null}
        taskTitle={tasks.find((task) => task.id === conflict?.task_id)?.title ?? conflict?.task_id ?? ""}
        competingTaskTitle={
          conflict?.competing_task_id ? tasks.find((task) => task.id === conflict.competing_task_id)?.title ?? null : null
        }
        choice={conflictChoice}
        onChoiceChange={setConflictChoice}
        onClose={() => setModalOpen(false)}
        onSubmit={() => void submitConflictChoice()}
        busy={busyKey === "conflict"}
        t={t}
      />
    </main>
  );
}
