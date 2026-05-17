Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$prodPort = 3001
$stateDir = Join-Path $repoRoot ".planner"
$stdoutLog = Join-Path $stateDir "planner-prod.out.log"
$stderrLog = Join-Path $stateDir "planner-prod.err.log"

function Get-Listeners {
  param([int]$Port)

  return @(
    Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
      Sort-Object OwningProcess -Unique
  )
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
    PlannerRepo = $commandLine -like "*$repoRoot*"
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
    [int]$TimeoutSeconds = 30
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    $listeners = Get-Listeners -Port $Port
    if (@($listeners).Count -gt 0) {
      return $listeners[0].OwningProcess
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

New-Item -ItemType Directory -Force -Path $stateDir | Out-Null
Set-Content -Path $stdoutLog -Value ""
Set-Content -Path $stderrLog -Value ""

Assert-ProdPortAvailable -Port $prodPort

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

$listenerPid = Wait-ForProdPort -Port $prodPort
if (-not $listenerPid) {
  Write-Output ("Planner prod did not become reachable on port {0} within the timeout window." -f $prodPort)
  Write-LogHint
  exit 1
}

Write-Output ("Planner prod is ready on http://localhost:{0}" -f $prodPort)
Write-Output ("Listening PID: {0}" -f $listenerPid)
Write-Output ("stdout log: {0}" -f $stdoutLog)
Write-Output ("stderr log: {0}" -f $stderrLog)
