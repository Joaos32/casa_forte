$ErrorActionPreference = "Stop"

$taskName = "CasaForteLocalStack"
$scriptPath = Join-Path $PSScriptRoot "start-local-stack.ps1"
$powerShell = Join-Path $PSHOME "powershell.exe"

$action = New-ScheduledTaskAction `
  -Execute $powerShell `
  -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`""
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Days 30) `
  -RestartCount 3 `
  -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask `
  -TaskName $taskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Description "Casa Forte local API and web server" `
  -Force | Out-Null

Write-Host "Scheduled task '$taskName' installed."
Write-Host "Run now with: Start-ScheduledTask -TaskName $taskName"
