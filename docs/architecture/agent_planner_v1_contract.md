# Agent Planner V1 Contract

## Purpose

This contract defines the deterministic single-day scheduler introduced for `daily-planner-v1`.

The scheduler core must remain:

- deterministic
- explainable
- replayable
- bounded
- non-drifting

The scheduler is rule-based. It does not learn, mutate hidden state, infer psychology, or expand beyond a single day.

## Scope

Supported:

- single-day planning only
- structured task intake only
- explicit user-state matching only
- explicit conflict detection only
- event-driven recompute only

Not supported:

- multi-day planning
- autonomous task splitting
- importance scoring
- long-term value scoring
- emotion modeling
- hidden user profiling

## Contract Update

The product requirement defines task fields and scheduler behavior, but some scheduler inputs must also be explicit to keep the engine reproducible.

Agent Planner V1 therefore requires these structured scheduler inputs in addition to task data:

- `date`
- `timezone`
- `now`
- `time_blocks`
- `completed_task_ids`

This is an explicit contract update required by the engineering rules:

- `duration_fits_available_time_block` cannot be evaluated without `time_blocks`
- `dependencies_completed` cannot be evaluated without `completed_task_ids`
- deterministic replay requires `now` and `timezone`

## Input Schema

```ts
type PlannerTaskInput = {
  id: string;
  title: string;
  dependency: string[];
  deadline: string; // ISO datetime
  duration: number; // integer minutes
  focus_requirement: 1 | 2 | 3 | 4 | 5;
  reasoning_requirement: 1 | 2 | 3 | 4 | 5;
  neural_arousal_requirement: 1 | 2 | 3 | 4 | 5;
};

type PlannerUserStateInput = {
  current_focus_capacity: 1 | 2 | 3 | 4 | 5;
  current_reasoning_capacity: 1 | 2 | 3 | 4 | 5;
  current_neural_arousal: 1 | 2 | 3 | 4 | 5;
};

type PlannerTimeBlockInput = {
  id: string;
  start: string; // ISO datetime
  end: string; // ISO datetime
  label: string;
};

type AgentPlannerV1Input = {
  date: string; // YYYY-MM-DD
  timezone: string;
  now: string; // ISO datetime
  tasks: PlannerTaskInput[];
  user_state: PlannerUserStateInput;
  time_blocks: PlannerTimeBlockInput[];
  completed_task_ids: string[];
};
```

## Output Schema

```ts
type TaskTrace = {
  task_id: string;
  outcome: "scheduled" | "unschedulable" | "conflict" | "deferred";
  hard_constraint_results: {
    dependencies_completed: boolean;
    duration_fits_available_time_block: boolean;
    focus_rule_passed: boolean;
    reasoning_rule_passed: boolean;
    neural_arousal_rule_passed: boolean;
  };
  failure_reasons: string[];
  ranking_vector: {
    deadline_pressure: number;
    dependency_unlocking_priority: number;
    state_match_quality: number;
    duration_fit: number;
    stable_tiebreaker: string;
  } | null;
  explanation: string;
};

type ScheduledEntry = {
  task_id: string;
  title: string;
  block_id: string;
  start: string; // ISO datetime
  end: string; // ISO datetime
  queue_position: number;
  explanation: string;
};

type TradeoffDecision = {
  type:
    | "deadline_vs_state_match"
    | "dependency_vs_state_match"
    | "duration_vs_deadline";
  task_id: string;
  competing_task_id: string | null;
  options: string[];
  explanation: string;
};

type AgentPlannerV1Output = {
  schedule_format: "hybrid_timeblock_queue";
  generated_at: string;
  date: string;
  timezone: string;
  recompute_triggers: Array<
    | "new_task_added"
    | "task_completed"
    | "task_skipped"
    | "task_failed"
    | "deadline_changed"
    | "manual_recompute"
    | "user_state_updated"
  >;
  scheduled: ScheduledEntry[];
  unschedulable_task_ids: string[];
  conflicts: TradeoffDecision[];
  decision_trace: TaskTrace[];
};
```

## Invariants

The scheduler must reject input when any of the following is true:

- required fields are missing
- task dimension scales are outside `1..5`
- task ids are duplicated
- time block ids are duplicated
- time blocks overlap
- time blocks are outside the declared `date`
- task dependencies reference missing tasks
- task dependencies are cyclic
- completed task ids reference missing tasks

The scheduler must also guarantee:

