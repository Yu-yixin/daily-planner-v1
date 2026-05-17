# Release process

## What counts as release ready

A release candidate is only release ready when all of the following are true:

- `npm run release:check` passes
- the branch is clean
- known issues are documented explicitly
- the intended tag has not been created before the gate turns green

Release quality is an executable contract, not a memory task.

## Mandatory release gate

Run:

```powershell
npm run release:check
```

This gate runs the required checks in order:

1. `npm test`
2. `npm run lint`
3. `npm run build`
4. `npm run planner:status`
5. `git status --short --untracked-files=all`

Behavior:

- fail fast on the first failing step
- print the failing step and command
- return a non-zero exit code on failure
- write a timestamped log to `logs/runtime/`

## How to run the release check

Supported entry points:

- `npm run release:check`
- `scripts\release-check.bat`
- `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\release-check.ps1`

Run the gate from a candidate release commit, not from a dirty working tree.

## Interpreting failures

- If `npm test` fails, the release is blocked. Do not tag a red test release silently.
- If `npm run lint` fails, the release is blocked.
- If `npm run build` fails, the release is blocked.
- If `planner:status` fails, inspect the local lifecycle scripts before retrying.
- If `clean_git` fails, commit or remove local changes and runtime junk before retrying.

The gate intentionally does not auto-fix anything for you.

## Release checklist

1. Confirm the branch contains the release candidate changes you want.
2. Run `npm run release:check`.
3. If the gate passes, confirm the working tree is still clean.
4. Create the release tag.
5. Push the branch and tag.
6. If needed, publish release notes.

## Release tagging process

Only tag after a green release gate.

Example:

```bash
git tag -a daily-planner-trial-v2 -m "GitHub trial release v2"
git push origin <branch-name>
git push origin daily-planner-trial-v2
```

## Rollback expectations

- every public release should have a documented rollback baseline
- rollback instructions should live in the release closeout report
- if a release is discovered to be invalid after tagging, remove the tag locally and publish the corrected rollback guidance before retagging

## Known issue policy

- known issues must be written down explicitly
- red tests cannot silently become “acceptable release debt”
- any release exception requires a written justification in the closeout report
- if the exception affects `npm run release:check`, the release is not considered machine-verifiable
