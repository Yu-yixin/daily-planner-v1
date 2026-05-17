# Planner State Contract V1 Closeout

## Branch

`feature/planner-state-contract-v1`

## Code Commits

- `6c33ce8` `feat(state): centralize validated planner persistence`
- `81b3f00` `feat(ai): harden DeepSeek conversational runtime`

## Summary

This phase introduced a versioned planner-state contract backed by `data/current_day.json`, moved compatibility layers onto a centralized validated store, added pure derived-state and reconciliation helpers, and hardened DeepSeek as the backend conversational runtime with deterministic fallback when no server key is configured.

## Validation Summary

- `npm test`: passed
- `npm run lint`: passed
- `npm run build`: passed
- `git status --short --untracked-files=all`: clean after the docs commit for this report

## single_source_of_truth

- Authoritative planner state file: `data/current_day.json`
- Split files such as `tasks.json`, `schedule.json`, `conversation.json`, and `user_state.json` are no longer written as truth by the app runtime.

## stored_vs_derived_state

Stored planner truth:

- `tasks`
- `schedule`
- `conversational_intake_snapshot`
- `execution_feedback`
- `planner_metadata`

Derived only:

- `current_task`
- `next_task`
- `remaining_time`
- UI-only selections and other ephemeral state

## mutation_ownership

- Central store: `src/lib/planner-state/store.ts`
- Schema: `src/lib/planner-state/schema.ts`
- Validation: `src/lib/planner-state/validate.ts`
- Derived selectors: `src/lib/planner-state/derived.ts`
- Reconciliation: `src/lib/planner-state/reconcile.ts`
- Compatibility adapters: `src/lib/planner-state/adapters.ts`

Routes now persist through the centralized store path, including `/api/chat` and `/api/schedule/drag`.

## persistence_contract

Write flow:

1. Parse with the planner-state schema.
2. Validate invariants centrally.
3. Write a temp file.
4. Re-read and validate the temp file.
5. Rename temp file to `current_day.json`.
6. Keep a timestamped backup.

## reconciliation_rules

Detected by pure functions:

- `overlapping_tasks`
- `invalid_times`
- `duplicate_ids`
- `orphan_schedule_references`

## deepseek_runtime_config

Server-only env vars:

```bash
DEEPSEEK_API_KEY=your_key_here
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

Conversational runtime behavior:

- with `DEEPSEEK_API_KEY`: use DeepSeek backend
- without `DEEPSEEK_API_KEY`: use deterministic mock fallback
- no frontend exposure of the key
- strict JSON finalization on exact phrase `好了，可以去计划了`

## where_to_put_api_key

File:

`/mnt/c/Users/yuyix/Desktop/daily-planner-v1/.env.local`

Required line:

```bash
DEEPSEEK_API_KEY=your_key_here
```

Committed: `false`
