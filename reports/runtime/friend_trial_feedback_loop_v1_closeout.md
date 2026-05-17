# Friend Trial Feedback Loop V1 Closeout

## Number of testers

- external testers completed: `0`
- internal dry-run onboarding replays completed: `1`

This branch establishes the feedback loop and validates the process locally.

It does **not** claim that real external friend usage has already happened.

## Onboarding results

Internal dry-run path:

- cloned the repo into `C:\Users\yuyix\Desktop\daily-planner-v1-friend-trial-dry-run-20260517-2203`
- launched the app through the root-level `start-planner.bat`
- allowed the first-run dependency install and production build to complete
- confirmed browser launch was requested for `http://localhost:3001`
- confirmed runtime logs were created

Observed onboarding signals:

- README-first Windows launch path still works for a fresh checkout
- first launch remains dependency-install and build heavy
- the launcher still produces some console mojibake in WSL-observed output, but the underlying log files are readable and useful

## Startup success rate

Current measured pre-trial baseline:

- external startup success rate: `not measured yet`
- internal dry-run startup success rate: `1/1`

Baseline interpretation:

- the friend-trial startup path is ready to test with real users
- external success distribution remains unknown until actual friend trials happen

## Reproduced issues

No real external bug reports exist yet on this branch, so there are no externally sourced reproduced issues to list.

Internal observations worth watching during upcoming trials:

- first launch latency due to `npm install` and `next build`
- possible confusion around when to send launcher logs versus planner prod logs
- console encoding noise when logs are observed from WSL-adjacent environments

## Top confusion points

Not yet measured from real external users.

Predicted high-risk confusion points to watch for:

- whether the tester understands they should double-click `start-planner.bat`
- whether they know to stop and restart with the provided scripts instead of rerunning random commands
- whether “save daily state” and “generate / recompute schedule” are obvious concepts without verbal guidance
- whether “ordered queue” and “current action” are immediately understandable terms

## Accepted feedback

No accepted external feedback items yet.

The storage path is now ready for them:

- `reports/trial_feedback/raw/`
- `reports/trial_feedback/triaged/`
- `reports/trial_feedback/accepted/`

## Rejected feedback

No rejected external feedback items yet.

The rejection workflow is now documented and ready in:

- `docs/feedback_triage.md`
- `reports/trial_feedback/rejected/`

## Repeated patterns

No real-user repeated patterns are available yet because the external trial has not started.

The pipeline is prepared to track:

- repeated onboarding failures
- repeated startup failures
- repeated UX confusion
- repeated feature requests

## Next phase recommendations

1. Send the current repo to `3` to `5` friends with the README and no verbal walkthrough at first.
2. Ask each tester to follow the flow in `docs/friend_trial_protocol.md`.
3. Store every incoming report in `reports/trial_feedback/raw/` before interpreting it.
4. Triaged items should be classified immediately so bug reports do not blend with preference requests.
5. After the first few testers, review repeated patterns before making product changes.

## Git status output

Target final state for this branch:

- `git status --short --untracked-files=all` is empty
