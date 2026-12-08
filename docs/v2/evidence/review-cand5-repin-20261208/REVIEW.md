# Independent review: CAND5 code delta, successor re-pin, ISSUE-387 installer

## 1. Header

- Reviewer: Claude Fable 5.2 (`claude-fable-5-2`), main session acting as `afldb-reviewer`. No subagent was spawned.
- Date: 8 Dec 2026 (AEDT). The clock time was not captured: no clock command was in the authorised set.
- Read-only. The only file written is this one. No test, script, npm, SQL, SSH, `wsl` or `lxc` command was run.
- Revisions:
  - Part A: `0ace82f682795985b17542363b7c396896c4af7b` (tag `afldb-gate-reviewed`, peeled) to `24a21815706dbff29991bb2bdd32cab253f498db`.
  - Part B: scripts `3ba4f3eac1373cfbc518ba3af644bb8da317d19f` to `95cb6bb4980220eac8acb96ddd3c1df6d6e04a6e`. The `scripts/` and
    `rehearsal/` trees are identical at `95cb6bb4`, `d78cd80f`, `1b0b473d` and `HEAD` `95617b27` (trees `bd23cb8b`, `d13aae4c`).
    `RUNBOOK.md` and `PINS.md` were read at `HEAD` (blobs `5395ea88`, `1e4a3f2f`; same at `d78cd80f` and `1b0b473d`).
  - Part C: `docs/v2/evidence/owner-packet-20261208/i387-install.sh` (blob `8ed07402`, sha256 `112d65c2…`), the gate
    `docs/v2/evidence/closeout-20261208/i387/install-gate.sh`, `deploy/afldb-settle-check.sh` at `c9edcd15` (blob `ae834d1f`).
- Commands: `git rev-parse`, `git merge-base`, `git diff` (`--stat`, `--numstat`, `--raw`, `--name-status`, per path), `git show <rev>:<path>`,
  `git grep <rev>`, `git ls-tree`, `git cat-file blob`, `git log --oneline`, `sha256sum`; native Read, Grep and Glob.

**Coverage limits, stated first.** For the Part B scripts other than `r1-m119-migrate.sh`, and for the six changed harnesses, I read
every changed non-comment line of the re-pin diff, not each whole file; comment-only changes were not read. Unchanged code in those
files rests on the earlier reviews of `3ba4f3ea`. Part A's 29 test files were checked structurally, with six read in detail.
Section 3 gives the depth per file.

## 2. Findings

### Part A

PART A VERDICT: PASS

No CRIT, HIGH or MED finding. Line numbers marked ≈ are counted from the diff and may be off by a few lines.

| ID | Grade | Location | Defect, scenario, fix plan |
|---|---|---|---|
| A-01 | LOW | `src/lib/ingest/resolve-names.ts` ≈:143-170 (`findMatchForRound`, `hasOpeningRound`) | **Defect:** from 2024 the N+1 rule applies only when round `1` has fewer matches than round `2`. While round 2 is only partly loaded (fewer matches than the Opening Round), the test is false and the code falls back to the exact round. **Scenario:** in a live season, an admin links a first-kick-goal row with source round 1 on `/admin/player-links` after one round-2 match is loaded; a player who also played the Opening Round gets the Opening Round game as `match_id`, others get NULL. It persists until the next link or reload of that row. **Plan:** for seasons from `OPENING_ROUND_FIRST_SEASON`, decide the shape from a fact that does not depend on load progress (for example a tracked per-season flag), or refuse to derive while round 2 is incomplete. |
| A-02 | LOW | `deploy/afldb-settle-check.sh:50-59`, `:69`, `:75-77` | **Defect:** `settle-catchup-pull.alarmed` is written but never cleared when the pull is fresh again, and it is written even when `AFLDB_ALARM_CMD` is unset (`alarm` returns 0 at :69). **Scenario 1:** the key `none` is alarmed once (pull log empty or rotated); good pulls follow; a later rotation plus failing pulls gives `none` again, which equals the marker, so no alarm is raised. **Scenario 2:** with `AFLDB_ALARM_CMD` missing from the crontab line, a stale pull is logged once (exit 3) and every later hour exits 0. **Plan:** remove the marker whenever the pull is not stale; write it only when the alarm command delivered. |
| A-03 | INFO | `deploy/afldb-isr-prune.sh:73`, `:175` | `"${mode_args[@]}"` with an empty array under `set -u` fails on bash older than 4.4. Not a defect on a current host; note it in the install kit. |
| A-04 | INFO | `tools/migration/import_awards.py` ≈:868 | The docstring still says the winners are "scoped to the 19 `bf-*` awards"; the code and the other comments say 20. Wording only. |
| A-05 | INFO | `tests/prune-not-found.test.ts`, `tests/afl-api-ingestion-safety.test.ts` | The ISSUE-357 and ISSUE-387 shell suites are `describe.skipIf(!linux)`; several cases also skip as root. A Windows run proves nothing about them. Not a weakening: the conditions are platform facts. |
| A-06 | INFO | `src/lib/ingest/resolve-names.ts` header; `tests/v2-module-boundaries.test.ts` comment | Both say the resolvers "moved verbatim". `resolveClub` and `resolvePlayer` did. `findMatchForRound` changed behaviour for 2024 onward (documented in its own comment and tested). Wording only. |

