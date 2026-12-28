<#
.SYNOPSIS
AFLDB-ISSUE-352: the owner's workstation takes its own copy of the encrypted backup archive. Windows PowerShell 5.1, no modules.

.DESCRIPTION
  -Mode Initialize   create the empty destination and its marker (attended, once)
  -Mode Fetch        take new files, check the kept ones, apply retention, raise an alarm on any problem (the scheduled task)
  -Mode Verify       hash every kept file again
  -Mode Status       read only: say what is kept, whether it is good and whether the last run worked
  -Mode Watch        the same, and show a notification when something is wrong (the second scheduled task, in the owner's session)
  -Mode Check        the owner's decryption check (attended, administrator console): opens every file that is newer than the last proved one
                     with a copy of the recovery key and compares it with production's checksums; the dump itself is never written to a disk
  -Mode RecordTest   the same for one file that was decrypted elsewhere: after the owner decrypted and restored a kept file elsewhere: record that. -TestedFile NAME, -TestedSha256 of the
                     encrypted file, -DecryptedSha256 of the dump, -ProductionSha256 as production gives it (without it: not proof)
  -Mode TestAlarm    send a test alarm by both routes, and check that every AFLDB archive task passes -Operational and, after the first check, that both exist
  -Operational       a real alarm may leave; the installed tasks and the Archive command pass it. Without it an alarm is refused, and Fetch and
                     Watch do not start: exit code 4 every time
  -HashForGate PATH  read only: "<sha256>  <name>" of one local file, for a comparison by the release tooling

The server holds nothing that reaches this computer. It is not trusted: a new name is taken only when complete and encrypted, one per
calendar date, not dated back or ahead; a known name is never replaced; nothing here is deleted because the server deleted it.
Retention deletes nothing newer than the last file proved good by a decryption test, and only a proved file can take the place of a proved one.

A file counts only when its receipt exists, and the receipt is written last. Dot-source this file to use its functions; nothing runs.
Setup, rollback, restore: docs/runbooks/backup-archive-workstation.md.
#>
[CmdletBinding(DefaultParameterSetName = 'Mode')]
param(
  [Parameter(ParameterSetName = 'Mode')][ValidateSet('Initialize', 'Fetch', 'Verify', 'Status', 'Watch', 'Check', 'RecordTest', 'TestAlarm')][string] $Mode = 'Status',
  [Parameter(ParameterSetName = 'Mode')][string] $ConfigPath = '',
  # Attended only: accept up to this many new files in this run, for the first fetch or after a long absence. Back-dated ones too,
  # when they fill a gap and push nothing out.
  [Parameter(ParameterSetName = 'Mode')][ValidateRange(0, 1000)][int] $AcceptNew = 0,
  # Attended only: let retention delete up to this many files in this run, when it was stopped because there are more than 45.
  [Parameter(ParameterSetName = 'Mode')][ValidateRange(0, 1000)][int] $AllowDelete = 0,
  [Parameter(ParameterSetName = 'Mode')][string] $TestedFile = '',
  [Parameter(ParameterSetName = 'Mode')][string] $TestedSha256 = '',
  [Parameter(ParameterSetName = 'Mode')][string] $DecryptedSha256 = '',
  [Parameter(ParameterSetName = 'Mode')][string] $ProductionSha256 = '',
  [Parameter(ParameterSetName = 'Mode')][switch] $Operational,
  [Parameter(ParameterSetName = 'Hash', Mandatory = $true)][string] $HashForGate
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

# Exit codes. Where the archive tool on the server has the same condition, the number is the same.
$script:Exit = @{
  OK = 0; INTERNAL = 1; CONFIG = 2; ALARM_FAILED = 4
  WRONG_DESTINATION = 12; NO_SPACE = 14; DISK_IO = 15; OVER_LIMIT = 16
  NO_CONNECTION = 20; SOURCE_INVALID = 22; CHANGED = 23; BURST = 24; UNENCRYPTED = 25; HOST_KEY = 26; REFUSED_LOGIN = 27; REFUSED_NAME = 28
  DAMAGED = 30; UNEXPECTED = 31; HOLD = 32; WRONG_KEY = 40; UNUSABLE = 50; RUN_FAILED = 60; STALE = 61; TEST_DUE = 64; KEY_DUE = 65; NOT_PROVED = 66; LOCKED = 75
}
# With several problems the first of these is the exit code. All of them are logged and in the alarm.
$script:Priority = @('INTERNAL', 'CHANGED', 'UNUSABLE', 'REFUSED_NAME', 'BURST', 'UNENCRYPTED', 'WRONG_KEY', 'HOST_KEY', 'DAMAGED', 'WRONG_DESTINATION', 'SOURCE_INVALID',
  'UNEXPECTED', 'HOLD', 'DISK_IO', 'NO_SPACE', 'OVER_LIMIT', 'STALE', 'NOT_PROVED', 'RUN_FAILED', 'TEST_DUE', 'KEY_DUE', 'REFUSED_LOGIN', 'NO_CONNECTION', 'CONFIG', 'LOCKED')
# Not alarmed on their own: the computer may be away from home. STALE follows when it lasts.
$script:Quiet = @('NO_CONNECTION', 'LOCKED')

$script:Marker = 'afldb-archive-workstation.json'
$script:Folders = @('files', 'receipts', 'deleted', 'tests', 'incoming', 'quarantine', 'state')
$script:TempPattern = '^tmp-\d{8}T\d{6}Z-\d+-[A-Za-z0-9_.-]+$'
$script:Utf8 = New-Object Text.UTF8Encoding($false)
$script:LogFile = $null
$script:Tag = ''
$script:Reminder = ''

# --------------------------------------------------------------------------------------------- small helpers
function Get-UtcNow { [DateTime]::UtcNow }

function Stop-Archive([string] $Code, [string] $Message) {
  $e = New-Object InvalidOperationException($Message)
  $e.Data['afldb'] = $Code
  throw $e
}

function Get-FailureCode($ErrorRecord) {
  $e = $ErrorRecord.Exception
  while ($e) {
    if ($e.Data -and $e.Data.Contains('afldb')) { return [string]$e.Data['afldb'] }
    if ($e -is [IO.IOException] -or $e -is [UnauthorizedAccessException]) { return 'DISK_IO' }
    $e = $e.InnerException
  }
  'INTERNAL'
}

# Text from the server or a system message: printable ASCII, one line, short.
function Format-Safe([string] $Text, [int] $Max = 300) {
  $t = ($Text -replace '[^\x20-\x7e]+', ' ').Trim()
  if ($t.Length -gt $Max) { $t.Substring(0, $Max) + '...' } else { $t }
}

function Write-Log([string] $Message) {
  $line = '{0} afldb-archive-fetch: {1}' -f (Get-UtcNow).ToString('yyyy-MM-ddTHH:mm:ssZ'), (Format-Safe $Message 600)
  Write-Host $line
  if ($script:LogFile) { try { [IO.File]::AppendAllText($script:LogFile, "$line`r`n", $script:Utf8) } catch { Write-Host 'log file not writable' } }
}

# A property of parsed JSON as text, or '' when it is not there.
function Get-Field($Object, [string] $Name) {
  if ($Object -and $Object.PSObject.Properties[$Name]) { [string]$Object.PSObject.Properties[$Name].Value } else { '' }
}

# A time as this tool writes it, or $null.
function Read-Time([string] $Text) {
  $t = [DateTime]::MinValue
  if ([DateTime]::TryParseExact($Text, "yyyy-MM-ddTHH:mm:ss'Z'", [Globalization.CultureInfo]::InvariantCulture, 'AssumeUniversal, AdjustToUniversal', [ref]$t)) { $t } else { $null }
}

function New-TempName([string] $Suffix) { 'tmp-{0}-{1}' -f $script:Tag, $Suffix }

function Get-SortedNames($Names) {
  $list = New-Object 'Collections.Generic.List[string]'
  foreach ($n in $Names) { $list.Add([string]$n) }
  $list.Sort([StringComparer]::Ordinal)
  , $list.ToArray()
}

# --------------------------------------------------------------------------------------------- configuration
function Read-Config([string] $Path) {
  if (-not $Path) { Stop-Archive CONFIG 'give -ConfigPath' }
  if (-not [IO.File]::Exists($Path)) { Stop-Archive CONFIG 'the configuration file does not exist' }
  try { $raw = [IO.File]::ReadAllText($Path) | ConvertFrom-Json } catch { Stop-Archive CONFIG 'the configuration is not valid JSON' }
  if ($raw -isnot [Management.Automation.PSCustomObject]) { Stop-Archive CONFIG 'the configuration is not a JSON object' }
  $text = 'destination', 'database', 'host', 'user', 'remote_dir', 'identity_file', 'known_hosts_file', 'sftp_path', 'ssh_path', 'gpg_path', 'encryption_key_id'
  $ints = @{ port = 1; reserve_gib = 1; max_total_gib = 1; max_unproven_gib = 1; max_dump_mib = 1; keep_daily = 1; keep_weekly = 0; keep_monthly = 0
    max_age_days = 1; check_every_days = 1; max_test_age_days = 1; max_key_copy_age_days = 1; max_new_per_day = 1; max_absence_days = 1; verify_every_days = 1 }
  $config = @{}
  foreach ($p in $raw.PSObject.Properties) {
    if ($p.Name -like '_*') { continue }  # a comment
    if ($text -contains $p.Name) {
      if ($p.Value -isnot [string] -or $p.Value -eq '' -or $p.Value -match '["%<>\x00-\x1f]') { Stop-Archive CONFIG "unusable value for $($p.Name)" }
      $config[$p.Name] = $p.Value
    } elseif ($ints.ContainsKey($p.Name)) {
      if (($p.Value -isnot [int] -and $p.Value -isnot [long]) -or $p.Value -lt $ints[$p.Name] -or $p.Value -gt 100000) {
        Stop-Archive CONFIG "unusable value for $($p.Name)"
      }
      $config[$p.Name] = [long]$p.Value
    } else { Stop-Archive CONFIG "unknown setting: $(Format-Safe $p.Name 40)" }
  }
  foreach ($k in @($text) + @($ints.Keys)) { if (-not $config.ContainsKey($k)) { Stop-Archive CONFIG "missing setting: $k" } }
  if ($config.database -cnotmatch '^[a-z][a-z0-9_]*$') { Stop-Archive CONFIG 'unusable value for database' }
  if ($config.host -notmatch '^[A-Za-z0-9][A-Za-z0-9.:-]*$') { Stop-Archive CONFIG 'unusable value for host' }
  if ($config.user -notmatch '^[a-z_][a-z0-9_-]*$') { Stop-Archive CONFIG 'unusable value for user' }
  if ($config.remote_dir -notmatch '^/[A-Za-z0-9._/-]*$') { Stop-Archive CONFIG 'unusable value for remote_dir' }
  if ($config.encryption_key_id -cnotmatch '^[0-9A-F]{16}$') { Stop-Archive CONFIG 'encryption_key_id must be the 16 characters of the encryption subkey' }
  $config
}

# --------------------------------------------------------------------------------------------- the destination
function Get-DriveFacts([string] $Letter) {
  $d = New-Object IO.DriveInfo($Letter)
  # DriveType alone calls an external USB disk "Fixed": the bus decides. A mapped or substituted letter has no partition.
  $bus = ''
  try { $bus = [string](Get-Partition -DriveLetter $Letter -ErrorAction Stop | Get-Disk -ErrorAction Stop).BusType } catch { $bus = '' }
  @{ Type = [string]$d.DriveType; Format = $(if ($d.IsReady) { $d.DriveFormat } else { '' }); Bus = $bus }
}

function Get-FreeBytes([string] $Root) { (New-Object IO.DriveInfo($Root.Substring(0, 1))).AvailableFreeSpace }

function Test-Reparse([string] $Path) {
  # Not Test-Path or Exists: those follow a link and say "absent" for a dangling one.
  try { $a = [IO.File]::GetAttributes($Path) } catch [IO.FileNotFoundException], [IO.DirectoryNotFoundException] { return $false }
  [bool]($a -band [IO.FileAttributes]::ReparsePoint)
}

# Refuses unless every part of the path is an ordinary directory (no junction, no symbolic link, no mount point).
function Assert-PlainPath([string] $Path) {
  $part = $Path
  while ($part) {
    if (Test-Reparse $part) { Stop-Archive WRONG_DESTINATION 'part of the destination path is a junction or a link' }
    $part = [IO.Path]::GetDirectoryName($part)
  }
}

function Assert-LocalDisk([string] $Path) {
  if ($Path -notmatch '^[A-Za-z]:\\[^:*?|]+$') { Stop-Archive WRONG_DESTINATION 'the destination must be a full path on a drive letter; a network path is refused' }
  if ([IO.Path]::GetFullPath($Path) -ne $Path -or $Path.EndsWith('\')) { Stop-Archive WRONG_DESTINATION 'write the destination without "..", "/" or a final "\"' }
  $facts = Get-DriveFacts $Path.Substring(0, 1)
  if ($facts.Type -ne 'Fixed') { Stop-Archive WRONG_DESTINATION "the destination drive is of type $($facts.Type), not a fixed disk" }
  if (@('NVMe', 'SATA', 'SAS', 'ATA', 'RAID') -notcontains $facts.Bus) {
    Stop-Archive WRONG_DESTINATION "the destination must be on an internal disk; its connection is '$($facts.Bus)'"
  }
  if ($facts.Format -ne 'NTFS') { Stop-Archive WRONG_DESTINATION 'the destination must be on NTFS' }
}

function Assert-Destination($Config) {
  $root = $Config.destination
  Assert-PlainPath $root
  $marker = Join-Path $root $script:Marker
  if (-not [IO.File]::Exists($marker) -or (Test-Reparse $marker)) { Stop-Archive WRONG_DESTINATION 'the marker file is missing: not the prepared destination' }
  $m = $null
  try { $m = [IO.File]::ReadAllText($marker) | ConvertFrom-Json } catch { $m = $null }
  if ((Get-Field $m 'format') -cne 'afldb-archive-workstation/1' -or (Get-Field $m 'database') -cne $Config.database) {
    Stop-Archive WRONG_DESTINATION 'the marker file is for something else'
  }
  foreach ($f in $script:Folders) {
    $p = Join-Path $root $f
    if (-not [IO.Directory]::Exists($p) -or (Test-Reparse $p)) { Stop-Archive WRONG_DESTINATION "$f is missing or is a link" }
  }
}

function Initialize-Destination($Config) {
  $root = $Config.destination
  Assert-PlainPath $root
  if ([IO.File]::Exists($root) -or ([IO.Directory]::Exists($root) -and @([IO.Directory]::GetFileSystemEntries($root)).Count)) {
    Stop-Archive WRONG_DESTINATION 'the destination exists and is not empty; nothing was changed'
  }
  foreach ($f in $script:Folders) { [void][IO.Directory]::CreateDirectory((Join-Path $root $f)) }
  $script:LogFile = Join-Path $root 'state\fetch.log'
  Write-Json $root $script:Marker ([ordered]@{ format = 'afldb-archive-workstation/1'; database = $Config.database; created = (Get-UtcNow).ToString('yyyy-MM-ddTHH:mm:ssZ') })
  Write-Log 'destination prepared'
}

# --------------------------------------------------------------------------------------------- files
function Initialize-Native {
  if (-not ('AfldbArchive.Native' -as [type])) {
    Add-Type -Namespace AfldbArchive -Name Native -MemberDefinition @'
[DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
public static extern bool MoveFileExW(string from, string to, uint flags);
'@
  }
}

# Rename that is on the disk when it returns. Without -Replace an existing target is an error, never overwritten.
function Move-Durable([string] $From, [string] $To, [switch] $Replace) {
  Initialize-Native
  $flags = if ($Replace) { 9 } else { 8 }  # WRITE_THROUGH = 8, REPLACE_EXISTING = 1; never COPY_ALLOWED
  if (-not [AfldbArchive.Native]::MoveFileExW($From, $To, $flags)) {
    $code = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
    throw (New-Object IO.IOException("rename failed (Windows error $code)"))
  }
}

function Sync-File([string] $Path) {
  $f = New-Object IO.FileStream($Path, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
  try { $f.Flush($true) } finally { $f.Dispose() }
}

function Write-Json([string] $Folder, [string] $Name, $Value, [switch] $Replace) {
  $temp = Join-Path $script:Incoming (New-TempName 'json')
  [IO.File]::WriteAllText($temp, (($Value | ConvertTo-Json -Compress) + "`n"), $script:Utf8)
  Sync-File $temp
  Move-Durable $temp (Join-Path $Folder $Name) -Replace:$Replace
}

# SHA-256 and size of one ordinary file, while nobody can write to it. The bytes may come from the Windows cache.
function Get-FileFacts([string] $Path) {
  if (Test-Reparse $Path) { Stop-Archive UNEXPECTED 'a link where a file was expected' }
  $f = New-Object IO.FileStream($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read, 1048576)
  try {
    $first = New-Object byte[] 5
    $got = $f.Read($first, 0, 5)
    $f.Position = 0
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $hash = $sha.ComputeHash($f) } finally { $sha.Dispose() }
    @{ Bytes = $f.Length; Sha256 = ([BitConverter]::ToString($hash) -replace '-', '').ToLowerInvariant(); First = $first; Read = $got }
  } finally { $f.Dispose() }
}

# An OpenPGP message to a public key starts with packet type 1 (RFC 9580, 4.2). A pg_dump archive starts with "PGDMP".
function Test-Encrypted($Facts) {
  if ($Facts.Read -lt 5) { return $false }
  $b = $Facts.First[0]
  if (($b -band 0xC0) -eq 0xC0) { return (($b -band 0x3F) -eq 1) }
  if (($b -band 0x80) -eq 0x80) { return ((($b -band 0x3C) -shr 2) -eq 1) }
  $false
}

# The key ids that an OpenPGP message names as its recipients: the public-key packets at its start (RFC 9580, 5.1). It says for whom the
# file claims to be; only a decryption shows that it is true.
function Get-Recipients([string] $Path) {
  $f = New-Object IO.FileStream($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
  try { $b = New-Object byte[] 8192; $n = $f.Read($b, 0, $b.Length) } finally { $f.Dispose() }
  $at = 0; $ids = @()
  while ($at + 16 -lt $n) {
    $c = $b[$at]
    if (($c -band 0xC0) -eq 0xC0) {
      if (($c -band 0x3F) -ne 1) { break }
      $l = $b[$at + 1]
      if ($l -lt 192) { $head = 2; $length = $l } elseif ($l -lt 224) { $head = 3; $length = (($l - 192) -shl 8) + $b[$at + 2] + 192 } else { break }
    } elseif (($c -band 0xFC) -eq 0x84) {
      if (($c -band 3) -eq 0) { $head = 2; $length = $b[$at + 1] } elseif (($c -band 3) -eq 1) { $head = 3; $length = ([int]$b[$at + 1] -shl 8) + $b[$at + 2] } else { break }
    } else { break }
    if ($length -lt 10 -or $b[$at + $head] -ne 3) { break }
    $ids += [BitConverter]::ToString($b, $at + $head + 1, 8) -replace '-', ''
    $at += $head + $length
  }
  , $ids
}

<#
.SYNOPSIS
Read only. The SHA-256 of one local file, for a comparison made by the release tooling.
.DESCRIPTION
Returns an object with Name, Bytes and Sha256 (lower case). Refuses a network path, a link, a file that something is writing to, and
an empty file. It decides nothing: the caller compares. For an encrypted NAME.dump.gpg the result is the hash of the encrypted
file, which is NOT the hash of the dump that production wrote.
#>
function Get-AfldbGateHash([Parameter(Mandatory = $true)][string] $Path) {
  if ($Path -notmatch '^[A-Za-z]:\\' -or [IO.Path]::GetFullPath($Path) -ne $Path) { Stop-Archive CONFIG 'give the full path of a local file' }
  if ((New-Object IO.DriveInfo($Path.Substring(0, 1))).DriveType -eq [IO.DriveType]::Network) { Stop-Archive CONFIG 'the file is on a network drive' }
  Assert-PlainPath $Path
  if (-not [IO.File]::Exists($Path)) { Stop-Archive SOURCE_INVALID 'no such file' }
  $facts = Get-FileFacts $Path
  if ($facts.Bytes -eq 0) { Stop-Archive SOURCE_INVALID 'the file is empty' }
  New-Object PSObject -Property ([ordered]@{ Name = [IO.Path]::GetFileName($Path); Bytes = $facts.Bytes; Sha256 = $facts.Sha256 })
}

# --------------------------------------------------------------------------------------------- names and retention
# The Melbourne time in "<database>-YYYYMMDD-HHMMSS.dump.gpg", or $null when it is not such a name.
function Get-NameTime([string] $Database, [string] $Name) {
  if ($Name -cnotmatch "^$([regex]::Escape($Database))-(\d{8}-\d{6})\.dump\.gpg`$" -or $Name.Contains("`n")) { return $null }
  $t = [DateTime]::MinValue
  if ([DateTime]::TryParseExact($Matches[1], 'yyyyMMdd-HHmmss', [Globalization.CultureInfo]::InvariantCulture, 'None', [ref]$t)) { $t } else { $null }
}

function Get-NameDate([string] $Name) { $Name.Substring($Name.Length - 24, 8) }

function Get-MelbourneDate([DateTime] $Utc) { [TimeZoneInfo]::ConvertTimeFromUtc($Utc, [TimeZoneInfo]::FindSystemTimeZoneById('AUS Eastern Standard Time')).Date }

function Get-NameUtc([DateTime] $Local) {
  $zone = [TimeZoneInfo]::FindSystemTimeZoneById('AUS Eastern Standard Time')
  if ($zone.IsInvalidTime($Local)) { $Local = $Local.AddHours(1) }
  [TimeZoneInfo]::ConvertTimeToUtc($Local, $zone)
}

# One file of each of the newest N days, N ISO weeks and N months that have one: the last file that was proved good, else the last.
# One file can fill several places. $Proved: names as keys.
function Get-Retained($Config, $Names, $Proved = @{}) {
  $sorted = Get-SortedNames $Names
  [Array]::Reverse($sorted)
  $keep = @{}
  $rules = @(
    @{ Count = $Config.keep_daily; Key = { param($t) $t.ToString('yyyyMMdd') } }
    @{ Count = $Config.keep_weekly; Key = { param($t) $t.Date.AddDays( - (([int]$t.DayOfWeek + 6) % 7)).ToString('yyyyMMdd') } }
    @{ Count = $Config.keep_monthly; Key = { param($t) $t.ToString('yyyyMM') } }
  )
  foreach ($rule in $rules) {
    $chosen = @{}
    foreach ($name in $sorted) {
      $key = & $rule.Key (Get-NameTime $Config.database $name)
      if (-not $chosen.ContainsKey($key)) {
        if ($chosen.Count -ge $rule.Count) { break }
        $chosen[$key] = $name
      } elseif ($Proved.ContainsKey($name) -and -not $Proved.ContainsKey($chosen[$key])) { $chosen[$key] = $name }
    }
    foreach ($name in $chosen.Values) { $keep[$name] = $true }
  }
  $keep
}

# What the rule keeps: the proved files by themselves, as if there were no others, and beside them one schedule over everything. So an
# unproven or useless file never costs a proved one its place, and there are at most twice as many files as the rule has places.
function Get-Keepers($Config, $Names, $Proved) {
  $keep = Get-Retained $Config $Names $Proved
  foreach ($name in (Get-Retained $Config @($Names | Where-Object { $Proved.ContainsKey($_) }) $Proved).Keys) { $keep[$name] = $true }
  $keep
}

# A file newer than everything here is wanted. An older one only if it fills a gap and pushes nothing out.
function Test-Wanted($Config, $Held, [string] $Name, $Proved) {
  $all = @($Held.Keys)
  if (-not $all.Count) { return $true }
  $newest = (Get-SortedNames $all)[-1]
  if ([string]::CompareOrdinal($Name, $newest) -gt 0) { return $true }
  $after = Get-Keepers $Config ($all + $Name) $Proved
  if (-not $after.ContainsKey($Name)) { return $false }
  foreach ($kept in (Get-Keepers $Config $all $Proved).Keys) { if (-not $after.ContainsKey($kept)) { return $false } }
  $true
}

# --------------------------------------------------------------------------------------------- the transport
function Write-SshConfig($Config) {
  foreach ($k in 'identity_file', 'known_hosts_file', 'sftp_path', 'ssh_path') {
    if ($Config[$k] -notmatch '^[A-Za-z]:\\' -or -not [IO.File]::Exists($Config[$k])) { Stop-Archive CONFIG "$k is not an existing local file" }
  }
  $lines = @(
    'Host afldb-archive'
    "HostName $($Config.host)"
    "Port $($Config.port)"
    "User $($Config.user)"
    "IdentityFile `"$($Config.identity_file -replace '\\', '/')`""
    'IdentitiesOnly yes'
    'IdentityAgent none'
    "UserKnownHostsFile `"$($Config.known_hosts_file -replace '\\', '/')`""
    "GlobalKnownHostsFile `"$($Config.known_hosts_file -replace '\\', '/')`""
    'StrictHostKeyChecking yes'
    'UpdateHostKeys no'
    'VerifyHostKeyDNS no'
    'BatchMode yes'
    'PreferredAuthentications publickey'
    'PasswordAuthentication no'
    'KbdInteractiveAuthentication no'
    'ForwardAgent no'
    'ClearAllForwardings yes'
    'ConnectTimeout 20'
    'ServerAliveInterval 15'
    'ServerAliveCountMax 4'
  )
  $path = Join-Path $script:Incoming (New-TempName 'ssh_config')
  [IO.File]::WriteAllText($path, (($lines -join "`n") + "`n"), $script:Utf8)
  $path
}

function Get-Seconds($Clock) { $Clock.Elapsed.TotalSeconds }

# In a console set to UTF-8, .NET puts a byte order mark before the first byte it sends to a program: the first command of sftp becomes
# unknown and a right passphrase wrong. The same encoding without the mark.
function Start-Program($Info) {
  if ([Console]::InputEncoding.GetPreamble().Length) { [Console]::InputEncoding = $script:Utf8 }
  [Diagnostics.Process]::Start($Info)
}

# One sftp session in the incoming folder. Stops it (only the process started here) at the time limit, when it writes more than
# MaxBytes to WatchFile, or when it prints more than 4 MiB. Returns the exit code and both outputs.
function Invoke-Sftp($Config, [string[]] $Commands, [string] $WatchFile, [long] $MaxBytes, [int] $TimeoutSeconds) {
  $sshConfig = Write-SshConfig $Config
  $info = New-Object Diagnostics.ProcessStartInfo
  $info.FileName = $Config.sftp_path
  $info.Arguments = "-S `"$($Config.ssh_path)`" -F `"$sshConfig`" -b - afldb-archive"
  $info.WorkingDirectory = $script:Incoming
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  $info.RedirectStandardInput = $info.RedirectStandardOutput = $info.RedirectStandardError = $true
  $p = Start-Program $info
  $stopped = ''
  try {
    $streams = @($p.StandardOutput.BaseStream, $p.StandardError.BaseStream)
    $text = @((New-Object IO.MemoryStream), (New-Object IO.MemoryStream))
    $buffers = @((New-Object byte[] 65536), (New-Object byte[] 65536))
    $reads = @($streams[0].ReadAsync($buffers[0], 0, 65536), $streams[1].ReadAsync($buffers[1], 0, 65536))
    try { $p.StandardInput.Write(($Commands -join "`n") + "`n"); $p.StandardInput.Close() } catch { Write-Verbose 'sftp closed its input early' }
    $clock = [Diagnostics.Stopwatch]::StartNew(); $before = 0.0; $asleep = 0.0
    while ($reads[0] -or $reads[1]) {
      # This loop turns five times a second. A long gap means that the computer slept: that time does not count. If the connection did not
      # survive it, ssh ends by itself (ServerAlive...) and this is an ordinary lost connection.
      $gap = (Get-Seconds $clock) - $before; $before += $gap
      if ($gap -gt 30) { $asleep += $gap }
      $waiting = @($reads | Where-Object { $_ })
      [void][Threading.Tasks.Task]::WaitAny([Threading.Tasks.Task[]]$waiting, 200)
      foreach ($i in 0, 1) {
        if ($reads[$i] -and $reads[$i].IsCompleted) {
          $n = $reads[$i].Result
          if ($n -eq 0) { $reads[$i] = $null; continue }
          $text[$i].Write($buffers[$i], 0, $n)
          $reads[$i] = $streams[$i].ReadAsync($buffers[$i], 0, 65536)
        }
      }
      if ($before - $asleep -gt $TimeoutSeconds) { $stopped = 'time limit' }
      elseif ($text[0].Length + $text[1].Length -gt 4194304) { $stopped = 'too much output' }
      elseif ($WatchFile -and [IO.File]::Exists($WatchFile) -and (New-Object IO.FileInfo($WatchFile)).Length -gt $MaxBytes) { $stopped = 'more data than announced' }
      if ($stopped) { break }
    }
    if (-not $stopped -and -not $p.WaitForExit(30000)) { $stopped = 'time limit' }
    if ($stopped -and -not $p.HasExited) { $p.Kill(); [void]$p.WaitForExit(10000) }
    @{ ExitCode = $p.ExitCode; Stopped = $stopped; Out = $script:Utf8.GetString($text[0].ToArray()); Err = $script:Utf8.GetString($text[1].ToArray()) }
  } finally {
    if (-not $p.HasExited) { $p.Kill(); [void]$p.WaitForExit(10000) }
    $p.Dispose()
    # ssh.exe, sftp's child, may hold the file open for a moment after a stop.
    foreach ($try in 1..20) { try { [IO.File]::Delete($sshConfig); break } catch { Start-Sleep -Milliseconds 250 } }
  }
}

function Assert-SftpWorked($Result, [string] $What) {
  if ($Result.Stopped) { Stop-Archive SOURCE_INVALID "$What stopped: $($Result.Stopped)" }
  if ($Result.ExitCode -eq 0) { return }
  $said = Format-Safe $Result.Err
  if ($Result.Err -match 'Host key verification failed|REMOTE HOST IDENTIFICATION HAS CHANGED|No .* host key is known') {
    Stop-Archive HOST_KEY 'the server does not have the pinned host key; nothing was fetched'
  }
  if ($Result.Err -match 'Permission denied \(|Too many authentication failures|UNPROTECTED PRIVATE KEY') { Stop-Archive REFUSED_LOGIN "$What failed: $said" }
  # 255 is ssh or the connection. 1 is a command that failed over a good connection, here or on the server: that does not mend itself.
  if ($Result.ExitCode -ne 255) {
    $code = if ($Result.Err -match 'No space left|not enough space|disk is full') { 'DISK_IO' } else { 'SOURCE_INVALID' }
    Stop-Archive $code "$What failed over a good connection (sftp exit $($Result.ExitCode)): $said"
  }
  Stop-Archive NO_CONNECTION "$What failed (sftp exit $($Result.ExitCode)): $said"
}

# What the server offers: @{ Files = name -> size; Sums = name -> sha256; Problems = @(code, text) pairs }
function Get-Offer($Config) {
  $manifest = New-TempName 'manifest'
  $path = Join-Path $script:Incoming $manifest
  # -n makes the client format the listing from the attributes; the server does not supply the text of a line.
  $r = Invoke-Sftp $Config @("cd `"$($Config.remote_dir)`"", 'ls -n', "get MANIFEST.sha256 $manifest") $path 1048576 180
  Assert-SftpWorked $r 'reading the list'
  $files = @{}; $sums = @{}; $problems = New-Object Collections.ArrayList
  foreach ($line in ($r.Out -split "`n")) {
    $line = $line.TrimEnd("`r")
    if ($line -eq '' -or $line.StartsWith('sftp> ')) { continue }
    # On Windows: "-rw-******    ? 1000     1000      3002887 Dec 27 08:46 NAME"
    if ($line -cnotmatch '^(\S)\S{9,10}\s+\S+\s+\S+\s+\S+\s+(\d{1,15})\s+\w{3}\s+\d{1,2}\s+[\d:]{4,5} (.+)$') {
      [void]$problems.Add(@('UNEXPECTED', "a line of the list is not understood: $(Format-Safe $line 80)")); continue
    }
    $kind = $Matches[1]; $size = [long]$Matches[2]; $name = $Matches[3]
    if ($name -ceq 'MANIFEST.sha256') { continue }
    $base = if ($name.EndsWith('.sha256')) { $name.Substring(0, $name.Length - 7) } else { $name }
    $time = Get-NameTime $Config.database $base
    if ($kind -cne '-' -or -not $time) {
      $code = if ($name -match '\.dump(\.sha256)?$') { 'UNENCRYPTED' } else { 'UNEXPECTED' }
      [void]$problems.Add(@($code, "refused on the server: $(Format-Safe $name 80)")); continue
    }
    if ($base -cne $name) { continue }
    if ((Get-NameUtc $time) -gt (Get-UtcNow).AddMinutes(10)) { [void]$problems.Add(@('REFUSED_NAME', "refused, dated in the future (or this clock is wrong): $name")); continue }
    $files[$name] = $size
  }
  if (-not [IO.File]::Exists($path)) { Stop-Archive SOURCE_INVALID 'the manifest did not arrive' }
  $body = [IO.File]::ReadAllText($path, $script:Utf8)
  [IO.File]::Delete($path)
  if ($body -ne '' -and -not $body.EndsWith("`n")) { Stop-Archive SOURCE_INVALID 'the manifest is incomplete' }
  foreach ($line in ($body -split "`n")) {
    if ($line -eq '') { continue }
    if ($line -cnotmatch '^([0-9a-f]{64})  (\S+)$' -or -not (Get-NameTime $Config.database $Matches[2])) {
      Stop-Archive SOURCE_INVALID 'the manifest has a line that is not "<sha256>  <name>"'
    }
    $sum = $line.Substring(0, 64); $name = $line.Substring(66)
    if ($sums.ContainsKey($name)) { Stop-Archive SOURCE_INVALID 'the manifest names a file twice' }
    $sums[$name] = $sum
  }
  @{ Files = $files; Sums = $sums; Problems = $problems }
}

# --------------------------------------------------------------------------------------------- one run
function Open-Lock([string] $Root) {
  try { New-Object IO.FileStream((Join-Path $Root 'state\lock'), [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None) }
  catch [IO.IOException] { Stop-Archive LOCKED 'another run is active' }
}

function Add-Problem([string] $Code, [string] $Text) {
  [void]$script:Problems.Add(@($Code, $Text))
  Write-Log "PROBLEM $Code $Text"
}

function Read-Receipt([string] $Folder, [string] $Name) {
  $r = $null
  $path = Join-Path $Folder "$Name.json"
  if ((Test-Reparse $path) -or -not [IO.File]::Exists($path)) { return $null }
  try { $r = [IO.File]::ReadAllText($path) | ConvertFrom-Json } catch { return $null }
  if ((Get-Field $r 'format') -cne 'afldb-workstation-receipt/1' -or (Get-Field $r 'name') -cne $Name -or
    (Get-Field $r 'sha256') -cnotmatch '^[0-9a-f]{64}$' -or (Get-Field $r 'bytes') -notmatch '^[1-9]\d{0,14}$') { return $null }
  $r
}

# Files that count: receipt valid, file present, ordinary, of the recorded size. Returns name -> receipt; reports the rest.
function Get-Held($Config, [switch] $ReadOnly) {
  $root = $Config.destination
  $held = @{}
  foreach ($path in [IO.Directory]::GetFileSystemEntries((Join-Path $root 'receipts'))) {
    $leaf = [IO.Path]::GetFileName($path)
    $name = $leaf -replace '\.json$', ''
    if ($leaf -ceq $name -or -not (Get-NameTime $Config.database $name)) { Add-Problem UNEXPECTED "in receipts, not from this tool: $leaf"; continue }
    $r = Read-Receipt (Join-Path $root 'receipts') $name
    if (-not $r) { Add-Problem DAMAGED "$name has an unreadable receipt"; continue }
    $file = Join-Path $root "files\$name"
    if ((Test-Reparse $file) -or -not [IO.File]::Exists($file) -or (New-Object IO.FileInfo($file)).Length -ne $r.bytes) {
      Add-Problem DAMAGED "$name is missing or has the wrong size"
      if (-not $ReadOnly) { Move-ToQuarantine $Config $name }
      continue
    }
    $held[$name] = $r
  }
  foreach ($path in [IO.Directory]::GetFileSystemEntries((Join-Path $root 'files'))) {
    $leaf = [IO.Path]::GetFileName($path)
    if ($held.ContainsKey($leaf)) { continue }
    # A valid name without a receipt is an interrupted run; Resume-Orphans deals with it.
    if (-not (Get-NameTime $Config.database $leaf) -or (Test-Reparse $path) -or -not [IO.File]::Exists($path)) {
      Add-Problem UNEXPECTED "in files, not from this tool: $(Format-Safe $leaf 80)"
    }
  }
  # A receipt alone may stay there for good: it is how the name and its hash are remembered.
  if (@([IO.Directory]::GetFileSystemEntries((Join-Path $root 'quarantine')) | Where-Object { $_ -notmatch '\.dump\.gpg\.json$' }).Count) {
    Add-Problem DAMAGED 'quarantine holds a damaged file: find out why, then delete that file by hand and leave its .json'
  }
  $held
}

# Names with a valid receipt in "quarantine" or "deleted".
function Get-RecordedNames($Config, [string] $Folder) {
  foreach ($path in [IO.Directory]::GetFiles((Join-Path $Config.destination $Folder), '*.dump.gpg.json')) {
    $name = [IO.Path]::GetFileNameWithoutExtension($path)
    if ((Get-NameTime $Config.database $name) -and (Read-Receipt (Join-Path $Config.destination $Folder) $name)) { $name }
  }
}

# Out of the way, never deleted. The receipt goes along: a later copy of the same name must have the same hash.
function Move-ToQuarantine($Config, [string] $Name) {
  $root = $Config.destination
  $pairs = @(@("files\$Name", "$Name.$($script:Tag)"), @("receipts\$Name.json", "$Name.json"))
  foreach ($pair in $pairs) {
    $from = Join-Path $root $pair[0]; $to = Join-Path $root "quarantine\$($pair[1])"
    if (Test-Reparse $from) { continue }
    if ([IO.File]::Exists($to)) { $to = "$to.$($script:Tag)" }
    if ([IO.File]::Exists($from)) { Move-Durable $from $to }
  }
}

# Runs under the lock, so every temporary file here is from a run that was stopped.
function Clear-Incoming {
  foreach ($path in [IO.Directory]::GetFileSystemEntries($script:Incoming)) {
    $leaf = [IO.Path]::GetFileName($path)
    if ($leaf -cmatch $script:TempPattern -and [IO.File]::Exists($path) -and -not (Test-Reparse $path)) { [IO.File]::Delete($path) }
    else { Add-Problem UNEXPECTED "in incoming, not from this tool: $(Format-Safe $leaf 80)" }
  }
}

# A retention deletion that was stopped after the receipt had moved to "deleted": finish it.
function Complete-Deletions($Config) {
  $root = $Config.destination
  foreach ($name in @(Get-RecordedNames $Config 'deleted')) {
    $file = Join-Path $root "files\$name"
    if ((Test-Reparse $file) -or -not [IO.File]::Exists($file) -or [IO.File]::Exists((Join-Path $root "receipts\$name.json"))) { continue }
    if ((Read-Receipt (Join-Path $root 'deleted') $name).sha256 -cne (Get-FileFacts $file).Sha256) { continue }
    [IO.File]::Delete($file)
    Write-Log "retention: finished the interrupted deletion of $name"
  }
}

function Write-Receipt($Config, [string] $Name, $Facts) {
  $r = [ordered]@{ format = 'afldb-workstation-receipt/1'; name = $Name; bytes = $Facts.Bytes; sha256 = $Facts.Sha256; fetched = (Get-UtcNow).ToString('yyyy-MM-ddTHH:mm:ssZ') }
  Write-Json (Join-Path $Config.destination 'receipts') "$Name.json" $r
  Read-Receipt (Join-Path $Config.destination 'receipts') $Name
}

# A complete file whose receipt was not written (a stop between the two): the manifest decides.
function Resume-Orphans($Config, $Held, $Sums) {
  foreach ($path in [IO.Directory]::GetFiles((Join-Path $Config.destination 'files'))) {
    $name = [IO.Path]::GetFileName($path)
    if ($Held.ContainsKey($name) -or -not (Get-NameTime $Config.database $name) -or (Test-Reparse $path)) { continue }
    if ([IO.File]::Exists((Join-Path $Config.destination "receipts\$name.json"))) { continue }  # unreadable receipt: already reported
    $facts = Get-FileFacts $path
    if ($Sums.ContainsKey($name) -and $Sums[$name] -ceq $facts.Sha256 -and (Test-Encrypted $facts)) {
      $Held[$name] = Write-Receipt $Config $name $facts
      Write-Log "completed after an interruption: $name"
    } else {
      Add-Problem DAMAGED "$name has no receipt and does not match the server"
      Move-ToQuarantine $Config $name
    }
  }
}

function Get-ManagedBytes([string] $Root) {
  $sum = [long]0
  foreach ($f in $script:Folders) { foreach ($i in (New-Object IO.DirectoryInfo((Join-Path $Root $f))).GetFiles()) { $sum += $i.Length } }
  $sum
}

function Receive-File($Config, [string] $Name, [long] $Size, [string] $Sum) {
  $root = $Config.destination
  if ($Size -le 0) { Stop-Archive SOURCE_INVALID "$Name is empty on the server" }
  if ($Size -gt $Config.max_dump_mib * 1MB) { Stop-Archive OVER_LIMIT "$Name is larger than max_dump_mib" }
  if ((Get-ManagedBytes $root) + $Size -gt $Config.max_total_gib * 1GB) { Stop-Archive OVER_LIMIT 'max_total_gib would be exceeded; nothing is deleted to make room' }
  if ((Get-FreeBytes $root) - $Size -lt $Config.reserve_gib * 1GB) { Stop-Archive NO_SPACE 'the free-space reserve would be used' }
  $temp = New-TempName $Name
  $path = Join-Path $script:Incoming $temp
  try {
    # At least 100 kB/s, and never less than ten minutes.
    $r = Invoke-Sftp $Config @("cd `"$($Config.remote_dir)`"", "get $Name $temp") $path $Size ([int][Math]::Max(600, $Size / 100000))
    # The server keeps only its newest files there: one can go between the list and this moment.
    if (-not $r.Stopped -and $r.ExitCode -ne 0 -and $r.Err -match 'not found|No such file') { Stop-Archive GONE "$Name is gone from the server" }
    Assert-SftpWorked $r "fetching $Name"
    if (-not [IO.File]::Exists($path)) { Stop-Archive SOURCE_INVALID "$Name did not arrive" }
    Sync-File $path
    $facts = Get-FileFacts $path
    if ($facts.Bytes -ne $Size) { Stop-Archive SOURCE_INVALID "${Name}: $($facts.Bytes) of $Size bytes arrived" }
    if ($facts.Sha256 -cne $Sum) { Stop-Archive SOURCE_INVALID "$Name does not match the manifest" }
    if (-not (Test-Encrypted $facts)) { Stop-Archive UNENCRYPTED "$Name is not an encrypted message; refused and removed" }
    if ((Get-Recipients $path) -cnotcontains $Config.encryption_key_id) { Stop-Archive WRONG_KEY "$Name is not encrypted to the configured key; refused and removed" }
    Assert-Destination $Config
    Move-Durable $path (Join-Path $root "files\$Name")
    $receipt = Write-Receipt $Config $Name $facts
    Write-Log "fetched $Name $($facts.Bytes) bytes sha256=$($facts.Sha256)"
    $receipt
  } finally {
    if ([IO.File]::Exists($path)) { [IO.File]::Delete($path) }
  }
}

# Takes what is new. Every problem is recorded; a good file is still taken when another one is bad.
function Receive-New($Config, $Held, $State, [int] $AcceptNew, $Proved) {
  $offer = Get-Offer $Config
  foreach ($p in $offer.Problems) { Add-Problem $p[0] $p[1] }
  Resume-Orphans $Config $Held $offer.Sums
  $new = New-Object Collections.ArrayList
  # Everything ever accepted: kept, damaged or already deleted by retention.
  $accepted = @{}; $dates = @{}; $newest = ''
  $second = New-Object 'Collections.Generic.List[string]'
  foreach ($n in @($Held.Keys)) { $accepted[$n] = $Held[$n] }
  foreach ($folder in 'quarantine', 'deleted') {
    foreach ($n in Get-RecordedNames $Config $folder) { if (-not $accepted.ContainsKey($n)) { $accepted[$n] = Read-Receipt (Join-Path $Config.destination $folder) $n } }
  }
  foreach ($n in $accepted.Keys) { $dates[(Get-NameDate $n)] = $n; if ([string]::CompareOrdinal($n, $newest) -gt 0) { $newest = $n } }
  $damaged = @(Get-RecordedNames $Config 'quarantine')
  foreach ($name in (Get-SortedNames (@($offer.Files.Keys) + @($offer.Sums.Keys) | Select-Object -Unique))) {
    $listed = $offer.Files.ContainsKey($name); $summed = $offer.Sums.ContainsKey($name)
    $known = $accepted[$name]
    if ($known -and (($summed -and $offer.Sums[$name] -cne $known.sha256) -or ($listed -and $offer.Files[$name] -ne $known.bytes))) {
      Add-Problem CHANGED "$name is different on the server now; the copy here was not touched"; continue
    }
    if (($known -and ($Held.ContainsKey($name) -or $damaged -cnotcontains $name)) -or -not $listed) { continue }
    if (-not $summed) { Write-Log "not in the manifest yet: $name"; continue }
    if (-not $known) {
      $date = Get-NameDate $name
      if ($dates.ContainsKey($date)) {
        # It can be legitimate (an extra backup on a release day), so it is one alarm, not one a day for as long as the server offers it.
        $second.Add($name)
        $text = "a second file for one date: $name (accepted: $($dates[$date]))"
        if ($State.reported -ccontains $name) { Write-Log "refused again, reported before: $text" } else { Add-Problem REFUSED_NAME $text }
        continue
      }
      if ([string]::CompareOrdinal($name, $newest) -lt 0 -and -not $AcceptNew) { Add-Problem REFUSED_NAME "dated before the newest accepted file: $name"; continue }
      $dates[$date] = $name
    }
    if (Test-Wanted $Config $Held $name $Proved) { [void]$new.Add($name) } else { Write-Log "not taken, retention would not keep it or would drop another for it: $name" }
  }
  $State.reported = @($second)
  # The allowance grows with this computer's own clock, up to a limit, never with what the server offers. What was taken in the last
  # 24 hours counts against it, so that several runs a day do not add up; one file is always allowed.
  $now = Get-UtcNow
  $days = 1
  if ($State.taken) { $days = [Math]::Floor(($now - $State.taken).TotalDays) }
  $days = [Math]::Max(1, [Math]::Min($Config.max_absence_days, $days))
  $since = $now.AddHours(-24).ToString('yyyy-MM-ddTHH:mm:ssZ')
  # From the state, not from the kept files: retention may already have deleted one of them.
  $State.recent = @($State.recent | Where-Object { [string]::CompareOrdinal($_, $since) -gt 0 })
  $allowed = [Math]::Max([Math]::Max($AcceptNew, 1), $days * $Config.max_new_per_day - $State.recent.Count)
  if ($new.Count -gt $allowed) {
    Add-Problem BURST "$($new.Count) new files, $allowed allowed; none taken. If that is right, run by hand with -AcceptNew $($new.Count)"
    return
  }
  $State.taken = $now
  foreach ($name in $new) {
    if (-not (Test-Wanted $Config $Held $name $Proved)) { continue }
    # Files that no check has proved have a budget of their own: they cannot use up the room of the whole archive.
    $unproven = [long]0; foreach ($n in $Held.Keys) { if (-not $Proved.ContainsKey($n)) { $unproven += [long]$Held[$n].bytes } }
    if ($unproven + $offer.Files[$name] -gt $Config.max_unproven_gib * 1GB) {
      Add-Problem OVER_LIMIT "the files that no decryption check has proved reach max_unproven_gib; nothing more is taken. Check them now: Archive -Mode Check"; break
    }
    try { $Held[$name] = Receive-File $Config $name $offer.Files[$name] $offer.Sums[$name]; $script:Fetched++; $State.recent += $now.ToString('yyyy-MM-ddTHH:mm:ssZ') }
    catch {
      $code = Get-FailureCode $_
      if ($code -ceq 'GONE') { Write-Log $_.Exception.Message; continue }
      Add-Problem $code $_.Exception.Message
      if (@('SOURCE_INVALID', 'UNENCRYPTED', 'WRONG_KEY', 'OVER_LIMIT') -notcontains $code) { break }  # the next one would fail the same way
    }
  }
}

# Hashes the given kept files again. A damaged one leaves the set and is never the newest good copy.
function Test-Held($Config, $Held, $Names) {
  foreach ($name in $Names) {
    $good = $false
    try {
      $f = Get-FileFacts (Join-Path $Config.destination "files\$name")
      $good = ($f.Sha256 -ceq $Held[$name].sha256 -and $f.Bytes -eq $Held[$name].bytes)
    } catch { Write-Log "cannot read ${name}: $($_.Exception.Message)" }
    if (-not $good) {
      Add-Problem DAMAGED "$name differs from its receipt; moved to quarantine"
      Move-ToQuarantine $Config $name
      $Held.Remove($name)
    }
  }
}

# The owner's decryption tests: @{ Proved = names as keys; Name = the newest of them, ''; Last = when a file was last proved for the
# first time, $null; Plain = name -> SHA-256 of the dump; Check = the last check, $null; Copies = when each copy of the key was last
# used in a check }: a second record of the same file is not a new test.
# Proved good = decrypted, and the plain dump had the SHA-256 that production gives for it. Other records are kept for the reader only.
function Get-Tests($Config) {
  $root = $Config.destination
  $result = @{ Proved = @{}; Name = ''; Last = $null; Plain = @{}; Check = $null; Copies = @{} }
  $first = @{}
  foreach ($path in [IO.Directory]::GetFileSystemEntries((Join-Path $root 'tests'))) {
    $record = $null
    if (-not (Test-Reparse $path) -and [IO.File]::Exists($path)) { try { $record = [IO.File]::ReadAllText($path) | ConvertFrom-Json } catch { $record = $null } }
    if ([IO.Path]::GetFileName($path) -clike 'check-*') {
      $time = Read-Time (Get-Field $record 'ended'); $copy = Get-Field $record 'key_copy'
      if ((Get-Field $record 'format') -cne 'afldb-check/1' -or -not $time -or $script:KeyCopies -cnotcontains $copy -or -not $record.PSObject.Properties['unusable']) {
        Add-Problem UNEXPECTED "in tests, not a record of a check: $(Format-Safe ([IO.Path]::GetFileName($path)) 80)"; continue
      }
      if (-not $result.Check -or $time -gt $result.Check.Ended) { $result.Check = @{ Ended = $time; Unusable = @($record.unusable | Where-Object { $_ }) } }
      if (-not $result.Copies.ContainsKey($copy) -or $time -gt $result.Copies[$copy]) { $result.Copies[$copy] = $time }
      continue
    }
    $name = Get-Field $record 'name'; $time = Read-Time (Get-Field $record 'recorded'); $compared = Get-Field $record 'compared_with'
    if ((Get-Field $record 'format') -cne 'afldb-decryption-test/1' -or -not $time -or -not (Get-NameTime $Config.database $name) -or
      (Get-Field $record 'plain_sha256') -cnotmatch '^[0-9a-f]{64}$' -or @('production', 'none') -cnotcontains $compared) {
      Add-Problem UNEXPECTED "in tests, not a test record: $(Format-Safe ([IO.Path]::GetFileName($path)) 80)"; continue
    }
    $receipt = $null
    foreach ($folder in 'receipts', 'deleted', 'quarantine') { if (-not $receipt) { $receipt = Read-Receipt (Join-Path $root $folder) $name } }
    if (-not $receipt -or $receipt.sha256 -cne (Get-Field $record 'sha256')) { Add-Problem UNEXPECTED "a test record does not match the receipt of $name"; continue }
    $result.Plain[$name] = Get-Field $record 'plain_sha256'
    if ($compared -cne 'production') { continue }
    $result.Proved[$name] = $true
    if ([string]::CompareOrdinal($name, $result.Name) -gt 0) { $result.Name = $name }
    if (-not $first.ContainsKey($name) -or $time -lt $first[$name]) { $first[$name] = $time }
  }
  foreach ($time in $first.Values) { if (-not $result.Last -or $time -gt $result.Last) { $result.Last = $time } }
  if ($result.Check -and $result.Check.Unusable.Count) {
    Add-Problem UNUSABLE "the last decryption check found $($result.Check.Unusable.Count) unusable files, the newest $($result.Check.Unusable[-1]): treat the server as suspect"
  }
  $result
}

function Add-TestRecord($Config, $Tested) {
  $root = $Config.destination
  $name = [string]$Tested.File
  $receipt = if (Get-NameTime $Config.database $name) { Read-Receipt (Join-Path $root 'receipts') $name } else { $null }
  if (-not $receipt) { Stop-Archive CONFIG '-TestedFile must be the name of a file kept here' }
  $sha = ([string]$Tested.Sha256).ToLowerInvariant(); $plain = ([string]$Tested.Decrypted).ToLowerInvariant(); $production = ([string]$Tested.Production).ToLowerInvariant()
  if ($plain -cnotmatch '^[0-9a-f]{64}$') { Stop-Archive CONFIG '-DecryptedSha256 must be the SHA-256 of the decrypted dump' }
  if ($plain -ceq $sha) { Stop-Archive CONFIG '-DecryptedSha256 is the hash of the encrypted file' }
  if ($receipt.sha256 -cne $sha -or (Get-FileFacts (Join-Path $root "files\$name")).Sha256 -cne $sha) {
    Stop-Archive DAMAGED '-TestedSha256 is not the SHA-256 of the encrypted file kept here; nothing recorded'
  }
  if ($production -and $production -cne $plain) { Stop-Archive CHANGED 'the decrypted dump is NOT the one production has; nothing recorded. Find out why before anything else' }
  Write-TestRecord $root $name $sha $plain ([bool]$production)
}

# Written in place, not in "incoming": it takes the access rights of "tests". A record cut short is reported and counts for nothing.
function Write-Record([string] $Root, [string] $Name, $Value) {
  $f = New-Object IO.FileStream((Join-Path $Root "tests\$Name"), [IO.FileMode]::CreateNew)
  try { $b = $script:Utf8.GetBytes(($Value | ConvertTo-Json -Compress) + "`n"); $f.Write($b, 0, $b.Length); $f.Flush($true) } finally { $f.Dispose() }
}

function Write-TestRecord([string] $Root, [string] $Name, [string] $Sha, [string] $Plain, [bool] $Compared) {
  $value = [ordered]@{ format = 'afldb-decryption-test/1'; name = $Name; sha256 = $Sha; plain_sha256 = $Plain
    compared_with = $(if ($Compared) { 'production' } else { 'none' }); recorded = (Get-UtcNow).ToString('yyyy-MM-ddTHH:mm:ssZ') }
  Write-Record $Root "$Name.$($script:Tag).json" $value
  Write-Log "recorded: decryption test of $Name, compared with: $($value.compared_with)"
}

function Test-TestAge($Config, $Tests) {
  $created = Read-Time (Get-Field ([IO.File]::ReadAllText((Join-Path $Config.destination $script:Marker)) | ConvertFrom-Json) 'created')
  $since = if ($Tests.Last) { $Tests.Last } else { $created }
  $days = if ($since) { ((Get-UtcNow) - $since).TotalDays } else { -9 }
  if ($days -gt $Config.max_test_age_days -or $days -lt -1) {
    Add-Problem TEST_DUE "no new decryption test was recorded in the last $($Config.max_test_age_days) days; retention deletes nothing newer than the last tested file"
  } elseif ($Tests.Name) {
    # Tests of old files only say nothing about what arrives now.
    $limit = $Config.max_test_age_days + $Config.max_age_days
    if (((Get-UtcNow) - (Get-NameUtc (Get-NameTime $Config.database $Tests.Name))).TotalDays -gt $limit) {
      Add-Problem TEST_DUE "the newest file proved good is more than $limit days old: test a new one"
    }
  }
  # By the calendar, not by the hour: a check in the evening is asked for again at midday of the third day, not of the fourth.
  $asked = if ($since) { ((Get-MelbourneDate (Get-UtcNow)) - (Get-MelbourneDate $since)).Days } else { 0 }
  if ($asked -ge $Config.check_every_days) { $script:Reminder = "The decryption check is due: the last one was $asked days ago. It takes a few minutes: Archive -Mode Check" }
  # The two copies kept for an emergency, not the one used every time: a copy nobody has tried may be unreadable when it is needed.
  foreach ($copy in 'first', 'second') {
    $last = if ($Tests.Copies.ContainsKey($copy)) { $Tests.Copies[$copy] } else { $created }
    if (-not $last -or ((Get-UtcNow) - $last).TotalDays -gt $Config.max_key_copy_age_days) {
      Add-Problem KEY_DUE "the $copy stored copy of the recovery key was not used in a check for $($Config.max_key_copy_age_days) days: use it in the next one"
    }
  }
}

# Deletes only files with a valid receipt of this tool. Files newer than the last one proved good by a decryption test are not
# deleted, and do not count for the rule either: files that cannot be opened push nothing out.
function Remove-Expired($Config, $Held, [string] $NewestVerified, $Tests, [int] $AllowDelete) {
  $root = $Config.destination
  if ([IO.File]::Exists((Join-Path $root 'HOLD'))) { Add-Problem HOLD 'the HOLD file exists: nothing is deleted'; return }
  $tested = $Tests.Name
  if (-not $tested) { return }
  $old = @($Held.Keys | Where-Object { [string]::CompareOrdinal($_, $tested) -le 0 })
  if (-not $old.Count) { return }
  $keep = Get-Keepers $Config $old $Tests.Proved
  $expired = @(Get-SortedNames $old | ForEach-Object { $_ } | Where-Object { -not $keep.ContainsKey($_) -and $_ -cne $NewestVerified -and $_ -cne $tested })
  # A test recorded after a month releases about thirty files at once. More is a mistake in the settings, or a month without a test: only
  # a person can tell. Whatever the number, the files above stay: newer than the last proved one, or kept by the rule.
  if ($expired.Count -gt [Math]::Max(45, $AllowDelete)) {
    Add-Problem HOLD ("retention wants to delete $($expired.Count) files, $($expired[0]) to $($expired[-1]), more than 45; nothing deleted. " +
      "If that is right, run by hand with -AllowDelete $($expired.Count)")
    return
  }
  foreach ($name in $expired) {
    Assert-Destination $Config
    $file = Join-Path $root "files\$name"
    if (Test-Reparse $file) { Stop-Archive UNEXPECTED "$name is a link; not deleted" }
    # The receipt moves to "deleted" first and stays there: the name is known for good, and a stop here can be finished later.
    Move-Durable (Join-Path $root "receipts\$name.json") (Join-Path $root "deleted\$name.json")
    [IO.File]::Delete($file)
    $Held.Remove($name)
    Write-Log "retention: deleted $name"
  }
}

function Read-State([string] $Root) {
  $state = @{ ok_ended = $null; taken = $null; verified = $null; recent = @(); reported = @() }
  $raw = $null
  try { $raw = [IO.File]::ReadAllText((Join-Path $Root 'state\run.json')) | ConvertFrom-Json } catch { return $state }
  if ($raw -and $raw.PSObject.Properties['reported']) { $state.reported = @($raw.reported | Where-Object { $_ -is [string] }) }
  if ($raw -and $raw.PSObject.Properties['recent']) { $state.recent = @($raw.recent | Where-Object { $_ -is [string] -and $_ -cmatch '^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$' }) }
  foreach ($k in 'ok_ended', 'taken', 'verified') {
    if ($raw) { $state[$k] = Read-Time (Get-Field $raw $k) }
  }
  $state
}

function Test-Stale($Config, $Held) {
  if (-not $Held.Count) { Add-Problem STALE 'there is no good copy here'; return }
  $newest = (Get-SortedNames $Held.Keys)[-1]
  $age = ((Get-UtcNow) - (Get-NameUtc (Get-NameTime $Config.database $newest))).TotalDays
  # A date in the future would hide for as long that nothing new arrives: this clock was wrong, now or when the file was taken.
  if ($age -lt -1) { Add-Problem STALE "the newest copy has a date in the future, $newest`: compare this computer's clock with the real time" }
  if ($age -gt $Config.max_age_days) { Add-Problem STALE ('the newest copy is {0:N1} days old: {1}' -f $age, $newest) }
}

function Invoke-Fetch($Config, [int] $AcceptNew, [int] $AllowDelete, [switch] $VerifyOnly) {
  $root = $Config.destination
  $state = Read-State $root
  $held = Get-Held $Config
  Clear-Incoming
  Complete-Deletions $Config
  $tests = Get-Tests $Config
  if (-not $VerifyOnly) {
    try { Receive-New $Config $held $state $AcceptNew $tests.Proved } catch { Add-Problem (Get-FailureCode $_) $_.Exception.Message }
  }
  $now = Get-UtcNow
  $due = $VerifyOnly -or -not $state.verified -or $state.verified -gt $now -or ($now - $state.verified).TotalDays -ge $Config.verify_every_days
  $newest = ''
  if ($due) {
    Test-Held $Config $held (Get-SortedNames $held.Keys)
    $state.verified = $now
    Write-Log "all kept files were read again: $($held.Count) good"
    if ($held.Count) { $newest = (Get-SortedNames $held.Keys)[-1] }
  } else {
    while ($held.Count -and -not $newest) {
      $candidate = (Get-SortedNames $held.Keys)[-1]
      Test-Held $Config $held @($candidate)
      if ($held.ContainsKey($candidate)) { $newest = $candidate }
    }
  }
  # Deleting waits until nothing is wrong.
  if (-not $VerifyOnly -and $newest -and -not $script:Problems.Count) { Remove-Expired $Config $held $newest $tests $AllowDelete }
  Test-Stale $Config $held
  if (-not $VerifyOnly -and -not $script:Problems.Count) { $state.ok_ended = Get-UtcNow }
  Test-TestAge $Config $tests
  $record = [ordered]@{ ended = (Get-UtcNow).ToString('yyyy-MM-ddTHH:mm:ssZ') }
  foreach ($k in 'ok_ended', 'taken', 'verified') { $record[$k] = $(if ($state[$k]) { $state[$k].ToString('yyyy-MM-ddTHH:mm:ssZ') } else { $null }) }
  $record.recent = @($state.recent); $record.reported = @($state.reported)
  $record.files = $held.Count; $record.newest = $newest; $record.problems = @($script:Problems | ForEach-Object { $_[0] })
  Write-Json (Join-Path $root 'state') 'run.json' $record -Replace
  Write-Log "ended: $($script:Fetched) new, $($held.Count) kept, newest $newest, $($script:Problems.Count) problems"
}

function Test-RunActive([string] $Root) {
  try { (New-Object IO.FileStream((Join-Path $Root 'state\lock'), [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)).Dispose(); $false }
  catch [IO.FileNotFoundException] { $false }
  catch [IO.IOException] { $true }
}

# Reads only. Another account may run it that cannot write here.
function Invoke-Status($Config) {
  $root = $Config.destination
  $active = Test-RunActive $root
  $held = Get-Held $Config -ReadOnly
  if ($active) { Write-Log 'a run is active' }
  else {
    foreach ($path in [IO.Directory]::GetFiles((Join-Path $root 'files'))) {
      $leaf = [IO.Path]::GetFileName($path)
      if (-not $held.ContainsKey($leaf) -and (Get-NameTime $Config.database $leaf)) { Add-Problem DAMAGED "$leaf has no valid receipt yet" }
    }
  }
  Test-Stale $Config $held
  $tests = Get-Tests $Config
  Test-TestAge $Config $tests
  $raw = $null
  try { $raw = [IO.File]::ReadAllText((Join-Path $root 'state\run.json')) | ConvertFrom-Json } catch { $raw = $null }
  $ended = Read-Time (Get-Field $raw 'ended')
  $now = Get-UtcNow
  if (-not $ended -or $ended -gt $now.AddDays(1) -or ($now - $ended).TotalDays -gt $Config.max_age_days) {
    Add-Problem RUN_FAILED "no run ended in the last $($Config.max_age_days) days"
  } else {
    $bad = @($raw.problems | Where-Object { $_ -and $script:Quiet -notcontains $_ -and @('STALE', 'TEST_DUE', 'KEY_DUE', 'UNUSABLE') -notcontains $_ })
    if ($bad.Count) { Add-Problem RUN_FAILED "the last run reported $(($bad | Select-Object -Unique) -join ', '); see state\fetch.log" }
  }
  $names = Get-SortedNames $held.Keys
  Write-Log "$($held.Count) files$(if ($held.Count) { ", $($names[0]) to $($names[-1])" })"
  if ($script:Reminder) { Write-Log $script:Reminder }
  Write-Log "last run without a problem: $(Get-Field $raw 'ok_ended'); last file that passed a decryption test: $($tests.Name)"
}

# A computer that was off or asleep starts the fetch and the watch together. The watch waits for the fetch, up to half an hour, or it
# would complain about a copy that is just being made. When the fetch does not run at all, it goes on and reports that.
function Wait-ForFetch($Config) {
  foreach ($i in 1..60) {
    $ended = $null
    try { $ended = Read-Time (Get-Field ([IO.File]::ReadAllText((Join-Path $Config.destination 'state\run.json')) | ConvertFrom-Json) 'ended') } catch { $ended = $null }
    if ($ended -and -not (Test-RunActive $Config.destination) -and [Math]::Abs(((Get-UtcNow) - $ended).TotalHours) -lt 5) { return }
    Start-Pause 30
  }
}

function Start-Pause([int] $Seconds) { Start-Sleep -Seconds $Seconds }

# --------------------------------------------------------------------------------------------- the owner's decryption check
$script:KeyCopies = @('daily', 'first', 'second')

function Test-Elevated {
  (New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Read-Answer([string] $Question) { Read-Host $Question }

# UTF-8 bytes with a line feed, for gpg. The caller overwrites them.
function Read-Passphrase {
  $secure = Read-Host 'Passphrase of the recovery key' -AsSecureString
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $bytes = $script:Utf8.GetBytes([Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) + "`n"); , $bytes }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p); $secure.Dispose() }
}

# Lines as in production's *.dump.sha256 files, until an empty line. name of the dump -> SHA-256
function Read-ProductionSums($Config) {
  $sums = @{}
  while ($true) {
    $line = ([string](Read-Answer "Production's checksum lines, then an empty line")).Trim()
    if (-not $line) { return $sums }
    if ($line -cnotmatch "^([0-9a-f]{64}) [ *](?:\S*/)?($([regex]::Escape($Config.database))-\d{8}-\d{6}\.dump)$") { Stop-Archive CONFIG 'a line is not "<sha256>  <name>.dump"; nothing was checked' }
    if ($sums.ContainsKey($Matches[2]) -and $sums[$Matches[2]] -cne $Matches[1]) { Stop-Archive CONFIG 'two different checksums for one dump; nothing was checked' }
    $sums[$Matches[2]] = $Matches[1]
  }
}

# The gpg of Git for Windows wants /c/folder, another one C:/folder.
function Get-GpgPath($Config, [string] $Path) {
  $plain = $Path -replace '\\', '/'
  if ([IO.File]::Exists((Join-Path ([IO.Path]::GetDirectoryName($Config.gpg_path)) 'msys-2.0.dll'))) { "/$($plain.Substring(0, 1).ToLowerInvariant())$($plain.Substring(2))" } else { $plain }
}

# One gpg command. Its standard output is only hashed, never stored: @{ ExitCode; Stopped; Said; Bytes; Sha256; First; Read }
function Invoke-Gpg($Config, [string] $KeyHome, [string] $Arguments, [byte[]] $Secret, [long] $MaxBytes = 1MB, [int] $TimeoutSeconds = 120) {
  $info = New-Object Diagnostics.ProcessStartInfo
  $info.FileName = $Config.gpg_path
  $info.Arguments = "--homedir `"$(Get-GpgPath $Config $KeyHome)`" --no-options --batch --no-tty --status-fd 2 --pinentry-mode loopback --passphrase-fd 0 " +
    "--trust-model always --no-auto-key-retrieve --disable-dirmngr $Arguments"
  $info.WorkingDirectory = $KeyHome
  $info.UseShellExecute = $false; $info.CreateNoWindow = $true
  $info.RedirectStandardInput = $info.RedirectStandardOutput = $info.RedirectStandardError = $true
  $p = Start-Program $info
  $sha = [Security.Cryptography.SHA256]::Create()
  try {
    try { if ($Secret) { $p.StandardInput.BaseStream.Write($Secret, 0, $Secret.Length) }; $p.StandardInput.Close() } catch { Write-Verbose 'gpg closed its input early' }
    $streams = @($p.StandardOutput.BaseStream, $p.StandardError.BaseStream)
    $buffers = @((New-Object byte[] 1048576), (New-Object byte[] 65536))
    $reads = @($streams[0].ReadAsync($buffers[0], 0, 1048576), $streams[1].ReadAsync($buffers[1], 0, 65536))
    $said = New-Object IO.MemoryStream; $first = New-Object byte[] 5; $got = 0; $bytes = [long]0; $stopped = ''
    $clock = [Diagnostics.Stopwatch]::StartNew()
    while ($reads[0] -or $reads[1]) {
      $waiting = @($reads | Where-Object { $_ })
      [void][Threading.Tasks.Task]::WaitAny([Threading.Tasks.Task[]]$waiting, 200)
      foreach ($i in 0, 1) {
        if (-not $reads[$i] -or -not $reads[$i].IsCompleted) { continue }
        $n = $reads[$i].Result
        if ($n -eq 0) { $reads[$i] = $null; continue }
        if ($i) { if ($said.Length -lt 262144) { $said.Write($buffers[1], 0, $n) } }
        else {
          $take = [Math]::Min(5 - $got, $n); if ($take -gt 0) { [Array]::Copy($buffers[0], 0, $first, $got, $take); $got += $take }
          [void]$sha.TransformBlock($buffers[0], 0, $n, $null, 0); $bytes += $n
        }
        $reads[$i] = $streams[$i].ReadAsync($buffers[$i], 0, $buffers[$i].Length)
      }
      if ($clock.Elapsed.TotalSeconds -gt $TimeoutSeconds) { $stopped = 'time limit' } elseif ($bytes -gt $MaxBytes) { $stopped = 'more data than a dump can have' }
      if ($stopped) { break }
    }
    if (-not $stopped -and -not $p.WaitForExit(30000)) { $stopped = 'time limit' }
    if ($stopped -and -not $p.HasExited) { $p.Kill(); [void]$p.WaitForExit(10000) }
    [void]$sha.TransformFinalBlock((New-Object byte[] 0), 0, 0)
    @{ ExitCode = $p.ExitCode; Stopped = $stopped; Said = $script:Utf8.GetString($said.ToArray()); Bytes = $bytes; First = [Text.Encoding]::ASCII.GetString($first)
      Sha256 = ([BitConverter]::ToString($sha.Hash) -replace '-', '').ToLowerInvariant() }
  } finally {
    if (-not $p.HasExited) { $p.Kill(); [void]$p.WaitForExit(10000) }
    $p.Dispose(); $sha.Dispose()
  }
}

# A keyring of its own for this check, closed to everybody but administrators, with the one key in it. Refuses before any file is looked at
# when the key file, its key or the passphrase is not right: from then on a failure is the fault of the file.
function New-KeyHome($Config, [string] $KeyFile, [byte[]] $Secret) {
  $keyHome = Join-Path ([IO.Path]::GetTempPath()) "afldb-check-$($script:Tag)"
  # gpg puts sockets there, whose path may have 107 characters; without this check it would look like a bad key file.
  if ($keyHome.Length -gt 85) { Stop-Archive CONFIG 'the path of the temporary folder is too long for gpg: set TMP and TEMP to a short one in this console' }
  $acl = New-Object Security.AccessControl.DirectorySecurity
  $acl.SetAccessRuleProtection($true, $false)
  foreach ($sid in Get-KeyHomeAccounts) {
    $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule((New-Object Security.Principal.SecurityIdentifier $sid), 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow')))
  }
  [void][IO.Directory]::CreateDirectory($keyHome, $acl)
  $script:KeyHome = $keyHome
  $r = Invoke-Gpg $Config $keyHome "--import `"$(Get-GpgPath $Config $KeyFile)`"" $Secret
  if ($r.ExitCode -ne 0 -or $r.Said -notmatch '\[GNUPG:\] IMPORT_OK 17 ') { Stop-Archive CONFIG 'the key file cannot be read or holds no private key; nothing was checked' }
  $probe = Join-Path $keyHome 'probe'
  [IO.File]::WriteAllText($probe, $script:Tag, $script:Utf8)
  $probePath = Get-GpgPath $Config $probe
  $r = Invoke-Gpg $Config $keyHome "--recipient $($Config.encryption_key_id)! --output `"$probePath.gpg`" --encrypt `"$probePath`"" $Secret
  if ($r.ExitCode -ne 0) { Stop-Archive CONFIG 'the key file does not hold the key of encryption_key_id; nothing was checked' }
  $r = Invoke-Gpg $Config $keyHome "--output - --decrypt `"$probePath.gpg`"" $Secret
  if ($r.ExitCode -ne 0 -or $r.Sha256 -cne (Get-FileFacts $probe).Sha256) { Stop-Archive CONFIG 'the key does not open what is encrypted to it: wrong passphrase, or a damaged copy of the key. Nothing was checked' }
}

# SYSTEM and Administrators: programs of the daily account cannot read the key, although this console belongs to the same person.
function Get-KeyHomeAccounts { 'S-1-5-18', 'S-1-5-32-544' }

# The key in there is still protected by its passphrase. Files first, then the empty folders, never through a link.
function Remove-KeyHome($Config) {
  $keyHome = $script:KeyHome
  $script:KeyHome = ''
  if (-not $keyHome -or -not [IO.Directory]::Exists($keyHome)) { return }
  try {
    # Ends the gpg-agent of this keyring only.
    $end = New-Object Diagnostics.ProcessStartInfo((Join-Path ([IO.Path]::GetDirectoryName($Config.gpg_path)) 'gpgconf.exe'), "--homedir `"$(Get-GpgPath $Config $keyHome)`" --kill all")
    $end.UseShellExecute = $false; $end.CreateNoWindow = $true
    $p = [Diagnostics.Process]::Start($end); try { if (-not $p.WaitForExit(20000)) { $p.Kill() } } finally { $p.Dispose() }
  } catch { Write-Log 'the key agent could not be asked to end' }
  foreach ($try in 1..20) {
    try {
      $folders = @([IO.Directory]::GetDirectories($keyHome) | Where-Object { -not (Test-Reparse $_) }) + $keyHome
      foreach ($folder in $folders) {
        foreach ($path in [IO.Directory]::GetFiles($folder)) { [IO.File]::Delete($path) }
        [IO.Directory]::Delete($folder)
      }
      return
    } catch { Start-Sleep -Milliseconds 250 }
  }
  Add-Problem INTERNAL "the temporary keyring could not be removed: delete the folder $([IO.Path]::GetFileName($keyHome)) in the temporary folder by hand"
}

function Invoke-Check($Config) {
  $root = $Config.destination
  if (-not (Test-Elevated)) { Stop-Archive CONFIG 'the check needs an administrator console' }
  if (-not [IO.File]::Exists($Config.gpg_path)) { Stop-Archive CONFIG 'gpg_path is not an existing file' }
  $held = Get-Held $Config
  $tests = Get-Tests $Config
  # The verdict of the last check is replaced by this one.
  foreach ($old in @($script:Problems | Where-Object { $_[0] -ceq 'UNUSABLE' })) { $script:Problems.Remove($old) }
  if (-not $held.Count) { Stop-Archive STALE 'there is no copy here to check' }
  $newest = (Get-SortedNames $held.Keys)[-1]
  $names = @(Get-SortedNames $held.Keys | ForEach-Object { $_ } | Where-Object { [string]::CompareOrdinal($_, $tests.Name) -gt 0 -or $_ -ceq $newest })
  Write-Log "to open: $($names.Count) files, $($names[0]) to $($names[-1])"
  $copy = ([string](Read-Answer "Which copy of the recovery key is this: $($script:KeyCopies -join ', ')")).Trim()
  if ($script:KeyCopies -cnotcontains $copy) { Stop-Archive CONFIG "answer one of: $($script:KeyCopies -join ', ')" }
  $keyFile = ([string](Read-Answer 'Full path of its file')).Trim().Trim('"')
  if ($keyFile -notmatch '^[A-Za-z]:\\[^"%<>|?*:]+$' -or -not [IO.File]::Exists($keyFile)) { Stop-Archive CONFIG 'no such key file' }
  $sums = Read-ProductionSums $Config
  if (-not $sums.Count) { Write-Log 'without checksums of production nothing will count as proved' }
  $opened = 0; $unusable = @(); $secret = [byte[]]@()
  try {
    $secret = Read-Passphrase
    New-KeyHome $Config $keyFile $secret
    Test-Held $Config $held $names
    foreach ($name in $names) {
      if (-not $held.ContainsKey($name)) { continue }  # damaged on this disk: reported, and not the fault of the server
      $plainName = $name.Substring(0, $name.Length - 4)
      # The dump is compressed already: decrypted it has about the size of the file.
      $limit = [long]$held[$name].bytes * 2 + 1MB
      $r = Invoke-Gpg $Config $script:KeyHome "--max-output $($limit + 1MB) --output - --decrypt `"$(Get-GpgPath $Config (Join-Path $root "files\$name"))`"" $secret $limit 900
      $wrong = ''
      if ($r.Stopped) { $wrong = "stopped: $($r.Stopped)" }
      elseif ($r.ExitCode -ne 0 -or $r.Said -notmatch '\[GNUPG:\] DECRYPTION_OKAY') { $wrong = 'your key does not open it' }
      elseif ($r.First -cne 'PGDMP') { $wrong = 'it opens, but holds no database dump' }
      else {
        $same = @($tests.Plain.Keys | Where-Object { $_ -cne $name -and $tests.Plain[$_] -ceq $r.Sha256 })
        if ($sums.ContainsKey($plainName) -and $sums[$plainName] -cne $r.Sha256) { $wrong = 'it opens, but is NOT the dump that production has' }
        elseif ($same.Count) { $wrong = "it holds the same dump as $($same[0]): an old backup under a new name" }
        elseif ($tests.Plain.ContainsKey($name) -and $tests.Plain[$name] -cne $r.Sha256) { $wrong = 'it opens, but gives another dump than in an earlier test' }
      }
      if ($wrong) { $unusable += $name; Write-Log "UNUSABLE ${name}: $wrong"; continue }
      $opened++
      $known = $tests.Plain.ContainsKey($name)
      $tests.Plain[$name] = $r.Sha256
      if ($sums.ContainsKey($plainName) -and -not $tests.Proved.ContainsKey($name)) { Write-TestRecord $root $name $held[$name].sha256 $r.Sha256 $true; $tests.Proved[$name] = $true }
      elseif (-not $known) { Write-TestRecord $root $name $held[$name].sha256 $r.Sha256 $false }
    }
    Write-Record $root "check-$($script:Tag).json" ([ordered]@{ format = 'afldb-check/1'; ended = (Get-UtcNow).ToString('yyyy-MM-ddTHH:mm:ssZ'); key_copy = $copy; opened = $opened; unusable = @($unusable) })
  } finally {
    [Array]::Clear($secret, 0, $secret.Length)
    Remove-KeyHome $Config
  }
  $tests = Get-Tests $Config
  # The newest file, and every other one of the days for which production's lines were given, must now be proved. A renamed file, or a
  # line that was left out, is no success.
  $from = if ($sums.Count) { (Get-SortedNames $sums.Keys)[0] } else { '' }
  $open = @($names | Where-Object { $held.ContainsKey($_) -and -not $tests.Proved.ContainsKey($_) -and $unusable -cnotcontains $_ -and
      ($_ -ceq $newest -or ($from -and [string]::CompareOrdinal($_, $from) -gt 0)) })
  if ($open.Count) {
    Add-Problem NOT_PROVED "the key opens $($open -join ', '), but no line of production has the name: not proved. Were all lines given? If production has no such dump, treat the server as suspect"
  }
  # Older than the last proved one: no later check opens these. Production may not have their lines any more, so this is no failure.
  $left = @($names | Where-Object { $held.ContainsKey($_) -and -not $tests.Proved.ContainsKey($_) -and $unusable -cnotcontains $_ -and [string]::CompareOrdinal($_, $tests.Name) -lt 0 })
  foreach ($name in $left) { Write-Log "opened, NOT PROVED, and no later check opens it: $name, encrypted $($held[$name].sha256), dump $($tests.Plain[$name]). With production's checksum: RecordTest" }
  Test-Stale $Config $held
  Test-TestAge $Config $tests
  Write-Log "check ended: $opened of $($names.Count) opened, $($unusable.Count) unusable; $($left.Count) opened but not proved, and no later check opens them; the newest file proved good is $(if ($tests.Name) { $tests.Name } else { '(none)' })"
}

# --------------------------------------------------------------------------------------------- the alarm
# The variable as Windows keeps it for the account and for the computer.
function Get-StoredMark { 'User', 'Machine' | ForEach-Object { [Environment]::GetEnvironmentVariable('AFLDB_TEST_RUN', $_) } }

# The first line of both routes. A test or a trial from a console reaches nobody: it lacks -Operational, or has AFLDB_TEST_RUN
# (tests/test-run.ts). The refusal is a failed alarm: a line in the log and exit code 4. A mark that Windows itself keeps is a mistake,
# not a test, and does not silence the tasks.
function Assert-RealChannel {
  $mark = [Environment]::GetEnvironmentVariable('AFLDB_TEST_RUN')
  if ($mark -and @(Get-StoredMark) -cnotcontains $mark) { throw 'refused: AFLDB_TEST_RUN is set, and a test run sends no real alarm' }
  if (-not $script:Operational) { throw 'refused: the program was not started with -Operational' }
}

function Send-EventLogAlarm([string] $Text) {
  Assert-RealChannel
  # 'AFLDB-Archive' exists after the setup step that needs an administrator; the 'Application' source always does.
  $source = if (Test-Path 'HKLM:\SYSTEM\CurrentControlSet\Services\EventLog\Application\AFLDB-Archive') { 'AFLDB-Archive' } else { 'Application' }
  [Diagnostics.EventLog]::WriteEntry($source, $Text, [Diagnostics.EventLogEntryType]::Error, 352)
}

function New-ToastXml([string] $Text, [string] $Title = 'AFLDB backup copy: problem') {
  $body = [Security.SecurityElement]::Escape((Format-Safe $Text 250))
  "<toast scenario=`"reminder`"><visual><binding template=`"ToastGeneric`"><text>$Title</text><text>$body</text></binding></visual>" +
  '<actions><action activationType="system" arguments="dismiss" content="Dismiss"/></actions></toast>'
}

function Send-Toast([string] $Text, [string] $Title = 'AFLDB backup copy: problem') {
  Assert-RealChannel
  $null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  $null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom, ContentType = WindowsRuntime]
  $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
  $xml.LoadXml((New-ToastXml $Text $Title))
  $app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show((New-Object Windows.UI.Notifications.ToastNotification($xml)))
}

# $false when a route failed. The fetch may run in an account nobody is signed in to, where a notification cannot be shown: it uses the
# event log, and Watch, in the owner's session, uses both.
function Send-Alarm([string] $Text, [bool] $Toast) {
  $ok = $true
  try { Send-EventLogAlarm $Text } catch { $ok = $false; Write-Log "the event log refused the alarm: $($_.Exception.Message)" }
  if ($Toast) { try { Send-Toast $Text } catch { $ok = $false; Write-Log "the notification failed: $($_.Exception.Message)" } }
  $ok
}

function Get-TaskArguments { Get-ScheduledTask -TaskName 'AFLDB archive *' -ErrorAction SilentlyContinue | ForEach-Object { "$($_.TaskName): $($_.Actions[0].Arguments)" } }

# A Fetch or Watch that could raise no alarm does nothing and fails, also when all is well. The log is the one of the archive, when that can be found.
function Deny-Unattended([string] $Mode, [string] $ConfigPath) {
  try { $c = Read-Config $ConfigPath; Assert-LocalDisk $c.destination; Assert-Destination $c; $script:LogFile = Join-Path $c.destination 'state\fetch.log' } catch { $script:LogFile = $null }
  Write-Log "refused: $Mode needs -Operational, without it no alarm could be raised. Nothing was done. Register the task again from its file"
  $script:Exit.ALARM_FAILED
}

# --------------------------------------------------------------------------------------------- entry
function Invoke-Main([string] $Mode, [string] $ConfigPath, [int] $AcceptNew, $Tested = @{}, [int] $AllowDelete = 0) {
  $script:Problems = New-Object Collections.ArrayList
  $script:Fetched = 0
  $script:Reminder = ''
  $script:KeyHome = ''
  $script:LogFile = $null
  $script:Tag = '{0}-{1}' -f (Get-UtcNow).ToString('yyyyMMddTHHmmssZ'), $PID
  $lock = $null
  try {
    if ($Mode -eq 'TestAlarm') {
      $sent = Send-Alarm 'This is a test. Nothing is wrong.' $true
      if ($sent) { Write-Log 'test alarm sent by both routes; check that you saw it' }
      $tasks = @(Get-TaskArguments); $mute = @($tasks | Where-Object { $_ -notmatch '\s-Operational(\s|$)' })
      Write-Log "$($tasks.Count) AFLDB archive tasks looked at"
      foreach ($task in $mute) { Write-Log "a task without -Operational does nothing and raises no alarm; register it again from its file: $task" }
      # Before the tasks are registered a missing one is right; after the first decryption check the installation has them.
      $missing = @('fetch', 'watch' | Where-Object { $n = $_; -not @($tasks | Where-Object { $_ -like "AFLDB archive ${n}: *" }).Count })
      $complete = $false
      if ($missing.Count) {
        Write-Log "WARNING: no task here for: $($missing -join ', '). Right only before the tasks are registered, or in a console that may not see them"
        try { $complete = [bool]@([IO.Directory]::GetFiles((Join-Path (Read-Config $ConfigPath).destination 'tests'), '*.json')).Count } catch { $complete = $false }
      }
      if ($sent -and -not $mute.Count -and -not $complete) { return 0 }
      return $script:Exit.ALARM_FAILED
    }
    $config = Read-Config $ConfigPath
    Assert-LocalDisk $config.destination
    $script:Incoming = Join-Path $config.destination 'incoming'
    if ($Mode -eq 'Initialize') { $null = Initialize-Destination $config; return 0 }
    Assert-Destination $config
    if (@('Status', 'Watch') -contains $Mode) {
      if ($Mode -eq 'Watch') { Wait-ForFetch $config }
      $null = Invoke-Status $config
    }
    else {
      $lock = Open-Lock $config.destination
      $script:LogFile = Join-Path $config.destination 'state\fetch.log'
      if ($Mode -eq 'RecordTest') { $null = Add-TestRecord $config $Tested; return 0 }
      if ($Mode -eq 'Check') { $null = Invoke-Check $config }
      else {
        $null = Invoke-Fetch $config $AcceptNew $AllowDelete -VerifyOnly:($Mode -eq 'Verify')
      }
    }
  } catch {
    Add-Problem (Get-FailureCode $_) $_.Exception.Message
  } finally {
    if ($lock) { $lock.Dispose() }
  }
  if (-not $script:Problems.Count) {
    # Not an alarm: a request, once a day, in the session of the owner only.
    if ($Mode -eq 'Watch' -and $script:Reminder) {
      try { Send-Toast $script:Reminder 'AFLDB backup copy: check due' } catch { Write-Log "the notification failed: $($_.Exception.Message)"; return $script:Exit.ALARM_FAILED }
    }
    return 0
  }
  $codes = @($script:Problems | ForEach-Object { $_[0] })
  $result = @($script:Priority | Where-Object { $codes -contains $_ })[0]
  # The other modes are run by a person, who reads the answer.
  if (@('Fetch', 'Verify', 'Watch') -contains $Mode -and @($codes | Where-Object { $script:Quiet -notcontains $_ }).Count) {
    $text = (@($script:Problems | Where-Object { $_[0] -ceq $result }) + @($script:Problems | Where-Object { $_[0] -cne $result }) |
        ForEach-Object { "$($_[0]): $($_[1])" }) -join '; '
    if (-not (Send-Alarm (Format-Safe $text 1500) ($Mode -eq 'Watch'))) { return $script:Exit.ALARM_FAILED }
  }
  $script:Exit[$result]
}

if ($MyInvocation.InvocationName -ne '.') {
  if ($PSCmdlet.ParameterSetName -eq 'Hash') {
    try { $g = Get-AfldbGateHash $HashForGate; Write-Output "$($g.Sha256)  $($g.Name)"; exit 0 }
    catch { [Console]::Error.WriteLine("HashForGate: $($_.Exception.Message)"); exit $script:Exit[(Get-FailureCode $_)] }
  }
  if (@('Fetch', 'Watch') -contains $Mode -and -not $Operational) { exit (Deny-Unattended $Mode $ConfigPath) }
  $tested = @{ File = $TestedFile; Sha256 = $TestedSha256; Decrypted = $DecryptedSha256; Production = $ProductionSha256 }
  exit (Invoke-Main $Mode $ConfigPath $AcceptNew $tested $AllowDelete)
}
