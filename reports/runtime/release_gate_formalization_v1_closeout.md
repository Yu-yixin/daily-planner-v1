# Release Gate Formalization V1 Closeout

## Release gate definition

Authoritative command:

```bash
npm run release:check
```

Implemented gate order:

1. `npm test`
2. `npm run lint`
3. `npm run build`
4. `npm run planner:status`
5. `git status --short --untracked-files=all`

Implemented behavior:

- sequential and deterministic
- fail fast on first failure
- non-zero exit code on failure
- human-readable PASS/FAIL summary
- timestamped log persisted under `logs/runtime/`

Supporting entry points:

- `scripts/release-check.ps1`
- `scripts/release-check.bat`

## Commands executed

Green gate:

- `npm run release:check`

Intentional failure replay:

- created temporary file: `tests/release-gate-intentional-failure.test.ts`
- `npm run release:check`
- removed temporary file

Dirty git rejection replay:

- created temporary file: `RELEASE_GATE_DIRTY_CHECK.tmp`
- `npm run release:check`
- removed temporary file

Lifecycle regression replay:

- `npm run planner:prod`
- `npm run planner:status`
- `npm run planner:stop`
- `npm run planner:status`

## Intentional failure results

Observed behavior:

- gate failed in the first step: `npm_test`
- no later release steps were executed after the failing test step
- exit code was non-zero
- failure summary printed:
  - failed step: `npm_test`
  - command: `npm.cmd test`

Representative failure detail:

- injected failing assertion: `expected 1 to be 2`
- summary: `[FAIL] release gate failed`

Semantic conclusion:

- red tests are now executable release blockers
- the gate does not silently continue into lint, build, lifecycle, or git cleanliness after a red test step

## Dirty git rejection results

Observed behavior:

- the gate passed `npm_test`, `lint`, `build`, and `lifecycle_status`
- the gate failed on `clean_git`
- the dirty file was printed directly in terminal output:

```text
?? RELEASE_GATE_DIRTY_CHECK.tmp
```

- failure summary printed:
  - failed step: `clean_git`
  - command: `git status --short --untracked-files=all`

Semantic conclusion:

- a dirty working tree is now an explicit release blocker
- runtime logs remain ignored, so the gate does not self-fail because of its own log files

## Green gate results

Final green replay passed end-to-end:

- `npm test`: passed
- `npm run lint`: passed
- `npm run build`: passed
- `npm run planner:status`: passed
- `git status --short --untracked-files=all`: empty
- final summary: `[PASS] release gate passed`

Representative log:

- `logs/runtime/release-check-20260517-215208.log`

Lifecycle regression replay also passed:

- `planner:prod` started the app on port `3001`
- `planner:status` showed the prod listener
- `planner:stop` released port `3001`
- final `planner:status` showed both `3000` and `3001` free

## Remaining limitations

- `release:check` is intentionally local-only; it does not provide remote CI enforcement
- the gate runtime is not short because it runs the full test suite and production build
- test and build output can still include non-failing warning noise such as:
  - Vite CJS deprecation warnings
  - `MODULE_TYPELESS_PACKAGE_JSON` warnings from replay imports
- those warnings are visible but do not currently fail the release gate

## Git status output

Final target state:

- `git status --short --untracked-files=all` is empty
