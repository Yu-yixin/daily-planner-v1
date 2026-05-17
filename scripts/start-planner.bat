@echo off
setlocal

set SCRIPT_DIR=%~dp0
set REPO_ROOT=%SCRIPT_DIR%..

cd /d "%REPO_ROOT%"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%start-planner.ps1"
set EXIT_CODE=%ERRORLEVEL%

if not "%EXIT_CODE%"=="0" (
  echo.
  echo Planner launch failed. Please keep this window open long enough to read the message above.
  echo If needed, share the logs from logs\runtime with the project owner.
  pause
  exit /b %EXIT_CODE%
)

echo.
echo Planner launcher completed. This window will close automatically in 10 seconds.
timeout /t 10 >nul
exit /b 0
