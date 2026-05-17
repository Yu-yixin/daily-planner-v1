param(
  [ValidateSet("prod", "dev", "all")]
  [string]$Mode = "prod"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$repoRootPattern = [regex]::Escape($repoRoot.TrimEnd('\')) + '(\\|/)'
function Get-TargetPorts {
  param([string]$RequestedMode)

  switch ($RequestedMode) {
    "dev" { return @(3000) }
    "prod" { return @(3001) }
    "all" { return @(3000, 3001) }
    default { throw "Unsupported mode '$RequestedMode'." }
  }
}

function Get-PortRole {
  param([int]$Port)

  if ($Port -eq 3000) {
    return "dev"
  }

  return "prod"
}

function Get-Listeners {
  param([int]$Port)

  return @(
    Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
      Sort-Object OwningProcess -Unique
  )
}

function Test-IsPlannerProcess {
  param(
    $Process,
    [string]$RepoRoot
  )

  if (-not $Process) {
    return $false
  }

  if ($Process.Name -ne "node.exe") {
    return $false
  }

  $commandLine = $Process.CommandLine
  if (-not $commandLine) {
    return $false
  }

  return ($commandLine -match $repoRootPattern) -and $commandLine -like "*next*"
}

function Wait-UntilPortFree {
  param(
    [int]$Port,
    [int]$TimeoutSeconds = 15
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    if (@(Get-Listeners -Port $Port).Count -eq 0) {
      return $true
    }

    Start-Sleep -Milliseconds 500
  }

  return @(Get-Listeners -Port $Port).Count -eq 0
}

$targetPorts = Get-TargetPorts -RequestedMode $Mode
$stoppedAny = $false

foreach ($port in $targetPorts) {
  $role = Get-PortRole -Port $port
  $listeners = Get-Listeners -Port $port

  if (@($listeners).Count -eq 0) {
    Write-Output ("[{0}] port {1}: no listening process" -f $role, $port)
    continue
  }

  foreach ($listener in $listeners) {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
    if (-not (Test-IsPlannerProcess -Process $process -RepoRoot $repoRoot)) {
      $processName = if ($process) { $process.Name } else { "<unknown>" }
      $commandLine = if ($process -and $process.CommandLine) { $process.CommandLine } else { "<unknown>" }
      Write-Error ("[{0}] port {1} is occupied by a non-planner process (PID {2}, {3}). Refusing to kill it.`nCommand: {4}" -f $role, $port, $listener.OwningProcess, $processName, $commandLine)
      exit 1
    }

    Write-Output ("[{0}] port {1}: stopping planner process PID {2}" -f $role, $port, $listener.OwningProcess)
    Stop-Process -Id $listener.OwningProcess -Force
    $stoppedAny = $true
  }

  if (-not (Wait-UntilPortFree -Port $port)) {
    Write-Error ("[{0}] port {1} is still occupied after stop." -f $role, $port)
    exit 1
  }

  Write-Output ("[{0}] port {1}: stopped" -f $role, $port)
}

if (-not $stoppedAny) {
  Write-Output "No planner process was running on the targeted port(s)."
}
