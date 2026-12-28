<#
AFLDB-ISSUE-352: client half of the real sftp test (loopback-server.sh is the server half). Windows PowerShell 5.1, the built-in OpenSSH.
The program runs in a process of its own. For Fetch and Verify it is dot-sourced there and the alarm is replaced: a test must not send
one to the person at this computer. Initialize and Status run exactly as by hand; they send none. Needs: the server started, its port reachable here (ssh -L), its two host public keys and the client key.
  loopback.ps1 -Work DIR -Port N -Key FILE -HostKey 'ssh-ed25519 ...' -OtherHostKey 'ssh-ed25519 ...' -User NAME -RemoteDir DIR -KeyId ID -Phase first|added|check|nomanifest|stopped ; check also needs -OwnerKey FILE -Sums FILE (server: loopback-server.sh key)   (nomanifest: MANIFEST.sha256 was moved away on the server)
#>
param([string] $Work, [int] $Port, [string] $Key, [string] $HostKey, [string] $OtherHostKey, [string] $User, [string] $RemoteDir, [string] $KeyId, [string] $OwnerKey, [string] $Sums,
  [ValidateSet('first', 'added', 'check', 'nomanifest', 'stopped')][string] $Phase)
$ErrorActionPreference = 'Stop'
$env:AFLDB_TEST_RUN = "loopback-$PID"  # tests/test-run.ts
$program = (Resolve-Path (Join-Path $PSScriptRoot '..\..\tools\maintenance\archive-workstation\afldb-archive-fetch.ps1')).Path
$ssh = "$env:SystemRoot\System32\OpenSSH"
$failed = 0
function Show([bool] $Good, [string] $Text) { Write-Host "$(if ($Good) { 'passed' } else { $script:failed++; 'failed' })  $Text" }
function Save-Config([string] $Name, [string] $KnownHosts, [string] $Identity) {
  $c = [ordered]@{ destination = "$Work\archive"; database = 'afldb_prod'; host = '127.0.0.1'; port = $Port; user = $User; remote_dir = $RemoteDir
    identity_file = $Identity; known_hosts_file = $KnownHosts; sftp_path = "$ssh\sftp.exe"; ssh_path = "$ssh\ssh.exe"; reserve_gib = 1
    max_total_gib = 1; max_unproven_gib = 1; max_dump_mib = 10; keep_daily = 90; keep_weekly = 52; keep_monthly = 60; gpg_path = 'C:\Program Files\Git\usr\bin\gpg.exe'; encryption_key_id = $KeyId
    max_age_days = 3; check_every_days = 3; max_test_age_days = 7; max_key_copy_age_days = 100; max_new_per_day = 3
    max_absence_days = 10; verify_every_days = 1 }
  [IO.File]::WriteAllText("$Work\$Name.json", ($c | ConvertTo-Json)); "$Work\$Name.json"
}
function Invoke-Program([string] $Mode, [string] $Config) {
  $shell = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
  if (@('Initialize', 'Status') -contains $Mode) { & $shell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $program -Mode $Mode -ConfigPath $Config | Out-Host }
  else {
    $code = ". '$program'; function Send-Alarm([string] `$Text, `$Toast) { Write-Host `"ALARM `$Text`"; `$true }; exit (Invoke-Main '$Mode' '$Config' 0)"
    & $shell -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command $code | Out-Host
  }
  $LASTEXITCODE
}
[void][IO.Directory]::CreateDirectory($Work)
[IO.File]::WriteAllText("$Work\known_hosts", "[127.0.0.1]:$Port $HostKey`n")
$good = Save-Config 'good' "$Work\known_hosts" $Key

