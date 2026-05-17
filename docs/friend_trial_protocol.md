# Friend trial protocol

## Goal

Use this protocol to run small friend-scale trials without turning every message into ad hoc product support.

The point of the first trial loop is to learn:

- whether README-only onboarding is enough
- where startup still breaks in real environments
- which planner concepts are confusing without explanation
- which issues are reproducible versus preference-only

## Recommended tester group

Aim for `3` to `10` people across a mix of:

- one non-technical friend
- one lightly technical friend
- one productivity-interested friend
- one person who has never seen the repo before

## Before inviting anyone

1. Check out the candidate release branch.
2. Run `npm run release:check`.
3. Confirm `git status --short --untracked-files=all` is empty.
4. Make sure the friend-facing docs still match the current repo.

Do not start a trial from a red release gate.

## How to invite testers

Suggested message:

```text
I’m looking for a short local trial of a daily planner app.
You don’t need to know Node or my codebase.

Please follow the README only at first.
Do not wait for me unless you are fully blocked.

What I want back:
- whether it started successfully
- anything confusing during setup or use
- screenshots of errors
- the newest log files if startup fails

If you’re up for it, I’ll send the repo link and a short task list.
```

## What to ask testers to do

Ask each tester to try these flows:

1. Launch the app from a fresh checkout or ZIP extract using the README only.
2. Add at least two tasks.
3. Save daily state.
4. Generate or refresh the schedule.
5. Try dragging a scheduled task if the schedule appears.
6. Stop and restart the app once.
7. Report:
   - anything that broke
   - anything they could not find
   - any wording that felt unclear
   - any moment where they were unsure what to do next

## Trial execution rules

- Do not explain the flow before the first attempt.
- Let the tester try README-only onboarding first.
- Record every point where they ask for help.
- Treat confusion as useful signal even if the app still “works.”

## What logs to request

If startup or runtime fails, ask the tester to send:

1. a screenshot of the visible error
2. the newest `launcher-*.log` file from `logs/runtime/`
3. if present, the newest:
   - `planner-prod-*.stdout.log`
   - `planner-prod-*.stderr.log`
4. their Windows version
5. their Node.js version if visible from the launcher or terminal

## How testers should report bugs

Point testers to [FEEDBACK_TEMPLATE.md](../FEEDBACK_TEMPLATE.md) and ask them to use the `bug` section.

The minimum useful bug report is:

- what they expected
- what actually happened
- exact steps they took
- screenshot
- latest log file

## How testers should report confusion

Point testers to the `confusion_report` section in [FEEDBACK_TEMPLATE.md](../FEEDBACK_TEMPLATE.md).

Confusion reports are valuable even when nothing crashes.

Especially capture:

- words they did not understand
- screens where they did not know the next action
- places where they expected automation that was not there

## How testers should report feature requests

Point testers to the `feature_request` section in [FEEDBACK_TEMPLATE.md](../FEEDBACK_TEMPLATE.md).

Treat feature requests as product signal, not immediate implementation work.

Ask:

- what problem they were trying to solve
- what they expected the planner to do
- what workaround they used instead

## Where to store incoming feedback

- raw incoming feedback goes in `reports/trial_feedback/raw/`
- structured triage goes in `reports/trial_feedback/triaged/`
- accepted action items go in `reports/trial_feedback/accepted/`
- rejected or closed-out items go in `reports/trial_feedback/rejected/`

Keep the original wording in raw feedback even if it is messy.

## After each trial session

1. Store the original report in `raw/`.
2. Create a triaged record in `triaged/`.
3. Decide whether it belongs in:
   - `accepted/`
   - `rejected/`
4. If it is a bug, try to replay it locally before acting on it.
5. Only then decide whether it needs:
   - a bugfix
   - a docs change
   - a UX clarification
   - deliberate rejection as out of scope
