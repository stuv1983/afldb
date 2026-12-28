<#
AFLDB-ISSUE-352: cases for tools/maintenance/archive-workstation/afldb-archive-fetch.ps1. Windows PowerShell 5.1.
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/archive-workstation/harness.ps1 [-List | -Json] [-Only NAME,...] [-Subject FILE]
Each title says what is real and what is simulated. The server is a folder: Invoke-Sftp is replaced here by a function that answers
like sftp (loopback.ps1 in this folder runs the real one). No alarm leaves this harness: both alarm routes are replaced.
Exit: 0 all passed, 1 a failure, 2 the harness itself failed.
#>
param([switch] $List, [switch] $Json, [string[]] $Only = @(), [string] $Subject = '')
$ErrorActionPreference = 'Stop'
$env:AFLDB_TEST_RUN = "harness-$PID"  # tests/test-run.ts: also the unreplaced alarm routes refuse, here and in every child
if (-not $Subject) { $Subject = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'tools\maintenance\archive-workstation\afldb-archive-fetch.ps1' }
$Subject = (Resolve-Path -LiteralPath $Subject).Path
$cases = [ordered]@{}
function Add-Case([string] $Name, [string] $Title, [scriptblock] $Body) { $cases[$Name] = @{ Title = $Title; Body = $Body } }
function Assert-That($Condition, [string] $Message) { if (-not $Condition) { throw "expected: $Message" } }
# Ordinal: -cne ignores characters without width, such as a byte order mark.
function Assert-Equal($Actual, $Expected, [string] $Message) { if (-not [string]::Equals("$Actual", "$Expected", 'Ordinal')) { throw "${Message}: got '$Actual', expected '$Expected'" } }

