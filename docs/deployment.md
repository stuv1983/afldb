# AFLDB — Deployment

Deployment on the **development server**. Production cutover is a separate, deliberate exercise: see [production-cutover.md](production-cutover.md).

## 1. Topology

```text
                 http://10.0.40.100:8090
                           │
                  ┌────────▼────────┐
                  │      Caddy      │  :8090 (dev port, not 80/443)
                  └────────┬────────┘
                           │ reverse_proxy 127.0.0.1:3100
                  ┌────────▼────────┐
                  │  afldb.service  │  systemd
                  │  cluster primary│
                  │  ├── worker 1   │  Next.js standalone
                  │  ├── worker 2   │
                  │  ├── worker 3   │
                  │  └── worker 4   │
                  └────────┬────────┘
                           │ localhost only
                  ┌────────▼────────┐
                  │   PostgreSQL    │  127.0.0.1:5432, never exposed
                  └─────────────────┘
```

| | |
|---|---|
| Host | `arm@10.0.40.100` (`streamanator`), 24 cores, 31 GB RAM |
| Project | `/home/arm/projects/afldb` |
| Node | 22.23.2 via nvm (user-local, no root). 22 is the only supported major ([testing.md](testing.md) §1); >=20.9 is only Next.js 16's own floor, which `sync-dev.ps1 -Issue107Gate` checks |
| App port | **3100** (3000 was already in use) |
| Proxy port | **8090** (deliberately not 80/443) |
| Databases | `afldb_dev`, `afldb_test`, `afldb_restore_test` |

## 2. One-time setup

Two scripts require root. Both are idempotent and neither touches `afldb.com`.

```bash
# PostgreSQL, roles, databases, extensions, .env
sudo bash ~/projects/afldb/tools/maintenance/00_install_postgres.sh

# Caddy, systemd unit, afldb_restore_test
sudo bash ~/projects/afldb/tools/maintenance/01_setup_service.sh
```

Everything else runs unprivileged as `arm`.

## 3. Routine deployment

Before install/migration/build work, run the shared read-only gate from the checkout being
deployed. It refuses a dirty or stale checkout, migration collisions, an unexpected database,
checksum/parity drift, missing environment/tooling, and an unguarded Git Bash/MSYS shell:

```bash
npm run preflight -- --mode deploy --environment dev \
    --dsn-env AFLDB_OWNER_DATABASE_URL --expect-database afldb_dev
```

From a workstation add `--ssh-host streamanator`; on the host itself omit it. The preflight
does not fetch, migrate, deploy, restart, or print a DSN. Resolve every `FAIL` before continuing.

On DEV, never build in the serving checkout by hand: `npm run build` there deletes the live `.next/standalone` first
(AFLDB-ISSUE-329). DEV deploys only through `deploy/sync-dev.ps1` below, which builds a release outside the serving tree
(AFLDB-ISSUE-392, the "DEV release route" subsection).

The migration runner repeats the collision/base guard immediately before any shared DEV/PROD
apply. An unmerged migration belongs on `afldb_test`; a conscious DEV-only exception requires
`--allow-branch-local`. Production never accepts that acknowledgement.

From a Windows workstation with SSH access to the development host, the same
routine can be run with:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\sync-dev.ps1
```

Use `-WhatIf` to print the target without touching the server, and
`-SkipMigrate`, `-SkipBuild` or `-SkipRestart` for narrower maintenance runs.

**Never redirect `sync-dev.ps1`'s output inside PowerShell** (`*>`, `2>&1`, `| Tee-Object`, `| Out-File`). Run it
interactively, or as a child process (`powershell.exe -NoProfile -ExecutionPolicy Bypass -File …`) captured outside
PowerShell. Until AFLDB-ISSUE-390, Windows PowerShell 5.1 turned the first `ssh` stderr line (Git's progress) into a
terminating error under redirection and stopped the deploy mid-run; the native `ssh` call now runs under `Continue` and
the remote exit status decides the result (`tests/sync-dev-static.test.ps1` proves it with a native stand-in), but the
rule stays, because a halted workstation leaves the remote script to die with the SSH session.

**DEV release route (AFLDB-ISSUE-392).** DEV serves `/home/arm/afldb-releases/current`, built and switched by
`deploy/release.mjs` as production is (§3a). A run that builds never touches the serving tree:

1. the gate (below) adds the release-route checks;
2. after the fast-forward, `npm ci`, migrations and parity, and the site design gate (§3b), the payload loads
   `deploy/sync-dev-release.sh` from the **committed blob at the pin** (never the working tree; 56 if it cannot);
3. it checks the service runs the release `current` names (57), builds the candidate with
   `release.mjs build --afldb-env development` (52: nothing switched), checks its baked design and `verify` (51), revalidates
   (45), prints `promoting <id>` and promotes (53: refused, nothing switched);
4. it restarts (respawn, or `-RestartMethod auto`'s non-interactive privileged restart when available), waits for readiness
   on the new BUILD_ID, runs `status --expect <id>` and the site-design-check;
5. a failure after the promote is recovered automatically: with no migration in this run (the ledger read at the gate is
   unchanged) DEV is rolled back to the pre-run release, restarted when needed, and verified with `status --expect` (**54**,
   the cause printed); otherwise it stops with the commands for the state found, in order (**55**).

Switch rules: a building run refuses `-SkipRestart` and `-SkipHealth` (a promote is always followed, in the same run, by a
restart and every check). `-SkipBuild` with a restart restarts `current`, checks readiness and runs `status --expect
<current>` (58 if that fails; nothing is built, promoted or rolled back). `-SkipBuild -SkipRestart` is the migration-only
route below, unchanged and exempt from the route checks. A building run defaults `-MinMemAvailableMiB` to 3300 (the release
build's own admission). `-ReleaseRoot` names the release root (default `/home/arm/afldb-releases`).

Exit codes added or redefined by the route: **51** candidate design or verify failed (not promoted; serving unchanged);
**52** build failed, refused or interrupted (nothing switched); **53** promote refused (nothing switched); **54** rolled back
and verified (see the printed cause; `previous` now names the failed release, so never run a bare `rollback`); **55** not
fully rolled back (run the printed commands in order); **56** release script not loadable; **57** service not on `current`;
**58** `-SkipBuild` restart, then `status` failed. In a building run 21–28 and 49 are printed as the *cause* of a 54 or 55;
in a `-SkipBuild` run they keep their meaning. A new release that crash-loops into `StartLimitBurst` during recovery ends
55 by design: the unit is `failed` and needs the owner's start.

- **Rerun after 52.** The checkout and migrations had advanced. If the run applied migrations N→M, rerun with
  `-ExpectedLedgerBefore M -ExpectedLedgerAfter M` (or omit both) and a fresh verified backup. Better: apply migrations
  first through the migration-only run, then deploy with nothing pending.
- **No MainPID.** When the gate reports `release route state -- no MainPID: owner restart required`, the unit is stopped
  or `failed` and arm cannot start it: the owner runs `sudo systemctl reset-failed afldb && sudo systemctl start afldb`,
  then, as arm, `node deploy/release.mjs status --expect <current id>`; then rerun.
- **Restart pending / current never verified.** An earlier run died after its promote, or ended 55. Follow the gate line:
  `status`, then a respawn and `status --expect`, or `rollback --attended --to <a verified id>`, a restart and `status
  --expect`.
- **Route tripwire.** `/home/arm/projects/afldb/.afldb-release-route` (untracked, never ignored) marks a DEV on the route.
  It is created at installation (runbook L2) and removed first in a back-out. A pre-392 `sync-dev.ps1` FAILs its gate on
  the unknown file, so it can never build in place on a route DEV. `-AllowDirtyServer` would bypass that classification:
  never use it with a pre-392 script. The gate FAILs if the marker is ignored, tracked at the pin, or absent while the
  service runs under the release root.
- **Retention is manual** (D-392-5): the gate prints the retained releases and `builds/` sizes. Delete old releases and
  failed build workspaces by hand, never `current` or `previous`.

**Deploy gate (AFLDB-ISSUE-339).** Every run first executes `afldb_deploy_gate` on the host, after
`git fetch` and before any checkout change, install, migration, build or restart. The gate reports
every blocker at once and writes a secret-free record under `/mnt/ssd/afldb/records/deploy-preflight/`.

Assess first; this run changes nothing:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\sync-dev.ps1 -Phase assess `
  -RemoteRef <branch> -ExpectedBranch <branch> -ExpectedRevision <40-hex> `
  -ExpectedLedgerBefore <n> -ExpectedLedgerAfter <m> `
  -BackupDir <verified backup dir> -ArtifactArchive <archive of the serving build> `
  -ApprovalWindowStart <ISO+offset> -ApprovalWindowEnd <ISO+offset>
```

- Exit 0 means READY, 40 BLOCKED and 41 PREPARATION REQUIRED.
- Run the same arguments without `-Phase assess` to deploy.
- Execution stops at 42–46 if a revalidation fails: checkout, pre-migration, post-migration parity, pre-restart or preserved state.
- The defaults allow no pending migration.
- A backup must be in the `dev-backup-verify.sh` layout. It must match the live database and ledger, be at most 12 h old, and be newer than any writer job's last start.

**Migration-only DEV route (AFLDB-ISSUE-346).** Never run `npm run db:migrate` by hand on DEV. To apply
approved migrations without a build or restart, run the same pinned, approved command (assess first) with
`-SkipBuild -SkipRestart`:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\sync-dev.ps1 -Phase execute -SkipBuild -SkipRestart `
  -RemoteRef <branch> -ExpectedBranch <branch> -ExpectedRevision <40-hex> `
  -ExpectedLedgerBefore <n> -ExpectedLedgerAfter <m> `
  -BackupDir <verified backup dir> -ArtifactArchive <archive of the serving build> `
  -ApprovalWindowStart <ISO+offset> -ApprovalWindowEnd <ISO+offset>
```

- Every gate check, the migration binding, the pinned child line and post-migration parity apply unchanged.
  The gate also refuses, before checkout, a target whose migration set `db:migrate` would refuse (a bad
  name, a reused number, or a branch-local, missing or changed migration against `origin/main`).
- The evidence record names the planned steps and how many non-migration files the checkout changes.
- The checkout and `npm ci` still advance to the pin; the old build keeps serving. Follow with a full
  deploy at the same pin in the same window (no transition arguments are needed then).
- Always pass both ledger arguments. Pending migrations without them are refused; with nothing pending the
  run only moves the checkout.

The sections below describe the classifier the gate reuses.

Before fetching, `sync-dev.ps1` classifies the remote checkout instead of treating every
untracked path as equivalent:

- any tracked or staged modification, deletion, rename or copy is a blocker;
- an unknown untracked file or directory is a blocker;
- these narrowly recognised operational artifacts warn and continue:
  `.deploy-backups/`, root-level `.env.bak-*`, root-level `FETCH_HEAD`, root-level
  `afldb-ui-questions-*.csv`, and
  `docs/rebuild-manifests/afltables_fitzroy_core/settle-*.json`;
- `.env`, other manifests, source/config/scripts/migrations and arbitrary JSON/CSV files are
  not allowlisted.

The preflight prints counts for tracked modifications, known operational untracked artifacts
and unknown untracked paths, and lists every path in every non-empty class. `-AllowDirtyServer` remains an explicit
escape hatch for tracked or unknown blockers: it prints every bypassed blocker and a warning,
then continues. Known artifacts are preserved in either mode. The deploy never runs `git clean`,
resets tracked files, or deletes backups, manifests, evidence or other checkout content.

After the single restart/systemd respawn, the script polls readiness every 2 seconds for up to
120 seconds by default. A ready response must be HTTP 200 JSON with both `status: "ok"` and
`database: "ok"`; an open port alone is insufficient. Connection refusal/reset, a startup
non-200 and an unhealthy payload are retried while systemd still reports a live/transitional
service. `-Issue107Gate` validates the `x-afldb-build` header in the same retry loop, preserving
its built-versus-live identity gate. The bounds are maintainable through
`-ReadinessTimeoutSeconds` and `-ReadinessIntervalSeconds`.

If systemd reports `failed` or `inactive/dead`, waiting stops immediately. A terminal failure
or timeout exits nonzero and prints only bounded diagnostics: the last probe status/error,
20 service-status lines, 40 recent journal lines, the elapsed wait and a listener check for the
health URL's explicit port. Readiness testing is DB-free and simulated; do not restart DEV merely
to test this logic.

For AFLDB-ISSUE-107's controlled Next.js 16 deployment, first set
`AFLDB_TRACE_REQUESTS=on` in the development host's `.env`, retain
`AFLDB_WORKERS=4` and `AFLDB_POOL_MAX=10`, then run:

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\sync-dev.ps1 -Issue107Gate
```

That mode refuses skipped install/build/restart/health steps, enforces Node >=20.9, checks the
development 4-worker/10-connection-pool controls after the systemd restart, and fails unless the
candidate release's BUILD_ID (`release.json`) equals the live `x-afldb-build` response header (a
failure there is recovered as cause `issue107-controls` or a readiness cause, 54 or 55).

Three things about the remote side are worth knowing, because each was a silent failure before
it was fixed:

- **Node comes from nvm and is not on an SSH `PATH`.** A non-interactive *or* login SSH shell
  resolves `/usr/bin/node`, which is 18.19.1 on the development host — below Next 16's floor.
  The script sources nvm's default before checking, so the build runs on the same v22.23.2 the
  systemd unit pins. A host without nvm keeps its `PATH` Node and is still held to the floor.
- **The remote script is sent base64-encoded.** PowerShell writes a UTF-8 BOM into a native
  command's stdin pipe, so piping the script straight into `bash -s` made the remote shell fail
  on its first line — `set -Eeuo pipefail` — and then run on past failed stages, able to exit 0.
  Base64 is plain ASCII and survives the pipe, CRLF and PowerShell's argument handling.
- **Restart falls back to the unit's `Restart=` policy.** `sudo` needs a password here, so
  `sudo -n systemctl restart afldb` cannot work over SSH and plain `systemctl restart` returns
  *Interactive authentication required*. The unit runs as `arm` with `Restart=always`, so the
  script terminates `MainPID` and lets **systemd** respawn the service from the unit, proving it
  by a changed `MainPID` (and, for the status audit, the new `InvocationID`). systemd is not
  bypassed and `.env` is re-read. On the release route the respawn signals only a MainPID whose
  working directory is under the release root.

Build steps inside the remote script must be written as **single-quoted** PowerShell strings.
A double-quoted one expands `$(…)` on the workstation, so a step meant to report the server's
Node version, revision or working-tree state silently reports Windows instead.

`npm run build` deliberately runs `next build --webpack` for the controlled Next.js 16
upgrade, then `tools/build/prepare-standalone.mjs`, which copies `.next/static` into the
standalone bundle and creates `.next/cache`. **Both are required** — without them the site
starts but every stylesheet 404s and ISR cannot persist. Turbopack is not part of this first
framework upgrade.

Next.js 16's navigation cache deduplicates shared layouts and may issue more, smaller
incremental prefetch requests than Next 15. The resulting RSC/static request and output shape
is therefore not expected to be byte-for-byte identical. AFLDB retains its intentional
`prefetch={false}` primary/mobile navigation links and otherwise uses the framework defaults;
validate route semantics, console/hydration health and build identity rather than treating a
different `.rsc`/segment layout as a regression by itself.

## 3a. Production and DEV release route (`AFLDB-ISSUE-329`; production since 2026-10-31; DEV by `AFLDB-ISSUE-392`)

