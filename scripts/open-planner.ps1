param(
  [string]$Url = "http://localhost:3001"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Start-Process $Url
Write-Output ("Opened {0}" -f $Url)
