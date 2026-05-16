# Deterministic Replay Report

## Goal

Prove that the current scheduler can reproduce byte-equivalent output, trace, and conflict payloads for identical structured input.

## Replay Commands

```bash
npm run test:replay
```

Cross-process replay helper:

```bash
\"C:\\nvm4w\\nodejs\\node.exe\" --experimental-strip-types --experimental-specifier-resolution=node scripts/replay-agent-planner-v1.mjs reports/replay_input_examples/agent_planner_v1_valid_input.json
```

## Replay Evidence

Reference input:

- [agent_planner_v1_valid_input.json](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/reports/replay_input_examples/agent_planner_v1_valid_input.json)

Reference output:

- [agent_planner_v1_valid_output.json](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/reports/replay_output_examples/agent_planner_v1_valid_output.json)
- [agent_planner_v1_valid_trace.json](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/reports/replay_trace_examples/agent_planner_v1_valid_trace.json)

Reference conflict sample:

- [agent_planner_v1_conflict_output.json](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/reports/replay_output_examples/agent_planner_v1_conflict_output.json)

Observed stable output fingerprint for the valid replay sample:

- `bytes_length`: `1889`
- `sha256`: `09a937ec730dd28d85cb3f09ce4ff6d6e9456644098a60fbc85af33ae69b24b6`

## Results

- `identical_input_multiple_runs`: passed
- `replay_after_process_restart`: passed
- `replay_after_recompute`: passed
- `scheduler_input_snapshot`: present
- `scheduler_output_snapshot`: present
- `reasoning_trace_snapshot`: present
- `conflict_snapshot`: present

## Acceptance Mapping

- `AC-001`: satisfied by byte-equivalent replay tests and stable SHA-256 hash.
- `AC-005`: satisfied by input immutability checks and replay-after-restart verification.
