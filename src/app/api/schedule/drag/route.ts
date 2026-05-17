import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { appStateToPlannerState, plannerStateToAppState } from "@/lib/planner-state/adapters";
import { readPlannerState, writePlannerState } from "@/lib/planner-state/store";
import { applyDraggedScheduleItem } from "@/lib/scheduler/apply-updates";
import type { AppState } from "@/lib/state/schema";

const dragRequestSchema = z
  .object({
    item_id: z.string().min(1),
    start: z.string().min(1),
    end: z.string().min(1),
  })
  .strict();

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = dragRequestSchema.parse(await request.json());
    const now = new Date();
    const basePlannerState = await readPlannerState(undefined, now);
    const state = plannerStateToAppState(basePlannerState);
    const result = applyDraggedScheduleItem({
      tasks: state.tasks,
      schedule: state.schedule,
      itemId: body.item_id,
      start: body.start,
      end: body.end,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          error: "Invalid drag update.",
          issues: result.issues,
        },
        { status: 422 },
      );
    }

    const nextState: AppState = {
      ...state,
      schedule: result.schedule,
      user_state: {
        ...state.user_state,
        date: now.toISOString().slice(0, 10),
        last_updated: now.toISOString(),
      },
    };

    const nextPlannerState = appStateToPlannerState(nextState, basePlannerState);
    nextPlannerState.planner_metadata = {
      ...nextPlannerState.planner_metadata,
      last_updated: nextState.user_state.last_updated,
      updated_at: nextState.user_state.last_updated,
    };

    await writePlannerState(nextPlannerState);

    return NextResponse.json({ state: nextState });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid drag request." }, { status: 400 });
    }

    throw error;
  }
}
