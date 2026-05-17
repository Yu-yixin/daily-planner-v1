# Frontend Integration Report

## Scope

This delivery integrates `agent-planner-v1` into the main Next.js frontend without rewriting scheduler ranking or hard-constraint logic.

Implemented areas:

- explicit task creation and update flow
- explicit daily state submission flow
- preview-only schedule generation flow
- conflict resolution modal and one-replan choice handling
- deterministic recompute through persisted planning context
- explicit persistence for tasks, daily state, latest preview, and conflict state

Non-goals preserved:

- no new scheduler dimensions
- no adaptive learning
- no multi-day planning
- no background mutation endpoints
- no frontend-side ranking logic

## Architecture

The integration adds a new explicit persistence slice at `PlannerState.frontend_integration_v1`.

Persisted fields:

- `tasks`
- `daily_state`
- `completed_task_ids`
- `planning_context`
- `latest_schedule_preview`
- `conflict_state`

The UI does not compute ranking or constraints. It only:

- collects structured input
- sends typed requests to backend routes
- renders scheduler output
- displays tradeoff choices returned by the scheduler

The backend integration service is responsible for:

- validating explicit frontend state
- building deterministic scheduler input
- running `runAgentPlannerV1`
- storing the latest preview snapshot
- mapping conflict choices to current-replan-only preview overrides

## Determinism

Frontend determinism is preserved by persisting a planning context:

- `date`
- `timezone`
- `now`
- `time_blocks`

Manual recompute reuses the persisted context instead of reading a fresh clock each time. This keeps repeated previews byte-stable for the same saved state.

## Conflict Handling

Supported conflict types:

- `deadline_vs_state_match`
- `dependency_vs_state_match`
- `duration_vs_deadline`

Supported current-replan mappings:

- `deadline_first`: defer the competing task for that preview
- `unlock_first`: defer the competing task for that preview
- `state_first`: defer the focal conflict task for that preview
- `do_smaller_complete_task`: defer the oversized urgent task for that preview
- `extend_time_block`: deterministically extend the active block for that preview if it remains legal
- `update_state`: require explicit state update before the next preview
- `split_task_manually`: require explicit task edit before the next preview

No internal weights are exposed in the UI.

## Validation Coverage

Covered by tests:

- invalid task rejection
- invalid state rejection
- invalid dependency rejection
- task creation to schedule generation
- state update to recompute
- conflict choice to recompute
- schedule rendering
- conflict modal rendering
- five-dot scoring behavior
- deterministic preview replay for the same persisted frontend state

## Files Added Or Reworked

Core integration:

- `src/lib/planner-frontend-integration/schema.ts`
- `src/lib/planner-frontend-integration/store.ts`
- `src/lib/planner-frontend-integration/service.ts`

UI:

- `src/components/planner-shell.tsx`
- `src/components/planner-schedule-view.tsx`
- `src/components/conflict-resolution-modal.tsx`
- `src/components/five-dot-rating.tsx`

API:

- `src/app/api/planner/tasks/route.ts`
- `src/app/api/planner/tasks/[taskId]/route.ts`
- `src/app/api/planner/daily-state/route.ts`
- `src/app/api/planner/preview/route.ts`
- `src/app/api/planner/conflict-choice/route.ts`
