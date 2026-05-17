import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { runAgentPlannerV1 } from "@/lib/agent-planner-v1";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const result = runAgentPlannerV1(body);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid plan-current-task request." }, { status: 400 });
    }

    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    throw error;
  }
}
