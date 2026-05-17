# API Contract Summary

## Endpoints

### `POST /api/planner/tasks`

Purpose:

- create one structured scheduler task

Request:

- `title`
- `dependency`
- `deadline`
- `duration`
- `focus_requirement`
- `reasoning_requirement`
- `neural_arousal_requirement`

Behavior:

- validates full task contract
- rejects invalid scales and invalid deadline / duration
- rejects cyclic or unknown dependencies
- persists explicit task state
- recomputes if daily state already exists

### `PATCH /api/planner/tasks/:taskId`

Purpose:

- update one structured task

Behavior:

- preserves task id
- revalidates dependency graph
- recomputes if daily state exists

### `DELETE /api/planner/tasks/:taskId`

Purpose:

- remove one task

Behavior:

- rejects deletion if another task depends on the task
- recomputes if tasks remain and daily state exists

### `POST /api/planner/daily-state`

Purpose:

- submit explicit sustainable daily capacities

Request:

- `current_focus_capacity`
- `current_reasoning_capacity`
- `current_neural_arousal`

Behavior:

- rejects values outside `1..5`
- persists explicit daily state
- recomputes if tasks exist

### `POST /api/planner/preview`

Purpose:

- run deterministic schedule preview only

Behavior:

- uses persisted planning context
- calls `runAgentPlannerV1`
- stores request and response snapshot

### `POST /api/planner/conflict-choice`

Purpose:

- submit a single explicit tradeoff choice for the current replan

Request:

- `type`
- `task_id`
- `competing_task_id`
- `choice`

Behavior:

- validates the choice against the latest preview conflict
- applies the choice only to the current replan
- either recomputes preview or moves to explicit follow-up state

## Shared Response Shape

All planner frontend routes return:

```json
{
  "snapshot": {
    "state": "...frontend_integration_v1 slice...",
    "current_action": {
      "kind": "follow_schedule",
      "title": "Follow the current queue",
      "detail": "..."
    }
  }
}
```

Validation errors return:

```json
{
  "error": "human readable reason"
}
```