if ($Phase -eq 'first') {
  if ((Invoke-Program 'Initialize' $good) -ne 0) { throw 'Initialize failed' }
  Show ((Invoke-Program 'Fetch' $good) -eq 0) 'first fetch, exit 0'
  Show (@(Get-ChildItem "$Work\archive\receipts").Count -eq 2) 'two receipts'
  Show ((Invoke-Program 'Status' $good) -eq 0) 'status, exit 0'

  . $program
  function Send-Alarm([string] $Text, $Toast) { $script:alarm = $Text; $true }
  $try = { param($config) $script:alarm = ''; Invoke-Main 'Fetch' $config 0 }
  [IO.File]::WriteAllText("$Work\known_other", "[127.0.0.1]:$Port $OtherHostKey`n"); [IO.File]::WriteAllText("$Work\known_none", "# empty`n")
  Show ((& $try (Save-Config 'other' "$Work\known_other" $Key)) -eq 26 -and $alarm -match 'HOST_KEY') 'another host key is pinned: exit 26 and an alarm'
  Show ((& $try (Save-Config 'none' "$Work\known_none" $Key)) -eq 26) 'no host key is pinned: exit 26, no trust on first use'
  Show ([IO.File]::ReadAllText("$Work\known_none") -ceq "# empty`n") 'and the server was not added to the file'
  & "$ssh\ssh-keygen.exe" -q -t ed25519 -N '""' -f "$Work\stranger"
  & icacls.exe "$Work\stranger" /inheritance:r /grant:r "${env:USERNAME}:F" | Out-Null  # Windows OpenSSH refuses a key others can read
  Show ((& $try (Save-Config 'stranger' "$Work\known_hosts" "$Work\stranger")) -eq 27) 'a key the server does not know: exit 27'
  Show (@(Get-ChildItem "$Work\archive\incoming" -Force).Count -eq 0) 'nothing left in incoming'
  # The real words of sftp for a file that has gone, and the program's reading of them.
  $script:Incoming = "$Work\archive\incoming"; $script:Tag = '20261227T000000Z-1'
  $code = ''
  try { $null = Receive-File (Read-Config $good) 'afldb_prod-20261201-041000.dump.gpg' 1000 ('0' * 64) } catch { $code = Get-FailureCode $_ }
  Show ($code -eq 'GONE') "a file that has gone is recognised ($code)"

  # What the restricted key can do when someone else uses it.
  [IO.File]::WriteAllText("$Work\x.txt", 'x')
  $o = @('-F', 'none', '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', "UserKnownHostsFile=$($Work -replace '\\', '/')/known_hosts", '-i', $Key)
  $ErrorActionPreference = 'Continue'
  Push-Location $Work
  foreach ($c in 'put x.txt', 'rm MANIFEST.sha256', 'rename MANIFEST.sha256 y', 'mkdir z', 'chmod 777 MANIFEST.sha256') {
    $said = "$c`n" | & "$ssh\sftp.exe" @o -P $Port -b - "$User@127.0.0.1" 2>&1
    Show ($LASTEXITCODE -ne 0 -and "$said" -match 'Permission denied') "the key cannot: $c"
  }
  $said = & "$ssh\ssh.exe" @o -p $Port "$User@127.0.0.1" 'id' 2>&1
  Show ("$said" -match 'only' -and "$said" -notmatch 'uid=') 'the key cannot run a command'
  $said = 'ls -n /etc/passwd' | & "$ssh\sftp.exe" @o -P $Port -b - "$User@127.0.0.1" 2>&1
  Write-Host "note    without ChrootDirectory (needs root) the key can read outside the export: $($LASTEXITCODE -eq 0)"
  Pop-Location
} elseif ($Phase -eq 'added') {
  Show ((Invoke-Program 'Fetch' $good) -eq 0) 'next fetch, exit 0'
  Show (@(Get-ChildItem "$Work\archive\receipts").Count -eq 3) 'three receipts'
  Show ((Invoke-Program 'Verify' $good) -eq 0) 'verify, exit 0'
} elseif ($Phase -eq 'check') {
  # The answers of the person are replaced, and the test for an administrator console; the key, gpg and the files are real.
  . $program
  $accounts = (Get-Item function:Get-KeyHomeAccounts).ScriptBlock
  function Get-KeyHomeAccounts { & $accounts; [Security.Principal.WindowsIdentity]::GetCurrent().User.Value }
  function Test-Elevated { $true }
  function Read-Passphrase { , [byte[]](, 10) }
  $lines = [IO.File]::ReadAllLines($Sums)
  $answers = New-Object Collections.Queue; foreach ($a in @('daily', $OwnerKey) + $lines + '') { $answers.Enqueue($a) }
  function Read-Answer([string] $Question) { $answers.Dequeue() }
  $watch = [Diagnostics.Stopwatch]::StartNew()
  Show ((Invoke-Main 'Check' $good 0) -eq 0) "decryption check of every file, exit 0, $([Math]::Round($watch.Elapsed.TotalSeconds, 1)) s"
  Show (@(Get-ChildItem "$Work\archive\tests\*.dump.gpg.*.json" | Where-Object { [IO.File]::ReadAllText($_.FullName) -match '"compared_with":"production"' }).Count -eq $lines.Count) "$($lines.Count) files proved"
} elseif ($Phase -eq 'nomanifest') {
  Show ((Invoke-Program 'Fetch' $good) -eq 22) 'no manifest on the server: exit 22 (the alarm is printed above)'
} else {
  Show ((Invoke-Program 'Fetch' $good) -eq 20) 'server gone, newest copy fresh: exit 20'
}
Write-Host "$failed failed"
exit [int]($failed -gt 0)
