# GitHub Trial Release V1 Closeout

## Release summary

- project: `daily-planner-v1`
- branch: `chore/github-trial-release-v1`
- release type: GitHub friend trial
- audience: friends, early testers, lightweight collaborators
- release goal: share a Windows-first local trial that is reproducible, debuggable, and easy to start

## Tag information

- release tag: `daily-planner-trial-v1`
- tag target: closeout commit on `chore/github-trial-release-v1`
- rollback baseline commit: `2c2dc75`
- rollback baseline meaning: last verified friend-trial packaging commit before GitHub release hardening

## Validation results

### Repository hygiene

- `git ls-files .env .env.local .env.example`: only `.env.example` is tracked
- local absolute path scan across tracked docs after cleanup: no remaining `/mnt/c/Users/...` release-facing leaks found
- root-level launchers present: `start-planner.bat`, `stop-planner.bat`, `planner-status.bat`
- runtime logs still ignored under `logs/runtime/`

### Security review

- `.env*` files are ignored except `.env.example`
- secret scan found placeholders or test fixtures only
- no committed runtime log artifacts were added
- no machine-specific absolute path links remain in the public release flow docs

### Command results

- `npm test`: failed
  - `tests/planner-shell.test.tsx`
  - `tests/planner-frontend-integration.test.tsx`
  - both failures currently stop on stale `"Queue 1"` assertions
- `npx vitest run tests/planner-shell.test.tsx tests/planner-frontend-integration.test.tsx`: failed with the same two assertions
- `npm run lint`: passed
- `npm run build`: passed
- `npm run planner:status`: passed
- `npm run planner:prod`: passed
- `npm run planner:restart`: passed
- `npm run planner:stop`: passed

## Startup replay

Fresh clone validation path:

- `C:\Users\yuyix\Desktop\daily-planner-v1-fresh-clone-check-20260517-2113`

Replay steps:

1. Cloned the repository into a clean Windows-accessible directory.
2. Verified there was no preinstalled `node_modules` in the clone.
3. Ran `start-planner.bat` from the clone root.
4. Confirmed environment check passed.
5. Confirmed first-run `npm install` executed automatically.
6. Confirmed production build completed.
7. Confirmed prod listener came up on `http://localhost:3001`.
8. Confirmed launcher requested browser open.
9. Confirmed runtime logs were written into `logs/runtime/`.
10. Confirmed `npm run planner:status` in the clone showed the planner-owned listener.
11. Confirmed `npm run planner:stop` in the clone released port `3001`.

Fresh clone log evidence:

- launcher log: `C:\Users\yuyix\Desktop\daily-planner-v1-fresh-clone-check-20260517-2113\logs\runtime\launcher-20260517-211331.log`
- prod stdout log: `C:\Users\yuyix\Desktop\daily-planner-v1-fresh-clone-check-20260517-2113\logs\runtime\planner-prod-20260517-211426.stdout.log`
- prod stderr log: `C:\Users\yuyix\Desktop\daily-planner-v1-fresh-clone-check-20260517-2113\logs\runtime\planner-prod-20260517-211426.stderr.log`

## Known limitations

- Windows native Node is the supported trial runtime.
- First startup is still dependency-install and build heavy.
- WSL transcript output can show mojibake for some Next.js console glyphs even when the underlying launcher log is readable UTF-8.
- `npm test` is not fully green because two existing UI integration assertions are stale.
- This release does not include cloud hosting, telemetry backend, installer packaging, or cross-platform launchers.

## Rollback instructions

If this release branch needs to be rolled back to the last pre-release-packaging baseline:

```bash
git checkout 2c2dc75
```

If the tag has already been created locally and should be removed:

```bash
git tag -d daily-planner-trial-v1
```

## Git status output

Target final state after the closeout commit and tag:

- `git status --short --untracked-files=all` is empty

## Security review summary

- tracked env files: placeholder-only `.env.example`
- ignored env files: `.env.local` and other `.env*` variants
- release-facing docs: cleaned of local absolute path references
- runtime logs: generated locally and still ignored by Git
- secret scan: no real API keys found in tracked project files during release review

## Remaining manual steps

1. Push `chore/github-trial-release-v1` to GitHub.
2. Push the `daily-planner-trial-v1` tag.
3. Optionally create a GitHub release page using `release_notes.md`.
4. Optionally upload a real screenshot or demo GIF if you want a softer landing page for friends.
