# AFLDB development cycle, 24 December 2026 (c24): report

Owner-authorised cycle under the owner's 24 Dec instruction (§1–§18) and the owner's 24 Dec continuation instruction (the
DEV deployment, once its prerequisites were satisfied, expected at `035bc2ad`). **Production was not contacted by
anyone.** CAND-M `3439bb3f` (the ISSUE-351 release candidate) is unchanged and frozen; nothing merged this cycle is in it.
No owner decision is recorded as made, except where the 24 Dec instruction itself makes it: OD-R1, the A′ correction, for
remediation and qualification only (§3: "This approval is for remediation and qualification only."); the ISSUE-362
preventive controls (§4: "I authorise implementation of preventive controls to stop further inappropriate evidence
entering Git."); the ISSUE-427 correction (§5); D-411-5, explicit postponed fixtures (§6); the ISSUE-406 scoped clarity
improvements (§7); the ISSUE-426 adjudication workflow (§11); and one consolidated DEV deployment (§15). The instruction
also says "I have not accepted the existing backup independence risk." and "I have not authorised purchasing a VPS." (§9).
**OD-12 is not accepted.** Sources: the stream returns and reviews under the coordinator's cycle directory and its
CYCLE-RECORD, checked against the merged repository.

## 1. Executive summary

- **Ten PRs**, each independently reviewed and merged at its pinned, reviewed head (§3): #125 (open issues), #126
  (ISSUE-351 C8 r2 fix A′), #127 (D-R2 runbooks and ISSUE-352 L-6), #128 (ISSUE-427), #129 (ISSUE-411 D-411-5), #130
  (reboot-aware host gate, ISSUE-428), #131 (ISSUE-362 evidence check), #132 (ISSUE-425 (b)), #133 (ISSUE-426) and #134
  (ISSUE-406). Final code SHA `035bc2ad`; the records PR (`claude/c24-records`) merges on top of it.
- **No migration merged.** `main` still ends at 120. The provisional 121 (`claude/c24-425`, `f8290d19`) and 122
  (`claude/c24-426-schema`, `f90f591c`, BLOCKED by review RJ HIGH-1) are preserved on unmerged branches and must not merge
  before the CAND-M release (ISSUE-351 B21).
- **ISSUE-351:** fix A′ for RUNBOOK row 5a is implemented in the undated C8 r2 and qualified on isolated copies (m119 180 / 0,
  printed-check 78 / 0, succ4 13 / 13). The release is still blocked on the owner's endpoint decision and purchase
  (OD-1 / D-R2), and **the ISSUE-410 deadline (CAND-M serving before 11:00 AEDT Fri 1 Jan 2027) will almost certainly be
  missed** (OD-11, §12).
- **ISSUE-427 RESOLVED:** `accepted AS MATERIALIZED`; the real unbridged import on a DEV-shaped copy went from 1,543 s to
  42 s (§10).
- **ISSUE-411 RESOLVED:** explicit Postponed, Cancelled and Rescheduled fixtures, Rescheduled only on evidence (D-411-5); DEV
  smoke PASS after the deploy (§4.5). Its cross-round binding gap became ISSUE-429.
- **ISSUE-406:** every measured AA text, field and focus failure fixed in all four designs; stays open for the owner's
  residual decisions (§8).
- **ISSUE-362:** a sensitive-evidence check (`npm run evidence:check`) and its gates merged as prevention; the existing
  exposure is inventoried and a decision table written; nothing is approved beyond the preventive controls, and the issue
  stays OPEN (§11, §14).
- **Consolidated validation (stream V): PASS at `035bc2ad`** in two phases (§7).
- **DEV deployed once** to `035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA` (rollback `1dd263245056-vjr5_HaCN44E-TEZNYNLH`; ledger
  120 → 120). All after checks PASS; two items are UNVERIFIED by constraint, not failures (§5).
- **New issues 428 and 429** (§15). Open issues: 19 → 19 (+428 +429 −427 −411) (§16).

## 2. Main and DEV revisions

| | Start | End |
|---|---|---|
| `origin/main` | `4930000b` (PR #124) | `035bc2ad` (PR #134; the records PR merges on top of it) |
| DEV release | `1dd263245056-vjr5_HaCN44E-TEZNYNLH` (Classic) | `035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA` (Classic); rollback (previous) `1dd263245056-vjr5_HaCN44E-TEZNYNLH` |
| DEV migration ledger | 120 | 120 (the deploy was 120 → 120; no migration applied) |
| CAND-M | `3439bb3f` | `3439bb3f` (frozen; unchanged) |

## 3. PRs and merge commits

Pinned head = the merge's second parent (`git log --first-parent origin/main` since `4930000b`).

| PR | Stream | Scope | Pinned head | Merge | Review (final) |
|---|---|---|---|---|---|
| #125 | O | Open issues: status and owner-run packets (419 DEV first use, 409 option (a), 405 A1 card, 384, 357, 367/376 post-release card); records only | `a2d35022` | `1c9dc445` | RO: round 1 MERGE-WITH-FIXES (0 CRIT/HIGH, 3 MED, 4 LOW), round 2 MERGE (1 optional LOW, applied in the records PR) |
| #126 | R | ISSUE-351 C8 r2 fix A′ for row 5a; release readiness | `4d6a8a34` | `78fd94aa` | RR (internal, not Astra): round 1 MERGE-WITH-FIXES (0 CRIT/HIGH, 2 MED, 3 LOW), round 2 MERGE (0 findings) |
| #127 | K | ISSUE-351 D-R2 re-check and endpoint runbooks A/B/C; ISSUE-352 L-6 receipt alarm, L-7 | `37bf4908` | `e3372e94` | RK: round 1 MERGE-WITH-FIXES (0 CRIT/HIGH, 2 MED, 5 LOW), round 2 MERGE (0 findings) |
| #128 | G | ISSUE-427 `accepted AS MATERIALIZED` | `f4f6326b` | `03c8cca9` | RG: MERGE (0 CRIT/HIGH/MED, 3 LOW; wording applied in the records) |
| #129 | F | ISSUE-411 D-411-5 explicit postponed and rescheduled fixtures | `8bb0d84d` | `7ad54400` | RF: MERGE-WITH-FIXES (0 CRIT/HIGH, 1 MED, 4 LOW, 6 INFO); the code merged unchanged, the fixes are ledger text (applied) |
| #130 | H | Reboot-aware release host gate; prepared DEV host policy (ISSUE-428) | `d6cbd8c2` | `a49341ef` | RH: round 1 MERGE-WITH-FIXES (0 CRIT/HIGH, 1 MED, 7 LOW), round 2 MERGE (0 findings) |
| #131 | P | ISSUE-362 sensitive-evidence check, baseline and gates | `76c61df0` | `c7bf7c77` | RP: round 1 MERGE-WITH-FIXES (0 CRIT, 3 HIGH, 8 MED, 6 LOW), round 2 MERGE-WITH-FIXES (1 MED, 3 LOW), round 3 MERGE (1 MED, a false positive on `claude/c24-426` handled by the rebuilt 426b; 2 LOW) |
| #132 | N | ISSUE-425 (b): the ISSUE-419 page reads curator decisions on the auth pool (`dd75fda9` = the reviewed `69aac8b9` patch, coordinator diff-verified) | `dd75fda9` | `78b9ee1f` | RN: `69aac8b9` MERGE as a cherry-pick (no finding); the schema branch HOLD, later MERGE-WITH-FIXES (F1 MED, F2–F5 LOW, fixed at `f8290d19`) |
| #133 | J | ISSUE-426: writer evidence, stable open rows, latest-resolution hold, true residual-loss remedy, read-only page view (`claude/c24-426b`) | `3efe7d9a` | `8ed6dc2b` | RJ: round 1 (a) `claude/c24-426` MERGE-WITH-FIXES (2 MED, 6 LOW), (b) `claude/c24-426-schema` BLOCK (HIGH-1); round 2 on 426b MERGE (0 findings, 3 INFO) |
| #134 | A | ISSUE-406 AA text, field and focus fixes in four designs | `c823558f` | `035bc2ad` | RA: MERGE (0 CRIT/HIGH/MED, 4 LOW RA24-01..04 as 406 follow-ups, 7 INFO) |
| #135 | L | Records: this report and the ledger (`issues.md`, `IssuesIndex.md`, `CHANGELOG.md`), the 362 decision table, the 351 readiness B21/B22, the 419 packet `REV`, the DEV fixture captures | `claude/c24-records` (head at merge) | the next `main` merge | RL: MERGE-WITH-FIXES (0 CRIT/HIGH, 1 MED RL-M1: the phase 2 DB-free totals had shown 0 failed; 4 LOW), all five applied before merge |

## 4. Per-issue outcomes (owner instruction §3–§12)

### 4.1 ISSUE-351: open (Medium) (§3, §9)
- **OD-R1 recorded** as the instruction gives it (remediation and qualification only, not release approval).
- **Fix A′ (C8 r2, undated):** row 5a proves the exact `CAND..PREP` migration delta (only `120_data_issue_adjudications.sql`,
  by blob and sha256) and runs the runner inside an atomic ref bracket (`origin/main` PREP → CAND, PREP held as
  `refs/remotes/r1-hold/prep`, restored before any RESULT; repair of an interrupted bracket; an EXIT trap that survives a
  dead session after review RR M-1). Row 0 gains input 8 `refs`, the read-only pre-freeze ref check. New `SREV4` `b924365b`
  (C8 r1 `659f92e3` superseded; the old `bb6bcb24` intact). Record: [351/README.md](351/README.md),
  [351/INTERACTION.md](351/INTERACTION.md), [351/C8-CHANGE-RECORD.md](351/C8-CHANGE-RECORD.md).
- **Not run (owed at the dated revision):** rehearse-d4 (systemd user units), d4p4 (docker), g0date.
- **D-R2 (stream K):** provider re-check and three endpoint runbooks ([dr2/README.md](dr2/README.md)); no owner decision.
- **New sitting preconditions:** B21 (migration collisions on origin) and B22 (the owner's read-only production reboot
  pre-check). See §12.
- **Readiness:** [351/RELEASE-READINESS.md](351/RELEASE-READINESS.md).

### 4.2 ISSUE-352: open (Medium) (§9)
- **L-6 implemented, tested and merged; not installed anywhere:** `tools/maintenance/offhost-receipt-check.sh` alarms
  STALE (newest RECEIPT older than 26 h), NONE, FUTURE and UNREADABLE (11 cases). Limit (RK M-2): the two alarm routes share
  the relay, and the credential too unless the owner creates a second one.
- **L-7 PASS** on a byte-equal copy of a verified DEV backup, through production's own chain on disposable infrastructure.
- **K-1 (LOW, documentation):** `pg_dump` ignores `--no-owner` for archive formats; two sentences are wrong, nothing is
  broken. Not fixed.

### 4.3 ISSUE-362: open (Low) (§4)
See §11 and §14.

### 4.4 ISSUE-427: RESOLVED (Medium) (§5)
See §10.

### 4.5 ISSUE-411: RESOLVED (Low) (§6)
- **D-411-5 implemented (PR #129; no migration):** an acknowledged POSTPONED stores a `postponed:` marker; a scheduled
  observation stores `rescheduled:` only on evidence (the provider label "Rescheduled Match", a held confirmed start that
  moved, or a postponed row dated again). The public reader returns booleans only, never the reason text. New states
  "Postponed" (Date TBC, Time TBC) and "Rescheduled"; the club filter is unchanged.
- **Investigation:** no feed DEV holds ever carried postponed or cancelled; the only reschedule evidence is the 2025 feed's
  `metadata.prematch_label` on two games moved from the Opening Round.
- **DEV smoke after the deploy: PASS** (§5, §6). The Postponed and Rescheduled labels are UNVERIFIED on DEV, a constraint:
  DEV holds 0 such fixtures; they were proven on staged fixtures in validation phase 2 (§7).
- **Owner follow-ups (open; none blocks the resolution):** D-411-1 (zone source), D-411-7/10/11 (refresh cadence), RF L-1
  (a time-only change marks Rescheduled). Follow-up issue: ISSUE-429.

### 4.6 ISSUE-406: open (Low) (§7)
See §8. Stays open for the owner's decisions on R1/R3/R8 and J1/J2/J4/J7 (none an AA failure), the Windows Firefox 390
eyeball and Safari on real hardware, and the RA24-01..04 follow-ups.

### 4.7 DEV automatic reboots: ISSUE-428 opened (Medium) (§8)
- Three host mechanisms: unattended-upgrades `Automatic-Reboot "true"` at 03:00 (it scheduled the 24 Dec reboot); the
  owner-made 48-hourly `apt-auto-upgrade.timer` (`dist-upgrade`, `NEEDRESTART_MODE=a`: it installed the 23 Dec kernel and
  restarted `afldb` and PostgreSQL on 13 Dec), which corrects the c23b record; and the owner-made
  `apt-auto-reboot-if-required.timer` (the 11 Dec reboot). `systemd-inhibit` would not stop the root paths.
- **Repository gate merged (PR #130):** the release host gate reads logind's scheduled shutdown, the unattended-upgrades
  reboot settings, every `*reboot*`/`*upgrade*` timer, the reboot-required age and the kernel; it refuses a promote with a
  visible reboot or upgrade in the window; rollback never refuses. It ran in this cycle's DEV deploy (HOST GATE PASS).
- **Host change OD-H1: prepared, NOT installed** ([reboot/PROPOSED-HOST-CHANGE.md](reboot/PROPOSED-HOST-CHANGE.md)).
- Production's reboot configuration was not read (last 14 Nov); that is ISSUE-351 B22.

### 4.8 ISSUE-425: open (Low) (§10)
- No `afldb_app` consumer needs either migration-119 table except the ISSUE-419 page's two reads. **(b) merged (PR #132):**
  those reads run on the auth pool. **(a)** an operator-created DEV/test `afldb_gate` login and **(c)** the provisional 121
  revoking both reads are on the unmerged `claude/c24-425` (`f8290d19`, HOLD), rehearsed on disposable clusters only.
- **OD-12 is open and not accepted.**

### 4.9 ISSUE-426: open (Low) (§11)
- **The legacy register pass cannot run on a rebuilt database** (it maps through `players.legacy_player_id`: 0 of 13,365
  players on DEV), so after the first rebuild-and-promotion every `dob_internal_conflict` row is gone and none can be filed
  again (review RJ).
- **Merged (PR #133, no migration):** full evidence, reconcile instead of delete-then-refile, the latest resolution holds
  while its evidence is unchanged, `players.dob` never written, the residual-loss gate counts every ledger-less resolved
  internal row with a true remedy, and the page lists the type read-only.
- **Schema branch `claude/c24-426-schema` (`f90f591c`, 122) BLOCKED (RJ HIGH-1), HOLD.** The superseded `claude/c24-426`
  (`bf3d09ef`) is retained on origin as the only copy of six round-1 run records; its disposition is the owner's (§13).

### 4.10 Remaining open issues (§12)
- **419:** the DEV first-use packet is prepared and rehearsed on a private restore of a DEV backup (nothing written to DEV);
  its `REV` is the merge `1c9dc445`. The owner decides O-419-DEV-1/2 and the rollback precondition.
- **409:** option (a) rehearsed on a private copy of the 23 Dec DEV backup (436 rows; a second apply refused); nothing
  written to DEV.
- **405:** the A1 DEV operator card is written (preparation only).
- **384:** `94a16c48` still cherry-picks cleanly onto CAND-M; the A/B choice before Wed 17 Mar 2027 is the owner's.
- **357:** the owner-host summary covers 423 samples, all OK; the production journal half is the owner's.
- **367, 376:** the post-release verification card is prepared, not run.
- **408:** cross-referenced to D-362-3 (its frozen verify scripts print authentication digests on production).
- **332, 383, 414:** unchanged.

## 5. DEV deployment and rollback identity (§15)

| Item | Value |
|---|---|
| Deployed | `035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA` (`main` `035bc2ad`, BUILD_ID `HgCxvmhDU-a2rWn8Ut3EA`). Execute 24 Dec 05:15:49–05:25:25Z (16:15–16:25 AEDT), restart 05:25:19Z, exit 0, run once |
| Rollback (previous) | `1dd263245056-vjr5_HaCN44E-TEZNYNLH`, `release.mjs verify` PASS |
| Delta | `1dd26324..035bc2ad`: 0 migrations, 62 non-doc files; `deploy/` = `release.mjs` and host-policy files (not installed by the deploy); no `next.config` change |
| Assess | READY, exit 0 (05:10:45Z): `/mnt/ssd/afldb/records/deploy-preflight/20261224T051045Z-streamanator-1dd263245056-assess-2738520.txt` |
| Execute | exit 0: `/mnt/ssd/afldb/records/deploy-preflight/20261224T051549Z-streamanator-1dd263245056-execute-2747061.txt` |
| Host gate | PASS, standalone and inside `promote`; the needrestart-hold WARNING is the OD-H1 condition (ISSUE-428), not a refusal |
| Backup before | `/home/arm/backups/afldb-c24-devdeploy-20261224T0212Z` (`afldb_dev-20261224T021411Z.dump`, ledger 120), BACKUP-VERIFIED |
| Migrations | 120 → 120 (none applied); post-migration parity 120 / 120 |
| Designs | stored Classic (`updatedAt` unchanged); Classic is the only LIVE design; Footy Record, Stats Desk and Club Archive are READY; in-script and cold site-design checks PASS Classic |
| Workers | 16 / 16 requests, 4 on each of workers 1–4, all on BUILD_ID `HgCxvmhDU-a2rWn8Ut3EA` (checked twice by stream D and once by the coordinator, 05:48Z) |
| Coordinator re-verification (05:48Z) | `current`/`previous` symlinks as above; `release.json` revision `035bc2ad`, migration head 120, site design classic (env); checkout `dev-v2-main` `035bc2ad`; the deploy's copy of the DEV `.env` removed |

**After-check verdicts (stream D):**

| Check | Result |
|---|---|
| Time-sensitive gates (window, backup age, host gate, assess) | PASS |
| Execute (once) | PASS: exit 0 |
| Checkout / `release.json` | PASS: `dev-v2-main` `035bc2ad` |
| Rollback | PASS: previous verifies; backup BACKUP-VERIFIED |
| 4 workers / BUILD_ID | PASS |
| Health / readiness / Node | PASS: ok; all four designs ready; Node v22.23.2 |
| Ledger / `schema_migrations` | PASS: 120 = tree 120 |
| Designs | PASS: Classic the only LIVE; Footy Record, Stats Desk, Club Archive READY, not live |
| Cold site-design check | PASS: Classic on a reserved player page, 7 paths, 4 workers |
| Settings | PASS: 5 / 5 keys unchanged |
| Admins / user 21 / sessions | PASS: byte-identical to before; user 21 disabled; 0 active sessions; no sign-in, no enablement |
| Data fingerprints, post and final | PASS: byte-identical to before (27 rows) |
| Authentication tables | PASS: 7 / 7 EQUAL (compared on the host only; no digest leaves the host) |
| Telemetry | PASS: unchanged, including after the E2E |
| ISSUE-410 career | PASS: 19 / 0 + AFLW |
| ISSUE-411 fixtures | PASS: season fixture pages 200 noindex; club filter 10 / 10; blank-but-present `?club=` → 307 (a bare `?club=` serves the cached page by design, review RF L-4); 0 reason leaks |
| ISSUE-411 Postponed/Rescheduled rendering | **UNVERIFIED** (constraint): DEV has 0 such markers, so the labels cannot render on DEV; proven on staged fixtures in validation phase 2 |
| Protections | PASS: anonymous `/admin`, `/admin/player-links`, `/admin/player-links/discrepancies` and `/admin/settings` → `/admin/login`; revalidate GET 405, POST without the secret 401; beta gate parity |
| ISSUE-406 Classic keyboard walk | PASS: 0 covered (§8) |
| ISSUE-406 consent banner | PASS: 12 / 12 |
| ISSUE-406 pinned-focus reveal | PASS |
| ISSUE-406 C5 admin scroll regions | **UNVERIFIED** (constraint): needs an admin sign-in, not authorised |
| ISSUE-426 no birth-date or adjudication write | PASS: `data_issues` 70 → 70, `data_issue_adjudications` 0 → 0 |
| DEV-smoke E2E | PASS: 175 / 0 / 3, exit 0 (the 3 designed skips; no new DEV-smoke tests since c23b) |

The deploy's host evidence stays on the DEV host in the deploy workspace (its private directory is host-only and was never
copied); the console copies are in the coordinator's cycle directory and the screenshots are in `dev-deploy/shots/` (§6).

## 6. Fixture screenshots

- **Isolated production builds, all four designs (stream F, at the ISSUE-411 code head `68e82ac9`):** 124 PNGs in
  `docs/v2/evidence/cycle-20261224/411/screens/` (4 designs × 1280/390 × light/dark), mapped in
  [411/README.md](411/README.md) "Screenshot mapping": the preserved Richmond club filter, the controlled
  Postponed / Rescheduled / Cancelled rows, the floating later rounds ("Date TBC", never "Postponed"), the club panel's
  "· Rescheduled", 2026 rows read Played with the match link, the whole competition, and the empty selection. Check
  results: 34 / 34 per design. The club panel's "· Postponed" has no captured image in any design: **VISUAL: UNVERIFIED**
  (review RF L-3; covered by the unit render test only).
- **Live DEV, Classic (stream D, after the deploy):** 6 PNGs, Chromium, full page, consent declined, in
  [`dev-deploy/shots/`](dev-deploy/shots/) (copied from the coordinator's cycle directory). Stream D's recorded observations
  (the coordinator also viewed the 1280 all-clubs and 390 Carlton captures and they match):
  - `desktop1280-seasons_2027_fixtures.png`: h1 "2027 AFL Fixture", "2 fixtures · 2 rounds · Fixture as recorded 25 Sep
    2026", the Club select (All clubs) and Show fixture, the venue-local notice, Round 1/Round 2 chips; R1 Adelaide v
    Melbourne, status "Cancelled" (generic, no reason); R2 Date TBC / TBC Carlton v Collingwood, "Scheduled".
  - `desktop1280-seasons_2027_fixtures_club_carlton.png`: h1 "2027 AFL Fixture: Carlton", "1 fixture · 1 round", "Show all
    clubs" reset, "Carlton: 1 fixture, 1 home and 0 away", R2 only.
  - `desktop1280-seasons_2027_fixtures_club_adelaide.png`: as Carlton, with only the R1 Cancelled fixture.
  - `mobile390-*` (all clubs, Carlton, Adelaide): the same content stacked; the table scrolls sideways with an edge fade.
    The fixed bottom tab bar is painted mid-image in the full-page capture (the known capture artefact of a fixed bar, as in
    c23b).
  - The DEV captures cannot show Postponed or Rescheduled (no such fixture on DEV).

## 7. Test totals

Host streamanator, Linux, Node 22.23.2 unless stated. A skip is not a pass; expected failures are labelled.

| Stream | Revision | Check | Passed / failed / skipped | Exit |
|---|---|---|---|---|
| R | `cfa0219a` / T2 `e44e50a2` (C8 r2) | m119 harness; printed-check; succ4 | 180 / 0; 78 / 0; 13 / 13 | 0 |
| R | `0f1e78d4` (C8 r1) | m119 harness (first run 141 / 26: two harness defects, fixed); printed-check; succ4; pre-freeze ref check | 167 / 0; 78 / 0; 13 / 13; PASS | 0 |
| O | records | 419 DEV first-use rehearsal on a private restore; 409 option (a) on a private copy | every stage exit 0; 9 / 9 | 0 |
| K | `37bf4908` (after review RK) | `deploy-web-unit`; harness | 58 / 0 / 0; 73 / 0 | 0 |
| K | `085055f7` | L-7 restore check; typecheck; DB-free | 15 / 0; clean; 14,861 / 1 / 24 (a `v2-module-boundaries` load timeout; 54 / 0 / 0 on re-run) | 0; 0; 1 |
| H | `d6cbd8c2` | `deploy-release`; `sync-dev-remote`; live host gate; DB-free | 104 / 0 / 0; 148 / 0; PASS; 14,885 / 0 / 24 | 0 |
| P | `76c61df0`; `27240938` | `workflow-preflight`; evidence `--all`; DB-free | 147 / 0 / 0; PASS; 14,906 / 0 / 25 | 0 |
| G | `e0a14182` | `release-gates`; `draftguru-import`; `player-matching`; DB-free with / without the root | 88 / 0 / 0; 35 / 0 / 0; 27 / 0 / 0; 14,856 / 0 / 22 and 14,854 / 0 / 24 | 0 |
| F | `8bb0d84d` (code `68e82ac9`) | DB-free | 14,867 / 2 / 24 (two load timeouts; both files 1,275 / 0 / 1 on re-run, exit 0) | 1 |
| F | `8bb0d84d` | fixtures integration; four-design build checks | 105 / 0 / 0; 34 / 34 each | 0 |
| N | `dd75fda9` | focused integration; DB-free | 75 / 0 / 0; 14,868 / 1 / 24 (a load timeout; 1,221 / 0 / 1 on re-run) | 0; 1 |
| J | `9ecc257f` (426b) | DB-free; focused | 14,901 / 0 / 24; 0 failures in every focused file | 0 |
| A | `ae5f8272` | DB-free; axe four designs | 14,860 / 0 / 24; 40 / 40 each | 0 |
| D | `035bc2ad` on DEV | DEV-smoke E2E | 175 / 0 / 3 | 0 |

### 7.1 Consolidated validation (stream V; isolated PostgreSQL 16; verdict PASS at `035bc2ad`)

Phase 1 ran at `78b9ee1f` (PRs #125–#132), phase 2 at the final SHA `035bc2ad`. The delta `78b9ee1f..035bc2ad` (non-doc):
the admin pages (audit, overview, player-links, discrepancies, `SearchPlaceholderSettings`), `ConsentBanner.tsx`,
`PinnedFocusReveal.tsx`, `player-discrepancies.ts`, `data-issue-adjudication.ts`, 3 CSS files,
`tools/db/promotion-check.ts`, `tools/migration/enrich_birth_dates.py` and 4 test files. No dedicated suite, lifecycle,
receipts or match-lock test imports a changed module, so those phase 1 results stand at the final SHA. The integration
consumers of changed modules (`dob-enrichment-issues`, `draftguru-import`, `release-gates`, `settle-afl-api`) were re-run in
phase 2.

**Phase 2 (`035bc2ad`; RUN-P2-DONE 03:37:53Z):**

| Lane | Result | Exit |
|---|---|---|
| Typecheck; lint gate | clean; 338 / 43 (baseline) | 0 |
| Evidence check `--all` | PASS: 0 new, 2,546 baselined | 0 |
| DB-free, source root / no root | 14,967 / 1 / 22; 14,965 / 1 / 24 (one load-induced failure in each; both re-run alone and passed, below) | 1 on the first run; 0 on the re-runs |
| Re-runs of the two load-induced failures (neither file in the delta) | `db-test-rebuild` data-walk 30 s timeout: 1,221 / 0 / 1 with and without the root; `rate-limit` 1 ms window: 6 / 6, three times | 0 |
| Seeded rebuild | rc 0, ledger 120 | 0 |
| Rebuild-and-promotion survival E2E | all phases rc 0, compare rc 0 | 0 |
| Production builds | 5 builds (default, Classic, Footy Record, Stats Desk, Club Archive), 1,520 pages each; a fresh database resolves Classic from the database | 0 |
| Seeded E2E | 189 / 0 / 3, 0 flaky | 0 |
| axe-core | 40 / 40 in all four designs | 0 |
| ISSUE-406 Classic Tab walk, 390, Chromium and Firefox | 60 / 60 forward and reverse, 0 covered or partial | 0 |
| ISSUE-411 staged fixtures (218; postponed 2, rescheduled 3, cancelled 1, through the real writer; replay `no_changes`) | OK in all four designs; no reason-text leak; blank `?club=` variants → 307 | 0 |
| Integration re-run (9 files, including `public-fixtures`) | 456 / 0 / 1 on tier P and 456 / 0 / 1 seeded (the skip: OD-5 in `settle-afl-api`) | 0 |

**Phase 1 (`78b9ee1f`; RUN-ALL-DONE 05:07:24Z, MAIN-EXIT rc 0):**

| Lane | Result | Exit |
|---|---|---|
| Typecheck; lint gate; evidence | PASS; 338 / 43 (baseline); PASS | 0 |
| DB-free, source root / no root | 14,961 / 0 / 22; 14,959 / 0 / 24 | 0 |
| Seeded rebuild | `AFLDB-FINAL-VALIDATION PASSED: 91 checks`, ledger 120 | 0 |
| Survival E2E | 12 / 12 | 0 |
| Integration per file, tier P | 3,861 / 0 / 84. File-level failures: the Coleman refusal by design, and one `public-fixtures` beforeAll 30 s timeout under load (the file passed in phase 2 at the final SHA) | 1 |
| Integration per file, seeded | 3,856 + 2 expected-fail / 3 / 84. Failures: Gridley G-a, G-b and N7 by design, plus the Coleman file refusal by design; c23b: 3,852 / 4 / 84 | 1 |
| Lifecycle; release gates; receipts; match-lock | 17 / 0; 88 / 0 (14 files); 7 / 0; 1 / 0 | 0 |
| od5; bpop; gridley | 74 / 0; 4 / 0; 1,223 / 0 | 0 |
| Brownlow policy and eligibility, root and no root | VERIFIED | 0 |
| Coleman schema-only; Coleman populated-negative | 28 / 0 / 0 VERIFIED; refuses as expected | 0; non-zero by design |
| Phase B (ISSUE-265 settle and promotion gate, real settles and promotions) | PASS 11 / 11 | 0 |

**By-design non-zero exits:** the CLI `--phase adjudications` and `--phase pre-cutover` refusals of isolated database names;
Coleman populated-negative; the Coleman and Gridley integration refusals. **Script artefacts:** a `grep -c` counting 0
lines; `tail -1` with several files. No genuine regression; no suite skipped or refused beyond by design.

## 8. Accessibility results (§7)

- **Stream A, before → after (isolated builds of the four designs; Chromium 151 and Firefox 153 on Linux, WebKit 26.5 on
  Windows, which is not Safari; 52 public pages per engine), from the [406 record](406/README.md):**
  - Classic text pairs below 4.5:1: 16 → 0. Placeholder minimum: Classic 2.43 / 3.49 / 2.01 → 5.01; Footy Record 3.79 →
    5.01; Stats Desk 3.60 → 5.01; Club Archive 3.40 → 5.01.
  - Field edge minimum: Classic 1.84 → 3.35; Stats Desk 1.34 → 3.40. Footy Record and Club Archive: design fields
    unchanged (at least 13.7:1); the Classic `/admin/login` page they render went 2.49 → 3.72 (wording per review RA24-03).
  - Admin (48 pages): text pairs below 4.5:1 28 → 0; field edge 1.35 → 3.35.
  - Consent banner unanswered, footer-covered steps: Classic 10–11 at 1440 and 22–25 at 390×600 and 320×568 → 0, and the same
    in each design.
  - Firefox centre off-screen (consent declined): Classic 23 → 8, Footy Record 58 → 24, Stats Desk 29 → 14, Club Archive 68 →
    25; every remaining one is a tall region. Wholly hidden focus 0 in every design and engine.
  - axe: 40 / 40, 0 WCAG A/AA violations in every design.
  - C3 has no captured before/after image: **VISUAL: UNVERIFIED** (review RA24-02; evidenced numerically only).
- **Validation phase 2 (`035bc2ad`):** axe 40 / 40 in all four designs; the Classic Tab walk at 390 in Chromium and Firefox
  60 / 60, 0 covered or partial.
- **On live DEV after the deploy (stream D; Classic, no sign-in):**
  - consent declined, forward and reverse, 390 and 1440, on `/`, `/players`, `/seasons/1964`, `/clubs/footscray`, a player
    page and `/seasons/2026/fixtures`: Chromium 151, 849 steps, and Firefox 153, 960 steps: 0 wholly, partly or centre
    covered, 0 errors. One Firefox stop is by design (the `/players` table scroll container, 2,035 px tall, its top edge and
    ring visible). The c23b off-viewport `.try-chips` step in Chromium is gone.
  - banner unanswered (`/`, `/players`, `/seasons/2026/fixtures`): Chromium 389 steps, 0 covered; Firefox 480 steps, one
    sampling step of the same tall region under the banner, its top edge and ring above it (INFO).
  - consent banner (stream A C1): Chromium 6 / 6 and Firefox 6 / 6. Tab reaches all three controls, each
    `:focus-visible`, ring 2 px at 6.98:1; text 18.88:1, link 6.62:1; the footer contact link now scrolls clear above the
    banner (the same probe on the old build found it under the banner).
  - **C5 (admin scroll regions): UNVERIFIED on DEV.** It needs an admin sign-in, which was not authorised.
- **Not covered:** Safari on real hardware; the Windows Firefox 390 eyeball (owner); assistive technology; touch.

## 9. Independent reviews

| Review | Subject | Round 1 | Final |
|---|---|---|---|
| RO | #125 | MERGE-WITH-FIXES (0 CRIT/HIGH, 3 MED, 4 LOW) | round 2 MERGE (1 optional LOW: the PIPESTATUS note, applied in the records PR) |
| RR | #126 (internal; not Astra) | MERGE-WITH-FIXES (0 CRIT/HIGH, 2 MED, 3 LOW); harness re-run 167 / 0 / 0 by RR | round 2 MERGE (0 findings; notes: B22 commands into the dated C8 RUNBOOK; the readiness §4 sentence, updated in the records) |
| RK | #127 | MERGE-WITH-FIXES (0 CRIT/HIGH, 2 MED, 5 LOW; the Vultr quote verified verbatim) | round 2 MERGE (0 findings) |
| RG | #128 | MERGE (0 CRIT/HIGH/MED, 3 LOW: wording, an optional `statement_timeout` follow-up, host residue removed) | — |
| RF | #129 | MERGE-WITH-FIXES (0 CRIT/HIGH, 1 MED: the cross-round finding, now ISSUE-429; 4 LOW; ledger text only) | — |
| RH | #130 | MERGE-WITH-FIXES (0 CRIT/HIGH, 1 MED: the hold cap used a writer-controlled mtime; 7 LOW) | round 2 MERGE (0 findings) |
| RP | #131 | MERGE-WITH-FIXES (0 CRIT, 3 HIGH, 8 MED, 6 LOW) | round 2 MERGE-WITH-FIXES (1 MED, 3 LOW); round 3 MERGE (1 MED, the 426 false positive; 2 LOW) |
| RN | #132 / `claude/c24-425` | `69aac8b9` MERGE as a cherry-pick; the rest HOLD, later MERGE-WITH-FIXES (1 MED, 4 LOW) | — (F1–F5 fixed on the HOLD branch) |
| RJ | #133 / `claude/c24-426-schema` | (a) MERGE-WITH-FIXES (2 MED, 6 LOW); (b) BLOCK (HIGH-1) | round 2 on 426b MERGE (0 findings, 3 INFO); (b) BLOCK stands |
| RA | #134 | MERGE (0 CRIT/HIGH/MED, 4 LOW, 7 INFO) | — |

## 10. ISSUE-427 performance (§5)

Source: [427/README.md](427/README.md) and the ISSUE-427 entry.
- **Cause:** `accepted` is referenced once, so PostgreSQL inlines it; the writer runs inside the batch transaction before
  `ANALYZE draft_persons`, so the planner estimates 1 backlog row while thousands exist (3,519 on the DEV-shaped copy). With
  the hash anti join (808.27) and the nested loop (808.38) almost equal, the nested loop can win and re-run `accepted` for
  every backlog row: quadratic.
- **Fix (`260a92d4`):** `accepted AS MATERIALIZED`. `accepted` is computed once whatever the estimate; the remaining anti join
  is backlog × accepted in-memory comparisons, bounded and cheap (wording per review RG LOW-1).
- **Measured on a DEV-shaped copy (stale statistics, 3,519 backlog persons):** the original chose the quadratic plan in 10 of
  10 runs; the writer took **1,255 s** run to completion against **286 ms** with the fix; **the real unbridged import took
  1,543 s with the original against 42 s with the fix.** The c23b 8.8 s figure was confounded (one transaction for three
  variants).
- **Equivalence:** the writer's result, row counts and a host-only content digest of its rows are EQUAL in every state where
  both completed; ten non-authentication tables have the same content after the full importer; on the bridged base
  `data_issues` ids differ by insertion order only (no stable contract on `data_issues.id`, review RG).
- **Limitations:** about 9 % slower with 421 acceptances (about 0.5 s); production was not examined; there is no timing
  threshold test (the regression test asserts the plan shape and `accepted` loops = 1, with no clock); the residual linear
  cost (one `data_issues` scan per backlog person) is unchanged.
- **Also observed (stream V, phase 1, with the fix):** the survival E2E's DraftGuru re-imports took 42 s (live) and 151 s
  (post-promotion), against 64 s and 333 s in c23b.
- **Optional follow-up (owner's call, review RG LOW-2):** a generous server-side `statement_timeout` in the test's importer
  environment.

## 11. ISSUE-362: stays OPEN (§4)

- **Decision table:** [362/REMEDIATION-DECISIONS.md](362/REMEDIATION-DECISIONS.md) (twelve prioritised rows mapped to
  D-362-1..5), with [362/INVENTORY.md](362/INVENTORY.md) and [362/REMEDIATION-OPTIONS.md](362/REMEDIATION-OPTIONS.md).
- **Implemented under owner §4 (the preventive controls only):** `npm run evidence:check`, its baseline and allowlist, the
  `merge:ready` and `preflight` gates, opt-in hooks, and the fingerprint generators changed to counts plus host-only
  EQUAL/DIFFER. The coordinator recorded this as a decision under §4 in the cycle record.
- **Nothing is approved beyond the preventive controls.** The existing exposure, the 2,546 baseline exceptions, any allowlist
  expansion and every historical clean-up remain owner decisions. No history rewrite, credential rotation or GitHub Support
  contact has happened or is approved.

## 12. Remaining production release blockers (CAND-M `3439bb3f`, ISSUE-351)

Source: [351/RELEASE-READINESS.md](351/RELEASE-READINESS.md) (provisional, not approved).
1. **CAND-M `3439bb3f` stays frozen** (migration 119). No migration ≥ 121 may merge to `main` before row N.
2. **B1, the endpoint decision and purchase (OD-1 / D-R2).** The owner has not accepted the backup-independence risk and has
   not authorised a purchase, so the endpoint chain (B2 account and written storage confirmation, B3 console setup, B5 pull
   install, B6 the first qualifying 03:10 night and `candidate-g0`, B7 qualification record and pin) cannot start.
   **Earliest realistic sitting: six days after the owner authorises an endpoint** (X+6), each step first time.
3. **ISSUE-410 deadline:** CAND-M serving before 11:00 AEDT Fri 1 Jan 2027 will almost certainly be missed. From
   2027-01-01T00:00Z production shows every AFL player whose last season is 2026 with a closed career span until CAND-M
   serves (display only). **OD-11 (accept that display change for the deferral) is due before 1 Jan.**
4. **B4/B12:** OD-4 (Phase 0 route) and production Phases 0–3; OD-3 and Phase 4.
5. **B8–B11:** OD-2 / D-R3 (sitting date); the dated C8 revision (seven literals, the verify packet, new `P_VERIFY`, new
   `SREV4`); the harness re-runs owed (rehearse-d4, d4p4, g0date); **Astra's review (C10, OD-6)** of 8b, the C8 logic
   `bb6bcb24..b924365b`, the dated diff and verify packet, and the endpoint pin. RR's two internal rounds are not Astra
   approval.
6. **B13–B17:** OD-7 / OD-7a; OD-12 (the 119 grant; not accepted); RUNBOOK §5 item 12 (`migrationHead` read); the approval,
   tag move and `main` freeze (OD-15); OD-14 the day before.
7. **B21 (sitting precondition, migration collisions on origin):** `claude/c24-425` (`f8290d19`, 121) and
   `claude/c24-426-schema` (`f90f591c`, 122) are preserved and must not merge. Before the freeze the owner chooses
   **(a)** bundle each to retained storage, verify, then delete both from origin, or **(b)** keep them, re-run the row 0/5a
   check at the sitting and accept the STOP if numbering collides. Row 0's ref check PASSED on 24 Dec over 17 refs. The
   superseded `claude/c24-426` carries no migration and does not affect B21.
8. **B22 (sitting precondition, reboots):** the owner's read-only production reboot pre-check at sitting start and before
   row 7 (readiness §3a). **Not done this cycle:** the commands must enter the dated C8 RUNBOOK text before the sitting.
9. **Before the first promotion:** the ISSUE-426 read-only production count (O-426-2), if CAND-M's release is a
   rebuild-and-promotion; CAND-M's own gate does not count that type.
10. **After the release (B20):** the D-R4 records commit (`main`'s pending list cut to `120_…` only), the OD-9 data steps
   (383, 384, 408), the ISSUE-410 production check and ISSUE-425's 121. The 367/376 acceptance runs in the sitting's rows,
   and the owner records D5/D6 after row N.

## 13. Outstanding owner decisions (none recorded as made)

| Item | Question | Options | Recommendation (stream) |
|---|---|---|---|
| OD-1 / D-R2 (351, 352) | Endpoint and purchase; the Vultr Q2 basis | Vultr `vc2-1c-1gb` Melbourne (runbook A); Linode `au-mel` (runbook B, W1 required); Vultr Bare Metal Melbourne (strongest, Q2 needs no written answer); BinaryLane third. Q2: a written W1 "yes", or the owner's written decision | runbook A (K) |
| OD-11 (351, 410) | Accept the ISSUE-410 display change for the deferral, before 11:00 AEDT 1 Jan | accept; or not (no faster release path exists) | — |
| OD-6 (351) | Ask Astra for C10 with the widened scope | 8b, the C8 logic, the dated diff and verify packet, the endpoint pin | yes (R) |
| OD-2 / D-R3, OD-3, OD-4, OD-7 / OD-7a, OD-14, OD-15 (351) | Sitting date; Phase 4; the Phase 0 route; the self-pin and DEV Classic evidence; the free-disk reading; the freeze | as readiness §3 and §5 | — |
| OD-12 (425, 351) | Accept migration 119 for CAND-M | Option 1 (accept, plus the ISSUE-425 narrowing after the release); or decline (a new candidate) | Option 1 (c23b R) |
| 425 DEV | Approve `afldb_gate` and 121 on DEV after the release | approve; or not | — |
| OD-H1 (428) | Install the prepared DEV host change | A: `Automatic-Reboot "false"` plus a gated single 03:00 window with a hold (recommended); B–F considered and rejected or not proposed; or defer | A (H) |
| D-362-1 (362) | Review the four allowlist entries; future baseline or allowlist changes | approve, change or remove each | — |
| D-362-2 (362) | Forward redaction of the current tree | tiers B1–B5 | B1, B2, B3 (P) |
| D-362-3 (362, 408) | Revise the frozen ISSUE-408 verify scripts before that sitting | counts only, digests host-only, EQUAL/DIFFER; or keep | revise (P) |
| D-362-4 (362) | History and commit-metadata rewrite; GitHub Support purge | rewrite with force-push and re-clone; purge; neither | neither now (P) |
| D-362-5 (362) | Credentials and the published login identity | confirm the DEV `postgres` role rejects the August default-pattern password; an account-side step for the published admin login | as REMEDIATION-OPTIONS (P) |
| Future commit identity (362; no D-362 number) | A no-reply author and committer identity for future commits | (a) a GitHub-provided no-reply address; (b) keep the current identity, accepting the WARN; (c) after (a), make the WARN a FAIL | (a) (P / RP) |
| O-426-2 (426) | The read-only production count before the first promotion | run it before CAND-M's promotion; or accept the loss | run it (RJ) |
| O-426-3 (426) | The type's future | retire it with the legacy pass, no 122 (RJ); or keep a ledger path (renumber, re-qualify, merge after CAND-M) | retire (RJ) |
| `claude/c24-426` (426) | Disposition of the superseded branch | archive to a verified git bundle in retained storage, then delete; or delete | bundle then delete |
| B21 (351) | The two schema branches before the freeze | (a) bundle, verify, delete from origin; (b) keep and re-check row 0/5a at the sitting | — |
| O-419-DEV-1 (419) | The backlog acceptance on DEV | accept that it is proven on isolated copies only; or leave that part open until a real backlog row exists | — |
| O-419-DEV-2 (419) | The DraftGuru writer on DEV despite its refusal | skip; or run (two equal options) | neither (O) |
| 419 DEV | The rollback precondition and the DEV writer runs | approve; or not | — |
| 409 | DEV's missing 2026 coach assignments | (a) run O1 on DEV; (b) refresh DEV from a production backup; (c) accept the divergence | (a), starting with a read-only `plan` (O) |
| 429 | Binding a moved or re-identified fixture, before the first 2027 fixture settle on production | (1) provider match id binding; (2) a writer round move | — |
| 384 | Before Round 1 (Wed 17 Mar 2027) | (A) a release with the fix before then; (B) accept B2-006 for 2027 rounds 1–2 | — |
| 383, 384, 408 (OD-9) | Approve the data steps after the CAND-M release | approve; or not | — |
| 352 | Adopt the kit on M; a second relay credential; D-HO-7 at R7 (on or after Thu 7 Jan 2027); runbook C P-C1 to P-C4 | as the runbooks | — |
| 406 | Accept or adjust R1, R3, R8, J1, J2, J4, J7; the Windows Firefox 390 eyeball and Safari on hardware | accept; adjust; or check | — |
| 411 follow-ups | D-411-1 (zone source), D-411-7/10/11 (refresh cadence), RF L-1 (time-only change) | as the 411 decision table | — |
| 405 | The DEV switch-and-restore (A1) | authorise; or not | — |
| 357 | Run the production journal packet for Phase A | run; or not | — |
| 367, 376 | Record D5/D6 after row N | — | — |
| 427 | An optional `statement_timeout` guard in the importer test | add; or not | optional (RG) |

## 14. Privacy (ISSUE-362)

- **New rules applied to every c24 record:** authentication state as counts and host-only EQUAL/DIFFER comparisons, never
  digests; no email address, DSN, credential or private-directory content in committed evidence. Every stream branch ran
  `npm run evidence:check` (range mode) once it existed, and each merge was re-checked; validation phase 2 ran `--all` at
  `035bc2ad`: **PASS, 0 new findings, 2,546 baselined.**
- **Within the cycle:** review RP found three HIGH gaps in the first version of the check itself (generated passwords exempt;
  same-line-only digest rule; the commit-metadata exposure missing from the remediation), all fixed before merge. Stream N's
  `.env.example` example DSN was handled with `CHANGE_ME` placeholders; stream J's `scripts/stage.sh`:25 false positive was
  resolved in the rebuilt `claude/c24-426b`.
- **The DEV deploy** compared authentication fingerprints on the host only (7 / 7 EQUAL); its private directory never left
  the host, and its copy of the DEV `.env` was removed.
- **Disclosed:** the local git identity used for this cycle's commits, these records included, is not a no-reply address, so
  it adds to the commit-metadata count (§13, future commit identity). It is not reproduced here.
- **This records branch:** `node tools/dev/evidence-check.mjs --range origin/main..HEAD` PASS (result in the records RETURN);
  no digest value or prefix, no address, no DSN and no credential added.

## 15. New issues

| ID | Severity | Title | State |
|---|---|---|---|
| 428 | Medium | The DEV host reboots and restarts AFLDB unattended through three host mechanisms, with no hold for sittings, deploys, restores or long tests | open (gate merged; OD-H1 not installed) |
| 429 | Medium | A fixture rescheduled into another round, or re-identified by the provider, never binds to its played match; only SQL clears the stale row | open (owner (1)/(2)) |

**Observation, not filed:** an anonymous `/seasons/2027/fixtures?club=carlton` redirects to `/beta?from=%2Fseasons%2F2027%2Ffixtures`.
The beta redirect's `from` drops the query string, so after sign-in the visitor lands on the all-clubs page. This is
pre-existing gate behaviour, outside this cycle's scope (stream D).

## 16. Open issues by severity (19)

- **High (1):** 367.
- **Medium (8):** 332, 351, 352, 357, 376, 419, 428, 429.
- **Low (10):** 362, 383, 384, 405, 406, 408, 409, 414, 425, 426.
- **Resolved this cycle:** 411, 427. **Opened this cycle:** 428, 429.
- Arithmetic: 19 at the start + 428 + 429 − 427 − 411 = 19.

## 17. Cleanup and outstanding processes

Status at the records merge (24 Dec 2026). Every process the cycle started has finished; nothing was removed while a
process still used it.

- **Validation (stream V):**
  - phase 1 ended `RUN-ALL-DONE` 05:07:24Z and phase 2 `RUN-P2-DONE` 03:37:53Z;
  - the watchdog was stopped, and the isolated cluster on 55985 stopped and was then removed; the Phase B cluster (55986)
    removed itself;
  - no listeners or processes remain;
  - the host directory `/mnt/ssd/afldb-cycle-20261224/M/V` was cut to its evidence, scripts and E2E results (114 MB). The
    checkouts, build output, cluster data, browsers and session secret were removed.
- **Heavy-job semaphore:** idle. The queue and lock directories were removed. `heavy.sh` and `heavy-semaphore.log` are kept
  as the audit trail.
- **Earlier stream resources:** removed in coordinator cleanup 1 (24 Dec 02:42Z):
  - the host directories of streams A, F, G, H, J, K, N, O, P and R and the review directories;
  - the merged remote branches and their local worktrees, after an ancestry check.
- **DEV deploy (stream D):**
  - kept for recovery and audit:
    - the workspace `/mnt/ssd/afldb-c24-devdeploy-20261224T0212Z` (2.8 GB; its private directory is host-only and was never
      copied);
    - the backup `/home/arm/backups/afldb-c24-devdeploy-20261224T0212Z`;
    - the rollback release `1dd263245056-vjr5_HaCN44E-TEZNYNLH`;
  - the workspace's copy of the live `.env` was removed at 05:44Z;
  - its isolated restore-verify cluster (55995) is stopped;
  - the deploy worktree `D:\dev\afldb-c24-deploy` was removed;
  - DEV runs only its service (MainPID 2763604).
- **Retained branches (owner instruction; not merged):**
  - `claude/c24-425` (`f8290d19`, 121) and `claude/c24-426-schema` (`f90f591c`, 122), with their worktrees
    `D:\dev\afldb-c24-425` and `D:\dev\afldb-c24-426`;
  - `claude/c24-426` (`bf3d09ef`, unmerged unique round-1 records; bundle then delete is an owner decision).
- **After this merge:** the merged `claude/c24-records` branch and its worktree are removed after an ancestry check, and the
  coordinator's record (`D:\tmp\cycle-20261224\CYCLE-RECORD.md`, retained) logs the post-merge verification.
- **Retained on the workstation:** the coordinator directory `D:\tmp\cycle-20261224` (briefs, returns, reviews, console
  copies).
