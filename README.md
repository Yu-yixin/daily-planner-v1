# daily-planner-v1

A single-day planner with an audited scheduler, explicit planner state, and a stable Windows-first startup flow.

## Preferred runtime

Use Windows native Node as the default runtime for this repo.

This project can be edited from WSL, but the documented startup flow is Windows-first because mixing WSL bash with Windows `node.exe` makes process, port, and log behavior harder to reason about.

## First-time setup

1. Open a Windows terminal in this repo.
2. Run `npm install`.
3. Copy `.env.local` values if you need DeepSeek access.

## Quick start

For a friend trying the app locally:

1. Run `npm install`
2. Run `npm run planner:prod`
3. Open `http://localhost:3001`

## Commands

- `npm run dev`
  Starts the development server on `http://localhost:3000`
- `npm run planner:prod`
  Builds the app, starts the production server on `http://localhost:3001`, and fails clearly if the prod port is already occupied
- `npm run planner:status`
  Shows whether ports `3000` and `3001` are free or occupied, plus the owning process when available
- `npm run planner:stop`
  Stops the planner production server on port `3001` without blindly killing every Node process
- `npm run planner:restart`
  Stops the planner production server on `3001` and starts it again

## Common failure

If startup says the port is occupied:

1. Run `npm run planner:status`
2. If `3001` is owned by this repo, run `npm run planner:stop`
3. Run `npm run planner:prod` again

If you want a detailed explanation of the startup model, see [docs/startup.md](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/docs/startup.md).