Checked and found sound:

- `119_draftguru_gate_app_read.sql`: two `afldb_meta.grant_app_read()` calls. The function (039:97-116) raises on a missing table, inserts
  `ON CONFLICT DO NOTHING` and grants `SELECT` only. Re-run safe. No write privilege and no other role changes. It is the only path under
  `src/db/migrations`, `package.json`, `package-lock.json`, `next.config.ts`, `deploy/afldb.service` and `deploy/afldb.service.d` that changes `7d92042f..24a21815`.
- SQL: every new value is a bound parameter. The one `sql.unsafe` (`grid-solver.ts`, `isDraftSelection`) takes a code-supplied alias.
  `draft_kind` is `text` (006:15), so `= ANY(${[...DRAFTED_KINDS]})` binds a text array.
- NULL versus zero: `hiddenByDefault` is `COALESCE(per.reported_games = 0 AND …, FALSE)`, so a NULL `reported_games` stays visible.
  `aflDbRoundAside` returns null without a linked home-and-away match. The four first-kick-goal queries already join `matches m`.
- Club identity: the Bears award resolves its club through `clubs.resolve(d.club, d.last_season)` with `last_season` 1996; the re-key tool
  inserts with the `brisbane-bears` club id and refuses if the stored definition disagrees. The DraftGuru era rule resolves 1996 only by
  exact reload key and halts on any uncovered row.
- `rekey_brisbane_bears_bf.py` and `repair_brisbane_clubs.py`: database name asserted before any read; read-only pre-check; locked
  re-check; row-count checks on every update; post-state check inside the transaction; DSN from the environment, never printed.
  The override key the repair tests (`source_id|url|year|kind`, key `club_slug`) matches `sourcePickEntityKey` (`admin-draft.ts:197-201`, :730-735).
- `prune-not-found.sh`: prefix directories are opened and entered by descriptor, the physical path is compared, every operand is `./name`,
  and listing completes before the first delete. The `rm` targets cannot leave the validated directory.
- Tests: no assertion was removed without a stricter or updated replacement. The two `bridge_import_gate.py` hash pins moved to
  `c61eb5fb…`, which is the sha256 of the blob at `24a21815`. The v3-r20261206 test bridge hashes to its pinned `94231b40…`.
- `data/`: the two bridge JSON files hold `bridges[]` (3,562 pairs of an AFL Tables profile path and a DraftGuru player URL), `withheld[]`
  (1,495 URL and reason pairs) and count and provenance fields. A pattern scan for DSNs, passwords, tokens, e-mail addresses, phone and
  birth-date fields found 0 matches. The three CSV changes are the 11 re-keyed Bears rows, one new definition and six profile paths.

### Part B

PART B VERDICT: PASS

No CRIT, HIGH or MED finding. Depth per file is in section 3.