- same input, same output
- no hidden state mutation
- no unschedulable task appears in `scheduled`
- no output field exists outside the declared contract

## Hard Constraints

These rules run before ranking.

- `dependencies_completed`
  A task is schedulable only when every task id in `dependency` exists in `completed_task_ids` or has already been scheduled earlier in the same run.
- `duration_fits_available_time_block`
  A task is schedulable only when at least one remaining time block has enough free duration for the full task duration.
- `focus_rule_passed`
  `task.focus_requirement <= user_state.current_focus_capacity`
- `reasoning_rule_passed`
  `task.reasoning_requirement <= user_state.current_reasoning_capacity`
- `neural_arousal_rule_passed`
  `task.neural_arousal_requirement <= user_state.current_neural_arousal`

If any hard constraint fails, the task is rejected from scheduling for that run and must appear in `decision_trace` as `unschedulable`.

## Ranking Pipeline

Eligible tasks are ranked with a stable, explicit pipeline:

1. `deadline_pressure`
   Smaller minutes-to-deadline sorts first.
2. `dependency_unlocking_priority`
   Tasks that unlock more downstream tasks sort first.
3. `state_match_quality`
   Smaller total gap between task requirements and user capacities sorts first.
4. `duration_fit`
   Smaller leftover slack in the chosen time block sorts first.
5. `stable_tiebreaker`
   Lexicographic `task.id`.

No hidden weights are allowed. The vector is stored in `decision_trace`.

## Conflict Detection

Large conflicts are explicit and do not silently resolve themselves.

Detected cases:

- `urgent_task_has_weak_state_match`
  An urgent task is the current deadline leader but has non-perfect state match.
- `non_urgent_task_has_excellent_state_match`
  Another eligible task in the same block has perfect state match and weaker deadline pressure.
- `dependency_unlocking_task_conflicts_with_better_state_match_task`
  A task that unlocks downstream work loses on state match against another eligible task in the same block.
- `urgent_task_exceeds_current_time_block`
  The earliest urgent task cannot fit the current open block.

When a large conflict is raised:

- the scheduler records a `TradeoffDecision`
- the task is not silently scheduled into that contested slot
- arbitration affects the current recompute only

## Conflict Options

`deadline_vs_state_match`

- `deadline_first`
- `state_first`
- `update_state`

`dependency_vs_state_match`

- `unlock_first`
- `state_first`
- `update_state`

`duration_vs_deadline`

- `split_task_manually`
- `do_smaller_complete_task`
- `extend_time_block`

## Recompute Triggers

The only valid recompute triggers are:

- `new_task_added`
- `task_completed`
- `task_skipped`
- `task_failed`
- `deadline_changed`
- `manual_recompute`
- `user_state_updated`

## Replay Example

Input:

```json
{
  "date": "2026-05-16",
  "timezone": "Europe/London",
  "now": "2026-05-16T09:00:00+01:00",
  "tasks": [
    {
      "id": "task-a",
      "title": "Write architecture note",
      "dependency": [],
      "deadline": "2026-05-16T12:00:00+01:00",
      "duration": 60,
      "focus_requirement": 4,
      "reasoning_requirement": 4,
      "neural_arousal_requirement": 3
    },
    {
      "id": "task-b",
      "title": "Reply to partner team",
      "dependency": [],
      "deadline": "2026-05-16T18:00:00+01:00",
      "duration": 30,
      "focus_requirement": 2,
      "reasoning_requirement": 2,
      "neural_arousal_requirement": 2
    }
  ],
  "user_state": {
    "current_focus_capacity": 4,
    "current_reasoning_capacity": 4,
    "current_neural_arousal": 3
  },
  "time_blocks": [
    {
      "id": "block-morning",
      "start": "2026-05-16T09:00:00+01:00",
      "end": "2026-05-16T11:00:00+01:00",
      "label": "Morning"
    }
  ],
  "completed_task_ids": []
}
```

Expected behavior:

- `task-a` is eligible and scheduled first because it has stronger deadline pressure
- `task-b` is eligible and scheduled second if block capacity remains
- identical input must reproduce the same order and trace

## Edge Cases

- If every task fails a hard constraint, `scheduled` is empty and every task must still appear in `decision_trace`.
- If a dependency cycle exists, the scheduler rejects the entire input instead of partially scheduling.
- If an urgent task cannot fit the current block, the scheduler returns a `duration_vs_deadline` conflict instead of splitting it automatically.
- If two tasks are identical on every ranking dimension, `task.id` decides the order.
