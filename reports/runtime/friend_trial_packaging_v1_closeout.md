# Friend Trial Packaging V1 Closeout

## Commands run

- `cmd.exe /c "set WSL_DISTRO_NAME=& set WSL_INTEROP=& powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/check-environment.ps1"`
- `npm run build`
- `npm run dev`
- `powershell.exe -ExecutionPolicy Bypass -File scripts/planner-stop.ps1 -Mode dev`
- `cmd.exe /c "set WSL_DISTRO_NAME=& set WSL_INTEROP=& call scripts\start-planner.bat"`
- `npm run planner:status`
- `npm run planner:restart`
- `npm run planner:stop`
- `rm -f node_modules/.bin/next.cmd`
- `cmd.exe /c "set WSL_DISTRO_NAME=& set WSL_INTEROP=& call scripts\start-planner.bat"` after deleting `next.cmd`

## Validation results

- Environment check:
  Passed from the Windows-side launch path and reported `node v22.22.2` and `npm 10.9.7`.
- First-time startup:
  Passed after deleting `node_modules`.
  The launcher auto-ran `npm install`, then started prod on `3001`, then requested a browser open.
- Repeated startup:
  Passed.
  A second launcher run detected the existing prod PID and did not start a duplicate process.
- Dependency repair:
  Passed.
  After deleting `node_modules/.bin/next.cmd`, the launcher detected incomplete Windows dependencies, reran `npm install`, and then started prod successfully.
- Stop validation:
  Passed for both `planner-stop.ps1 -Mode dev` and `npm run planner:stop`.
- Restart validation:
  Passed after tightening prod ownership detection and waiting for a newly launched repo-owned listener.
- Log validation:
  Passed for timestamped prod stdout/stderr logs and the `planner-prod-latest.txt` pointer file.
  Launcher logs are now readable as UTF-8 text from WSL as well as Windows.

## Startup screenshots or logs

Representative logs from this run:

- `logs/runtime/launcher-20260517-203433.log`
  First-time launch from no `node_modules`
- `logs/runtime/launcher-20260517-203849.log`
  Windows dependency repair path after removing `node_modules/.bin/next.cmd`
- `logs/runtime/planner-prod-20260517-203941.stdout.log`
  Latest successful prod start stdout log
- `logs/runtime/planner-prod-20260517-203941.stderr.log`
  Latest successful prod start stderr log
- `logs/runtime/planner-prod-latest.txt`
  Pointer to the latest prod log pair

Notable excerpts:

```text
Installing or repairing project dependencies for Windows startup...
changed 1 package, and audited 499 packages in 49s
Planner prod is ready on http://localhost:3001
Opened http://localhost:3001
```

## Runtime assumptions

- Windows native Node is the supported runtime for the friend launcher.
- The friend-facing launcher should be started from Windows Explorer, Command Prompt, or PowerShell.
- WSL bash launching Windows Node is intentionally rejected by `scripts/check-environment.ps1`.
- First launch may require internet access for `npm install`.

## Known limitations

- Next.js build output includes Unicode glyphs that can appear as mojibake when captured through some Windows console code pages.
- The batch launcher keeps the window open for a short success timeout and pauses on failure; this is intentional so testers can screenshot the outcome.
- Browser auto-open still depends on the local Windows default browser association.
- First-time `npm install` latency is still the longest part of the trial flow.

## Remaining manual steps

- A friend still needs to clone or unzip the repo locally.
- If Node.js is not installed, the friend must install it manually before retrying.
- After the planner is open, the launcher window can be closed; stopping later still requires `npm run planner:stop` from a Windows terminal.

## Git status output

At report authoring time this report and the docs changes for this phase were still uncommitted.
Final cleanliness was rechecked after the final docs/report commit.
