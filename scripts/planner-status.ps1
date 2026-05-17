Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$repoRootPattern = [regex]::Escape($repoRoot.TrimEnd('\')) + '(\\|/)'
$portConfig = @(
  @{ Role = "dev"; Port = 3000 },
  @{ Role = "prod"; Port = 3001 }
)

function Get-ListenerRows {
  param(
    [string]$Role,
    [int]$Port,
    [string]$RepoRoot
  )

  $listeners = @(
    Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
      Sort-Object OwningProcess -Unique
  )

  if ($listeners.Count -eq 0) {
    return @(
      [pscustomobject]@{
        Role        = $Role
        Port        = $Port
        State       = "free"
        PID         = $null
        ProcessName = $null
        PlannerRepo = $false
        CommandLine = $null
      }
    )
  }

  $rows = @()
  foreach ($listener in $listeners) {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
    $commandLine = if ($process -and $process.CommandLine) { $process.CommandLine } else { "<unresolved>" }
    $processName = if ($process -and $process.Name) { $process.Name } else { "<unresolved>" }
    $plannerRepo = $false

    if ($commandLine -ne "<unresolved>") {
      $plannerRepo = $commandLine -match $repoRootPattern
    }

    $rows += [pscustomobject]@{
      Role        = $Role
      Port        = $Port
      State       = "listening"
      PID         = $listener.OwningProcess
      ProcessName = $processName
      PlannerRepo = $plannerRepo
      CommandLine = $commandLine
    }
  }

  return $rows
}

$results = @()
foreach ($entry in $portConfig) {
  $results += Get-ListenerRows -Role $entry.Role -Port $entry.Port -RepoRoot $repoRoot
}

foreach ($result in $results) {
  if ($result.State -eq "free") {
    Write-Output ("[{0}] port {1}: free" -f $result.Role, $result.Port)
    continue
  }

  $ownerLabel = if ($result.PlannerRepo) { "planner repo" } else { "other process" }
  Write-Output ("[{0}] port {1}: listening (PID {2}, {3}, {4})" -f $result.Role, $result.Port, $result.PID, $result.ProcessName, $ownerLabel)
  if ($result.CommandLine) {
    Write-Output ("  command: {0}" -f $result.CommandLine)
  }
}
