# End-To-End Usage Demo

## Demo Flow

1. Open the homepage.
2. Create a task with:
   - title
   - deadline
   - duration
   - focus requirement
   - reasoning requirement
   - neural arousal requirement
3. Save daily state with the three five-dot inputs.
4. Let the preview route recompute and render the hybrid timeblock queue.
5. If the scheduler returns a major tradeoff, open the conflict modal.
6. Pick one explicit option and submit it.
7. Review the recomputed preview or follow the prompt to update state / split a task.

## Example Task

- Title: `Write planner contract`
- Deadline: `2026-05-17 12:00`
- Duration: `60`
- Focus: `4`
- Reasoning: `4`
- Neural arousal: `3`

## Example Conflict Flow

1. Add `Finish deadline brief` for 90 minutes in a 60-minute active block.
2. Add `Send short update` for 30 minutes.
3. Save daily state.
4. The scheduler returns a `duration_vs_deadline` conflict.
5. Choose `do_smaller_complete_task`.
6. The preview re-runs for the current replan and schedules the smaller task first.

## Evidence

The complete flow is covered by:

- `tests/planner-shell.test.tsx`
- `tests/planner-frontend-integration.test.tsx`
- `tests/planner-conflict-choice-route.test.ts`
