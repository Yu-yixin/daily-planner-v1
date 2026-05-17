# Trial Test Debt Cleanup V1 Closeout

## Failing tests before

Targeted replay on branch `fix/trial-test-debt-cleanup-v1` reproduced the known failures in:

- `tests/planner-shell.test.tsx`
- `tests/planner-frontend-integration.test.tsx`

Observed failure shape:

- both tests looked for the literal text `"Queue 1"`
- both renders showed the planner shell with `1 structured tasks` and `0 queued tasks`
- both failures happened after the daily-state save path, not during task creation

Representative failure evidence:

- assertion: `Unable to find an element with the text ... "Queue 1"`
- rendered metric: `0 queued tasks`
- current action banner: `Daily state saved and schedule recomputed.`

## Root cause analysis

The failures combine two distinct issues:

1. Stale presentation assertion

- The tests still treat `"Queue 1"` as the main proof that a scheduled queue exists.
- The current UI semantics emphasize:
  - queued task count
  - current action title
  - ordered queue contents
  - queue position inside time-block cards
- The old literal assertion therefore targets a narrower and more presentation-specific detail than the user-facing contract now relies on.

2. Environment-sensitive current-time drift

- Saving daily state triggers `submitPlannerDailyState()`, which recomputes preview state through `recomputeAndPersist()`.
- That path calls `syncPlanningContextNow(...)` with `new Date()`.
- When the tests run late in the day, the planning context `now` is pushed beyond the configured default focus blocks.
- The recompute can then legitimately produce `0 queued tasks`, even though the test scenario intended to represent a normal in-block daytime scheduling case.

Semantic classification:

- primary classification: `stale_assertion`
- secondary classification: `environment_sensitive_test`
- not classified as an application behavior regression at this stage

## Semantic decision

The test fix should:

- freeze the current time to a deterministic in-block moment for these UI integration flows
- assert the current UI contract semantically instead of treating `"Queue 1"` as the only signal
- preserve regression coverage for:
  - successful recompute after saving daily state
  - visible scheduled queue contents
  - absence of hard-constraint rejection for the happy path

## Assertions changed

Pending implementation.

## Regression protection added

Pending implementation.

## Full validation results

Pending implementation.

## Remaining known issues

Pending implementation.

## Git status output

Pending implementation.
