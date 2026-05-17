# GitHub trial release

## What this project is

`daily-planner-v1` is a local-first daily planner meant for friend-scale testing and early feedback.

This release is optimized for:

- Windows local startup
- reproducible lifecycle commands
- logs that are easy to share
- a structured feedback loop

## Current limitations

- Windows is the supported trial runtime.
- The first startup can take a while because dependencies and a production build may be needed.
- This is not a hosted product. Everything runs locally.
- No telemetry backend is enabled; logs are only local files unless the tester shares them manually.

## Startup steps

1. Download or clone the repo on Windows.
2. If you downloaded a ZIP, extract it fully before launching.
3. Open the repo folder.
4. Double-click `start-planner.bat`.
5. Wait for the launcher to finish checks and open `http://localhost:3001`.

## Troubleshooting

- If Node.js or npm is missing, install Node.js for Windows and rerun the launcher.
- If port `3001` is occupied, run `planner-status.bat` or `npm run planner:status`.
- If the planner is already running from this repo, use `stop-planner.bat` or `npm run planner:restart`.
- If the browser does not open, visit `http://localhost:3001` manually.

## Release checklist

For maintainers preparing a new GitHub trial release:

1. Make sure the branch is clean.
2. Run `npm run release:check`.
3. Only create a release tag after the gate passes.
4. Document any explicit limitations in the release closeout report.

## How to send feedback

Use [FEEDBACK_TEMPLATE.md](../FEEDBACK_TEMPLATE.md).

If you are filing feedback on GitHub, use the built-in issue templates for bug reports and UX feedback.

Include:

- your Windows version
- your Node.js version
- whether you used `start-planner.bat` or a terminal command
- what you expected
- what actually happened
- screenshots
- the newest runtime log files

## Known Windows-only constraint

The documented friend-trial flow is Windows-first and intentionally avoids WSL mixed startup.

The app can still be edited from other environments, but the shareable startup path for this release is Windows native Node.

## How to update the repo

1. Stop the planner if it is running.
2. Pull or re-download the repo.
3. Launch `start-planner.bat` again.

If dependencies or Windows-side shims changed, the launcher may run `npm install` again before startup.

## How to stop the app

- Double-click `stop-planner.bat`
- or run `npm run planner:stop`

## Tagging and rollback

- Tag only after a green `npm run release:check`.
- Keep rollback expectations in the release closeout report for that tag.
- If the release gate is red, the release is not considered machine-verifiable.

## How to collect logs

Logs are written to `logs/runtime/`.

For startup issues, send:

- the newest `launcher-*.log`
- the newest `planner-prod-*.stdout.log`
- the newest `planner-prod-*.stderr.log`

`logs/runtime/planner-prod-latest.txt` points to the latest prod log pair after a successful launch.
