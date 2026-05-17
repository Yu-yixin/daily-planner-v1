Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$repoRootPattern = [regex]::Escape($repoRoot.TrimEnd('\')) + '(\\|/)'
$runtimeLogDir = Join-Path $repoRoot "logs\runtime"
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$launcherLog = Join-Path $runtimeLogDir ("launcher-{0}.log" -f $timestamp)
$checkScript = Join-Path $PSScriptRoot "check-environment.ps1"
$openScript = Join-Path $PSScriptRoot "open-planner.ps1"
$startProdScript = Join-Path $PSScriptRoot "planner-start-prod.ps1"
$statusScript = Join-Path $PSScriptRoot "planner-status.ps1"
$prodPort = 3001

New-Item -ItemType Directory -Force -Path $runtimeLogDir | Out-Null
Set-Content -Path $launcherLog -Value "" -Encoding UTF8

function Write-Launcher {
  param([string]$Message)

  Write-Output $Message
  Add-Content -Path $launcherLog -Value $Message -Encoding UTF8
}

function Invoke-LoggedNativeCommand {
  param(
    [string]$Description,
    [string]$CommandLine
  )

  Write-Launcher $Description
  Write-Launcher "Please wait. Detailed command output will be written into the launcher log."

  $nativeLog = Join-Path $runtimeLogDir ("native-{0}.log" -f ([Guid]::NewGuid().ToString("N")))
  $cmdWithRedirect = "$CommandLine 1> `"$nativeLog`" 2>&1"
  $process = Start-Process -FilePath "cmd.exe" -ArgumentList "/d", "/c", $cmdWithRedirect -WorkingDirectory $repoRoot -PassThru -WindowStyle Hidden
  Wait-Process -Id $process.Id

  if (Test-Path $nativeLog) {
    Get-Content $nativeLog | ForEach-Object {
      Write-Output $_
      Add-Content -Path $launcherLog -Value $_ -Encoding UTF8
    }
    Remove-Item $nativeLog -Force
  }

  if ($process.ExitCode -ne 0) {
    throw ("Command failed while {0}" -f $Description.ToLowerInvariant())
  }
}

function Invoke-LoggedPowerShellScript {
  param(
    [string]$Description,
    [string]$ScriptPath
  )

  Write-Launcher $Description
  try {
    & $ScriptPath 2>&1 | ForEach-Object {
      $line = $_.ToString()
      Write-Output $line
      Add-Content -Path $launcherLog -Value $line -Encoding UTF8
    }
  } catch {
    throw
  }
}

function Get-ProdListeners {
  return @(
    Get-NetTCPConnection -LocalPort $prodPort -State Listen -ErrorAction SilentlyContinue |
      Sort-Object OwningProcess -Unique
  )
}

function Test-WindowsDependenciesReady {
  $requiredPaths = @(
    (Join-Path $repoRoot "node_modules"),
    (Join-Path $repoRoot "node_modules\.bin\next.cmd"),
    (Join-Path $repoRoot "node_modules\next\dist\bin\next")
  )

  foreach ($path in $requiredPaths) {
    if (-not (Test-Path $path)) {
      return $false
    }
  }

  return $true
}

function Get-ProdOwnerSummary {
  $listeners = Get-ProdListeners
  if (@($listeners).Count -eq 0) {
    return $null
  }

  $listener = $listeners[0]
  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
  $commandLine = if ($process -and $process.CommandLine) { $process.CommandLine } else { "<unknown>" }
  $processName = if ($process -and $process.Name) { $process.Name } else { "<unknown>" }

  return [pscustomobject]@{
    PID         = $listener.OwningProcess
    ProcessName = $processName
    CommandLine = $commandLine
    PlannerRepo = $commandLine -match $repoRootPattern
  }
}

Write-Launcher "========================================"
Write-Launcher "Daily Planner Friend Trial Launcher"
Write-Launcher "========================================"
Write-Launcher ("Launcher log: {0}" -f $launcherLog)
Write-Launcher ""

try {
  Invoke-LoggedPowerShellScript -Description "Checking the local environment..." -ScriptPath $checkScript

  if (-not (Test-WindowsDependenciesReady)) {
    Invoke-LoggedNativeCommand -Description "Installing or repairing project dependencies for Windows startup..." -CommandLine "npm.cmd install"
  } else {
    Write-Launcher "Dependencies already present. Skipping npm install."
  }

  $existingProd = Get-ProdOwnerSummary
  if ($existingProd) {
    if ($existingProd.PlannerRepo) {
      Write-Launcher ("Planner is already running on http://localhost:{0} (PID {1}). No new instance was started." -f $prodPort, $existingProd.PID)
      Write-Launcher "Opening the existing planner in your browser..."
      Invoke-LoggedPowerShellScript -Description "Opening the planner in your browser..." -ScriptPath $openScript
      Write-Launcher ("If you need a clean restart later, run: npm run planner:restart")
      exit 0
    }

    throw ("Port {0} is already occupied by another process (PID {1}, {2}). Close that process or change your local setup before retrying." -f $prodPort, $existingProd.PID, $existingProd.ProcessName)
  }

  Invoke-LoggedPowerShellScript -Description "Starting the planner production server..." -ScriptPath $startProdScript
  Invoke-LoggedPowerShellScript -Description "Opening the planner in your browser..." -ScriptPath $openScript

  Write-Launcher ""
  Write-Launcher "Planner is running."
  Write-Launcher "Browser launch was requested for http://localhost:3001"
  Write-Launcher "To stop the planner later, run: npm run planner:stop"
  Write-Launcher ("Runtime logs: {0}" -f $runtimeLogDir)
} catch {
  Write-Launcher ""
  Write-Launcher "Planner launch failed."
  Write-Launcher ("What failed: {0}" -f $_.Exception.Message)
  Write-Launcher "Likely next action:"
  Write-Launcher "  - If the message mentions a port, run npm run planner:status"
  Write-Launcher "  - If the message mentions Node.js or npm, install or fix your Windows Node setup"
  Write-Launcher ("Launcher log: {0}" -f $launcherLog)
  Write-Launcher ("Runtime logs: {0}" -f $runtimeLogDir)
  Write-Launcher ""
  Write-Launcher "Current port status:"
  try {
    & $statusScript 2>&1 | Tee-Object -FilePath $launcherLog -Append
  } catch {
    Write-Launcher "Unable to collect planner status after the failure."
  }

  exit 1
}
