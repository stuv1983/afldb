param(
  [string] $ExportDir = '',
  [string] $GitBashPath = ''
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = Split-Path -Parent $PSScriptRoot
$syncScript = Join-Path $root 'deploy\sync-dev.ps1'
$syncText = [IO.File]::ReadAllText($syncScript) -replace "`r`n", "`n"

# Git for Windows Bash only. A bare `bash` may resolve to C:\Windows\System32\bash.exe (the WSL launcher), which is
# out of scope and can open a WSL repair/install prompt, so Bash is never taken from PATH and is never launched until
# the file layout below has been checked. An explicit -GitBashPath is used as given (no fallback); otherwise a bounded
# set of Git for Windows locations is examined: the installer's registry InstallPath, each git.exe on PATH, then the
# standard install roots.
function Get-GitBashProblem([string] $Path) {
  if (-not $Path) { return 'no path' }
  if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return 'not found' }
  $full = (Resolve-Path -LiteralPath $Path).Path
  if ((Split-Path -Leaf $full) -ne 'bash.exe') { return 'not bash.exe' }
  if ($env:SystemRoot -and $full.StartsWith($env:SystemRoot.TrimEnd('\') + '\', [StringComparison]::OrdinalIgnoreCase)) {
    return 'a Windows system (WSL) bash, not Git for Windows'
  }
  $dir = Split-Path -Parent $full
  # msys-2.0.dll identifies Git for Windows usr\bin (its bin\bash.exe launcher lacks it); the rest are the transport's
  # decoder tools, without which a damaged-payload case could pass for the wrong reason.
  foreach ($need in @('msys-2.0.dll', 'base64.exe', 'gzip.exe', 'gunzip', 'mktemp.exe')) {
    if (-not (Test-Path -LiteralPath (Join-Path $dir $need) -PathType Leaf)) { return "no $need beside it (expected Git for Windows usr\bin\bash.exe)" }
  }
  return ''
}

if ($GitBashPath) {
  $problem = Get-GitBashProblem $GitBashPath
  if ($problem) {
    throw "-GitBashPath '$GitBashPath' is not usable: $problem. Pass <Git for Windows root>\usr\bin\bash.exe."
  }
  $bash = (Resolve-Path -LiteralPath $GitBashPath).Path
  $bashSource = '-GitBashPath'
} else {
  $roots = New-Object 'System.Collections.Generic.List[object]'
  foreach ($key in @('HKLM:\SOFTWARE\GitForWindows', 'HKCU:\SOFTWARE\GitForWindows', 'HKLM:\SOFTWARE\WOW6432Node\GitForWindows')) {
    try {
      $installPath = (Get-ItemProperty -LiteralPath $key -Name InstallPath -ErrorAction Stop).InstallPath
      if ($installPath) { $roots.Add(@($installPath, "registry $key")) }
    } catch { }
  }
  $gitOnPath = @()
  try { $gitOnPath = @(Get-Command -Name git.exe -CommandType Application -All -ErrorAction Stop | ForEach-Object { $_.Path }) } catch { }
  foreach ($gitExe in $gitOnPath) {
    # <root>\cmd\git.exe, <root>\bin\git.exe or <root>\mingw64\bin\git.exe (also mingw32, clangarm64).
    $gitDir = Split-Path -Parent $gitExe
    $up = Split-Path -Parent $gitDir
    if ((Split-Path -Leaf $gitDir) -in @('cmd', 'bin')) {
      if ((Split-Path -Leaf $up) -in @('mingw64', 'mingw32', 'clangarm64')) { $up = Split-Path -Parent $up }
      $roots.Add(@($up, "git.exe on PATH ($gitExe)"))
    }
  }
  foreach ($base in @($env:ProgramFiles, $env:ProgramW6432, ${env:ProgramFiles(x86)})) {
    if ($base) { $roots.Add(@((Join-Path $base 'Git'), 'standard location')) }
  }
  if ($env:LOCALAPPDATA) { $roots.Add(@((Join-Path $env:LOCALAPPDATA 'Programs\Git'), 'standard per-user location')) }
  if ($env:USERPROFILE) { $roots.Add(@((Join-Path $env:USERPROFILE 'scoop\apps\git\current'), 'standard Scoop location')) }

  $bash = ''
  $examined = New-Object 'System.Collections.Generic.List[string]'
  $seen = @{}
  foreach ($installRootEntry in $roots) {
    $candidate = Join-Path $installRootEntry[0] 'usr\bin\bash.exe'
    if ($seen.ContainsKey($candidate.ToLowerInvariant())) { continue }
    $seen[$candidate.ToLowerInvariant()] = $true
    $problem = Get-GitBashProblem $candidate
    if (-not $problem) { $bash = (Resolve-Path -LiteralPath $candidate).Path; $bashSource = $installRootEntry[1]; break }
    $examined.Add("  $candidate [$($installRootEntry[1])]: $problem")
  }
  if (-not $bash) {
    $gitNote = 'none'
    if ($gitOnPath.Count -gt 0) { $gitNote = $gitOnPath -join ', ' }
    throw ("Git for Windows Bash was not found. git.exe on PATH: $gitNote. Examined:`n" + ($examined -join "`n") +
      "`nPass -GitBashPath <Git for Windows root>\usr\bin\bash.exe (the directory must also hold msys-2.0.dll, base64.exe, gzip.exe, gunzip and mktemp.exe). WSL bash is not supported by this harness.")
  }
}
Write-Output "Using Git Bash at $bash (from $bashSource)"

function Assert-True {
  param(
    [Parameter(Mandatory = $true)][bool] $Condition,
    [Parameter(Mandatory = $true)][string] $Message
  )
  if (-not $Condition) { throw $Message }
}

function Get-GeneratedRemoteScript {
  param([switch] $Issue107Gate)

  return & {
    if ($Issue107Gate) {
      . $syncScript -WhatIf -Issue107Gate *> $null
    } else {
      . $syncScript -WhatIf *> $null
    }
    $remoteScript
  }
}

$defaultScript = Get-GeneratedRemoteScript
$issue107Script = Get-GeneratedRemoteScript -Issue107Gate
$customScript = & {
  . $syncScript -WhatIf -AllowDirtyServer -ReadinessTimeoutSeconds 90 -ReadinessIntervalSeconds 3 *> $null
  $remoteScript
}

$pin = '0123456789abcdef0123456789abcdef01234567'
$pinnedScript = & {
  . $syncScript -WhatIf -RemoteRef 'dev/v2-main' -ExpectedBranch 'dev/v2-main' -ExpectedRevision $pin *> $null
  $remoteScript
}
$ffLine = 'afldb_checkout_pinned_revision "$AFLDB_PF_TARGET_REV"'
Assert-True ($defaultScript -notmatch "(?m)^git pull") 'an unpinned deploy must fast-forward to the assessed tip, never git pull'
Assert-True ($defaultScript.Contains($ffLine)) 'an unpinned deploy must fast-forward to the revision the gate assessed'
Assert-True ($pinnedScript -match "(?m)^AFLDB_PF_EXPECTED_REVISION='$pin'$") 'a pinned deploy must hand exactly the pin to the gate'
Assert-True ($pinnedScript.Contains($ffLine)) 'a pinned deploy must fast-forward to exactly the assessed pin'
Assert-True ($pinnedScript -notmatch "(?m)^git pull") 'a pinned deploy must not git pull'
Assert-True ($pinnedScript -notmatch "(?m)^git checkout") 'a deploy must never git checkout (no DWIM branch creation)'

# AFLDB-ISSUE-339: the gate precedes every mutation; assessment contains no mutation at all.
$gateAt = $pinnedScript.IndexOf("`nafldb_deploy_gate`n")
Assert-True ($gateAt -gt 0) 'the deploy gate must run as its own step'
Assert-True ($pinnedScript.IndexOf("`ngit fetch --prune`n") -lt $gateAt) 'the gate must run after the fetch'
# AFLDB-ISSUE-339 R339-A: the migration child is pinned (explicit target, no exported target/DSN).
$migrateLine = "`nenv -u AFLDB_MIGRATE_TARGET -u AFLDB_OWNER_DATABASE_URL npm run db:migrate -- --target dev`n"
# AFLDB-ISSUE-392: the build runs through the release route (deploy/sync-dev-release.sh, loaded from the pinned commit), and
# only the payload exits; the preserved state follows it, and a 54 keeps its code (J-06).
$deployLine = "`nrc=0; afldb_rr_deploy || rc=`$?; if [ `"`$rc`" -eq 0 ]; then afldb_pf_verify_preserved || rc=`$?; elif [ `"`$rc`" -eq 54 ]; then afldb_pf_verify_preserved || echo `"[deploy] preserved-state check failed after the automatic rollback; exit stays 54`" >&2; fi; exit `"`$rc`""
$buildLine = $deployLine
$loadLabel = "echo '[deploy] >>> load the release script from the pinned commit'"
$rrScript = [IO.File]::ReadAllText((Join-Path $root 'deploy/sync-dev-release.sh')) -replace "`r`n", "`n"
$rrCode = (($rrScript -split "`n") | Where-Object { $_ -notmatch '^\s*#' }) -join "`n"
Assert-True ($pinnedScript.Contains($migrateLine)) 'the migration must run pinned to --target dev with the target/DSN variables removed'
Assert-True ($pinnedScript -notmatch "(?m)^npm run db:migrate") 'no unpinned db:migrate may remain'
foreach ($mutation in @('git switch --no-guess', $ffLine, "`nnpm ci`n", $migrateLine, $deployLine, $loadLabel)) {
  Assert-True ($pinnedScript.IndexOf($mutation) -gt $gateAt) "the gate must precede: $mutation"
}
Assert-True ($pinnedScript.IndexOf('afldb_pf_revalidate_before_migration') -lt $pinnedScript.IndexOf($migrateLine)) 'migration must be revalidated first'
Assert-True ($pinnedScript.IndexOf("`nafldb_pf_migration_parity`n") -gt $pinnedScript.IndexOf($migrateLine)) 'post-migration parity must follow the migration'
Assert-True ($pinnedScript.IndexOf("`nafldb_pf_migration_parity`n") -lt $pinnedScript.IndexOf($buildLine)) 'parity must be proven before the build'
Assert-True ($rrCode.IndexOf('afldb_pf_revalidate_before_restart || rc=$?') -gt 0 -and $rrCode.IndexOf('afldb_pf_revalidate_before_restart || rc=$?') -lt $rrCode.IndexOf('echo "[deploy] promoting $id"')) 'the promote and restart must be revalidated first (45)'
Assert-True ($pinnedScript.IndexOf($loadLabel) -gt $pinnedScript.IndexOf("`nafldb_pf_revalidate_checkout`n") -and $pinnedScript.Contains('git cat-file blob "$AFLDB_PF_TARGET_REV:deploy/sync-dev-release.sh" > "$AFLDB_RR_SCRIPT" || { rm -f -- "$AFLDB_RR_SCRIPT"; exit 56; }')) 'the release script must be loaded from the pinned blob after the checkout revalidation (56)'
Assert-True ($pinnedScript.IndexOf($loadLabel) -lt $pinnedScript.IndexOf($deployLine)) 'the release script must be loaded before it is called'
Assert-True ($pinnedScript.IndexOf('unset AFLDB_PF_NOW AFLDB_PF_MEMINFO') -lt $pinnedScript.IndexOf("AFLDB_PF_PHASE='execute'")) 'test-only clock/meminfo hooks must be cleared'
# AFLDB-ISSUE-392 (J-12): the release hooks are unset, and the release inputs assigned, before the gate (which calls the tool).
$hookUnset = "`nunset AFLDB_RR_SYSTEMCTL AFLDB_RR_JOURNALCTL AFLDB_RR_HOST_STATE AFLDB_RR_FAULT AFLDB_RR_SMOKE_PORT AFLDB_RR_PID_MODE AFLDB_RR_BUILD_SHIM NEXT_FONT_GOOGLE_MOCKED_RESPONSES`n"
$hookNames = @('AFLDB_RR_SYSTEMCTL', 'AFLDB_RR_JOURNALCTL', 'AFLDB_RR_HOST_STATE', 'AFLDB_RR_FAULT', 'AFLDB_RR_SMOKE_PORT', 'AFLDB_RR_PID_MODE', 'AFLDB_RR_BUILD_SHIM')
Assert-True ($pinnedScript.IndexOf("`nunset AFLDB_PF_NOW AFLDB_PF_MEMINFO`n") + "`nunset AFLDB_PF_NOW AFLDB_PF_MEMINFO".Length -eq $pinnedScript.IndexOf($hookUnset)) 'the release hooks must be unset on their own line beside the clock hooks'
foreach ($early in @("`nAFLDB_RR_ROOT='/home/arm/afldb-releases'`n", "`nAFLDB_RR_HEALTH_BASE='http://127.0.0.1:3100'`n", "`nAFLDB_RR_TOOLS=''`n", "`nAFLDB_RR_API='1'`n", "`nAFLDB_PF_ROUTE='build'`n")) {
  Assert-True ($pinnedScript.IndexOf($early) -gt $pinnedScript.IndexOf($hookUnset) -and $pinnedScript.IndexOf($early) -lt $gateAt) "the release input must be assigned before the gate: $($early.Trim())"
}
$rrRemote = [IO.File]::ReadAllText((Join-Path $root 'deploy/sync-dev-remote.sh')) -replace "`r`n", "`n"
Assert-True ($rrRemote.Contains('[[ -n "${AFLDB_RR_TOOLS:-}" && -d "$AFLDB_RR_TOOLS" ]] && rm -rf -- "$AFLDB_RR_TOOLS" || true')) 'the EXIT handler must remove the extracted tool only through the guarded form (J-08)'
Assert-True ($pinnedScript.Contains("`ntrap 'afldb_pf_finish `$?' EXIT`n")) 'the final exit status must be recorded'
# AFLDB-ISSUE-388: the site design gate runs after the install, the migration and its parity (it needs the new revision and its
# node_modules) and before the build; it resolves with --check only (no write), reads the SERVING design, and cannot be bypassed.
$sdGateLabel = "echo '[deploy] >>> site design gate (after install and migration, before the build)'"
$sdBuildLabel = "echo '[deploy] >>> prove the pinned site design resolution'"
$sdGateAt = $pinnedScript.IndexOf($sdGateLabel)
$sdBuildAt = $pinnedScript.IndexOf($sdBuildLabel)
Assert-True ($sdGateAt -gt 0 -and $sdBuildAt -gt $sdGateAt) 'the site design gate must be its own step, before the build step'
Assert-True ($pinnedScript.IndexOf($buildLine) -gt $sdGateAt) 'the gate must precede npm run build'
foreach ($before in @("`nnpm ci`n", $migrateLine, "`nafldb_pf_migration_parity`n")) {
  Assert-True ($sdGateAt -gt $pinnedScript.IndexOf($before)) "the gate must follow: $($before.Trim())"
}
$sdGateText = $pinnedScript.Substring($sdGateAt + $sdGateLabel.Length, $sdBuildAt - $sdGateAt - $sdGateLabel.Length)
Assert-True ($sdGateText.Contains('./node_modules/.bin/tsx tools/build/resolve-site-design.ts --check)"')) 'the gate must resolve the design with --check'
Assert-True ($pinnedScript -notmatch 'resolve-site-design\.ts(?! --check\)")') 'the resolver may only run with --check before the build (a bare run writes the build record)'
Assert-True ($sdGateText.Contains('node deploy/release.mjs site-design-gate --resolved "$AFLDB_SD_RESOLVED" --url "$AFLDB_SD_URL" --accept-site-design "$AFLDB_SD_ACCEPT"')) 'the gate must read the serving design and pass the accepted design on every run'
Assert-True (([regex]::Matches($sdGateText, 'exit 48')).Count -ge 3) 'the gate must refuse with exit 48 on a resolver refusal, a gate refusal, a missing player and no verdict'
Assert-True ($sdGateText -notmatch '\|\|\s*true|2>\s*/dev/null') 'the gate must not swallow a failure'
# The gate writes nothing: every redirection in it is the `>&2` of an error message, and it runs no mutating command.
Assert-True ($sdGateText.Replace('>&2', '').IndexOf('>') -lt 0) 'the gate must not redirect output into a file'
foreach ($mutating in @('npm ', 'git ', 'sudo', 'systemctl', 'kill ', 'rm ', 'mv ', 'cp ', 'tee ', 'touch ', 'mkdir ')) {
  Assert-True (-not $sdGateText.Contains($mutating)) "the gate must not run: $mutating"
}
Assert-True (-not $pinnedScript.Contains('capture standalone build identity') -and $rrCode.Contains('echo "[deploy] built BUILD_ID: $AFLDB_BUILT_BUILD_ID (release $id)"')) 'build identity comes from the candidate release.json, not the checkout'
Assert-True ($defaultScript -match "(?m)^AFLDB_SD_ACCEPT=''$" -and $defaultScript -match "(?m)^AFLDB_SD_SEASON='1964'$" -and $defaultScript -match "(?m)^AFLDB_SD_CLUB='fitzroy'$" -and
  $defaultScript -match "(?m)^AFLDB_SD_WORKERS='4'$" -and $defaultScript -match "(?m)^AFLDB_SD_PLAYER=''$" -and $defaultScript -match "(?m)^AFLDB_SD_URL='http://127\.0\.0\.1:3100'$") 'default site design inputs are missing'
$sdAccepted = & { . $syncScript -WhatIf -AcceptSiteDesign 'stats-desk' -SiteDesignPlayer 'jack-dyer-6244' -SiteDesignSeason 1965 -SiteDesignClub 'collingwood' -SiteDesignWorkers 2 -HealthUrl 'http://127.0.0.1:3101/api/health' *> $null; $remoteScript }
foreach ($line in @("AFLDB_SD_ACCEPT='stats-desk'", "AFLDB_SD_PLAYER='jack-dyer-6244'", "AFLDB_SD_SEASON='1965'", "AFLDB_SD_CLUB='collingwood'", "AFLDB_SD_WORKERS='2'", "AFLDB_SD_URL='http://127.0.0.1:3101'")) {
  Assert-True ($sdAccepted -match "(?m)^$([regex]::Escape($line))$") "the site design input was not generated: $line"
}
# R4-388-04: the unreachable-serving-with-accept path is the gate's alone (release.mjs site-design-gate: tests/deploy-release.test.ts
# evaluateSiteDesignGate; the real payload end to end: tests/sync-dev-remote.test.sh). Here: the accepted design always reaches the gate.
Assert-True ($sdAccepted.Contains('--accept-site-design "$AFLDB_SD_ACCEPT"')) 'the accepted design must reach the gate even when the serving design cannot be read'
# After the restart and readiness: the per-worker check runs in the release script, after status, as cause 49 of a 54/55.
Assert-True ($rrCode.IndexOf('afldb_rr_status "$id" "$AFLDB_RR_INVOCATION" || rc=$?') -lt $rrCode.IndexOf('afldb_rr_design_check || rc=$?') -and $rrCode.IndexOf('afldb_rr_ready "$AFLDB_BUILT_BUILD_ID" || rc=$?') -lt $rrCode.IndexOf('afldb_rr_status "$id"')) 'readiness, then status, then the per-worker check'
Assert-True ($rrCode.Contains('site-design-check --url "$AFLDB_SD_URL" \') -and $rrCode.Contains('--expect "$AFLDB_SD_DESIGN" --season "$AFLDB_SD_SEASON" --club "$AFLDB_SD_CLUB" --player "$AFLDB_SD_PLAYER" \') -and $rrCode.Contains('--workers "$AFLDB_SD_WORKERS" --expect-build "$AFLDB_BUILT_BUILD_ID"')) 'the per-worker check must name the resolved design, the workers and the built BUILD_ID'
Assert-True ($rrCode.Contains('afldb_rr_fail 49 || rc=$?')) 'a failed per-worker check must be recovered with cause 49'
# PR #41 review / ISSUE-392: the candidate's recorded design is compared with the gated design before any promote (51; nothing switched).
Assert-True ($pinnedScript -notmatch '(?m)npm run build') 'no npm run build may remain in a payload'
Assert-True ($rrCode.IndexOf('REFUSED (51): candidate $id bakes') -gt 0 -and $rrCode.IndexOf('REFUSED (51): candidate $id bakes') -lt $rrCode.IndexOf('echo "[deploy] promoting $id"')) 'the baked design must be checked before the promote (51)'
# The pinned resolution is proven BEFORE the build, with --check (writes nothing): exit 50.
$sdPinCheck = "`nAFLDB_SD_PIN=`"`$(AFLDB_SITE_DESIGN=`"`$AFLDB_SD_DESIGN`" ./node_modules/.bin/tsx tools/build/resolve-site-design.ts --check)`" || AFLDB_SD_PIN=refused`n"
$sdPinAt = $pinnedScript.IndexOf($sdPinCheck)
Assert-True ($sdPinAt -gt $sdGateAt -and $sdPinAt -lt $pinnedScript.IndexOf($deployLine)) 'the pinned resolution must be proven after the gate, before the release build'
$sdPinTest = '[ "$AFLDB_SD_PIN" = "{\"design\":\"$AFLDB_SD_DESIGN\",\"source\":\"env\"}" ] || {'
$sdPinTestAt = $pinnedScript.IndexOf($sdPinTest)
Assert-True ($sdPinTestAt -gt $sdPinAt -and $sdPinTestAt -lt $pinnedScript.IndexOf($deployLine)) 'the pinned resolution must be compared with the gated design (source env) before the build'
Assert-True ($pinnedScript.Substring($sdPinTestAt, 220).Contains('exit 50; }')) 'a pinned resolution that is not the gated design must exit 50 before the build'
$assessScript = & { . $syncScript -WhatIf -Phase assess -RemoteRef 'dev-v2-main' -ExpectedBranch 'dev-v2-main' -ExpectedRevision $pin *> $null; $remoteScript }
Assert-True (-not $assessScript.Contains('site-design-gate') -and -not $assessScript.Contains('resolve-site-design')) 'assessment must not run the site design gate'
$assessSteps = ($assessScript -split "`n" | Where-Object { $_.StartsWith("echo '[deploy] >>> ") }) -join "`n"
Assert-True ($assessScript.Contains("`nafldb_deploy_gate`n") -and $assessScript.Contains("`ngit fetch`n")) 'assessment must fetch (no prune) and run the gate'
foreach ($forbidden in @('npm ci', 'npm run', 'git switch', 'afldb_checkout_pinned_revision "', 'kill "', 'git fetch --prune')) {
  Assert-True (-not ($assessScript -split "`n" | Where-Object { $_.StartsWith($forbidden) })) "assessment must not run: $forbidden"
}
Assert-True ($assessSteps -notmatch 'restart|install|migration|build') 'assessment must list no mutation step'
foreach ($refusal in @(
    @{ args = @{ ExpectedRevision = $pin }; why = 'a pin without -ExpectedBranch' },
    @{ args = @{ RemoteRef = 'dev'; ExpectedBranch = 'dev-v2-main' }; why = '-RemoteRef/-ExpectedBranch disagreement' },
    @{ args = @{ ExpectedLedgerBefore = 110 }; why = 'half a migration transition' },
    @{ args = @{ ExpectedLedgerBefore = 118; ExpectedLedgerAfter = 110 }; why = 'a backwards transition' },
    @{ args = @{ ApprovalWindowStart = '2026-11-07T08:00:00'; ApprovalWindowEnd = '2026-11-07T18:00:00' }; why = 'a window without an offset' },
    @{ args = @{ BackupDir = 'C:\backup' }; why = 'a non-Linux host path' })) {
  $refused = $false
  $splat = $refusal.args
  try { & { . $syncScript -WhatIf @splat *> $null } } catch { $refused = $true }
  Assert-True $refused "the workstation must refuse $($refusal.why)"
}
$badPinRefused = $false
try { & { . $syncScript -WhatIf -ExpectedRevision 'ABC123' *> $null } } catch { $badPinRefused = $true }
Assert-True $badPinRefused 'a short pin must be refused on the workstation'

Assert-True ($defaultScript -notmatch "`r") 'generated remote script must contain LF only'
Assert-True ($defaultScript -match [regex]::Escape('$(hostname)')) 'remote hostname expansion was lost'
Assert-True ($defaultScript -match [regex]::Escape('$(git rev-parse --short HEAD)')) 'remote Git expansion was lost'
Assert-True ($issue107Script -match "(?m)^AFLDB_RR_ISSUE107='1'$" -and $defaultScript -match "(?m)^AFLDB_RR_ISSUE107='0'$" -and $rrCode.Contains('afldb_rr_issue107 || rc=$?')) 'ISSUE-107 check must be handed to the release script (identity read remotely)'
Assert-True ($defaultScript -match "(?m)^AFLDB_PF_ALLOW_DIRTY='0'$") 'default dirty-tree classification (inside the gate) is missing'
Assert-True ($defaultScript -match "(?m)^AFLDB_RR_READY_TIMEOUT='120'$" -and $defaultScript -match "(?m)^AFLDB_RR_READY_INTERVAL='2'$") 'default readiness bounds are missing'
Assert-True ($customScript -match "(?m)^AFLDB_PF_ALLOW_DIRTY='1'$") 'AllowDirtyServer was not made explicit remotely'
Assert-True ($customScript -match "(?m)^AFLDB_RR_READY_TIMEOUT='90'$" -and $customScript -match "(?m)^AFLDB_RR_READY_INTERVAL='3'$") 'custom readiness bounds were not propagated'
# AFLDB-ISSUE-392 (J-02): no payload mentions sudo; the release script has exactly one sudo invocation, inside the auto branch, and
# one owner-command literal (built from the service name), and nothing else.
Assert-True ($defaultScript -notmatch 'sudo' -and $defaultScript -match "(?m)^AFLDB_RR_RESTART_METHOD='auto'$") 'an auto deploy payload must carry the method, not sudo'
$rrLines = $rrScript -split "`n"
$sudoLines = @(for ($i = 0; $i -lt $rrLines.Count; $i++) { if ($rrLines[$i] -match 'sudo') { $i } })
$sudoCall = '    if sudo -n systemctl restart "$AFLDB_PF_SERVICE" 2>/dev/null; then'
$ownerLiteral = '      printf ''[deploy]   %s. owner: sudo systemctl reset-failed %s && sudo systemctl start %s\n'' "$n" "$AFLDB_PF_SERVICE" "$AFLDB_PF_SERVICE" >&2'
Assert-True ($sudoLines.Count -eq 2 -and $rrLines[$sudoLines[0]] -ceq $sudoCall -and $rrLines[$sudoLines[0] - 1] -ceq '  if [[ "$AFLDB_RR_RESTART_METHOD" == auto ]]; then' -and $rrLines[$sudoLines[1]] -ceq $ownerLiteral) "the release script's sudo lines must be exactly the guarded auto invocation and the owner-command literal: $(($sudoLines | ForEach-Object { $rrLines[$_].Trim() }) -join ' | ')"
Assert-True ($rrScript -notmatch '/usr/bin/sudo' -and $rrScript -notmatch 'systemctl (reset-failed|start) afldb') 'no absolute sudo path and no hard-coded unit in the owner command'
Write-Output "release script sudo invocation: $($sudoCall.Trim())"
Write-Output "release script owner-command literal: $($ownerLiteral.Trim())"
Assert-True (([regex]::Matches($rrCode, '(?m)^\s*kill "\$old" \|\| return 25$')).Count -eq 1) 'the respawn must terminate MainPID exactly once, checked'
Assert-True ($defaultScript -notmatch 'git\s+(?:clean|reset)') 'remote script must not clean or reset the checkout'

function ConvertFrom-Payload([string] $Payload) {
  $gz = New-Object IO.Compression.GZipStream((New-Object IO.MemoryStream(, [Convert]::FromBase64String($Payload))), [IO.Compression.CompressionMode]::Decompress)
  $reader = New-Object IO.StreamReader($gz, [Text.UTF8Encoding]::new($false)); $text = $reader.ReadToEnd(); $reader.Close(); return $text
}
$payload = & { . $syncScript -WhatIf *> $null; $remotePayload }
Assert-True ((ConvertFrom-Payload $payload) -ceq $defaultScript) 'gzip+base64 transport changed the remote script'
Assert-True ($payload.Length -le 24000) 'generated SSH payload exceeds the enforced safety limit'
# Worst-case inputs (AFLDB-ISSUE-388): the longest design name in SITE_DESIGN_NAMES (deploy/release.mjs), the longest club slug, a
# long 6-digit-id player slug, long backup and artifact paths, an approval window and an approved ledger transition. AFLDB-ISSUE-392
# (H-09, J-10): only building payloads shrank; every other kind ships the whole helper with the route gate, so the limit is taken
# over the MAXIMUM of every payload kind, each with the worst inputs the workstation accepts for it (no -Issue107Gate with
# -SkipBuild), both restart methods for a -SkipBuild restart. At least 300 characters of headroom are kept for unmodelled inputs.
$designNames = [regex]::Matches([regex]::Match((Get-Content -Raw (Join-Path $root 'deploy/release.mjs')), 'SITE_DESIGN_NAMES = Object\.freeze\(\[([^\]]+)\]').Groups[1].Value, "'([a-z-]+)'") | ForEach-Object { $_.Groups[1].Value }
Assert-True ($designNames.Count -ge 2) 'SITE_DESIGN_NAMES could not be read from deploy/release.mjs'
$longestDesign = $designNames | Sort-Object Length -Descending | Select-Object -First 1
$worstWorkspace = '/mnt/ssd/afldb/workspaces/i388-p1a-dev-deploy-20261209T000000Z'
$worstInputs = @{
  RemoteRef = 'dev/v2-main'; ExpectedBranch = 'dev/v2-main'; ExpectedRevision = $pin
  AcceptSiteDesign = $longestDesign; SiteDesignClub = 'greater-western-sydney'; SiteDesignPlayer = 'christian-petracca-anderson-123456'
  SiteDesignSeason = 2026; SiteDesignWorkers = 16
  BackupDir = "$worstWorkspace/backup-20261209T000000Z"; ArtifactArchive = "$worstWorkspace/dev-app-vf-apb8d5Sn0h03utlRh0.tar"
  ApprovalWindowStart = '2026-12-09T08:00:00+11:00'; ApprovalWindowEnd = '2026-12-09T20:00:00+11:00'
  ExpectedLedgerBefore = 119; ExpectedLedgerAfter = 119
}
$payloadKinds = [ordered] @{
  'building (Issue107Gate, auto)' = @{ Issue107Gate = $true }
  'building (Issue107Gate, respawn)' = @{ Issue107Gate = $true; RestartMethod = 'respawn' }
  'SkipBuild + restart (auto)' = @{ SkipBuild = $true; RestartMethod = 'auto' }
  'SkipBuild + restart (respawn)' = @{ SkipBuild = $true; RestartMethod = 'respawn' }
  'migration-only' = @{ SkipBuild = $true; SkipRestart = $true }
  'assess (Issue107Gate)' = @{ Phase = 'assess'; Issue107Gate = $true }
  'assess (migration-only)' = @{ Phase = 'assess'; SkipBuild = $true; SkipRestart = $true }
}
$kindSizes = [ordered] @{}
$kindScripts = [ordered] @{}
foreach ($kind in $payloadKinds.Keys) {
  $kindArgs = $worstInputs.Clone()
  foreach ($e in $payloadKinds[$kind].GetEnumerator()) { $kindArgs[$e.Key] = $e.Value }
  $generated = & { . $syncScript -WhatIf @kindArgs *> $null; @($remotePayload, $remoteScript) }
  Assert-True ((ConvertFrom-Payload $generated[0]) -ceq $generated[1]) "gzip+base64 transport changed the $kind script"
  $kindSizes[$kind] = $generated[0].Length
  $kindScripts[$kind] = $generated[1]
}
$largestPayload = ($kindSizes.Values | Measure-Object -Maximum).Maximum
$largestHeadroom = 24000 - $largestPayload
Assert-True ($largestPayload -le 24000) 'the largest worst-case SSH payload exceeds the enforced safety limit'
Assert-True ($largestHeadroom -ge 300) "the largest SSH payload leaves only $largestHeadroom characters of headroom (at least 300 required)"
Write-Output "payload base64 characters (worst-case inputs, accept $longestDesign, long club/player/backup/artifact, window, ledger): $(($kindSizes.GetEnumerator() | ForEach-Object { "$($_.Key) $($_.Value)" }) -join '; '); maximum $largestPayload, headroom $largestHeadroom (limit 24000)"
# J-11: no payload kind reads the checkout's in-place bundle.
foreach ($kind in $kindScripts.Keys) {
  Assert-True ($kindScripts[$kind] -notmatch '\.next/standalone/\.next/BUILD_ID') "$kind payload must not read the checkout's .next/standalone/.next/BUILD_ID"
  Assert-True (([regex]::Matches($kindScripts[$kind], '(?m)^trap .* EXIT$')).Count -eq 1) "$kind payload must have exactly one EXIT trap (J-08)"
  Assert-True ($kindScripts[$kind] -notmatch 'sudo') "$kind payload must not contain sudo (H-04)"
}

# AFLDB-ISSUE-388 (PR #41 re-review): sync-dev.ps1 drops the helper's comment-only lines from the payload. Always proven here,
# by bash itself: the shipped copy has no comment line and defines the same functions (declare -f prints bodies without
# comments) and the same AFLDB_PF_* variables as deploy/sync-dev-remote.sh, so no command line or string content was lost.
# Two mutated copies (one function line, one variable line dropped) must be told apart, so the proof is not vacuous.
$shippedHelper = & { . $syncScript -WhatIf *> $null; $remoteHelper }
$fileHelper = [IO.File]::ReadAllText((Join-Path $root 'deploy/sync-dev-remote.sh')) -replace "`r`n", "`n"
Assert-True ($shippedHelper -notmatch '(?m)^[ \t]*#') 'the shipped helper still holds a comment-only line'
Assert-True ($shippedHelper.Length -lt $fileHelper.Length) 'the shipped helper was not reduced'
# declare -f / declare -p (whole records, so multi-line values compare in full) cover everything only while the helper's top level is function definitions and AFLDB_PF_* assignments.
$topLevelOther = @(($fileHelper -split "`n") | Where-Object { $_ -match '^\S' -and $_ -notmatch '^(#.*|\}|[a-z_0-9]+\(\) \{( .*)?|AFLDB_PF_[A-Z_0-9]+=.*)$' })
Assert-True ($topLevelOther.Count -eq 0) "deploy/sync-dev-remote.sh has top-level lines the equivalence proof does not cover: $($topLevelOther -join ' | ')"
$helperProbeDir = Join-Path ([IO.Path]::GetTempPath()) ('afldb-helper-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $helperProbeDir | Out-Null
try {
  $noBom = [Text.UTF8Encoding]::new($false)
  $shippedLines = $shippedHelper -split "`n"
  $dropFunctionLine = [Array]::IndexOf($shippedLines, ($shippedLines | Where-Object { $_ -match '^\s+local ' } | Select-Object -First 1))
  $dropVariableLine = [Array]::IndexOf($shippedLines, 'AFLDB_PF_FAILS=0')
  Assert-True ($dropFunctionLine -ge 0 -and $dropVariableLine -ge 0) 'the helper mutation anchors were not found'
  $copies = [ordered] @{
    'file.sh' = $fileHelper; 'shipped.sh' = $shippedHelper
    'drop-function-line.sh' = (($shippedLines | Select-Object -Index (0..($shippedLines.Count - 1) | Where-Object { $_ -ne $dropFunctionLine })) -join "`n")
    'drop-variable-line.sh' = (($shippedLines | Select-Object -Index (0..($shippedLines.Count - 1) | Where-Object { $_ -ne $dropVariableLine })) -join "`n")
  }
  foreach ($copy in $copies.GetEnumerator()) { [IO.File]::WriteAllText((Join-Path $helperProbeDir $copy.Key), $copy.Value, $noBom) }
  $probe = @'
export PATH="/usr/bin:/bin:$PATH"
defs() { ( . "$1" && declare -f && n="$(compgen -v AFLDB_PF_)" && test -n "$n" && declare -p $n ); }
base="$(defs file.sh)" || exit 2
test "$(printf '%s\n' "$base" | grep -c '^afldb_[a-z_0-9]* () $')" -gt 20 || exit 3
for copy in shipped.sh drop-function-line.sh drop-variable-line.sh; do
  if [ "$(defs "$copy")" = "$base" ]; then echo "$copy equal"; else echo "$copy different"; fi
done
'@
  [IO.File]::WriteAllText((Join-Path $helperProbeDir 'probe.sh'), $probe, $noBom)
  Push-Location $helperProbeDir
  try { $probeOut = (& $bash --norc --noprofile probe.sh) -join ';'; $probeExit = $LASTEXITCODE } finally { Pop-Location }
  Assert-True ($probeExit -eq 0) "the helper equivalence probe failed to run (exit $probeExit)"
  Assert-True ($probeOut -ceq 'shipped.sh equal;drop-function-line.sh different;drop-variable-line.sh different') "the shipped helper is not equivalent to deploy/sync-dev-remote.sh, or the proof is vacuous: $probeOut"
} finally {
  Remove-Item -LiteralPath $helperProbeDir -Recurse -Force -ErrorAction SilentlyContinue
}

# -RestartMethod respawn: one explicit restart method with no sudo invocation anywhere in the generated script.
$respawnScript = & {
  . $syncScript -WhatIf -RemoteRef 'dev/v2-main' -ExpectedBranch 'dev/v2-main' -ExpectedRevision $pin -Issue107Gate -RestartMethod respawn *> $null
  $remoteScript
}
Assert-True ($respawnScript -notmatch 'sudo') 'a respawn deploy must not invoke or mention sudo'
Assert-True ($respawnScript -match "(?m)^AFLDB_RR_RESTART_METHOD='respawn'$" -and $respawnScript -match "(?m)^AFLDB_RR_ISSUE107='1'$") 'a respawn deploy must hand the method and the ISSUE-107 check to the release script'
# AFLDB-ISSUE-392 (G-06, H-04): a building payload holds no readiness, restart or site-design-check CALL outside the loaded script.
foreach ($callForm in @('(?m)^afldb_wait_for_readiness \S', 'site-design-check --url', 'kill "', 'systemctl restart', '--property Restart')) {
  foreach ($building in @($pinnedScript, $respawnScript, $defaultScript)) {
    Assert-True ($building -notmatch $(if ($callForm.StartsWith('(?m)')) { $callForm } else { [regex]::Escape($callForm) })) "a building payload must not contain the call form: $callForm"
  }
}
Assert-True ($rrCode.IndexOf('kill "$old" || return 25') -gt $rrCode.IndexOf('afldb_rr_restart() {') -and $rrCode.LastIndexOf('afldb_rr_restart || rc=$?') -gt $rrCode.IndexOf('echo "[deploy] promoting $id"') -and $rrCode.IndexOf('afldb_rr_ready "$AFLDB_BUILT_BUILD_ID"') -gt $rrCode.LastIndexOf('afldb_rr_restart || rc=$?')) 'promote, then the respawn, then readiness'
$respawnPayload = & {
  . $syncScript -WhatIf -RemoteRef 'dev/v2-main' -ExpectedBranch 'dev/v2-main' -ExpectedRevision $pin -Issue107Gate -RestartMethod respawn *> $null
  $remotePayload
}
Assert-True ($respawnPayload.Length -le 24000) 'the respawn SSH payload exceeds the enforced safety limit'
$badMethodRefused = $false
try { & { . $syncScript -WhatIf -RestartMethod 'sudo' *> $null } } catch { $badMethodRefused = $true }
Assert-True $badMethodRefused 'an unknown restart method must be refused on the workstation'

# AFLDB-ISSUE-346: the migration-only DEV route is the same gated payload with no build and no restart.
$migrateOnlyArgs = @{ RemoteRef = 'dev-v2-main'; ExpectedBranch = 'dev-v2-main'; ExpectedRevision = $pin
  ExpectedLedgerBefore = 117; ExpectedLedgerAfter = 118; SkipBuild = $true; SkipRestart = $true }
$migrateOnlyScript = & { . $syncScript -WhatIf @migrateOnlyArgs *> $null; $remoteScript }
$moGate = $migrateOnlyScript.IndexOf("`nafldb_deploy_gate`n")
$moMigrate = $migrateOnlyScript.IndexOf($migrateLine)
$moParity = $migrateOnlyScript.IndexOf("`nafldb_pf_migration_parity`n")
Assert-True ($moGate -gt $migrateOnlyScript.IndexOf("`ngit fetch --prune`n")) 'migration-only: the gate must run after the fetch'
foreach ($mutation in @('git switch --no-guess', $ffLine, "`nnpm ci`n", $migrateLine)) {
  Assert-True ($migrateOnlyScript.IndexOf($mutation) -gt $moGate) "migration-only: the gate must precede: $mutation"
}
Assert-True (([regex]::Matches($migrateOnlyScript, [regex]::Escape($migrateLine))).Count -eq 1) 'migration-only: exactly one pinned migration child'
Assert-True ($migrateOnlyScript -notmatch '(?m)^(env [^\n]*)?npm run db:migrate(?! -- --target dev$)') 'migration-only: no other db:migrate form'
Assert-True ($migrateOnlyScript.IndexOf("`nafldb_pf_revalidate_before_migration`n") -lt $moMigrate -and $moMigrate -lt $moParity) 'migration-only: revalidate, migrate, parity in that order'
Assert-True ($migrateOnlyScript -notmatch '(?m)^(AFLDB_SITE_DESIGN=\S+ )?npm run build') 'migration-only: no build'
Assert-True (-not $migrateOnlyScript.Contains('site-design-gate') -and -not $migrateOnlyScript.Contains('site-design-check')) 'migration-only: no build, so no site design gate or check'
foreach ($forbidden in @('kill "$AFLDB_OLD_PID"', 'sudo', "`nafldb_pf_revalidate_before_restart`n", 'systemctl restart', 'built BUILD_ID:')) {
  Assert-True (-not $migrateOnlyScript.Contains($forbidden)) "migration-only must not contain: $forbidden"
}
Assert-True ($migrateOnlyScript.IndexOf('serving BUILD_ID (not rebuilt)') -gt $moParity) 'migration-only: the serving build is reported, not called built'
Assert-True ($migrateOnlyScript.IndexOf('afldb_wait_for_readiness ') -gt $moParity) 'migration-only: the untouched service is still probed after the migration'
Assert-True ($migrateOnlyScript.IndexOf("echo '[deploy] >>> verify preserved state'`nafldb_pf_verify_preserved") -gt $moParity) 'migration-only: preserved state is still verified'
Assert-True ($migrateOnlyScript -match "(?m)^AFLDB_PF_LEDGER_BEFORE='117'$" -and $migrateOnlyScript -match "(?m)^AFLDB_PF_LEDGER_AFTER='118'$") 'migration-only: the approved transition reaches the gate'
Assert-True ($migrateOnlyScript -match "(?m)^AFLDB_PF_STEPS='checkout install migrate health \(migration-only route, AFLDB-ISSUE-346; build and restart skipped\)'$") 'migration-only: the planned steps must name the route'
# The existing build and restart paths keep their steps and labels.
Assert-True ($defaultScript -match "(?m)^AFLDB_PF_STEPS='checkout install migrate build restart:auto health'$") 'default deploy: planned steps changed'
Assert-True ($respawnScript -match "(?m)^AFLDB_PF_STEPS='checkout install migrate build restart:respawn health'$") 'respawn deploy: planned steps changed'
Assert-True ($assessScript -match "(?m)^AFLDB_PF_STEPS='none \(assessment\)'$") 'assessment: planned steps must be none'
Assert-True (-not $pinnedScript.Contains('built BUILD_ID:') -and -not $pinnedScript.Contains('serving BUILD_ID (not rebuilt)') -and $rrCode.Contains('built BUILD_ID:')) 'a building deploy reports its built BUILD_ID from the release script'
Assert-True ($migrateOnlyScript.Contains('"$AFLDB_RR_ROOT/current/release.json"') -and $migrateOnlyScript -match "(?m)^AFLDB_PF_ROUTE='none'$" -and -not $migrateOnlyScript.Contains($loadLabel)) 'migration-only: identity from current/release.json (J-11), route none, no release script'
$migrateOnlyPayload = & { . $syncScript -WhatIf @migrateOnlyArgs *> $null; $remotePayload }
Assert-True ((ConvertFrom-Payload $migrateOnlyPayload) -ceq $migrateOnlyScript -and $migrateOnlyPayload.Length -le 24000) 'migration-only payload transport or size'
# The gate's migration-name pattern mirrors tools/db/migration-safety.ts:37; drift in either trips here.
$safetySource = [IO.File]::ReadAllText((Join-Path $root 'tools\db\migration-safety.ts'))
$remoteSource = [IO.File]::ReadAllText((Join-Path $root 'deploy\sync-dev-remote.sh'))
Assert-True ($safetySource.Contains('const MIGRATION_NAME = /^(\d+)_([a-z0-9][a-z0-9_-]*)\.sql$/i;')) 'migration-safety.ts MIGRATION_NAME changed; update the gate mirror (AFLDB-ISSUE-346)'
Assert-True ($remoteSource.Contains("AFLDB_PF_MIGRATION_NAME_RE='^([0-9]+)_([A-Za-z0-9][A-Za-z0-9_-]*)\.sql$'")) 'the gate migration-name mirror changed (AFLDB-ISSUE-346)'

# --- AFLDB-ISSUE-392: deploy/sync-dev-release.sh bash rules (G-01, J-08) and the wrapper rule (G-10, H-05, H-10). ---
foreach ($hook in $hookNames) {
  $refs = [regex]::Matches($rrCode + "`n" + $rrRemote, "[^\n]{0,3}$hook[^\n]{0,2}") | ForEach-Object { $_.Value }
  foreach ($ref in $refs) {
    Assert-True ($ref -match "\$\{${hook}:[-+]") "a hook must be referenced only as `${NAME:-} or `${NAME:+}: $ref"
  }
  Assert-True ($pinnedScript -notmatch "(?m)^$hook=") "no payload may assign the hook $hook"
}
foreach ($exec in @('"${AFLDB_RR_SYSTEMCTL:-systemctl}"', '"${AFLDB_RR_BUILD_SHIM:-}" build')) {
  Assert-True ($rrCode.Contains($exec) -or $rrRemote.Contains($exec)) "the hook must run as one quoted executable: $exec"
}
Assert-True ($rrCode -notmatch '(?m)[^"]\$\{AFLDB_RR_(SYSTEMCTL|JOURNALCTL|BUILD_SHIM):-[a-z]*\}"? ' -or $rrCode -match '"\$\{AFLDB_RR_SYSTEMCTL:-systemctl\}" "\$@"') 'hook executables must be quoted'
Assert-True ($rrCode -notmatch '(?m)(^|[;&|{(]\s*|\bthen\s+|\belse\s+|\bdo\s+)exit\b') 'the release script must not exit (functions return a status)'
Assert-True ($rrCode -notmatch '\bif\s+!') 'the release script must not use if ! (its $? is 0)'
Assert-True ($rrScript -match '(?m)^AFLDB_RR_API=[0-9]+$') 'the release script must carry its AFLDB_RR_API marker'
Assert-True ($rrCode -notmatch '(?m)(^|[;&|{(]\s*|\bthen\s+|\bdo\s+)(cd|pushd|popd)\b') 'the release script must not change directory (I-D)'
Assert-True ($rrCode -notmatch '(?m)\btrap\b') 'the release script must not set a trap (J-08)'
Assert-True ($rrCode -notmatch '(?m)local [a-z_]+="\$\(') 'no local x="$(...)" masking in the release script'
$statusFn = $rrCode.Substring($rrCode.IndexOf('afldb_rr_status() {'), $rrCode.IndexOf('afldb_rr_await_new_pid() {') - $rrCode.IndexOf('afldb_rr_status() {'))
Assert-True ($statusFn -notmatch 'host-state') 'status must never get --host-state (G-04)'
Assert-True ($rrCode.IndexOf('echo "[deploy] promoting $id"') -lt $rrCode.IndexOf('args=(promote "$id" --attended)')) 'a write must precede the promote (I-C)'
Assert-True ($rrScript.Contains('echo "[deploy] do not restart before the rollback: current names an unverified release" >&2')) 'the fixed do-not-restart literal (J-12)'
Assert-True (([regex]::Matches($rrRemote, [regex]::Escape('"$AFLDB_RR_NODE" "$AFLDB_RR_TOOLS/deploy/release.mjs"'))).Count -eq 1 -and -not $rrCode.Contains('AFLDB_RR_TOOLS/deploy/release.mjs')) 'release.mjs runs only inside afldb_rr_release (G-10)'
$directForm = '(?m)^\s*(node|"?\$AFLDB_RR_NODE"?)\s+(\S*/)?(deploy/)?release\.mjs'
Assert-True ([regex]::Matches($rrCode, $directForm).Count -eq 0 -and [regex]::Matches($rrRemote, $directForm).Count -eq 1) 'no direct release.mjs invocation outside the wrapper'
foreach ($kind in $kindScripts.Keys) {
  $direct = [regex]::Matches($kindScripts[$kind], 'node deploy/release\.mjs ([a-z-]+)') | ForEach-Object { $_.Groups[1].Value }
  Assert-True (@($direct | Where-Object { $_ -ne 'site-design-gate' }).Count -eq 0) "$kind payload: release.mjs only through the wrapper, except the ISSUE-388 site-design-gate step (H-10)"
}
$rrRemoteCode = (($rrRemote -split "`n") | Where-Object { $_ -notmatch '^\s*#' }) -join "`n"
foreach ($call in ([regex]::Matches($rrCode + "`n" + $rrRemoteCode, '(?m)afldb_(rr_call|pf_rr_check) [^\n]*') | ForEach-Object { $_.Value })) {
  if ($call -match '^afldb_rr_call\(\)|^afldb_pf_rr_check\(\)|"\$@"') { continue }
  Assert-True ($call -match "(afldb_rr_call|afldb_pf_rr_check '[^']+') [`"']\^release: [A-Z ]+") "every release.mjs call must require its anchored verdict line (H-05, J-07): $call"
}
Assert-True ($rrRemote.Contains('AFLDB_RR_TOOLS="$(realpath -e "$(mktemp -d)" 2>/dev/null)"')) 'the tool directory must be realpath-resolved (H-05)'
Assert-True ($rrRemote.Contains("git check-ignore -q `"`$marker`" 2>/dev/null || ci=`$?") -and $rrRemote.Contains('if (( ci != 1 )); then') -and $rrRemote.Contains('git cat-file -e "$AFLDB_PF_TARGET_REV:$marker"')) 'the tripwire: any check-ignore exit but 1 fails, and a tracked marker fails (J-09)'
$markerIgnored = & { $ErrorActionPreference = 'Continue'; git -C $root check-ignore -q --no-index .afldb-release-route 2>$null; $LASTEXITCODE }
$markerTracked = & { $ErrorActionPreference = 'Continue'; @(git -C $root ls-files -- .afldb-release-route 2>$null).Count }
Assert-True ($markerIgnored -eq 1 -and $markerTracked -eq 0) "the repository must neither ignore nor track .afldb-release-route (check-ignore exit $markerIgnored, tracked $markerTracked)"
# Switch rules (G-06, G-08): a building run cannot skip the restart or the health checks; -SkipBuild never promotes or rolls back.
foreach ($skip in @('SkipRestart', 'SkipHealth')) {
  $refused = $false
  $skipArgs = @{ $skip = $true }
  try { & { . $syncScript -WhatIf @skipArgs *> $null } } catch { $refused = $true }
  Assert-True $refused "the workstation must refuse a building run with -$skip"
}
$skipBuildRestart = $kindScripts['SkipBuild + restart (respawn)']
Assert-True (-not $skipBuildRestart.Contains('afldb_rr_deploy ||') -and $skipBuildRestart.Contains($loadLabel) -and $skipBuildRestart -match "(?m)^AFLDB_PF_ROUTE='restart'$") 'a -SkipBuild restart loads the script but never builds, promotes or rolls back'
Assert-True ($skipBuildRestart.IndexOf("`nafldb_pf_revalidate_before_restart`n") -gt 0 -and $skipBuildRestart.IndexOf("`nafldb_pf_revalidate_before_restart`n") -lt $skipBuildRestart.IndexOf('rc=0; afldb_rr_restart || rc=$?; [ "$rc" -eq 0 ] || exit "$rc"')) 'a -SkipBuild restart is revalidated first (45, H-01)'
Assert-True ($skipBuildRestart.IndexOf('afldb_wait_for_readiness ') -lt $skipBuildRestart.IndexOf('exit 58; }') -and $skipBuildRestart.IndexOf('rc=0; afldb_rr_restart') -lt $skipBuildRestart.IndexOf('afldb_wait_for_readiness ''')) 'a -SkipBuild restart: restart, readiness, then status (58)'
Assert-True ($pinnedScript.IndexOf($deployLine) -gt 0 -and $pinnedScript.IndexOf($deployLine) -gt $pinnedScript.IndexOf("`nafldb_pf_migration_parity`n")) 'a building payload checks the preserved state after the release script, keeping 54 (H-01, J-06)'

$tempScript = Join-Path ([IO.Path]::GetTempPath()) ("afldb-sync-dev-{0}.sh" -f [guid]::NewGuid())
try {
  foreach ($generated in @($defaultScript, $pinnedScript, $assessScript, $respawnScript, $migrateOnlyScript, $sdAccepted, $rrScript) + @($kindScripts.Values)) {
    [IO.File]::WriteAllText($tempScript, $generated, [Text.UTF8Encoding]::new($false))
    & $bash -p -n $tempScript
    Assert-True ($LASTEXITCODE -eq 0) 'generated remote Bash script failed syntax validation'
  }
} finally {
  Remove-Item -LiteralPath $tempScript -Force -ErrorAction SilentlyContinue
}

# AFLDB-ISSUE-339: the remote exit status survives powershell -File, a pipeline and Tee-Object.
$fakeBin = Join-Path ([IO.Path]::GetTempPath()) ("afldb-fake-ssh-{0}" -f [guid]::NewGuid())
New-Item -ItemType Directory -Path $fakeBin | Out-Null
try {
  # A .ps1 shim: cmd.exe's 8191-character limit cannot carry the real payload (ssh.exe takes 32767).
  Set-Content -LiteralPath (Join-Path $fakeBin 'ssh.ps1') -Value 'exit 40' -Encoding ascii
  $log = Join-Path $fakeBin 'deploy.log'
  $childExit = & {
    $ErrorActionPreference = 'Continue'
    $env:PATH = "$fakeBin;$env:PATH"
    powershell -NoProfile -ExecutionPolicy Bypass -File $syncScript -AcceptanceUrl not-a-url 2>$null | Tee-Object -FilePath $log | Out-Null
    $LASTEXITCODE
  }
  Assert-True ($childExit -eq 40) "a blocked gate (40) must survive powershell -File | Tee-Object, got $childExit"
  Assert-True ((Get-Content -LiteralPath $log -Raw) -match 'Phase:\s+execute') 'the logged pipeline must carry the run header'

  # AFLDB-ISSUE-339 R339-C: the real transport command, run by bash, with the payload damaged in
  # transit. Decoding fails before anything executes, so the shim runs it in an empty directory
  # and the status must be 47 through powershell -File | Tee-Object. (The full decoder matrix,
  # including a missing decoder and a complete payload, is tests/sync-dev-remote.test.sh.)
  $transportTemplate = ([IO.File]::ReadAllText((Join-Path $root 'deploy\sync-dev-transport.sh')) -replace "`r", '').Trim()
  Assert-True ($transportTemplate -notmatch '"') 'the transport command must hold no double quote (Windows PowerShell 5.1 does not escape them for ssh.exe)'
  Assert-True ($transportTemplate -notmatch 'bash -s') 'the transport must not stream a decoder pipeline into bash -s'
  $shim = @'
param([string] $Target, [string] $Command)
$mode = $env:AFLDB_FAKE_SSH_MODE
$m = [regex]::Match($Command, "'([A-Za-z0-9+/=]{40,})'")
if (-not $m.Success) { exit 90 }
$p = $m.Groups[1].Value
$bad = switch ($mode) {
  'truncate' {
    $cut = [int]($p.Length / 2)
    $p.Substring(0, ($cut - ($cut % 4)))
  }
  'invalid'  { '!!!not-base64!!!' }
  'corrupt'  { [Convert]::ToBase64String([byte[]](31, 139, 8, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9)) }
}
$Command = $Command.Replace($p, $bad)
$work = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid())
New-Item -ItemType Directory -Path $work | Out-Null
Push-Location $work
try {
  # Replay the received command without a second long Windows command-line handoff.
  $transportFile = Join-Path $work 'transport.sh'
  [IO.File]::WriteAllText($transportFile, $Command, [Text.UTF8Encoding]::new($false))
  $env:PATH = Split-Path -Parent $env:AFLDB_FAKE_BASH
  & $env:AFLDB_FAKE_BASH -p $transportFile
  $code = $LASTEXITCODE
} finally {
  Pop-Location
  Remove-Item -LiteralPath $work -Recurse -Force
}
exit $code
'@
  Set-Content -LiteralPath (Join-Path $fakeBin 'ssh.ps1') -Value $shim -Encoding ascii
  $stderrLog = Join-Path $fakeBin 'transport.stderr.log'
  foreach ($mode in @('truncate', 'invalid', 'corrupt')) {
    $childExit = & {
      $ErrorActionPreference = 'Continue'
      $env:PATH = "$fakeBin;$env:PATH"; $env:AFLDB_FAKE_SSH_MODE = $mode; $env:AFLDB_FAKE_BASH = $bash
      powershell -NoProfile -ExecutionPolicy Bypass -File $syncScript -AcceptanceUrl not-a-url 2>$stderrLog | Tee-Object -FilePath $log | Out-Null
      $LASTEXITCODE
    }
    $diagnostic = Get-Content -LiteralPath $stderrLog -Raw
    if ($childExit -ne 47 -or $diagnostic -notmatch 'could\s+not\s+be\s+decoded\s+completely') {
      throw "a $mode payload must report a decode failure and exit 47 through powershell -File | Tee-Object, got $childExit`nBash: $bash`nChild stderr:`n$diagnostic"
    }
  }
} finally {
  Remove-Item -LiteralPath $fakeBin -Recurse -Force -ErrorAction SilentlyContinue
}

# AFLDB-ISSUE-390: a NATIVE ssh that writes to stderr must not halt the run when the caller redirects the script's streams
# inside PowerShell (*>). Git's msys env.exe stands in for ssh.exe: it cannot run the target, prints an error on stderr and
# exits 127. Before the fix the first stderr line became a terminating NativeCommandError (exit 1); now the remote status
# (127) is returned. The guard itself is asserted statically too.
Assert-True ($syncText -match "(?s)\`$ErrorActionPreference = 'Continue'\s+try \{\s+ssh \`$SshTarget \`$transportCommand\s+\`$remoteExit = \`$LASTEXITCODE\s+\} finally \{\s+\`$ErrorActionPreference = \`$sshPreference") 'the native ssh call must run under Continue and restore the preference (AFLDB-ISSUE-390)'
$msysEnv = Join-Path (Split-Path -Parent $bash) 'env.exe'
if (Test-Path -LiteralPath $msysEnv) {
  $nativeBin = Join-Path ([IO.Path]::GetTempPath()) ("afldb-native-ssh-{0}" -f [guid]::NewGuid())
  New-Item -ItemType Directory -Path $nativeBin | Out-Null
  try {
    Copy-Item -LiteralPath $msysEnv -Destination (Join-Path $nativeBin 'ssh.exe')
    $redirectLog = Join-Path $nativeBin 'redirected.log'
    $redirectExit = & {
      $ErrorActionPreference = 'Continue'
      $env:PATH = "$nativeBin;$(Split-Path -Parent $bash);$env:PATH"
      powershell -NoProfile -ExecutionPolicy Bypass -Command "& '$syncScript' -AcceptanceUrl not-a-url *> '$redirectLog'; exit `$LASTEXITCODE" 2>$null | Out-Null
      $LASTEXITCODE
    }
    $redirected = Get-Content -LiteralPath $redirectLog -Raw
    Assert-True ($redirectExit -eq 127 -and $redirected -match 'Remote deployment exited 127') "a native ssh stderr line under *> must not halt the run: expected the remote status 127, got $redirectExit (AFLDB-ISSUE-390)"
    Write-Output "ISSUE-390: native ssh stderr under *> redirection returned the remote status $redirectExit"
  } finally {
    Remove-Item -LiteralPath $nativeBin -Recurse -Force -ErrorAction SilentlyContinue
  }
} else {
  throw "AFLDB-ISSUE-390 case needs Git for Windows' msys env.exe beside $bash"
}

# Generated payloads for the end-to-end cases in tests/sync-dev-remote.test.sh (SYNC_DEV_GENERATED_DIR).
if ($ExportDir) {
  New-Item -ItemType Directory -Force -Path $ExportDir | Out-Null
  # AFLDB-ISSUE-392: the release root, the service port and short readiness bounds are substituted per case by the harness.
  $common = @{ ProjectDir = '/__PROJECT__'; RemoteRef = 'dev-v2-main'; ExpectedBranch = 'dev-v2-main'; ExpectedRevision = $pin; RestartMethod = 'respawn'
    ReleaseRoot = '/__RELEASES__'; HealthUrl = 'http://127.0.0.1:39999/api/health'; ReadinessTimeoutSeconds = 4; ReadinessIntervalSeconds = 1 }
  $exec = & { . $syncScript -WhatIf @common *> $null; $remoteScript }
  $assess = & { . $syncScript -WhatIf -Phase assess @common *> $null; $remoteScript }
  [IO.File]::WriteAllText((Join-Path $ExportDir 'gen-execute.sh'), $exec, [Text.UTF8Encoding]::new($false))
  [IO.File]::WriteAllText((Join-Path $ExportDir 'gen-assess.sh'), $assess, [Text.UTF8Encoding]::new($false))
  # AFLDB-ISSUE-346: the migration-only route (ledger values are substituted per case).
  $migrateOnly = & { . $syncScript -WhatIf @common -SkipBuild -SkipRestart -ExpectedLedgerBefore 2 -ExpectedLedgerAfter 3 *> $null; $remoteScript }
  [IO.File]::WriteAllText((Join-Path $ExportDir 'gen-migrate-only.sh'), $migrateOnly, [Text.UTF8Encoding]::new($false))
  $autoArgs = $common.Clone(); $autoArgs['RestartMethod'] = 'auto'
  $auto = & { . $syncScript -WhatIf @autoArgs *> $null; $remoteScript }
  [IO.File]::WriteAllText((Join-Path $ExportDir 'gen-execute-auto.sh'), $auto, [Text.UTF8Encoding]::new($false))
  $skipBuild = & { . $syncScript -WhatIf @common -SkipBuild *> $null; $remoteScript }
  [IO.File]::WriteAllText((Join-Path $ExportDir 'gen-skipbuild.sh'), $skipBuild, [Text.UTF8Encoding]::new($false))
  Write-Output "exported gen-execute.sh, gen-execute-auto.sh, gen-skipbuild.sh, gen-assess.sh and gen-migrate-only.sh to $ExportDir"
}

Write-Output 'PASS: sync-dev PowerShell/static integration (AFLDB-ISSUE-339 gate ordering, refusals, transport, exit status; AFLDB-ISSUE-346 migration-only route)'
