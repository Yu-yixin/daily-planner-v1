import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

import { runConversationalPlanner } from "@/lib/conversational";
import { chatRequestSchema } from "@/lib/conversational/schema";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = chatRequestSchema.parse(await request.json());
    const result = await runConversationalPlanner(body);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
    }
    throw error;
  }
}
