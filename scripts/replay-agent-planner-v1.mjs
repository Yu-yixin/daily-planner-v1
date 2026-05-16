import { readFile } from "node:fs/promises";

import { runAgentPlannerV1 } from "../src/lib/agent-planner-v1/index.ts";

async function main() {
  const inputPath = process.argv[2];

  if (!inputPath) {
    console.error("Usage: node --experimental-strip-types scripts/replay-agent-planner-v1.mjs <input.json>");
    process.exitCode = 1;
    return;
  }

  const raw = await readFile(inputPath, "utf8");
  const input = JSON.parse(raw);
  const output = runAgentPlannerV1(input);
  process.stdout.write(`${JSON.stringify(output)}\n`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
