import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlannerShell } from "@/components/planner-shell";
import { buildSnapshot } from "./helpers/planner-fixtures";
import { createPlannerRouteFetch } from "./helpers/planner-route-dispatch";

describe("planner frontend integration", () => {
  let tempDir: string;
  const RealDate = Date;

  function createUser() {
    return userEvent.setup();
  }

  function getOrderedQueuePanel(): HTMLElement {
    const panel = screen.getByText("Ordered Queue").closest("aside");
    if (!panel) {
      throw new Error("Ordered queue panel was not rendered.");
    }

    return panel;
  }

  beforeEach(async () => {
    const fixedNow = new RealDate("2026-05-17T09:15:00+01:00");
    // Keep preview recomputes inside an active planning block; the service syncs planning_context.now from ambient time.
    class MockDate extends RealDate {
      constructor(...args: any[]) {
        super(args.length === 0 ? fixedNow.getTime() : args[0]);
      }

      static now() {
        return fixedNow.getTime();
      }

      static parse(value: string) {
        return RealDate.parse(value);
      }

      static UTC(...args: Parameters<typeof RealDate.UTC>) {
        return RealDate.UTC(...args);
      }
    }

    vi.stubGlobal("Date", MockDate as unknown as DateConstructor);
    vi.spyOn(window, "setInterval").mockImplementation(() => 1 as unknown as number);
    vi.spyOn(window, "clearInterval").mockImplementation(() => undefined);
    tempDir = await mkdtemp(path.join(os.tmpdir(), "planner-frontend-integration-"));
    process.env.PLANNER_DATA_DIR = tempDir;
    vi.stubGlobal("fetch", createPlannerRouteFetch());
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete process.env.PLANNER_DATA_DIR;
    await rm(tempDir, { recursive: true, force: true });
  });

  it("recomputes after a state update and keeps the scheduler output explicit", async () => {
    const user = createUser();
    render(<PlannerShell initialSnapshot={buildSnapshot()} />);

    await user.type(screen.getByLabelText("Title"), "Review linear algebra");
    await user.type(screen.getByLabelText("Deadline"), "2026-05-17T23:00");
    await user.clear(screen.getByLabelText("Duration (minutes)"));
    await user.type(screen.getByLabelText("Duration (minutes)"), "45");
    await user.click(screen.getByRole("button", { name: "Create task" }));
    await waitFor(() => {
      expect(screen.getByText("Task created and explicit state saved.")).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: "Save daily state" }));

    await waitFor(() => {
      expect(screen.getByText("1 queued tasks")).toBeInTheDocument();
    });

    expect(screen.getByTestId("planner-current-action-title")).toHaveTextContent("Review linear algebra");
    expect(within(getOrderedQueuePanel()).getByText("Review linear algebra")).toBeInTheDocument();
    expect(screen.queryByText("Rejected by hard constraints before ranking.")).not.toBeInTheDocument();
  });
});
