# ISSUE-350: final readiness for the Wed 23 Dec 2026 sitting (21 Dec 2026, evening)

Owner-authorised on 21 Dec 2026: scoped local and isolated DEV verification, shell commands, Git and GitHub operations, documentation
updates, and records-only commits and merges. **No production access, no production write, no deployment, no binding capture or plan,
no execution approval, no cleanup of the prepared workspaces.** Nothing in this folder contacted production. The runbook is
[issues/open/AFLDB-ISSUE-350.md](../../../../issues/open/AFLDB-ISSUE-350.md) (revision 4).

| Evidence class | Content | Files |
|---|---|---|
| **OWNER DECISION** | G0b signature (§1); runner selection (§2) | this page |
| **SIMULATION** | the workstation runner under node 26, end to end, against a simulated production host on streamanator (§3) | `logs/ws-*.log`, `logs/host-*.log`, `scripts/n26-sim-ws.ps1`, `scripts/n26-sim-host.sh` |
| **REPOSITORY ANALYSIS** | the serving checkout `17822b29` against the execution revision `7d92042f` (§4); outage dates (§5) | this page; `git diff 7d92042f 17822b29` |
| **BINDING** | none: capture, backup, restore evidence, plan, approval and outcome exist only after the 23 Dec sitting | n/a |

## 1. G0b (ISSUE-332): signed, met through the automated monitoring route

Owner, 21 Dec 2026 (verbatim):

> I confirm receipt of both deliberate test alarm emails:
>
> - 22 November 2026 — AFLDB settle check failed rc=255.
> - 10 December 2026 — AFLDB monitor gap detected.
>
> I approve and sign the previously presented complete G0b statement.
>
> Signed: Stuart Villanti
> Date: 21 December 2026
>
> Record G0b as met through the automated monitoring route.
>
> Retain the requirement for a fresh liveness reading at G0.
> G0, G0c and G1–G7 remain outstanding.

The two receipts match the records: the cron-environment test alarm of 22 Nov 2026, subject `AFLDB settle check failed rc=255 at
2026-11-22T03:58:18Z (from streamanator)` ([SITTING-A1-A2-20261122.md](../backlog-20261121/SITTING-A1-A2-20261122.md):15, :90), and the
ISSUE-387 catch-up alarm test of 10 Dec 2026, `AFLDB monitor gap detected at 2026-12-10T07:24:13Z (from streamanator)`
([i387-close.md](../completion-20261210c/i387-close.md):12).

The signed statement is the one presented in [issue350-early-opening-20261221/README.md](../issue350-early-opening-20261221/README.md) §2,
unaltered:

> ISSUE-332 G0b: I record G0b as met by the automated route. The forced-command check has run hourly from streamanator since
> 22 Nov 2026 (cron `17 * * * *`, first scheduled run 15:17 AEDT, rc=0). The deliberate test alarm raised from the cron environment
> at 14:58:17 AEDT on 22 Nov reached my inbox. On 21 Dec 2026 (to 00:17 UTC), 689 of 693 expected hourly runs were present and all
> OK; the only gap was four runs during the 8 Dec streamanator outage, tracked and resolved in ISSUE-387. Since 10 Dec 2026 the check
> also alarms when its own hourly runs were missed (ISSUE-387), and that alarm's deliberate test reached my inbox on 10 Dec. I accept
> the recorded limits: no real FAILED or UNKNOWN status was induced, and the procedure 04 §8 blind spots stand. A fresh liveness
> reading is taken with G0 at the 2027 opening. G0, G0c and G1–G7 remain open.
> Signed: Stuart Villanti Date: 21 December 2026

**Status: G0b MET (automated route), signed 21 Dec 2026.** The R8 §3 row 1 precondition for the apply is therefore satisfied. Still
required: the fresh liveness reading taken with G0 at the opening (`../issue350-preparation-20261221/scripts/g0b-liveness.sh`). G0, G0c
and G1–G7 stay outstanding.

## 2. Runner selection

