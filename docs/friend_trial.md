# Friend trial guide

## Prerequisites

Use a normal Windows environment for this repo.

You need:

- Windows
- Node.js for Windows available in PATH
- npm available in PATH

Do not launch the trial flow from WSL bash. The supported path is Windows Explorer, Command Prompt, or PowerShell.

## First startup

1. Open the repo folder in Windows Explorer.
2. Double-click [scripts/start-planner.bat](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/scripts/start-planner.bat).
3. The launcher checks Node and npm.
4. If dependencies are missing, it runs `npm install` for you.
5. If the repo already has `node_modules` but Windows startup files are incomplete, it repairs them automatically.
6. The launcher starts the planner on `http://localhost:3001`.
7. Your browser should open automatically.

Logs are written into `logs/runtime/`.

## Normal startup

After the first install, the same double-click flow should be faster:

1. Double-click `scripts/start-planner.bat`
2. Wait for the success message
3. Use the planner in your browser

If the planner is already running, the launcher will tell you and open the existing browser session instead of starting a duplicate copy.

## Stopping the planner

From a Windows terminal in the repo:

```powershell
npm run planner:stop
```

That stops the planner production server on port `3001` without blindly killing unrelated Node processes.

## Updating the repo

If you pull new changes:

1. Close the planner with `npm run planner:stop`
2. Pull the updated repo
3. Double-click `scripts/start-planner.bat` again

If dependencies changed and `node_modules` is missing, the launcher will install them again.
If the repo was previously used from WSL or another mixed setup, the launcher may also repair Windows-side dependency files before starting.

## Common failures

### Node.js or npm missing

The launcher tells you that Node.js or npm is not available.

What to do:

1. Install Node.js for Windows
2. Reopen the repo folder
3. Run the launcher again

### Port 3001 occupied

The launcher says the planner is already running or another process is using port `3001`.

What to do:

1. Run `npm run planner:status`
2. If this repo owns the port, run `npm run planner:stop`
3. Launch again

### First launch is slow

That usually means the launcher is running `npm install` or rebuilding the app. This is expected on the first startup or after dependency changes.

### Browser did not open

Open this URL manually:

`http://localhost:3001`

If that still does not work, share the newest logs from `logs/runtime/`.

## Where to send logs

When reporting a failure, send:

1. A screenshot of the launcher window
2. The newest `launcher-*.log` file from `logs/runtime/`
3. If present, the newest `planner-prod-*.stdout.log` and `planner-prod-*.stderr.log` files from `logs/runtime/`

The file [logs/runtime/planner-prod-latest.txt](/mnt/c/Users/yuyix/Desktop/daily-planner-v1/logs/runtime/planner-prod-latest.txt) points to the latest prod log pair after a successful production start.
