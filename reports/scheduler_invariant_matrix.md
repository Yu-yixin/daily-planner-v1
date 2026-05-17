# Scheduler Invariant Matrix

| Invariant | Status | Evidence |
| --- | --- | --- |
| identical input must produce identical output | pass | `tests/agent-planner-v1.replay.test.ts` |
| identical input must produce identical reasoning trace | pass | `tests/agent-planner-v1.replay.test.ts` |
| identical input must produce identical conflict output | pass | `tests/agent-planner-v1.replay.test.ts` |
| unschedulable tasks must never enter ranking | pass | `tests/agent-planner-v1.audit.test.ts` |
| overload tasks must never be scheduled | pass | `tests/agent-planner-v1.test.ts`, `tests/agent-planner-v1.audit.test.ts` |
| blocked dependencies must never be scheduled | pass | `tests/agent-planner-v1.audit.test.ts` |
| cyclic dependencies must be rejected | pass | `tests/agent-planner-v1.test.ts`, `tests/agent-planner-v1.audit.test.ts` |
| disconnected graphs must not break scheduler | pass | `tests/agent-planner-v1.audit.test.ts` |
| dependency unlocking order must be stable | pass | `tests/agent-planner-v1.audit.test.ts` |
| no cross-midnight blocks | pass | `tests/agent-planner-v1.audit.test.ts`, `tests/plan-current-task-route.audit.test.ts` |
| no negative or zero-length blocks | pass | `tests/agent-planner-v1.audit.test.ts` |
| no invalid ordering or overlapping blocks | pass | `tests/agent-planner-v1.audit.test.ts`, `tests/plan-current-task-route.audit.test.ts` |
| trace must be generated from real scheduler decisions | pass | `tests/agent-planner-v1.audit.test.ts` |
| trace must not invent nonexistent logic | pass | `tests/agent-planner-v1.audit.test.ts` |
| trace must match actual ranking pipeline | pass | `tests/agent-planner-v1.audit.test.ts` |
| recompute must be deterministic | pass | `tests/agent-planner-v1.replay.test.ts` |
| recompute must not mutate hidden state | pass | `tests/agent-planner-v1.replay.test.ts`, `tests/agent-planner-v1.audit.test.ts` |

## Route Validation Mapping

| API audit case | Status | Evidence |
| --- | --- | --- |
| duplicate task ids map to safe rejection | pass | `tests/plan-current-task-route.audit.test.ts` |
| overlapping time blocks map to safe rejection | pass | `tests/plan-current-task-route.audit.test.ts` |
| missing dependency ids map to safe rejection | pass | `tests/plan-current-task-route.audit.test.ts` |
| invalid scales map to safe rejection | pass | `tests/plan-current-task-route.audit.test.ts` |
| unknown completed task ids map to safe rejection | pass | `tests/plan-current-task-route.audit.test.ts` |
| input date mismatch maps to safe rejection | pass | `tests/plan-current-task-route.audit.test.ts` |