| ID | Grade | Location | Defect, scenario, fix plan |
|---|---|---|---|
| B-01 | LOW | `scripts/r1-m119-migrate.sh:296-298`; contract `RUNBOOK.md:10`, `:173-175`; script header `:11` | **Defect:** `verify` mode calls `m119_state` with no `r1_sitting_date` check. The RUNBOOK and the script header say each mode STOPs on PENDING before any production read. **Scenario:** on the undated packet, `… bash -s -- verify` on production opens a read-only connection as `afldb_backup` and prints the state. Read-only, and it needs a deliberate operator command. **Plan:** either gate `verify` on the sitting date, or correct both texts to say `verify` is an ungated read-only mode. |
| B-02 | LOW | `scripts/r1-m119-migrate.sh:221-227` (`m119_fresh`) | **Defect:** `apply` accepts any directory whose last component matches `afldb-r1-m119-pre-<UTC>`. It is not required to sit under `/home/arm/backups`, the file named in `SHA256SUMS` is not required to be `afldb_prod-*.dump`, and `pg_restore --list` is not repeated. **Scenario:** a mistyped or hand-made directory holding any one file, a matching checksum line and the current ledger digest passes as "this row's backup". **Plan:** require the parent to be the backup root, the one entry to match `$M_DB-*.dump`, and repeat the table-of-contents check. |
| B-03 | LOW | `RUNBOOK.md:215` against `:240-241` | Row 4 names the baseline file `r1-rawhead-baseline-a21eeb05-<SITTING_DATE>.json`; §4a names `…-24a21815-…`. The script writes `/home/arm/r1-rawhead-baseline-24a21815-$SITTING_DATE.json` (`scripts/r1-rawhead.sh:200`), so row 4 is stale. **Scenario:** an operator looking for the file row 4 names does not find it. **Plan:** correct row 4. |
| B-04 | LOW | `rehearsal/m119/m119-host.sh:84`, `:90` | **Defect:** "the runner itself refuses" is asserted as `test "$RC" != 0` only. **Scenario:** a broken `mig` helper (it exits 9 when the DSN check fails, :62) passes both assertions without the runner ever running. The next line (`st 118`) cannot tell the difference. **Plan:** also match the runner's own refusal text. |
| B-05 | INFO | `rehearsal/m119/m119-host.sh:12-14`, `:55-56` | The harness sources the functions with `R1_LIB_ONLY=1`. `main()` of `r1-m119-migrate.sh` (the order sitting date, lease, clean CAND, pinned bytes at :283-295, and the host guard at :278) never runs here. The order is covered only by text-order assertions in `rehearse-d4.sh` ("the sitting-date check precedes the lease", "r1_at_cand precedes m119_bytes", the hook line), and the lease block by the byte-identity checks. No harness runs `main()` of this script against a database. |
| B-08 | INFO | `rehearsal/rehearse-d4.sh` (closing NOTE line) | The harness states that the R6 gates are not amended for `24a21815` and that R6's `a2-core.sh` still asserts ledger 118. R6 is outside this release, so this is consistent with the scope; R6 cannot follow this release until it is amended. |
| B-06 | INFO | `scripts/r1-m119-migrate.sh:188-200`; `rehearsal/m119/m119-host.sh:87-91` | Row 5a STOPs if `origin/main` holds a migration the CAND checkout lacks. Today `git diff --name-status 24a21815 HEAD -- src/db/migrations` is empty. A migration merged to `main` before the sitting blocks row 5a after P2 has already moved the checkout. A live dependency for the owner to know. |
| B-07 | INFO | `PINS.md:22-27`, `:51-94` | Sections 1 to 2a still present the `a21eeb05` values as the current "Roles" and tables; only the opening paragraph and §2b say `24a21815`. Correct, but easy to misread. |

Pins re-derived from Git objects (first 16 hex compared; each equals the script literal and PINS §2b):

| Pin | Re-derived | Result |
|---|---|---|
| CAND, `R1_TOOLS_REV` | `24a21815706dbff29991bb2bdd32cab253f498db` in P2, P3, P3b, P4, ready, m119, P5 and rollback | match |
| `scripts/SHA256SUMS` at `95cb6bb4` | `71bac8c48c6d13ae8cef99ac7f67800e01e1f35cac3644d057f5b5ccb6d74392`; all 14 member hashes recomputed | match |
| `DELTA` | `c3b3a9393c137ac6…`, 2959 lines | match |
| `DELTA_EXEC` | `ef58ae59d0c4b702…` | match |
| `NEW_DELTA` | `04ef00d068c41ab7…`, 69 lines | match |
| `TREE_APP_DEV` at CAND | `9e24b7b2fb5689cb…` | match |
| `MIG_SHA` = `M119_SHA` | `506dc73e61362ec5…` | match |
| `SUP_NEW`, `LOCK_SHA` | `4e8ea9b5be9cda02…`, `984b44221f8f7256…` | match |
| Class change | exactly `A src/db/migrations/119_draftguru_gate_app_read.sql` | match |
| Ancestry | `a21eeb05` ⊂ CAND ⊂ `HEAD`; `95cb6bb4` ⊂ `HEAD` | holds |

