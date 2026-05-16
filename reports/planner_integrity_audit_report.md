# Planner Integrity Audit Report

## Scope

This audit verifies the current `agent-planner-v1` scheduler against the integrity goals in `requirement_contract_v2`:

- deterministic behavior
- replay integrity
- hard constraint integrity
- dependency graph integrity
- conflict detection integrity
- reasoning trace integrity
- timeblock legality

The audit does not add scheduler features, task dimensions, adaptive logic, or UI redesign.

## Audited Components

- [src/lib/agent-planner-v1/schema.ts](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/src/lib/agent-planner-v1/schema.ts)
- [src/lib/agent-planner-v1/scheduler.ts](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/src/lib/agent-planner-v1/scheduler.ts)
- [src/app/api/plan-current-task/route.ts](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/src/app/api/plan-current-task/route.ts)
- [scripts/replay-agent-planner-v1.mjs](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/scripts/replay-agent-planner-v1.mjs)
- [tests/agent-planner-v1.audit.test.ts](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/tests/agent-planner-v1.audit.test.ts)
- [tests/agent-planner-v1.replay.test.ts](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/tests/agent-planner-v1.replay.test.ts)
- [tests/plan-current-task-route.audit.test.ts](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/tests/plan-current-task-route.audit.test.ts)

## Findings

- Determinism: passed
  Evidence: repeated in-process byte-equivalent replay, repeated cross-process replay, and stable trace byte equality.
- Replayability: passed
  Evidence: replay suite re-runs the same input after process restart and matches original bytes.
- Hidden state: passed
  Evidence: the scheduler does not mutate input objects and subsequent calls are not affected by prior invocations.
- Hard constraints: passed
  Evidence: overload and invalid-duration tasks do not enter the scheduled output; dependency-blocked tasks remain outside ranking until satisfiable.
- Dependency graph integrity: passed
  Evidence: direct, indirect, and deep cycles are rejected deterministically; disconnected graphs remain schedulable.
- Conflict integrity: passed
  Evidence: `deadline_vs_state_match`, `dependency_vs_state_match`, and `duration_vs_deadline` are all covered by explicit tests.
- Reasoning trace integrity: passed
  Evidence: each non-completed task gets a stable trace entry; scheduled, unschedulable, conflict, and deferred outcomes match real scheduler branches.
- Timeblock legality: passed
  Evidence: cross-midnight, overlap, zero-length, and date mismatch cases are rejected.

## Nondeterminism Audit

Forbidden source scan for the scheduler source found no use of:

- `Date.now(`
- `Math.random(`
- `globalThis.`
- `setTimeout(`
- `setInterval(`

Current time is injected through the structured `now` field instead of being read from ambient runtime state.

Sorting points were reviewed and are explicit:

- time blocks: start time, then `id`
- dependency traversal roots: sorted task ids
- urgent duration-conflict candidates: deadline pressure, then `task.id`
- final scheduled output: start time, then `task_id`
- final unschedulable ids: lexicographic ascending

## Notes

- The replay helper currently emits a Node warning about package module type when run with `--experimental-strip-types`. This is cosmetic and did not affect replay bytes or exit status.
- The scheduler outputs scheduled slot timestamps in UTC ISO format while preserving the input `timezone` field separately. This behavior was audited for stability, not changed in this requirement.
