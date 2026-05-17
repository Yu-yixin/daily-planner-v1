# Known Issues

## Current release assumptions

- Windows is the supported trial runtime.
- Windows native Node is the documented default.
- WSL mixed startup is intentionally not supported for the friend-trial path.

## Known limitations

- First startup can be slow because the launcher may run `npm install` and a production build.
- Windows Defender or local antivirus may briefly delay batch or PowerShell launch on first run.
- Browser auto-open can race on slower machines; if the tab does not appear, open `http://localhost:3001` manually.
- The app is local-first and stores runtime state in local JSON files. It is not a synced multi-device product.
- Runtime logs are local files under `logs/runtime/`; they are not uploaded anywhere automatically.

## Trial-specific behavior

- Launching `start-planner.bat` while prod is already running reuses the existing instance instead of starting a duplicate.
- `planner:stop` only targets planner-owned listeners on the configured ports. It does not kill every `node.exe` process.
- If you edit the repo from a mixed runtime setup and Windows launch shims become incomplete, the launcher may repair dependencies by running `npm install` again.

## Current validation gap

- `npm test` is not fully green on this release branch.
- The current failures are `tests/planner-shell.test.tsx` and `tests/planner-frontend-integration.test.tsx`.
- Both failures currently stop on a stale `"Queue 1"` assertion while the startup, build, and lifecycle release checks still pass.
- Treat this as a known repo-quality issue rather than a friend-trial startup blocker.

## Out of scope for this release

- cloud hosting
- Docker packaging
- authentication
- mobile support
- background auto-updates
