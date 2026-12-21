# ISSUE-350: preparation for the Wed 23 Dec 2026 sitting (21 Dec 2026)

Owner-authorised preparation (21 Dec 2026): the streamanator restore workspace, one read-only production session, and the
operational-chain check. **Nothing here is binding execution-day evidence.** No production file, database, service, schedule,
account or configuration was created or changed. No production backup was taken and no plan was generated. The shared DEV
database, the DEV application, its services and its schedules were not touched. The runbook is
[issues/open/AFLDB-ISSUE-350.md](../../../../issues/open/AFLDB-ISSUE-350.md) (revision 3).

Evidence classes in this folder:

| Class | Meaning | Files |
|---|---|---|
| **READ-ONLY PRODUCTION OBSERVATION** | what production showed at 2026-12-21T02:11Z. It is a current reading, not the binding capture. Every value is re-read by `prep`/`preflight`/`capture`/`plan` on 23 Dec | `outputs/prod-readonly-preflight.txt`, script `scripts/prod-readonly-preflight.sh` |
| **PREPARATION** | the DEV-host restore workspace and the workstation runner, built and verified. The restore test used an existing off-host backup copy. Neither is production evidence | `outputs/dev-rw-*.txt`, `outputs/dev-host-probe.txt`, `outputs/workstation-runner.txt`, scripts `dev-restore-workspace-prep.sh`, `dev-host-probe.sh` |
| **REHEARSAL** (reused, 21 Dec) | production-copy rehearsals and the full I350 wrapper simulation | [issue350-readiness-20261221](../issue350-readiness-20261221/README.md) |
| **BINDING** | none yet: the capture, backup sha256, restore evidence, plan digest, approval and outcome exist only after the 23 Dec sitting | n/a |

Scripts prepared for the sitting and not yet run against production: `scripts/g0c-prod-readonly.sh` (G0c, 24 Dec) and
`scripts/g0b-liveness.sh` (the fresh hourly-check reading at G0; run read-only on streamanator today to check the method).

## 1. G0b (ISSUE-332): owner approval conditional, signature NOT recorded

Owner, 21 Dec 2026 (verbatim): "Subject to my confirmation of the recorded alarm receipts, I approve the complete G0b statement
presented in your previous report without alteration. Record the owner signature only once I confirm those receipts. Retain the
requirement for a fresh liveness reading at G0."

The statement is [issue350-early-opening-20261221/README.md](../issue350-early-opening-20261221/README.md) §2 (689 of 693 to
2026-12-21T00:17Z), unchanged. The receipts it relies on, as recorded:

| Receipt | Record |
|---|---|
| 22 Nov 2026: the deliberate test alarm from the cron environment (raised 14:58:17 AEDT, `alarm-email: sent`, `rc=1`) | [SITTING-A1-A2-20261122.md](../backlog-20261121/SITTING-A1-A2-20261122.md):15 and :90: "the email was in his inbox, stamped 14:58, with the exact subject and body (`AFLDB settle check failed rc=255 at 2026-11-22T03:58:18Z (from streamanator)`)", sender `streamanator…@…brevosend.com`; recorded in `731a5025` |
| 10 Dec 2026: the ISSUE-387 missed-run alarm's deliberate test | [completion-20261210c/i387-close.md](../completion-20261210c/i387-close.md):12: "Owner confirmed receipt of 'AFLDB monitor gap detected at 2026-12-10T07:24:13Z (from streamanator)' on 10 Dec 2026 … that session's verbatim wording was not carried into the repository records" |

**Status: not signed.** The signature is recorded only after the owner confirms these two receipts. The fresh liveness reading at
G0 stays required. G0, G0c and G1–G7 stay open. The liveness method was re-run read-only today for information
(`outputs/workstation-runner.txt`, end): 691 of 695 to 02:17Z, every present run OK, the same four outage runs missing (7 Dec 16:17–19:17Z = 8 Dec 03:17–06:17 AEDT; one event, see [final readiness](../issue350-final-readiness-20261221/README.md) §5). It
does not alter the statement.

## 2. Production read-only preflight (one session, 2026-12-21T02:11:20Z–02:11:23Z)

One SSH session as `arm` (Windows OpenSSH, key from the Windows agent), the script fed on stdin, so no file was created on the host.
The database session was `afldb_backup` with `default_transaction_read_only=on` (`transaction_read_only | on`). The credential was
parsed into PG* variables and never printed. One earlier attempt with Git Bash's ssh was refused at authentication (that ssh cannot
use the Windows agent); there was no burst. Results (`outputs/prod-readonly-preflight.txt`):

