import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ConflictResolutionModal } from "@/components/conflict-resolution-modal";
import { messages } from "@/i18n/messages";
import { buildConflictState } from "./helpers/planner-fixtures";

describe("ConflictResolutionModal", () => {
  it("renders the tradeoff reason and allows a single choice submission", async () => {
    const state = buildConflictState();
    const conflict = state.conflict_state.pending_conflict;
    const onSubmit = vi.fn();
    const user = userEvent.setup();

    render(
      <ConflictResolutionModal
        conflict={conflict}
        taskTitle="Finish deadline brief"
        competingTaskTitle="Send short update"
        choice={conflict?.options[0] ?? ""}
        onChoiceChange={vi.fn()}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        busy={false}
        t={messages.en}
      />,
    );

    expect(screen.getByText("Choose the tradeoff for this replan")).toBeInTheDocument();
    expect(screen.getByText(conflict?.explanation ?? "")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply choice" }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});