Harness assertions judged on their text: the rollback case first runs without `--accept-schema-ahead` and requires the refusal text and
unchanged links, then with it; the `NEW_ID` and rollback patterns are tested against the superseded `a21eeb05c18f-`, DEV and PREP
prefixes; the approval check refuses the `a21eeb05`-era sentence without the migration clause; `printed-check.sh` requires row 5a's two
printed commands to send exactly `r1-m119-migrate.sh` at SREV4 and to be refused without `SUCC4`; `succ4-block-test.sh` moved from
fourteen to fifteen entries. Each would fail on the defect it names. The weak ones are B-04 and the text-order checks in B-05.
`deploy/release.mjs` at CAND does implement `--accept-schema-ahead`. A DSN without an explicit port gives `user@host:/db` both in
`M_SAFE` (m119 `:136`) and in the runner's `safeTarget()` (`migrate.ts:174-181`), so the status comparison holds either way.

Not re-derived: `TREE_APP` (`a8c3623f…`), `TREE_APP_DEV` at `0fed73d1`, PREP (class L), the seven bound-tool sha256 values of PINS §2a.

Invariants against the script text:

| Invariant | Evidence | Result |
|---|---|---|
| Pinned to `24a21815` exactly | P2 `git merge --ff-only "$CAND"` then `r1_at_cand`; P4 `:214`, `:223`; `NEW_ID` must match `^24a21815706d-` | holds |
| P2 refuses any change outside the basis except migration 119 | whole raw delta pinned; class list must equal `A<TAB>$MIG`; blob sha pinned | holds |
| 119 only inside the hold, after a fresh verified backup, from exactly 118; re-run safe | m119 `:283-294`, `:231-232`, `:243`; backup mode at 119 prints `ALREADY APPLIED`; apply at 119 STOPs | holds (B-02 on "verified") |
| P4 promotes only at 119 and refuses after the cutoff | P4 `:224`, `:226`, and `--not-after` on host-gate and promote | holds |
| Rollback to `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, accepting 119 | rollback `:159`, `:167`, `:171` | holds |
| No DSN or secret printed or in argv | m119: DSN parsed by builtins, passed to `psql` as `PG*` and to the runner as an environment variable; the runner prints `safeTarget()` only; `backup.sh` moves the password to `PGPASSWORD` | holds for the files read |
| UNDATED | `SITTING_DATE='PENDING'` in P1, P2, P3, rawhead, m119; `CUTOFF_LOCAL` and `RESTART_BY_LOCAL` `'PENDING'` in P4; `r1-ready.sh:67`, `:74`, `:143` | holds, except B-01 (`verify`). `r1-ready.sh` now also requires the literal in `r1-m119-migrate.sh` and an approval sentence naming migration 119 |
| R6, reboot, 383/384 outside | no reviewed script touches them; RUNBOOK §6 excludes them | holds for the files read |

### Part C

PART C VERDICT: PASS

| ID | Grade | Location | Defect, scenario, fix plan |
|---|---|---|---|
| C-01 | MED | `i387-install.sh:29-30`, `:35-39` | **Defect:** the backup copy is not checked. `cp -p` at :29 has no status test, and :30 only prints PASS when the hash matches; on a mismatch the script continues. The rollback at :39 copies that unverified file back and never compares the result with `OLD_SHA`. **Scenario:** `/home/arm/afldb-ops/state` is full or unwritable. The copy fails or is truncated. Step 2's `cp` truncates the installed script and fails; verification fails; the "rollback" restores an empty or partial file and exits 5. Cron then runs an empty script hourly, which exits 0: the settle monitor is silently dead, the exact failure ISSUE-387 exists to detect. **Plan:** STOP unless the copy's sha256 equals `OLD_SHA`; install by writing a temp file in the same directory and renaming it; after any rollback require `OLD_SHA` and STOP loudly otherwise. |
| C-02 | LOW | `i387-install.sh:28-29`, `:33`; `install-gate.sh:24` | The `.pre-387` copy is made before the minute check. **Scenario:** the gate passes at :14:58 and step 2 runs at :15:00: exit 4 with the copy left behind. Every re-run then fails gate G1 ("pre-387 copy present") and step 1 (:28), until someone removes the copy by hand. Fail-closed. **Plan:** check the minute before step 1, or accept an existing copy whose sha256 is `OLD_SHA`. |
| C-03 | LOW | `i387-install.sh:41`, `:50` | The crontab check prints PASS or nothing; a changed cron line does not STOP. The deliberate test's exit is printed ("want 1") but not enforced, and no rollback follows a wrong exit. **Plan:** STOP on a crontab mismatch; on an exit other than 1, say so and name the rollback command. |
| C-04 | LOW | `i387-install.sh:44-49` | `mkdir`, the stub write and the seed log are unchecked (`set -u` only). **Scenario:** `/mnt/ssd/afldb/workspaces` is not writable. No stub exists, so `PATH` finds the real `ssh` and the test makes one real forced-command connection to production; the header's "no production contact" does not hold. Nothing is written to the live state, because `AFLDB_OPS_STATE` still names the missing temp directory. **Plan:** STOP unless the temp directory, the stub and the seed line exist. |
| C-05 | LOW | `i387-install.sh:11` | `GATE_SHA` comes from the environment, so the gate pin is whatever the operator types. The reviewed value is `50f27a21b215d36ad973ec0248c4e14d2140b52c7648b8a3635d2a1adc96d6fc` (`i387/SHA256SUMS`; recomputed, matches the file). **Plan:** make it a literal like the other two. |
| C-06 | INFO | `i387-install.sh:7-21` | The gate's exit status is ignored; only the exact line `VERDICT GO` counts (`grep -qx`). The gate prints that line only with `go=1` (`install-gate.sh:57`), so the effect is the same. |

Checked and found sound:

- Hash pins: `NEW_SHA` `8e3afb35…54c56` is the sha256 of `deploy/afldb-settle-check.sh` at `c9edcd15` (the same blob at `24a21815` and `HEAD`).
  `OLD_SHA` `c6467ff4…4896` is the sha256 of `docs/v2/evidence/backlog-20261121/kits/afldb-settle-check.sh`.
- Gate: an exact `VERDICT GO` line is required, and anything else exits 10 before any change.
- The :15–:19 exclusion is tested immediately before the copy, in local time, which is the clock cron uses for `17 * * * *`.
- Deliberate test: `AFLDB_OPS_STATE` moves every file the script writes (`settle-check.log`, `settle-catchup.log`, `alarms.log`,
  `settle-catchup-pull.alarmed`) into the temp state; the pull log default follows it. The script never touches the crontab.
- Output: hashes of the live files and of the crontab, the gate's lines (status lines, a dump name with 12 hex of its hash) and the temp
  logs. No key, DSN or crontab text is printed.
- A-02 applies to the script being installed.

## 3. Coverage

### Part A (69 files)

| Files | Depth |
|---|---|
| `src/app/admin/player-links/page.tsx`, `src/app/players/[slug]/page.tsx`, `src/app/records/first-kick-goal/page.tsx`, `src/db/migrations/119_draftguru_gate_app_read.sql`, `src/db/queries/{admin-draft,awards,grid-solver,player-achievements,player-links}.ts`, `src/lib/{draft-categories,format}.ts`, `src/lib/ingest/{datasets,resolve-names}.ts`, `src/search/grid-solver-spec.ts` (14) | full (every changed line; context read where a join, column or privilege was in question) |
| `tools/db/{promotion-check,rebuild-test}.ts`, `tools/maintenance/prune-not-found.sh`, `tools/records/{first-kick-goal-source,import-first-kick-goal}.ts`, `tools/migration/{club_best_and_fairest,common,import_awards,player_identity}.py`, `tools/rebuild/draftguru/{bridge_import_gate,import_draftguru}.py`, `draftguru-contract.json` (12) | full (every changed line) |
| `tools/migration/rekey_brisbane_bears_bf.py`, `tools/rebuild/draftguru/repair_brisbane_clubs.py` (2, new) | full (whole file) |
| `deploy/afldb-disk-check.sh`, `afldb-disk-status.sh`, `afldb-isr-prune.sh`, `afldb-isr-prune.service`, `afldb-isr-prune.service.d/phase-b-delete.conf`, `afldb-isr-prune.timer`, `afldb-settle-check.sh` (7, new) | full (whole file) |
| `data/awards/*.csv` (3) | full (every changed line) |
| `data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_{dev,test}.json` (2) | structural, as instructed: head, key census, pattern scan, the test file's pinned hash |
| `tests/player-link-mutations.test.ts`, `tests/integration/privileges.test.ts`, `tests/v2-module-boundaries.test.ts`, `tests/gap029-rookie-selections.test.ts`, `tests/v2-season-seal.test.ts`, `tests/gridley-corpus-support.ts` (6) | targeted: the changed hunks read |
| the other 23 test files | structural: every removed line listed and compared with its replacement; every added `skip`/`skipIf` listed. Added assertions were not read one by one (context limit) |

### Part B

| Files | Depth |
|---|---|
| `scripts/r1-m119-migrate.sh` (new) | full (whole file), checked against `tools/db/migrate.ts`, `migration-safety.ts` and `tools/maintenance/backup.sh` at CAND |
| `scripts/SHA256SUMS` | full; every hash recomputed |
| `RUNBOOK.md`, `PINS.md` | full |
| `scripts/r1-p2-ff.sh` | `p2_checks` (:40-57, :66-100) and `main` (:192-207) read; the rest of its diff not read line by line |
| `scripts/r1-p4-gate-promote.sh` | every changed non-comment line, plus `main` (:208-246). The 119-state block is byte-identical to the one in `r1-m119-migrate.sh` (sha256 `fe434331…`, computed by me) |
| `scripts/r1-p1-precheck.sh`, `r1-p3-build.sh`, `r1-p3b-build-check.sh`, `r1-p5-accept.sh`, `r1-p6-observe.sh`, `r1-rawhead.sh`, `r1-ready.sh`, `r1-rollback.sh` | every changed non-comment line of the diff; unchanged code not re-read |
| `scripts/r1-s9-public-smoke.sh`, `r1-browser.cjs` | comment-only changes (no executable line changed); comments not read |
| `scripts/r1-next-morning.sh` | not in the diff (unchanged); hash recomputed only |
| lease block in P2, P3, P4, P5, m119 | byte-identical in all five (sha256 `44216fe9…`, computed by me) |
| `rehearsal/m119/m119-host.sh`, `m119-run.sh` (new) | full |
| `rehearsal/printed-check.sh`, `succ4-block-test.sh`, `rehearse-d4-run.sh`, `phase4/d4p4-run.sh`, `phase4/d4p4-scen.sh` | every changed non-comment line of the diff |
| `rehearsal/rehearse-d4.sh` | added non-comment lines only (removed lines and unchanged helpers such as `before`, `patok`, `guard` not read) |
| `evidence/m119/cand5-m119-{1,2}-run.txt` | a few lines read, to confirm how the backup step obtained its DSN; not graded |
| other `evidence/`, `DATED.diff`, `SITTING-20261202.md`, `REPIN.diff` | not read |

## 4. What could not be verified by reading alone

- Any behaviour on a real database: that production is exactly the "118 state" (55 registered tables, no `SELECT` on the two tables), that
  `afldb_backup` can read `afldb_meta.schema_migrations`, and that no trigger or seal refuses the re-key and repair tools' updates.
- The production `.env`: that `AFLDB_OWNER_DATABASE_URL` and `AFLDB_BACKUP_DATABASE_URL` have the form `m119_dsn` accepts (:128).
- That no public query exposes `player_link_resolutions.note` or `data_overrides` now that `afldb_app` may read them. I did not search the
  application for readers; migration 119's header says none of the serving code needs them.
- postgres.js behaviour for the new array parameter and the `UNION` boolean column; the integration tests cover both, and I did not run them.
- systemd and host facts: the web service's working directory, bash version, `flock`, D-Bus access under the unit's hardening.
- `/home/arm/afldb-ops/alarm-email.sh` is not in the repository, so whether the deliberate test's alarm command writes to a live log is unknown.
- The streamanator crontab text, time zone and the real `offhost-pull.log` format beyond the one `END` line at `afldb-offhost-pull-daily.sh:85`.
- The evidence run files are the producer's claims; none was used as proof.

## 5. Result

Three parts pass on the definition given (no open CRIT or HIGH). One MED is open (C-01). The depth limits are in sections 1 and 3.

OVERALL: PASS
