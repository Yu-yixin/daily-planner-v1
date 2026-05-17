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

- `tests/planner-shell.test.tsx`
  - removed the brittle literal `"Queue 1"` assertion
  - fixed ambient current time to `2026-05-17T09:15:00+01:00` for the suite
  - now asserts:
    - `1 queued tasks`
    - current action title equals the scheduled task
    - ordered queue contains the scheduled task
- `tests/planner-frontend-integration.test.tsx`
  - removed the brittle literal `"Queue 1"` assertion
  - fixed ambient current time to `2026-05-17T09:15:00+01:00` for the suite
  - now asserts:
    - `1 queued tasks`
    - current action title equals the scheduled task
    - ordered queue contains the scheduled task

## Regression protection added

- deterministic current-time control for the affected UI integration suites without faking the full async runtime
- explicit semantic coverage for:
  - successful queue generation after daily-state save
  - visible current-action promotion of the scheduled task
  - visible ordered-queue membership
- live clock interval muted inside the affected suites to prevent unrelated render churn during these tests

## Full validation results

- `npx vitest run tests/planner-shell.test.tsx tests/planner-frontend-integration.test.tsx`: passed
- `npm test`: passed
  - 29 test files passed
  - 107 tests passed
- `npm run lint`: passed
- `npm run build`: passed
- `npm run planner:prod`: passed
- `npm run planner:status`: passed
- `npm run planner:stop`: passed

Additional notes:

- the suite still prints `MODULE_TYPELESS_PACKAGE_JSON` warnings from Node while replay tests import the scheduler entrypoint as ESM
- those warnings did not fail the suite and are separate from the resolved UI regression debt

## Remaining known issues

- no known failing automated tests remain after this cleanup
- `KNOWN_ISSUES.md` no longer lists the queue-rendering test debt
- non-failing warnings remain in the test output, but they are not current release blockers

## Git status output

- final target before handoff: `git status --short --untracked-files=all` is empty
