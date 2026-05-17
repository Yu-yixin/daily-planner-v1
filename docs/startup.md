# Startup Model

## Goal

Make `daily-planner-v1` easy to start, inspect, stop, restart, and share without asking a friend to debug process state by hand.

## Runtime decision

The stable documented runtime is Windows native Node.

Why:

- the active `npm` path in this repo resolves through Windows `nvm4w`
- mixing WSL bash with Windows `node.exe` creates confusing process ownership and port visibility
- a friend trying the app locally is more likely to succeed with a plain Windows terminal

WSL is still fine for editing, but it is not the documented primary startup path.

## Ports

- dev: `3000`
- prod: `3001`

This split prevents development and production startup from fighting over the same port.

## Lifecycle commands

- `npm run dev`
  Runs `next dev -p 3000`
- `npm run build`
  Builds the app only
- `npm run start`
  Runs `next start -p 3001`
- `npm run planner:prod`
  Runs the PowerShell production lifecycle script
- `npm run planner:status`
  Reports whether `3000` and `3001` are free or occupied
- `npm run planner:stop`
  Stops the planner production process on `3001`
- `npm run planner:restart`
  Stops prod, then starts prod again

## Stable flow

For development:

1. Run `npm run dev`
2. Open `http://localhost:3000`

For shareable local production:

1. Run `npm run planner:prod`
2. Open `http://localhost:3001`
3. Run `npm run planner:status` if you want to inspect the process
4. Run `npm run planner:stop` when you are done

## PowerShell lifecycle behavior

`scripts/planner-start-prod.ps1`

- checks whether `3001` is already occupied
- fails clearly if the port belongs to another process
- builds the app before attempting production startup
- starts prod in the background
- waits for the port to become reachable before reporting success

`scripts/planner-status.ps1`

- inspects fixed dev/prod ports
- reports the owning PID and command line when available
- distinguishes between this repo and another process when possible

`scripts/planner-stop.ps1`

- targets the configured planner port instead of every Node process
- refuses to kill unrelated listeners
- waits for the port to become free before reporting success

## Troubleshooting

If `planner:prod` fails because `3001` is occupied:

1. Run `npm run planner:status`
2. If the listener belongs to this repo, run `npm run planner:stop`
3. If it belongs to another process, free that port or change your local setup before retrying

If you see different behavior between WSL and Windows:

- trust the Windows-side lifecycle commands and browser access first
- avoid mixing WSL backgrounding tricks with Windows `node.exe`
- use a Windows terminal for startup, stop, and restart
