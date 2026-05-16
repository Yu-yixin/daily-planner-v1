# Planner State Contract V1

## single_source_of_truth

The planner now persists exactly one authoritative file: `data/current_day.json`.

All server-side planner reads and writes flow through `src/lib/planner-state/store.ts`. Legacy wrappers in `src/lib/state/store.ts` and `src/lib/storage.ts` remain available for compatibility, but they now adapt to the same validated single-file store instead of writing split JSON files.

## stored_vs_derived_state

Stored state in `current_day.json`:

- `tasks`
- `schedule`
- `conversational_intake_snapshot`
- `execution_feedback`
- `planner_metadata`

Derived state:

- `current_task`
- `next_task`
- `remaining_time`
- overdue or UI-only selections

Derived state is computed through pure helpers in `src/lib/planner-state/derived.ts` and is not persisted as planner truth.

## mutation_ownership

Planner mutations are owned by the server.

- `/api/chat` reads planner state, applies model-driven updates, validates the result, and persists through the planner-state store.
- `/api/schedule/drag` reads planner state, applies the drag mutation, validates the result, and persists through the planner-state store.
- Legacy day-service flows still call compatibility adapters, but those adapters also end in the same planner-state store.

No route should write raw planner JSON directly.

## persistence_contract

`src/lib/planner-state/store.ts` enforces the persistence contract:

1. Parse the candidate planner state with the versioned schema.
2. Run centralized validation.
3. Serialize to a temp file beside `current_day.json`.
4. Read and validate the temp file again.
5. Rename the temp file into place atomically.
6. Keep timestamped backups in `data/backups/`.

This prevents invalid planner state from being persisted as truth.

## reconciliation_rules

`src/lib/planner-state/reconcile.ts` provides pure detection for:

- `overlapping_tasks`
- `invalid_times`
- `duplicate_ids`
- `orphan_schedule_references`

`src/lib/planner-state/validate.ts` enforces the write-time invariants:

- supported planner-state version only
- duplicate task ids rejected
- duplicate schedule ids rejected
- duplicate scheduled `task_id` references rejected
- `start_at < end_at`
- schedule sorted by time
- every scheduled `task_id` references a real task

## deepseek_runtime_config

Conversational planning now uses DeepSeek server-side when `DEEPSEEK_API_KEY` is present.

Runtime config:

```bash
DEEPSEEK_API_KEY=your_key_here
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

Server defaults in code:

```ts
const apiKey = process.env.DEEPSEEK_API_KEY;
const baseUrl = process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com";
const model = process.env.DEEPSEEK_MODEL ?? "deepseek-chat";
```

Behavior:

- with `DEEPSEEK_API_KEY`: backend DeepSeek call
- without `DEEPSEEK_API_KEY`: deterministic mock fallback
- finalize on exact phrase `好了，可以去计划了`
- finalize expects strict JSON only
- the API key is never exposed to the frontend

## where_to_put_api_key

Put the DeepSeek API key in:

`/mnt/c/Users/yuyix/Desktop/daily-planner-v1/.env.local`

Example:

```bash
DEEPSEEK_API_KEY=your_key_here
```

`.env.local` is gitignored in this repo.