# ---- the simulated server and the environment of a case
function Add-Dump([string] $Name, [int] $Size = 4000, [byte] $First = 0x85) {
  $bytes = New-Object byte[] $Size
  $T.Random.NextBytes($bytes)
  # The start of a message to one key: packet type 1, 268 bytes, version 3, the key id.
  [Array]::Copy([byte[]](@($First, 1, 12, 3) + $T.KeyId), $bytes, 12)
  [IO.File]::WriteAllBytes((Join-Path $T.Server $Name), $bytes)
  Write-Manifest
}
function Get-Sha([string] $Path) { (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLower() }
function Write-Manifest {
  $lines = foreach ($f in Get-ChildItem -LiteralPath $T.Server -Filter '*.gpg') { "$(Get-Sha $f.FullName)  $($f.Name)`n" }
  [IO.File]::WriteAllText((Join-Path $T.Server 'MANIFEST.sha256'), (-join $lines))
}
function Get-DumpName([DateTime] $Local, [string] $Time = '041000') { "afldb_prod-$($Local.ToString('yyyyMMdd'))-$Time.dump.gpg" }
# One dump a day at 04:10 Melbourne time, the last one on T.Today.
function Add-Days([int] $Count) { for ($i = $Count - 1; $i -ge 0; $i--) { Add-Dump (Get-DumpName $T.Today.AddDays(-$i)) 300 } }
function Get-Kept { , @(Get-ChildItem -LiteralPath (Join-Path $T.Root 'files') | ForEach-Object { $_.Name } | Sort-Object) }
function Get-Receipts { , @(Get-ChildItem -LiteralPath (Join-Path $T.Root 'receipts') | ForEach-Object { $_.Name -replace '\.json$', '' } | Sort-Object) }
function Get-Left([string] $Folder) { @(Get-ChildItem -LiteralPath (Join-Path $T.Root $Folder) -Force).Count }
function Set-Setting([string] $Key, $Value) { $T.Config[$Key] = $Value; [IO.File]::WriteAllText($T.ConfigPath, ($T.Config | ConvertTo-Json)) }
function Invoke-Run([int] $AcceptNew = 0, [string] $Mode = 'Fetch', [int] $AllowDelete = 0) { $T.Alarms.Clear(); Invoke-Main $Mode $T.ConfigPath $AcceptNew @{} $AllowDelete 6>$null }
function Assert-Run([int] $Code, [string] $Message, [int] $AcceptNew = 0, [string] $Mode = 'Fetch', [int] $AllowDelete = 0) {
  $got = Invoke-Run $AcceptNew $Mode $AllowDelete
  Assert-Equal $got $Code "$Message; problems [$(($script:Problems | ForEach-Object { $_ -join ' ' }) -join ' | ')]; exit code"
  Assert-Equal @(Get-ChildItem -LiteralPath (Join-Path $T.Root 'incoming') -Filter 'tmp-*').Count 0 'temporary files left'
}
# The owner's record that a kept file was decrypted and restored; by default the newest one.
function Add-Test([string] $Name = '', [string] $Production = ('a' * 64)) {
  if (-not $Name) { $Name = (Get-Kept)[-1] }
  $tested = @{ File = $Name; Sha256 = Get-Sha "$($T.Root)\files\$Name"; Decrypted = 'a' * 64; Production = $Production }
  Assert-Equal (Invoke-Main 'RecordTest' $T.ConfigPath 0 $tested 6>$null) 0 'recording a test'
}
function Assert-NothingTaken { Assert-Equal (Get-Kept).Count 0 'files kept'; Assert-Equal (Get-Receipts).Count 0 'receipts' }

function New-Test {
  $base = Join-Path ([IO.Path]::GetTempPath()) "afldb-ws-$PID-$([Guid]::NewGuid().ToString('N').Substring(0, 8))"
  # The long form: a path with "~" would not be the plain path the tool asks for.
  $base = [IO.Path]::GetFullPath($base)
  $script:T = @{ Base = $base; Server = "$base\server"; Root = "$base\archive"; ConfigPath = "$base\config.json"; Random = New-Object Random 7
    Today = [DateTime]'2026-12-27'; Clock = [DateTime]::SpecifyKind([DateTime]'2026-12-26T20:00:00', 'Utc'); Alarms = New-Object Collections.ArrayList
    KeyId = [byte[]](1..8); OnPause = $null; Pauses = 0; Answers = @(); Elevated = $true; Passphrase = ''; Secret = $null
    Fault = ''; Free = 200GB; Facts = @{ Type = 'Fixed'; Format = 'NTFS'; Bus = 'NVMe' }; AlarmFails = $false; Calls = 0; Tasks = @() }
  [void][IO.Directory]::CreateDirectory($T.Server)
  foreach ($f in 'key', 'known_hosts') { [IO.File]::WriteAllText("$base\$f", "test`n") }
  $T.Config = [ordered]@{ destination = $T.Root; database = 'afldb_prod'; host = '127.0.0.1'; port = 22; user = 'nobody'; remote_dir = '/export'
    identity_file = "$base\key"; known_hosts_file = "$base\known_hosts"; sftp_path = "$env:SystemRoot\System32\OpenSSH\sftp.exe"
    ssh_path = "$env:SystemRoot\System32\OpenSSH\ssh.exe"; gpg_path = $Gpg; encryption_key_id = '0102030405060708'; check_every_days = 3; max_key_copy_age_days = 9999; reserve_gib = 50; max_total_gib = 40; max_unproven_gib = 20; max_dump_mib = 300; keep_daily = 90
    keep_weekly = 52; keep_monthly = 60; max_age_days = 3; max_test_age_days = 35; max_new_per_day = 3; max_absence_days = 10; verify_every_days = 7 }
  Set-Setting port 22
  Write-Manifest
}

$Gpg = 'C:\Program Files\Git\usr\bin\gpg.exe'
. $Subject
# ---- replacements, after the subject was loaded; the originals stay reachable
$original = @{}
foreach ($f in 'Get-DriveFacts', 'Invoke-Sftp', 'Write-Receipt', 'Get-Retained', 'Send-Toast', 'Send-EventLogAlarm', 'Get-KeyHomeAccounts') { $original[$f] = (Get-Item "function:$f").ScriptBlock }
function Get-UtcNow { $T.Clock }
function Get-DriveFacts([string] $Letter) { $T.Facts }
function Get-FreeBytes([string] $Root) { $T.Free }
function Send-EventLogAlarm([string] $Text) { if ($T.AlarmFails) { throw 'simulated: event log refused' }; [void]$T.Alarms.Add("event $Text") }
function Send-Toast([string] $Text, [string] $Title = '') { [void]$T.Alarms.Add("toast $Text$(if ($Title) { " [$Title]" })") }
function Start-Pause([int] $Seconds) { $T.Pauses++; if ($T.OnPause) { & $T.OnPause } }
function Test-Elevated { $T.Elevated }
function Read-Answer([string] $Question) { if (-not $T.Answers.Count) { return '' }; $a = $T.Answers[0]; $T.Answers = @($T.Answers | Select-Object -Skip 1); $a }
function Read-Passphrase { $T.Secret = [Text.Encoding]::UTF8.GetBytes("$($T.Passphrase)`n"); , $T.Secret }
# This console is not an administrator's: its own account must be let in too.
function Get-KeyHomeAccounts { & $original['Get-KeyHomeAccounts']; [Security.Principal.WindowsIdentity]::GetCurrent().User.Value }
function Get-TaskArguments { $T.Tasks }
function Invoke-Sftp($Config, [string[]] $Commands, [string] $WatchFile, [long] $MaxBytes, [int] $TimeoutSeconds) {
  $T.Calls++
  $answer = @{ ExitCode = 0; Stopped = ''; Out = ''; Err = '' }
  if ($T.Fault -eq 'dead') { $answer.ExitCode = 255; $answer.Err = 'ssh: connect to host 127.0.0.1 port 22: Connection timed out'; return $answer }
  if ($T.Fault -eq 'hostkey') { $answer.ExitCode = 255; $answer.Err = 'Host key verification failed.'; return $answer }
  if ($T.Fault -eq 'login') { $answer.ExitCode = 255; $answer.Err = 'nobody@127.0.0.1: Permission denied (publickey).'; return $answer }
  if ($T.Fault -eq 'nofolder') { $answer.ExitCode = 1; $answer.Err = 'stat remote: No such file or directory'; return $answer }
  foreach ($c in $Commands) {
    if ($c -ceq 'ls -n') {
      foreach ($i in Get-ChildItem -LiteralPath $T.Server) {
        $kind = if ($i.PSIsContainer) { 'd' } else { '-' }
        $size = if ($i.PSIsContainer) { 4096 } else { $i.Length }
        $answer.Out += "{0}rw-******    ? 990      990      {1,8} Dec 26 21:34 {2}`n" -f $kind, $size, $i.Name
      }
    } elseif ($c -cmatch '^get (\S+) (tmp-\S+)$') {
      $name = $Matches[1]; $to = Join-Path (Join-Path $T.Root 'incoming') $Matches[2]
      if (-not [IO.File]::Exists((Join-Path $T.Server $name))) { $answer.ExitCode = 1; $answer.Err = "File `"/export/$name`" not found."; return $answer }
      $bytes = [IO.File]::ReadAllBytes((Join-Path $T.Server $name))
      if ($name -ne 'MANIFEST.sha256') {
        $half = New-Object byte[] ([int]($bytes.Length / 2)); [Array]::Copy($bytes, $half, $half.Length)
        switch -Wildcard ($T.Fault) {
          'truncated' { $bytes = $half }
          'diskfull' { [IO.File]::WriteAllBytes($to, $half); $answer.ExitCode = 1; $answer.Err = 'write: No space left on device'; return $answer }
          'gone' { if ($name -ceq $D1) { $answer.ExitCode = 1; $answer.Err = "File `"/export/$name`" not found."; return $answer } }
          'flip' { $bytes[$bytes.Length - 1] = $bytes[$bytes.Length - 1] -bxor 1 }
          'unreadable' { $answer.ExitCode = 1; $answer.Err = "remote open `"/export/$name`": Permission denied"; return $answer }
          'swap' { [IO.Directory]::Delete("$($T.Root)\files"); $null = New-Item -ItemType Junction -Path "$($T.Root)\files" -Target "$($T.Base)\elsewhere" }
          'hang' { [IO.File]::WriteAllBytes($to, $half); [IO.File]::WriteAllText("$($T.Base)\hanging", ''); Start-Sleep 120 }
          'die-after-*' { if ($T.Calls -gt [int]$T.Fault.Substring(10)) { $answer.ExitCode = 255; $answer.Err = 'Connection reset'; return $answer } }
        }
      }
      [IO.File]::WriteAllBytes($to, $bytes)
    }
  }
  $answer
}
# Another process, which stops inside a download until it is killed.
function Start-Hanging {
  $code = "`$env:AFLDB_WS_CHILD='$($T.Base)'; & '$PSCommandPath' -Subject '$Subject'"
  $p = Start-Process powershell.exe -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $code -PassThru -WindowStyle Hidden
  $limit = [Diagnostics.Stopwatch]::StartNew()
  while (-not [IO.File]::Exists("$($T.Base)\hanging")) {
    if ($limit.Elapsed.TotalSeconds -gt 60 -or $p.HasExited) { if (-not $p.HasExited) { $p.Kill() }; throw 'the other process did not reach the download' }
    Start-Sleep -Milliseconds 100
  }
  $p
}
if ($env:AFLDB_WS_CHILD) {
  $script:T = @{ Base = $env:AFLDB_WS_CHILD; Server = "$env:AFLDB_WS_CHILD\server"; Root = "$env:AFLDB_WS_CHILD\archive"; Fault = 'hang'; Free = 200GB; Calls = 0
    Clock = [DateTime]::SpecifyKind([DateTime]'2026-12-26T20:00:00', 'Utc'); Facts = @{ Type = 'Fixed'; Format = 'NTFS'; Bus = 'NVMe' }; Alarms = New-Object Collections.ArrayList; AlarmFails = $false }
  exit (Invoke-Main 'Fetch' "$($T.Base)\config.json" 0)
}

# ---- cases
$D1 = 'afldb_prod-20261226-041000.dump.gpg'; $D2 = 'afldb_prod-20261227-041000.dump.gpg'

Add-Case 'first-and-repeat' 'takes new files, receipt for each, and a second run changes nothing [real files, simulated server]' {
  Add-Dump $D1; Add-Dump $D2
  Assert-Run 0 'first'
  Assert-Equal ((Get-Kept) -join ' ') "$D1 $D2" 'files'
  Assert-Equal ((Get-Receipts) -join ' ') "$D1 $D2" 'receipts'
  foreach ($n in $D1, $D2) { Assert-Equal (Get-Sha "$($T.Root)\files\$n") (Get-Sha "$($T.Server)\$n") 'content' }
  $calls = $T.Calls
  Assert-Run 0 'second'
  Assert-Equal ($T.Calls - $calls) 1 'transfers in the second run (list only)'
  Assert-Run 0 'status' 0 'Status'
  Assert-Equal $T.Alarms.Count 0 'alarms'
}
Add-Case 'truncated' 'a short file is refused, leaves nothing, and is taken when whole [simulated transfer]' {
  Add-Dump $D2; $T.Fault = 'truncated'
  Assert-Run 22 'truncated'; Assert-NothingTaken
  Assert-That $T.Alarms.Count 'an alarm'
  $T.Fault = ''; Assert-Run 0 'afterwards'; Assert-Equal (Get-Kept).Count 1 'files'
}
Add-Case 'wrong-checksum' 'a file of the right size and wrong content is refused [simulated transfer]' {
  Add-Dump $D2; $T.Fault = 'flip'
  Assert-Run 22 'flipped bit'; Assert-NothingTaken
}
Add-Case 'manifest-damaged' 'an incomplete or doubled manifest, or one with a strange line, stops the fetch [simulated server]' {
  Add-Dump $D2
  $m = "$($T.Server)\MANIFEST.sha256"; $good = [IO.File]::ReadAllText($m)
  foreach ($bad in $good.TrimEnd("`n"), "$good$good", "${good}hello`n", ($good -replace 'afldb_prod', '../afldb_prod')) {
    [IO.File]::WriteAllText($m, $bad); Assert-Run 22 'manifest'; Assert-NothingTaken
  }
}
Add-Case 'not-in-manifest' 'a file without a manifest line is not taken [simulated server]' {
  Add-Dump $D1; $m = [IO.File]::ReadAllText("$($T.Server)\MANIFEST.sha256"); Add-Dump $D2
  [IO.File]::WriteAllText("$($T.Server)\MANIFEST.sha256", $m)
  Assert-Run 0 'one'; Assert-Equal ((Get-Kept) -join ' ') $D1 'files'
}
Add-Case 'changed' 'a known name with other content is an alarm and the copy stays; other files are still taken [simulated server]' {
  Add-Dump $D1; Assert-Run 0 'first'; $sha = Get-Sha "$($T.Root)\files\$D1"
  Add-Dump $D1 4000; Add-Dump $D2
  Assert-Run 23 'changed'
  Assert-That (($T.Alarms -join ' ') -match 'CHANGED') 'the alarm names it'
  Assert-Equal (Get-Sha "$($T.Root)\files\$D1") $sha 'the old copy'
  Assert-Equal (Get-Kept).Count 2 'files'
}
Add-Case 'changed-size-only' 'a known name with another size and an old manifest is an alarm too [simulated server]' {
  Add-Dump $D1; Assert-Run 0 'first'
  [IO.File]::WriteAllBytes("$($T.Server)\$D1", (New-Object byte[] 10))
  Assert-Run 23 'changed size'
}
Add-Case 'server-deleted' 'nothing is deleted here when the server is empty [simulated server]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'
  Get-ChildItem $T.Server -Filter '*.gpg' | Remove-Item; Write-Manifest
  Assert-Run 0 'empty server'; Assert-Equal (Get-Kept).Count 2 'files'
}
Add-Case 'burst' 'four new files on one day: none is taken; -AcceptNew takes them [simulated server]' {
  Add-Days 4
  Assert-Run 24 'burst'; Assert-NothingTaken
  Assert-Run 0 'accepted by hand' 4; Assert-Equal (Get-Kept).Count 4 'files'
}
Add-Case 'burst-absence' 'after four days away twelve are allowed and thirteen are not [simulated server and clock]' {
  Add-Dump $D2; Assert-Run 0 'before'
  $T.Clock = $T.Clock.AddDays(9); Assert-Run 61 'the server has nothing new for nine days'
  $T.Clock = $T.Clock.AddDays(4); $T.Today = $T.Today.AddDays(13); Add-Days 13
  Assert-Run 24 'thirteen'; Assert-Equal (Get-Kept).Count 1 'files'
  Remove-Item "$($T.Server)\$(Get-DumpName $T.Today)"; Write-Manifest
  Assert-Run 0 'twelve'; Assert-Equal (Get-Kept).Count 13 'files'
}
Add-Case 'burst-many-runs' 'several runs a day do not add up: one more, not three more [simulated server]' {
  foreach ($d in 23..25) { Add-Dump "afldb_prod-202612$d-041000.dump.gpg" }
  Assert-Run 0 'three'
  $T.Clock = $T.Clock.AddHours(2); Add-Dump $D1; Add-Dump $D2
  Assert-Run 24 'two more the same day'; Assert-Equal (Get-Kept).Count 3 'files'
}
Add-Case 'one-per-date' 'a second file for a date is refused with an alarm, at once, later, and after retention deleted the first [simulated server]' {
  Add-Dump $D1; Add-Dump $D2; Add-Dump 'afldb_prod-20261227-050000.dump.gpg'
  Assert-Run 28 'offered together'; Assert-Equal ((Get-Kept) -join ' ') "$D1 $D2" 'files'
  Assert-That (($T.Alarms -join ' ') -match 'REFUSED_NAME: a second file for one date') 'the alarm names it'
  Assert-Run 0 'offered again: refused, no second alarm'; Assert-Run 0 'also by hand' 5; Assert-Equal ((Get-Kept) -join ' ') "$D1 $D2" 'files'
  Remove-Item "$($T.Server)\afldb_prod-20261227-050000.dump.gpg"; Write-Manifest
  Set-Setting keep_daily 1; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0; Add-Test; Assert-Run 0 'retention'
  Assert-Equal ((Get-Kept) -join ' ') $D2 'files'
  Add-Dump 'afldb_prod-20261226-050000.dump.gpg'; Assert-Run 28 'the date of a deleted file' 5
}
Add-Case 'back-dated' 'a new name dated before the newest accepted file is refused with an alarm; by hand it may fill a gap [simulated server]' {
  Add-Dump $D2; Assert-Run 0 'first'; Add-Dump $D1
  Assert-Run 28 'back-dated'; Assert-Equal ((Get-Kept) -join ' ') $D2 'files'
  Assert-Run 0 'by hand' 1; Assert-Equal (Get-Kept).Count 2 'files'
}
Add-Case 'gap-displaces' 'by hand, an older file is still not taken when it would push one out or not be kept [simulated server]' {
  Set-Setting keep_daily 2; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Add-Dump 'afldb_prod-20261220-041000.dump.gpg'; Add-Dump $D2; Assert-Run 0 'first'
  Add-Dump $D1; Assert-Run 0 'would push one out' 1; Assert-Equal (Get-Kept).Count 2 'files'
  Add-Dump 'afldb_prod-20261210-041000.dump.gpg'; Assert-Run 0 'would not be kept' 1; Assert-Equal (Get-Kept).Count 2 'files'
}
Add-Case 'gap-beside-proved' 'by hand, an older file fills a gap although the plain rule would drop a proved file for it, because that one is kept for itself [simulated server]' {
  Set-Setting keep_daily 2; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Add-Dump 'afldb_prod-20261220-041000.dump.gpg'; Add-Dump $D2; Assert-Run 0 'first'; Add-Test 'afldb_prod-20261220-041000.dump.gpg'
  Add-Dump $D1; Assert-Run 0 'the gap' 1; Assert-Equal ((Get-Kept) -join ' ') "afldb_prod-20261220-041000.dump.gpg $D1 $D2" 'files'
}
Add-Case 'clock-forward' 'a clock years ahead does not open the limit beyond ten days and deletes nothing [simulated clock]' {
  Add-Dump $D1; Assert-Run 0 'first'
  $T.Clock = $T.Clock.AddYears(3); $T.Today = $T.Today.AddYears(3); Add-Days 31
  Assert-Run 24 'thirty-one'; Assert-Equal (Get-Kept).Count 1 'files'
}
Add-Case 'clock-back' 'a clock set back refuses files from its future, keeps everything and alarms [simulated clock]' {
  Add-Dump $D1; Assert-Run 0 'first'
  $T.Clock = $T.Clock.AddDays(-30); Add-Dump $D2
  Assert-Run 28 'from the future'; Assert-Equal ((Get-Kept) -join ' ') $D1 'files'
}
Add-Case 'unencrypted-name' 'an unencrypted dump on the server is refused with an alarm; the encrypted one is taken [simulated server]' {
  Add-Dump $D2; [IO.File]::WriteAllText("$($T.Server)\afldb_prod-20261227-041000.dump", 'PGDMP')
  Assert-Run 25 'plain dump'; Assert-Equal ((Get-Kept) -join ' ') $D2 'files'
}
Add-Case 'unencrypted-content' 'a dump that only has the name of an encrypted file is refused and removed [simulated server]' {
  [IO.File]::WriteAllText("$($T.Server)\$D2", 'PGDMP and so on'); Write-Manifest
  Assert-Run 25 'plain content'; Assert-NothingTaken
}
Add-Case 'packet-types' 'accepts the first byte of a public-key message in both formats, nothing else [real]' {
  foreach ($b in 0x84, 0x85, 0x86, 0xC1) { Assert-That (Test-Encrypted @{ Read = 5; First = [byte[]]($b, 1, 2, 3, 4) }) "accepted $b" }
  foreach ($b in 0x50, 0x8C, 0xC3, 0xA3, 0x99, 0x1F, 0x00) { Assert-That (-not (Test-Encrypted @{ Read = 5; First = [byte[]]($b, 1, 2, 3, 4) })) "refused $b" }
}
Add-Case 'strange-names' 'other names, folders and another database are refused, never used as a path [simulated server]' {
  Add-Dump $D2; Add-Dump 'other_db-20261227-041000.dump.gpg'; Remove-Item "$($T.Server)\MANIFEST.sha256"
  [IO.File]::WriteAllText("$($T.Server)\MANIFEST.sha256", "$(Get-Sha "$($T.Server)\$D2")  $D2`n")
  [void][IO.Directory]::CreateDirectory("$($T.Server)\afldb_prod-20261225-041000.dump.gpg")
  Assert-Run 31 'names'; Assert-Equal ((Get-Kept) -join ' ') $D2 'files'
  foreach ($n in '..\x', 'afldb_prod-20261327-041000.dump.gpg', "$D2 ", 'afldb_prod-20261227-041000.dump.gpg/x', 'AFLDB_PROD-20261227-041000.dump.gpg') {
    Assert-That ($null -eq (Get-NameTime 'afldb_prod' $n)) "refuses the name '$n'"
  }
}
Add-Case 'interrupted' 'killed during a download: nothing counts, the next run completes [real process, killed]' {
  Add-Dump $D2
  $p = Start-Hanging; $p.Kill(); $p.WaitForExit()
  Assert-NothingTaken; Assert-Equal (Get-Left 'incoming') 1 'partial files'
  Assert-Run 0 'afterwards'; Assert-Equal ((Get-Receipts) -join ' ') $D2 'receipts'
}
Add-Case 'concurrent' 'a second run while one is active exits 75 and touches nothing [real processes]' {
  Add-Dump $D2
  $p = Start-Hanging
  try {
    Assert-Equal (Invoke-Run) 75 'exit code'; Assert-Equal (Get-Left 'incoming') 1 'files of the other run'
    Assert-Equal $T.Alarms.Count 0 'alarms'
  } finally { $p.Kill(); $p.WaitForExit() }
}
Add-Case 'stopped-before-receipt' 'stopped between the rename and the receipt: completed from the manifest, not fetched again [simulated stop]' {
  Add-Dump $D2
  function script:Write-Receipt { throw 'simulated stop' }
  try { Assert-Equal (Invoke-Run) 1 'exit code' } finally { Set-Item function:script:Write-Receipt $original['Write-Receipt'] }
  Assert-Equal (Get-Receipts).Count 0 'receipts'; Assert-Equal (Get-Kept).Count 1 'files'
  Assert-Equal (Invoke-Run 0 'Status') 30 'status does not count it'
  $calls = $T.Calls; Assert-Run 0 'afterwards'
  Assert-Equal ((Get-Receipts) -join ' ') $D2 'receipts'; Assert-Equal ($T.Calls - $calls) 1 'transfers'
}
Add-Case 'orphan-wrong' 'a file without a receipt that does not match the server goes to quarantine, not into use [simulated]' {
  Add-Dump $D2; [IO.File]::WriteAllText("$($T.Root)\files\$D2", 'something else')
  Assert-Run 30 'orphan'; Assert-Equal (Get-Left 'quarantine') 1 'quarantine'
  Assert-Equal (Get-Sha "$($T.Root)\files\$D2") (Get-Sha "$($T.Server)\$D2") 'fetched good copy'
}
Add-Case 'connection-lost' 'the connection ends after the first file: that one is kept, the other comes next time [simulated]' {
  Add-Dump $D1; Add-Dump $D2; $T.Fault = 'die-after-2'
  Assert-Run 20 'lost'; Assert-Equal ((Get-Kept) -join ' ') $D1 'files'; Assert-Equal $T.Alarms.Count 0 'alarms'
  $T.Fault = ''; $T.Calls = 0; Assert-Run 0 'afterwards'; Assert-Equal (Get-Kept).Count 2 'files'
}
Add-Case 'gone-meanwhile' 'a file that left the server between the list and the transfer is no error; the next one is taken [simulated; loopback.ps1 does it for real]' {
  Add-Dump $D1; Add-Dump $D2; $T.Fault = 'gone'
  Assert-Run 0 'gone'; Assert-Equal ((Get-Kept) -join ' ') $D2 'files'
}
Add-Case 'disk-full' 'the disk fills during a transfer: an alarm at once, the part is removed and the old copies stay [simulated error]' {
  Add-Dump $D1; Assert-Run 0 'first'; Add-Dump $D2; $T.Fault = 'diskfull'
  Assert-Run 15 'full'; Assert-That (($T.Alarms -join ' ') -match '^event DISK_IO') 'the alarm names it'
  Assert-Equal ((Get-Kept) -join ' ') $D1 'files'; Assert-Equal (Get-Left 'incoming') 0 'parts'
}
Add-Case 'failed-command' 'a missing manifest or export folder, or an unreadable file, over a good connection: an alarm at once, not "no connection" [simulated server]' {
  Add-Dump $D1; Assert-Run 0 'first'; Add-Dump $D2
  foreach ($fault in 'nofolder', 'unreadable', '') {
    if (-not $fault) { Remove-Item "$($T.Server)\MANIFEST.sha256" }
    $T.Fault = $fault; Assert-Run 22 "fault '$fault'"; Assert-That (($T.Alarms -join ' ') -match '^event SOURCE_INVALID') 'the alarm names it'
    Assert-Equal ((Get-Kept) -join ' ') $D1 'files'
  }
}
Add-Case 'swapped-folder' 'the files folder becomes a junction during a transfer: refused before the rename, nothing is written to the target [real junction, simulated transfer]' {
  [void][IO.Directory]::CreateDirectory("$($T.Base)\elsewhere"); Add-Dump $D2; $T.Fault = 'swap'
  Assert-Run 12 'swapped'; Assert-Equal @(Get-ChildItem "$($T.Base)\elsewhere").Count 0 'files in the target'
}
Add-Case 'never-overwrites' 'the rename into place refuses an existing file and leaves both as they were [real files]' {
  $a = "$($T.Base)\a"; $b = "$($T.Base)\b"; [IO.File]::WriteAllText($a, 'new'); [IO.File]::WriteAllText($b, 'old')
  $refused = $false; try { Move-Durable $a $b } catch { $refused = (Get-FailureCode $_) -ceq 'DISK_IO' }
  Assert-That $refused 'refused'; Assert-Equal "$([IO.File]::ReadAllText($a)) $([IO.File]::ReadAllText($b))" 'new old' 'contents'
}
Add-Case 'reserve' 'refuses before the transfer when the free-space reserve would be used, and deletes nothing [simulated free space]' {
  Add-Dump $D1; Assert-Run 0 'first'; Add-Dump $D2; $T.Free = 50GB + 3999; $calls = $T.Calls
  Assert-Run 14 'reserve'; Assert-Equal ((Get-Kept) -join ' ') $D1 'files'; Assert-Equal ($T.Calls - $calls) 1 'transfers'
  $T.Free = 50GB + 4000; Assert-Run 0 'exactly enough'
}
Add-Case 'size-limits' 'refuses a dump over max_dump_mib and a total over max_total_gib [real file sizes, sparse total]' {
  Set-Setting max_dump_mib 1; Add-Dump $D2 (1MB + 1)
  Assert-Run 16 'one file'; Assert-NothingTaken
  Set-Setting max_dump_mib 2; Set-Setting max_total_gib 1
  $f = [IO.File]::Create("$($T.Root)\quarantine\big"); $f.SetLength(1GB); $f.Dispose()
  Assert-That (@(16, 30) -contains (Invoke-Run)) 'refused'; Assert-NothingTaken
  Assert-That (($script:Problems | ForEach-Object { $_[0] }) -contains 'OVER_LIMIT') 'over the total'
}
Add-Case 'dead-server' 'server dead: quiet for three days, then an alarm every run [simulated server and clock]' {
  Add-Dump $D2; Assert-Run 0 'first'; $T.Fault = 'dead'
  $T.Clock = $T.Clock.AddDays(2); Assert-Run 20 'two days'; Assert-Equal $T.Alarms.Count 0 'alarms'
  $T.Clock = $T.Clock.AddDays(1); Assert-Run 61 'three days and more'
  Assert-Equal (Invoke-Run 0 'Watch') 61 'watch'
  Assert-Equal @($T.Alarms | Where-Object { $_ -match '^toast STALE' }).Count 1 'notifications'
  Assert-Equal @($T.Alarms | Where-Object { $_ -match '^event STALE' }).Count 1 'event log entries'
  Assert-Equal (Get-Kept).Count 1 'files'
}
Add-Case 'silent-server' 'a server that answers but has nothing new is found too [simulated clock]' {
  Add-Dump $D2; Assert-Run 0 'first'; $T.Clock = $T.Clock.AddDays(4); Assert-Run 61 'four days'
}
Add-Case 'never-anything' 'an empty destination is an alarm, not a success [simulated server]' { Assert-Run 61 'empty' }
Add-Case 'alarm-fails' 'an alarm that cannot be delivered has its own exit code; the other route is still used [simulated]' {
  $T.Fault = 'truncated'; Add-Dump $D2; $T.AlarmFails = $true; Assert-Run 4 'fetch'
  Assert-Equal (Invoke-Run 0 'Watch') 4 'watch'; Assert-Equal @($T.Alarms | Where-Object { $_ -match '^toast ' }).Count 1 'notifications'
}
Add-Case 'watch' 'Watch reports a failed last run, a run that stopped happening and nothing else; the fetch shows no notification [simulated clock]' {
  Assert-Equal (Invoke-Run 0 'Watch') 61 'nothing here yet'
  Add-Dump $D1; Assert-Run 0 'good'; Assert-Equal (Invoke-Run 0 'Watch') 0 'after a good run'; Assert-Equal $T.Alarms.Count 0 'alarms'
  Add-Dump $D2; $T.Fault = 'flip'; Assert-Run 22 'bad'; Assert-Equal @($T.Alarms | Where-Object { $_ -match '^toast' }).Count 0 'notifications of the fetch'
  Assert-Equal (Invoke-Run 0 'Watch') 60 'after a bad run'; Assert-That (($T.Alarms -join ' ') -match 'toast RUN_FAILED: the last run reported SOURCE_INVALID') 'the notification names it'
  $T.Fault = 'dead'; Assert-Run 20 'dead'; Assert-Equal (Invoke-Run 0 'Watch') 0 'a server that did not answer once'
  $T.Clock = $T.Clock.AddDays(3.5); $null = Invoke-Run 0 'Watch'
  Assert-That (($script:Problems | ForEach-Object { $_[0] }) -contains 'RUN_FAILED') 'no run for more than three days'
}
Add-Case 'watch-read-only' 'Watch works beside an active run and changes no file [real processes]' {
  Add-Dump $D1; Assert-Run 0 'first'; Add-Dump $D2
  $before = (Get-ChildItem $T.Root -Recurse -File | ForEach-Object { "$($_.FullName) $($_.Length) $($_.LastWriteTimeUtc.Ticks)" }) -join '|'
  $null = Invoke-Run 0 'Watch'
  Assert-Equal ((Get-ChildItem $T.Root -Recurse -File | ForEach-Object { "$($_.FullName) $($_.Length) $($_.LastWriteTimeUtc.Ticks)" }) -join '|') $before 'files'
  $p = Start-Hanging
  try { [IO.File]::WriteAllText("$($T.Root)\files\$D2", 'x'); Assert-Equal (Invoke-Run 0 'Watch') 0 'exit code' } finally { $p.Kill(); $p.WaitForExit() }
}
Add-Case 'host-key' 'a wrong host key and a refused login each raise their own alarm at once, beside a fresh copy [simulated answer; loopback.ps1 does it for real]' {
  Add-Dump $D1; Assert-Run 0 'first'; Add-Dump $D2
  foreach ($x in @('hostkey', 26, 'HOST_KEY'), @('login', 27, 'REFUSED_LOGIN')) {
    $T.Fault = $x[0]; Assert-Run $x[1] $x[0]; Assert-Equal ((Get-Kept) -join ' ') $D1 'files'
    Assert-Equal $T.Alarms.Count 1 'alarms'; Assert-That ($T.Alarms[0] -cmatch "^event $($x[2]): ") "the alarm is $($x[2]) (got $($T.Alarms[0]))"
  }
}
Add-Case 'ssh-config' 'pinned key, no password, no first-use trust, no agent [real file]' {
  $script:Incoming = "$($T.Root)\incoming"; $script:Tag = '20261227T000000Z-1'
  $text = [IO.File]::ReadAllText((Write-SshConfig (Read-Config $T.ConfigPath)))
  foreach ($line in 'StrictHostKeyChecking yes', 'UpdateHostKeys no', 'BatchMode yes', 'PasswordAuthentication no', 'KbdInteractiveAuthentication no',
    'PreferredAuthentications publickey', 'IdentitiesOnly yes', 'IdentityAgent none', 'ForwardAgent no') { Assert-That ($text -cmatch "(?m)^$line$") $line }
  Assert-Equal ([regex]::Matches($text, 'KnownHostsFile "[^"]*/known_hosts"').Count) 2 'pinned files'
}
Add-Case 'sftp-limits' 'a session that sends or prints without end, or hangs, is stopped [real processes]' {
  $script:Incoming = "$($T.Root)\incoming"; $script:Tag = '20261227T000000Z-1'
  $watch = "$($script:Incoming)\tmp-20261227T000000Z-1-x"
  $bodies = @{ 'too much output' = ":l`r`necho $('x' * 2000)`r`ngoto l"; 'more data than announced' = ":l`r`necho $('x' * 2000)>>`"$watch`"`r`ngoto l"; 'time limit' = ":l`r`ngoto l" }
  foreach ($k in $bodies.Keys) {
    [IO.File]::WriteAllText("$($T.Base)\fake.cmd", "@echo off`r`n$($bodies[$k])`r`n")
    Set-Setting sftp_path "$($T.Base)\fake.cmd"
    $r = & $original['Invoke-Sftp'] (Read-Config $T.ConfigPath) @('ls') $watch 100000 $(if ($k -eq 'time limit') { 2 } else { 60 })
    Assert-Equal $r.Stopped $k 'stopped because'
  }
}
Add-Case 'destination-kinds' 'network path, mapped or removable drive, USB disk, unknown bus, FAT and relative paths are refused [paths real, drive kinds simulated]' {
  Add-Dump $D2
  foreach ($bad in '\\server\share\archive', 'archive', 'C:archive', 'C:\', "$($T.Root)\", "$($T.Base)\x\..\archive", '\\?\C:\archive', 'C:/archive') {
    Set-Setting destination $bad; Assert-Equal (Invoke-Run) 12 "destination $bad"; Assert-That $T.Alarms.Count 'an alarm'
  }
  Set-Setting destination $T.Root
  foreach ($facts in @{ Type = 'Network'; Format = 'NTFS'; Bus = '' }, @{ Type = 'Removable'; Format = 'NTFS'; Bus = 'USB' }, @{ Type = 'Fixed'; Format = 'NTFS'; Bus = 'USB' },
    @{ Type = 'Fixed'; Format = 'NTFS'; Bus = '' }, @{ Type = 'Fixed'; Format = 'NTFS'; Bus = 'iSCSI' }, @{ Type = 'Fixed'; Format = 'NTFS'; Bus = 'File Backed Virtual' },
    @{ Type = 'Fixed'; Format = 'exFAT'; Bus = 'NVMe' }) { $T.Facts = $facts; Assert-Run 12 "drive $($facts.Values)"; Assert-NothingTaken }
}
Add-Case 'drive-facts' 'the system drive is a fixed internal NTFS disk; a substituted letter is not [real]' {
  $facts = & $original['Get-DriveFacts'] $env:SystemDrive.Substring(0, 1)
  Assert-Equal "$($facts.Type) $($facts.Format)" 'Fixed NTFS' 'system drive'
  Assert-That (@('NVMe', 'SATA', 'SAS', 'ATA', 'RAID') -contains $facts.Bus) "an internal bus (got '$($facts.Bus)')"
  $free = @([char[]](80..90) | Where-Object { -not [IO.Directory]::Exists("${_}:\") -and [int](New-Object IO.DriveInfo("$_")).DriveType -eq 1 })[0]
  & subst.exe "${free}:" $T.Base
  try { Assert-Equal (& $original['Get-DriveFacts'] "$free").Bus '' 'bus of a substituted letter' } finally { & subst.exe "${free}:" /D }
}
Add-Case 'junction-root' 'a destination that is, or is below, a junction is refused [real junction]' {
  Add-Dump $D2
  $null = New-Item -ItemType Junction -Path "$($T.Base)\link" -Target $T.Root
  $null = New-Item -ItemType Junction -Path "$($T.Base)\up" -Target $T.Base
  foreach ($p in "$($T.Base)\link", "$($T.Base)\up\archive") { Set-Setting destination $p; Assert-Equal (Invoke-Run) 12 $p }
  Assert-NothingTaken
}
Add-Case 'junction-files' 'the files folder replaced by a junction: refused, the target is untouched [real junction]' {
  Add-Dump $D2
  $elsewhere = "$($T.Base)\elsewhere"; [void][IO.Directory]::CreateDirectory($elsewhere); [IO.File]::WriteAllText("$elsewhere\mine.txt", 'x')
  [IO.Directory]::Delete("$($T.Root)\files"); $null = New-Item -ItemType Junction -Path "$($T.Root)\files" -Target $elsewhere
  Assert-Run 12 'files'; Assert-Equal @(Get-ChildItem $elsewhere).Count 1 'objects in the target'
}
Add-Case 'junction-inside' 'a junction in incoming or files is reported and never followed or deleted [real junction]' {
  Add-Dump $D2; Assert-Run 0 'first'
  $elsewhere = "$($T.Base)\elsewhere"; [void][IO.Directory]::CreateDirectory($elsewhere); [IO.File]::WriteAllText("$elsewhere\mine.txt", 'x')
  foreach ($at in "incoming\tmp-20261227T000000Z-1-x", "files\$D1") {
    $null = New-Item -ItemType Junction -Path "$($T.Root)\$at" -Target $elsewhere
    Assert-Equal (Invoke-Run) 31 $at
    Assert-That (Test-Path "$($T.Root)\$at") 'the junction is still there'; [IO.Directory]::Delete("$($T.Root)\$at")
  }
  Assert-That (Test-Path "$elsewhere\mine.txt") 'the target file'
}
Add-Case 'marker' 'without its marker, or with one for another database, the destination is refused [real files]' {
  Add-Dump $D2; $m = "$($T.Root)\afldb-archive-workstation.json"
  [IO.File]::WriteAllText($m, '{"format":"afldb-archive-workstation/1","database":"other"}'); Assert-Run 12 'other'
  [IO.File]::WriteAllText($m, '{}'); Assert-Run 12 'empty'
  Remove-Item $m; Assert-Run 12 'missing'; Assert-NothingTaken
}
Add-Case 'initialize' 'Initialize refuses a folder that is not empty and changes nothing in it [real files]' {
  $d = "$($T.Base)\documents"; [void][IO.Directory]::CreateDirectory($d); [IO.File]::WriteAllText("$d\letter.txt", 'x')
  Set-Setting destination $d; Assert-Equal (Invoke-Run 0 'Initialize') 12 'exit code'
  Assert-Equal @(Get-ChildItem $d).Count 1 'objects'
}
Add-Case 'config' 'an unknown, missing or unusable setting is refused [real files]' {
  foreach ($bad in @('keep_dayly', 1), @('keep_daily', 0), @('keep_daily', '90'), @('host', '-oProxyCommand=x'), @('host', '<address>'), @('remote_dir', "/a`nget x"), @('identity_file', 'C:\a" b')) {
    $before = $T.Config[$bad[0]]; Set-Setting $bad[0] $bad[1]; Assert-Equal (Invoke-Run) 2 "$($bad -join '=')"
    if ($null -eq $before) { $T.Config.Remove($bad[0]) } else { $T.Config[$bad[0]] = $before }
  }
  $T.Config.Remove('user'); Set-Setting port 22; Assert-Equal (Invoke-Run) 2 'missing user'
  [IO.File]::WriteAllText($T.ConfigPath, ''); Assert-Equal (Invoke-Run) 2 'empty file'
}
Add-Case 'damaged-newest' 'a damaged newest file is quarantined, never the newest good copy; the server copy is taken again [real files]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'
  $f = "$($T.Root)\files\$D2"; $b = [IO.File]::ReadAllBytes($f); $b[100] = $b[100] -bxor 1; [IO.File]::WriteAllBytes($f, $b)
  Assert-Run 30 'damage'; Assert-Equal ((Get-Kept) -join ' ') $D1 'files'
  Assert-Equal ([string](Get-Content "$($T.Root)\state\run.json" | ConvertFrom-Json).newest) $D1 'newest verified'
  Assert-Run 30 'still an alarm while the damaged file is there'; Assert-Equal (Get-Kept).Count 2 'files'
  Remove-Item "$($T.Root)\quarantine\*" -Exclude '*.json'; Assert-Run 0 'after it was deleted by hand'; Assert-Equal (Get-Left 'quarantine') 1 'the receipt stays'
}
Add-Case 'damaged-old' 'the weekly check finds damage in an old file [real files]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'
  $f = "$($T.Root)\files\$D1"; $b = [IO.File]::ReadAllBytes($f); $b[100] = $b[100] -bxor 1; [IO.File]::WriteAllBytes($f, $b)
  Assert-Run 0 'not due'
  Assert-Equal (Invoke-Run 0 'Status') 0 'status only looks at sizes'
  $T.Clock = $T.Clock.AddDays(7); Add-Dump 'afldb_prod-20270103-041000.dump.gpg'; Assert-Run 30 'due'
}
Add-Case 'verify-mode' 'Verify reads every file at once, finds the damaged one and fetches nothing [real files]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'; $calls = $T.Calls; Assert-Run 0 'good' 0 'Verify'
  $f = "$($T.Root)\files\$D1"; $b = [IO.File]::ReadAllBytes($f); $b[100] = $b[100] -bxor 1; [IO.File]::WriteAllBytes($f, $b)
  Assert-Run 30 'damaged' 0 'Verify'; Assert-Equal ((Get-Kept) -join ' ') $D2 'files'; Assert-Equal ($T.Calls - $calls) 0 'transfers'
}
Add-Case 'quarantine-changed' 'after damage here, the server cannot supply other content under that name [simulated server]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'
  Remove-Item "$($T.Root)\files\$D2"; Add-Dump $D2
  Assert-Run 23 'other content'; Assert-Equal ((Get-Kept) -join ' ') $D1 'files'
  Assert-Run 23 'other content, also in the next run'; Assert-Equal (Get-Left 'quarantine') 1 'the receipt stays'
}
Add-Case 'receipt-damaged' 'an unreadable receipt is an alarm; the file is neither used nor removed [real files]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'
  [IO.File]::WriteAllText("$($T.Root)\receipts\$D2.json", '{"format":'); Assert-Run 30 'receipt'
  Assert-Equal (Get-Kept).Count 2 'files'
}
Add-Case 'retention-rule' 'keeps the last file of the newest N days, weeks and months that have one [real calculation]' {
  $c = @{ database = 'afldb_prod'; keep_daily = 3; keep_weekly = 3; keep_monthly = 3 }
  $names = 0..120 | ForEach-Object { Get-DumpName $T.Today.AddDays(-$_) }
  $names += Get-DumpName $T.Today '010000'
  $keep = (Get-Retained $c $names).Keys | Sort-Object
  # 27 Dec 2026 is a Sunday. Weeks end on Sundays; months: December, November, October.
  $want = '20261031', '20261130', '20261213', '20261220', '20261225', '20261226', '20261227' | ForEach-Object { "afldb_prod-$_-041000.dump.gpg" }
  Assert-Equal ($keep -join ' ') ($want -join ' ') 'kept'
  $c = @{ database = 'afldb_prod'; keep_daily = 90; keep_weekly = 52; keep_monthly = 60 }
  $n = (Get-Retained $c @(0..2500 | ForEach-Object { Get-DumpName $T.Today.AddDays(-$_) })).Count
  Assert-That ($n -ge 182 -and $n -le 185) "182 to 185 files as in CAPACITY.md (got $n)"
}
Add-Case 'retention-run' 'deletes what expired, only recorded files, and does not fetch it again [real files]' {
  Set-Setting keep_daily 3; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Add-Days 3; Assert-Run 0 'first'; Add-Test
  foreach ($i in 1..2) { $T.Clock = $T.Clock.AddDays(1); $T.Today = $T.Today.AddDays(1); Add-Dump (Get-DumpName $T.Today); Assert-Run 0 "day $i"; Add-Test; Assert-Run 0 "day $i after the test" }
  Assert-Equal ((Get-Kept) -join ' ') ((27..29 | ForEach-Object { "afldb_prod-202612$_-041000.dump.gpg" }) -join ' ') 'files'
  Assert-Equal ((Get-Receipts) -join ' ') ((Get-Kept) -join ' ') 'receipts'
  $calls = $T.Calls; Assert-Run 0 'again'; Assert-Equal ($T.Calls - $calls) 1 'transfers'
}
Add-Case 'retention-foreign' 'a file this tool did not write stops retention and stays [real files]' {
  Set-Setting keep_daily 1; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'; Add-Test; [IO.File]::WriteAllText("$($T.Root)\files\mine.txt", 'x')
  Assert-Run 31 'foreign file'; Assert-Equal (Get-Kept).Count 3 'files'
  Remove-Item "$($T.Root)\files\mine.txt"; Assert-Run 0 'afterwards'; Assert-Equal ((Get-Kept) -join ' ') $D2 'files'
}
Add-Case 'retention-limit' 'more deletions than expected, or a HOLD file: nothing is deleted, alarm [real files]' {
  Add-Days 47; Assert-Run 0 'first' 47; Add-Test
  Set-Setting keep_daily 1; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Assert-Run 32 'forty-six'; Assert-Equal (Get-Kept).Count 47 'files'
  Set-Setting keep_daily 5; [IO.File]::WriteAllText("$($T.Root)\HOLD", ''); Assert-Run 32 'hold'; Assert-Equal (Get-Kept).Count 47 'files'
  Remove-Item "$($T.Root)\HOLD"; Assert-Run 0 'forty-two'; Assert-Equal (Get-Kept).Count 5 'files'
}
Add-Case 'retention-missed-test' 'after months without a test: held, then released by hand up to the number given, never anything newer than the proved file [real files, simulated clock]' {
  Set-Setting keep_daily 3; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Add-Days 60; Assert-Run 0 'first' 60; $proved = Get-DumpName $T.Today.AddDays(-5); Add-Test $proved
  foreach ($i in 1, 2) { Assert-Run 32 'held'; Assert-Equal (Get-Kept).Count 60 'files' }
  Assert-That (($T.Alarms -join ' ') -match 'delete 52 files, \S+ to \S+, more than 45.*-AllowDelete 52') 'the alarm gives the number and the names'
  Assert-Run 32 'one too few' 0 'Fetch' 51; Assert-Equal (Get-Kept).Count 60 'files'
  [IO.File]::WriteAllText("$($T.Root)\HOLD", ''); Assert-Run 32 'HOLD is stronger' 0 'Fetch' 1000; Remove-Item "$($T.Root)\HOLD"
  Assert-Run 0 'by hand' 0 'Fetch' 52
  Assert-Equal ((Get-Kept) -join ' ') ((7..0 | ForEach-Object { Get-DumpName $T.Today.AddDays(-$_) }) -join ' ') 'the proved file, two before it, five after it'
  Assert-Run 0 'the next ordinary run'; Assert-Equal (Get-Kept).Count 8 'files'
}
Add-Case 'retention-protected' 'even if the rule kept nothing, the proved file, newer ones and the newest readable one stay [simulated wrong rule]' {
  Add-Days 6; Assert-Run 0 'first' 6; Add-Test $D1
  function script:Get-Retained { @{} }
  try { Assert-Run 0 'wrong rule'; Assert-Equal ((Get-Kept) -join ' ') "$D1 $D2" 'files'; Add-Test $D2
    $c = Read-Config $T.ConfigPath; $held = Get-Held $c; Remove-Expired $c $held $D1 (Get-Tests $c) 0 6>$null; Assert-Equal ((Get-Kept) -join ' ') "$D1 $D2" 'the newest readable one'
  } finally { Set-Item function:script:Get-Retained $original['Get-Retained'] }
}
Add-Case 'retention-interrupted' 'a deletion that was stopped half way is finished, without an alarm [simulated stop]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'; Set-Setting keep_daily 1; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0; Add-Test
  [IO.File]::Move("$($T.Root)\receipts\$D1.json", "$($T.Root)\deleted\$D1.json")
  Assert-Run 0 'afterwards'; Assert-Equal ((Get-Kept) -join ' ') $D2 'files'
}
Add-Case 'untested-displace-nothing' 'files newer than the last tested one are neither deleted nor counted: a month of bad files pushes no good one out [simulated server and clock]' {
  Set-Setting keep_daily 3; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Add-Days 6; Assert-Run 0 'first' 6; Assert-Equal (Get-Kept).Count 6 'without any test nothing is deleted'
  Add-Test $D1; Assert-Run 0 'after a test'; $good = 24..26 | ForEach-Object { "afldb_prod-202612$_-041000.dump.gpg" }
  Assert-Equal ((Get-Kept) -join ' ') (($good + $D2) -join ' ') 'files'
  foreach ($i in 1..30) { $T.Clock = $T.Clock.AddDays(1); $T.Today = $T.Today.AddDays(1); Add-Dump (Get-DumpName $T.Today) 300; Assert-Run 0 "day $i" }
  Assert-Equal (Get-Kept).Count 34 'files'
  foreach ($g in $good) { Assert-That ((Get-Kept) -ccontains $g) "$g is still here" }
  $last = 2..0 | ForEach-Object { Get-DumpName $T.Today.AddDays(-$_) }
  Add-Test; Assert-Run 0 'after the next test'; Assert-Equal ((Get-Kept) -join ' ') ((@($D1) + $last) -join ' ') 'the old proved file, and by the ordinary rule the last three'
}
Add-Case 'useless-displace-nothing' 'only proved files take a place from proved ones: a month of files that no key opens costs none, also after the next good check [simulated server and clock]' {
  Set-Setting keep_daily 5; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Add-Days 5; Assert-Run 0 'first' 5; $proved = Get-Kept; foreach ($n in $proved) { Add-Test $n }
  foreach ($i in 1..30) { Add-Dump (Step-Days 1) 300; Assert-Run 0 "day $i" }
  $n = Step-Days 1; Add-Dump $n; Assert-Run 0 'a good one'; Add-Test $n; Assert-Run 0 'after its test'
  # Five places of the proved files (the new one took the oldest), and the ordinary rule beside them: the last five days.
  $want = @($proved[1..4]) + @(4..1 | ForEach-Object { Get-DumpName $T.Today.AddDays(-$_) }) + $n
  Assert-Equal ((Get-Kept) -join ' ') ($want -join ' ') 'files'
  # By hand, an old unproven file does not displace a proved one either.
  $c = Read-Config $T.ConfigPath; $p = @{}; foreach ($x in $proved[1..4]) { $p[$x] = $true }
  $keep = Get-Keepers $c ($proved + 'afldb_prod-20270101-041000.dump.gpg' + 'afldb_prod-20270102-041000.dump.gpg') $p
  foreach ($x in $proved[1..4]) { Assert-That $keep.ContainsKey($x) "$x keeps its place" }
}
Add-Case 'unproven-limit' 'files that no check proved have a size limit of their own, with an alarm; a check makes room again [real files, simulated sizes]' {
  Add-Dump $D1; Assert-Run 0 'first'
  $c = Read-Config $T.ConfigPath; $c.max_unproven_gib = 2000 / 1GB
  $script:Incoming = "$($T.Root)\incoming"; $script:Tag = "20261227T000000Z-$PID"; $state = Read-State $T.Root; $held = Get-Held $c
  Add-Dump $D2 1500; $script:Problems.Clear(); Receive-New $c $held $state 0 @{} 6>$null
  Assert-That ("$($script:Problems | ForEach-Object { $_ -join ' ' })" -match '^OVER_LIMIT .*max_unproven_gib') 'refused'; Assert-Equal ((Get-Kept) -join ' ') $D1 'files'
  $script:Problems.Clear(); Receive-New $c $held $state 0 @{ $D1 = $true } 6>$null
  Assert-Equal $script:Problems.Count 0 'problems once the first is proved'; Assert-Equal (Get-Kept).Count 2 'files'
}
Add-Case 'test-record' 'a test is recorded only for the bytes kept here; a false or damaged record counts for nothing [real files]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'
  $a = 'a' * 64; $sha = Get-Sha "$($T.Root)\files\$D1"
  $record = { param($n, $h, $d, $p) Invoke-Main 'RecordTest' $T.ConfigPath 0 @{ File = $n; Sha256 = $h; Decrypted = $d; Production = $p } 6>$null }
  Assert-Equal (& $record $D1 ('0' * 64) $a $a) 30 'another hash'; Assert-Equal (& $record 'afldb_prod-20261201-041000.dump.gpg' $sha $a $a) 2 'a file not kept here'
  Assert-Equal (& $record '..\x' $sha $a $a) 2 'not a name'; Assert-Equal (& $record $D1 $sha '' '') 2 'no hash of the decrypted dump'
  Assert-Equal (& $record $D1 $sha $sha $sha) 2 'the hash of the encrypted file given twice'
  Assert-Equal (& $record $D1 $sha $a ('b' * 64)) 23 'production has another dump'; Assert-Equal (Get-Left 'tests') 0 'records'
  $c = Read-Config $T.ConfigPath; $script:Problems.Clear(); Assert-Equal (Get-Tests $c).Name '' 'tested'
  [IO.File]::WriteAllText("$($T.Root)\tests\a.json", "{`"format`":`"afldb-decryption-test/1`",`"name`":`"$D2`",`"sha256`":`"$('0' * 64)`",`"plain_sha256`":`"$('a' * 64)`",`"compared_with`":`"production`",`"recorded`":`"2026-12-26T20:00:00Z`"}")
  Assert-Run 31 'a record with another hash'; Assert-Equal (Get-Tests $c).Name '' 'tested'
  [IO.File]::WriteAllText("$($T.Root)\tests\a.json", '{"format":'); Assert-Run 31 'a damaged record'
  Remove-Item "$($T.Root)\tests\a.json"; Add-Test $D1; Assert-Run 0 'a good record'; Assert-Equal (Get-Tests $c).Name $D1 'tested'
}
Add-Case 'test-not-compared' 'a decryption that was not compared with production is recorded but proves nothing: no deletion, still due [simulated clock]' {
  Set-Setting keep_daily 1; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'; Add-Test $D2 ''; Assert-Equal (Get-Left 'tests') 1 'records'
  Assert-Run 0 'no deletion'; Assert-Equal (Get-Kept).Count 2 'files'
  $T.Clock = $T.Clock.AddDays(36); $T.Today = $T.Today.AddDays(36); Add-Dump (Get-DumpName $T.Today); Assert-Run 64 'still due'
}
Add-Case 'tested-preferred' 'a week and a month keep their proved file, so useless month-end files do not replace it [real calculation and files]' {
  $c = @{ database = 'afldb_prod'; keep_daily = 1; keep_weekly = 0; keep_monthly = 3 }
  $names = 0..80 | ForEach-Object { Get-DumpName $T.Today.AddDays(-$_) }
  $proved = @{ 'afldb_prod-20261115-041000.dump.gpg' = $true; 'afldb_prod-20261110-041000.dump.gpg' = $true }
  $keep = @((Get-Retained $c $names $proved).Keys | Sort-Object) -join ' '
  Assert-Equal $keep ('20261031', '20261115', '20261227' -replace '.+', 'afldb_prod-$0-041000.dump.gpg' -join ' ') 'months'
  $c.keep_monthly = 0; $c.keep_weekly = 2
  $keep = @((Get-Retained $c $names @{ 'afldb_prod-20261215-041000.dump.gpg' = $true }).Keys | Sort-Object) -join ' '
  Assert-Equal $keep ('20261215', '20261227' -replace '.+', 'afldb_prod-$0-041000.dump.gpg' -join ' ') 'weeks'
  Set-Setting keep_daily 1; Set-Setting keep_weekly 0; Set-Setting keep_monthly 1
  Add-Days 3; Assert-Run 0 'first'; Add-Test $D1; Add-Test $D2
  $T.Clock = $T.Clock.AddDays(1); $T.Today = $T.Today.AddDays(1); Add-Dump (Get-DumpName $T.Today); Assert-Run 0 'the fourth'
  Assert-Equal ((Get-Kept) -join ' ') "$D2 $(Get-DumpName $T.Today)" 'files'
}
Add-Case 'test-due' 'warns when no decryption test was recorded for 35 days, from the start and after the last one [simulated clock]' {
  Add-Dump $D2; Assert-Run 0 'first'
  $go = { param($days) $T.Clock = $T.Clock.AddDays($days); $T.Today = $T.Today.AddDays($days); Add-Dump (Get-DumpName $T.Today) }
  & $go 34; Assert-Run 0 '34 days'; & $go 2; Assert-Run 64 '36 days'; Assert-Equal (Invoke-Run 0 'Watch') 64 'watch'
  Add-Test; Assert-Run 0 'after a test'; & $go 36; Assert-Run 64 '36 days after it'
}
Add-Case 'test-repeated' 'recording an old test again, or testing only old files, does not end the alarm; a test of a new file does [simulated clock]' {
  Add-Dump $D1; Add-Dump $D2; Assert-Run 0 'first'; Add-Test $D2
  $go = { param($days) $T.Clock = $T.Clock.AddDays($days); $T.Today = $T.Today.AddDays($days); Add-Dump (Get-DumpName $T.Today) }
  & $go 36; Assert-Run 64 'due'; Add-Test $D2; Assert-Run 64 'the same file again'
  Add-Test $D1; Assert-Run 0 'an older file, for now'; & $go 3; Assert-Run 64 'the newest proved file is 39 days old'
  Assert-That (($T.Alarms -join ' ') -match 'TEST_DUE: the newest file proved good') 'the alarm names it'
  Add-Test; Assert-Run 0 'a new file'
}
Add-Case 'key-rights' 'the runbook commands leave exactly three accounts on the fetch key, and OpenSSH then accepts it [real key and rights; this account stands for the fetch account]' {
  $md = [IO.File]::ReadAllText((Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'docs\runbooks\backup-archive-workstation.md'))
  $m = [regex]::Match($md, '(?s)# key rights: begin\r?\n(.*?)# key rights: end'); Assert-That $m.Success 'the block is in the runbook'
  $Program = $T.Base; $me = [Security.Principal.WindowsIdentity]::GetCurrent(); $Fetch = $me.Name
  $keygen = "$env:SystemRoot\System32\OpenSSH\ssh-keygen.exe"; & $keygen -q -t ed25519 -N '""' -f "$Program\fetch-key"
  & icacls.exe "$Program\fetch-key" /grant '*S-1-5-32-545:R' '*S-1-5-32-546:F' | Out-Null
  $ErrorActionPreference = 'Continue'
  $said = & $keygen -y -P '""' -f "$Program\fetch-key" 2>&1; Assert-That ($LASTEXITCODE -ne 0) "refused while others have rights ($said)"
  # Only an administrator can give the file to the group; here the owner stays this account.
  $block = $m.Groups[1].Value; Assert-That ($block.Contains('$acl.SetOwner($admins)')) 'the owner is set'
  $list = & ([scriptblock]::Create($block.Replace('$acl.SetOwner($admins)', '')))
  $said = & $keygen -y -f "$Program\fetch-key" 2>&1; Assert-Equal $LASTEXITCODE 0 "accepted afterwards ($said)"
  $ErrorActionPreference = 'Stop'
  $have = @((New-Object IO.FileInfo("$Program\fetch-key")).GetAccessControl().GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier]) | ForEach-Object { "$($_.IdentityReference) $($_.FileSystemRights)" } | Sort-Object)
  Assert-Equal ($have -join '; ') ((@('S-1-5-18 FullControl', 'S-1-5-32-544 FullControl', "$($me.User.Value) Read, Synchronize") | Sort-Object) -join '; ') 'accounts'
  Assert-Equal @($list).Count 3 'lines shown to the owner'
}
Add-Case 'attended' 'a fetch by hand is a task of the fetch account that is always removed, also when it never starts; one left behind is named; the console command refuses to fetch [task commands replaced, nothing is registered]' {
  $dir = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
  $said = New-Object Collections.ArrayList; $answers = New-Object Collections.Queue; 267011, 267045, 267009, 24 | ForEach-Object { $answers.Enqueue($_) }
  $parse = { param($a) $h = @{}; for ($i = 0; $i -lt $a.Count; $i++) { if ("$($a[$i])" -match '^-(\w+):?$') { $h[$Matches[1]] = $(if ($i + 1 -lt $a.Count) { $a[$i + 1] } else { $true }) } }; $h }
  function New-ScheduledTaskAction { $h = & $parse $args; [void]$said.Add("action $($h.Argument)"); 'A' }
  function New-ScheduledTaskPrincipal { $h = & $parse $args; [void]$said.Add("as $($h.UserId) $($h.LogonType) $($h.RunLevel)"); 'P' }
  function New-ScheduledTaskSettingsSet { 'S' }
  function Register-ScheduledTask { [void]$said.Add('register') }
  function Start-ScheduledTask { [void]$said.Add('start'); if ($T.Fault -eq 'nostart') { throw 'simulated: not started' } }
  function Get-ScheduledTask { if ($T.Fault -eq 'leftover') { @{ State = 'Ready' } } }
  function Get-ScheduledTaskInfo { @{ LastTaskResult = $(if ($T.Fault -eq 'never') { $T.Calls++; if ($T.Calls -gt 500) { throw 'waits for ever' }; 267011 } elseif ($T.Fault -eq 'endless') { $T.Calls++; if ($T.Calls -gt 9000) { throw 'waits for ever' }; 267009 } else { $answers.Dequeue() }) } }
  function Unregister-ScheduledTask { [void]$said.Add('unregister') }
  function Start-Sleep { }
  Copy-Item "$dir\tools\maintenance\archive-workstation\afldb-archive-attended.ps1" $T.Base
  . "$($T.Base)\afldb-archive-attended.ps1"
  Assert-Equal "$Program $Archive" "$($T.Base) $($T.Root)" 'folders'
  Assert-Equal (ArchiveFetch -AcceptNew 30 -AllowDelete 7) 24 'result of the task'
  Assert-That ($said[0] -cmatch '-Mode Fetch .* -Operational -AcceptNew 30 -AllowDelete 7$') 'arguments'
  Assert-Equal ($said[1..4] -join '; ') "as $env:COMPUTERNAME\afldb-fetch S4U Limited; register; start; unregister" 'steps'
  $T.Fault = 'nostart'; $failed = $false; try { $null = ArchiveFetch } catch { $failed = $true }
  Assert-That $failed 'a task that does not start is an error'; Assert-Equal $said[-1] 'unregister' 'removed all the same'
  foreach ($x in @('never', 'did not start the task within two minutes.*batch job'), @('endless', 'did not end within its time limit')) {
    $T.Fault = $x[0]; $T.Calls = 0; $said.Clear(); $text = ''; try { $null = ArchiveFetch } catch { $text = "$_" }
    Assert-That ($text -match $x[1]) "$($x[0]): ends with an error (got '$text')"; Assert-Equal $said[-1] 'unregister' "$($x[0]): removed"
  }
  $T.Fault = 'leftover'; $said.Clear(); $text = ''; try { $null = ArchiveFetch } catch { $text = "$_" }
  Assert-That ($text.Contains("(state: Ready)") -and $text.EndsWith("Unregister-ScheduledTask -TaskName 'AFLDB archive fetch by hand' -Confirm:`$false")) "a task left behind: says how to remove it (got '$text')"
  Assert-Equal @($said | Where-Object { $_ -match '^(register|start|unregister)$' }).Count 0 'steps with a task left behind'; $said.Clear()
  Assert-That ($said.Count -eq 0) 'nothing done yet'; Remove-Item function:Register-ScheduledTask; $text = ''; try { $null = ArchiveFetch } catch { $text = "$_" }
  Assert-That ($text -match '^refused: AFLDB_TEST_RUN' -and -not $said.Count) "the real task commands are out of reach of a test (got '$text')"
  $refused = $false; try { Archive -Mode Fetch } catch { $refused = $true }; Assert-That $refused 'no fetch in the console'
}
Add-Case 'log-clean' 'text from the server reaches the log as one printable line, and the log names no key or host [simulated server]' {
  $T.Fault = 'dead'; $null = Invoke-Run; $log = [IO.File]::ReadAllText("$($T.Root)\state\fetch.log")
  Assert-That ($log -match 'sftp exit 255') 'the failure is logged'
  Assert-That ($log -notmatch 'known_hosts|\\key') 'no key path'
  Assert-Equal (Format-Safe "a`r`nb$([char]27)[2Jc") 'a b [2Jc' 'cleaned text'
}
Add-Case 'toast-text' 'the notification is valid XML with text escaped, accepted by the Windows parser; it is not shown [real parser]' {
  $null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom, ContentType = WindowsRuntime]
  $x = New-Object Windows.Data.Xml.Dom.XmlDocument; $x.LoadXml((New-ToastXml 'a <b> & "c"'))
  Assert-Equal $x.GetElementsByTagName('text').Item(1).InnerText 'a <b> & "c"' 'text'
}
Add-Case 'task-template' 'Windows accepts both task templates once filled in; they are only parsed in memory, nothing is registered [real parser]' {
  $dir = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
  $service = New-Object -ComObject Schedule.Service; $service.Connect()
  foreach ($x in @('fetch', '2 2 0 True PT4H False PT4H'), @('watch', '2 3 0 True PT1H False ')) {
    $xml = [IO.File]::ReadAllText("$dir\tools\maintenance\archive-workstation\afldb-archive-$($x[0]).task.xml")
    $xml = [regex]::Replace($xml, '__(FETCH_ACCOUNT|OWNER)__', "$env:COMPUTERNAME\$env:USERNAME").Replace('__PROGRAM_DIR__', 'C:\Program folder')
    Assert-That ($xml -notmatch '__') 'no placeholder left'
    $task = $service.NewTask(0); $task.XmlText = $xml
    Assert-Equal "$($task.Triggers.Count) $($task.Principal.LogonType) $($task.Principal.RunLevel) $($task.Settings.StartWhenAvailable) $($task.Settings.ExecutionTimeLimit) $($task.Settings.WakeToRun) $($task.Triggers.Item(1).Repetition.Interval)" $x[1] 'triggers, logon type, level, catch up, limit, wakes the computer, repeated'
  }
}
Add-Case 'example-config' 'the example configuration is refused as it stands and accepted once filled in [real file]' {
  $dir = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
  $text = [IO.File]::ReadAllText("$dir\tools\maintenance\archive-workstation\config.example.json")
  $f = "$($T.Base)\example.json"; [IO.File]::WriteAllText($f, $text)
  $refused = $false; try { $null = Read-Config $f } catch { $refused = $true }; Assert-That $refused 'placeholders are refused'
  [IO.File]::WriteAllText($f, $text.Replace('<address of the server>', 'server.example').Replace('<export directory on the server>', '/export').Replace('<empty folder on an internal disk>', 'C:\\x').Replace('<full path of the fetch key>', 'C:\\y').Replace('<full path of the pinned host key file>', 'C:\\z').Replace('<16 characters: the encryption subkey of the recovery key>', '0102030405060708'))
  $c = Read-Config $f; Assert-Equal "$($c.keep_daily) $($c.keep_weekly) $($c.keep_monthly) $($c.max_age_days) $($c.max_new_per_day) $($c.check_every_days) $($c.max_test_age_days) $($c.verify_every_days)" '90 52 60 3 3 3 7 1' 'rules'
}
Add-Case 'hash-for-gate' 'HashForGate prints the SHA-256 of a local file as a program and as a function, and refuses the rest [real processes]' {
  $f = "$($T.Base)\x.dump"; [IO.File]::WriteAllText($f, 'abc'); $want = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  $run = { param($p) $o = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $Subject -HashForGate $p 2>$null; "$LASTEXITCODE $o" }
  $before = (Get-Item $f).LastWriteTimeUtc
  $ErrorActionPreference = 'Continue'
  Assert-Equal (& $run $f) "0 $want  x.dump" 'program'
  Assert-Equal (& $run "$f.absent") '22 ' 'absent'
  $ErrorActionPreference = 'Stop'
  $g = Get-AfldbGateHash $f; Assert-Equal "$($g.Sha256) $($g.Bytes) $($g.Name)" "$want 3 x.dump" 'function'
  Assert-Equal (Get-Item $f).LastWriteTimeUtc $before 'time of the file'
  $null = New-Item -ItemType Junction -Path "$($T.Base)\l" -Target $T.Base; [IO.File]::WriteAllText("$($T.Base)\empty", '')
  $w = [IO.File]::Open("$($T.Base)\busy", 'Create', 'Write', 'Read'); $w.WriteByte(1); $w.Flush()
  try {
    foreach ($bad in "$($T.Base)\l\x.dump", "$($T.Base)\empty", "$($T.Base)\busy", 'x.dump', '\\localhost\x\x.dump', $T.Base) {
      $refused = $false; try { $null = Get-AfldbGateHash $bad } catch { $refused = $true }
      Assert-That $refused "refuses $bad"
    }
  } finally { $w.Dispose() }
}

