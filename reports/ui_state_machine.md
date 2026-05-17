# UI State Machine

## Primary States

### `create_task`

Entry conditions:

- no tasks exist

Visible action:

- task creation form is primary

### `set_daily_state`

Entry conditions:

- tasks exist
- daily state is missing

Visible action:

- daily state form is primary

### `generate_schedule`

Entry conditions:

- tasks exist
- daily state exists
- no preview exists

Visible action:

- generate / recompute button

### `resolve_conflict`

Entry conditions:

- latest preview contains a pending conflict

Visible action:

- conflict banner
- conflict modal

### `update_state`

Entry conditions:

- user chose `update_state`

Visible action:

- state form remains primary

### `split_task_manually`

Entry conditions:

- user chose `split_task_manually`

Visible action:

- task editor remains primary

### `follow_schedule`

Entry conditions:

- preview exists
- no pending conflict
- no pending state update
- no pending manual split

Visible action:

- current action card
- hybrid timeblock queue

## Deterministic Transitions

- `task_added` -> recompute if daily state exists
- `task_updated` -> recompute if daily state exists
- `task_removed` -> recompute if tasks remain and daily state exists
- `state_updated` -> recompute if tasks exist
- `manual_recompute` -> recompute with persisted planning context
- `conflict_choice_submitted` -> either recompute current replan or move to explicit follow-up state

## Forbidden Transitions

- frontend-side ranking
- silent state mutation
- hidden retries with changed scheduler input
- automatic task splitting
