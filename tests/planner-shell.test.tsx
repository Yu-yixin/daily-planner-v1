import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlannerShell } from "@/components/planner-shell";
import { readPlannerFrontendSnapshot } from "@/lib/planner-frontend-integration/service";
import { createEmptyPlannerState } from "@/lib/planner-state/adapters";
import { resolvePlannerStatePaths, writePlannerState } from "@/lib/planner-state/store";
import { LANGUAGE_STORAGE_KEY } from "@/i18n/messages";
import { createPlannerRouteFetch } from "./helpers/planner-route-dispatch";
import { buildConflictState, buildSnapshot } from "./helpers/planner-fixtures";

describe("PlannerShell", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "planner-shell-"));
    process.env.PLANNER_DATA_DIR = tempDir;
    window.localStorage.clear();
    vi.stubGlobal("fetch", createPlannerRouteFetch());
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    delete process.env.PLANNER_DATA_DIR;
    await rm(tempDir, { recursive: true, force: true });
  });

  it("shows the language switcher in English by default and flips planner copy immediately", async () => {
    const user = userEvent.setup();
    render(<PlannerShell initialSnapshot={buildSnapshot()} />);

    expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
    expect(screen.getByRole("heading", { name: "A calm single-day planner on top of the audited scheduler" })).toBeInTheDocument();

    await user.selectOptions(screen.getByRole("combobox", { name: "Language" }), "zh");

    expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue("zh");
    expect(screen.getByRole("heading", { name: "构建在审计调度器之上的平静单日规划器" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "保存今日状态" })).toBeInTheDocument();
    expect(screen.getByText("混合时间块队列")).toBeInTheDocument();
  });

  it("persists the selected language after remount", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<PlannerShell initialSnapshot={buildSnapshot()} />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Language" }), "zh");

    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("zh");

    unmount();
    render(<PlannerShell initialSnapshot={buildSnapshot()} />);

    expect(screen.getByRole("combobox", { name: "语言" })).toHaveValue("zh");
    expect(screen.getByRole("heading", { name: "构建在审计调度器之上的平静单日规划器" })).toBeInTheDocument();
  });

  it("completes the full daily planning flow from task creation to schedule generation", async () => {
    const user = userEvent.setup();
    render(<PlannerShell initialSnapshot={buildSnapshot()} />);

    await user.type(screen.getByLabelText("Title"), "Write planner contract");
    await user.type(screen.getByLabelText("Deadline"), "2026-05-17T23:00");
    await user.clear(screen.getByLabelText("Duration (minutes)"));
    await user.type(screen.getByLabelText("Duration (minutes)"), "60");
    await user.click(screen.getByRole("button", { name: "Create task" }));

    await waitFor(() => {
      expect(screen.getByText("Task created and explicit state saved.")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Save daily state" }));

    await waitFor(() => {
      expect(screen.getByText("Daily state saved and schedule recomputed.")).toBeInTheDocument();
    });

    expect((await screen.findAllByText("Write planner contract")).length).toBeGreaterThan(0);
    expect(screen.getByText((_, node) => node?.textContent === "Queue 1")).toBeInTheDocument();
  });

  it("shows conflict choices and applies a deterministic tradeoff preview", async () => {
    const user = userEvent.setup();
    const state = createEmptyPlannerState(new Date("2026-05-17T09:00:00+01:00"));
    await writePlannerState(
      {
        ...state,
        date: "2026-05-17",
        planner_metadata: {
          ...state.planner_metadata,
          timezone: "Europe/London",
        },
        frontend_integration_v1: buildConflictState(),
      },
      resolvePlannerStatePaths(tempDir),
    );
    const snapshot = await readPlannerFrontendSnapshot();
    render(<PlannerShell initialSnapshot={snapshot} />);

    expect(await screen.findByRole("button", { name: "Resolve conflict" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Resolve conflict" }));
    await user.click(screen.getByRole("radio", { name: /do smaller complete task/i }));
    await user.click(screen.getByRole("button", { name: "Apply choice" }));

    await waitFor(() => {
      expect(screen.getByText("Tradeoff applied for this replan.")).toBeInTheDocument();
    });
  });

  it("renders the persisted preview snapshot from the real store", async () => {
    const snapshot = await readPlannerFrontendSnapshot();
    render(<PlannerShell initialSnapshot={snapshot} />);

    expect(screen.getAllByText("Create your first task").length).toBeGreaterThan(0);
  });
});