Add-Case 'real-channel' 'a real alarm needs -Operational and no test mark; a refused one is exit code 4 and says why [real processes of a copy whose two routes write a file]' {
  # The copy cannot reach a person whatever its guard does, so this case can run it without the mark.
  $text = [IO.File]::ReadAllText($Subject); $sent = "$($T.Base)\sent"
  foreach ($x in @('[Diagnostics.EventLog]::WriteEntry(', '$null = @('), @('::CreateToastNotifier($app).Show((New-Object Windows.UI.Notifications.ToastNotification($xml)))', ' | Out-Null'),
    @('[Diagnostics.EventLogEntryType]::Error, 352)', "'x'); [IO.File]::AppendAllText('$sent', 'event ')"), @("  `$xml.LoadXml((New-ToastXml `$Text `$Title))", "  `$xml.LoadXml((New-ToastXml `$Text `$Title)); [IO.File]::AppendAllText('$sent', 'toast ')")) {
    if ($text.Split([string[]]@($x[0]), 'None').Count -ne 2) { throw "the copy cannot be made: $($x[0])" }
    $text = $text.Replace($x[0], $x[1])
  }
  if ($text -match 'WriteEntry|\.Show\(|CreateToastNotifier') { throw 'the copy still has a real route' }
  $copy = "$($T.Base)\copy.ps1"; [IO.File]::WriteAllText($copy, $text); $mark = $env:AFLDB_TEST_RUN; $ErrorActionPreference = 'Continue'
  try {
    foreach ($x in @('', $true, 0, 'event toast ', 'test alarm sent'), @('', $false, 4, '', 'not started with -Operational'), @('1', $true, 4, '', 'AFLDB_TEST_RUN is set'), @('1', $false, 4, '', 'AFLDB_TEST_RUN is set')) {
      [IO.File]::Delete($sent); $env:AFLDB_TEST_RUN = $x[0]; $with = @('-Mode', 'TestAlarm'); if ($x[1]) { $with += '-Operational' }
      $said = & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $copy @with 2>&1 | Out-String
      $code = $LASTEXITCODE; $got = if ([IO.File]::Exists($sent)) { [IO.File]::ReadAllText($sent) } else { '' }
      Assert-Equal "$code $got" "$($x[2]) $($x[3])" "mark '$($x[0])', -Operational $($x[1]) ($said)"; Assert-That ($said.Contains($x[4])) "it says '$($x[4])' (got '$said')"
    }
  } finally { $env:AFLDB_TEST_RUN = $mark; $ErrorActionPreference = 'Stop' }
}
Add-Case 'stored-mark' 'a test mark that Windows keeps for the account does not silence the installed tasks, one of a test does [simulated registry]' {
  function script:Get-StoredMark { $null, $T.Fault }
  $try = { param([bool] $o) $script:Operational = $o; try { Assert-RealChannel; 'open' } catch { "$($_.Exception.Message)" } finally { $script:Operational = $false } }
  $T.Fault = $env:AFLDB_TEST_RUN; Assert-Equal (& $try $true) 'open' 'kept by Windows'; Assert-That ((& $try $false) -match '-Operational') 'without -Operational still closed'
  $T.Fault = 'other'; Assert-That ((& $try $true) -match 'AFLDB_TEST_RUN') 'set by a test'
}
Add-Case 'no-switch' 'Fetch and Watch without -Operational fail every time, also when all is well, do nothing and say so in the log [real processes]' {
  [void][IO.Directory]::CreateDirectory("$($T.Root)\state")  # a run that just ended: a Watch that does start would wait half an hour for one
  [IO.File]::WriteAllText("$($T.Root)\state\run.json", "{`"ended`":`"$([DateTime]::UtcNow.ToString('yyyy-MM-ddTHH:mm:ssZ'))`"}")
  $ErrorActionPreference = 'Continue'
  foreach ($mode in 'Fetch', 'Watch') {
    $said = & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $Subject -Mode $mode -ConfigPath $T.ConfigPath 2>&1 | Out-String
    Assert-Equal $LASTEXITCODE 4 "$mode ($said)"; Assert-That ($said.Contains("refused: $mode needs -Operational")) "$mode says why (got '$said')"
  }
  $ErrorActionPreference = 'Stop'
  $script:LogFile = $null; [IO.File]::Delete("$($T.Root)\state\fetch.log")
  Assert-Equal (Deny-Unattended 'Watch' $T.ConfigPath 6>$null) 4 'in this process'
  Assert-That ([IO.File]::ReadAllText("$($T.Root)\state\fetch.log").Contains('refused: Watch needs -Operational')) 'the log of the archive has it'
  Assert-Equal (Deny-Unattended 'Fetch' "$($T.Base)\none.json" 6>$null) 4 'without a configuration'
}
Add-Case 'task-missing' 'a missing task is always named by the test alarm, and fails it once a decryption check or test was recorded [simulated tasks]' {
  $fetch = 'AFLDB archive fetch: -Operational'; $watch = 'AFLDB archive watch: -Operational'; $hand = 'AFLDB archive fetch by hand: -Operational'
  $try = { param($tasks) $T.Tasks = $tasks; @(Invoke-Main 'TestAlarm' $T.ConfigPath 0 6>&1 | ForEach-Object { "$_" }) }
  $said = & $try @(); Assert-Equal $said[-1] '0' 'before the installation'; Assert-That ("$said" -match 'WARNING: no task here for: fetch, watch') 'warns all the same'
  Add-Dump $D2; Assert-Run 0 'fetch'; Add-Test
  foreach ($x in @(@($fetch, $watch), 0, ''), @(@($fetch, $hand), 4, 'watch'), @(@($watch), 4, 'fetch'), @(@(), 4, 'fetch, watch')) {
    $said = & $try $x[0]; Assert-Equal $said[-1] "$($x[1])" "$($x[0])"; Assert-Equal ([bool]("$said" -match "no task here for: $($x[2])\.")) ($x[1] -eq 4) 'names it'
  }
}
Add-Case 'task-switch' 'the test alarm fails when a task lacks -Operational, and names it [simulated tasks]' {
  $good = 'AFLDB archive fetch: -File "x" -Mode Fetch -ConfigPath "c" -Operational'; $bad = 'AFLDB archive watch: -File "x" -Mode Watch -ConfigPath "c"'
  foreach ($x in @(@(), 0), @(@($good), 0), @(@($good, $bad), 4)) {
    $T.Tasks = $x[0]; $said = @(Invoke-Main 'TestAlarm' '' 0 6>&1 | ForEach-Object { "$_" })
    Assert-Equal $said[-1] "$($x[1])" ($said -join ' '); Assert-Equal ([bool]($said -match 'without -Operational.*AFLDB archive watch')) ($x[1] -eq 4) 'names the task'
  }
}

