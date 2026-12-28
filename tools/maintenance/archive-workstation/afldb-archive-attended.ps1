<#
AFLDB-ISSUE-352: the two commands for work by hand; docs/runbooks/backup-archive-workstation.md. Windows PowerShell 5.1, as administrator:
  . '<program folder>\afldb-archive-attended.ps1'
It only defines variables and functions. $Program is the folder of this file, $Archive comes from config.json beside it.
#>
$Program = $PSScriptRoot
$Archive = [string]([IO.File]::ReadAllText("$Program\config.json") | ConvertFrom-Json).destination
$Fetch = "$env:COMPUTERNAME\afldb-fetch"

# Everything except a fetch, in this console: Initialize, Check, Verify, Status, RecordTest, TestAlarm.
function Archive {
  if ("$args" -match '(^|\s)-Mode\s+Fetch(\s|$)') { throw 'use ArchiveFetch: only the fetch account may use the key' }
  & "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy RemoteSigned -File "$Program\afldb-archive-fetch.ps1" -ConfigPath "$Program\config.json" -Operational @args
}

# One fetch now, as the fetch account, by a task that is removed again. Shows the end of the log and returns the exit code.
function ArchiveFetch([ValidateRange(0, 1000)][int] $AcceptNew = 0, [ValidateRange(0, 1000)][int] $AllowDelete = 0) {
  # The task runs outside this console and can send a real alarm. A test must have replaced the task commands (tests/test-run.ts).
  if ($env:AFLDB_TEST_RUN -and (Get-Command Register-ScheduledTask).Source) { throw 'refused: AFLDB_TEST_RUN is set, and a test run registers no task' }
  $name = 'AFLDB archive fetch by hand'
  # A closed console or a restart leaves the task behind. It has no trigger and does nothing by itself; a person removes it.
  $old = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
  if ($old) {
    throw "the task '$name' exists already (state: $($old.State)): another console is fetching, or an earlier run was interrupted. If it is running, wait for it. " +
      "If not, remove it and start again: Unregister-ScheduledTask -TaskName '$name' -Confirm:`$false"
  }
  $arguments = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File `"$Program\afldb-archive-fetch.ps1`" -Mode Fetch " +
    "-ConfigPath `"$Program\config.json`" -Operational -AcceptNew $AcceptNew -AllowDelete $AllowDelete"
  $action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -Argument $arguments
  $principal = New-ScheduledTaskPrincipal -UserId $Fetch -LogonType S4U -RunLevel Limited
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 4)
  $null = Register-ScheduledTask -TaskName $name -Action $action -Principal $principal -Settings $settings -ErrorAction Stop
  try {
    Start-ScheduledTask -TaskName $name -ErrorAction Stop
    # 267011: not started yet. 267045: queued. 267009: running; Windows ends it after four hours.
    $idle = 0; $total = 0
    do {
      Start-Sleep -Seconds 2; $total += 2
      $result = (Get-ScheduledTaskInfo -TaskName $name -ErrorAction Stop).LastTaskResult
      if (@(267011, 267045) -contains $result) { $idle += 2 }
      if ($idle -ge 120) { throw "Windows did not start the task within two minutes; it was removed. Has $Fetch the right 'Log on as a batch job'?" }
      if ($total -ge 15000) { throw 'the task did not end within its time limit; it was removed. Look at state\fetch.log' }
    } while (@(267009, 267011, 267045) -contains $result)
  } finally { Unregister-ScheduledTask -TaskName $name -Confirm:$false }
  if ([IO.File]::Exists("$Archive\state\fetch.log")) { Get-Content -LiteralPath "$Archive\state\fetch.log" -Tail 15 | Out-Host }
  $result
}
