<#
AFLDB-ISSUE-352: the two commands for work by hand; docs/runbooks/backup-archive-workstation.md. Windows PowerShell 5.1, as administrator:
  . '<program folder>\afldb-archive-attended.ps1'
It only defines variables and functions. $Program is the folder of this file, $Archive comes from config.json beside it.
#>
$Program = $PSScriptRoot
$Archive = [string]([IO.File]::ReadAllText("$Program\config.json") | ConvertFrom-Json).destination
$Fetch = "$env:COMPUTERNAME\afldb-fetch"

# Everything except a fetch, in this console: Initialize, Verify, Status, RecordTest, TestAlarm.
function Archive {
  if ("$args" -match '(^|\s)-Mode\s+Fetch(\s|$)') { throw 'use ArchiveFetch: only the fetch account may use the key' }
  & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy RemoteSigned -File "$Program\afldb-archive-fetch.ps1" -ConfigPath "$Program\config.json" @args
}

# One fetch now, as the fetch account, by a task that is removed again. Shows the end of the log and returns the exit code.
function ArchiveFetch([ValidateRange(0, 1000)][int] $AcceptNew = 0, [ValidateRange(0, 1000)][int] $AllowDelete = 0) {
  $name = 'AFLDB archive fetch by hand'
  $arguments = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File `"$Program\afldb-archive-fetch.ps1`" -Mode Fetch " +
    "-ConfigPath `"$Program\config.json`" -AcceptNew $AcceptNew -AllowDelete $AllowDelete"
  $action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -Argument $arguments
  $principal = New-ScheduledTaskPrincipal -UserId $Fetch -LogonType S4U -RunLevel Limited
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 4)
  $null = Register-ScheduledTask -TaskName $name -Action $action -Principal $principal -Settings $settings -ErrorAction Stop
  try {
    Start-ScheduledTask -TaskName $name -ErrorAction Stop
    # 267009: running. 267011: not started yet.
    do { Start-Sleep -Seconds 2; $result = (Get-ScheduledTaskInfo -TaskName $name -ErrorAction Stop).LastTaskResult } while (@(267009, 267011) -contains $result)
  } finally { Unregister-ScheduledTask -TaskName $name -Confirm:$false }
  if ([IO.File]::Exists("$Archive\state\fetch.log")) { Get-Content -LiteralPath "$Archive\state\fetch.log" -Tail 15 | Out-Host }
  $result
}