| Item | Observed (21 Dec, 02:11Z) | Recorded assumption | Match |
|---|---|---|---|
| Host identity | `afldb-prod`, user `arm`; host key ED25519 `SHA256:onvWB/gRr8b9SfJCOYp5TEu7hPYpY8FfA9hej80mEyg` = workstation `known_hosts`; timezone Australia/Melbourne | profile `EXPECT_HOST`/`EXPECT_USER` | yes |
| Runtime | node v22.23.2 at the profile path; PostgreSQL client tools 16.15; python 3.12.3 with psycopg 3.3.4 (profile `PYTHON`); tsx 4.23.12 in the serving `node_modules`; git, sha256sum, timeout, setsid, tar, ss, pgrep, curl present | profile `NODE`/`PGBIN`/`PYTHON` | yes |
| **Serving release** | `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, revision **`7d92042fd11010eaa20966e2f49ae7a93e286568`**; previous `c8d4202a…`; process runs in the current release; health 200 ok; `release.mjs status` (no `--expect`: writes nothing) **STATUS PASS** | R = `7d92042f` (D-350-R) | yes |
| Release in flight | none; the service was last started 22 Nov 14:42 AEDT (the A1 restart), NRestarts 0 | no release before the apply | yes |
| Serving checkout | `/home/arm/projects/afldb` at **`17822b29`** (clean, branch main), not R | not recorded in the packet | **difference** (§4) |
| `package.json` / `package-lock.json` | `f6234a14…` / `984b4422…`, equal to R's | `prep` requires equality | yes |
| I350 surface pins (serving checkout) | 11 of 12 equal to §7 at R; `revalidate-season.ts` `20ee3b45…` (the 17822b29 copy) | §7 | see §4 |
| Migration ledger | **118 rows, last `118_fixtures_unconfirmed_participants.sql`** | 118 (profile) | yes |
| Database identity | `afldb_prod`, OID **66668**, system identifier **7674454702926115004**, cluster 16/main, server 16.15, owner `afldb_owner`; extensions `pg_trgm=1.6 plpgsql=1.0 unaccent=1.1` | R8 and profile | yes |
| Actor gate (`preflight`) | auth_users id 1 `super_admin`, enabled, enrolled; enabled super_admin count 1 | 1 | yes |
| **2027 opening status** | **NOT_OPEN**: seasons 130 (1897–2026, 2024–2026 complete); 0 rows for 2027; 18 current clubs, all at 2026, ids `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]`; organisations 21, 18 at 2026, the same ids; 2027 identity resolved 0/21; lists 18/18; fixtures 2027: 218 (2027-03-17 to 07-04; 207 home-and-away rounds 1–24 plus 11 finals); matches 2027 0; staging 2027 0 | §7, 21 Dec copy | yes |
| `reverse-opening.sql` ids | the hardcoded club and organisation lists equal the live 2026 ids above | §11 | yes |
| import_batches | 127 rows, max id 134; the last four are completed daily `settle-afl-api.ts` runs for season 2027 (~05:01–05:11 AEDT, 18–21 Dec) | 126 on the 21 Dec 02:25 dump, +1 nightly | consistent |
| Opening tooling | `/home/arm/ops/gap029-stages` holds `f05a2e78` (S1–S4 accepted), `c1c4b22e` and `a25306f9` (I336 accepted); **no `7d92042f` directory yet** (`prep` creates it from the upload); **0 I350 runs, 0 I350 acceptances, no I350 `apply.lock`** (`stage_run_gate` clear) | expected | yes |
| Directories, permissions, disk | `BACKUP_ROOT` `/home/arm/backups/afldb` mode 700, writable by `arm`; 39 G free on `/` (41,634,353,152 bytes; capture needs 2 GiB); backup root 880 M | capture P2 | yes |
| Backup and recovery prerequisites | `afldb-backup.timer` daily ~02:25 (last 21 Dec 02:25); `afldb-backup-verify.timer` weekly, next Wed 23 Dec 03:36 AEDT (before 07:30); off-host pull forced command (`rrsync -ro …/afldb-scheduled`) present; the 21 Dec dump reached streamanator (`VERIFIED`, sha256 `508595f5…`) | R3 | yes |
| Credential channel (names only) | `AFLDB_BACKUP_DATABASE_URL`, `AFLDB_IMPORT_DATABASE_URL`, `AFLDB_OWNER_DATABASE_URL`, `DATABASE_URL`, `AFLDB_REVALIDATE_URL`, `AFLDB_REVALIDATE_SECRET` present; `.env` mode 600 | procedure 01 §3 row 6; step 9 | yes |
| Ingestion and monitoring | `afldb-settle-afl-api.timer` active (next Tue 22 Dec 05:06 AEDT); afltables and Brownlow timers disabled; email intake not installed; `afldb-isr-prune.timer` every 15 min (ISSUE-379/392; not a writer unit and not matched by the wrapper's conflict pattern); `apt-daily-upgrade` ~06:23; no writer, migration or dump process; `arm` crontab empty; forced-command keys: ISSUE-332 settle failure status, off-host pull, disk status | WRITER_UNITS, §15 | yes |
| Beta gate | `AFLDB_BETA_GATE=on` | beta-only presentation (§9) | yes |

## 3. DEV restore workspace (streamanator)

Workspace **`/mnt/ssd/afldb-i350-20261223`** (mode 700), built only by `scripts/dev-restore-workspace-prep.sh`:

| Part | Content | Verified |
|---|---|---|
| `pack/cand.tar.gz` | the R tarball packed on the workstation by the runner (`gap029-stage.ts pack`), **sha256 `176a6df1ab34dbd308d321060456498e2c1487e5e0f7c314e4dc9c66148d3fbc`**, 351,715,051 bytes, 10,280 tracked files. **The same file** is to be uploaded to production by `prepare`/`prep` on 23 Dec | hash on both hosts |
| `deps/` | R's `package.json`/`package-lock.json` and a copy of the DEV checkout's `node_modules` (the 21 Dec rehearsal method), after lockfile equality (`984b4422…`) and `package.json` equality apart from `scripts` | `release.mjs check-node-modules`: **NODE_MODULES OK (427 installed packages match the lock)** |
| `qual/cand` | a second extraction of the same tarball, for tests | clean at R |
| **`rw/`** (= the restore workspace `W`) | made by `tools/v2/gap029-ops/restore-workspace-setup.sh` at R, unmodified: `cand/` (clean at R, `node_modules` → `deps/node_modules`), `venv` → the DEV project venv (python 3.12.3, psycopg 3.3.4), `pg-root/` (isolated cluster, roles afldb_owner/app/import/backup/auth, port 55493, stopped) | `RESTORE_WORKSPACE_READY /mnt/ssd/afldb-i350-20261223/rw revision 7d92042f…` |

Validation (`outputs/dev-rw-validate.txt`): the 12 §7 pins in `rw/cand` equal §7 exactly; the wrapper library loads under node v22.23.2
(stages including I350); the ops CLI, evidence assembler and isolated-pg launcher load; `bash -n` passes for restore-assemble,
prod-stage and capture; unit tests at R: `season-rollover`, `gap029-ops`, `gap029-assembly`, `gap029-outcome`: **569 passed**.
`rw/cand` stayed clean.

**Restore test with an existing authorised backup copy** (`outputs/dev-rw-restoretest.txt`): the off-host copy of the production
scheduled backup `afldb_prod-20261221-022501.dump` (sha256 `508595f5…`, equal to its `.sha256` sidecar and the pull log's `VERIFIED`
record; the same dump as the 21 Dec rehearsals), restored by `tools/v2/gap029-ops/restore.mjs` (the restore step of
`restore-assemble-host.sh`) into a guarded disposable database on the workspace's own cluster (listener proven to be that cluster, loopback
only): `pg_restore exit=0` in 6 s, 1,651 TOC entries; ledger 118 `118_fixtures_unconfirmed_participants.sql`; seasons 130 (max 2026),
0 rows for 2027; clubs and organisations at 2026 = the 18 ids; fixtures 2027 218; matches 2027 0; import_batches 126. The database was
dropped, the cluster stopped, port 55493 closed; DEV services unchanged before and after (afldb.service and postgresql@16-main.service,
same MainPIDs). The sealed-evidence assembly half (`gap029-assemble-restore-evidence.ts`, which needs a genuine capture directory and
target file) is not re-run here: it was exercised end to end in the 21 Dec simulation and runs for real on 23 Dec.

Host facts (`outputs/dev-host-probe.txt`): node v22.23.2 at the path the restore scripts pin; PostgreSQL 16.16 binaries; `/mnt/ssd`
456 G free; no listener on 55490–55499 before or after; R present in the DEV clone.

## 4. Differences from the recorded assumptions

| Difference | Implication |
|---|---|
| **The workstation now has Node** (v26.13.1). Revision 2 said it had none, so it chose the production-host route | The workstation runner route (`gap029-stage.ts`, the route of the genuine S1–S4 and I336 production runs in November) is available again: packed, loaded and unit-tested under node 26 (125 passed, 27 POSIX-only skipped), reaching both hosts with the Windows OpenSSH agent. **Not exercised end to end on node 26** (the November runs used the workstation's node of the time, version not recorded here; the 21 Dec simulation ran the runner on streamanator under node 22). The route is the owner's choice before the sitting (packet §4 row 2a) |
| **The serving checkout `/home/arm/projects/afldb` is at `17822b29`, not R** | G0 and step 9 run from it (R8 §4). `season-opening-check.ts` is byte-identical to R's. `revalidate-season.ts` differs (`20ee3b45…`): the `17822b29` copy adds the opt-in `--checkout-env` flag, and its library adds the ISSUE-376 player-path option. For `--season 2027` the request body is byte-identical (`{ season }`) and R's route returns a worker id, so step 9 is unchanged. The nightly settle also runs from this checkout; its `settle-afl-api.ts` equals R's. `prep` compares only the package files, which are equal. No I350-surface pin at R differs |
| The installed off-host pull records `VERIFIED`, not the r10 kit's `RECEIPT` wording | none for I350: the dump was checked against its sidecar and that record |
| The R tarball is made on Windows; GNU tar prints "Ignoring unknown extended header keyword 'SCHILY.fflags'" when extracting | warnings only: the extracted checkouts are clean at R (also the case for the November production tarballs) |

## 5. Operational chain (status for 23 Dec)

| Link | Status | Basis |
|---|---|---|
| Production-host runner (`prod-stage.sh` at R) | ready to be pinned: `7d92042f` serving; no ops directory for R yet (`prep` makes it); node/psql/python/tsx present; package files equal | §2; I336 production 12 Nov; 21 Dec simulation |
| Workstation orchestration (`gap029-stage.ts`) | available (node 26); tarball packed; runner checkout `D:\tmp\i350-20261223\runner\cand` (clean at R, from the same tarball); both hosts reachable | §4; `outputs/workstation-runner.txt` |
| DEV restore workspace | **ready** at R: `/mnt/ssd/afldb-i350-20261223/rw`, port 55493 | §3 |
| Backup transfer and verification | runner: hash-verified scp prod → workstation → streamanator and back (simulated 21 Dec); transport reaches both hosts today | 21 Dec simulation S; §2 |
| Exact revision and migration checks | `prep` (tarball sha, HEAD = R, clean, package files), `preflight` (identity, ledger 118, extensions, actor), capture check and restore ledger prefix | code at R; all inputs read today as expected |
| Plan generation | `plan`: capture, target and evidence checks, read-only plan, manifest, post-plan BASELINE | 21 Dec simulation; unit tests |
| Owner approval mechanism | `approve`: statement names D-350-1, full digest, full revision; future `--not-before` admitted; 24 h and capture + 23 h 40 min caps | unit tests; simulation N1–N4 |
| Application and acceptance | `apply` (one detached run, lock first), `report`, `state`, `accept` | 21 Dec simulation |
| G0 verification | `season-opening-check.ts` from the serving checkout (identical to R's) plus a fresh liveness reading (`scripts/g0b-liveness.sh`) | rehearsals; method run today |
| G0c verification | `scripts/g0c-prod-readonly.sh` (one read-only session on 24 Dec) plus the hourly check on streamanator | prepared; not yet run against production |
| Recovery and reversal | `reverse-opening.sql` as `afldb_owner` (`AFLDB_OWNER_DATABASE_URL` present); id lists equal the live ids; rehearsed 21 Dec | §2; evidence R |

## 6. Retained

Until G0c has completed and the owner authorises cleanup: the worktree `D:\dev\afldb-issue-350` (branch
`claude/issue-350-early-opening`, `node_modules` junction to `D:\dev\afldb\node_modules`), the workstation folder
`D:\tmp\i350-20261223` (tarball, runner checkout, scratch), and the streamanator workspace `/mnt/ssd/afldb-i350-20261223`.
Before deleting the worktree, remove its junction with `cmd /c rmdir` first.
