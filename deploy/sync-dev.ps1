<#
.SYNOPSIS
Sync AFLDB's development server from Git and redeploy the app.

.DESCRIPTION
Runs the routine deployment documented in docs/deployment.md on the dev
server over SSH:

  fast-forward to the assessed revision
  npm ci
  npm run db:migrate
  build a release OUTSIDE the serving tree, promote it, restart, check
  (AFLDB-ISSUE-392: deploy/release.mjs through deploy/sync-dev-release.sh)

The script is designed to be run from a Windows workstation:

  powershell -ExecutionPolicy Bypass -File .\deploy\sync-dev.ps1

For AFLDB-ISSUE-107's controlled Linux-dev deployment, first ensure the dev
host has AFLDB_TRACE_REQUESTS=on, AFLDB_WORKERS=4 and AFLDB_POOL_MAX=10, then
add -Issue107Gate. That mode refuses skipped install/build/restart/health
steps and proves the built BUILD_ID equals the live x-afldb-build header.

It does not push local changes. Commit and push first, then run this.

-ExpectedRevision <40-hex commit> pins the deploy: instead of `git pull
--ff-only` (whatever the upstream tip is at that moment), the checked-out branch
is fast-forwarded to exactly that commit, which must already be published on the
branch's upstream; a detached HEAD, an unpublished pin or a diverged branch is
refused before install, migration or build (sync-dev-remote.sh,
afldb_checkout_pinned_revision). Combine with -RemoteRef <branch> to select the
branch first.

-RestartMethod selects how the service is restarted. 'auto' (default) tries a
non-interactive privileged restart and falls back to the respawn below when that
is unavailable. 'respawn' never invokes sudo: it requires the unit's
Restart=always, sends SIGTERM to the unit's MainPID (server-cluster.mjs stops its
workers and exits within 5 s; KillMode=mixed), and systemd starts the unit again
after RestartSec; a new MainPID must appear within 60 s, then readiness is polled.
The unit, its environment file and the timers are not touched.

DEPLOY GATE (AFLDB-ISSUE-339). Every run executes afldb_deploy_gate on the host
after `git fetch` and before any checkout change, install, migration, build or
restart. It reports every safely discoverable blocker at once and writes a
timestamped, secret-free record under -EvidenceDir. It checks: expected host,
repository and origin; the exact operational-file allowlist; target branch,
namespace collisions (dev versus dev/v2-main), upstream and a published pin
(a reviewed pin behind the published tip is allowed; local main is preserved,
never deployed); .env names (never values); disk, memory and the service's Node
runtime; running afldb-* jobs and writer timers inside the deploy window; the
owner approval window; acceptance-address reachability from this workstation;
database identity, ledger names and checksums against the target revision and
an explicitly approved migration transition (-ExpectedLedgerBefore/-After;
none pending by default); a verified backup (-BackupDir) and a recoverable
artifact of the serving build (-ArtifactArchive).

  -Phase assess   gate only; nothing changes. Exit 0 READY, 40 BLOCKED,
                  41 PREPARATION REQUIRED (backup, artifact, window, access).
  -Phase execute  (default) the gate must be READY; then checkout (42),
                  pre-migration (43), post-migration parity (44), pre-restart
                  (45) and preserved-state (46) revalidations stop the run.

MIGRATION-ONLY ROUTE (AFLDB-ISSUE-346). `-Phase execute -SkipBuild -SkipRestart` with a pin and an
approved transition applies exactly the approved migrations through the same gate, binding, child line
and parity check, and neither builds nor restarts. The checkout (and npm ci) still advance to the pin;
the old build keeps serving until a full deploy at the same pin follows. Never run db:migrate by hand.

SITE DESIGN GATE (AFLDB-ISSUE-388). A run that builds (no -SkipBuild) first resolves the design the build would
bake (tools/build/resolve-site-design.ts --check, which writes nothing) and reads the design DEV is SERVING from
the running service (`release.mjs site-design-gate`, `/` with a minted beta claim). The step runs after the
fast-forward, npm ci and migrations (the resolver needs the new revision and its node_modules) and before
`npm run build`; "writes nothing" is true of the gate and of the build it stops, not of the steps before it.
It refuses (exit 48) when the serving design is unreachable or ambiguous, or differs from the resolved design,
unless -AcceptSiteDesign <design> names the RESOLVED design; a resolution from source env-unready is refused
always. The build is then pinned to the gated design (AFLDB_SITE_DESIGN, so a selection saved meanwhile cannot
reach it): the pinned resolution is proven first (exit 50, nothing built), and the record the build wrote must name
it, else exit 51 with no restart; the build replaced .next/standalone in place, so DEV must be rebuilt or restored.
After the restart and readiness, `release.mjs site-design-check --workers N` must pass (exit 49):
-SiteDesignSeason (default 1964), -SiteDesignClub (default fitzroy), -SiteDesignWorkers (default 4) and
-SiteDesignPlayer, a player slug-id OUTSIDE the prebuilt 500 (they depend on view counts, so there is no safe
default). Without -SiteDesignPlayer an unchanged design skips the check and says so; a CHANGING design is refused
by the gate until it is given. docs/deployment.md, "Site design releases".

