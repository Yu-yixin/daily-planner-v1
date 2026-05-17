# Feedback Template

Copy the section that fits your report and fill it in.

## Bug report

```yaml
type: bug
windows_version:
node_version:
startup_path:
  - start-planner.bat
  - scripts/start-planner.bat
  - npm run planner:prod
expected_behavior:
actual_behavior:
reproduction_steps:
screenshots:
latest_log:
notes:
```

## UX feedback

```yaml
type: ux_feedback
windows_version:
node_version:
startup_path:
first_impression:
what_felt_clear:
what_felt_confusing:
what_you_expected:
what_you_tried:
screenshots:
latest_log:
notes:
```

## Confusion report

```yaml
type: confusion_report
windows_version:
node_version:
startup_path:
where_you_got_stuck:
what_you_thought_would_happen:
what_you_tried_next:
what_words_or_labels_felt_unclear:
screenshots:
latest_log:
notes:
```

## Feature request

```yaml
type: feature_request
windows_version:
node_version:
startup_path:
problem_you_were_trying_to_solve:
what_you_expected_the_planner_to_do:
what_happened_instead:
workaround_if_any:
screenshots:
latest_log:
notes:
```

## Log instructions

Attach:

- a screenshot of the launcher window if startup failed
- the newest `launcher-*.log` file from `logs/runtime/`
- if present, the newest `planner-prod-*.stdout.log` and `planner-prod-*.stderr.log`
