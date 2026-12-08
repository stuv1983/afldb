param(
  [string] $ExportDir = '',
  [string] $GitBashPath = ''
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = Split-Path -Parent $PSScriptRoot
$syncScript = Join-Path $root 'deploy\sync-dev.ps1'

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
# AFLDB-ISSUE-388: the build is pinned to the gated site design (AFLDB_SITE_DESIGN); no unpinned build may remain.
$buildLine = "`nAFLDB_SITE_DESIGN=`"`$AFLDB_SD_DESIGN`" npm run build`n"
Assert-True ($pinnedScript.Contains($migrateLine)) 'the migration must run pinned to --target dev with the target/DSN variables removed'
Assert-True ($pinnedScript -notmatch "(?m)^npm run db:migrate") 'no unpinned db:migrate may remain'
foreach ($mutation in @('git switch --no-guess', $ffLine, "`nnpm ci`n", $migrateLine, $buildLine, 'kill "$AFLDB_OLD_PID"')) {
  Assert-True ($pinnedScript.IndexOf($mutation) -gt $gateAt) "the gate must precede: $mutation"
}
Assert-True ($pinnedScript.IndexOf('afldb_pf_revalidate_before_migration') -lt $pinnedScript.IndexOf($migrateLine)) 'migration must be revalidated first'
Assert-True ($pinnedScript.IndexOf("`nafldb_pf_migration_parity`n") -gt $pinnedScript.IndexOf($migrateLine)) 'post-migration parity must follow the migration'
Assert-True ($pinnedScript.IndexOf("`nafldb_pf_migration_parity`n") -lt $pinnedScript.IndexOf($buildLine)) 'parity must be proven before the build'
Assert-True ($pinnedScript.IndexOf("`nafldb_pf_revalidate_before_restart`n") -lt $pinnedScript.IndexOf('kill "$AFLDB_OLD_PID"')) 'restart must be revalidated first'
Assert-True ($pinnedScript.IndexOf('unset AFLDB_PF_NOW AFLDB_PF_MEMINFO') -lt $pinnedScript.IndexOf("AFLDB_PF_PHASE='execute'")) 'test-only clock/meminfo hooks must be cleared'
Assert-True ($pinnedScript.Contains("`ntrap 'afldb_pf_finish `$?' EXIT`n")) 'the final exit status must be recorded'
# AFLDB-ISSUE-388: the site design gate runs after the install, the migration and its parity (it needs the new revision and its
# node_modules) and before the build; it resolves with --check only (no write), reads the SERVING design, and cannot be bypassed.
$sdGateLabel = "echo '[deploy] >>> site design gate (after install and migration, before the build)'"
$sdBuildLabel = "echo '[deploy] >>> build Next.js standalone output'"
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
Assert-True ($pinnedScript.IndexOf($sdBuildLabel) -lt $pinnedScript.IndexOf("echo '[deploy] >>> capture standalone build identity'")) 'build identity is captured after the build'
Assert-True ($defaultScript -match "(?m)^AFLDB_SD_ACCEPT=''$" -and $defaultScript -match "(?m)^AFLDB_SD_SEASON='1964'$" -and $defaultScript -match "(?m)^AFLDB_SD_CLUB='fitzroy'$" -and
  $defaultScript -match "(?m)^AFLDB_SD_WORKERS='4'$" -and $defaultScript -match "(?m)^AFLDB_SD_PLAYER=''$" -and $defaultScript -match "(?m)^AFLDB_SD_URL='http://127\.0\.0\.1:3100'$") 'default site design inputs are missing'
$sdAccepted = & { . $syncScript -WhatIf -AcceptSiteDesign 'stats-desk' -SiteDesignPlayer 'jack-dyer-6244' -SiteDesignSeason 1965 -SiteDesignClub 'collingwood' -SiteDesignWorkers 2 -HealthUrl 'http://127.0.0.1:3101/api/health' *> $null; $remoteScript }
foreach ($line in @("AFLDB_SD_ACCEPT='stats-desk'", "AFLDB_SD_PLAYER='jack-dyer-6244'", "AFLDB_SD_SEASON='1965'", "AFLDB_SD_CLUB='collingwood'", "AFLDB_SD_WORKERS='2'", "AFLDB_SD_URL='http://127.0.0.1:3101'")) {
  Assert-True ($sdAccepted -match "(?m)^$([regex]::Escape($line))$") "the site design input was not generated: $line"
}
# R4-388-04: the unreachable-serving-with-accept path is the gate's alone (release.mjs site-design-gate: tests/deploy-release.test.ts
# evaluateSiteDesignGate; the real payload end to end: tests/sync-dev-remote.test.sh). Here: the accepted design always reaches the gate.
Assert-True ($sdAccepted.Contains('--accept-site-design "$AFLDB_SD_ACCEPT"')) 'the accepted design must reach the gate even when the serving design cannot be read'
# After the restart and readiness: the per-worker check, before the preserved-state verification.
$sdCheckLabel = "echo '[deploy] >>> verify the site design on every worker'"
$sdCheckAt = $pinnedScript.IndexOf($sdCheckLabel)
Assert-True ($sdCheckAt -gt $pinnedScript.IndexOf("echo '[deploy] >>> wait for healthy service readiness'")) 'the per-worker check must follow readiness'
Assert-True ($sdCheckAt -lt $pinnedScript.IndexOf("echo '[deploy] >>> verify preserved state'")) 'the per-worker check must precede the preserved-state verification'
Assert-True ($sdCheckAt -gt $pinnedScript.IndexOf('kill "$AFLDB_OLD_PID"')) 'the per-worker check must follow the restart'
Assert-True ($pinnedScript.Contains('node deploy/release.mjs site-design-check --url "$AFLDB_SD_URL" --expect "$AFLDB_SD_DESIGN" --season "$AFLDB_SD_SEASON" --club "$AFLDB_SD_CLUB" --player "$AFLDB_SD_PLAYER" --workers "$AFLDB_SD_WORKERS" --expect-build "$AFLDB_BUILT_BUILD_ID"')) 'the per-worker check must name the resolved design, the workers and the built BUILD_ID'
Assert-True ($pinnedScript.Contains('exit 49')) 'a failed per-worker check must exit 49'
# AFLDB-ISSUE-388 (PR #41 review): the build bakes the GATED design, never a selection saved after the gate, and the record it
# wrote is compared with that design before any restart (exit 51: the in-place tree is already replaced).
Assert-True ($pinnedScript -notmatch '(?m)^npm run build') 'no unpinned npm run build may remain'
$sdBakeCheck = 'node -e ''process.exit(require("./site-design.build.json").design===process.argv[1]?0:1)'' "$AFLDB_SD_DESIGN" || {'
$sdBakeAt = $pinnedScript.IndexOf($sdBakeCheck)
Assert-True ($sdBakeAt -gt $pinnedScript.IndexOf($buildLine)) 'the baked design must be checked after the build'
Assert-True ($sdBakeAt -lt $pinnedScript.IndexOf("`nafldb_pf_revalidate_before_restart`n") -and $sdBakeAt -lt $pinnedScript.IndexOf('kill "$AFLDB_OLD_PID"')) 'the baked design must be checked before the restart'
Assert-True ($pinnedScript.Substring($sdBakeAt, 340).Contains('exit 51; }')) 'a build that did not bake the gated design must exit 51 (the in-place tree is already replaced)'
# PR #41 re-review: `next build` replaces .next/standalone in place and server-cluster.mjs loads every (re-)forked worker from it,
# so the pinned resolution is proven BEFORE the build, with --check (writes nothing): exit 50, the tree untouched.
$sdPinCheck = "`nAFLDB_SD_PIN=`"`$(AFLDB_SITE_DESIGN=`"`$AFLDB_SD_DESIGN`" ./node_modules/.bin/tsx tools/build/resolve-site-design.ts --check)`" || AFLDB_SD_PIN=refused`n"
$sdPinAt = $pinnedScript.IndexOf($sdPinCheck)
Assert-True ($sdPinAt -gt $pinnedScript.IndexOf($sdBuildLabel) -and $sdPinAt -lt $pinnedScript.IndexOf($buildLine)) 'the pinned resolution must be proven in the build step, before npm run build'
$sdPinTest = '[ "$AFLDB_SD_PIN" = "{\"design\":\"$AFLDB_SD_DESIGN\",\"source\":\"env\"}" ] || {'
$sdPinTestAt = $pinnedScript.IndexOf($sdPinTest)
Assert-True ($sdPinTestAt -gt $sdPinAt -and $sdPinTestAt -lt $pinnedScript.IndexOf($buildLine)) 'the pinned resolution must be compared with the gated design (source env) before the build'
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
Assert-True ($issue107Script -match [regex]::Escape('"$AFLDB_BUILT_BUILD_ID"')) 'ISSUE-107 build identity was expanded on the workstation'
Assert-True ($defaultScript -match "(?m)^AFLDB_PF_ALLOW_DIRTY='0'$") 'default dirty-tree classification (inside the gate) is missing'
Assert-True ($defaultScript -match 'afldb_wait_for_readiness.+ 120 2 ') 'default readiness bounds are missing'
Assert-True ($customScript -match "(?m)^AFLDB_PF_ALLOW_DIRTY='1'$") 'AllowDirtyServer was not made explicit remotely'
Assert-True ($customScript -match 'afldb_wait_for_readiness.+ 90 3 ') 'custom readiness bounds were not propagated'
Assert-True (([regex]::Matches($defaultScript, 'sudo -n systemctl restart')).Count -eq 1) 'remote script must attempt sudo restart exactly once'
Assert-True (([regex]::Matches($defaultScript, 'kill "\$AFLDB_OLD_PID"')).Count -eq 1) 'Restart= fallback must terminate MainPID exactly once'
Assert-True ($defaultScript -notmatch 'git\s+(?:clean|reset)') 'remote script must not clean or reset the checkout'

