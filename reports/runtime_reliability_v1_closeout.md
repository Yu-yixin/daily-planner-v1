# Runtime Reliability V1 Closeout

## branch

`feature/runtime-reliability-v1`

## baseline_commit

`e8e223f8e0cf0072a623a035620fbbcd78bb7210`

## final_commit

Latest `HEAD` on `feature/runtime-reliability-v1` after the closeout commits in this phase.

## commits

- `feat(runtime): expose planner runtime mode`
- `fix(runtime): reject invalid planner output before persistence`
- `test(runtime): add real deepseek smoke test`
- `test(runtime): add planner invariant stress replay`
- `docs(runtime): close out runtime reliability v1`

## files_changed

- `package.json`
- `scripts/smoke-deepseek.mjs`
- `src/app/api/chat/route.ts`
- `src/lib/ai/deepseek.ts`
- `src/lib/planner-state/store.ts`
- `src/lib/storage.ts`
- `tests/ai-contract.test.ts`
- `tests/chat-route.test.ts`
- `tests/runtime-reliability.test.ts`
- `tests/storage.test.ts`
- `reports/runtime/deepseek_smoke_result.json`

## runtime_mode_behavior

- `real`: the real DeepSeek API request succeeded and returned a valid contract response.
- `mock`: no `DEEPSEEK_API_KEY` was configured, so the runtime was explicit about staying on mock.
- `error`: a real runtime attempt failed or produced invalid output, and no state write was allowed.

`/api/chat` now returns explicit runtime metadata:

```json
{
  "runtime": {
    "runtime_mode": "real",
    "model": "deepseek-chat",
    "used_mock": false,
    "error": null
  }
}
```

## smoke_deepseek_result

- Command: `npm run smoke:deepseek`
- Result: PASS
- Runtime mode: `real`
- Model: `deepseek-chat`
- State file modified: `false`
- Report: `reports/runtime/deepseek_smoke_result.json`

## failure_mode_table

| Failure | Expected Behavior | Verified |
|---|---|---|
| missing API key | fail clearly, no state write | YES |
| API timeout | fail clearly, no state write | YES |
| invalid JSON | reject, no state write | YES |
| contract invalid | reject, no state write | YES |
| duplicate task IDs | reject, no state write | YES |
| schedule overlap | reject, no state write | YES |

## stress_replay_result

- Test file: `tests/runtime-reliability.test.ts`
- Scenario: task creation, complete task, block task, skip task, update energy, regenerate schedule 20 times
- Result: PASS
- Verified:
  - state remains valid after every step
  - no duplicate task IDs
  - no invalid current task pointer
  - no feedback history loss
  - no event history loss
  - no schedule overlap
  - no invalid status transition

## validation_outputs

- `npm run smoke:deepseek`: PASS
- `npm test`: PASS
- `npm run lint`: PASS
- `npm run build`: PASS

## final_git_status

Clean after the phase commits.

## known_risks

- The closeout report references the latest branch `HEAD` for `final_commit`; the exact hash is also included in the final delivery message.
- The real smoke test validates the live DeepSeek contract with a tiny no-op prompt, but it does not exercise every downstream schedule mutation path against the live model.
- Legacy day-state invariants are guarded in `writeCurrentDay`, while planner-state invariants are guarded in `writePlannerState`; future new write paths should reuse those guards instead of bypassing them.

## next_recommended_phase

Introduce end-to-end runtime telemetry and per-request correlation IDs so production failures can be traced across request input, model response validation, and persistence decisions without exposing secrets.
