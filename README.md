# daily-planner-v1

A local-first daily planner with explicit planner state, audited scheduling behavior, and a Windows-friendly trial flow for early testers.

## Quick trial

This repo is currently packaged for Windows-first local sharing.

1. Download or clone the repo on Windows.
2. Open the repo folder.
3. Double-click [start-planner.bat](start-planner.bat).
4. Wait for the launcher to finish checks and open `http://localhost:3001`.

The launcher will:

- check whether Windows `node` and `npm` are available
- install dependencies automatically on first run
- repair Windows-side dependency shims if needed
- build and start the planner on port `3001`
- open the browser automatically
- write runtime logs to `logs/runtime/`

## If startup fails

1. Take a screenshot of the launcher window.
2. Share the newest file from `logs/runtime/`.
3. If the message says the planner is already running, use [stop-planner.bat](stop-planner.bat) or run `npm run planner:restart`.
4. Follow the structured template in [FEEDBACK_TEMPLATE.md](FEEDBACK_TEMPLATE.md).

If you are sharing feedback through GitHub itself, the repository also includes issue templates for bug reports and UX feedback.

## Runtime model

Use Windows native Node as the default runtime for this repo.

The supported friend-trial path is Windows Explorer, Command Prompt, or PowerShell. WSL mixed startup is intentionally not the main documented path because it makes process, port, and log behavior harder to reason about.

If you want AI-backed planning locally, copy `.env.example` to `.env.local` and fill in the provider keys you plan to use. If you leave the keys blank, the deterministic local fallback remains available for the trial flow.

## Commands

- `npm run dev` starts the development server on `http://localhost:3000`
- `npm run planner:prod` builds and starts the production server on `http://localhost:3001`
- `npm run planner:trial` runs the Windows-first friend trial launcher flow
- `npm run planner:status` shows whether ports `3000` and `3001` are free or occupied
- `npm run planner:stop` stops the planner production server on port `3001`
- `npm run planner:restart` restarts the planner production server on `3001`
- `npm run release:check` runs the formal release gate: tests, lint, build, lifecycle status, and clean git

## Release gate

Before tagging or sharing a new release candidate, run `npm run release:check`.

This is the authoritative release-quality gate for the repo. If it fails, the release is blocked.

## Real friend trials

If you are moving from internal validation into real external trials:

1. Run `npm run release:check`
2. Share the repo plus the README with the tester
3. Ask them to follow the README only at first
4. Collect reports using [FEEDBACK_TEMPLATE.md](FEEDBACK_TEMPLATE.md)
5. Store and triage incoming feedback using [docs/friend_trial_protocol.md](docs/friend_trial_protocol.md) and [docs/feedback_triage.md](docs/feedback_triage.md)

## Release docs

- [docs/friend_trial.md](docs/friend_trial.md)
- [docs/friend_trial_protocol.md](docs/friend_trial_protocol.md)
- [docs/feedback_triage.md](docs/feedback_triage.md)
- [docs/release_process.md](docs/release_process.md)
- [docs/trial_release.md](docs/trial_release.md)
- [docs/startup.md](docs/startup.md)
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md)
- [SECURITY_NOTES.md](SECURITY_NOTES.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [release_notes.md](release_notes.md)
