import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { deletePlannerTask, updatePlannerTask } from "@/lib/planner-frontend-integration/service";

function toErrorResponse(error: unknown): NextResponse {
  const message = error instanceof ZodError ? error.issues[0]?.message ?? "Invalid request." : error instanceof Error ? error.message : "Unknown error.";
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { taskId } = await context.params;
    const result = await updatePlannerTask(taskId, body);
    return NextResponse.json({ snapshot: result.snapshot });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ taskId: string }> },
): Promise<NextResponse> {
  try {
    const { taskId } = await context.params;
    const result = await deletePlannerTask(taskId);
    return NextResponse.json({ snapshot: result.snapshot });
  } catch (error) {
    return toErrorResponse(error);
  }
}