# ---- the owner's decryption check, with the real gpg and throw-away keys in the temporary folder
$KeyRoot = ''
function Initialize-TestKey {
  if ($script:KeyRoot) { return }
  $script:KeyRoot = [IO.Path]::GetFullPath((Join-Path ([IO.Path]::GetTempPath()) "afldb-ws-key-$PID"))
  [void][IO.Directory]::CreateDirectory("$KeyRoot\home")
  Invoke-TestGpg '--passphrase' 'correct horse' '--quick-generate-key' 'AFLDB harness' 'future-default' 'default' 'never'
  Invoke-TestGpg '--passphrase' 'correct horse' '--quick-generate-key' 'AFLDB stranger' 'future-default' 'default' 'never'
  foreach ($k in 'harness', 'stranger') { Invoke-TestGpg '--passphrase' 'correct horse' '--output' (Get-TestPath "$KeyRoot\$k.asc") '--export-secret-keys' "AFLDB $k" }
  Invoke-TestGpg '--output' (Get-TestPath "$KeyRoot\public.asc") '--export' 'AFLDB harness'
  $ErrorActionPreference = 'Continue'
  $rows = & $Gpg --quiet --trust-model always --homedir (Get-TestPath "$KeyRoot\home") --batch --with-colons --list-keys 'AFLDB harness' 2>$null
  $script:TestKeyId = (@($rows | Where-Object { $_ -like 'sub:*' })[0] -split ':')[4]
}
function Get-TestPath([string] $Path) { Get-GpgPath @{ gpg_path = $Gpg } $Path }
function Invoke-TestGpg {
  $ErrorActionPreference = 'Continue'
  $said = & $Gpg --homedir (Get-TestPath "$KeyRoot\home") --batch --yes --quiet --trust-model always --pinentry-mode loopback @args 2>&1
  if ($LASTEXITCODE -ne 0) { throw "gpg $($args -join ' '): $said" }
}
# A dump on the server, encrypted for the owner; returns the line that production has for it.
function Add-Real([string] $Name, [string] $Content = '', [string] $To = 'AFLDB harness') {
  $noise = New-Object byte[] 3000; $T.Random.NextBytes($noise)
  if (-not $Content) { $Content = "PGDMP $([Convert]::ToBase64String($noise))" }
  $plain = "$($T.Base)\plain"; [IO.File]::WriteAllText($plain, $Content)
  Invoke-TestGpg '--recipient' $To '--output' (Get-TestPath "$($T.Server)\$Name") '--encrypt' (Get-TestPath $plain)
  Write-Manifest
  "$(Get-Sha $plain)  /var/backups/$($Name.Substring(0, $Name.Length - 4))"
}
function Use-TestKey { Initialize-TestKey; Set-Setting encryption_key_id $TestKeyId; $T.Passphrase = 'correct horse'; $T.KeyId = [byte[]]@(0..7 | ForEach-Object { [Convert]::ToByte($TestKeyId.Substring($_ * 2, 2), 16) }) }
function Assert-Check([int] $Code, [string] $Message, [string[]] $Sums = @(), [string] $Copy = 'daily', [string] $Key = "$KeyRoot\harness.asc") {
  $T.Clock = $T.Clock.AddMinutes(1)  # the names of the records hold the time
  $T.Answers = @($Copy, $Key) + $Sums; $before = Get-Left 'tests'
  Assert-Run $Code $Message 0 'Check'
  Assert-Equal $T.Alarms.Count 0 'alarms of an attended check'
  Assert-Equal @(Get-ChildItem ([IO.Path]::GetTempPath()) -Directory -Filter "afldb-check-*-$PID").Count 0 'keyrings left behind'
  if ($Code -eq 2) { Assert-Equal (Get-Left 'tests') $before 'records' }
}
function Get-Log { [IO.File]::ReadAllText("$($T.Root)\state\fetch.log") }
function Step-Days([int] $Days) { $T.Clock = $T.Clock.AddDays($Days); $T.Today = $T.Today.AddDays($Days); Get-DumpName $T.Today }