`npm run build` in the serving checkout deletes the live `.next/standalone` before it compiles
(`next build`'s clean step), so a failed or interrupted in-place build takes every asset of the
running site with it. That happened on 2026-10-31 (AFLDB-ISSUE-329). The release route builds
somewhere else and only switches in a validated, finished release. It has governed production builds since its installation
on 2026-10-31 (`issues/closed/AFLDB-ISSUE-329.md` §10), and DEV builds once AFLDB-ISSUE-392 is installed on DEV (runbook
`issues/closed/AFLDB-ISSUE-392.md` §6), driven by `deploy/sync-dev.ps1` (§3, "DEV release route"). The block below is the
production procedure.

```bash
# as arm, from the serving checkout, with the unit's pinned Node first on PATH
R=deploy/release.mjs
node $R build --checkout ~/projects/afldb --revision <40-hex> --afldb-env production
# ATTENDED STEP (AFLDB-ISSUE-351): the gate, the switch, your restart and the identity gate are one sitting
node $R host-gate                              # read-only: apt/needrestart/reboot-required/next apt-daily-upgrade
node $R promote <rev12>-<BUILD_ID> --attended  # runs the same gate; refuses unless the service runs `current`
# [ADM-ROOT] = the owner's admin root session: the afldb-admin SSH session, then `sudo -k; sudo /usr/bin/bash --noprofile --norc`
# (docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md §0). Never sudo in arm's session.
systemctl restart afldb                        # [ADM-ROOT], owner, NOW: the activation window is open until this
node $R status --expect <rev12>-<BUILD_ID>     # as arm: the identity gate; also audits who restarted the service
bash deploy/post-install-check.sh <rev12>-<BUILD_ID>   # as arm: origin, public assets, journal
# if the gate fails: switch back to the retained release (no build), restart, gate again
node $R rollback --attended [--ledger-head <name>]   # as arm
systemctl restart afldb                              # [ADM-ROOT], owner, only after rollback exited 0
node $R status --expect <previous id>                # as arm, after the restart
```

`promote` and `rollback` refuse without `--attended` (nothing is changed): switching `current` is only half of an
activation, and until the owner's restart any restart of the service activates the switched release without the
status gate (ISSUE-351). The two commands that changed meaning, and every caller that must now carry the flag:
this block, §11 Rollback, `docs/production-cutover.md` (release step), and any release packet written before
2026-11-14 (those keep their historical text; a new packet copies this block). `deploy/post-install-check.sh` and
`status` are unchanged callers. `--skip-host-gate "<reason>"` bypasses the host gate only (recorded in `events.log`).
`rollback` never refuses on host state (the emergency path stays open); it warns.

**DEV exception (AFLDB-ISSUE-392, D-392-2).** On DEV only, `deploy/sync-dev-release.sh` passes `--attended` to `promote` and
to its automatic `rollback`: the operator's `-Phase execute` run is the attended sitting, the approval window is enforced
before the promote (45), a building run must restart and check in the same run, and the restart follows within seconds. In
unit mode the script also passes `--confirm-restart-invocation <InvocationID>` to `status`, naming only the restart it made
itself (read back from systemd after the respawn); a recovery that found the service already running the pre-run release
passes none. Residual: if the session dies between the promote and `status`, the window stays open and unattended; the next
run's gate stops on route state or current-verified until that is resolved. Production is unchanged: no scripted caller
carries `--attended` there.

**What `--attended` protects, and what it cannot** (rehearsed: `docs/v2/evidence/remediation-20261114/run2/ops/README.md` §1).
It is a plain boolean checked first (`requireAttended`), before the lock, the verification and any link move: a bare or
copied command from a script, a runbook or a packet written before 2026-11-14 is refused with exit 1 and nothing changes.
It is a declaration, not authentication: a script that passes the flag is "attended" as far as the tool can tell, so a
scripted caller must never carry it. It does **not** close the activation window: from the link switch until your
`sudo systemctl restart afldb`, any restart of the service (`Restart=always` after a crash, a needrestart or PostgreSQL
package restart, a reboot) starts the release `current` now names, with no gate in between. Detection afterwards is
`status --expect`: a changed `InvocationID` is always printed, and is a failure only when the restart coincides with a
`/var/log/apt/history.log` run (a crash restart or a reboot is a note; `NRestarts` counts failures only, so it does not
move on a needrestart restart). `--skip-host-gate` or `--no-live` records no window, so no audit is possible for that
promote. Closing it is procedural and by host policy: promote and your restart in one sitting (minutes, not hours), and
the needrestart and PostgreSQL holds below, which remove the unattended triggers that are the likeliest
(`docs/v2/evidence/remediation-20261114/run2/ops/procedures/02-host-patching-policy.md`).

- **Rollback and the schema.** `release.json` records the migration head of the revision a release was built from
  (`migrationHead`; releases built before this change have none, or take `--checkout <dir>` to derive it from Git).
  Give `rollback` the database's head, read read-only: `SELECT max(name COLLATE "C") FROM afldb_meta.schema_migrations`, as
  `--ledger-head <name>`. It compares names, not numbers alone (AFLDB-ISSUE-351, migration 119):
  - database **ahead** of the target (the normal case after a release that migrated): refused until you repeat it with
    `--accept-schema-ahead <exactly the ledger head>` (check §11 and the ISSUE-257 guard first). Printed: `ledger: … accepted`;
  - database **behind** the target (`schema-behind`), or the same number under another name (`name-mismatch`, a diverged
    schema): refused, and no acknowledgement passes it. Choose another release or apply the migrations first;
  - **without `--ledger-head` it proceeds and records `ledger: not-checked`** (and a release built before ISSUE-351 records
    `target-unknown`): rollback must keep working when the database is down. A packet row must assert the printed `ledger:`
    status it expects, so an unchecked rollback is never mistaken for a checked one.

- **Candidate/profile ledger contract (AFLDB-ISSUE-351, migration 119).** `tools/v2/gap029-ops/profile.production.env` pins,
  as reviewed values, the ledger the revision ships (`EXPECT_LEDGER_ROWS`, `_LAST`, `EXPECT_LEDGER_NAMES_DIGEST` = sha256 of the
  migration names in `COLLATE "C"` order, one per line) and production's ledger before this revision's release
  (`RELEASE_BASE_LEDGER_*`) with the exact ordered set that release applies (`RELEASE_PENDING_MIGRATIONS`, the last k names).
  `build` and `adopt` read both from Git before anything else: with `--afldb-env production` any disagreement with the
  revision's own `src/db/migrations` refuses (`candidate/profile ledger incompatibility`; a profile from before the contract is
  accepted only for a tree of at most 118 migrations, rows and last name checked exactly, printed `legacy`); a development
  build prints a WARNING. `release.json` records `migrationLedger`. **A commit that adds a migration moves `EXPECT_*` and the
  pending list in the same commit** (`tests/gap029-ops.test.ts` fails otherwise); after production is migrated a follow-up
  commit moves `RELEASE_BASE_*` up and empties the pending list. The GAP-029 wrapper enforces the same contract at `prep` and
  every phase, compares the live ledger exactly at `preflight` and capture, and offers the read-only release proofs
  `prod-stage.sh ledger <R> base` (before the release's migration: live = candidate minus exactly the pending set) and
  `prod-stage.sh ledger <R> candidate` (after it: live = candidate). Nothing derives the expectation from the tree at run time.

- **Layout.** `/home/arm/afldb-releases/releases/<rev12>-<BUILD_ID>/` holds one release: the bundle,
  the revision's `deploy/server-cluster.mjs`, `release.json` and `MANIFEST.sha256`. `current` and
  `previous` are symlinks. The drop-in `deploy/afldb.service.d/release-route.conf` starts the service
  from `current`. systemd resolves that symlink at start, so switching it takes effect only at the
  next restart.
- **Build.** `git archive` of the revision into `builds/<stamp>-…/src`; `npm ci`; `npm run build`
  with the heap cap and one build worker; the bundle moves into a candidate directory. Nothing is
  written outside `builds/` until one final rename into `releases/`.
- **Validation before a release exists.** BUILD_ID agreement; static and public assets byte-identical
  to the build output; no `.env`-named file; no symlink leaving the release; HSTS if and only if
  `--afldb-env production`. Then a boot smoke: the candidate is started on `127.0.0.1:3199` with the
  service's environment (`.env` minus the unit's `UnsetEnvironment=`). It must answer `/api/health`
  ok/ok and serve its own `_buildManifest.js` and a CSS asset.
  - **Pages.** The smoke's requests carry a five-minute beta claim, signed in-process with the
    service's `AFLDB_SESSION_SECRET` and never logged, so `/` and every `--smoke-paths` page render
    behind the beta gate and must answer 200. Without a secret, `/` may instead redirect to `/beta`,
    and `/beta` must render.
  - **Cache header.** Each page's `x-nextjs-cache` is recorded: `HIT` is a prerender served from
    disk, so name a dynamic or on-demand page to prove a runtime render.
  - **After the smoke.** The server must log no render error. The manifest is taken before the smoke
    and must still match afterwards, apart from ISR output.
  - **Build environment.** It is the shell's environment minus every name the checkout's `.env`
    defines, so `.env` governs as it does for the service. `AFLDB_BUILD_TYPECHECK` is always set
    explicitly.
- **Memory.** The build process group and the smoke server run with `oom_score_adj=1000`. A guard
  samples `MemAvailable` every 0.5 s and kills them below `--min-available-mb` (default 384).
  Measured on Linux (2026-10-31), the build lowers `MemAvailable` by about 2.8 GB with its
  type-check phase and about 1.7 GB without it. Admission therefore refuses a start below 3,200 MB
  available (2,100 MB with `--typecheck off-host`) or 6 GB free disk. `--require-available-mb`
  overrides the memory figure.
  `--typecheck off-host --typecheck-evidence "<where this revision passed npm run typecheck>"` skips
  that phase (`AFLDB_BUILD_TYPECHECK=off-host` in `next.config.ts`) and records the evidence in
  `release.json`.
- **Failure.** Any failure, signal (`SIGINT`, `SIGTERM`, `SIGHUP`) or guard abort leaves `current`,
  `previous` and every release untouched. The workspace keeps its logs and source; its
  `node_modules` is removed. A tool killed with `SIGKILL` leaves its build lock behind. The next
  build breaks that stale lock and first kills the orphaned process group. Builds and link changes
  take separate locks, so a running build never blocks `rollback`.
- **Identity, without request tracing.** `status` checks four things: the service's `MainPID`
  working directory is inside the expected release; that release's BUILD_ID `_buildManifest.js`
  answers 200; the previous release's answers 404; and health is ok/ok. A passing
  `status --expect` is recorded in `events.log`. The supervisor also logs
  `[afldb] serving build <BUILD_ID> release <id> revision <sha>` at every start. `x-afldb-build`
  remains a tracing-only header.
- **Post-install check.** `deploy/post-install-check.sh <id> [<previous BUILD_ID>]` runs
  `status --expect`, then checks health and the current BUILD_ID on loopback and the public
  endpoint, every CSS/JS asset of the key pages against the release's own bytes, and the journal.
  The previous BUILD_ID (default: the `previous` release's) must answer 404 at the origin: on
  loopback and through a cache-busted public request. A plain public 200 for it with
  `cf-cache-status: HIT` is an old Cloudflare copy of an immutable asset: it prints `CACHE`, not
  `FAIL`. Any other 200 fails.
- **Sessions.** Run `build` inside `tmux` (or `systemd-run --user`): a dropped SSH session sends
  `SIGHUP`, which stops the build safely but wastes it.
- **Retention.** Nothing is deleted automatically. A release is about 0.8 GB. `rollback --to <id>`
  names any retained release. Migrations stay forward-only: see §11 before rolling back across one.
- **Node modules of the serving checkout.** The settle timers run `tsx` and every tool from the serving checkout's
  `node_modules`, which no release check covers. `node deploy/release.mjs check-node-modules --checkout <dir>` compares
  `node_modules/.package-lock.json` (npm's record of what is installed) with `package-lock.json` (version and integrity,
  extraneous and missing packages; optional and, when none are installed, dev packages are not drift). The settle
  wrapper runs it and **only warns** (`AFLDB_NODE_MODULES_DRIFT` in the journal): a refusing preflight would lose a
  night silently. `status --checkout <dir>` makes the same finding a FAIL for the attended gate.

### Patching and restarts (`AFLDB-ISSUE-351`)

Production applies Ubuntu security updates unattended (`apt-daily-upgrade.timer`, 06:00 plus up to 60 minutes, daily).
Left at its stock settings, `needrestart` then **restarts `afldb` and `postgresql@16-main` itself**: the 2026-11-14 libc6
upgrade did so at 06:35:16-21, and `Requires=postgresql.service` makes the app follow the database. Under the release
route that is also an unattended activation of whatever `current` names. What is prepared (not installed; owner action,
procedure in `docs/v2/evidence/remediation-20261114/hostops/README.md`):

1. `deploy/host-policy/needrestart-afldb-hold.conf` → `/etc/needrestart/conf.d/50-afldb-hold.conf`: needrestart no longer
   restarts those two units. Security updates still install daily; the old libraries stay mapped until you restart.
2. `deploy/host-policy/apt-52-afldb-unattended.conf` → `/etc/apt/apt.conf.d/52-afldb-unattended`: PostgreSQL server
   packages leave the unattended set, because their postinst restarts the cluster regardless of needrestart.
3. An **owned window** (suggested: weekly, after the apt run and outside 05:00-05:30): `sudo needrestart -r l` (list only;
   shows what is owed), `sudo apt-get install --only-upgrade` for any held PostgreSQL package, then your restarts in the
   order PostgreSQL then `afldb`, then `release.mjs status`.
4. `node deploy/release.mjs host-gate [--strict]` in every release packet: refuses while apt is running or
   `apt-daily-upgrade` is due inside `--window-min` (default 90); reports a pending reboot; `--strict` also requires the
   needrestart hold. Since c24 (stream H) it also refuses when a reboot logind has scheduled, a predicted
   unattended-upgrades `Automatic-Reboot`, a `*reboot*` timer with a reboot pending, or another `*upgrade*` timer falls
   inside the window, gives advance notice of later ones, and warns when the running kernel is older than the newest
   installed one. It is read-only (`systemctl show/is-active/list-timers`, `pgrep`, `busctl get-property`, `apt-config
   dump`, the `/boot` listing, world-readable paths); it never runs apt, needrestart or unattended-upgrade. The frozen
   CAND-M packet carries the earlier copy. DEV host policy: `docs/dev-host-maintenance.md`.
5. `status --expect` records the service `InvocationID`, `NRestarts` and `ActiveEnterTimestamp` and compares them with the
   window recorded at `promote`/`rollback`. A (re)start inside or just after an apt run is flagged as not yours;
   `--confirm-restart-invocation <InvocationID>` is your explicit way past it, for that one restart only (AFLDB-ISSUE-366):
   status fails if the service is now a different invocation, and a later restart needs its own confirmation. Nothing
   else (`promote --attended`, an earlier status PASS) counts as one. `bash deploy/post-install-check.sh
   [--confirm-restart-invocation <InvocationID>] <release-id> [<previous-BUILD_ID>]` passes it to its own
   `status --expect`, so S7 and S8 judge the same attested restart. The unbound `--confirm-attended-restart` flag of
   `status` still works but is not carried by the post-install check.

A **pending reboot** (kernel packages; `/var/run/reboot-required`) is a separate owner operation, never an unattended one:
there is no `Automatic-Reboot` (production, read-only 2026-11-14; not re-read since). Procedure and recovery: the README
above. The DEV host is different: it reboots itself at 03:00 (`docs/dev-host-maintenance.md`).

## 3b. Site design releases (`AFLDB-ISSUE-388`)

The admin "Site design" setting is a **selection for the next release**, not the live design. The live design is a build
input: `npm run build` runs `tools/build/resolve-site-design.ts`, which reads `site.frontend_design` (or an explicit
`AFLDB_SITE_DESIGN`), refuses an unready design or a bad stored value, and writes `site-design.build.json` (`design`, `source`
of `db`, `env` or `env-unready`, `readAt`). Saving the setting changes nothing until a build is made and restarted. The
resolver loads `.env` through `@next/env`, which it relies on being present through `next` (after `npm ci`).

**Production.** `release.mjs build` reads that record from its workspace before it deletes the source, refuses
`env-unready`, and writes `siteDesign: { design, source }` into `release.json` (a revision built before 388 has no record:
`classic`, source `none`). `adopt` records the checkout's `site-design.build.json` when it has one (its design and source;
`env-unready` refused; `--site-design` must agree; a record newer than the in-place `BUILD_ID` belongs to a later build that
did not finish and is refused: rebuild, or remove it and pass `--site-design`), and otherwise `classic` or `--site-design
<d>`, source `adopted` (a pre-388 bundle). The staleness check is one-directional: an older record left by a different
build is not detected. It prints the
design on `RELEASE READY`; `status` prints the serving release's. When the candidate's design differs from the serving
release's, the boot smoke refuses unless `/` rendered 200 (a beta claim could be minted; the usual tolerated 307 is not
enough), carries the design witness, and answers a second request from the ISR cache. `promote` prints both designs and
refuses a change unless `--accept-site-design <the candidate's design>` is given; the refusal names both exits (accept, or
rebuild with `AFLDB_SITE_DESIGN=<serving design>`). A serving release with no `siteDesign` (every release before 388) reads as
`classic`. The restart stays the operator's attended step (3a).

**Restore or hold.** (a) *Fast restore*: `release.mjs rollback --attended` to the previous release, the attended restart,
then `site-design-check --expect <prior design>`; then re-save the prior design in admin, or the next release republishes the
newer selection. (b) *Forward restore*: save the prior design, build, `promote --accept-site-design <prior>`, restart, check.
(c) *Hotfix while a selection is pending*: build with `AFLDB_SITE_DESIGN=<serving design>` in the environment of the `build`
command (not in `.env`, which would win), so the record shows `source: env` and `promote` sees no design change. DEV uses (b).

