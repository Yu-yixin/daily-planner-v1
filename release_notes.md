# GitHub Trial Release v1

## What is included

- Windows-first friend trial launcher
- deterministic dev and prod ports
- lifecycle scripts for start, stop, status, and restart
- runtime log persistence under `logs/runtime/`
- root-level batch launchers for non-technical testers
- structured feedback templates and trial docs

## What is not included

- cloud hosting
- installer packaging
- Docker
- auth
- telemetry backend

## Recommended trial path

1. Download or clone the repo on Windows.
2. Open the repo folder.
3. Double-click `start-planner.bat`.
4. If startup fails, send a screenshot plus the newest file from `logs/runtime/`.

## Known constraints

- Windows native Node is the supported trial runtime.
- First startup can be slow.
- The app is local-first and not synced across devices.