Add-Case 'check-proves' 'one check opens and proves every file since the last one; the key, its path and the passphrase leave no trace [real gpg]' {
  Use-TestKey; $a = Add-Real $D1; $b = Add-Real $D2; Assert-Run 0 'fetch'
  Assert-Check 0 'check' @($a, $b); $c = Read-Config $T.ConfigPath
  Assert-Equal "$((Get-Tests $c).Proved.Count) $((Get-Tests $c).Name)" "2 $D2" 'proved'; Assert-Equal (Get-Left 'tests') 3 'two records and the check'
  Assert-Equal @($T.Secret | Where-Object { $_ }).Count 0 'bytes of the passphrase left in memory'
  $all = (Get-Log) + (-join (Get-ChildItem "$($T.Root)\tests" | ForEach-Object { [IO.File]::ReadAllText($_.FullName) }))
  Assert-That ($all -notmatch 'harness|horse|\\') 'no key file, passphrase or path in the log or a record'
  Assert-Check 0 'again the same day'; Assert-Equal (Get-Left 'tests') 4 'only one more check'
  $T.Fault = ''; $n = Step-Days 1; $l = Add-Real $n; Assert-Run 0 'next day'; Assert-Check 0 'next check' @($l)
  Assert-That ((Get-Log) -match "to open: 1 files, $n") 'only what is new is opened'
}
Add-Case 'check-useless' 'files that nobody can open are found by the next check, alarm every day, delete nothing, and a good later check ends it [real gpg]' {
  Use-TestKey; Set-Setting keep_daily 1; Set-Setting keep_weekly 0; Set-Setting keep_monthly 0
  $a = Add-Real $D2; Assert-Run 0 'fetch'; Assert-Check 0 'good' @($a)
  $n = Step-Days 1; Add-Dump $n; Assert-Run 0 'the fetch cannot tell'
  Assert-Check 50 'found' @("$('a' * 64)  $($n -replace '\.gpg$')"); Assert-That ((Get-Log) -match "UNUSABLE ${n}: your key does not open it") 'why'
  Assert-Equal (Invoke-Run 0 'Watch') 50 'watch'; Assert-That (($T.Alarms -join ' ') -match 'toast UNUSABLE: the last decryption check found 1 unusable') 'the notification'
  Assert-Run 50 'fetch'; Assert-Equal ((Get-Kept) -join ' ') "$D2 $n" 'nothing deleted'
  $g = Step-Days 1; $l = Add-Real $g; Assert-Run 50 'a good file alone does not end it'; Assert-Check 50 'the bad one is still among the new' @($l)
  Assert-Check 0 'the next' @($l); Assert-Equal (Invoke-Run 0 'Watch') 0 'watch'
}
Add-Case 'check-altered' 'another dump than production has, an old dump under a new name and something that is no dump are unusable, although the key opens them [real gpg]' {
  Use-TestKey; $a = Add-Real $D1 'PGDMP the first'; Assert-Run 0 'fetch'; Assert-Check 0 'good' @($a)
  $null = Add-Real $D2 'PGDMP altered'; Assert-Run 0 'fetch'
  Assert-Check 50 'altered' @("$('b' * 64) *$($D2 -replace '\.gpg$')"); Assert-That ((Get-Log) -match 'NOT the dump that production has') 'altered: why'
  Remove-Item "$($T.Root)\files\$D2", "$($T.Root)\receipts\$D2.json"; $T.Clock = $T.Clock.AddMinutes(1); $null = Add-Real $D2 'PGDMP the first'; Assert-Run 50 'fetch'
  Assert-Check 50 'replayed'; Assert-That ((Get-Log) -match "the same dump as $D1") 'replayed: why'
  $n = Step-Days 1; $null = Add-Real $n 'hello'; Assert-Run 50 'fetch'; Assert-Check 50 'no dump'; Assert-That ((Get-Log) -match "UNUSABLE ${n}: it opens, but holds no database dump") 'no dump: why'
}
Add-Case 'check-without-production' 'opened but not compared: recorded, not proved, still due [real gpg]' {
  Use-TestKey; $a = Add-Real $D2; Assert-Run 0 'fetch'; Assert-Check 66 'opened'; $c = Read-Config $T.ConfigPath
  Assert-Equal "$((Get-Tests $c).Name) $((Get-Tests $c).Plain.Count)" ' 1' 'proved, opened'
  Assert-Check 0 'compared later' @($a); Assert-Equal (Get-Tests $c).Name $D2 'proved'
}
Add-Case 'check-newest' 'a check that leaves the newest file, or one of the days production answered for, unproved is no success [real gpg]' {
  Use-TestKey; $a = Add-Real $D1; $b = Add-Real $D2; Assert-Run 0 'fetch'
  Assert-Check 66 'the line of the newest is missing' @($a); Assert-That ((Get-Log) -match "NOT_PROVED the key opens $D2, but") 'names it'
  Assert-Check 0 'all lines' @($a, $b)
  $n = Step-Days 1; $l = Add-Real $n; $m = Step-Days 1; $k = Add-Real $m; Assert-Run 0 'two more'
  Assert-Check 66 'one between has another name on production' @($b, $k, ($l -replace '-041000', '-041001')); Assert-That ((Get-Log) -match "NOT_PROVED the key opens $n, but") 'names it'
}
Add-Case 'check-left-over' 'files older than the lines of production are named and counted, because no later check opens them [real gpg]' {
  Use-TestKey; $o = 'afldb_prod-20261225-041000.dump.gpg'; $x = Add-Real $o; $y = Add-Real $D1; $z = Add-Real $D2; Assert-Run 0 'fetch'
  Assert-Check 0 'only the newest line' @($z)
  Assert-That ((Get-Log) -match 'check ended: 3 of 3 opened, 0 unusable; 2 opened but not proved, and no later') 'the number'
  foreach ($n in $o, $D1) { Assert-That ((Get-Log) -match "NOT PROVED, and no later check opens it: $n, encrypted [0-9a-f]{64}, dump [0-9a-f]{64}\.") "names $n" }
  $n = Step-Days 1; $l = Add-Real $n; Assert-Run 0 'next day'; Assert-Check 0 'the next' @($x, $y, $z, $l)
  Assert-That ((Get-Log) -match '1 of 1 opened, 0 unusable; 0 opened but not proved') 'they are not opened again'
}
Add-Case 'utf8-console' 'a console set to UTF-8 puts no byte order mark before the first command or the passphrase [real console, processes and gpg]' {
  $before = [Console]::InputEncoding; $marked = New-Object Text.UTF8Encoding $true
  try {
    $script:Incoming = "$($T.Root)\incoming"; $script:Tag = '20261227T000000Z-1'
    [IO.File]::WriteAllText("$($T.Base)\fake.cmd", "@echo off`r`nfindstr /n `"^`"`r`n"); $own = $T.Config.sftp_path; Set-Setting sftp_path "$($T.Base)\fake.cmd"
    [Console]::InputEncoding = $marked; Assert-Equal ([Console]::InputEncoding.GetPreamble().Length) 3 'the console has the mark'
    $r = & $original['Invoke-Sftp'] (Read-Config $T.ConfigPath) @('ls') '' 0 60; Assert-Equal $r.Out.Trim() '1:ls' 'what sftp reads'
    Set-Setting sftp_path $own; Use-TestKey; $a = Add-Real $D2; Assert-Run 0 'fetch'
    [Console]::InputEncoding = $marked; Assert-Check 0 'the right passphrase' @($a)
  } finally { [Console]::InputEncoding = $before }
}
Add-Case 'check-rereads' 'a file that decayed on this disk is quarantined before the check, not blamed on the server; one that opens to another dump than before is [real gpg]' {
  Use-TestKey; $a = Add-Real $D1; $b = Add-Real $D2; Assert-Run 0 'fetch'
  $f = "$($T.Root)\files\$D1"; $x = [IO.File]::ReadAllBytes($f); $x[$x.Length - 9] = $x[$x.Length - 9] -bxor 1; [IO.File]::WriteAllBytes($f, $x)
  Assert-Check 30 'decayed' @($a, $b); Assert-That ((Get-Log) -cnotmatch 'UNUSABLE') 'the server is not blamed'
  foreach ($q in Get-ChildItem "$($T.Root)\quarantine" -Exclude '*.json') { Remove-Item $q.FullName }
  $n = Step-Days 1; $l = Add-Real $n; Assert-Run 0 'next day'; Add-Test $n ''
  Assert-Check 50 'another dump than in the earlier test' @($l); Assert-That ((Get-Log) -match "UNUSABLE ${n}: it opens, but gives another dump than in an earlier test") 'why'
}
Add-Case 'check-key-first' 'a wrong passphrase, a public key, another key, a missing file or a bad line stop the check before any file is judged [real gpg]' {
  Use-TestKey; $a = Add-Real $D2; Assert-Run 0 'fetch'
  Assert-Check 2 'another key' @($a) 'daily' "$KeyRoot\stranger.asc"; Assert-Check 2 'a public key' @($a) 'daily' "$KeyRoot\public.asc"
  Assert-Check 2 'no file' @($a) 'daily' "$KeyRoot\absent.asc"; Assert-Check 2 'no such copy' @($a) 'third'; Assert-Check 2 'a bad line' @('hello')
  Assert-Check 2 'two sums' @($a, ('c' * 64 + $a.Substring(64)))
  $T.Passphrase = 'wrong'; Assert-Check 2 'passphrase' @($a); Assert-That ((Get-Log) -notmatch 'UNUSABLE') 'no file is blamed'
  $T.Passphrase = 'correct horse'; $T.Elevated = $false; Assert-Check 2 'not an administrator' @($a)
  $T.Elevated = $true; Assert-Check 0 'nothing else was wrong' @($a)
}
Add-Case 'check-limits' 'a small file that becomes a very large one is stopped [real gpg]' {
  Use-TestKey; $null = Add-Real $D2 ('PGDMP' + ('0' * 60MB)); Assert-Run 0 'fetch'
  Assert-That ((Get-Item "$($T.Root)\files\$D2").Length -lt 1MB) 'it is small'
  Assert-Check 50 'stopped'; Assert-That ((Get-Log) -match 'stopped: more data than a dump can have') "why ($(Get-Log))"
}
Add-Case 'check-keyring' 'the temporary keyring is closed to every account but SYSTEM and Administrators [real rights; this account is added here]' {
  Use-TestKey; $script:Tag = "20261227T000000Z-$PID"; $c = Read-Config $T.ConfigPath
  $usual = $env:TMP; $open = Join-Path ([IO.Path]::GetTempPath()) "aw$PID"  # a temporary folder that everybody may read
  [void][IO.Directory]::CreateDirectory($open); & icacls.exe $open /grant '*S-1-5-32-545:(OI)(CI)R' | Out-Null
  try {
    $env:TMP = "$($T.Base)\$('x' * 30)"; $said = ''
    try { New-KeyHome $c "$KeyRoot\harness.asc" @(10) } catch { $said = $_.Exception.Message }
    Assert-That ($said -match 'too long for gpg') "a path that gpg cannot use has its own message ($said)"
    $env:TMP = $open
    New-KeyHome $c "$KeyRoot\harness.asc" ([Text.Encoding]::UTF8.GetBytes("correct horse`n"))
    $have = @((New-Object IO.DirectoryInfo($script:KeyHome)).GetAccessControl().GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier]) | ForEach-Object { "$($_.IdentityReference)" } | Sort-Object -Unique)
    Assert-Equal ($have -join ' ') ((@('S-1-5-18', 'S-1-5-32-544', [Security.Principal.WindowsIdentity]::GetCurrent().User.Value) | Sort-Object) -join ' ') 'accounts'
  } finally { $env:TMP = $usual; $at = $script:KeyHome; Remove-KeyHome $c; [IO.Directory]::Delete($open) }
  Assert-That (-not [IO.Directory]::Exists($at)) 'removed'
  Assert-Equal ((& $original['Get-KeyHomeAccounts']) -join ' ') 'S-1-5-18 S-1-5-32-544' 'accounts of the real program'
}
Add-Case 'check-reminder' 'a request on the third day, an alarm after the seventh, also when checks are skipped [simulated clock]' {
  Set-Setting max_test_age_days 7; Add-Dump $D2; Assert-Run 0 'first'; Add-Test
  Assert-Equal (Invoke-Run 0 'Watch') 0 'same day'; Assert-Equal $T.Alarms.Count 0 'nothing shown'
  Add-Dump (Step-Days 3); Assert-Run 0 'day 3'; Assert-Equal $T.Alarms.Count 0 'the fetch asks nothing'; Assert-Equal (Invoke-Run 0 'Watch') 0 'watch'
  Assert-That ("$($T.Alarms)" -match '^toast The decryption check is due: the last one was 3 days ago.*\[AFLDB backup copy: check due\]$') "the request ($($T.Alarms))"
  Add-Dump (Step-Days 3); Assert-Run 0 'day 6'; Add-Dump (Step-Days 2); Assert-Run 64 'day 8'; Assert-Equal (Invoke-Run 0 'Watch') 64 'watch'
  $T.Clock = $T.Clock.AddHours(13); Add-Test; $T.Clock = $T.Clock.AddHours(41); $T.Today = $T.Today.AddDays(2); Add-Dump (Get-DumpName $T.Today); Assert-Run 0 'fetch'; Assert-Equal (Invoke-Run 0 'Watch') 0 'day 2 after a check at eight in the evening'
  Assert-Equal $T.Alarms.Count 0 'no request yet'; $T.Clock = $T.Clock.AddDays(1); $null = Invoke-Run 0 'Watch'; Assert-That ("$($T.Alarms)" -match 'check is due: the last one was 3 days ago') 'at midday of day 3'
}
Add-Case 'future-dates' 'a clock that was ahead: a test or a file dated in the future is an alarm and hides nothing [simulated clock]' {
  Add-Dump $D2; Assert-Run 0 'first'; $T.Clock = $T.Clock.AddDays(3); Add-Test; $T.Clock = $T.Clock.AddDays(-3); Assert-Run 64 'a test from the future'
  Get-ChildItem "$($T.Root)\tests" | Remove-Item; Add-Test; Assert-Run 0 'a test of today'
  $T.Clock = $T.Clock.AddYears(2); $T.Today = $T.Today.AddYears(2); Add-Dump (Get-DumpName $T.Today); Assert-Run 64 'taken while the clock was two years ahead'
  Remove-Item "$($T.Server)\$(Get-DumpName $T.Today)"; Write-Manifest; $T.Clock = $T.Clock.AddYears(-2); Assert-Run 61 'the clock is right again'; Assert-That ("$($T.Alarms)" -match 'a date in the future') 'why'
}
Add-Case 'watch-proof' 'the proof of the runbook: a foreign file makes Watch warn and name it, and its removal ends that [real file]' {
  Add-Dump $D2; Assert-Run 0 'first'; [IO.File]::WriteAllText("$($T.Root)\files\alarm-test.txt", '')
  Assert-Equal (Invoke-Run 0 'Watch') 31 'watch'; Assert-That ("$($T.Alarms)" -match 'toast UNEXPECTED: .*alarm-test\.txt') 'the notification'
  Remove-Item "$($T.Root)\files\alarm-test.txt"; Assert-Equal (Invoke-Run 0 'Watch') 0 'afterwards'
}
Add-Case 'key-copies' 'a stored copy of the recovery key that no check used for 100 days alarms, and only a check with that copy ends it [real gpg, simulated clock]' {
  Use-TestKey; Set-Setting max_key_copy_age_days 100; Set-Setting max_test_age_days 365; $a = Add-Real $D2; Assert-Run 0 'first'
  $l = Add-Real (Step-Days 101); Assert-Run 65 'both'; Assert-Equal @($script:Problems | Where-Object { $_[0] -eq 'KEY_DUE' }).Count 2 'two copies'
  Assert-Check 65 'with the daily one' @($l); Assert-Check 65 'with the first' @() 'first'; Assert-Check 0 'with the second' @() 'second'; Assert-Run 0 'afterwards'
}
Add-Case 'wrong-recipient' 'a file that names another key is refused at once, without any private key; the others are taken [simulated server, real packets]' {
  $good = $T.KeyId; $T.KeyId = [byte[]](9..16); Add-Dump $D1; $T.KeyId = $good; Add-Dump $D2
  Assert-Run 40 'another key'; Assert-Equal ((Get-Kept) -join ' ') $D2 'files'; Assert-That ("$($T.Alarms)" -match 'WRONG_KEY') 'alarm'
  Initialize-TestKey; [IO.File]::WriteAllText("$($T.Base)\p", 'x')
  Invoke-TestGpg '--recipient' 'AFLDB stranger' '--recipient' 'AFLDB harness' '--output' (Get-TestPath "$($T.Base)\two.gpg") '--encrypt' (Get-TestPath "$($T.Base)\p")
  $ids = Get-Recipients "$($T.Base)\two.gpg"; Assert-That ($ids.Count -eq 2 -and $ids -ccontains $TestKeyId) "both recipients of a real file ($ids)"
}
Add-Case 'slept' 'a computer that sleeps during a transfer: the hours do not count as time of the transfer [real process, simulated clock]' {
  $script:Incoming = "$($T.Root)\incoming"; $script:Tag = '20261227T000000Z-1'
  [IO.File]::WriteAllText("$($T.Base)\fake.cmd", "@echo off`r`nping -n 3 127.0.0.1 >nul`r`n"); Set-Setting sftp_path "$($T.Base)\fake.cmd"
  $script:Asked = 0; $real = (Get-Item function:Get-Seconds).ScriptBlock
  function script:Get-Seconds($Clock) { $script:Asked++; $Clock.Elapsed.TotalSeconds + $(if ($script:Asked -gt 3) { 30000 } else { 0 }) }
  try { $r = & $original['Invoke-Sftp'] (Read-Config $T.ConfigPath) @('ls') '' 0 60 } finally { Set-Item function:script:Get-Seconds $real }
  Assert-That ($script:Asked -gt 4) 'the clock jumped during the transfer'; Assert-Equal "$($r.Stopped) $($r.ExitCode)" ' 0' 'not stopped'
}
Add-Case 'wakes-together' 'after a long time off, Watch waits for the fetch and does not complain about a copy that is being made; without a fetch it does [simulated clock]' {
  Add-Dump $D1; Assert-Run 0 'before'; Add-Dump (Step-Days 5)
  $T.OnPause = { if ($T.Pauses -eq 3) { $keep = $T.Alarms, $script:Problems, $script:Tag, $script:LogFile; $T.Alarms = New-Object Collections.ArrayList; $null = Invoke-Main 'Fetch' $T.ConfigPath 0 6>$null; $T.Alarms, $script:Problems, $script:Tag, $script:LogFile = $keep } }
  Assert-Equal (Invoke-Run 0 'Watch') 0 'watch'; Assert-Equal "$($T.Pauses) $(@($T.Alarms | Where-Object { $_ -notmatch 'check due' }).Count)" '3 0' 'waits, alarms'
  $T.OnPause = $null; $T.Pauses = 0; $null = Step-Days 5; Assert-Equal (Invoke-Run 0 'Watch') 61 'no fetch at all'; Assert-Equal $T.Pauses 60 'waits'
}

