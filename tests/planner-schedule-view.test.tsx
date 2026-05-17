import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlannerScheduleView } from "@/components/planner-schedule-view";
import { messages } from "@/i18n/messages";
import { buildDailyState, buildFrontendState, buildTask } from "./helpers/planner-fixtures";

describe("PlannerScheduleView", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders the hybrid timeblock queue and current action", () => {
    const state = buildFrontendState({
      tasks: [buildTask()],
      daily_state: buildDailyState(),
      latest_schedule_preview: {
        trigger: "manual_recompute",
        request: {
          date: "2026-05-17",
          timezone: "UTC",
          now: "2026-05-17T09:00:00+00:00",
          tasks: [buildTask()],
          user_state: buildDailyState(),
          time_blocks: [
            {
              id: "morning-focus",
              label: "Morning focus",
              start: "2026-05-17T09:00:00+00:00",
              end: "2026-05-17T12:00:00+00:00",
            },
          ],
          completed_task_ids: [],
        },
        response: {
          schedule_format: "hybrid_timeblock_queue",
          generated_at: "2026-05-17T09:00:00+00:00",
          date: "2026-05-17",
          timezone: "UTC",
          recompute_triggers: ["manual_recompute"],
          scheduled: [
            {
              task_id: "task-1",
              title: "Morning focus",
              block_id: "morning-focus",
              start: "2026-05-17T09:00:00+00:00",
              end: "2026-05-17T10:00:00+00:00",
              queue_position: 1,
              explanation: "Best first fit.",
            },
          ],
          unschedulable_task_ids: [],
          conflicts: [],
          decision_trace: [],
        },
      },
      planning_context: {
        date: "2026-05-17",
        timezone: "UTC",
        now: "2026-05-17T09:00:00+00:00",
        time_blocks: [
          {
            id: "morning-focus",
            label: "Morning focus",
            start: "2026-05-17T09:00:00+00:00",
            end: "2026-05-17T12:00:00+00:00",
          },
        ],
      },
    });
    const snapshot = {
      state,
      current_action: {
        kind: "follow_schedule" as const,
        title: "Follow the current queue",
        detail: "The first scheduled task is your current action. Recompute whenever tasks or state change.",
      },
    };

    render(
      <PlannerScheduleView
        snapshot={snapshot}
        onRecompute={vi.fn()}
        busy={false}
        onOpenConflict={vi.fn()}
        t={messages.en}
        currentActionTitle="Follow the current queue"
        currentActionDetail="The first scheduled task is your current action. Recompute whenever tasks or state change."
      />,
    );

    expect(screen.getByText("Hybrid timeblock queue")).toBeInTheDocument();
    expect(screen.getByText("Current Action")).toBeInTheDocument();
    expect(screen.getAllByText("Morning focus").length).toBeGreaterThan(0);
    expect(screen.getByText("Ordered Queue")).toBeInTheDocument();
  });

  it("updates the live current time and current queue item as time advances", () => {
    vi.setSystemTime(new Date("2026-05-17T09:15:00.000Z"));

    const snapshot = {
      state: buildFrontendState({
        tasks: [
          buildTask({ id: "task-1", title: "Morning focus" }),
          buildTask({ id: "task-2", title: "Second pass", deadline: "2026-05-17T15:00:00+00:00" }),
        ],
        daily_state: buildDailyState(),
        planning_context: {
          date: "2026-05-17",
          timezone: "UTC",
          now: "2026-05-17T09:00:00+00:00",
          time_blocks: [
            {
              id: "focus-block",
              label: "Focus block",
              start: "2026-05-17T09:00:00+00:00",
              end: "2026-05-17T11:00:00+00:00",
            },
          ],
        },
        latest_schedule_preview: {
          trigger: "manual_recompute",
          request: {
            date: "2026-05-17",
            timezone: "UTC",
            now: "2026-05-17T09:00:00+00:00",
            tasks: [
              buildTask({ id: "task-1", title: "Morning focus" }),
              buildTask({ id: "task-2", title: "Second pass", deadline: "2026-05-17T15:00:00+00:00" }),
            ],
            user_state: buildDailyState(),
            time_blocks: [
              {
                id: "focus-block",
                label: "Focus block",
                start: "2026-05-17T09:00:00+00:00",
                end: "2026-05-17T11:00:00+00:00",
              },
            ],
            completed_task_ids: [],
          },
          response: {
            schedule_format: "hybrid_timeblock_queue",
            generated_at: "2026-05-17T09:00:00+00:00",
            date: "2026-05-17",
            timezone: "UTC",
            recompute_triggers: ["manual_recompute"],
            scheduled: [
              {
                task_id: "task-1",
                title: "Morning focus",
                block_id: "focus-block",
                start: "2026-05-17T09:00:00+00:00",
                end: "2026-05-17T10:00:00+00:00",
                queue_position: 1,
                explanation: "Best first fit.",
              },
              {
                task_id: "task-2",
                title: "Second pass",
                block_id: "focus-block",
                start: "2026-05-17T10:00:00+00:00",
                end: "2026-05-17T11:00:00+00:00",
                queue_position: 2,
                explanation: "Best second fit.",
              },
            ],
            unschedulable_task_ids: [],
            conflicts: [],
            decision_trace: [],
          },
        },
      }),
      current_action: {
        kind: "follow_schedule" as const,
        title: "Follow the current queue",
        detail: "The first scheduled task is your current action. Recompute whenever tasks or state change.",
      },
    };

    render(
      <PlannerScheduleView
        snapshot={snapshot}
        onRecompute={vi.fn()}
        busy={false}
        onOpenConflict={vi.fn()}
        t={messages.en}
        currentActionTitle="Follow the current queue"
        currentActionDetail="The first scheduled task is your current action. Recompute whenever tasks or state change."
      />,
    );

    expect(screen.getByTestId("planner-current-time")).toHaveTextContent("09:15");
    expect(screen.getByTestId("planner-current-action-title")).toHaveTextContent("Morning focus");

    act(() => {
      vi.advanceTimersByTime(50 * 60 * 1000);
    });

    expect(screen.getByTestId("planner-current-time")).toHaveTextContent("10:05");
    expect(screen.getByTestId("planner-current-action-title")).toHaveTextContent("Second pass");
  });

  it("cleans up the live clock interval on unmount", () => {
    const clearIntervalSpy = vi.spyOn(window, "clearInterval");

    const snapshot = {
      state: buildFrontendState({
        tasks: [buildTask()],
        daily_state: buildDailyState(),
        latest_schedule_preview: {
          trigger: "manual_recompute",
          request: {
            date: "2026-05-17",
            timezone: "UTC",
            now: "2026-05-17T09:00:00+00:00",
            tasks: [buildTask()],
            user_state: buildDailyState(),
            time_blocks: [
              {
                id: "focus-block",
                label: "Focus block",
                start: "2026-05-17T09:00:00+00:00",
                end: "2026-05-17T11:00:00+00:00",
              },
            ],
            completed_task_ids: [],
          },
          response: {
            schedule_format: "hybrid_timeblock_queue",
            generated_at: "2026-05-17T09:00:00+00:00",
            date: "2026-05-17",
            timezone: "UTC",
            recompute_triggers: ["manual_recompute"],
            scheduled: [],
            unschedulable_task_ids: [],
            conflicts: [],
            decision_trace: [],
          },
        },
      }),
      current_action: {
        kind: "follow_schedule" as const,
        title: "Follow the current queue",
        detail: "The first scheduled task is your current action. Recompute whenever tasks or state change.",
      },
    };

    const { unmount } = render(
      <PlannerScheduleView
        snapshot={snapshot}
        onRecompute={vi.fn()}
        busy={false}
        onOpenConflict={vi.fn()}
        t={messages.en}
        currentActionTitle="Follow the current queue"
        currentActionDetail="The first scheduled task is your current action. Recompute whenever tasks or state change."
      />,
    );

    unmount();

    expect(clearIntervalSpy).toHaveBeenCalledTimes(1);
  });
});