Owner, 21 Dec 2026: "I select the workstation runner as the primary execution route for the 23 December sitting. Retain the
production-host route as a documented contingency."

- **Primary:** the workstation runner, `tools/v2/gap029-stage.ts` at R, from the prepared checkout `D:\tmp\i350-20261223\runner\cand`,
  under the workstation's node v26.13.1, with Windows OpenSSH (runbook §5).
- **Contingency:** the production-host route, `prod-stage.sh` phases by hand (procedure 01 §5), with every cross-host file hash-checked
  on both sides (runbook §4 row 2a). The owner decides on the day whether to fall back to it. A failure before the apply lock writes
  nothing, and a new attempt needs a new capture (runbook §10).

## 3. Node 26 verification: an isolated simulation of the complete workstation workflow

**Result: PASS. No Node 26 compatibility problem was found, so no runtime change is needed.** The workstation's global Node
installation was not touched.

### 3.1 Topology and guards

| Role | Where | Runtime |
|---|---|---|
| Runner (the Wednesday role) | workstation, the **prepared** checkout `D:\tmp\i350-20261223\runner\cand` (tree `e5ec22a5…` = R; `git status` 0 lines before and after every phase) | node v26.13.1, tsx 4.23.12, esbuild 0.28.2 |
| Simulated production host | streamanator, new workspace `/mnt/ssd/afldb-i350-n26sim-20261221/sim`: own guarded isolated cluster `afldb_simprod` on 127.0.0.1:55494 (own system identifier `7721589739875860316`), restored from the authorised off-host copy of the 21 Dec production backup (`508595f5…`), a simulated production checkout at R, profile `sim` / `EVIDENCE_CLASS=SIMULATION` generated from that cluster | node v22.23.2 (production's version), PostgreSQL 16.16 |
| Restore host | the same streamanator workspace, `sim/rw` (own cluster root, port 55493) | node v22.23.2 |
| Transport | **real** Windows OpenSSH (`C:\Windows\System32\OpenSSH\ssh.exe`/`scp.exe`, agent key, `BatchMode`), host alias `dev` (10.0.40.100); `GAP029_SSH_GAP_MS=10000` as runbook §5 suggests | |

Guards against production contact: the simulation profile's `SSH_HOST` is `dev`, and `GAP029_PROD_HOST=dev` was also set. The runner
only contacts the profile's host (or `GAP029_PROD_HOST`) and `--restore-host` (`gap029-stage.ts:199-202`). The only steps that load the
production profile used Git's `echo.exe` as ssh and scp (it prints its arguments and exits 0) **and** the non-existent host alias
`afldb-NOCONTACT-recorder`, so nothing could leave the machine. Each runner call ran in a child PowerShell, so no `GAP029_*`
variable persists in any shell. The prepared 23 Dec workspace was only read (its tarball), and its fingerprint was identical before and
after: tarball `176a6df1…`, top-level listing `76c90124…`, `rw/cand` clean at R, cluster stopped, `pg-root` listing `9aea6058…`
(`logs/host-g0-teardown.log`). DEV services kept the same MainPIDs throughout (`afldb.service` 4010875, `postgresql@16-main` 271346). The
shared DEV database was not touched.

### 3.2 Results against the owner's list

| Owner item | What ran (node 26 on the workstation) | Result | Log |
|---|---|---|---|
| Runner dependency compatibility | `engines`: tsx `>=18`, esbuild `>=18`, postgres `>=12`, vitest `^20 \|\| ^22 \|\| >=24`; the project pins none. tsx/esbuild load under node 26 (win32-x64 esbuild binary from the same lock `984b4422…`). Every runner phase below ran without a warning or deprecation notice. Unit tests at R under node 26 (21 Dec, reused): 125 passed, 27 POSIX-only skipped (`../issue350-preparation-20261221/outputs/workstation-runner.txt`) | PASS | `ws-env.log` |
| Production profile loading | `loadProfile(profile.production.env)`: `production` / `GENUINE_PRODUCTION`, sha256 `9bee98b5…a8170` (= runbook §7 pin), `SSH_HOST afldb`, `OPS_ROOT /home/arm/ops/gap029-stages`, `BACKUP_ROOT /home/arm/backups/afldb`, ledger 118; stages include I350 | PASS | `ws-env.log` |
| Tarball creation and verification | `pack` at R into a fresh folder: tree `e5ec22a5…`, 10,280 tracked files, clean (the archive hash, `97230cf4…`, differs from the prepared one because tar records file times; the prepared tarball is unchanged at `176a6df1…`). `prepare` then uploaded the **prepared** tarball and `prep` verified its hash, extracted it and pinned the checkout at R (`tracked=10280 dirty=0`). Wrong `--tar-sha256`: refused locally before any connection | PASS | `ws-pack.log`, `ws-prepare.log`, `ws-localneg.log` (L1) |
| SSH command construction | Production profile through the recorder: the exact production lines are `umask 077; mkdir -p -m 700 /home/arm/ops/gap029-stages/7d92042f/in && cat > …/in/cand.tar.gz`, then `cd /home/arm/ops/gap029-stages/7d92042f && [ "$(sha256sum in/cand.tar.gz …)" = <sha> ] && { [ -d cand ] \|\| tar xzf … ; } && bash …/cand/tools/v2/gap029-ops/prod-stage.sh prep <R> <sha>`, then `bash …/prod-stage.sh capture <R> I350`, each with `-o BatchMode=yes -o ConnectTimeout=20 -o ServerAliveInterval=30 -o ServerAliveCountMax=6`. In the live simulation the same construction drove every step over real Windows OpenSSH | PASS | `ws-localneg.log` (L2), `ws-prepare.log` |
| Capture processing (simulated inputs) | capture on the simulated host (preflight, actor, one pg_dump 29,911,705 bytes `4c73a828…`, ledger 118 unchanged across it); the runner fetched the directory and `target.json`, verified `target.json` against the host-printed hash, and ran `check-capture` and `check-target` **on Windows** with the local profile: `CAPTURE CHECK PASS`, `TARGET CHECK PASS` | PASS | `ws-prepare.log` steps 2–3 |
| Restore evidence handling and sealing | upload to the restore host, remote hash equality, `restore-assemble-host.sh` with `STAGE=I350` (guarded disposable database, `pg_restore exit=0`, restored ledger 118, restore evidence `f32f73b3…`, sealed backup evidence `b5f5b6bb…`, seal `1263be5e…`, DEV services unchanged), fetched back, hashes against the host's `OUTPUT` lines, `backupEvidenceBasicProblems` = none | PASS | `ws-prepare.log` steps 4–5 |
| Plan generation and digest validation | evidence uploaded and re-hashed on the host; `plan`: NOT_OPEN, 1 seasons row, the 18 club and 18 organisation ids `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]`, plan `54edb9ea…`, manifest written, post-plan state BASELINE; the runner checked `manifest.planDigest` = `plan.digest` and the manifest's plan-file hash. A second `plan` on the run: refused ("a re-plan needs a new capture", exit 3) | PASS | `ws-prepare.log` steps 6–7, `host-neg.log` (N8) |
| Approval validation | N2 wrong digest: refused (exit 6). N3 approval 4 days out: refused, outlives the plan **and** the backup limit. N4 expiry past capture + 23 h 40 min: refused. **New: a future `--not-before` (the 23 Dec 11:00 pattern) was approved** (`APPROVAL WRITTEN … window 03:31:00Z ..`), an apply **before** the window was refused at the gate ("the approval window has not opened", exit 6, no `apply.lock`, state BASELINE), and the **same run** applied after the window opened | PASS | `ws-neg-pre.log`, `ws-approve.log`, `ws-apply-early.log`, `host-neg.log` |
| Application, acceptance, G0 | `apply` inside the window: launched detached, `WRAPPER OUTCOME COMMITTED_VERIFIED (exit 0)`, state probe PLANNED RESULT PRESENT; `report`; `state`; `accept`: verification OPEN, 0 problems, audit batch present. G0 on the simulated database: exit 0 OPEN, `identityResolvedForYear` 18, lists 18/18, maxYear 2027, problems [], after-digest **`803bd836…`** (= runbook §7) | PASS | `ws-apply.log`, `host-g0-teardown.log` |
| Error handling and safe refusal | L1b unknown stage: refused. L2: production profile with a capture that prints no `RUN`: refused "capture output has no RUN" before any further step. N1 apply with no approval: STOP exit 3. N5 unknown revision: exit 20. N6 stage/run mismatch: exit 2. M1 `state` with the production profile on a simulation run: refused before any connection ("this run was prepared with profile 9d2e3054… (SIMULATION)"). Q1 apply after acceptance: STOP exit 21. Each refusal left the database unchanged (state BASELINE until the real apply) | PASS | `ws-localneg.log`, `ws-neg-pre.log`, `host-neg.log`, `ws-mismatch.log`, `ws-post.log` |

Timing: `prepare` took 3 min 39 s end to end (upload of 351,715,051 bytes over the LAN in about 50 s). Over the home uplink to production
the upload will take longer; runbook §5 already allows for it.

### 3.3 Observations (none blocks the sitting; R is frozen and is not changed)

| Grade | Observation | Effect on 23 Dec |
|---|---|---|
| LOW | `approve` writes the statement file locally and uploads it to the run directory **before** it loads the run's profile and refuses a mismatch (M2: the recorder received the upload, then the refusal came; `gap029-stage.ts`, the `approve` branch calls `scp` before `viaRun`) | none: one profile (production) is used throughout on the day. The apply-side profile check is unaffected |
| LOW | The stage refusal text still reads "--stage must be S1..S4" although I336 and I350 are accepted (`ctxFrom`) | wording only |
| INFO | GNU tar prints "Ignoring unknown extended header keyword 'SCHILY.fflags'" for the Windows-made tarball; the extracted checkout is clean at R (also on production in November) | none |
| INFO | `prod-stage.sh plan` prints "cp: warning: behavior of -n is non-portable" on streamanator's coreutils (Ubuntu 24.04); the plan completes. Production's coreutils may print the same line | none; a warning, not a STOP |

### 3.4 Not exercised (by design)

- Production itself: its BACKUP_ROOT, its real SSH path and the upload over the home uplink. The 21 Dec read-only session proved
  reachability with the same transport (`../issue350-preparation-20261221/README.md` §2).
- Cross-host tamper refusals (for example "the restore host holds different bytes") were not triggered live. They are string comparisons in
  the same code path that passed, and are covered by the POSIX unit tests that ran under node 22 on streamanator (569 passed).
- Supported runtime if a node 26 problem had appeared: production's node v22.23.2. The safest resolution would have been a portable node
  22 kept under `D:\tmp` and named explicitly for the runner, or the production-host route. Neither is needed.

### 3.5 Left in place by this simulation (not a prepared workspace; removable on owner instruction)

- streamanator `/mnt/ssd/afldb-i350-n26sim-20261221` (mode 700; restored production data in a **stopped** cluster; own node_modules
  copy). Ports 55493 and 55494 are closed.
- workstation `D:\tmp\i350-n26sim-20261221` (scripts, logs, the simulation run directory with its capture copy, the fresh pack). Do not
  confuse its `runs\` with the sitting's `D:\tmp\i350-20261223\runs`.

## 4. The production checkout at `17822b29` and the serving revision `7d92042f`

### 4.1 Why they differ

`7d92042f` (22 Nov) is an ancestor of `17822b29` (23 Nov); `17822b29` is 57 commits ahead and both are on `main`. At the 24 Nov release
sitting ([SITTING-20261124.md](../release-17822b29-20261124/SITTING-20261124.md)), step P2 fast-forwarded the production checkout
`/home/arm/projects/afldb` to `17822b29`. Step P4 (promotion) then refused at the 11:30 cutoff, before any gate or link change. The outcome
was **DEFERRED before promotion**: `current` stayed `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, and the checkout stayed at `17822b29`, clean
(that record :192-204). The service runs the release tree, not the checkout: its unit has a release drop-in
([RUNBOOK.md](../release-17822b29-20261124/RUNBOOK.md) §6), and the 21 Dec read-only session showed the process in
`/home/arm/afldb-releases/releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU`. So production **serves** `7d92042f` while its **checkout** holds
`17822b29`.

### 4.2 Which bytes each sitting step runs

| Step | Runs from | Revision | Relation to R |
|---|---|---|---|
| §5 step 0, `deploy/release.mjs status` | serving checkout | `17822b29` | `deploy/release.mjs` byte-identical to R |
| Runner (`gap029-stage.ts`, `check-capture`, `check-target`) | workstation `D:\tmp\i350-20261223\runner\cand` | R | is R (tree `e5ec22a5…`) |
| `prep`, `preflight`, `capture`, `plan`, `approve`, `apply`, `report`, `state`, `accept` | `/home/arm/ops/gap029-stages/7d92042f/cand`, extracted from the tarball `176a6df1…` | R | is R. From the serving checkout the wrapper uses only `.env` (credentials), `node_modules` (linked; `prep` refuses unless `package.json` and `package-lock.json` equal R's, both `f6234a14…`/`984b4422…`) and `.venv/bin/python` (profile `PYTHON`). The capture records the checkout's HEAD as `deployed_checkout_revision` (it will read `17822b29`); nothing consumes that field (searched across `tools/`, `src/`) |
| Restore assembly | streamanator `/mnt/ssd/afldb-i350-20261223/rw/cand` | R | is R |
| G0, `tools/v2/season-opening-check.ts` | serving checkout | `17822b29` | its whole import closure is byte-identical to R: the tool, `src/lib/rollover/season-opening.ts`, `data/reference/` |
| Step 9, `tools/maintenance/revalidate-season.ts` | serving checkout | `17822b29` | **differs**, reviewed below; the route it calls is R's |
| Recovery, `docs/v2/evidence/remediation-20261114/rollover/reverse-opening.sql` | either copy (owner-run as `afldb_owner`) | both | byte-identical at both revisions |
| G0c, the nightly (`deploy/afldb-settle-afl-api.sh`, `tools/current-season/settle-afl-api.ts`, `src/lib/acquisition/settle-afl-api.ts`) | serving checkout | `17822b29` | byte-identical to R; its post-load revalidation uses the `17822b29` `season-revalidation.ts` (below), as every nightly since 25 Nov has |
| The application serving `/seasons/2027` | release tree `7d92042fd110-…` | R | is R. The checkout's `deploy/server-cluster.mjs` differs (ISSUE-362 trace-line redaction) but is never loaded while the release drop-in is in place |
| Scheduled backup and verify timers (not part of the opening) | serving checkout `tools/maintenance/scheduled-backup.sh`, `backup.sh` | `17822b29` | differ from R; these copies have run since 25 Nov and the 21 Dec dump verified. The capture uses `capture-prod-stage.sh` at R instead |

**Step 9 difference, reviewed.** `git diff 7d92042f 17822b29` touches three revalidation files:

1. `tools/maintenance/revalidate-season.ts`: reads `.env` from the current directory only when `--checkout-env` is passed. The runbook
   command does not pass it and runs from the checkout, so behaviour is unchanged.
2. `src/lib/acquisition/season-revalidation.ts`: (a) an optional `playerPaths` list (ISSUE-376). With none given, the request body stays
   exactly `{"season":2027}`, as before. (b) A new client-side rule: a reply without a worker id, from a cluster of more than one worker,
   is counted as a failure. R's route returns `workerId` from `AFLDB_WORKER_ID`, which R's `server-cluster.mjs` sets to the ordinal of
   every worker (`7d92042f:deploy/server-cluster.mjs:70-71`), so the rule cannot fire against the serving release. A1 on 22 Nov reached
   2/2 workers.
3. `src/app/api/internal/revalidate-season/route.ts`: the server side of ISSUE-376 in `17822b29`. Production does not serve it; R's route
   accepts `{season}` and is the route step 9 calls.

Expected result unchanged: exit 0 and "2/2 worker(s)"; never restart as a fallback.

**Every other difference** between the two revisions is code that the sitting does not run: the Brownlow page and queries, the sitemap,
the award fan-out (admin), AFLW and DraftGuru tools, `tools/db/migrate.ts`, `privileges.ts`, `target-identity.ts` (no migration runs in the
sitting), `tools/v2/rebuild-tier-p.ts`, tests and documentation. **Conclusion: every execution step uses its intended revision, and no
unreviewed difference affects the opening, verification, refresh or recovery procedures.**

What would change this: any `git pull`, checkout change or package install on production before the sitting (`prep` would refuse if the
package files moved), or any release promotion (runbook §4 row 2; ISSUE-351 m119). Neither is planned.

## 5. The monitoring outage: 7 December (UTC) and 8 December (AEDT) are the same event

AEDT is UTC+11. The records use both, and they agree:

| Record | Wording | In UTC | In AEDT |
|---|---|---|---|
| ISSUE-387 (`issues.md`) | streamanator's journal ends 8 Dec 02:38:11 AEDT (unclean stop), boot 06:48:47 | 7 Dec 15:38:11Z – 19:48:47Z | 8 Dec 02:38:11 – 06:48:47 |
| Last run before / first run after | `settle-check.log` | 7 Dec 15:17:01Z / 20:17:01Z | 8 Dec 02:17 / 07:17 |
| Missing hourly runs (4) | `g0b-liveness.sh`: `MISSING: 2026-12-07T16:17Z` … `T19:17Z` | 7 Dec 16:17Z, 17:17Z, 18:17Z, 19:17Z | 8 Dec 03:17, 04:17, 05:17, 06:17 |
| Owner packet 8 Dec §4 | "the only gap is 7 Dec 15:17Z → 20:17Z" (the run before and after, exclusive) | same 4 runs | same |
| G0b statement (signed) | "four runs during the 8 Dec streamanator outage" | 7 Dec | 8 Dec |
| Missed off-host pull | the 03:10 AEDT pull | 7 Dec 16:10Z | 8 Dec 03:10 |

There is one outage. A "7 Dec" date comes from a UTC timestamp, and an "8 Dec" date is the Melbourne wall-clock date. The counts agree everywhere
(375/379 to 8 Dec, 689/693 to 21 Dec 00:17Z, 691/695 to 21 Dec 02:17Z): always the same four missing runs and no other gap.

## 6. Final preparation verdict

**READY. GO to commence the Wed 23 Dec 2026 sitting at 07:30 AEDT on the workstation runner route.** G0b is met and signed, the route is
chosen, and the runner is verified end to end under node 26. The revision map and the outage dates are reconciled, the prepared tarball,
runner checkout and restore workspace are unchanged, and no repository blocker is known.

**The apply stays gated** on the owner's separate O-11 approval at the sitting, of the actual plan digest, revision, backup, database
state and write set, and on none of the runbook §4 and §15 STOP conditions being present on the day.

Outstanding limitations:

1. O-11 is not given, and nothing here substitutes for the binding capture, backup, restore verification, plan or approval.
2. Production has not been read since 2026-12-21T02:11Z. §5 step 0, `preflight` and the plan re-read everything on the day; drift is
   handled by runbook §8.
3. The real production SSH path, BACKUP_ROOT and the upload over the home uplink are exercised only on the day. Use few, spaced connections
   (runbook §15; home IPS).
4. If production serves anything other than `7d92042f` at 07:30, the prepared tarball and restore workspace do not match: STOP.
5. The fresh G0b liveness reading at G0, G0 itself, G0c (Thu 24 Dec) and G1–G7 remain.
6. The two LOW runner observations (§3.3) are recorded, not fixed (R is frozen).