# ---- run
if ($List) { ConvertTo-Json -Compress @($cases.Keys | ForEach-Object { @{ name = $_; title = $cases[$_].Title } }); exit 0 }
$outcomes = [ordered]@{}
$Only = @($Only | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
foreach ($name in @($cases.Keys)) {
  if ($Only.Count -and $Only -notcontains $name) { continue }
  New-Test
  try {
    $code = Invoke-Main 'Initialize' $T.ConfigPath 0 6>$null
    if ($code -ne 0) { throw "Initialize returned $code" }
    $null = & $cases[$name].Body
    $outcomes[$name] = @('passed', '')
  } catch { $outcomes[$name] = @('failed', "$($_.Exception.Message) ($($_.InvocationInfo.ScriptLineNumber))") }
  finally {
    # The case key-rights leaves this account with Read only; without more it could not remove the file.
    if ([IO.File]::Exists("$($T.Base)\fetch-key")) { & icacls.exe "$($T.Base)\fetch-key" /grant "*$([Security.Principal.WindowsIdentity]::GetCurrent().User.Value):F" | Out-Null }
    # Links first, as links: a recursive removal must not go through them.
    Get-ChildItem -LiteralPath $T.Base -Recurse -Directory -Attributes ReparsePoint -ErrorAction SilentlyContinue | ForEach-Object { [IO.Directory]::Delete($_.FullName) }
    Remove-Item -LiteralPath $T.Base -Recurse -Force -ErrorAction SilentlyContinue
  }
  if (-not $Json) { Write-Host ("{0,-7} {1}: {2}{3}" -f $outcomes[$name][0], $name, $cases[$name].Title, $(if ($outcomes[$name][1]) { "`n        $($outcomes[$name][1])" })) }
}
if ($KeyRoot) {
  Start-Process (Join-Path (Split-Path -Parent $Gpg) 'gpgconf.exe') -ArgumentList '--homedir', (Get-TestPath "$KeyRoot\home"), '--kill', 'all' -Wait -WindowStyle Hidden
  foreach ($try in 1..10) { if (Test-Path -LiteralPath $KeyRoot) { Remove-Item -LiteralPath $KeyRoot -Recurse -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 200 } }
}
$failed = @($outcomes.Values | Where-Object { $_[0] -eq 'failed' }).Count
if ($Json) { ConvertTo-Json -Compress $outcomes } else { Write-Host "$($outcomes.Count - $failed) passed, $failed failed" }
exit [int]($failed -gt 0)
