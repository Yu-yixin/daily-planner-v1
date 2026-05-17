import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { z } from "zod";

const rootDir = process.cwd();
const envPath = path.join(rootDir, ".env.local");
const reportPath = path.join(rootDir, "reports", "runtime", "deepseek_smoke_result.json");
const statePath = path.join(rootDir, "data", "current_day.json");

const responseSchema = z
  .object({
    assistant_message: z.string().min(1),
    needs_user_reply: z.boolean(),
    questions: z.array(z.string()),
    task_updates: z.array(
      z
        .object({
          operation: z.enum(["create", "update", "delete"]),
          task: z.object({
            id: z.string().min(1),
            title: z.string().min(1),
            description: z.string(),
            category: z.enum(["study", "project", "life", "health", "admin", "relationship", "other"]),
            priority: z.enum(["low", "medium", "high"]),
            estimated_minutes: z.number().int().positive(),
            energy_required: z.enum(["low", "medium", "high"]),
            anxiety_level: z.enum(["low", "medium", "high"]),
            status: z.enum(["pending", "active", "done", "skipped"]),
            due: z.string().nullable(),
          }),
        })
        .strict(),
    ),
    schedule_updates: z.array(
      z
        .object({
          operation: z.enum(["create", "update", "delete"]),
          item: z.object({
            id: z.string().min(1),
            title: z.string().min(1),
            start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
            end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
            flexible: z.literal(true),
            earliest_start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
            latest_end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
            lock_level: z.enum(["soft", "hard"]),
            type: z.enum(["deep_work", "admin", "rest", "meal", "exercise", "flexible"]),
            status: z.enum(["pending", "active", "done", "skipped"]),
            source_task_id: z.string().nullable(),
          }),
        })
        .strict(),
    ),
    rest_suggestion: z
      .object({
        should_insert: z.boolean(),
        reason: z.string(),
        suggested_minutes: z.number().int().positive().nullable(),
      })
      .strict(),
  })
  .strict();

function parseEnvFile(raw) {
  const values = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separator = trimmed.indexOf("=");
    if (separator === -1) {
      continue;
    }

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, "");
    values[key] = value;
  }

  return values;
}

async function loadEnvLocal() {
  try {
    const raw = await readFile(envPath, "utf8");
    const parsed = parseEnvFile(raw);
    for (const [key, value] of Object.entries(parsed)) {
      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  } catch {
    // Missing .env.local is handled as missing_api_key below.
  }
}

async function snapshotStateFile() {
  try {
    const raw = await readFile(statePath);
    return {
      exists: true,
      hash: createHash("sha256").update(raw).digest("hex"),
    };
  } catch {
    return {
      exists: false,
      hash: null,
    };
  }
}

function normalizeJsonContent(raw) {
  return raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
}

function extractJsonObject(raw) {
  const trimmed = normalizeJsonContent(raw);
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return trimmed;
  }

  return trimmed.slice(firstBrace, lastBrace + 1);
}

function buildFailureResult(reason, model, stateFileModified) {
  return {
    status: "FAIL",
    runtime_mode: reason === "missing_api_key" ? "mock" : "error",
    reason,
    model,
    state_file_modified: stateFileModified,
    report: "reports/runtime/deepseek_smoke_result.json",
    checked_at: new Date().toISOString(),
  };
}

async function writeReport(result) {
  await mkdir(path.dirname(reportPath), { recursive: true });
  await writeFile(reportPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
}

async function main() {
  await loadEnvLocal();

  const apiKey = process.env.DEEPSEEK_API_KEY;
  const model = process.env.DEEPSEEK_MODEL ?? "deepseek-chat";
  const baseUrl = (process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com").replace(/\/$/, "");
  const beforeState = await snapshotStateFile();

  if (!apiKey || apiKey === "your_key_here") {
    const result = buildFailureResult("missing_api_key", model, false);
    await writeReport(result);
    console.log("DeepSeek smoke test: FAIL");
    console.log("reason: missing_api_key");
    console.log("state_file_modified: false");
    process.exitCode = 1;
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);

  let result;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: {
          type: "json_object",
        },
        messages: [
          {
            role: "system",
            content: [
              "You are running a planner runtime smoke test.",
              "Reply with JSON only.",
              "Return exactly this object shape:",
              "{",
              '  "assistant_message": string,',
              '  "needs_user_reply": boolean,',
              '  "questions": string[],',
              '  "task_updates": [],',
              '  "schedule_updates": [],',
              '  "rest_suggestion": {"should_insert": boolean, "reason": string, "suggested_minutes": number|null}',
              "}",
              "Do not create tasks. Do not create schedule items. Keep it tiny.",
            ].join("\n"),
          },
          {
            role: "user",
            content: "Smoke test: ask one short clarification question only and make no updates.",
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error("api_error");
    }

    const payload = await response.json();
    const rawContent = payload?.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new SyntaxError("missing content");
    }

    const parsed = responseSchema.parse(JSON.parse(extractJsonObject(String(rawContent))));
    const afterState = await snapshotStateFile();
    const stateFileModified = beforeState.exists !== afterState.exists || beforeState.hash !== afterState.hash;

    result = {
      status: "PASS",
      runtime_mode: "real",
      model,
      response_valid_json: true,
      contract_valid: true,
      used_mock: false,
      error: null,
      state_file_modified: stateFileModified,
      report: "reports/runtime/deepseek_smoke_result.json",
      checked_at: new Date().toISOString(),
      assistant_message_preview: parsed.assistant_message.slice(0, 120),
    };

    await writeReport(result);

    console.log("DeepSeek smoke test: PASS");
    console.log("runtime_mode: real");
    console.log(`model: ${model}`);
    console.log("response_valid_json: true");
    console.log("contract_valid: true");
    console.log(`state_file_modified: ${stateFileModified ? "true" : "false"}`);
    console.log("report: reports/runtime/deepseek_smoke_result.json");

    if (stateFileModified) {
      process.exitCode = 1;
    }
  } catch (error) {
    const afterState = await snapshotStateFile();
    const stateFileModified = beforeState.exists !== afterState.exists || beforeState.hash !== afterState.hash;

    let reason = "api_error";
    if (error instanceof Error && error.name === "AbortError") {
      reason = "timeout";
    } else if (error instanceof SyntaxError) {
      reason = "invalid_json";
    } else if (error instanceof z.ZodError) {
      reason = "contract_invalid";
    } else if (error instanceof Error && error.message === "api_error") {
      reason = "api_error";
    }

    result = buildFailureResult(reason, model, stateFileModified);
    await writeReport(result);

    console.log("DeepSeek smoke test: FAIL");
    console.log(`reason: ${reason}`);
    console.log(`state_file_modified: ${stateFileModified ? "true" : "false"}`);
    process.exitCode = 1;
  } finally {
    clearTimeout(timeoutId);
  }
}

await main();