**The check** (read-only, Node built-ins only; mints the smoke's beta claim from `--env-file`, default `./.env`):

```bash
node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect <design> --season 1964 --club fitzroy \
  --player <slug-id outside the prebuilt 500> [--unmatched /afldb-design-check-404] [--expect-build <BUILD_ID>] \
  [--workers N] [--rounds R] [--env-file <path>]       # exit 0 only on the final line "SITE DESIGN CHECK PASS <design>"
```

It requests `/`, `/seasons/<year>`, `/clubs/<slug>`, `/about`, `/privacy`, the player and the unmatched URL, each over a fresh
connection. Every response needs the expected status (200; 404 for the unmatched URL) and `text/html`; a redirect or any other
status fails. A non-Classic design is witnessed by `data-site-design="<x>"`; Classic by `data-site-layout=` on `<html>` and
`class="site-header"` with no design marker. For every route but the unmatched URL a repeat request must answer
`x-nextjs-cache: HIT` or `STALE` with no `private` or `no-store` in `Cache-Control`. With `--workers N` it requires every
worker 1..N (the `x-afldb-worker` header) to answer every path, up to `--rounds` x N requests per path (default 8), and fails,
naming `AFLDB_TRACE_REQUESTS`, if no response carries the header; without `--workers` the output says `workers: unattributed`
and each cached path is asked twice. `--expect-build` compares `x-afldb-build` where present. The design-switch release sets
`AFLDB_TRACE_REQUESTS=on` on production so the same every-worker rule applies there (plan D-388-9 option a).

**DEV (`deploy/sync-dev.ps1`).** For a run that builds, a gate step runs **after** the fast-forward, `npm ci` and the migrations
(it needs the new revision and its `node_modules`) and **before** the release build. It runs the resolver with `--check` (prints
`{"design","source"}`, writes nothing), then `release.mjs site-design-gate` reads the design DEV is **serving** from the running
service (`/` with the minted claim), never from a build record. It refuses (exit 48) when the serving design is unreachable or
ambiguous, or differs from the resolved one, **unless** `-AcceptSiteDesign <the resolved design>` is given (an unreachable
serving design proceeds only on that acceptance); `env-unready` is refused always; an accepted change also needs
`-SiteDesignPlayer`. "Writes nothing" is true of the gate and of the build it stops; the fast-forward, install and migrations
before it have run. The release build then runs with `AFLDB_SITE_DESIGN=<gated design>` (AFLDB-ISSUE-392: `release.mjs build`
outside the serving tree, never `npm run build` in place), so it bakes exactly the design the gate passed (the resolver reads
no database selection; readiness still applies), and a selection saved during the build cannot reach it. The pinned
resolution is proven first with `--check` (it must be `{"design":"<gated>","source":"env"}`): otherwise exit 50, nothing
built. The candidate's `release.json` must then name the gated design, and the candidate must `verify`; otherwise exit 51:
the candidate is not promoted and DEV keeps serving the pre-run release unchanged. After the promote, restart, readiness and
`status`, `site-design-check --expect <resolved> --workers <-SiteDesignWorkers, default 4>` runs with `-SiteDesignSeason`
(1964), `-SiteDesignClub` (fitzroy) and `-SiteDesignPlayer` (a slug-id outside the prebuilt 500: those depend on view counts,
so there is no safe default); a failure is recovered with cause 49 (54 or 55). A building run needs `AFLDB_TRACE_REQUESTS=on`
in `.env` (the gate refuses without it). Without `-SiteDesignPlayer` an unchanged design skips the check and says so.

**Preview needs a secure context.** In a production build Next always sets the Draft Mode cookie `Secure; SameSite=None`, so a
browser stores it only over HTTPS or on `localhost`/loopback. On any other plain-HTTP origin (DEV's LAN address
`http://10.0.40.100:8090`) `/admin/settings` says so, the Preview buttons are disabled, and the start action refuses (no
claim, no Draft Mode, no audit row) instead of silently showing the live design. Known DEV limitation: preview DEV through a
browser on the host via `localhost`, or HTTPS. Production is HTTPS; after a release, `/admin/settings` there must show no
`[data-preview-insecure]` note (that proves the proxy reports `https`).

## 4. Service management

```bash
systemctl status afldb
systemctl restart afldb
journalctl -u afldb -f          # live logs
journalctl -u afldb --since "1 hour ago"
```

The unit is `enabled`, so it starts at boot and after a PostgreSQL restart. `Restart=always` with `StartLimitBurst=5` means a crash loop stops and stays visible rather than retrying silently.

### Hardening

The unit runs with `ProtectSystem=strict`, `ProtectHome=read-only`, `PrivateTmp`, `NoNewPrivileges` and a `@system-service` syscall filter. Only `.next` is writable, for the ISR cache. With the
release-route drop-in (§3a), only `/home/arm/afldb-releases/releases` and the apex page directory are
writable.

## 5. Clustering

SSR is CPU-bound and Node is single-threaded, so one process serialises concurrent renders. `deploy/server-cluster.mjs` forks `AFLDB_WORKERS` (default 4) workers sharing one listening socket.

Measured, concurrency 20 for 20 s against the full dataset:

| | 1 worker | 4 workers |
|---|---:|---:|
| Throughput | 46.1 req/s | **213.6 req/s** |
| p50 | 284 ms | **31 ms** |
| p95 | 1,489 ms | **391 ms** |
| p99 | 1,659 ms | **523 ms** |
| Errors | 0 | 0 |

Worker count is **not** one per core: each worker holds its own PostgreSQL pool, and 24 × 10 would exhaust `max_connections` (100).

### Stopping and restarting (AFLDB-ISSUE-446)

- On SIGTERM or SIGINT the primary forks nothing more, passes the signal on, and exits 0 as soon as its last worker has. A
  worker finishes the requests it has, answers with `Connection: close` and exits 143 (130 on SIGINT). One still busy after
  5 s is killed. A second signal changes nothing. `Restart=always` applies as before.
- Limits of the stop: a request or a download that needs more than 5 s after the signal is cut, and so is a response that
  had ended at the signal while a slow reader still had some of it to fetch (Node closes such a connection as idle).
- While serving, a worker that ends for any reason is replaced after a back-off (1 s, 2 s, 4 s, up to 30 s) under the same
  ordinal. More than 10 in 60 s end the primary with status 1, and systemd's start limit takes over.
- **The first restart that installs this supervisor is still stopped by the one before it**: the old release answers again
  for about 3.5 s, about 1 s after the signal. The same holds for a restart that leaves a release without the change
  (after a rollback past it). Neither runs beside the new release. That pattern (refused, old release, refused) is what a
  poll with a new connection each time shows. A client that keeps its connection, Caddy included, can see the old release
  **without a gap for the whole 5 s**.
- Measured on an isolated copy (4 workers): SIGTERM to the primary, the DEV route, about 5.7 s without an answer, 5 s of
  it `RestartSec=5`; `systemctl restart` about 0.6 s. Before: 10.6 s and 5.5 s, with the old release answering in the middle.
- Those times hold when nothing is in progress. A slow request, or a connection that was opened and never used, holds the
  stop up to its 5 s bound: then up to about 10.5 s (SIGTERM) or 5.5 s (`systemctl restart`), all of it **without an
  answer**. The bound is the old one, but the old supervisor answered for some of that time. So judge a restart by the journal
  (`[afldb] all workers stopped`, no `restarting in`) and by no old answer after the first refusal, not by its length.
- Caddy answers 502 while the port is closed. If its 30 s health check falls into that time it answers 503 until the next
  check, so the site can be away for up to about 35 s although the service is back. Check the service on loopback before
  you judge a restart by the public address.

### Sizing the connection budget

Every worker holds **two** pools, not one, so the service's peak is `AFLDB_WORKERS × (AFLDB_POOL_MAX + 3)` — the `+3` being the separate auth pool in [`src/db/authClient.ts`](../src/db/authClient.ts). Miss the auth pool and the arithmetic understates the real figure by a third.

Both values live in each host's **`.env`**, never in `deploy/afldb.service`. systemd applies `Environment=` after `EnvironmentFile=`, so a value in the unit would override `.env` on every machine the unit is installed on — and the two hosts are not comparable:

| Host | Spec | `AFLDB_WORKERS` | Peak connections |
|---|---|---:|---:|
| Development (streamanator) | 24 cores, 31 GB | 4 | 52 |
| Production droplet | 2 vCPU, 4 GB, PostgreSQL co-located | 2 | 26 |

Both against `max_connections` of 100.

| Consumer | Connections |
|---|---:|
| App pools (2 × 10) | 20 |
| Auth pools (2 × 3) | 6 |
| **Service peak** | **26** |
| Headroom against `max_connections` (100) | 74 |

One worker per vCPU. This box is not the 24-core development host, and CPU is not the first ceiling it hits: with 4 GB shared between Node and PostgreSQL, memory usually is, and each extra worker costs both. Raise `AFLDB_WORKERS` only once `journalctl -u afldb` shows CPU saturation arriving *before* memory pressure.

**If the database ever moves to a managed plan**, the connection limit replaces `max_connections` as the ceiling, and it is a hard one — exceeding it does not degrade, it fails with `too many clients`. Entry tiers are tight: 22 connections at 1 GB, 47 at 2 GB. At 22 the same formula caps you at two workers with a pool of 5.

Builds need their own budget. Prerendering forks a worker per core, each with a 2-connection pool, so a 24-core build box asks for 48 — over a managed limit before the build finishes. `AFLDB_BUILD_WORKERS` caps Next's static-generation workers; leave it **unset** against a local cluster, where Next's default is correct.

```bash
AFLDB_BUILD_WORKERS=4 npm run build     # 4 × 2 = 8 connections
```

## 6. Health

```bash
curl http://127.0.0.1:3100/api/health     # direct
curl http://10.0.40.100:8090/api/health   # through the proxy
```

Returns `{"status":"ok","database":"ok","latencyMs":N}`, or HTTP 503 with `"database":"unreachable"`. It deliberately reveals no version, hostname or connection detail. Caddy polls it every 30 s.

## 6a. Clean rebuild (`afldb_test`, and the `code_test_db` rehearsal)

The canonical clean rebuild is one runner with **two explicitly supported destructive
targets** (AFLDB-ISSUE-093 §10; the second added by AFLDB-ISSUE-146):

| Target | Purpose | Selected by | Dedicated DSN variables |
|---|---|---|---|
| `afldb_test` | normal test/integration rebuild | default (no `--target`), or `--target afldb_test` | `AFLDB_TEST_DATABASE_URL` (owner), `AFLDB_TEST_IMPORT_DATABASE_URL` (import) |
| `code_test_db` | disposable full-rebuild rehearsal | `--target code_test_db` only | `AFLDB_CODE_TEST_DATABASE_URL` (owner), `AFLDB_CODE_TEST_IMPORT_DATABASE_URL` (import) |

Normal test rebuild — unchanged:

```bash
npm run db:test:rebuild -- --acknowledge-destroy afldb_test
```

**The ordinary CLI no longer runs `--target code_test_db` (AFLDB-ISSUE-324, intentional).**
`npm run db:test:rebuild -- --target code_test_db …` (with or without `--plan`) is now refused
before any database contact, on every platform: the ordinary path runs only a closed table of
`npx tsx` argument lists and the two package scripts `db:migrate:test` / `db:privileges:test`,
mapped to the bound `node` and the checkout's own `node_modules/tsx/dist/cli.mjs`, and
`db:migrate:code-test` / `db:privileges:code-test` are deliberately not in that table (owner
ruling, ISSUE-316 revision J; a test pins the refusal). The dedicated `code_test_db` rehearsal
tools (`npm run db:code-test:*-rehearsal`, which call the runner directly) are unaffected. The
target contract below still describes how the runner itself validates a `code_test_db` binding.

The ordinary path also refuses, before anything runs, when:

- the checkout's `node_modules` (or anything under it) is a symbolic link or junction to a
  shared installation. Every package file must be physically inside the checkout. npm's own
  `.bin/<name>` links are admitted only when every hop of the link chain stays inside the
  checkout's real `node_modules` and the chain ends at a regular file there. A chain that
  leaves and comes back is refused. The single exception is the two esbuild native binaries tsx execs
  (`node_modules/tsx/node_modules/{@esbuild/linux-x64,esbuild}/bin/esbuild`). Each may be an
  absolute symlink to its fixed, policy-bound real path in the reviewed DEV clean install, and
  its bytes must hash to the fixed sha256 before every execution. A regular file there claims
  no exception.
- the environment carries `ESBUILD_BINARY_PATH`, `NODE_OPTIONS`, `NODE_PATH` or
  `TSX_TSCONFIG_PATH`. These are refused, not stripped.

Add `--plan` to print the stage graph and exit without touching anything. The core source is
never named on the command line (it is the single accepted baseline in
`data/reference/fitzroy-accepted-baselines.json`); `--fitzroy-label <label>
--acknowledge-partial-fitzroy` is only for a deliberate partial rebuild.

**It is destructive.** It drops every table, non-public schema, routine and type in the
selected database — a genuine clean slate, not a truncation — while preserving the `pg_trgm`
and `unaccent` extensions, which are owned by another role. The `code_test_db` rehearsal exists
so a complete clean rebuild can be proven without touching `afldb_test`, `afldb_dev`, any
retained `*_pre_rebuild_*` database or production.

**Target contract — every refusal happens before any database contact:**

- The target is an allowlist of exactly `afldb_test` and `code_test_db`. Anything else is
  refused by name: `afldb_dev`, `afldb_prod`, any name containing `prod`, any preserved
  `*pre_rebuild*` database, and any other database — an arbitrary `*_test` name such as
  `random_test` included.
- `--acknowledge-destroy` must name the selected database **exactly**: `afldb_test` for the
  default target, `code_test_db` for the rehearsal. `--target code_test_db
  --acknowledge-destroy afldb_test` is refused, and so is the reverse.
- Each target reads only its own DSN variables. The rehearsal never borrows
  `AFLDB_TEST_DATABASE_URL`, and the test rebuild never reads `AFLDB_CODE_TEST_*`. A missing
  variable is a refusal, not a fallback.
- The database named inside the DSN must equal the selected target. The target is never
  inferred from a DSN: `AFLDB_CODE_TEST_DATABASE_URL` pointing at any database other than
  `code_test_db` is refused, as is `AFLDB_TEST_DATABASE_URL` pointing at `code_test_db`.
- The import DSN must name the same database as the owner DSN. Without a restricted import
  credential the runner fails closed; `--allow-owner-import-dsn` is the only, explicit,
  substitution.
- A bare `--target` with no value is refused rather than falling through to the default.
- **The DSN must say where it goes, completely (AFLDB-ISSUE-278).** psql hands the DSN to
  libpq, whose URI parser lets a query parameter override the path and fills anything left
  unset from the environment. So a rebuild or `db:test:prove-reset` DSN must be
  `postgres(ql)://user[:password]@HOST:PORT/DATABASE` — lower-case scheme, one literal host
  name or IP, an explicit numeric port — and is refused if it carries a `dbname`, `host`,
  `hostaddr`, `port`, `service`, `user` or `options` query parameter, a comma host list, a
  percent-escaped or dot-segment database name, no host, or no port. **Compatibility:** a
  Unix-socket, host-less or default-port DSN no longer works for these two commands (write
  `localhost:5432`); other tools are unchanged. These commands also ignore an inherited
  `PGHOST`, `PGHOSTADDR`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGSERVICE`, `PGSERVICEFILE`,
  `PGSYSCONFDIR`, `PGOPTIONS`, `PGTARGETSESSIONATTRS` and `PGLOADBALANCEHOSTS` (removed from the
  environment their psql and stage children receive; your own shell is not changed), and start
  psql with `-X` so no `psqlrc` runs. A password in the DSN still travels in `PGPASSWORD`
  (ISSUE-313); `PGPASSFILE` and the `PGSSL*` settings are left alone.
- Every psql stream the runner sends (the reset and both validation streams) begins with an
  identity assertion: connected to the acknowledged database as `afldb_owner`, or the stream
  stops before anything else runs.
- No refusal message ever includes a DSN, host or credential — database and variable names
  only.

`code_test_db` must already exist and be owned by `afldb_owner` (no DSN in the credential model
can create or drop a database); the runner resets it in place exactly as it resets `afldb_test`.
`tools/maintenance/00_install_postgres.sh` bootstraps it alongside `afldb_dev` and `afldb_test` —
including the `pg_trgm` and `unaccent` extensions migration `008_search.sql` requires — so a host
provisioned through the normal bootstrap procedure never hits the AFLDB-ISSUE-146 missing-extension
defect a manually created `code_test_db` did. `npm run db:test:prove-reset` remains pinned to
`afldb_test` only.

**Preflight runs before any destruction.** Every tracked DraftGuru input is checked and
`import_draftguru.py --validate-only` must report 42 sha256-verified year pages, 5,057
persons and 6,810 picks. A missing input fails while the database is still intact.

Stage order (fixed). `planStages()` in `tools/db/rebuild-test.ts` is the authority; the
stage `id` is what `--plan` prints and what a failure names.

| # | `id` | Stage | Credential |
|---|---|---|---|
| 1 | `precheck` | every required input, and the capture root, before anything is destroyed | none — no database contact |
| 1a | `afl-api-ownership-census` | **validation** — refuse if any completed season in the rebuild scope holds a canonical match owned by source `afl_api`, naming every season and count; runs before the capture marker and the reset, with no override (AFLDB-ISSUE-233 D-233-3) | `AFLDB_TEST_DATABASE_URL` (owner; one read-only transaction) |
| 2 | `afl-api-adjudications-capture` | **capture** the combined rebuild state — the human `afl_api` adjudication ledger (AFLDB-ISSUE-235), the importer-created `afl_api` identities (AFLDB-ISSUE-237) and the manual player registrations (AFLDB-ISSUE-245) — before anything is destroyed, then set the database marker | `AFLDB_TEST_DATABASE_URL` (owner; read-only snapshot, then the marker in its own transaction) |
| 3 | `recreate` | database reset (clean slate, not a truncation) | `AFLDB_TEST_DATABASE_URL` (owner) |
| 4 | `migrations` | migrations — the complete tracked set, `001` through the current terminal migration, no hard-coded count (`db:migrate:test`; `db:migrate:code-test` only through the dedicated rehearsal tools — the ordinary CLI refuses it, AFLDB-ISSUE-324) | `AFLDB_TEST_DATABASE_URL` |
| 5 | `privileges` | privileges (`db:privileges:test`; `db:privileges:code-test` only through the dedicated rehearsal tools — the ordinary CLI refuses it) | `AFLDB_TEST_DATABASE_URL` |
| 6 | `reference` | reference data | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 7 | `fitzroy` | fitzRoy / AFL Tables core | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 8 | `heights` | heights — AFL Tables player-details register | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 9 | `heights-afl-api` | heights — AFL API season rosters (evidence only) | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 10 | `heights-wikipedia` | heights — tracked adjudication set (evidence only) | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 11 | `birth-dates` | birth dates — AFL Tables club player lists | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 12 | `coaches` | coaches + match coaches — AFL Tables coach pages | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 13 | `father-son` | father–son selections — tracked Wikipedia list | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 14 | `siblings` | sibling relationships — tracked families export | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 15 | `after-siren` | after-the-siren kicks — tracked exports | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 16 | `after-siren-reconcile` | **validation** — loaded rows vs a fresh re-resolution | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 17 | `manual-registrations-reinstate` | **reinstate** the captured `data_overrides` player creation records and their attribution actors, one transaction (AFLDB-ISSUE-245) | `AFLDB_TEST_DATABASE_URL` (owner) |
| 18 | `manual-registrations-replay` | the production `replay_admin_overrides(players)` — re-create or bind every registered player (AFLDB-ISSUE-245) | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 19 | `manual-registrations-verify` | **validation** — every registration back under its stable identity (AFLDB-ISSUE-245) | `AFLDB_TEST_DATABASE_URL` (owner, read-only transaction) |
| 20 | `draftguru` | **DraftGuru** | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 21 | `afl-api-adjudications-reinstate` | **reinstate** the importer-created `afl_api` identities, the adjudication ledger and the human `resolved` identities, clear the marker — one transaction (AFLDB-ISSUE-235/237) | `AFLDB_TEST_DATABASE_URL` (owner) |
| 22 | `afl-api-adjudications-bijection` | **validation** — the combined importer/human identity invariant, and no marker remains | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 23 | `awards-honours` | **awards & honours** (tracked manifests); `--hold-out-unloaded-seasons` keeps 22 Under 22 rows for seasons after the loaded matches out (AFLDB-ISSUE-381 D-381-2) | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 24 | `brownlow-season` | Brownlow season totals — tracked artefact, plus any season-scoped AFL API artefact `data/brownlow/season-votes-afl_api-<season>.csv` for a season `stat-availability.json` marks complete (AFLDB-ISSUE-233 D-233-2) | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 25 | `derived` | derived summaries | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 26 | `coleman` | Coleman (derived) | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 27 | `first-kick-goal` | first-kick goal records — pinned curated extract + tracked manifest (`data/records/first-kick-goal.source.json`), via the unchanged importer under `--provenance` (AFLDB-ISSUE-249); `--hold-out-unloaded-seasons` keeps records for seasons after the loaded matches out (AFLDB-ISSUE-381 D-381-2) | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 28 | `ladder-witness` | **validation** — cross-check `club_seasons` | `AFLDB_TEST_IMPORT_DATABASE_URL` |
| 29 | `fingerprints` | **validation** — per-domain row counts vs the contracts | `AFLDB_TEST_DATABASE_URL` |

Stages 8–16 are the AFLDB-ISSUE-118 additions (§23.19, §23.24, §23.27, §23.29, §23.31,
§23.33–§23.35). Every one reads a tracked, manifest-pinned artefact, contacts no network, and
resolves people **only** through the AFL Tables profile-url identities `fitzroy` registers —
which is why they all follow it and why nothing later reads them. `after-siren-reconcile`,
`manual-registrations-verify`, `afl-api-adjudications-bijection` and `ladder-witness` are
validation stages: they open one connection and write nothing.

### State the rebuild carries across the reset

Three kinds of state exist on `afldb_test` that no tracked source can reproduce. The rebuild
carries all three through **one combined capture** (`tools/migration/rebuild_afl_api_adjudications.ts`,
format `afldb.afl_api_identities.rebuild_capture` **version 3**), taken in stage 2 and replayed
after the source stages. The sections never travel apart: they are captured, verified, adopted
or refused together, under one file, one payload hash and one database marker.

| Section | Durable authority captured | Replayed by | Issue |
|---|---|---|---|
| `registrations` | every `data_overrides('players', 'manual_admin_edit:<token>', 'identity')` creation record: the token, the payload as PostgreSQL's own jsonb text, both timestamps, the actor's email and role | stages 17–19 | AFLDB-ISSUE-245 |
| `importerRows` | every importer-created `afl_api` identity, keyed by its player's forward stable identity (AFL Tables path) | stage 21 (a) | AFLDB-ISSUE-237 |
| `ledgerRows` | every `afl_api_identity_adjudications` row: original id, action (`linked`, `revoked` or `corrected`), `supersedes_id`, `player_identity`, `previous_player_identity` (verbatim), audit fields, actor email and role | stage 21 (b)–(b′ verify) | AFLDB-ISSUE-235, AFLDB-ISSUE-238 |

No section carries a `players.id` or an `auth_users.id` as identity. Both appear only as
audit fields, outside the payload hash; every replay remaps through a stable identity (a
`manual_admin_edit` token, an AFL Tables profile path, an actor email). A `corrected` row's
`previous_player_identity` (AFLDB-ISSUE-238) is a stable identity with no foreign key: it is carried
and reinstated verbatim, never remapped, and only resolved. Its `previous_state` is lineage-local
audit, also copied verbatim. `data_edits` is not
carried: it is the audit log, keyed by surrogate `row_id`, and nothing on `afldb_test` resolves
identity through it.

**Where the capture lives.** `AFLDB_REBUILD_CAPTURE_ROOT` must be set to an absolute path
outside every checkout; stage 1 refuses otherwise. The pending capture is
`<root>/<target>/afl-api-identities.capture.json` (written to a temporary name and renamed).
It holds admin emails and notes: keep the root out of every repository. After stage 21 commits
it is renamed `afl-api-identities.<timestamp>.<hash>.reinstated.json` and kept. A version-2
file (the pre-ISSUE-238 combined format, which cannot carry a `corrected` row or
`previous_player_identity`), a version-1 file (the pre-ISSUE-245 combined format, which cannot say
what registrations the database held) and the ISSUE-235-era ledger-only file are all refused by
name, never upgraded. An **archived** version-2 capture stays readable only by
`recover_afl_api_adjudications.ts` (a recovery-only reader of its ledger section); the rebuild
itself never reads one.

**Do not upgrade tooling mid-rebuild.** A rebuild that is pending under the version-2 tooling (a
version-2 marker is set, or a version-2 pending capture exists) must be completed, or recovered
with `--recover-afl-api-adjudications`, using that same older tooling. The version-3 tooling refuses
a version-2 file and a version-2 marker by name and leaves both untouched. Only after that rebuild
has finished (marker cleared, capture archived) take a fresh version-3 capture.

**The database marker.** After the file is durably written, stage 2 sets a `COMMENT ON
DATABASE` on the target (`{format, version, capturedAt, payloadSha256, fileSha256}`). It
attaches to the database object, so the reset does not remove it. Only stage 21 clears it,
inside its own transaction, as its last step. Every reinstate stage (17 and 21) refuses unless
the marker is present and names exactly the pending capture.

**Stage 2 — capture, before destruction.** One read-only snapshot. A capture failure stops the
rebuild with nothing destroyed. It refuses on any state the replay could not reproduce exactly:

- a creation record in any field group other than `identity`, or an inactive one;
- a payload key outside the creation record's shape, no `display_name`, a `dob` with no
  `dob_confidence`, or a malformed profile path;
- a token that names no player, or more than one;
- a registration's AFL Tables path attached to a different player, or a registered player
  holding an AFL Tables path its creation record does not carry;
- two registrations claiming one path or one player;
- a `manual_admin_edit` identity with **no** creation record — the player the reset would
  destroy and nothing would re-create, which is the AFLDB-ISSUE-245 loss itself;
- a later source-keyed correction (`afltables:<path>`) of a registered player: player
  corrections are not carried, and the creation record alone would not reproduce that player;
- an actor with no email (a permanently deleted author is no such case: the capture gives it a stand-in address,
  AFLDB-ISSUE-452), a role outside `auth_users_role_check`, or one actor captured in two
  roles across the registrations and the ledger;
- the AFLDB-ISSUE-237 D5/D7/D13 and OD-6 importer refusals, and the ISSUE-235 ledger rules;
- (AFLDB-ISSUE-238) a ledger that breaks the correction contract, checked straight after the
  ledger read: a `corrected` row with no `previous_state` or `previous_player_identity`, or with
  one equal to its `player_identity`; a human-origin correction that does not supersede the
  preceding `linked` row of its provider; an importer-origin correction after a net-linked state;
  a second correction, or any row after one; a `linked`/`revoked` row carrying
  `previous_player_identity`;
- (AFLDB-ISSUE-238) an importer-created `afl_api` row for a corrected provider;
- (AFLDB-ISSUE-238) for any net-corrected provider, `previous_player_identity` (P) or
  `player_identity` (P′) that does not resolve to exactly one live player, or P and P′ resolving to
  the same player. This check is deliberately narrow: stage 2 does not run a full correction
  census.

**Stages 17–19 — registrations, before `draftguru`.** They run after every source stage that
creates or enriches players by AFL Tables path, and before `draftguru` and every AFL API
replay. `import_draftguru.py` resolves manual and AFL Tables targets that must already exist,
and stage 21 reverse-resolves every importer identity to exactly one rebuilt player.

- **17 `manual-registrations-reinstate`** (one owner transaction) plans against the rebuilt
  database first. It refuses before any write if the database already holds a manual override
  or a `manual_admin_edit` identity (a duplicate manual identity), if a captured path is held by
  an identity row that is not a bindable `afltables_profile_url` identity, if a path is held by
  two source players, or if two registrations would bind to one player. It then recreates each
  actor and inserts every creation record exactly as captured: payload text re-cast by the
  server, both timestamps to the microsecond. It reads them back byte for byte. **Actors:** one
  per case-insensitive email. An existing account is reused untouched only when it already
  holds the captured role. A different role is conflicting actor state and STOPs; a credentialed
  account is never overwritten or downgraded. Two accounts on one email STOP. Otherwise an
  attribution-only row is created with the captured role, no password, no TOTP, no session,
  and `disabled_at` set; an open admin invite for that email STOPs. The marker is **not**
  cleared here.
- **18 `manual-registrations-replay`** runs `tools/migration/replay_manual_registrations.py`,
  which calls the production `replay_admin_overrides(pg, "players")` and nothing else, as the
  import role, on the named target only. Each registered player is re-created with its token
  and its AFL Tables path. **Source-owned convergence:** when the accepted source now carries the
  player (they debuted, and `fitzroy` created them under that path), the token is **bound** to
  that existing player instead. There is no duplicate and no name-only linking.
- **19 `manual-registrations-verify`** (owner, read-only) re-captures the live registrations
  and requires them to equal the capture, surrogates aside, with none of stage 2's problems.

**Stage 21 — AFL API identities, one transaction:**

1. **(a)** the importer rows replayed by stable identity;
2. **(b)** the ledger reinstated under its original ids, sequence advanced, and read back
   byte for byte (`previous_player_identity` included);
3. **(b′ write)** (AFLDB-ISSUE-238 rebuild REPLAY) for each corrected provider: classify it
   against the rebuilt database and require CPC class 3 (no provider row) with an empty
   closure, then insert its `resolved` `afl_api_admin_adjudication` row at P′. Any other class, a
   MOVE or DELETE, or any STOP is a hard STOP. It writes nothing else: no ledger row, no import
   batch, no canonical row or application, no finding, no typed projection;
4. **(c)** the D15 human replay with an empty expected-supersede set. Every corrected provider,
   and only those, must come back ALREADY_SATISFIED;
5. **(b′ verify)** for each corrected provider: the correction-satisfaction check, the ledger row
   count and digest unchanged, no second `corrected` row, and no batch bound to the correction;
6. **(d)** exact importer parity and the combined invariant;
7. **(e)** the marker cleared.

(b′) straddles (c) on purpose, and the order must not change. The correction-satisfaction check
includes the whole-table identity invariant, which holds only once D15 has inserted every ordinary
`linked` row, so it cannot run before (c). D15 only confirms a correction and never inserts it, so
the corrected row must already exist when (c) runs. With no corrected row, neither (b′) half issues
any SQL and the stage runs exactly as before. Any failure rolls all of it back and keeps the marker.
(b′) runs on the stage's own owner DSN, `AFLDB_REBUILD_ADJUDICATION_DSN`, behind the same target,
database and marker checks. It adds no role and no privilege.
`admin_user_id` is remapped by email; an existing account (including one stage 17 recreated)
is reused unchanged. **Stage 22** is read-only, on the import DSN. It asserts the combined
invariant and that no marker remains. For each corrected provider it also proves SAT-1:

- the ledger is structurally valid and its net state is the correction;
- P and P′ each resolve to exactly one player, and they are different players;
- the provider is `resolved`/`afl_api_admin_adjudication` at P′;
- the corrected adjudication ledger row itself also names P′ (`A.player_id = P′`);
- the extended provider/player bijection holds.

With no corrected row, Stage 22 behaves and reports exactly as before.

**The `players` fingerprint.** The accepted baseline measures the source's players, so the
final `players` gate excludes AFL Tables identities the registration replay created (`resolved`
rows on a registered token's player under its creation record's path). A registration bound to a
source player stays counted.

**Recovery.** The capture is the recovery source; a re-run never captures a reset database as a
new baseline. The next stage 2 compares the pending capture with the live database, all three
sections:

| Marker | Live database | Stage 2 does |
|---|---|---|
| present | no pending file (another worktree/host) | **refuse**; point `AFLDB_REBUILD_CAPTURE_ROOT` at the pending capture |
| present | AFL API sections empty; registrations empty or exactly the capture's (a run that failed after the reset, including after stages 17–19 committed) | with `--recover-afl-api-adjudications`, **adopt** the original capture (the reset then replays every section again); otherwise refuse and name the flag |
| present or absent | otherwise equal to the capture in every section (died before the reset, or after stage 21 committed but before the rename) | verify read-only — both replays and the registration verification insert nothing, the sequence and bijection hold — then archive and capture afresh; otherwise `already_reinstated_unverified`, capture left in place |
| absent | empty | with `--recover-afl-api-adjudications`, adopt; otherwise refuse |
| any | anything else | **refuse**; reconcile by hand |

`--rehearsal-stop-after recreate` (`code_test_db` only, exit code 86) stops deliberately after a
successful reset so the `--recover` path can be rehearsed.

- Integration fixtures that write adjudications, `afl_api` identities or manual players on
  `afldb_test` must delete them in teardown, as the owner role. Otherwise the next rebuild
  carries them, or stops on them.

**Rehearsals on `code_test_db`.** `npm run db:code-test:issue237-rehearsal` (AFL API identities)
and `npm run db:code-test:issue245-rehearsal` (two ISSUE-224-style registrations, one with an AFL
Tables path and an importer provider) each run `seed`, `verify --phase pre`, the rebuild,
`verify --phase post`, `teardown`. Run them one at a time: each fixture treats the other's
`afl_api` rows as foreign.

**There is no Gridley stage.** The captured external grid corpus (migration 080,
`external_grid_sources` / `external_grids` / `external_grid_axes`) is not produced by a
rebuild, so a rebuilt database carries those tables empty apart from 080's own seed row. It is
preserved across a promotion by the contract instead — `docs/production-promotion.md` §1 and
§7.4b (AFLDB-ISSUE-141).

The awards & honours stage (AFLDB-ISSUE-112) runs the eight manifest-backed
groups and carries **no** `AFLDB_LEGACY_SQLITE` in its environment; the legacy
`awards` group is deliberately not in it. It follows DraftGuru because every
family carries player links and the canonical `players` population must be
complete first. Coleman keeps its own later stage because it is derived and
must run after `season_metadata` (AFLDB-ISSUE-111).

The credential column is written for the default target. Under `--target code_test_db` every
stage is identical and reads `AFLDB_CODE_TEST_DATABASE_URL` / `AFLDB_CODE_TEST_IMPORT_DATABASE_URL`
wherever the table says `AFLDB_TEST_*`; the stage ids, order and validation gates do not change.

Data stages need the target's restricted `afldb_import` DSN (`AFLDB_TEST_IMPORT_DATABASE_URL`,
or `AFLDB_CODE_TEST_IMPORT_DATABASE_URL` for the rehearsal). The runner **fails closed** without
it and never inherits the development `AFLDB_IMPORT_DATABASE_URL`, which points at `afldb_dev`.
`--allow-owner-import-dsn` runs the data stages as owner deliberately, at the cost of the
AFLDB-ISSUE-083 blind spot.

`--fitzroy-label` is required and must name a manifest declaring `full_history`.
`trial-2024` is a trial snapshot and can never satisfy full-history mode; use
`--acknowledge-partial-fitzroy` to rebuild from partial core data on purpose.

DraftGuru's canonical source is the accepted Stage A snapshot plus the tracked event/club
contracts and the explicit-decision ledger. **It has no `AFLDB_LEGACY_SQLITE` dependency**,
and the retired `tools/migration/import_draft.py` is never invoked. A Stage B3 person-page
bridge is optional and absent by default; unbridged persons stay `unmatched`.

## 6b. Promoting a rebuilt database to production (`AFLDB-ISSUE-125`)

A rebuilt `afldb_test` is **never restored over `afldb_prod`**. It is restored into a new
candidate database on the production host, every production-owned table in the candidate
is reinstated from the mandatory pre-cutover backup, a read-only checker refuses any
test-fixture identity, and only then are the two databases renamed. The full procedure,
the per-table contract and the rollback are in
[production-promotion.md](production-promotion.md); the checker is
`npm run db:promotion:check` (`tools/db/promotion-check.ts`, read-only by construction) and
the contract is `tools/db/promotion-inventory.ts`.

## 7. Data refresh

Run in this order. Each step is idempotent and safe to repeat.

```bash
cd ~/projects/afldb
source .venv/bin/activate    # or use ./.venv/bin/python directly

./.venv/bin/python tools/migration/import_legacy_afl.py       # ~114s  core reload
./.venv/bin/python tools/migration/enrich_birth_dates.py      # ~6s    DOB recovery
./.venv/bin/python tools/rebuild/draftguru/import_draftguru.py  # draft rows and people
./.venv/bin/python tools/migration/import_awards.py --groups \
    all_australian under_22 rising_star club_bf named_medals \
    hall_of_fame honour_teams captaincies                     # awards and honours, manifest-backed
./.venv/bin/python tools/migration/import_brownlow_season.py  # season Brownlow totals, artefact-backed
./.venv/bin/python tools/migration/rebuild_derived.py         # ~30s   summaries
./.venv/bin/python tools/migration/import_awards.py --groups coleman  # after season_metadata
./.venv/bin/python tools/validation/validate_migration.py     # every check must pass

npm run build && sudo systemctl restart afldb                 # refresh cached pages
```

`import_draftguru.py` is the supported DraftGuru importer (AFLDB-ISSUE-093 Stage B2). It reads
the accepted Stage A snapshot and the tracked reference/decision artefacts, and has **no**
`AFLDB_LEGACY_SQLITE` dependency. `tools/migration/import_draft.py` is **retired** and now
fails fast if invoked. Add `--validate-only` to check every input without touching the
database, or `--dry-run` to run the whole transaction and roll it back.

### Awards and honours no longer need the legacy SQLite database

`import_awards.py` used to require `AFLDB_LEGACY_SQLITE` for every group but
`under_22`. Since AFLDB-ISSUE-112 all nine award and honour families load from
tracked manifests under `data/awards/`, or derive from AFLDB's own canonical
facts, and the refresh step above names them explicitly so **no step in this
sequence reads a legacy SQLite database**:

| Group | Source |
|---|---|
| `all_australian` | `data/awards/all-australian.csv` + `award-definitions.csv` |
| `under_22` | `data/awards/22-under-22.csv` |
| `rising_star` | `data/awards/rising-star.csv`, `rising-star-winners.csv` + `award-definitions.csv` |
| `club_bf` | `data/awards/club-best-and-fairest{,-definitions}.csv` |
| `named_medals` | `data/awards/named-medals{,-definitions}.csv` |
| `hall_of_fame` | `data/awards/hall-of-fame.csv` |
| `honour_teams` | `data/awards/honour-teams.csv` |
| `captaincies` | `data/awards/captaincies.csv` |
| `coleman` | derived from `player_match_stats` (AFLDB-ISSUE-111) |

Every manifest family that carries a bootstrap `player_id` re-resolves it
through `data/awards/player-identity.csv` and an adjudicated `unique` or
`resolved` AFL Tables profile identity in `external_identities`. It never trusts
the integer itself: that integer belongs to the database the manifest was
bootstrapped from, and a canonical rebuild re-seeds `players.id`. A row whose
identity is missing or does not resolve to exactly one current player loads
**unlinked** and is named in the run's output; it is never guessed from a name.
The 22 Under 22 manifest and Coleman derivation do not carry those bootstrap
player ids and keep their own existing identity contracts.

The bare `./.venv/bin/python tools/migration/import_awards.py` (no `--groups`)
still selects the legacy `awards` group and therefore still demands
`AFLDB_LEGACY_SQLITE`. **That group is compatibility-only.** It now creates no
award definition and no winner row that another group does not already own, and
it is not part of the canonical rebuild or of this refresh sequence. Run it only
for a deliberate full re-extract from a legacy database you still hold.

`import_brownlow_season.py` (AFLDB-ISSUE-113) is the only writer of
`brownlow_season_votes`. It loads the tracked artefact `data/brownlow/season-votes.csv`
(verified against `data/brownlow/season-votes.manifest.json` before any database
contact), resolves every row through the AFL Tables profile identity in
`external_identities`, and writes nothing unless every row resolves — zero rejections or
no write. It truncates only `brownlow_season_votes`; `brownlow_round_votes` belongs to
the fitzRoy/settle writers and is never touched. The legacy `brownlow` group of
`import_legacy_afl.py`, which truncated both tables from the retired SQLite source, no
longer exists. It must run before `rebuild_derived.py`, which reads the season table to
derive `player_season_stats.brownlow_votes` / `brownlow_status` and the career totals.

The order matters. `rebuild_derived.py` must run last of the summary builders: it reads the tables the earlier steps write, and its first target, `season_metadata`, decides whether a season is still in progress — which in turn decides whether that season's Brownlow reads as a zero or as "not yet awarded".

The `coleman` group is the one awards group that runs **after** `rebuild_derived.py`, and it is repeated there deliberately. Unlike every other awards family it is *derived*, not acquired: it computes the leading home-and-away goalkicker from `player_match_stats` joined to `matches` (AFLDB-ISSUE-111), and it materialises a winner only for a season `season_metadata` has marked complete. Running it before that pass would read a stale season status and could name a winner for a season still being played. The second pass is idempotent — a reload by key, with the row ids preserved — so repeating it costs one query and removes the ordering hazard. Its boundaries (first season, tie rule, club rule, provenance, key format) live in `data/reference/coleman-derivation.json`, not in the loader.

For a Coleman-only correction, run
`./.venv/bin/python tools/migration/import_awards.py --groups coleman` after
`rebuild_derived.py`. Like `under_22`, it needs no legacy SQLite database and
rewrites no other award family.

**One-time only, per database:** `./.venv/bin/python tools/migration/import_awards.py --rekey-coleman`
re-owns the 46 pre-existing DraftGuru-sourced Coleman rows in place before the
first derived load, preserving every `award_winners.id`. It runs a fail-closed
1:1 preflight and writes nothing unless every count reconciles; it is retry-safe
(already transitioned → verify and no-op) and refuses on a mixed state. Skipping
it does not fail loudly — it silently duplicates the family, because the derived
loader's ownership scope cannot see the legacy rows.

For a 22 Under 22-only correction, run
`./.venv/bin/python tools/migration/import_awards.py --groups under_22` after
`npm run db:migrate`. That scoped group needs no legacy SQLite database and
does not rewrite other awards; rebuild-derived is not required because award
selections are sourced facts rather than match-derived summaries. Follow it
with the normal build and service restart so the cached Awards index, award
routes and sitemap are regenerated from the new rows.

**In-progress seasons are held out of a rebuild (AFLDB-ISSUE-381 D-381-2).** The
rebuild runs the awards stage and the first-kick-goal stage with
`--hold-out-unloaded-seasons`. Each one leaves out every manifest row for a season
later than `max(matches.season)`, which in a rebuild is the accepted baseline's last
season. Before this, such rows loaded before their season's matches existed. They
resolved `implausible` (22 Under 22) or `unmatched` (first-kick goal), and nothing
re-resolved them. FINAL VALIDATION expects only the rows up to the accepted season, and
`award_winners_after_accepted_last_season` no longer exempts 22 Under 22. A held-out
season loads in the first rebuild after the end-of-season rollover accepts it. The flag
refuses on a database that already stores a held-out row, because each importer deletes
the stored rows it is not given. Run without it for a manual correction like the one
above.

Options: `--dry-run` on every script, plus `--groups <name>...` and `--list-groups` on the legacy and awards imports and `--targets` on the rebuild.

**A partial import protects what it will not rebuild.** Reloading a subset
with `--groups` refuses to start if `TRUNCATE … CASCADE` would empty a table
outside those groups — reloading only `reference` would otherwise take the
match and statistics tables with it and still report success. Override with
`--allow-cascade` only when emptying them is the intention.

**A reload is not atomic.** Each group commits separately, so a reader during
one sees it in stages, and a crash part-way leaves it part-applied. Clubs and
their organizations are the one pair that commit together, because a null
organization would otherwise be permanent. Prefer running a refresh when
nothing else is reading, and re-run from the start after any failure.

**Enrichment never overwrites.** `enrich_birth_dates.py` fills only NULL dates and flags disagreements rather than resolving them, so re-running it after a manual correction cannot undo that correction.

**Cache invalidation.** Historical pages are cached for 1–24 hours. After an import, a rebuild and restart refreshes them; a full restart is not otherwise required. Rebuilding is preferred over waiting for revalidation, because prerendered pages are regenerated at build time.

**The nightly in-season settle is the exception, and publishes itself (§7c).** A manual import is a supervised act with a rebuild at the end of it; the 04:30 settle is not, and it changes exactly one season. It therefore asks the running site to invalidate that one page once its transaction has committed, instead of leaving readers on pre-settle output for the rest of the ISR hour (`AFLDB-ISSUE-134`).

## 7a. AFLW staging refresh

AFLW lives in `staging_aflw` only. It is not yet in the normalised model, is
not read by the website, and therefore needs **no build and no restart**.

The parse runs on the workstation, where the scrape lives; only the CSVs
travel. `data/` is gitignored, so they are never committed.

```bash
# workstation
python tools/aflw/parse_aflw.py            # scrape -> data/aflw/parsed/*.csv + manifest.json
python tools/aflw/load_staging.py --check  # no database needed
scp data/aflw/parsed/*.csv data/aflw/parsed/manifest.json arm@10.0.40.100:~/projects/afldb/data/aflw/parsed/

# server
cd ~/projects/afldb
./.venv/bin/python tools/aflw/load_staging.py --load
```

`--load` re-runs `--check` first and loads inside one transaction, so a bad
parse is a readable report and a failure leaves the previous load intact.
Both refuse anything but one complete parser generation (AFLDB-ISSUE-368):
the manifest must be present and match every file, every table except the
issue list must have rows, and seasons, fixtures, matches and player
statistics must agree. A refusal happens before the database is contacted,
and `--load` copies exactly the rows it verified. A parse written before the
manifest existed is sealed once with `load_staging.py --seal`.
See [tools/aflw/README.md](../tools/aflw/README.md) for what the source is
and where it lies.

Running SQL against the server from the workstation is easiest by piping a
file into `psql` over stdin — `cat q.sql | ssh arm@10.0.40.100 '... psql "$DSN" -f -'`.
An inline heredoc inside a quoted `ssh` argument silently eats `''`, which
turns `WHERE conference = ''` into a syntax error.

## 7b. In-season AFL Tables settle (scheduled)

> **RETIRED for the current season (AFLDB-ISSUE-316, D-316-1 at C2; D-316-12).** AFL Tables network
> acquisition is retired in `data/reference/afltables-network.json` (`status: retired`), the timer
> `afldb-settle-afltables.timer` is **disabled** on production (approval A-AFLT, 2026-10-31), and a V2
> checkout refuses the settle. The current-season source is the AFL API (section 7d). What follows is the
> historical design of the retired chain, kept for the 2026 and earlier record; do not enable the timer
> from it.

`AFLDB-ISSUE-122`. Once a night, in season, AFL Tables is acquired through
fitzRoy, adjudicated offline, and applied canonically without a human. The
chain is:

```text
acquire_core.R --acquire --in-season          network; writes files, manifest LAST
  -> import_fitzroy_core.py --require-in-season --on-record-error reject
     --emit-observations                       offline; never opens a database
  -> settle-afltables.ts --apply --auto-apply --require-complete-source
                                                the only step that reaches PostgreSQL
```

`deploy/afldb-settle-afltables.sh` runs those three steps under `set -e`,
`deploy/afldb-settle-afltables.service` runs the script as a `oneshot`, and
`deploy/afldb-settle-afltables.timer` fires it nightly. The season comes from
`data/reference/seasons.json` `in_progress_seasons` and the datasets from the
contract's own `in_season` block, so neither is duplicated in the unit.

Before the launcher begins acquisition it prints a copy/paste monitoring block: the exact launcher
and PID, process watch, a `pg_stat_activity` watch using the same import role without exposing its
DSN, journal tail, success/failure markers, a 10-minute no-progress stall threshold and the measured
duration ranges. `AFLDB_SETTLE_SUCCESS` is the terminal success marker and
`AFLDB_SETTLE_FAILURE` includes the label and exit code. Routine no-change host-local evidence is
about 51 seconds; a fresh approximately 9,823-record run took 1 h 57 min over a workstation tunnel
and must be supervised outside the scheduled unit's one-hour timeout. Elapsed time alone is not a
stall signal.

**Squiggle and Kali are never invoked automatically**, and since §11.2 of
ISSUE-122 neither can write a canonical row at all. There is no fallback
canonical authority: if this chain fails, the season does not advance until it
succeeds.

### R and the pinned fitzRoy

`acquire_core.R` needs R (>= 4.1), `jsonlite`, `digest`, and fitzRoy at
**exactly** the version pinned in
`tools/rebuild/fitzroy/fitzroy-contract.json` (`pinned_version`, currently
`1.8.0`). It compares the installed version with `identical()` and refuses to
acquire on a mismatch, so an unnoticed upstream upgrade fails the run rather
than silently changing the source schema.

Ubuntu 24.04's own `r-base-core` (4.3.3) satisfies the requirement, and Ubuntu
packages all but two of fitzRoy's dependency tree, so the install compiles
almost nothing — which matters on the 2 vCPU / 4 GB droplet, which has no
swap. Only `janitor` (pure R) and `nanoparquet` (C) come from CRAN.

```bash
sudo apt-get update
sudo apt-get install -y --no-install-recommends \
  r-base-core r-base-dev \
  r-cran-jsonlite r-cran-digest \
  r-cran-cli r-cran-dplyr r-cran-glue r-cran-httr r-cran-httr2 \
  r-cran-lifecycle r-cran-lubridate r-cran-magrittr r-cran-purrr \
  r-cran-readr r-cran-rlang r-cran-rvest r-cran-snakecase r-cran-stringi \
  r-cran-stringr r-cran-tibble r-cran-tidyr r-cran-tidyselect r-cran-xml2
```

Install fitzRoy itself from a **dated Posit Package Manager snapshot**, not
from `latest`. The snapshot is the pin: `install.packages("fitzRoy")` against
`latest` installs whatever CRAN carries that day, which is how a contract pin
quietly stops matching. A dated snapshot reinstalls the same 1.8.0 in a year's
time.

```bash
# The snapshot date must be one on which fitzRoy 1.8.0 was current
# (published 2026-08-23). Re-date this only when the contract pin changes.
sudo Rscript -e 'install.packages("fitzRoy",
  repos = "https://packagemanager.posit.co/cran/__linux__/noble/2026-09-01",
  lib   = "/usr/local/lib/R/site-library")'
```

**`/usr/local/lib/R/site-library` is AFLDB's canonical R library on every
deployed host.** It is the system-wide library `r-base-core` creates, it is on
R's default `.libPaths()` with nothing configured, it sits outside `$HOME`
(which the unit mounts read-only), and the service never writes to it at run
time. Every `install.packages()` in this section names it with `lib =`; the
`apt` `r-cran-*` packages land beside it in `/usr/lib/R/site-library`. A host
installed this way needs **no** R-related setting in `.env` and no systemd
environment at all.

#### Where the unit looks for the library (`AFLDB-ISSUE-130`)

`Rscript` under systemd computes `.libPaths()` from `R_LIBS`, `R_LIBS_USER`,
the site library and the system library — and from nothing else. systemd
sources no login shell, so an `R_LIBS_USER` exported from `~/.bashrc` or
`~/.profile` does not exist for the unit, and packages installed into `~/R`
from an interactive session are on no path the service can see. That is the
failure `AFLDB-ISSUE-130` records: the unit died with `Package 'jsonlite' is
required` while the packages were installed and healthy in `/home/arm/R/library`.

The tracked chain therefore resolves R the same way it resolves `python3` and
`node`, in one sourced fragment, `deploy/afldb-r-env.sh`, shared by the settle
script and the preflight below:

- `AFLDB_RSCRIPT` — the interpreter, default `/usr/bin/Rscript`;
- `AFLDB_R_LIBS` — **optional**, one extra library directory. When set it is
  prepended to `R_LIBS` (additive, so the `apt` site library stays visible;
  `R_LIBS_SITE` would replace it) and it **must exist**: R silently drops a
  missing directory from `.libPaths()`, so the fragment refuses instead, and
  the unit fails before a snapshot label exists.

`AFLDB_R_LIBS` is an explicit escape hatch for a host whose packages
genuinely live somewhere other than the canonical library. It belongs in
`.env`, which the unit already loads through `EnvironmentFile=`. It is **not**
part of the normal installation: a host built by the commands above leaves it
unset. Two things are not acceptable substitutes:

- a hand-written `/etc/systemd/system/afldb-settle-afltables.service.d/*.conf`
  drop-in — it is invisible to every deployment, every clone and every
  re-provisioned host, which is exactly how ISSUE-130 happened;
- `~/.Renviron` — R does read it under systemd, but it is the same class of
  untracked, per-host state, and the preflight warns when one exists.

The supported path depends on no interactive-shell startup file.

**Verify the runtime — this is the gate, not the install log.** The preflight
starts R the way the unit will (it sources the same fragment), prints
`R.version.string`, the effective `.libPaths()` and the `R_LIBS*` environment
R saw, checks that `jsonlite`, `digest` and `fitzRoy` are visible and where
each resolves from, and compares the installed fitzRoy with `pinned_version`
read from `fitzroy-contract.json`. It installs nothing and opens nothing; it
exits non-zero with every failure listed.

```bash
cd ~/projects/afldb

# 1. interactive-shell check: proves the packages and the pin, from YOUR shell.
sh deploy/afldb-r-preflight.sh

# 2. service-equivalent check: the same script as user arm, with the unit's
#    working directory, its EnvironmentFile (so AFLDB_R_LIBS from .env
#    applies) and its filesystem hardening, and WITHOUT your login shell.
#    This is the environment that failed in ISSUE-130; step 1 alone cannot
#    prove it. The exit status is the preflight's own.
sudo systemd-run --wait --pipe --collect --unit=afldb-r-preflight \
  -p User=arm -p Group=arm \
  -p WorkingDirectory=/home/arm/projects/afldb \
  -p EnvironmentFile=/home/arm/projects/afldb/.env \
  -p ProtectHome=read-only -p ProtectSystem=strict -p PrivateTmp=true \
  -p NoNewPrivileges=true \
  /bin/sh /home/arm/projects/afldb/deploy/afldb-r-preflight.sh

# 3. the unit itself declares no environment of its own; it must print exactly
#    `Environment=` — anything else is an untracked drop-in (see below).
systemctl show afldb-settle-afltables.service -p Environment
```

Both preflight runs must end with `R PREFLIGHT: OK`. If the pin fails, stop:
do not pass `--allow-version-mismatch` to work around it. Re-pinning the
contract is a deliberate, reviewed edit with fresh probe evidence behind it.
If a package is `MISSING` in step 2 but present in step 1, the packages are in
a library your shell can see and the service cannot — reinstall them into the
canonical library, or declare that directory as `AFLDB_R_LIBS` in `.env`.

**Removing an untracked drop-in.** A host that was made to work with a
hand-written `r-library.conf` (the ISSUE-130 stop-gap) must have it removed
once the tracked fix is deployed, or the tracked declaration is never actually
exercised:

```bash
sudo rm /etc/systemd/system/afldb-settle-afltables.service.d/r-library.conf
sudo rmdir /etc/systemd/system/afldb-settle-afltables.service.d   # only if now empty
sudo systemctl daemon-reload
systemctl show afldb-settle-afltables.service -p Environment       # must print: Environment=
```

then repeat preflight step 2 and one supervised `systemctl start`.

**How a future deployment verifies the pin.** It does not need to remember to:
`acquire_core.R` re-reads `fitzroy-contract.json` and re-checks the installed
version on **every** run, and records the version actually used in every probe
and manifest. An R upgrade that moves fitzRoy therefore fails the next timer
firing loudly, and no snapshot is produced. The preflight reports the same
comparison earlier, at deploy time, from the same contract field.

### Installing the service and timer

```bash
cd ~/projects/afldb

# The unit mounts $HOME read-only and opens exactly two writable paths.
# Both must exist BEFORE it starts, or systemd refuses to start it —
# deliberately, so a missing directory is not an EROFS halfway through a fetch.
mkdir -p data/sources/afltables/fitzroy_core
ls -d docs/rebuild-manifests/afltables_fitzroy_core   # tracked; present after a deploy

sudo cp deploy/afldb-settle-afltables.service deploy/afldb-settle-afltables.timer \
        /etc/systemd/system/
sudo systemctl daemon-reload
```

Do **not** enable the timer yet — validate first (below).

### Environment

The unit needs one credential: `AFLDB_IMPORT_DATABASE_URL` (the `afldb_import`
role), read from `.env` by `EnvironmentFile=`. Every other DSN and secret
`.env` carries is dropped with `UnsetEnvironment=`, so this is the one unit
besides the importers that holds a writing DSN, and it holds only that one.

No Python virtualenv is required. The offline adjudication and emission path
of `import_fitzroy_core.py` imports only the standard library — `psycopg`
arrives through a lazy `from common import ...` inside the database branch,
which `--emit-observations` returns before ever reaching. System
`/usr/bin/python3` is enough.

### Supervised validation, in escalation order

Run these by hand, in order, and stop at the first failure. Nothing is
scheduled until step 9 passes.

```bash
cd ~/projects/afldb

# 1-2. runtime, library and the pin — the preflight, twice: from this shell,
#      then service-equivalent through systemd-run (the exact command is in
#      "R and the pinned fitzRoy" above). Both must print `R PREFLIGHT: OK`.
#      An interactive Rscript check is NOT a substitute: the unit's library
#      path is not your shell's (AFLDB-ISSUE-130).
sh deploy/afldb-r-preflight.sh

# 3. acquisition only. Writes files; the manifest is written LAST
L=settle-$(date +%Y-%m-%d-%H%M)
Rscript tools/rebuild/fitzroy/acquire_core.R --acquire --in-season \
  --label "$L" --from 2026 --to 2026
ls -l docs/rebuild-manifests/afltables_fitzroy_core/$L.json   # exists => acquisition finished

# 4. offline adjudication + observation bundle. No database is opened
python3 tools/migration/import_fitzroy_core.py --label "$L" \
  --require-in-season --on-record-error reject \
  --emit-observations "data/sources/afltables/fitzroy_core/$L/observations.json"

# 5. safe preview: the full automatic path against real constraints and
#    privileges, rolled back at the end
node_modules/.bin/tsx tools/current-season/settle-afltables.ts \
  --label "$L" --dry-run --auto-apply

# 6. the real run
node_modules/.bin/tsx tools/current-season/settle-afltables.ts \
  --label "$L" --apply --auto-apply

# 7. the exception report and the counters printed by step 6
node_modules/.bin/tsx tools/current-season/settle-afltables.ts --label "$L" --report

# 8. idempotence: acquire a fresh snapshot over the same upstream data and
#    settle it again. Every canonical and ledger counter must be 0
L2=settle-$(date +%Y-%m-%d-%H%M)
Rscript tools/rebuild/fitzroy/acquire_core.R --acquire --in-season \
  --label "$L2" --from 2026 --to 2026
python3 tools/migration/import_fitzroy_core.py --label "$L2" \
  --require-in-season --on-record-error reject \
  --emit-observations "data/sources/afltables/fitzroy_core/$L2/observations.json"
node_modules/.bin/tsx tools/current-season/settle-afltables.ts \
  --label "$L2" --apply --auto-apply

# 9. only now, schedule it
sudo systemctl enable --now afldb-settle-afltables.timer
```

Step 6 prints `canonicalRowsInserted`, `canonicalRowsUpdated`,
`canonicalApplicationsLogged`, `canonicalApplyRefusals` and
`canonicalApplyFailures`. Step 8 must print zero for the first three: a
canonical or ledger write on a rerun over identical source data is stop
condition **SC3**, not a curiosity.

**Prerequisites.** The migration and `db:privileges` go **before** the code
that depends on them (the `AFLDB-ISSUE-027` lesson): the settle path needs
migration `083_canonical_auto_apply.sql` applied and
`tools/maintenance/privileges.sql` re-run, or the applier fails closed on a
missing grant. Do not start step 3 on a host whose schema is behind.

### Running, inspecting and stopping it

```bash
systemctl list-timers afldb-settle-afltables.timer   # next and last firing
systemctl status afldb-settle-afltables.service      # last run's result
journalctl -u afldb-settle-afltables --since yesterday
journalctl -u afldb-settle-afltables -f              # live, during a manual run

sudo systemctl start afldb-settle-afltables.service  # one supervised run, now

sudo systemctl disable --now afldb-settle-afltables.timer   # stop scheduling
```

Disabling the timer is always safe: the chain holds no state between runs, so
nothing is left half-done. The service unit stays installed and can still be
started by hand.

### A FAILED unit that still wrote data — `--require-complete-source`

`AFLDB-ISSUE-128`. The settle CLI's last step evaluates a **source-completeness
verdict** and, under `--require-complete-source`, exits non-zero when the
verdict is not `complete`. The unit then shows `failed` even though the run
committed.

**That is deliberate, and it is not a half-finished write.** The exit code is
decided *after* `runSettleCli()` returns, so the transaction has already
committed: every record AFLDB could represent has landed and the rerun is
still idempotent. What the exit code reports is that AFL Tables supplied rows
this chain could **not** represent, which before ISSUE-128 was invisible — the
2026-09-03 measurement was 209 matches acquired, 207 emitted, 94 rows dropped,
exit 0, and a nightly job reporting success.

When the unit goes red, read the emission step, not the settle step:

```bash
journalctl -u afldb-settle-afltables --since yesterday | grep -A 12 'SOURCE COMPLETENESS'
```

It names the family, the reason and the offending source lines. The verdict is
computed from the source's own counters, never from a calendar, so a bye, the
gap before finals and the whole off-season all read `complete` — a red unit
always means a real coverage gap. The same verdict is on
`/admin/current-season` above the run counters.

Removing the flag would restore the silent-success behaviour and is not a fix
for a red unit.

### Cadence, failure and retry

| | |
|---|---|
| Cadence | `OnCalendar=*-*-* 04:30` local, `RandomizedDelaySec=15min`. The overnight settle window (`docs/acquisition/AFLDB-2026-API-ACQUISITION.md` §5, T+12–24 h) |
| Missed run | `Persistent=true` — a run missed because the host was down catches up once after boot |
| Out of season | The script finds no in-progress season, logs that, and exits 0. The timer is left enabled all year |
| Failed acquisition | The manifest is written last, so a failed fetch leaves no manifest; the script removes the manifest-less working directory. The adjudicator never runs and PostgreSQL is never opened. The unit fails, `systemctl status` shows it, and the next firing retries from the start |
| Failed settle | The transaction rolls back. The snapshot and its manifest are kept — they are the evidence — and are never rewritten, because snapshots are immutable |
| Fallback | **None.** Squiggle and Kali are not invoked and cannot write canonically. A failure means the season does not advance, never that a weaker source silently does it instead |

Each run writes a new snapshot under `data/sources/` (gitignored) and a new
provenance manifest under `docs/rebuild-manifests/afltables_fitzroy_core/`,
which is a **tracked** directory — so nightly manifests accumulate there as
untracked files. They are small and `git pull` is unaffected, but they are
worth pruning or committing periodically rather than letting a season's worth
build up unnoticed.

### On-demand refresh from the admin surface (`AFLDB-ISSUE-127`)

> **RETIRED (AFLDB V2 Stage 5; AFLDB-ISSUE-316, D-316-12).** `/admin/current-season` has **no Start
> control** and no on-demand trigger of any kind: `startSettleRunAction` refuses with a typed
> `legacy_retired` result and one audit row, and the polkit rule
> `deploy/afldb-settle-afltables-trigger.rules` must **not** be installed (the cutover preflight
> refuses a release while it is). The AFL API units are reported read-only; runs follow their host
> timers. `AFLDB_SETTLE_TRIGGER=systemd` stays in the production `.env` only because it lets the
> status panel read unit state with `systemctl show`; it grants no start capability. The text below
> is the historical pre-V2 design.

A Super Admin can start **this same unit** immediately from
`/admin/current-season` — "Fetch current AFL data now" — instead of waiting for
04:30. It is the same script, the same gates, the same transaction and the same
fail-closed behaviour; the control takes no season, label, source or force
input, because the action accepts none.

**Concurrency is systemd's.** A start job for a unit that already has one is
merged into the existing job, so a second Super Admin, or a click landing
during the timer's run, cannot start a second ingestion transaction. The panel
reports "already running" rather than pretending it started something.

**The result comes from `import_batches`, not the journal.** The settle stamps
its whole counter set into `validation_result` on the way out, so the panel
reads the structured row. Note that the row is written *inside* the run's
transaction and is invisible until it commits — during a run the panel shows
the unit as running and the *previous* run's batch, labelled as such.

Two host steps enable it. **Until both are done the control is inert and says
so**; nothing fails and nothing half-works, and the nightly timer is unaffected
either way.

```bash
cd ~/projects/afldb

# 1. The permission. One action, one verb, one unit, one user.
sudo install -m 644 -o root -g root   deploy/afldb-settle-afltables-trigger.rules   /etc/polkit-1/rules.d/50-afldb-settle-afltables.rules
sudo systemctl restart polkit

# 2. The application flag, then a restart to pick it up.
echo 'AFLDB_SETTLE_TRIGGER=systemd' >> .env
sudo systemctl restart afldb

# Verify, as the app user, WITHOUT sudo. This is the exact call the app makes.
sudo -u arm /usr/bin/systemctl show afldb-settle-afltables.service --property=ActiveState
sudo -u arm /usr/bin/systemctl start --no-block afldb-settle-afltables.service
systemctl status afldb-settle-afltables.service
```

**Why polkit and not sudo.** `deploy/afldb.service` sets
`NoNewPrivileges=true`. Under that, the kernel ignores the setuid bit, so
`sudo` cannot elevate no matter what `/etc/sudoers.d` permits — making sudo
work would mean removing that hardening from the public web service. A
`systemctl start` from a non-root user is instead a D-Bus call to PID 1
authorized by polkit, which involves no setuid binary and so works unchanged.
**`deploy/afldb.service` is not modified.** Reading unit state
(`systemctl show`) is unprivileged and needs no rule at all.

**What the rule does not grant.** Not `stop`, `restart`, `enable`, `disable`,
`mask` or `kill`; not any other unit; no shell and no root. The unit name is
spelled out rather than pattern-matched, so a future similarly-named unit
cannot inherit the grant.

**To revoke it,** remove either half — delete the rules file and restart
polkit, or unset `AFLDB_SETTLE_TRIGGER` and restart `afldb`. The scheduled
timer keeps running in both cases.

## 7c. Publishing a settled season (`AFLDB-ISSUE-134`)

`/seasons/[year]` is ISR: `revalidate = 3600`, and `generateStaticParams()`
prerenders every season at build time. The nightly settle runs out of process,
so without this step a settle that lands real matches at 04:35 is invisible to
readers until the page's hour expires. Measured on production
(`AFLDB-ISSUE-133`): prerendered 22:14:46, rows committed 22:37:47, page
regenerated 23:50:48.

**Why it is a loopback request and not `revalidatePath()` in the settle.**
`revalidatePath()` only exists inside a Next server context, and Next 16 keeps
page invalidation in *per-process* memory — a module-level tag map, plus an
in-memory cache in front of the file cache. `deploy/server-cluster.mjs` runs
`AFLDB_WORKERS` independent processes behind one socket, so a single request
invalidates a single worker. The settle therefore posts on fresh connections
until every worker ordinal has answered, and reports a failure if it cannot
reach them all. Deleting `.next` cache files would not work either: the
in-memory cache is read first.

Two host steps, and **until both are done the settle is inert** — it runs and
commits exactly as before, and the page falls back to expiring on its own.

```bash
cd ~/projects/afldb

# 1. The origin of the local site (the port Caddy proxies to) and a secret.
#    Generate the secret on the host; never commit it.
echo "AFLDB_REVALIDATE_URL=http://127.0.0.1:3100" >> .env
echo "AFLDB_REVALIDATE_SECRET=$(openssl rand -hex 32)" >> .env

# 2. The web service must be restarted to see the secret. The settle unit
#    reads .env at each start and needs nothing.
sudo systemctl restart afldb
```

Verify without waiting for 04:30, and without putting the secret on a command
line: the attended CLI posts on fresh connections until every worker has
answered and exits 0 only then (1 incomplete cluster; 2 unconfigured,
half-configured or refused; it refuses to run under systemd, D-232-3):

```bash
npx tsx tools/maintenance/revalidate-season.ts --season 2026
```

The same CLI is the season-opening refresh step of procedure 01 (ISSUE-350,
ISSUE-372): run it for 2027 right after the 2027 `seasons` row is created.

A single loopback request, which reaches one worker, answers `{"ok":true,...}`
naming the worker that handled it (this form puts the secret in the process
list; prefer the CLI):

```bash
curl -s -X POST http://127.0.0.1:3100/api/internal/revalidate-season   -H "x-afldb-revalidate-secret: $(grep '^AFLDB_REVALIDATE_SECRET=' .env | cut -d= -f2-)"   -H 'content-type: application/json' -d '{"season":2026}'
```

**What the secret authorises.** One thing: asking the site to re-render a
season's pages, `/seasons/<year>`, `/brownlow/<year>` and (AFLDB-ISSUE-411)
`/seasons/<year>/fixtures`, together with the club route pattern
`/clubs/[slug]`, which expires every club page so the upcoming-fixtures panel
follows the schedule. The body carries an integer year and nothing else — the
paths are composed server-side and the club pattern is a fixed literal — so
there is no arbitrary path, pattern, layout or tag to purge. Unconfigured, it
answers 503. The Super Admin Brownlow publish action posts the same route, so
a publication reaches every worker's copy of `/brownlow/<year>`
(`AFLDB-ISSUE-371`); `/admin/awards/revalidate` (the follow-up of every awards
and Coleman publication) posts it for each season its paths name (at most
three per request), so the season page shows a new award on every worker
(`AFLDB-ISSUE-372`); `/admin/fixtures/revalidate` (the follow-up of every
admin fixture edit) posts it for each season its fixture paths name (at most
two per request), so an amended schedule reaches every worker's fixture page
and club panels (`AFLDB-ISSUE-411`). Award-season pages (`/awards/<slug>/<season>`) have no
`generateStaticParams`, render dynamically and are never cached, so they need
no invalidation. Without this configuration only the worker that served the
action or follow-up is invalidated: other workers keep the old season page,
and a cached `/seasons/<year>` or `/brownlow/<year>` 404 on another worker can
regenerate as a 200 page with the "Page not found" title and `noindex` for up
to one ISR window (1 h). The AFL API settles, the nightly AFL API settle and
the fixture-schedule settle (`settle-afl-api-fixture-schedule.ts`) alike,
still post nothing (D-232-3): a schedule change or a result they write reaches
other workers' fixture pages within the 1 h ISR window, and the club pages'
upcoming-fixtures panels only within the club pages' 24 h window, unless an
operator runs the attended CLI above for the season. Without this configuration
the same 24 h bound applies to admin fixture edits on every worker but the one
that answered.

**Deploying the fixture route (AFLDB-ISSUE-411), production only.** The
production edge refuses any `/seasons/...` path outside its allowlist
(`@afldb_bad_season` answers a plain 404), and `/seasons/<yyyy>/fixtures` is
admitted only by the updated `deploy/Caddyfile.production`. A production
release carrying ISSUE-411 must install that Caddyfile and reload Caddy with,
or before, the application; until then the new page and the season page's
fixture link reach the edge's 404.

DEV needs no Caddy step. Its live `/etc/caddy/Caddyfile` (sha256
`bff32c85854903372a5b12ea3e1e708503f7ac0e4e851e8dd999cabaf5c9e702`, read
23 Dec 2026) has no `@afldb_bad_season` matcher and no path matcher at all, so
the route already reaches the application: no install, no reload. Do **not**
install the repository `deploy/Caddyfile` on DEV for this route; it also
carries the ISSUE-357 path-shape layer and the ISSUE-362 log filter, which
DEV does not run. A patch that brings DEV the log rules and the
`Referrer-Policy` rule only is prepared, not installed (AFLDB-ISSUE-430,
`docs/v2/evidence/cycle-20261228/430/PACKET-DEV.md`). For the route, see
`docs/v2/evidence/cycle-20261223/411/DEV-CADDY-STEP.md`.

Production:

```bash
sudo cp ~/projects/afldb/deploy/Caddyfile.production /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

`caddy validate` must pass before the reload. Verify with
`curl -s -o /dev/null -w '%{http_code}\n' https://<host>/seasons/2027/fixtures`
(200; 404 means the old Caddyfile is still loaded).

**The club view (AFLDB-ISSUE-411 owner decision A) needs no further proxy
step.** `/seasons/<yyyy>/fixtures?club=<slug>` is the same public path with a
query string, which both repository Caddyfiles already admit
(`(/fixtures)?([?].*)?$`). Inside the application, `next.config.ts` rewrites a
fixture-page request that carries a non-empty `club` parameter to the internal
force-dynamic route `/seasons/<yyyy>/fixtures/by-club`, so the cached fixture
page is unchanged and no ISR entry is written per parameter value
(AFLDB-ISSUE-357). The production path-shape deny answers 404 to the internal
path if it is requested directly; DEV, with no path matcher, serves it, and the
application redirects a request there that selects no club (no `club`, or a
blank one) to the cached fixture page. Verify with
`curl -s -o /dev/null -w '%{http_code}\n' 'https://<host>/seasons/2027/fixtures?club=richmond'`
(200).

**Why the internet cannot reach it.** The route serves a request only when its
forwarded client address resolves to loopback, and that value is trustworthy
because of two things this repository controls:

- **Every proxy block overwrites the header.** `deploy/Caddyfile` and
  `deploy/Caddyfile.production` set `header_up X-Forwarded-For {remote_host}`
  on each `reverse_proxy`, and drop `X-Real-IP` and `Forwarded`. A public
  client that sends `X-Forwarded-For: 127.0.0.1` has it *replaced* with the
  address Caddy observed before Node sees it. `src/lib/auth/session.ts` already
  stakes the audit trail on the same property.
  **DEV is different in mechanism, not in result.** DEV (`streamanator`) does
  not run either tracked file: its `/etc/caddy/Caddyfile` (one `:8090` site,
  `reverse_proxy 127.0.0.1:3100` with health options only; sha256
  `bff32c85…c9e702`, Caddy v2.11.9, re-read 23 Dec 2026) has no `header_up`
  line and no global `trusted_proxies`. There the overwrite comes from Caddy's
  documented default: `reverse_proxy` sets or augments `X-Forwarded-For` and
  ignores incoming `X-Forwarded-*` values unless the request comes from a
  configured trusted proxy, and by default none is trusted. A forged
  `X-Forwarded-For: 127.0.0.1` therefore still arrives as the one address
  Caddy observed. Two differences: DEV passes `X-Real-IP` and `Forwarded`
  through (the application reads neither; of the client-address headers,
  `src/` reads only `x-forwarded-for`), and nothing in the repository asserts the live DEV file
  (`tests/settle-season-revalidation.test.ts` reads the tracked files only).
  **Adding `trusted_proxies` to DEV's Caddy, or putting another proxy in front
  of it, removes this protection on DEV** for every consumer of the value: the
  revalidate loopback gate (live on DEV, with the secret as its second
  factor), the per-IP rate limits (`requestIp()`: admin login, invite
  confirmation, beta redeem, magic link, search and the other public forms)
  and the session IP audit trail. Before such a change, add the three
  `header_up` lines of `deploy/Caddyfile` to DEV's file. This is a record of
  the current DEV proxy, not a change to it (cycle 23 Dec 2026 b; nothing on
  DEV was modified, and no forged request was sent to it).
- **The application is bound to loopback.** `deploy/afldb.service` sets
  `HOSTNAME=127.0.0.1`, so the only way to the port without passing through
  Caddy is to already be on the host.

A comma-separated chain, a non-loopback address, or a malformed value is
refused — the deployment produces exactly one hop, so anything else means the
contract changed and no loopback claim can be believed. Both properties are
asserted against the tracked files in
`tests/settle-season-revalidation.test.ts`, so an append/trust change to a
Caddyfile cannot quietly invalidate the model.

> **NOT "the forwarding headers must be absent".** That was the first version
> of this gate and it made the route 404 on *every* request on the real host
> (`AFLDB-ISSUE-134` §10.2). Next 16 synthesises `x-forwarded-for` and
> `x-forwarded-host` on every request before any handler runs
> (`base-server.js`), filling them from the socket address and the `Host`
> header when the proxy did not — so **absence is not a loopback signal**, and
> a direct loopback POST carries both headers too. `x-forwarded-host` is not a
> gate at all: it is client input on both paths.

**When it fires.** Only after the settle transaction has committed, and only
when that run actually wrote a canonical or ledger row. The idempotent 0/0
rerun — most nights out of season, and any repeat over unchanged source data —
makes no request at all.

**When it fails.** The unit goes red and the journal says why, exactly as
`--require-complete-source` does. **The data is committed and correct; only
the cache invalidation did not happen**, so the page reverts to expiring on
its own hour. Nothing is retried and nothing is rolled back.

## 7d. In-season AFL.com.au (`afl_api`) settle — S8 (`AFLDB-ISSUE-228`)

**Production status (AFLDB-ISSUE-316, 2026-11-02):** the four unit files were installed inert at C3,
the C4b rehearsal passed, and at C5 (D-316-4) the **match/stats timer was enabled** with
`acquisition.afl_api_current_season_enabled` on; the first scheduled run is read-only observed
afterwards (`docs/v2/block-c-c5-activation-record-2026-11-02.md`). The **Brownlow timer stays
disabled** and its two gates unset until the owner opens a count window (C8). The admin panel has
no Start control. Installation follows `AFLDB-ISSUE-232`'s operator-run DEV acceptance
(`issues/closed/AFLDB-ISSUE-232.md` §7), which includes a mandatory `--dry-run` rehearsal before
the match unit's first applying run, then production after sign-off. See
`issues/closed/AFLDB-ISSUE-228.md` §16/§17 for the frozen design these files
implement.

**Two independent chains, deliberately not one:**

| Chain | Script | Unit | Timer | Enable gate |
|---|---|---|---|---|
| Match/stats | `deploy/afldb-settle-afl-api.sh` | `afldb-settle-afl-api.service` | `afldb-settle-afl-api.timer` (nightly, 05:00 plus a randomised delay of up to 15 minutes, host time; the AFL Tables timer is retired and disabled) | `site_settings.afl_api_current_season_enabled` must be enabled in the control database |
| Brownlow live count | `deploy/afldb-settle-afl-api-brownlow.sh` | `afldb-settle-afl-api-brownlow.service` | `afldb-settle-afl-api-brownlow.timer` (every 5 min, permanently enabled once installed) | `AFLDB_AFL_API_BROWNLOW_ENABLED=true` **and** `site_settings.afl_api_brownlow_enabled`, plus `site_settings.afl_api_current_season_enabled` for its fixture-identity steps |

The match/stats chain is two Node steps (`acquire-afl-api.ts` →
`settle-afl-api.ts`). The Brownlow chain is four (`acquire-afl-api.ts
--fixtures-only` → `settle-afl-api-fixtures.ts` → `acquire-afl-api-brownlow.ts`
→ `settle-afl-api-brownlow.ts`, below). Neither uses R; the only Python is the
wrappers' read of `data/reference/seasons.json`, unlike §7b's fitzRoy chain.
Each acquisition tool writes its manifest LAST and self-cleans a manifest-less
partial snapshot in process, so neither wrapper script re-implements §7b's
`cleanup_partial` trap.
Canonical writer CLIs fail closed unless their live `DATABASE_URL` control
connection permits ingestion and reports the same `current_database()` value as
the `AFLDB_IMPORT_DATABASE_URL` writer connection.

**Credential boundary (`AFLDB-ISSUE-232`).** Each of the two service units keeps
exactly two DSNs, `DATABASE_URL` and `AFLDB_IMPORT_DATABASE_URL`. Its
`UnsetEnvironment=` drops every other `*_DATABASE_URL` that `.env.example`
defines, commented maintenance DSNs included: owner, auth, backup, every
test/code-test DSN and the DEV/PROD maintenance DSNs. It also drops every
credential the chain does not use: session, SMTP user/password, e-mail intake
secret, IMAP user/password, revalidation secret and Kali API key. Non-secret
settings (AFL API base URLs, outbound User-Agent, the Brownlow deployment gate)
are kept. `tests/afl-api-ingestion-safety.test.ts` derives those names from
`.env.example` on every run, so a DSN or secret added there fails the suite
until both units deny it. No DSN values belong in a unit file or runbook.

The match/stats wrapper invokes `--apply --auto-apply --require-complete-source`.
For that explicit mode, an incomplete source refuses the single settle
transaction before commit: no canonical row, staging observation, projection or
`import_batches` row of that settle is retained, and the unit fails visibly
(exit 1). When the refusal counted unresolved players, a second transaction then
keeps only what a person needs to link them (AFLDB-ISSUE-332): each such
player's own observation and pending `unresolved_identity` candidate, and one
`import_batches` row with the tool `settle-afl-api.ts:refused-night-evidence`,
which no reader counts as a settle. It writes nothing canonical and changes
neither the refusal nor the exit status; if it fails, the log says
`REFUSED-NIGHT EVIDENCE NOT KEPT` and why. What to do next:
[v2/afl-api-new-player-runbook.md](v2/afl-api-new-player-runbook.md). `--dry-run`
always rolls back and keeps nothing. An operator who deliberately omits `--require-complete-source`
retains the established partial-apply behaviour.

The Brownlow wrapper invokes `--apply --auto-apply --use-fixture-identity`
(AFLDB-ISSUE-232 D-232-1 = B, operator decision 2026-09-26, the approved
reversal of AFLDB-ISSUE-244 §40). `staging.afl_api_match` holds only the matches
the AFL API settle plans; a match that merely corroborates another source's
canonical match (every 2026 match) has no typed row and resolves only through
its match-family fixture observation: SELECT-only, against existing `matches`
rows, `unknown_match` or `fixture_identity_ambiguous` rather than a guess.
So that those observations are fresh, the wrapper refreshes them itself first
(ordering O1): `acquire-afl-api.ts --fixtures-only`, then
`settle-afl-api-fixtures.ts --apply`, then the Brownlow acquisition and settle.
It does not wait for or depend on `afldb-settle-afl-api.timer`, and uses no
systemd ordering. Steps 1–2 read the
AFL API current-season ingestion switch too, so the Brownlow chain needs that
switch enabled as well as its own two gates; with it off the unit fails visibly
at step 1. Automatic `revalidateSeason()` is not wired (D-232-3); the AFL API
fixture-schedule settle posts none either (AFLDB-ISSUE-411 keeps D-232-3).

**Fixture-schedule settle: held rows and exit status (AFLDB-ISSUE-433).** `settle-afl-api-fixture-schedule.ts` is run by an
operator, or by the attended window tool `afl-api-fixture-window.ts`. No systemd unit runs it. It is not
`settle-afl-api-fixtures.ts`, which the Brownlow chain runs and which never touches the `fixtures` table.

| Exit | Meaning | What to do |
|---|---|---|
| 0 | Settled | Nothing |
| 1 | Refused or failed; nothing was written | Read the `REFUSED` lines. Usually: acquire a fresh snapshot. For `mass_disappearance` or `mass_club_change`, see below |
| 3 | Settled, but incomplete: a fixture was held back, or was written beside a stored fixture it clashes with | Read the `REVIEW` lines (each says whether the hold is new), or the season's diagnostics in Admin > Fixtures |

A clash on one fixture does not stop the season, and neither does a fault in one game's own details (below). A held row keeps its
stored fixture unchanged and is reported on every run until it is resolved. When the provider reissues a fixture under a new
id, the new row is written only if the feed is proved complete, was acquired within 48 hours, and no longer lists the old id.
Both fixtures are then kept.

**One game that AFLDB cannot settle (AFLDB-ISSUE-433, L-14; owner decision 27 December 2026).** The game is held back and the rest
of the season settles (exit 3). The `REVIEW HELD` line, the import batch and Admin > Fixtures name the provider match id, every
fault with the value that the provider sent (control characters are shown as `\uXXXX`), and the next step. AFLDB never guesses a
venue, a status, a date or a score. Until it is resolved, the stored fixture can be out
of date (a postponed game keeps its old date), and a game that was never stored is missing from the fixture list.

| Code | Cause | Recovery |
|---|---|---|
| `venue_unresolved`, "is not mapped" | The provider venue id is not in `data/reference/afl-api-identities.json` | Map it, with its `venues` row, and release |
| `venue_unresolved`, "has no row" | The venue is mapped, but this database has no `venues` row with that `legacy_name` | Add the row |
| `status_unknown`, `POSTPONED`, `CANCELLED` or `ABANDONED` | These are applied only when an operator confirms them | Check the provider's own fixture, then pass `--acknowledge-unobserved-status` |
| `status_unknown`, any other value | AFLDB has no meaning for it | It ends when the provider lists a known status; otherwise a code change |
| `venue_to_be_confirmed` | The provider lists the game as confirmed, but its venue as "To Be Confirmed" | It ends when the provider names the venue. An unconfirmed game with that venue is not held: it is stored without a venue |
| `record_malformed` | The venue, time zone or start is missing or cannot be used, or there is a score before the game | It ends when the provider corrects the record |

Then settle again. The same snapshot can be used if no newer one has been settled. While a game is held it keeps its place in
its round, so another new game of the same clubs in that round is held too.

The season is still refused (exit 1, nothing written) when the feed itself cannot be trusted:

- the feed is cut off, empty or for another season, or lists one id twice;
- a record does not show which game it is, whatever else is wrong with it: no id, no status, another season, an unreadable
  round, an unmapped club, the same club twice, or a side that is still "to be confirmed" on a confirmed game. AFLDB cannot
  tell which stored game to protect;
- `mass_unknown_values`: at least 10 games, and more than a quarter of those still to be played, would be held for one of the
  causes in the table. The provider has probably changed its ids, its words or its format. Map or acknowledge them first; there
  is no flag to skip this. The same code, exit 1, is used when **every** game still to be played has a malformed record, however few they are;
- `mass_disappearance` or `mass_club_change` (below).

`--validate-only` reads the snapshot alone. It returns 1 when that snapshot would be refused (one dated in the future included)
and 3 when it lists a game to hold back (`HOLD` lines). Faults that show only against the database, such as a venue without a row,
appear at `--dry-run`.

Some holds last all season: for example, a game played before its fixture was confirmed. Exit 3 then returns on every run,
so look for `New in this run`.

**Home and away reversed by the provider (AFLDB-ISSUE-437).** When the provider swaps the two clubs on one existing id, the
settle holds that fixture on every run (`club_identity_changed`, "now names the clubs on other sides"). Its sides, date, time,
venue and status then go out of date, a later cancellation included. An operator can accept the swap for that one game:

1. Check the provider's own published fixture. It must show the swap. If it does not, stop: the feed may be wrong.
2. Acquire a fresh snapshot, then run the settle with `--label <snapshot> --dry-run`. The `REVIEW HELD` line of the game
   prints the flag with its exact value: `--accept-reversed-sides <provider match id>:<feed>`. `<feed>` is the first 12 digits
   of the snapshot's manifest sha256. Admin > Fixtures shows the same value once that snapshot has been settled.
3. Run the same dry run again with that flag. Read the `ACCEPTED REVERSED SIDES` line (the game before and after). Under
   `Actions`, the line of the same id lists every column that changes. It starts with `SIDES_REVERSED`, or with `CONFIRMED`,
   `REINSTATED`, `POSTPONED` or `CANCELLED` when the feed also changes that. The other lines are ordinary updates.
4. Run it with `--apply` and the same flag, on the same snapshot, within 48 hours of its acquisition.
5. Settle later snapshots without the flag. They update the game as usual.

One run accepts one game. For a second game, repeat the steps; the same snapshot can be used. If the provider later swaps the
clubs back, the game is held again and needs its own acceptance. An older snapshot cannot undo an acceptance.

The run is refused as `reversed_sides_not_accepted` (exit 1, nothing written, for any game) when the value names another feed;
when the feed is incomplete or older than 48 hours; when the id is not stored or not in the feed; when the feed does not name
exactly the same two clubs reversed; when the feed would turn a confirmed game back into an unconfirmed one; when the stored
fixture is void; when the feed lists the game as under way or played; or when AFLDB holds a result that is or could be that
game (the same id, or the same clubs in its round or on its date).
In all these cases the stored fixture stays as it is.

If the reversed game would take a place in a round that another fixture holds, it is held like any other (exit 3,
`REVERSED SIDES NOT APPLIED`) and the rest of the season is settled. The import batch records the accepted id and feed, and the
old and new values (`validation_result.acknowledged` and `validation_result.acceptedReversal`). It does not record who ran the
tool. No result or statistic is ever changed.

The window tool `afl-api-fixture-window.ts` is for the first load of a season. It treats any non-zero exit as HALT, so one
held row in its dry run stops it before the apply, and nothing is written. A game held for one of the causes in the table above stops it at
`--validate-only`, before the switch is turned on. Run a normal update with the settle directly.

Two refusals protect against a feed that is wrong but looks complete:

- `mass_disappearance`: at least 10 stored games, and more than a quarter of them, are gone and no later row of the same two
  clubs can have replaced them. Reissued games do not count, however many there are.
- `mass_club_change`: three or more provider ids now name other clubs. One exchange between two games explains two.

Acquire a fresh snapshot first. If it says the same, and the provider's published fixture agrees, settle that snapshot with
the flag and value that the refusal prints (`--acknowledge-mass-disappearance <number>:<feed>` or
`--acknowledge-mass-club-change <number>:<feed>`). The value is good for that number and that snapshot only, and a later
settle needs its own. The import batch records it. The stored fixtures in question stay unchanged.

A snapshot dated more than five minutes in the future is refused. Correct the clock of the acquiring host and acquire again.

**Brownlow timer policy and the count window.** On DEV the timer is permanently
enabled once installed (AFLDB-ISSUE-232 E1). **On PROD, AFLDB-ISSUE-316 supersedes
that: the Brownlow timer stays disabled and inactive until step C8 (count week),
and installing the units (C3) never enables it.** The wrapper's first check, and its
only early no-op, is the environment gate: when `AFLDB_AFL_API_BROWNLOW_ENABLED`
is not `true` it exits 0 before reading `seasons.json`, the network or the
database. Outside the count window it is left unset. The database switch is
**not** an early no-op. With the environment gate `true` and the Brownlow
`site_settings` switch off, steps 1–2 still run and write before the Brownlow
acquisition refuses, and the unit fails every 5 minutes. So:

- **Open the window:** (a) make sure the AFL API current-season switch is on;
  (b) turn the Brownlow `site_settings` switch on; (c) only then set
  `AFLDB_AFL_API_BROWNLOW_ENABLED=true` in `.env`. The oneshot unit re-reads
  `.env` at every firing.
- **Close the window:** (a) first remove or clear `AFLDB_AFL_API_BROWNLOW_ENABLED`;
  (b) then turn the Brownlow `site_settings` switch off if wanted.

**Co-source safety.** These units may run concurrently with
`afldb-settle-afltables.service` (§7b) without coordination: an `afltables`-
owned row observed by `afl_api` (or vice versa) is corroborated per the Q1
policy (`AFLDB-ISSUE-228` §7.5), never overwritten and never silently
re-owned. Nothing here needs the two chains to be sequenced.

**Directories that must exist before either unit starts** (same
`ProtectSystem=strict` + explicit `ReadWritePaths` pattern as §7b): both
chains write only under `data/sources/afl_api/` (untracked, `.gitignore`'d).
Unlike §7b's fitzRoy chain there is currently no tracked
`docs/rebuild-manifests/afl_api/<label>.json` copy step in
`acquire-afl-api.ts`/`acquire-afl-api-brownlow.ts` — only the untracked
per-run `manifest.json` beside the raw payloads — so no
`docs/rebuild-manifests` path needs to be writable for either unit.

```
sudo -u arm mkdir -p /home/arm/projects/afldb/data/sources/afl_api
```

**No on-demand admin trigger for these two units in this pass.** §7b's Super
Admin "start now" button and its polkit rule
(`deploy/afldb-settle-afltables-trigger.rules`) are NOT extended to
`afl_api`/`afl_api_brownlow` here — `src/lib/acquisition/settle-status.ts` and
`settle-trigger.ts` gained a read-only three-unit status table
(`readSettleUnitTableStatus()`), but starting either new unit from the admin
panel is a disclosed follow-up, not implemented (see the ISSUE-228 S8 session
report for why: it is a genuine admin-authorization-surface change, not an
ops-wiring one). `/admin/current-season` shows both units' state and latest
batch read-only (AFLDB-ISSUE-232), including "Not installed on this host." for
a unit systemd reports as `LoadState=not-found`. Until a trigger exists, an
operator starts a supervised run as root. The polkit rule lets `arm` start only
`afldb-settle-afltables.service`, so `sudo -u arm systemctl start` asks for
authentication for these two units:

```
sudo systemctl start afldb-settle-afl-api.service
sudo systemctl start afldb-settle-afl-api-brownlow.service
```

Before the match unit's first applying run on a host, follow the rehearsal in
`issues/closed/AFLDB-ISSUE-232.md` §7 D (`--dry-run --auto-apply
--require-complete-source`, with halt criteria).

**Before the Brownlow unit ever points at the live AFL endpoint**, exercise
`settle-afl-api-brownlow.ts` directly against the local simulator
(`AFLDB_AFL_API_CFS_BASE_URL=http://127.0.0.1:22880`) in both `--observe-only`
and normal apply mode (§10). The scheduled unit always runs the apply path;
`--observe-only`/`--validate-only` rehearsal is an operator-run manual
invocation, not something either `.service` file offers a flag for.

**Monitoring.** Same shape as §7b: `journalctl -u afldb-settle-afl-api -f` /
`-u afldb-settle-afl-api-brownlow -f`; `AFLDB_SETTLE_SUCCESS`/
`AFLDB_SETTLE_FAILURE` markers; `systemctl list-timers` for next/last firing.

## 8. Testing

The repeatable workflow (runtimes, Python, source snapshots, the seeded isolated integration database, safety
checks, expected results, cleanup) is [docs/testing.md](testing.md); start with `npm run test:preflight`.

```bash
npm run test                 # unit + integration (integration needs a *_test database)
npx playwright test          # E2E, desktop and mobile
node tools/maintenance/loadtest.mjs --concurrency 20 --duration 20
```

Unit tests (formatting, query-spec parsing) need no database. Integration
tests do, and refuse to run unless `AFLDB_TEST_DATABASE_URL` names a database
whose name ends in `_test` — they issue real mutations, so the guard is an
allowlist rather than a check for `afldb_dev`. Constraint tests run inside a
transaction that always rolls back, so a regressed constraint cannot commit
the row that proves it.

`tests/integration/release-gates.test.ts` holds the conditions that must never regress, and separates **immutable** historical assertions from **snapshot** ones pinned to the loaded 2026 data. A snapshot failure after importing newer data means "re-pin", not "bug"; an immutable failure is a real defect.

Playwright starts its own server and refuses to reuse one already on 3100. That is deliberate: a leftover process previously caused the suite to report failures for code that had already been fixed. Clear it with `fuser -k 3100/tcp`.

Playwright needs `libasound2`, extracted without root into `~/.local/chromedeps`:

```bash
export LD_LIBRARY_PATH="$HOME/.local/chromedeps/extracted/usr/lib/x86_64-linux-gnu:$LD_LIBRARY_PATH"
```

## 8a. Backups

```bash
tools/maintenance/backup.sh              # dump AFLDB_BACKUP_DATABASE_URL
tools/maintenance/restore-test.sh        # prove the newest dump restores
```

`backup.sh` requires `AFLDB_BACKUP_DATABASE_URL` and does **not** fall back to
the owner DSN: a backup must not run with write privileges. The dump is
written under a `.partial` name and renamed only after `pg_restore --list`
reads it back, so an interrupted dump cannot become the newest restore
candidate. Filenames take the database name from the DSN, so each database
keeps its own retention series.

`restore-test.sh` restores into `afldb_restore_test` and nothing else — it
replaces the database name in the DSN rather than substituting a string, and
refuses any other target. It empties the target first, so a failed restore
cannot leave the previous generation in place for the parity checks to pass
against. Only the two known extension-ownership errors are tolerated; any
other `pg_restore` output is fatal.

A restore that succeeds proves this dump. It does not prove behaviour on a
corrupt dump or a wrong target — neither is exercised.

## 9. Configuration

All configuration is in `/home/arm/projects/afldb/.env` (mode 600, owner `arm`), generated by the install script. It is gitignored; `.env.example` is the committed template.

`NODE_ENV` is deliberately **not** set in `.env` — Next.js sets it itself, and overriding it produces inconsistent builds.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | read-only app role (`afldb_app`). Also the **mandatory ingestion-gate / control DSN** the two AFL API settle units retain (they read the super-admin ingestion switch through it and fail closed when it is unset; ISSUE-244 F005/F016). It is **not** a canonical writer DSN — writes go through `AFLDB_IMPORT_DATABASE_URL` below |
| `AFLDB_IMPORT_DATABASE_URL` | ETL writes and every Admin Centre statistical mutation (`afldb_import`, migration 066) |
| `AFLDB_AUTH_DATABASE_URL` | operational auth/submission tables (`afldb_auth`, migration 023) |
| `AFLDB_OWNER_DATABASE_URL` | migrations, target `dev` (`afldb_owner`) |
| `AFLDB_PROD_DATABASE_URL` | migrations, target `prod` — unset here |
| `AFLDB_TEST_DATABASE_URL` | integration tests (must name a `_test` database) (`afldb_owner`) |
| `AFLDB_TEST_IMPORT_DATABASE_URL` | **optional**, restricted importer-role integration tests (`afldb_import`, same `_test` database) |
| `AFLDB_TEST_AUTH_DATABASE_URL` | **optional**, restricted auth-role integration tests (`afldb_auth`, same `_test` database) |
| `AFLDB_CODE_TEST_DATABASE_URL` | **optional** (AFLDB-ISSUE-146), disposable full-rebuild rehearsal, `code_test_db` only (`afldb_owner`) |
| `AFLDB_CODE_TEST_IMPORT_DATABASE_URL` | **optional** (AFLDB-ISSUE-146), same rehearsal, `code_test_db` only (`afldb_import`) |
| `AFLDB_DEV_DATABASE_URL` | **optional** (AFLDB-ISSUE-222), `tools/rebuild/draftguru/bridge_import_gate.py --target dev` only (`afldb_dev`, read-only enforced at the session level, not by role — never the import or owner DSN) |
| `AFLDB_DEV_IMPORT_DATABASE_URL` | **optional** (AFLDB-ISSUE-224), DEV-only privileged import/maintenance connection for `tools/rebuild/draftguru/register_issue224_s9_players.ts --target dev --dev-import-role` only (`afldb_import`, `afldb_dev`). Never read by application code; not supplied to the web service |
| `AFLDB_PROD_IMPORT_DATABASE_URL` | **optional** (AFLDB-ISSUE-251), PROD player-adoption import/maintenance connection for the same tool with `--target prod --prod-import-role` only (`afldb_import`, `afldb_prod`). Never read by application code; not supplied to the web service |
| `AFLDB_PROD_AUTH_DATABASE_URL` | **optional** (AFLDB-ISSUE-251), the same PROD adoption run's brief read-only check that the attribution actor is an enabled, enrolled `super_admin` (`afldb_auth`, `afldb_prod`). Never read by application code; not supplied to the web service |
| `AFLDB_BACKUP_DATABASE_URL` | `pg_dump` (`afldb_backup`, read-only) |
| `AFLDB_ENV` | `development` \| `production` — **transport security**: Secure cookies, HSTS, strict CSP |
| `AFLDB_INDEXING` | `on` enables indexing; anything else = `noindex`. Separate from `AFLDB_ENV` |
| `AFLDB_WORKERS` | cluster worker count |
| `AFLDB_POOL_MAX` | app pool size **per worker** (default 10) |
| `AFLDB_BUILD_WORKERS` | caps `next build` static-generation workers; unset = Next's default |
| `AFLDB_STATEMENT_TIMEOUT_MS` | per-connection statement timeout |
| `AFLDB_SETTLE_TRIGGER` | `systemd` enables the Super Admin on-demand settle trigger (§7b). Anything else, including unset, leaves it inert |
| `AFLDB_REVALIDATE_URL` | **optional**, e.g. `http://127.0.0.1:3100` — the loopback origin the settle posts its finished season to (§7c). Must be loopback; a non-loopback host is refused |
| `AFLDB_REVALIDATE_SECRET` | **optional** — the shared secret for that one route. Set both or neither; one alone is refused |
| `AFLDB_R_LIBS` | **optional**, normally unset. One extra R library directory for the settle unit, prepended to `R_LIBS`; must exist. The canonical library `/usr/local/lib/R/site-library` needs nothing (§7b, `AFLDB-ISSUE-130`) |
| `AFLDB_RSCRIPT` | **optional**, default `/usr/bin/Rscript` — the interpreter the settle unit runs (§7b) |
| `AFLDB_AFL_API_BASE_URL` | **optional**, default `https://aflapi.afl.com.au` — the public season/match feed base (`AFLDB-ISSUE-228`). Normally unset in production/DEV |
| `AFLDB_AFL_API_CFS_BASE_URL` | **optional**, default `https://api.afl.com.au/cfs` — the WMCTok-gated playerStats/matchRoster/bfawards base. The one override a local Brownlow simulator redirects (`http://127.0.0.1:22880`); normally unset otherwise |
| `AFLDB_AFL_API_SAPI_BASE_URL` | **optional**, default `https://sapi.afl.com.au` — reserved; no implemented endpoint uses it yet |
| `AFLDB_AFL_API_BROWNLOW_ENABLED` | must be exactly `true` to run `settle-afl-api-brownlow.ts` past `--validate-only`, or for `afldb-settle-afl-api-brownlow.service` to do anything. Unset (the default) leaves the Brownlow live-count settle disabled year-round (§10, `AFLDB-ISSUE-228`) |

**The web service does not receive them all.** `.env` is the whole project's
configuration, so the unit loads it and then drops every DSN except three
with `UnsetEnvironment=`: `DATABASE_URL` (read-only), `AFLDB_AUTH_DATABASE_URL`
(the operational auth/submission tables) and `AFLDB_IMPORT_DATABASE_URL`
(every Admin Centre statistical mutation has required this role since
migration 066 / AFLDB-ISSUE-027, and the process cannot serve `/admin`
without it). The schema owner, every test/code-test DSN, the DEV/PROD
operator maintenance DSNs (`AFLDB_DEV_*`, `AFLDB_PROD_*`), and the backup role
are unset. `tests/deploy-web-unit.test.ts` derives the full DSN
name set from `.env.example` and fails if a future one is missing from this
table, the unit's deny list or the three kept names (AFLDB-ISSUE-220).
Migrations, imports, tests and backups read `.env` directly and are
unaffected.

The build output itself must also carry no credential: `next build` copies
`.env`/`.env.production` into `.next/standalone/` unconditionally for every
`output: 'standalone'` build, with no `next.config.ts` knob to suppress it
(AFLDB-ISSUE-220 §4b). `npm run build`'s `prepare-standalone.mjs` step
deletes the `.env*` files at the top of `.next/standalone/`, where Next 16.3.1
puts them for this repository's layout. It then scans the whole standalone tree, without following
symlinked directories, and fails the build if any `.env`/`.env.*` survives
anywhere. A nested one is reported by path for inspection, not deleted.

`npm run db:migrate` targets `dev`. `AFLDB_MIGRATE_TARGET` accepts `dev`,
`test` or `prod` and **refuses to run on anything else** rather than falling
back to development.

## 10. Indexing safety

`robots.txt` returns `Disallow: /` and every page emits `noindex` unless `AFLDB_INDEXING=on`. It fails closed, so the development server cannot leak into search results, and the beta gate overrides it regardless — a crawler behind a gate can only index the door. This flag is turned on only at cutover, and is read at build time, so it needs a rebuild rather than a restart.

**It is deliberately not the same flag as `AFLDB_ENV`.** That one is transport security — `Secure` on the session cookie, HSTS, and the CSP that drops `'unsafe-eval'` — and every host reachable over public HTTPS sets it to `production` whether or not it is ready to be indexed. The two were one flag until 2026-08-16, which meant holding a pre-cutover HTTPS host out of search results also stripped `Secure` from its admin cookies. See `src/lib/indexing.ts`.

## 11. Rollback

On a host that uses the release route (§3a), roll back with `node deploy/release.mjs rollback --attended`
(add `--ledger-head <name>` when the database is reachable; §3a), then restart. That reuses the retained release and
rebuilds nothing. The in-place commands below rebuild
in the serving checkout: they take the live assets down while they run, and a failed run leaves the
site broken (AFLDB-ISSUE-329).

**DEV on the release route (AFLDB-ISSUE-392).** As arm, from the serving checkout with the unit's Node first on PATH:
`node deploy/release.mjs rollback --attended --to <a verified id> [--ledger-head <name>] --root /home/arm/afldb-releases`,
then a respawn (or the owner's restart) and `status --expect <that id>`. Always name the target with `--to`: after an
automatic rollback (exit 54) `previous` names the **failed** release, kept for inspection, so a bare `rollback` would switch
to it. A migration that ran in the failed run blocks the automatic rollback (55): decide the target against the ledger
first (the ISSUE-257 guard below applies). Never use the in-place commands below on a route DEV: the pre-392 `sync-dev.ps1`
refuses while `.afldb-release-route` exists, and a manual `npm run build` in the checkout changes nothing that serves.

```bash
cd ~/projects/afldb
git log --oneline -10
git checkout <previous-commit>
npm ci && npm run build
sudo systemctl restart afldb
```

Migrations are forward-only: the runner refuses to run if an applied migration has been edited. To reverse a schema change, add a new migration. For a data rollback, restore from backup — see [backup-restore.md](backup-restore.md).

**Rolling the application back while a newer migration stays applied (AFLDB-ISSUE-351, migration 119).** Example: the
successor release applied `119_draftguru_gate_app_read.sql` (two additive `grant_app_read` calls) and must be rolled back to
the `7d92042f` release (built at 118):
`node deploy/release.mjs rollback --to <the 7d92042f id> --attended --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql`,
which must print `ledger: the database is 1 migration(s) ahead of the target … accepted`. The 118-built application runs on
the 119 schema. Migration 119 stays applied (no down path). While the serving release's migration head differs from the live
ledger head, **no GAP-029 production stage runs**: the wrapper at the rolled-back revision refuses every stage at preflight
(`live identity, ledger or extensions differ`, exit 5) by design, and a stage at the candidate revision is not run either.
The way back is a roll-forward (`rollback --to <the candidate id> --ledger-head 119_… `, printed `match`), a new reviewed
release, or an explicit owner decision. Never edit the profile on the host and never apply an override.

**Rolling the application back below AFLDB-ISSUE-257 (migration 110).** Before checking out any
commit older than the ISSUE-257 release on a database where migration 110 is applied, run the
read-only D-257-7 guard against that database (it reads the migration runner's variable for the
target, never a DSN on the command line):

```bash
npx tsx tools/db/issue257-rollback-guard.ts --target prod    # or dev
```

It counts `data_overrides` rows with `entity_type = 'player_match_stats'`, active or not, and
exits 0 (`PERMITTED`) only at zero; any other answer exits 2 (`REFUSED`). Zero rows: restore
migration 102's narrow CHECK first (`issues/closed/AFLDB-ISSUE-257.md` §19, the migration 110
reversal), then roll the application back. One or more rows: the older application is not a
supported rollback target — **roll forward only**. Never delete those records to make the guard
pass; each is an administrator's durable decision. An application older than ISSUE-257 running
against migration 110 makes the nightly settle refuse player statistics, period scores and
Brownlow votes.

## 12. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Site loads unstyled | `.next/static` missing from standalone | `npm run build` (runs `prepare-standalone`) |
| `EADDRINUSE :3100` | an old server still running | `fuser -k 3100/tcp` |
| Build fails, "too many clients" | prerender workers × pool size | pool already drops to 2 during build; against a managed database also set `AFLDB_BUILD_WORKERS` (§5) |
| Serving fails, "too many clients" | `AFLDB_WORKERS × (AFLDB_POOL_MAX + 3)` over the plan limit | lower either, or raise the plan (§5) |
| Pages slow under load | worker count | raise `AFLDB_WORKERS` **and** the connection limit together (§5) |
| `permission denied for table` | role lacks a grant | grants belong in a migration, not a manual `GRANT` |
| Chromium won't launch | `libasound2` | set `LD_LIBRARY_PATH` (§8) |
