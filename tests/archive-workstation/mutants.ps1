<#
AFLDB-ISSUE-352: removes each protection of afldb-archive-fetch.ps1 in turn, in a temporary copy; harness.ps1 must then fail.
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/archive-workstation/mutants.ps1 [-Jobs 4] [-Only REGEX, by title]
Exit: 0 every mutant was noticed, 1 one survived, 2 a mutant no longer fits the source.
#>
param([int] $Jobs = 4, [string] $Only = '')
$ErrorActionPreference = 'Stop'
$source = [IO.File]::ReadAllText((Resolve-Path (Join-Path $PSScriptRoot '..\..\tools\maintenance\archive-workstation\afldb-archive-fetch.ps1')).Path)
$mutants = @(
  @('size not compared', 'if ($facts.Bytes -ne $Size)', 'if ($false)', 'equivalent'),
  @('checksum not compared', 'if ($facts.Sha256 -cne $Sum)', 'if ($false)'),
  @('sftp failure ignored', 'if ($Result.ExitCode -eq 0) { return }', 'return'),
  @('content not checked for encryption', 'if (-not (Test-Encrypted $facts)) { Stop-Archive UNENCRYPTED', 'if ($false) { Stop-Archive UNENCRYPTED'),
  @('plain name not reported', "if (`$name -match '\.dump(\.sha256)?`$') { 'UNENCRYPTED' }", "if (`$false) { 'UNENCRYPTED' }"),
  @('changed file not noticed', 'if ($known -and ((', 'if ($false -and (('),
  @('changed size not noticed', ' -or ($listed -and $offer.Files[$name] -ne $known.bytes)', ''),
  @('quarantined hash forgotten', "foreach (`$folder in 'quarantine', 'deleted')", "foreach (`$folder in , 'deleted')"),
  @('tested file not preferred', 'elseif ($Proved.ContainsKey($name) -and', 'elseif ($false -and'),
  @('uncompared test is proof', "if (`$compared -cne 'production') { continue }", ''),
  @('other dump than production recorded', 'if ($production -and $production -cne $plain)', 'if ($false)'),
  @('second file alarms for ever', 'if ($State.reported -ccontains $name)', 'if ($false)'),
  @('no burst limit', 'if ($new.Count -gt $allowed)', 'if ($false)'),
  @('absence not capped', '[Math]::Min($Config.max_absence_days, $days)', '$days'),
  @('files of the same day not counted', '* $Config.max_new_per_day - $State.recent.Count)', '* $Config.max_new_per_day)'),
  @('future dates accepted', '(Get-UtcNow).AddMinutes(10))', '(Get-UtcNow).AddYears(99))'),
  @('older dates may displace', 'if (-not $after.ContainsKey($kept)) { return $false }', ''),
  @('receipt before the check', '    Sync-File $path
    $facts = Get-FileFacts $path', '    Sync-File $path
    $facts = Get-FileFacts $path
    $null = Write-Receipt $Config $Name $facts'),
  @('file counts without a receipt', "Add-Problem DAMAGED `"`$name has no receipt and does not match the server`"
      Move-ToQuarantine `$Config `$name", '$Held[$name] = Write-Receipt $Config $name $facts'),
  @('partial file left', 'if ([IO.File]::Exists($path)) { [IO.File]::Delete($path) }', ''),
  @('another key not noticed', 'if ((Get-Recipients $path) -cnotcontains $Config.encryption_key_id)', 'if ($false)'),
  @('check without an administrator', 'if (-not (Test-Elevated))', 'if ($false)'),
  @('check does not test the key first', 'if ($r.ExitCode -ne 0 -or $r.Sha256 -cne (Get-FileFacts $probe).Sha256)', 'if ($false)'),
  @('check accepts what does not open', "elseif (`$r.ExitCode -ne 0 -or `$r.Said -notmatch '\[GNUPG:\] DECRYPTION_OKAY')", 'elseif ($false)'),
  @('check accepts any content', "elseif (`$r.First -cne 'PGDMP')", 'elseif ($false)'),
  @('check ignores production', 'if ($sums.ContainsKey($plainName) -and $sums[$plainName] -cne $r.Sha256)', 'if ($false)'),
  @('check ignores an old dump under a new name', 'elseif ($same.Count)', 'elseif ($false)'),
  @('check opens the newest only', "[string]::CompareOrdinal(`$_, `$tests.Name) -gt 0 -or `$_ -ceq `$newest", '$_ -ceq $newest'),
  @('check without a size limit', "elseif (`$bytes -gt `$MaxBytes) { `$stopped", 'elseif ($false) { $stopped'),
  @('opened counts as proved', '$held[$name].sha256 $r.Sha256 $false }', '$held[$name].sha256 $r.Sha256 $true }'),
  @('unusable files forgotten', 'if ($result.Check -and $result.Check.Unusable.Count)', 'if ($false)'),
  @('keyring open to others', '$acl.SetAccessRuleProtection($true, $false)', '$acl.SetAccessRuleProtection($false, $true)', 'equivalent'),  # created with a list of its own it inherits nothing
  @('keyring with the usual rights', '[void][IO.Directory]::CreateDirectory($keyHome, $acl)', '[void][IO.Directory]::CreateDirectory($keyHome)'),
  @('no check of the path for gpg', 'if ($keyHome.Length -gt 85)', 'if ($false)'),
  @('keyring stays', "    Remove-KeyHome `$Config
  }
  `$tests", "  }
  `$tests"),
  @('no request on the third day', 'if ($asked -ge $Config.check_every_days)', 'if ($false)'),
  @('request by the hour', '((Get-MelbourneDate (Get-UtcNow)) - (Get-MelbourneDate $since)).Days', '[Math]::Floor($days)'),
  @('a byte order mark before the input', 'if ([Console]::InputEncoding.GetPreamble().Length) { [Console]::InputEncoding = $script:Utf8 }', ''),
  @('sftp gets a byte order mark', "`$p = Start-Program `$info`n  `$stopped", "`$p = [Diagnostics.Process]::Start(`$info)`n  `$stopped"),
  @('gpg gets a byte order mark', "`$p = Start-Program `$info`n  `$sha", "`$p = [Diagnostics.Process]::Start(`$info)`n  `$sha"),
  @('a gap is judged by the plain rule', '$after = Get-Keepers $Config', '$after = Get-Retained $Config'),
  @('files left unproved are not counted', '$unusable -cnotcontains $_ -and [string]::CompareOrdinal($_, $tests.Name) -lt 0 })', '$false })'),
  @('unproven files displace proved ones', 'foreach ($name in (Get-Retained $Config @($Names | Where-Object { $Proved.ContainsKey($_) }) $Proved).Keys) { $keep[$name] = $true }', ''),
  @('no limit for unproven files', 'if ($unproven + $offer.Files[$name] -gt $Config.max_unproven_gib * 1GB)', 'if ($false)'),
  @('unproved newest file is a success', 'if ($open.Count) {', 'if ($false) {'),
  @('only the newest must be proved', "(`$_ -ceq `$newest -or (`$from -and [string]::CompareOrdinal(`$_, `$from) -gt 0))", '$_ -ceq $newest'),
  @('check does not read the files again', "    Test-Held `$Config `$held `$names
    foreach", '    foreach'),
  @('check forgets earlier tests', 'elseif ($tests.Plain.ContainsKey($name) -and $tests.Plain[$name] -cne $r.Sha256)', 'elseif ($false)'),
  @('passphrase stays in memory', '[Array]::Clear($secret, 0, $secret.Length)', ''),
  @('test from the future is enough', ' -or $days -lt -1) {', ') {'),
  @('file from the future hides silence', 'if ($age -lt -1)', 'if ($false)'),
  @('stored copies never due', '-gt $Config.max_key_copy_age_days)', '-gt 99999)'),
  @('sleep counts as transfer time', 'if ($gap -gt 30)', 'if ($false)'),
  @('watch does not wait', "if (`$Mode -eq 'Watch') { Wait-ForFetch `$config }", ''),
  @('no lock', "[IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None) }
  catch", "[IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::ReadWrite) }
  catch"),
  @('no free-space reserve', 'if ((Get-FreeBytes $root) - $Size -lt', 'if (0 - $Size -gt'),
  @('no total limit', 'if ((Get-ManagedBytes $root) + $Size -gt', 'if (0 - $Size -gt'),
  @('no file limit', 'if ($Size -gt $Config.max_dump_mib * 1MB)', 'if ($false)'),
  @('drive type not checked', "if (`$facts.Type -ne 'Fixed')", 'if ($false)', 'equivalent'),
  @('bus not checked', "if (@('NVMe', 'SATA', 'SAS', 'ATA', 'RAID') -notcontains `$facts.Bus)", 'if ($false)'),
  @('filesystem not checked', "if (`$facts.Format -ne 'NTFS')", 'if ($false)'),
  @('path links not checked', "if (Test-Reparse `$part) { Stop-Archive", "if (`$false) { Stop-Archive"),
  @('folder links not checked', 'if (-not [IO.Directory]::Exists($p) -or (Test-Reparse $p))', 'if ($false)'),
  @('marker not needed', "if (-not [IO.File]::Exists(`$marker) -or (Test-Reparse `$marker))", 'if ($false)', 'equivalent'),
  @('marker content not checked', "if ((Get-Field `$m 'format') -cne 'afldb-archive-workstation/1' -or (Get-Field `$m 'database') -cne `$Config.database)", 'if ($false)'),
  @('initialize a used folder', ' -or ([IO.Directory]::Exists($root) -and @([IO.Directory]::GetFileSystemEntries($root)).Count)', ''),
  @('incoming cleaned without looking', '-cmatch $script:TempPattern -and [IO.File]::Exists($path) -and -not (Test-Reparse $path))', '-cmatch $script:TempPattern)'),
  @('no hold file', "if ([IO.File]::Exists((Join-Path `$root 'HOLD')))", 'if ($false)'),
  @('no deletion limit', 'if ($expired.Count -gt [Math]::Max(45, $AllowDelete))', 'if ($false)'),
  @('retention despite problems', '$newest -and -not $script:Problems.Count) { Remove-Expired', '$newest) { Remove-Expired'),
  @('newest not protected', ' -and $_ -cne $NewestVerified -and', ' -and'),
  @('tested file not protected', ' -and $_ -cne $tested })', ' })'),
  @('rename may overwrite', '{ 9 } else { 8 }', '{ 9 } else { 9 }'),
  @('destination not checked before the rename', "    Assert-Destination `$Config
    Move-Durable `$path", '    Move-Durable $path'),
  @('host key alarm quiet', "`$script:Quiet = @('NO_CONNECTION',", "`$script:Quiet = @('HOST_KEY', 'NO_CONNECTION',"),
  @('refused login quiet', "`$script:Quiet = @('NO_CONNECTION',", "`$script:Quiet = @('REFUSED_LOGIN', 'NO_CONNECTION',"),
  @('failed command is no connection', 'if ($Result.ExitCode -ne 255)', 'if ($false)'),
  @('full disk is a bad source', "{ 'DISK_IO' } else { 'SOURCE_INVALID' }", "{ 'SOURCE_INVALID' } else { 'SOURCE_INVALID' }"),
  @('permission by hand has no limit', '[Math]::Max(45, $AllowDelete)', '$(if ($AllowDelete) { 100000 } else { 45 })'),
  @('repeated record is a new test', '-or $time -lt $first[$name])', '-or $time -gt $first[$name])'),
  @('old proved file is enough', '.TotalDays -gt $limit)', '.TotalDays -gt 9999)'),
  @('newest not read again', 'Test-Held $Config $held @($candidate)', ''),
  @('damage not noticed', '$good = ($f.Sha256 -ceq $Held[$name].sha256 -and', '$good = ($true -and'),
  @('no weekly check', ' -or ($now - $state.verified).TotalDays -ge $Config.verify_every_days', ''),
  @('interrupted deletion not finished', "  Complete-Deletions `$Config`n", ''),
  @('age not checked', 'if ($age -gt $Config.max_age_days)', 'if ($false)'),
  @('empty archive accepted', "if (-not `$Held.Count) { Add-Problem STALE 'there is no good copy here'; return }", 'if (-not $Held.Count) { return }'),
  @('age not checked when the server is dead', "try { Receive-New `$Config `$held `$state `$AcceptNew `$tests.Proved } catch { Add-Problem (Get-FailureCode `$_) `$_.Exception.Message }",
    "try { Receive-New `$Config `$held `$state `$AcceptNew `$tests.Proved } catch { Add-Problem (Get-FailureCode `$_) `$_.Exception.Message; return }"),
  @('two files for one date', 'if ($dates.ContainsKey($date))', 'if ($false)'),
  @('back-dated names accepted', 'if ([string]::CompareOrdinal($name, $newest) -lt 0 -and -not $AcceptNew)', 'if ($false)'),
  @('deleted names forgotten', "foreach (`$folder in 'quarantine', 'deleted')", "foreach (`$folder in , 'quarantine')"),
  @('deletes without a test', 'if (-not $tested) { return }', "if (-not `$tested) { `$tested = 'z' }"),
  @('untested files count for retention', '[string]::CompareOrdinal($_, $tested) -le 0', '$true'),
  @('test of other bytes recorded', '$receipt.sha256 -cne $sha -or (Get-FileFacts', '$false -and (Get-FileFacts'),
  @('false test record believed', "if (-not `$receipt -or `$receipt.sha256 -cne (Get-Field `$record 'sha256'))", 'if ($false)'),
  @('overdue test not reported', 'if ($days -gt $Config.max_test_age_days -or $days -lt -1)', 'if ($false)'),
  @('watch ignores the last run', 'if ($bad.Count) { Add-Problem', 'if ($false) { Add-Problem'),
  @('watch ignores missing runs', '-or ($now - $ended).TotalDays -gt $Config.max_age_days)', ')'),
  @('watch ignores an active run', '$active = Test-RunActive $root', '$active = $false'),
  @('no alarm', "if (-not (Send-Alarm (Format-Safe `$text 1500) (`$Mode -eq 'Watch')))", 'if ($false)'),
  @('failed alarm hidden', 'catch { $ok = $false; Write-Log "the event log', 'catch { Write-Log "the event log'),
  @('one alarm route only', 'if ($Toast) { try { Send-Toast $Text } catch', 'if ($Toast) { try { } catch'),
  @('test mark ignored', 'if ($mark -and @(Get-StoredMark)', 'if ($false -and @(Get-StoredMark)'),
  @('stored mark silences', '-and @(Get-StoredMark) -cnotcontains $mark)', ')'),
  @('Fetch and Watch start without -Operational', "if (@('Fetch', 'Watch') -contains `$Mode -and -not `$Operational)", 'if ($false)'),
  @('Watch starts without -Operational', "if (@('Fetch', 'Watch') -contains `$Mode -and", "if (@(, 'Fetch') -contains `$Mode -and"),
  @('missing task is no failure', '-and -not $complete)', ')'),
  @('missing task not named', 'if ($missing.Count) {', 'if ($false) {'),
  @('refusal not in the log', "`$script:LogFile = Join-Path `$c.destination 'state\fetch.log' } catch", '} catch'),
  @('task without the switch not reported', 'if ($sent -and -not $mute.Count -and', 'if ($sent -and'),
  @('-Operational not needed', 'if (-not $script:Operational)', 'if ($false)'),
  @('trust on first use', "'StrictHostKeyChecking yes'", "'StrictHostKeyChecking accept-new'"),
  @('password allowed', "'PasswordAuthentication no'", "'PasswordAuthentication yes'"),
  @('host key error not recognised', "Stop-Archive HOST_KEY 'the server", "Stop-Archive NO_CONNECTION 'the server"),
  @('no size watch', "`$stopped = 'more data than announced'", "`$stopped = ''"),
  @('no time limit', "`$stopped = 'time limit' }
      elseif", "`$stopped = 'too much output' }
      elseif"),
  @('unknown settings accepted', 'else { Stop-Archive CONFIG "unknown setting', 'else { Write-Verbose "unknown setting'),
  @('gate hash follows links', "Assert-PlainPath `$Path
  if (-not [IO.File]::Exists(`$Path)) { Stop-Archive SOURCE_INVALID 'no such file' }", "if (-not [IO.File]::Exists(`$Path)) { Stop-Archive SOURCE_INVALID 'no such file' }"),
  @('gate hash of a file being written', '[IO.FileAccess]::Read, [IO.FileShare]::Read, 1048576)', '[IO.FileAccess]::Read, [IO.FileShare]::ReadWrite, 1048576)')
)
if ($Only) { $mutants = @($mutants | Where-Object { $_[0] -match $Only }) }
$work = Join-Path ([IO.Path]::GetTempPath()) "afldb-ws-mutants-$PID"
[void][IO.Directory]::CreateDirectory($work)
$running = New-Object Collections.ArrayList
$survived = 0; $unfit = 0
function Complete-One {
  $done = $null
  while (-not $done) { $done = $running | Where-Object { $_.Process.HasExited } | Select-Object -First 1; if (-not $done) { Start-Sleep -Milliseconds 300 } }
  $running.Remove($done)
  $done.Process.WaitForExit()
  $file = New-Object IO.FileStream("$work\$($done.Id).out", 'Open', 'Read', 'ReadWrite')  # another child may have inherited the handle
  try { $said = (New-Object IO.StreamReader($file)).ReadToEnd() } finally { $file.Dispose() }
  $failed = @([regex]::Matches($said, '(?m)^failed\s+(\S+):') | ForEach-Object { $_.Groups[1].Value })
  if ($done.Process.ExitCode -eq 0) {
    if ($done.Note -eq 'equivalent') { Write-Host "expected  $($done.Name): another check gives the same result" } else { $script:survived++; Write-Host "SURVIVED  $($done.Name)" }
  } elseif ($failed.Count) { Write-Host "noticed   $($done.Name): $($failed -join ', ')" }
  else { $script:unfit++; Write-Host "BROKEN    $($done.Name): the harness did not run" }
}
try {
  $id = 0
  foreach ($m in $mutants) {
    $id++
    if (([regex]::Matches($source, [regex]::Escape($m[1]))).Count -ne 1) { $unfit++; Write-Host "UNFIT     $($m[0])"; continue }
    [IO.File]::WriteAllText("$work\$id.ps1", $source.Replace($m[1], $m[2]))
    while ($running.Count -ge $Jobs) { Complete-One }
    $p = Start-Process powershell.exe -PassThru -WindowStyle Hidden -RedirectStandardOutput "$work\$id.out" -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass',
      '-File', "`"$PSScriptRoot\harness.ps1`"", '-Subject', "`"$work\$id.ps1`"")
    $null = $p.Handle  # keeps the exit code readable
    [void]$running.Add(@{ Process = $p; Id = $id; Name = $m[0]; Note = $(if ($m.Count -gt 3) { $m[3] } else { '' }) })
  }
  while ($running.Count) { Complete-One }
} finally { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
Write-Host "$($mutants.Count) mutants, $survived survived, $unfit unfit or broken"
if ($unfit) { exit 2 }
exit [int]($survived -gt 0)
