Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$repoRootPattern = [regex]::Escape($repoRoot.TrimEnd('\')) + '(\\|/)'
$prodPort = 3001
$runtimeLogDir = Join-Path $repoRoot "logs\runtime"
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$stdoutLog = Join-Path $runtimeLogDir ("planner-prod-{0}.stdout.log" -f $timestamp)
$stderrLog = Join-Path $runtimeLogDir ("planner-prod-{0}.stderr.log" -f $timestamp)
$latestLogInfo = Join-Path $runtimeLogDir "planner-prod-latest.txt"

function Get-Listeners {
  param([int]$Port)

  return @(
    Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
      Sort-Object OwningProcess -Unique
  )
}

function Get-ListenerProcessIds {
  param([int]$Port)

  return @((Get-Listeners -Port $Port | ForEach-Object { $_.OwningProcess }))
}

function Get-ProcessSummary {
  param([int]$ProcessId)

  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $ProcessId" -ErrorAction SilentlyContinue
  if (-not $process) {
    return [pscustomobject]@{
      Name        = "<unknown>"
      CommandLine = "<unknown>"
      PlannerRepo = $false
    }
  }

  $commandLine = if ($process.CommandLine) { $process.CommandLine } else { "<unknown>" }
  return [pscustomobject]@{
    Name        = $process.Name
    CommandLine = $commandLine
    PlannerRepo = $commandLine -match $repoRootPattern
  }
}

function Assert-ProdPortAvailable {
  param([int]$Port)

  $listeners = Get-Listeners -Port $Port
  if (@($listeners).Count -eq 0) {
    return
  }

  foreach ($listener in $listeners) {
    $summary = Get-ProcessSummary -ProcessId $listener.OwningProcess
    if ($summary.PlannerRepo) {
      Write-Error ("Prod port {0} is already occupied by this repo (PID {1}). Run `npm run planner:stop` first.`nCommand: {2}" -f $Port, $listener.OwningProcess, $summary.CommandLine)
      exit 1
    }

    Write-Error ("Prod port {0} is occupied by another process (PID {1}, {2}).`nCommand: {3}" -f $Port, $listener.OwningProcess, $summary.Name, $summary.CommandLine)
    exit 1
  }
}

function Wait-ForProdPort {
  param(
    [int]$Port,
    [int[]]$ExistingProcessIds = @(),
    [int]$TimeoutSeconds = 30
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    $listeners = Get-Listeners -Port $Port
    foreach ($listener in $listeners) {
      if ($ExistingProcessIds -contains $listener.OwningProcess) {
        continue
      }

      $summary = Get-ProcessSummary -ProcessId $listener.OwningProcess
      if ($summary.PlannerRepo) {
        return $listener.OwningProcess
      }
    }

    Start-Sleep -Seconds 1
  }

  return $null
}

function Write-LogHint {
  if (Test-Path $stderrLog) {
    $stderrTail = Get-Content $stderrLog -Tail 20 -ErrorAction SilentlyContinue
    if ($stderrTail) {
      Write-Output "Last stderr lines:"
      $stderrTail | ForEach-Object { Write-Output $_ }
    }
  }

  if (Test-Path $stdoutLog) {
    $stdoutTail = Get-Content $stdoutLog -Tail 20 -ErrorAction SilentlyContinue
    if ($stdoutTail) {
      Write-Output "Last stdout lines:"
      $stdoutTail | ForEach-Object { Write-Output $_ }
    }
  }
}

New-Item -ItemType Directory -Force -Path $runtimeLogDir | Out-Null
Set-Content -Path $stdoutLog -Value "" -Encoding UTF8
Set-Content -Path $stderrLog -Value "" -Encoding UTF8
Set-Content -Path $latestLogInfo -Value @(
  ("started_at: {0}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"))
  ("stdout_log: {0}" -f $stdoutLog)
  ("stderr_log: {0}" -f $stderrLog)
) -Encoding UTF8

Assert-ProdPortAvailable -Port $prodPort
$baselineProcessIds = Get-ListenerProcessIds -Port $prodPort

Push-Location $repoRoot
try {
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
} finally {
  Pop-Location
}

$startCommand = "cd /d `"$repoRoot`" && call npm.cmd run start 1>> `"$stdoutLog`" 2>> `"$stderrLog`""
Start-Process -FilePath "cmd.exe" -ArgumentList "/c", $startCommand -WorkingDirectory $repoRoot -WindowStyle Hidden | Out-Null

$listenerPid = Wait-ForProdPort -Port $prodPort -ExistingProcessIds $baselineProcessIds
if (-not $listenerPid) {
  Write-Output ("Planner prod did not become reachable on port {0} within the timeout window." -f $prodPort)
  Write-LogHint
  exit 1
}

Write-Output ("Planner prod is ready on http://localhost:{0}" -f $prodPort)
Write-Output ("Listening PID: {0}" -f $listenerPid)
Write-Output ("stdout log: {0}" -f $stdoutLog)
Write-Output ("stderr log: {0}" -f $stderrLog)
Write-Output ("latest log pointer: {0}" -f $latestLogInfo)