function ConvertFrom-Payload([string] $Payload) {
  $gz = New-Object IO.Compression.GZipStream((New-Object IO.MemoryStream(, [Convert]::FromBase64String($Payload))), [IO.Compression.CompressionMode]::Decompress)
  $reader = New-Object IO.StreamReader($gz, [Text.UTF8Encoding]::new($false)); $text = $reader.ReadToEnd(); $reader.Close(); return $text
}
$payload = & { . $syncScript -WhatIf *> $null; $remotePayload }
Assert-True ((ConvertFrom-Payload $payload) -ceq $defaultScript) 'gzip+base64 transport changed the remote script'
Assert-True ($payload.Length -le 24000) 'generated SSH payload exceeds the enforced safety limit'
# The largest variant actually used (AFLDB-ISSUE-336 DEV procedure step 6): pinned + ISSUE-107 gate.
$pinnedGatePayload = & {
  . $syncScript -WhatIf -RemoteRef 'dev/v2-main' -ExpectedBranch 'dev/v2-main' -ExpectedRevision $pin -Issue107Gate *> $null
  $remotePayload
}
Assert-True ($pinnedGatePayload.Length -le 24000) 'the pinned ISSUE-107-gated SSH payload exceeds the enforced safety limit'
# AFLDB-ISSUE-388: the largest generated variant (pinned, ISSUE-107 gate, accepted design change with the player check), with
# worst-case inputs: the longest design name in SITE_DESIGN_NAMES (deploy/release.mjs), the longest club slug and a long
# 6-digit-id player slug, plus the inputs every real execute run supplies (long backup and artifact paths, an approval window,
# an approved ledger transition; the default RequiredConfig and ConflictTimers lists). It must keep at least 300 characters
# of headroom for inputs this case does not model.
$designNames = [regex]::Matches([regex]::Match((Get-Content -Raw (Join-Path $root 'deploy/release.mjs')), 'SITE_DESIGN_NAMES = Object\.freeze\(\[([^\]]+)\]').Groups[1].Value, "'([a-z-]+)'") | ForEach-Object { $_.Groups[1].Value }
Assert-True ($designNames.Count -ge 2) 'SITE_DESIGN_NAMES could not be read from deploy/release.mjs'
$longestDesign = $designNames | Sort-Object Length -Descending | Select-Object -First 1
$worstWorkspace = '/mnt/ssd/afldb/workspaces/i388-p1a-dev-deploy-20261209T000000Z'
$worstInputs = @{
  RemoteRef = 'dev/v2-main'; ExpectedBranch = 'dev/v2-main'; ExpectedRevision = $pin; Issue107Gate = $true
  AcceptSiteDesign = $longestDesign; SiteDesignClub = 'greater-western-sydney'; SiteDesignPlayer = 'christian-petracca-anderson-123456'
  SiteDesignSeason = 2026; SiteDesignWorkers = 16
  BackupDir = "$worstWorkspace/backup-20261209T000000Z"; ArtifactArchive = "$worstWorkspace/dev-app-vf-apb8d5Sn0h03utlRh0.tar"
  ApprovalWindowStart = '2026-12-09T08:00:00+11:00'; ApprovalWindowEnd = '2026-12-09T20:00:00+11:00'
  ExpectedLedgerBefore = 119; ExpectedLedgerAfter = 119
}
$largestPayload = & {
  . $syncScript -WhatIf @worstInputs *> $null
  $remotePayload
}
$largestHeadroom = 24000 - $largestPayload.Length
Assert-True ($largestPayload.Length -le 24000) 'the largest (pinned, gated, accepted, worst-case inputs) SSH payload exceeds the enforced safety limit'
Assert-True ($largestHeadroom -ge 300) "the largest SSH payload leaves only $largestHeadroom characters of headroom (at least 300 required)"
Write-Output "payload base64 characters: default $($payload.Length); pinned+Issue107Gate $($pinnedGatePayload.Length); worst case (pinned, Issue107Gate, accept $longestDesign, long club/player/backup/artifact, window, ledger) $($largestPayload.Length), headroom $largestHeadroom (limit 24000)"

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
Assert-True (([regex]::Matches($respawnScript, '(?m)^kill "\$AFLDB_OLD_PID"$')).Count -eq 1) 'a respawn deploy must terminate MainPID exactly once'
Assert-True ($respawnScript.IndexOf('kill "$AFLDB_OLD_PID"') -gt $respawnScript.IndexOf('npm run build')) 'the respawn must come after the build'
Assert-True ($respawnScript.IndexOf('kill "$AFLDB_OLD_PID"') -lt $respawnScript.IndexOf('afldb_wait_for_readiness ')) 'readiness must be polled after the respawn'
Assert-True ($respawnScript -match [regex]::Escape('"$AFLDB_BUILT_BUILD_ID"')) 'a respawn deploy must keep the ISSUE-107 build identity'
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
Assert-True ($pinnedScript.Contains('built BUILD_ID:') -and -not $pinnedScript.Contains('serving BUILD_ID (not rebuilt)')) 'a building deploy keeps its built BUILD_ID step'
$migrateOnlyPayload = & { . $syncScript -WhatIf @migrateOnlyArgs *> $null; $remotePayload }
Assert-True ((ConvertFrom-Payload $migrateOnlyPayload) -ceq $migrateOnlyScript -and $migrateOnlyPayload.Length -le 24000) 'migration-only payload transport or size'
# The gate's migration-name pattern mirrors tools/db/migration-safety.ts:37; drift in either trips here.
$safetySource = [IO.File]::ReadAllText((Join-Path $root 'tools\db\migration-safety.ts'))
$remoteSource = [IO.File]::ReadAllText((Join-Path $root 'deploy\sync-dev-remote.sh'))
Assert-True ($safetySource.Contains('const MIGRATION_NAME = /^(\d+)_([a-z0-9][a-z0-9_-]*)\.sql$/i;')) 'migration-safety.ts MIGRATION_NAME changed; update the gate mirror (AFLDB-ISSUE-346)'
Assert-True ($remoteSource.Contains("AFLDB_PF_MIGRATION_NAME_RE='^([0-9]+)_([A-Za-z0-9][A-Za-z0-9_-]*)\.sql$'")) 'the gate migration-name mirror changed (AFLDB-ISSUE-346)'

