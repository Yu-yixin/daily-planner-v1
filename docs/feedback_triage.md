# Feedback triage workflow

## Goal

Turn friend-trial feedback into a repeatable engineering loop instead of a pile of chat messages.

Every incoming item should end up in one of four states:

- preserved raw
- triaged
- accepted
- rejected

## Triage categories

Use exactly one primary category for each item:

- `startup_failure`
- `onboarding_confusion`
- `runtime_bug`
- `scheduler_bug`
- `UX_confusion`
- `feature_request`
- `performance_issue`
- `documentation_gap`
- `false_positive`

## Required triage fields

Each triaged item should capture:

- `id`
- `source`
- `date_received`
- `category`
- `severity`
- `reproducibility`
- `user_impact`
- `root_cause_hypothesis`
- `proposed_next_action`
- `linked_raw_feedback`
- `linked_logs`

## Severity guidance

- `high`: blocks startup, data flow, or core planner usage
- `medium`: major confusion, broken secondary flow, or repeated friction
- `low`: isolated copy issue, cosmetic friction, or minor preference

## Reproducibility guidance

- `reproduced`
- `partially_reproduced`
- `not_reproduced`
- `insufficient_information`

Do not accept a bug into engineering work without at least a reproducibility judgment.

## Accepted vs rejected rules

Accept when:

- the issue is reproducible
- the issue clearly harms onboarding or core usage
- the issue is a real bug or repeated confusion pattern
- the required fix fits the current product scope

Reject when:

- it is out of scope for the current trial
- it is unreproducible after reasonable follow-up
- it is intentional behavior
- it duplicates existing feedback
- it is preference-only with no repeated pattern yet

## Reproduction contract

For every accepted bug:

1. replay the reported steps locally
2. note the exact environment assumptions
3. link the relevant logs
4. write down the smallest reproducible path
5. separate observed behavior from root-cause hypothesis

Do not skip straight from “friend said it broke” to “ship a fix.”

## Suggested file flow

1. Create `reports/trial_feedback/raw/YYYY-MM-DD_<tester>_<slug>.md`
2. Create `reports/trial_feedback/triaged/YYYY-MM-DD_<id>.md`
3. Move decision summary into either:
   - `reports/trial_feedback/accepted/`
   - `reports/trial_feedback/rejected/`

The triaged and accepted/rejected entries may reference the same raw item.

Starter templates are available in:

- `reports/trial_feedback/raw/feedback_raw_template.md`
- `reports/trial_feedback/triaged/feedback_triage_template.md`
- `reports/trial_feedback/accepted/accepted_feedback_template.md`
- `reports/trial_feedback/rejected/rejected_feedback_template.md`

## Pattern review cadence

After every few reports, scan for:

- repeated onboarding failures
- repeated startup failures
- repeated misunderstood terminology
- repeated feature requests pointing to the same unmet need

Prioritize repeated patterns over one-off opinions.

## No-sprawl policy

- one friend request does not justify a rewrite
- one vague preference does not become roadmap truth
- fix reproducible failures before broadening scope
- docs gaps and terminology confusion often deserve action before features
