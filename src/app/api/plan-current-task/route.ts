import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { planStructuredTasksFromNow } from "@/lib/day-service";
import { planCurrentTaskRequestSchema } from "@/lib/conversational/schema";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = planCurrentTaskRequestSchema.parse(await request.json());
    const result = await planStructuredTasksFromNow(body.tasks);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid plan-current-task request." }, { status: 400 });
    }
    throw error;
  }
}