$tempScript = Join-Path ([IO.Path]::GetTempPath()) ("afldb-sync-dev-{0}.sh" -f [guid]::NewGuid())
try {
  foreach ($generated in @($defaultScript, $pinnedScript, $assessScript, $respawnScript, $migrateOnlyScript, $sdAccepted)) {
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

# Generated payloads for the end-to-end cases in tests/sync-dev-remote.test.sh (SYNC_DEV_GENERATED_DIR).
if ($ExportDir) {
  New-Item -ItemType Directory -Force -Path $ExportDir | Out-Null
  $common = @{ ProjectDir = '/__PROJECT__'; RemoteRef = 'dev-v2-main'; ExpectedBranch = 'dev-v2-main'; ExpectedRevision = $pin; RestartMethod = 'respawn' }
  $exec = & { . $syncScript -WhatIf @common *> $null; $remoteScript }
  $assess = & { . $syncScript -WhatIf -Phase assess @common *> $null; $remoteScript }
  [IO.File]::WriteAllText((Join-Path $ExportDir 'gen-execute.sh'), $exec, [Text.UTF8Encoding]::new($false))
  [IO.File]::WriteAllText((Join-Path $ExportDir 'gen-assess.sh'), $assess, [Text.UTF8Encoding]::new($false))
  # AFLDB-ISSUE-346: the migration-only route (ledger values are substituted per case).
  $migrateOnly = & { . $syncScript -WhatIf @common -SkipBuild -SkipRestart -ExpectedLedgerBefore 2 -ExpectedLedgerAfter 3 *> $null; $remoteScript }
  [IO.File]::WriteAllText((Join-Path $ExportDir 'gen-migrate-only.sh'), $migrateOnly, [Text.UTF8Encoding]::new($false))
  Write-Output "exported gen-execute.sh, gen-assess.sh and gen-migrate-only.sh to $ExportDir"
}

Write-Output 'PASS: sync-dev PowerShell/static integration (AFLDB-ISSUE-339 gate ordering, refusals, transport, exit status; AFLDB-ISSUE-346 migration-only route)'
