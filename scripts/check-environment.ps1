Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Fail-Check {
  param(
    [string]$Headline,
    [string[]]$Details
  )

  Write-Output ""
  Write-Output ("[environment] {0}" -f $Headline)
  foreach ($detail in $Details) {
    Write-Output ("  - {0}" -f $detail)
  }

  exit 1
}

Write-Output "[environment] Checking runtime..."

if ($env:WSL_DISTRO_NAME -or $env:WSL_INTEROP) {
  Fail-Check -Headline "Unsupported mixed runtime detected." -Details @(
    "This launcher should be started from Windows Explorer, Command Prompt, or PowerShell."
    "Do not launch it from WSL bash."
  )
}

$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCommand) {
  Fail-Check -Headline "Node.js was not found in PATH." -Details @(
    "Install Node.js for Windows or enable your nvm for Windows installation."
    "Then reopen this folder and run the launcher again."
  )
}

$npmCommand = Get-Command npm -ErrorAction SilentlyContinue
if (-not $npmCommand) {
  Fail-Check -Headline "npm was not found in PATH." -Details @(
    "Install Node.js for Windows or enable your nvm for Windows installation."
    "Then reopen this folder and run the launcher again."
  )
}

$nodeVersion = (& node --version).Trim()
$npmVersion = (& npm --version).Trim()
$nodeMajor = [int](($nodeVersion -replace '^[vV]', '').Split('.')[0])

Write-Output ("[environment] node: {0}" -f $nodeVersion)
Write-Output ("[environment] npm:  {0}" -f $npmVersion)

if ($nodeMajor -lt 20) {
  Fail-Check -Headline "Node.js version is too old." -Details @(
    ("Detected version: {0}" -f $nodeVersion)
    "Use Node.js 20 or newer for this repo."
  )
}

Write-Output "[environment] Runtime check passed."
