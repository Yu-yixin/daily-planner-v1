import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { submitPlannerConflictChoice } from "@/lib/planner-frontend-integration/service";

function toErrorResponse(error: unknown): NextResponse {
  const message = error instanceof ZodError ? error.issues[0]?.message ?? "Invalid request." : error instanceof Error ? error.message : "Unknown error.";
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const result = await submitPlannerConflictChoice(body);
    return NextResponse.json({ snapshot: result.snapshot });
  } catch (error) {
    return toErrorResponse(error);
  }
}
