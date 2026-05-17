import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PlannerScheduleView } from "@/components/planner-schedule-view";
import { buildPreviewState } from "./helpers/planner-fixtures";

describe("PlannerScheduleView", () => {
  it("renders the hybrid timeblock queue and current action", () => {
    const state = buildPreviewState();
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
      />,
    );

    expect(screen.getByText("Hybrid timeblock queue")).toBeInTheDocument();
    expect(screen.getByText("Current Action")).toBeInTheDocument();
    expect(screen.getByText("Morning focus")).toBeInTheDocument();
    expect(screen.getByText("Ordered Queue")).toBeInTheDocument();
  });
});