RELEASE ROUTE (AFLDB-ISSUE-392). DEV serves -ReleaseRoot/current (default /home/arm/afldb-releases), as production
does (docs/deployment.md §3a). A run that builds never touches the serving tree: after the site design gate it loads
deploy/sync-dev-release.sh from the COMMITTED blob at the pin (56 if it cannot), checks the service runs `current` (57),
builds the candidate with `release.mjs build --afldb-env development` (52: nothing switched), checks its design and
`verify` (51), promotes it (53: refused, nothing switched), restarts, then readiness, `status --expect` and the
site-design-check. A failed step after the promote rolls DEV back to the pre-run release when this run applied no
migration (54, verified), else stops with state-dependent commands (55). A building run cannot skip the restart or the
health checks. A -SkipBuild run with a restart restarts `current` and checks it (58 if status fails); migration-only is
unchanged. The gate adds the route checks (route state, current verified, verify, host gate, .env names and tracing, the
release script's API, the route tripwire .afldb-release-route). Never redirect this script's output in PowerShell.

The remote exit status is returned as this script's exit code. -WhatIf only
generates the payload; it never contacts the host and is not an inspection mode.
#>

[CmdletBinding(SupportsShouldProcess = $true)]
param(
  [string] $SshTarget = 'arm@10.0.40.100',
  [string] $ProjectDir = '/home/arm/projects/afldb',
  [string] $ServiceName = 'afldb',
  [string] $HealthUrl = 'http://127.0.0.1:3100/api/health',
  [string] $RemoteRef = '',
  [ValidatePattern('^([0-9a-f]{40})?$')]
  [string] $ExpectedRevision = '',
  [ValidateRange(1, 600)]
  [int] $ReadinessTimeoutSeconds = 120,
  [ValidateRange(1, 30)]
  [int] $ReadinessIntervalSeconds = 2,
  [switch] $SkipInstall,
  [switch] $SkipMigrate,
  [switch] $SkipBuild,
  [switch] $SkipRestart,
  [switch] $SkipHealth,
  [switch] $AllowDirtyServer,
  [switch] $NoPrune,
  [switch] $Issue107Gate,
  [ValidateSet('auto', 'respawn')]
  [string] $RestartMethod = 'auto',
  [ValidateSet('assess', 'execute')]
  [string] $Phase = 'execute',
  [string] $ExpectedHost = 'streamanator',
  [string] $ExpectedOrigin = 'git@github.com-afldb-deploy:stuv1983/afldb.git',
  [string] $ExpectedBranch = '',
  [string] $ExpectedUpstream = 'origin/main',
  [ValidateRange(-1, 9999)]
  [int] $ExpectedLedgerBefore = -1,
  [ValidateRange(-1, 9999)]
  [int] $ExpectedLedgerAfter = -1,
  [ValidatePattern('^[A-Z][A-Z0-9_]*$')]
  [string] $DsnName = 'AFLDB_OWNER_DATABASE_URL',
  [string] $ExpectedDatabase = 'afldb_dev',
  [string[]] $RequiredConfig = @('DATABASE_URL', 'AFLDB_OWNER_DATABASE_URL', 'AFLDB_AUTH_DATABASE_URL',
    'AFLDB_SESSION_SECRET', 'AFLDB_ENV', 'AFLDB_BASE_URL', 'PORT', 'AFLDB_WORKERS', 'AFLDB_POOL_MAX'),
  [ValidateRange(1, 500)]
  [int] $MinFreeGiB = 10,
  [ValidateRange(256, 65536)]
  [int] $MinMemAvailableMiB = 2100,
  [string[]] $ConflictTimers = @('afldb-settle-afl-api', 'afldb-settle-afltables', 'afldb-email-intake'),
  [ValidateRange(5, 720)]
  [int] $ConflictWindowMinutes = 45,
  [string] $ApprovalWindowStart = '',
  [string] $ApprovalWindowEnd = '',
  [string] $BackupDir = '',
  [ValidateRange(1, 72)]
  [int] $MaxBackupAgeHours = 12,
  [string] $ArtifactArchive = '',
  [string] $AcceptanceUrl = 'http://10.0.40.100:8090/beta',
  [string] $EvidenceDir = '/mnt/ssd/afldb/records/deploy-preflight',
  # AFLDB-ISSUE-388: names the design the build RESOLVES (never the serving one) to accept a change or an unreadable serving design.
  [ValidatePattern('^(classic|footy-record|stats-desk|club-archive)?$')]
  [string] $AcceptSiteDesign = '',
  [ValidateRange(1800, 2999)]
  [int] $SiteDesignSeason = 1964,
  [ValidatePattern('^[a-z0-9]+(-[a-z0-9]+)*$')]
  [string] $SiteDesignClub = 'fitzroy',
  # A player slug-id outside the prebuilt 500 (src/app/players/[slug]/page.tsx generateStaticParams), e.g. a long-forgotten debutant.
  [ValidatePattern('^([a-z0-9]+(-[a-z0-9]+)*-[0-9]+)?$')]
  [string] $SiteDesignPlayer = '',
  [ValidateRange(1, 64)]
  [int] $SiteDesignWorkers = 4,
  # AFLDB-ISSUE-392: the release root DEV serves from (an absolute Linux path outside the checkout).
  [string] $ReleaseRoot = '/home/arm/afldb-releases'
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Assert-Command {
  param([Parameter(Mandatory = $true)][string] $Name)

  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "Required command '$Name' was not found on PATH."
  }
}

function Escape-BashSingleQuoted {
  param([Parameter(Mandatory = $true)][string] $Value)

  return "'" + ($Value -replace "'", "'\''") + "'"
}

function Add-RemoteCommand {
  param(
    [System.Collections.Generic.List[string]] $Commands,
    [Parameter(Mandatory = $true)][string] $Command
  )

  $Commands.Add($Command) | Out-Null
}

function Add-RemoteStep {
  param(
    [System.Collections.Generic.List[string]] $Commands,
    [Parameter(Mandatory = $true)][string] $Label,
    [Parameter(Mandatory = $true)][string] $Command
  )

  $safeLabel = $Label -replace "'", "'\''"
  Add-RemoteCommand $Commands "echo '[deploy] >>> $safeLabel'"
  Add-RemoteCommand $Commands $Command
}

Assert-Command ssh

if ($Issue107Gate -and ($SkipInstall -or $SkipBuild -or $SkipRestart -or $SkipHealth)) {
  throw '-Issue107Gate requires install, build, restart and health checks; do not combine it with their skip switches.'
}
# AFLDB-ISSUE-392 switch rules: a run that builds always promotes, so it must also restart and run every check.
if (-not $SkipBuild -and ($SkipRestart -or $SkipHealth)) {
  throw 'A building run promotes a release, so it must restart and check it: do not combine -SkipRestart or -SkipHealth with a build (use -SkipBuild).'
}
$route = if (-not $SkipBuild) { 'build' } elseif (-not $SkipRestart) { 'restart' } else { 'none' }
if (-not $SkipBuild -and -not $PSBoundParameters.ContainsKey('MinMemAvailableMiB')) { $MinMemAvailableMiB = 3300 }
if ($ReleaseRoot -notmatch '^/[A-Za-z0-9._/-]+$' -or $ReleaseRoot -match '(^|/)\.\.?(/|$)|//' -or $ReleaseRoot.TrimEnd('/') -eq '' -or
    $ReleaseRoot.TrimEnd('/') -eq $ProjectDir.TrimEnd('/') -or $ReleaseRoot.StartsWith($ProjectDir.TrimEnd('/') + '/')) {
  throw "-ReleaseRoot must be an absolute Linux path outside -ProjectDir: '$ReleaseRoot'."
}
if ($ReadinessIntervalSeconds -gt $ReadinessTimeoutSeconds) {
  throw '-ReadinessIntervalSeconds cannot exceed -ReadinessTimeoutSeconds.'
}

# --- AFLDB-ISSUE-339 gate arguments: refused on the workstation before anything is sent. ---
$targetBranch = $RemoteRef.Trim()
if ($ExpectedRevision -and -not $ExpectedBranch) {
  throw 'A pinned deploy (-ExpectedRevision) must name -ExpectedBranch.'
}
if ($targetBranch -and $ExpectedBranch -and $targetBranch -ne $ExpectedBranch) {
  throw "-RemoteRef '$targetBranch' and -ExpectedBranch '$ExpectedBranch' disagree."
}
if (-not $targetBranch -and $ExpectedBranch) { $targetBranch = $ExpectedBranch }
foreach ($branchName in @($targetBranch, $ExpectedBranch, $ExpectedUpstream) | Where-Object { $_ }) {
  if ($branchName -notmatch '^[A-Za-z0-9][A-Za-z0-9._/-]*$' -or $branchName -match '\.\.|//|/$|\.lock$') {
    throw "Not a plausible branch name: '$branchName'."
  }
}
if (($ExpectedLedgerBefore -lt 0) -ne ($ExpectedLedgerAfter -lt 0)) {
  throw 'An approved migration transition needs both -ExpectedLedgerBefore and -ExpectedLedgerAfter.'
}
if ($ExpectedLedgerAfter -ge 0 -and $ExpectedLedgerAfter -lt $ExpectedLedgerBefore) {
  throw '-ExpectedLedgerAfter cannot be lower than -ExpectedLedgerBefore.'
}
foreach ($name in $RequiredConfig + $ConflictTimers + @($ExpectedHost, $ExpectedDatabase, $ServiceName)) {
  if ($name -notmatch '^[A-Za-z0-9_.@-]+$') { throw "Not a plausible name: '$name'." }
}
foreach ($path in @($BackupDir, $ArtifactArchive, $EvidenceDir) | Where-Object { $_ }) {
  if (-not $path.StartsWith('/') -or $path -match '[\\\r\n]') { throw "Host paths must be absolute Linux paths: '$path'." }
}
function ConvertTo-WindowEpoch {
  param([string] $Value, [string] $Name)
  if (-not $Value) { return '' }
  $parsed = [DateTimeOffset]::MinValue
  if (-not [DateTimeOffset]::TryParse($Value, [Globalization.CultureInfo]::InvariantCulture,
      [Globalization.DateTimeStyles]::None, [ref] $parsed) -or $Value -notmatch '(Z|[+-]\d{2}:?\d{2})$') {
    throw "$Name must be an ISO 8601 time with an explicit offset, e.g. 2026-11-08T08:00:00+11:00."
  }
  return [string] $parsed.ToUnixTimeSeconds()
}
$windowStart = ConvertTo-WindowEpoch $ApprovalWindowStart '-ApprovalWindowStart'
$windowEnd = ConvertTo-WindowEpoch $ApprovalWindowEnd '-ApprovalWindowEnd'
if (([bool] $windowStart) -ne ([bool] $windowEnd)) { throw 'Supply both -ApprovalWindowStart and -ApprovalWindowEnd.' }

# Workstation-side fact for the one combined report: can this workstation reach the acceptance
# address (the VPN has captured 10.0.40.x before)? Any HTTP response counts; sign-in stays manual.
function Test-AcceptanceAccess {
  param([string] $Url)
  try {
    $request = [Net.HttpWebRequest]::Create($Url)
    $request.Method = 'GET'; $request.Timeout = 8000; $request.AllowAutoRedirect = $false
    $response = $request.GetResponse(); $code = [int] $response.StatusCode; $response.Close()
    return "ok:$code"
  } catch [Net.WebException] {
    if ($_.Exception.Response) { return "ok:$([int] $_.Exception.Response.StatusCode)" }
    return "fail:$($_.Exception.Status)"
  } catch {
    return 'fail:invalid-url'
  }
}
$acceptance = if ($WhatIfPreference) { 'unchecked:whatif' } elseif ($AcceptanceUrl) { Test-AcceptanceAccess $AcceptanceUrl } else { 'unchecked:no-url' }

# AFLDB-ISSUE-346: the mutation steps this run will generate, recorded by the gate in the evidence
# file. -SkipBuild -SkipRestart with migrations on is the gated migration-only DEV route.
$plannedSteps = if ($Phase -eq 'assess') { 'none (assessment)' } else {
  $stepNames = @('checkout')
  if (-not $SkipInstall) { $stepNames += 'install' }
  if (-not $SkipMigrate) { $stepNames += 'migrate' }
  if (-not $SkipBuild) { $stepNames += 'build' }
  if (-not $SkipRestart) { $stepNames += "restart:$RestartMethod" }
  if (-not $SkipHealth) { $stepNames += 'health' }
  ($stepNames -join ' ') + $(if (-not $SkipMigrate -and $SkipBuild -and $SkipRestart) { ' (migration-only route, AFLDB-ISSUE-346; build and restart skipped)' } else { '' })
}

$remoteHelperPath = Join-Path $PSScriptRoot 'sync-dev-remote.sh'
if (-not (Test-Path -LiteralPath $remoteHelperPath -PathType Leaf)) {
  throw "Remote deployment helper was not found: $remoteHelperPath"
}
$remoteHelper = [IO.File]::ReadAllText($remoteHelperPath) -replace "`r`n", "`n"
# Comment-only lines are dropped from the payload (AFLDB-ISSUE-388, PR #41 re-review: SSH argument headroom). The helper
# has no heredocs; tests/sync-dev-remote.test.sh proves the shipped copy defines the same functions and variables as the
# file (declare -f / declare -p), so no command line is lost.
$remoteHelper = $remoteHelper -replace '(?m)^[ \t]*#[^\n]*\n', ''

$quotedProjectDir = Escape-BashSingleQuoted $ProjectDir
$quotedServiceName = Escape-BashSingleQuoted $ServiceName
$quotedHealthUrl = Escape-BashSingleQuoted $HealthUrl
$quotedRemoteRef = if ($RemoteRef.Trim()) { Escape-BashSingleQuoted $RemoteRef.Trim() } else { "''" }

$remoteCommands = [System.Collections.Generic.List[string]]::new()
Add-RemoteCommand $remoteCommands 'set -Eeuo pipefail'
Add-RemoteCommand $remoteCommands 'trap ''code=$?; echo "[deploy] FAILED line ${LINENO}: ${BASH_COMMAND}" >&2; exit $code'' ERR'
Add-RemoteCommand $remoteCommands $remoteHelper
# Gate inputs: every value single-quoted, so nothing expands on either side.
$gateInputs = [ordered] @{
  AFLDB_PF_PHASE = $Phase
  AFLDB_PF_STEPS = $plannedSteps
  AFLDB_PF_EXPECTED_HOST = $ExpectedHost
  AFLDB_PF_PROJECT_DIR = $ProjectDir
  AFLDB_PF_EXPECTED_ORIGIN = $ExpectedOrigin
  AFLDB_PF_TARGET_BRANCH = $targetBranch
  AFLDB_PF_EXPECTED_BRANCH = $ExpectedBranch
  AFLDB_PF_EXPECTED_UPSTREAM = $ExpectedUpstream
  AFLDB_PF_EXPECTED_REVISION = $ExpectedRevision
  AFLDB_PF_LEDGER_BEFORE = $(if ($ExpectedLedgerBefore -ge 0) { [string] $ExpectedLedgerBefore } else { '' })
  AFLDB_PF_LEDGER_AFTER = $(if ($ExpectedLedgerAfter -ge 0) { [string] $ExpectedLedgerAfter } else { '' })
  AFLDB_PF_SKIP_MIGRATE = $(if ($SkipMigrate) { '1' } else { '0' })
  AFLDB_PF_ALLOW_DIRTY = $(if ($AllowDirtyServer) { '1' } else { '0' })
  AFLDB_PF_DSN_NAME = $DsnName
  AFLDB_PF_EXPECTED_DATABASE = $ExpectedDatabase
  AFLDB_PF_REQUIRED_CONFIG = ($RequiredConfig -join ' ')
  AFLDB_PF_MIN_FREE_GIB = [string] $MinFreeGiB
  AFLDB_PF_MIN_MEM_MIB = [string] $MinMemAvailableMiB
  AFLDB_PF_SERVICE = $ServiceName
  AFLDB_PF_ROUTE = $route
  AFLDB_PF_CONFLICT_TIMERS = ($ConflictTimers -join ' ')
  AFLDB_PF_CONFLICT_MINUTES = [string] $ConflictWindowMinutes
  AFLDB_PF_WINDOW_START = $windowStart
  AFLDB_PF_WINDOW_END = $windowEnd
  AFLDB_PF_BACKUP_DIR = $BackupDir
  AFLDB_PF_MAX_BACKUP_AGE_HOURS = [string] $MaxBackupAgeHours
  AFLDB_PF_ARTIFACT = $ArtifactArchive
  AFLDB_PF_ACCEPTANCE = $acceptance
  AFLDB_PF_EVIDENCE_DIR = $EvidenceDir
  # AFLDB-ISSUE-388 site design gate and check (read by the steps after the migration and after readiness).
  AFLDB_SD_URL = ($HealthUrl -replace '/api/health/?$', '')
  AFLDB_SD_ACCEPT = $AcceptSiteDesign
  AFLDB_SD_SEASON = [string] $SiteDesignSeason
  AFLDB_SD_CLUB = $SiteDesignClub
  AFLDB_SD_PLAYER = $SiteDesignPlayer
  AFLDB_SD_WORKERS = [string] $SiteDesignWorkers
}
# AFLDB-ISSUE-392: the release script's inputs (runbook §2.4). Assigned before the gate, which already calls the release tool.
$releaseInputs = [ordered] @{
  AFLDB_RR_ROOT = $ReleaseRoot.TrimEnd('/')
  AFLDB_RR_RESTART_METHOD = $RestartMethod
  AFLDB_RR_HEALTH_URL = $HealthUrl
  AFLDB_RR_HEALTH_BASE = ($HealthUrl -replace '/api/health/?$', '')
  AFLDB_RR_READY_TIMEOUT = [string] $ReadinessTimeoutSeconds
  AFLDB_RR_READY_INTERVAL = [string] $ReadinessIntervalSeconds
  AFLDB_RR_ISSUE107 = $(if ($Issue107Gate) { '1' } else { '0' })
  AFLDB_RR_API = '1'
  AFLDB_RR_TOOLS = ''
}
# The helper's clock/meminfo overrides exist for its unit tests only; a deploy never honours them.
Add-RemoteCommand $remoteCommands 'unset AFLDB_PF_NOW AFLDB_PF_MEMINFO'
# AFLDB-ISSUE-392: the release script's test-only hooks (D-392-8) and the font mock are never honoured by a deploy.
Add-RemoteCommand $remoteCommands 'unset AFLDB_RR_SYSTEMCTL AFLDB_RR_JOURNALCTL AFLDB_RR_HOST_STATE AFLDB_RR_FAULT AFLDB_RR_SMOKE_PORT AFLDB_RR_PID_MODE AFLDB_RR_BUILD_SHIM NEXT_FONT_GOOGLE_MOCKED_RESPONSES'
foreach ($entry in @($gateInputs.GetEnumerator()) + @($releaseInputs.GetEnumerator())) {
  $value = if ($entry.Value) { Escape-BashSingleQuoted ([string] $entry.Value) } else { "''" }
  Add-RemoteCommand $remoteCommands "$($entry.Key)=$value"
}
Add-RemoteCommand $remoteCommands 'trap ''afldb_pf_finish $?'' EXIT'
Add-RemoteStep $remoteCommands 'enter project directory' "cd $quotedProjectDir"
# These must be single-quoted PowerShell strings. A double-quoted string would
# expand $(...) on the *workstation*, so the deployment would report the local
# machine's host, directory, Node version and revision instead of the server's.
Add-RemoteStep $remoteCommands 'show host' 'echo "[deploy] host: $(hostname)"'
Add-RemoteStep $remoteCommands 'show directory' 'echo "[deploy] directory: $(pwd)"'

# Node is installed per-user through nvm on the development host and is not on
# a non-interactive SSH PATH, which resolves the distribution's older
# /usr/bin/node instead. Select the same nvm default the systemd unit pins so
# the build runs on the runtime that will serve it; hosts without nvm keep
# their PATH Node and are still held to the floor check below.
Add-RemoteStep $remoteCommands 'select nvm-managed Node when present' 'NVM_SH="${NVM_DIR:-$HOME/.nvm}/nvm.sh"; if [ -s "$NVM_SH" ]; then set +u; . "$NVM_SH" >/dev/null 2>&1; nvm use --silent default >/dev/null 2>&1 || true; set -u; fi; echo "[deploy] node binary: $(command -v node)"'

Add-RemoteStep $remoteCommands 'show node version' 'echo "[deploy] node: $(node --version)"'
Add-RemoteStep $remoteCommands 'enforce Next.js Node floor' "node -e `"const [major, minor] = process.versions.node.split('.').map(Number); if (major < 20 || (major === 20 && minor < 9)) { console.error('Next.js 16 requires Node >=20.9.0; found ' + process.versions.node); process.exit(1); }`""
Add-RemoteStep $remoteCommands 'show npm version' 'echo "[deploy] npm: $(npm --version)"'
Add-RemoteStep $remoteCommands 'show current revision' 'echo "[deploy] before: $(git rev-parse --short HEAD) $(git branch --show-current)"'

if ($Phase -eq 'assess') {
  # Assessment: refs are fetched (no prune), the gate runs, nothing else. Exit 0/40/41.
  Add-RemoteStep $remoteCommands 'fetch Git refs (assessment; no prune)' 'git fetch'
  Add-RemoteStep $remoteCommands 'deploy gate (assessment)' 'afldb_deploy_gate'
  Add-RemoteStep $remoteCommands 'assessment complete' 'echo "[deploy] assessment READY; nothing was changed"'
} else {
if (-not $NoPrune) {
  Add-RemoteStep $remoteCommands 'fetch Git refs with prune' 'git fetch --prune'
} else {
  Add-RemoteStep $remoteCommands 'fetch Git refs' 'git fetch'
}

# The gate precedes every mutation; under `set -e` a non-zero gate ends the run here.
Add-RemoteStep $remoteCommands 'deploy gate (readiness to mutate)' 'afldb_deploy_gate'
# AFLDB-ISSUE-392: the ledger the gate read, before this run's migrations; recovery compares it (no rollback after a migration).
Add-RemoteCommand $remoteCommands 'readonly AFLDB_RR_LEDGER_SHA_AT_GATE="$AFLDB_PF_LEDGER_SHA"'
Add-RemoteStep $remoteCommands 'switch to the target branch if needed' 'if [ "$(git branch --show-current)" != "$AFLDB_PF_TARGET_BRANCH_RESOLVED" ]; then git switch --no-guess "$AFLDB_PF_TARGET_BRANCH_RESOLVED"; fi'
# Pinned or not, the branch fast-forwards to exactly the revision the gate assessed (an unpinned
# deploy's target is the upstream tip seen by the gate); `git pull` is never run.
Add-RemoteStep $remoteCommands 'fast-forward to the assessed revision' 'afldb_checkout_pinned_revision "$AFLDB_PF_TARGET_REV"'
Add-RemoteStep $remoteCommands 'revalidate the checkout' 'afldb_pf_revalidate_checkout'
if ($route -ne 'none') {
  # AFLDB-ISSUE-392: the release script is the COMMITTED blob at the pin (the gate checked its API), never the working tree.
  Add-RemoteStep $remoteCommands 'load the release script from the pinned commit' 'AFLDB_RR_SCRIPT="$(mktemp)" || exit 56; git cat-file blob "$AFLDB_PF_TARGET_REV:deploy/sync-dev-release.sh" > "$AFLDB_RR_SCRIPT" || { rm -f -- "$AFLDB_RR_SCRIPT"; exit 56; }; . "$AFLDB_RR_SCRIPT" || { rm -f -- "$AFLDB_RR_SCRIPT"; exit 56; }; rm -f -- "$AFLDB_RR_SCRIPT"; declare -F afldb_rr_deploy >/dev/null || exit 56; echo "[deploy] release script loaded from $AFLDB_PF_TARGET_REV (AFLDB_RR_API=$AFLDB_RR_API)"'
}
Add-RemoteStep $remoteCommands 'show deployed revision' 'echo "[deploy] after: $(git rev-parse --short HEAD) $(git branch --show-current)"'

if (-not $SkipInstall) {
  Add-RemoteStep $remoteCommands 'install dependencies' 'npm ci'
}

if (-not $SkipMigrate) {
  Add-RemoteStep $remoteCommands 'revalidate before migration' 'afldb_pf_revalidate_before_migration'
  # AFLDB-ISSUE-339 R339-A: the migration child is pinned to the database the gate assessed. The
  # gate's afldb_pf_migration_binding already refused any exported target/DSN and any .env form
  # migrate.ts and the gate would read differently; removing both variables here and naming the
  # target explicitly means the child can only resolve dev -> AFLDB_OWNER_DATABASE_URL from .env.
  Add-RemoteStep $remoteCommands 'run database migrations' 'env -u AFLDB_MIGRATE_TARGET -u AFLDB_OWNER_DATABASE_URL npm run db:migrate -- --target dev'
}
Add-RemoteStep $remoteCommands 'post-migration parity' 'afldb_pf_migration_parity'

if (-not $SkipBuild) {
  # AFLDB-ISSUE-388: the site design gate. After the install and migrations (it needs the new revision and its node_modules) and
  # before the build: it resolves the design the build would bake with no write (--check), reads the design DEV SERVES from the
  # running service, and refuses (48) on an unreadable or different serving design without -AcceptSiteDesign naming the
  # resolved one, and always on env-unready. A refusal writes nothing and no build starts.
  $siteDesignGate = @'
AFLDB_SD_RESOLVED="$(./node_modules/.bin/tsx tools/build/resolve-site-design.ts --check)" || { echo "[deploy] site-design gate REFUSED: the resolver refused; nothing was built or written" >&2; exit 48; }
AFLDB_SD_OUT="$(node deploy/release.mjs site-design-gate --resolved "$AFLDB_SD_RESOLVED" --url "$AFLDB_SD_URL" --accept-site-design "$AFLDB_SD_ACCEPT" --env-file .env)" || { echo "[deploy] site-design gate REFUSED; nothing was built or written" >&2; exit 48; }
AFLDB_SD_DESIGN="${AFLDB_SD_OUT%% *}"
AFLDB_SD_CHANGE="${AFLDB_SD_OUT##* }"
case "$AFLDB_SD_CHANGE" in
  unchanged) ;;
  changed) test -n "$AFLDB_SD_PLAYER" || { echo "[deploy] site-design gate REFUSED: the design changes to $AFLDB_SD_DESIGN and -SiteDesignPlayer (a player slug-id outside the prebuilt 500) is required for the post-restart check; nothing was built" >&2; exit 48; } ;;
  *) echo "[deploy] site-design gate gave no verdict; nothing was built" >&2; exit 48 ;;
esac
echo "[deploy] site design: the build bakes $AFLDB_SD_DESIGN ($AFLDB_SD_CHANGE)"
'@
  Add-RemoteStep $remoteCommands 'site design gate (after install and migration, before the build)' ($siteDesignGate -replace "`r`n", "`n").TrimEnd("`n")
  # The build is pinned to the GATED design (AFLDB_SITE_DESIGN). The pinned resolution is proven first (50: nothing built).
  $sitePin = @'
AFLDB_SD_PIN="$(AFLDB_SITE_DESIGN="$AFLDB_SD_DESIGN" ./node_modules/.bin/tsx tools/build/resolve-site-design.ts --check)" || AFLDB_SD_PIN=refused
[ "$AFLDB_SD_PIN" = "{\"design\":\"$AFLDB_SD_DESIGN\",\"source\":\"env\"}" ] || { echo "[deploy] REFUSED: a pinned build would not bake $AFLDB_SD_DESIGN ($AFLDB_SD_PIN); nothing built" >&2; exit 50; }
'@
  Add-RemoteStep $remoteCommands 'prove the pinned site design resolution' ($sitePin -replace "`r`n", "`n").TrimEnd("`n")
  # AFLDB-ISSUE-392: build outside the serving tree, promote, restart and check, with automatic recovery (deploy/sync-dev-release.sh,
  # loaded above). Only the payload exits; the preserved state is checked after it (46), and a 54 keeps its code.
  Add-RemoteStep $remoteCommands 'build, promote, restart and check through the release route' 'rc=0; afldb_rr_deploy || rc=$?; if [ "$rc" -eq 0 ]; then afldb_pf_verify_preserved || rc=$?; elif [ "$rc" -eq 54 ]; then afldb_pf_verify_preserved || echo "[deploy] preserved-state check failed after the automatic rollback; exit stays 54" >&2; fi; exit "$rc"'
} else {
  # AFLDB-ISSUE-346/392: nothing is built; the serving build is current's release.json, never the checkout's .next.
  Add-RemoteStep $remoteCommands 'capture serving build identity (build skipped)' 'if [ -s "$AFLDB_RR_ROOT/current/release.json" ]; then AFLDB_BUILT_BUILD_ID="$(node -e ''process.stdout.write(String(require(process.argv[1]).buildId))'' "$AFLDB_RR_ROOT/current/release.json")"; echo "[deploy] serving BUILD_ID (not rebuilt): $AFLDB_BUILT_BUILD_ID"; else AFLDB_BUILT_BUILD_ID=''''; echo "[deploy] INFO serving BUILD_ID not read: $AFLDB_RR_ROOT/current does not exist yet (before runbook §6 L1)"; fi'
  if (-not $SkipRestart) {
    Add-RemoteStep $remoteCommands 'revalidate before restart' 'afldb_pf_revalidate_before_restart'
    Add-RemoteStep $remoteCommands 'restart systemd service (current release, no build)' 'rc=0; afldb_rr_restart || rc=$?; [ "$rc" -eq 0 ] || exit "$rc"'
    Add-RemoteStep $remoteCommands 'show systemd service status' "systemctl --no-pager --lines=20 status $quotedServiceName || true"
  }
  if (-not $SkipHealth) {
    $readinessCommand = 'afldb_wait_for_readiness ' + $quotedServiceName + ' ' + $quotedHealthUrl + ' ' +
      $ReadinessTimeoutSeconds + ' ' + $ReadinessIntervalSeconds + " ''"
    Add-RemoteStep $remoteCommands 'wait for healthy service readiness' $readinessCommand
    if (-not $SkipRestart) {
      Add-RemoteStep $remoteCommands 'status of the restarted current release' 'AFLDB_RR_CURRENT="$(readlink "$AFLDB_RR_ROOT/current")"; AFLDB_RR_CURRENT="${AFLDB_RR_CURRENT#releases/}"; rc=0; afldb_rr_status "$AFLDB_RR_CURRENT" "$AFLDB_RR_INVOCATION" || rc=$?; [ "$rc" -eq 0 ] || { echo "[deploy] post-restart status failed (no build; nothing to roll back)" >&2; exit 58; }'
    }
  }
  Add-RemoteStep $remoteCommands 'verify preserved state' 'afldb_pf_verify_preserved'
}
}

# PowerShell writes a UTF-8 BOM into a native command's stdin pipe, so piping
# the script straight into `bash -s` makes the remote shell fail on its first
# line — which is `set -Eeuo pipefail`. The deployment would then keep running
# after a failed stage and could still exit 0. Base64 is plain ASCII, so the
# payload survives the pipe, CRLF normalisation and PowerShell's argument
# handling unchanged.
$remoteScript = ($remoteCommands -join "`n") -replace "`r`n", "`n"
# gzip before base64 keeps the gated payload well inside the SSH argument limit.
$scriptBytes = [System.Text.Encoding]::UTF8.GetBytes($remoteScript)
$compressed = New-Object System.IO.MemoryStream
$gzip = New-Object System.IO.Compression.GZipStream($compressed, [System.IO.Compression.CompressionMode]::Compress)
$gzip.Write($scriptBytes, 0, $scriptBytes.Length)
$gzip.Close()
$remotePayload = [Convert]::ToBase64String($compressed.ToArray())

if ($remotePayload.Length -gt 24000) {
  throw "The remote deployment script is too large to pass as an SSH argument ($($remotePayload.Length) base64 characters)."
}

Write-Host "Deploy target: $SshTarget"
Write-Host "Project dir:   $ProjectDir"
Write-Host "Service:       $ServiceName"
Write-Host "Health URL:    $HealthUrl"
Write-Host "Readiness:     $ReadinessTimeoutSeconds s timeout / $ReadinessIntervalSeconds s interval"
Write-Host "ISSUE-107 gate: $(if ($Issue107Gate) { 'on' } else { 'off' })"
if (-not $SkipRestart) {
  Write-Host "Restart:       $RestartMethod$(if ($RestartMethod -eq 'respawn') { ' (SIGTERM to MainPID, systemd Restart=always; no sudo)' } else { ' (sudo -n, else respawn)' })"
  Write-Host "Release root:  $ReleaseRoot (route: $route)"
}
if ($RemoteRef.Trim()) {
  Write-Host "Remote ref:    $($RemoteRef.Trim())"
}
if ($ExpectedRevision) {
  Write-Host "Pinned to:     $ExpectedRevision (fast-forward only; no git pull)"
}
Write-Host ''

Write-Host "Phase:         $Phase$(if ($Phase -eq 'assess') { ' (gate only; nothing changes)' } else { ' (gate, then mutation)' })"
Write-Host "Steps:         $plannedSteps"
Write-Host "Acceptance:    $acceptance"
Write-Host "Evidence:      $EvidenceDir"
if ($Phase -eq 'execute' -and -not $SkipBuild) {
  Write-Host "Site design:   gate before the build$(if ($AcceptSiteDesign) { " (accepting $AcceptSiteDesign)" })$(if ($SiteDesignPlayer) { "; check after restart: $SiteDesignClub $SiteDesignSeason $SiteDesignPlayer, $SiteDesignWorkers workers" } else { '; no -SiteDesignPlayer: no post-restart check, and a design change will be refused' })"
}
Write-Host ''

# AFLDB-ISSUE-339 R339-C: the remote outer shell decodes the WHOLE payload to a private temporary
# file, and runs it only if base64 and gunzip both succeeded (gzip's CRC/length trailer rejects a
# corrupt or truncated payload) and the result is non-empty. The old `echo | base64 -d | gunzip |
# bash -s` returned bash's status: a missing or failing decoder fed bash empty (or partial) input
# and SSH reported success with no gate run. No pipeline status decides anything here, so this
# holds under any POSIX login shell, with or without pipefail. Exit 47 = transport decode failure.
$transportPath = Join-Path $PSScriptRoot 'sync-dev-transport.sh'
$transportTemplate = ([IO.File]::ReadAllText($transportPath) -replace "`r", '').Trim()
if (-not $transportTemplate.Contains('__AFLDB_PAYLOAD__')) { throw "Transport template is malformed: $transportPath" }
$transportCommand = $transportTemplate.Replace('__AFLDB_PAYLOAD__', $remotePayload)

if ($PSCmdlet.ShouldProcess($SshTarget, "AFLDB dev deployment ($Phase)")) {
  # AFLDB-ISSUE-390: under 'Stop', Windows PowerShell 5.1 turns the first ssh stderr line into a terminating
  # NativeCommandError whenever the caller redirects this script's streams (*>, 2>&1, Tee-Object). The native call runs
  # under 'Continue' so its stderr is only reported, and the remote status alone ($LASTEXITCODE) decides the result.
  $sshPreference = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    ssh $SshTarget $transportCommand
    $remoteExit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $sshPreference
  }
  if ($remoteExit -ne 0) {
    $meaning = switch ($remoteExit) {
      40 { 'deploy gate BLOCKED; nothing was changed' }
      41 { 'deploy gate PREPARATION REQUIRED; nothing was changed' }
      42 { 'checkout revalidation failed' }
      43 { 'pre-migration revalidation failed' }
      44 { 'post-migration parity failed' }
      45 { 'pre-restart revalidation failed' }
      46 { 'preserved-state check failed' }
      47 { 'the payload could not be decoded on the server; no gate or deployment step ran' }
      48 { 'site design gate refused; no build ran and the gate wrote nothing (the checkout and migrations had already advanced)' }
      49 { 'site-design-check failed after the restart (a -SkipBuild run; in a building run 49 is printed as the cause of a 54 or 55)' }
      50 { 'the pinned build would not bake the gated site design; nothing was built (the checkout and migrations had already advanced)' }
      51 { 'the candidate release does not bake the gated site design or fails verify; not promoted; DEV still serves the pre-run release' }
      52 { 'the release build failed, was refused or was interrupted; nothing was switched (the checkout and migrations had already advanced; rerun, docs/deployment.md §3)' }
      53 { 'promote refused; nothing was switched; DEV still serves the pre-run release' }
      54 { 'a step after the promote failed; DEV was rolled back to the pre-run release and verified (see the printed cause; never run a bare rollback)' }
      55 { 'a step after the promote failed and DEV was NOT fully rolled back; run the printed commands in order' }
      56 { 'the release script could not be loaded from the pinned commit; nothing was built' }
      57 { 'the service was not running the release current names; nothing was built' }
      58 { 'a -SkipBuild restart passed readiness but status --expect failed; no build, nothing to roll back' }
      default { "look above for the '[deploy] FAILED' line" }
    }
    Write-Error "Remote deployment exited $remoteExit ($meaning)." -ErrorAction Continue
    # exit, not throw: the remote status survives pipelines, Tee-Object and powershell -File callers.
    exit $remoteExit
  }
}
