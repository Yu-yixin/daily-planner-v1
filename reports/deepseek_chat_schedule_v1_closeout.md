# deepseek_chat_schedule_v1 closeout

## branch

- `feature/deepseek-chat-schedule-v1`

## commits

- `6477e96` `feat(state): persist task and schedule json state`
- `350dd8e` `feat(ai): add DeepSeek chat response contract`
- `f293b3e` `feat(schedule): validate chat-driven schedule updates`
- `aaac70e` `feat(chat): connect frontend chat to backend pipeline`
- `ef0e90d` `feat(ui): render chat and draggable today schedule`

## files changed by worker

### schema_state_worker

- `src/lib/state/schema.ts`
- `src/lib/state/store.ts`
- `data/tasks.json`
- `data/schedule.json`
- `data/conversation.json`
- `data/user_state.json`
- `tests/state-store.test.ts`

### ai_contract_worker

- `src/lib/ai/deepseek.ts`
- `src/lib/ai/prompt.ts`
- `src/lib/ai/parse.ts`
- `tests/ai-contract.test.ts`

### scheduler_validation_worker

- `src/lib/scheduler/validate.ts`
- `src/lib/scheduler/apply-updates.ts`
- `tests/scheduler-validate.test.ts`

### chat_api_worker

- `src/app/api/chat/route.ts`
- `tests/chat-route.test.ts`

### drag_api_worker

- `src/app/api/schedule/drag/route.ts`
- `tests/schedule-drag-route.test.ts`

### frontend_worker

- `src/components/chat-panel.tsx`
- `src/components/today-schedule.tsx`
- `src/components/planner-shell.tsx`
- `src/app/page.tsx`
- `tests/planner-shell.test.tsx`

## validation commands and results

- `npm test`
  - passed
  - `14` test files, `42` tests passed
- `npm run lint`
  - passed
- `npm run build`
  - passed
  - Next.js production build completed successfully on May 16, 2026
- `git status --short --untracked-files=all`
  - passed
  - output was empty

## manual demo result

### input_1

- Input: `我今天要复习概率、写AI日程app，还要健身，但我现在有点累`
- Result: verified through `tests/chat-route.test.ts` and `tests/planner-shell.test.tsx`
- Outcome:
  - assistant asked a clarification question first
  - `needs_user_reply` returned `true`
  - no invalid JSON patch was written to local state

### input_2

- Input: `我现在有两个小时，概率比较重要，健身可以晚点，app今天至少要跑通交互`
- Result: verified through contract, scheduler, route, and UI tests with mocked DeepSeek structured output
- Outcome:
  - task updates can be created safely
  - schedule blocks can be created safely
  - assistant reply is rendered in the chat panel
  - today schedule UI renders persisted blocks

### drag_test

- Action: drag one schedule block to a new time slot
- Result: verified through `tests/schedule-drag-route.test.ts` and `tests/planner-shell.test.tsx`
- Outcome:
  - `schedule.json` update path is exercised
  - dragged block `lock_level` becomes `hard`
  - refreshed server state rehydrates from persisted backend JSON

## known limitations

- Live DeepSeek API behavior was not exercised in validation because no real `DEEPSEEK_API_KEY` was used during automated verification; the contract layer is covered with mocked responses instead.
- `rest_suggestion` is surfaced to the frontend, but the backend does not auto-insert a rest block yet; it keeps state safe and leaves that final write decision conservative.
- The initial page load reads directly from the local JSON state on the server rather than introducing a separate new bootstrap API route.
- The drag route shipped in the same integration commit as the chat route instead of its own standalone commit, although the code and tests remain separated by file ownership.

## final git status

- clean
