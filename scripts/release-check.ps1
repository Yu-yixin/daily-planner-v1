Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$runtimeLogDir = Join-Path $repoRoot "logs\runtime"
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$logPath = Join-Path $runtimeLogDir ("release-check-{0}.log" -f $timestamp)
$checkStartedAt = Get-Date
$results = New-Object System.Collections.Generic.List[object]

New-Item -ItemType Directory -Force -Path $runtimeLogDir | Out-Null
Set-Content -Path $logPath -Value "" -Encoding UTF8

function Write-ReleaseLine {
  param([string]$Message)

  Write-Output $Message
  Add-Content -Path $logPath -Value $Message -Encoding UTF8
}

function Invoke-LoggedCommand {
  param(
    [string]$Name,
    [string]$CommandLine
  )

  Write-ReleaseLine ""
  Write-ReleaseLine ("[RUN]  {0}" -f $Name)
  Write-ReleaseLine ("       {0}" -f $CommandLine)

  $startedAt = Get-Date
  $nativeLog = Join-Path $runtimeLogDir ("release-check-native-{0}.log" -f ([Guid]::NewGuid().ToString("N")))
  $cmdWithRedirect = "cd /d `"$repoRoot`" && $CommandLine 1> `"$nativeLog`" 2>&1"
  $process = Start-Process -FilePath "cmd.exe" -ArgumentList "/d", "/c", $cmdWithRedirect -WorkingDirectory $repoRoot -PassThru -WindowStyle Hidden
  Wait-Process -Id $process.Id
  $exitCode = $process.ExitCode
  $duration = [math]::Round(((Get-Date) - $startedAt).TotalSeconds, 2)

  if (Test-Path $nativeLog) {
    Get-Content $nativeLog | ForEach-Object {
      Write-Output $_
      Add-Content -Path $logPath -Value $_ -Encoding UTF8
    }
    Remove-Item $nativeLog -Force
  }

  if ($exitCode -ne 0) {
    $results.Add([pscustomobject]@{
      Name     = $Name
      Command  = $CommandLine
      Status   = "FAIL"
      Duration = $duration
    }) | Out-Null
    throw ("Step '{0}' failed with exit code {1}." -f $Name, $exitCode)
  }

  $results.Add([pscustomobject]@{
    Name     = $Name
    Command  = $CommandLine
    Status   = "PASS"
    Duration = $duration
  }) | Out-Null
  Write-ReleaseLine ("[PASS] {0} ({1}s)" -f $Name, $duration)
}

function Assert-CleanGitState {
  $name = "clean_git"
  $commandLine = "git status --short --untracked-files=all"

  Write-ReleaseLine ""
  Write-ReleaseLine ("[RUN]  {0}" -f $name)
  Write-ReleaseLine ("       {0}" -f $commandLine)

  $startedAt = Get-Date
  $statusLog = Join-Path $runtimeLogDir ("release-check-native-{0}.log" -f ([Guid]::NewGuid().ToString("N")))
  $cmdWithRedirect = "cd /d `"$repoRoot`" && $commandLine 1> `"$statusLog`" 2>&1"
  $process = Start-Process -FilePath "cmd.exe" -ArgumentList "/d", "/c", $cmdWithRedirect -WorkingDirectory $repoRoot -PassThru -WindowStyle Hidden
  Wait-Process -Id $process.Id
  $statusLines = if (Test-Path $statusLog) { @(Get-Content $statusLog) } else { @() }
  $exitCode = $process.ExitCode
  $duration = [math]::Round(((Get-Date) - $startedAt).TotalSeconds, 2)

  if (@($statusLines).Count -gt 0) {
    $statusLines | ForEach-Object {
      Write-Output $_
      Add-Content -Path $logPath -Value $_ -Encoding UTF8
    }
  }
  if (Test-Path $statusLog) {
    Remove-Item $statusLog -Force
  }

  if ($exitCode -ne 0) {
    $results.Add([pscustomobject]@{
      Name     = $name
      Command  = $commandLine
      Status   = "FAIL"
      Duration = $duration
    }) | Out-Null
    throw ("Step '{0}' failed with exit code {1}." -f $name, $exitCode)
  }

  $joinedOutput = ($statusLines -join "`n").Trim()
  if ($joinedOutput.Length -gt 0) {
    $results.Add([pscustomobject]@{
      Name     = $name
      Command  = $commandLine
      Status   = "FAIL"
      Duration = $duration
    }) | Out-Null
    throw "Step 'clean_git' failed because git status is not empty."
  }

  $results.Add([pscustomobject]@{
    Name     = $name
    Command  = $commandLine
    Status   = "PASS"
    Duration = $duration
  }) | Out-Null
  Write-ReleaseLine ("[PASS] {0} ({1}s)" -f $name, $duration)
}

function Write-Summary {
  param(
    [string]$Result,
    [string]$FailureMessage = ""
  )

  Write-ReleaseLine ""
  Write-ReleaseLine "========================================"
  Write-ReleaseLine "Release Check Summary"
  Write-ReleaseLine "========================================"
  Write-ReleaseLine ("Started at: {0}" -f $checkStartedAt.ToString("yyyy-MM-dd HH:mm:ss"))
  Write-ReleaseLine ("Log file:   {0}" -f $logPath)
  Write-ReleaseLine ""

  foreach ($step in $results) {
    Write-ReleaseLine ("- {0}: {1} ({2}s)" -f $step.Name, $step.Status, $step.Duration)
  }

  Write-ReleaseLine ""
  if ($Result -eq "PASS") {
    Write-ReleaseLine "[PASS] release gate passed"
  } else {
    Write-ReleaseLine "[FAIL] release gate failed"
    if ($FailureMessage) {
      Write-ReleaseLine ("Reason: {0}" -f $FailureMessage)
    }
    if ($results.Count -gt 0) {
      $failedStep = $results[$results.Count - 1]
      if ($failedStep.Status -eq "FAIL") {
        Write-ReleaseLine ("Failed step: {0}" -f $failedStep.Name)
        Write-ReleaseLine ("Command:     {0}" -f $failedStep.Command)
      }
    }
  }
}

Write-ReleaseLine "========================================"
Write-ReleaseLine "Daily Planner Release Check"
Write-ReleaseLine "========================================"
Write-ReleaseLine ("Repo root: {0}" -f $repoRoot)
Write-ReleaseLine ("Log file:  {0}" -f $logPath)

try {
  Invoke-LoggedCommand -Name "npm_test" -CommandLine "npm.cmd test"
  Invoke-LoggedCommand -Name "lint" -CommandLine "npm.cmd run lint"
  Invoke-LoggedCommand -Name "build" -CommandLine "npm.cmd run build"
  Invoke-LoggedCommand -Name "lifecycle_status" -CommandLine "npm.cmd run planner:status"
  Assert-CleanGitState
  Write-Summary -Result "PASS"
  exit 0
} catch {
  Write-Summary -Result "FAIL" -FailureMessage $_.Exception.Message
  exit 1
}
