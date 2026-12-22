# ISSUE-351: CAND-M re-pin, qualification and release preparation (22 Dec 2026, stream 351 run 2)

**Status: PREPARED; UNDATED; NOT APPROVED; NOT RUN ON PRODUCTION.** Branch `claude/issue-351-candm-repin` from `origin/main`
`210ebdc6`. No production contact of any kind. No write to `afldb_dev`, `~/projects/afldb` or the `afldb` service on streamanator.
ISSUE-351 **stays open**. Owner decisions of 22 Dec (binding): D-R1b, D-R4 and D-R5 APPROVED as recorded in §5; D-R2 and D-R3 are
presented in §7 and §8 for the owner.

Contents: `S1-identity.txt` (every identity and pin, re-derived from Git objects with the commands shown), `scripts/candm-life.sh`
(the qualification and lifecycle driver run on streamanator), `lifecycle/` (its logs, `results.tsv`, `commands.log`, the release's
`release.json`), `SHA256SUMS` (every file of this folder except itself). The packet itself is `../release-18a018d6-successor-20261201/` (RUNBOOK, PINS, scripts, harnesses) with
its re-pin record `../release-18a018d6-successor-20261201/evidence/repin-candm-20261222/README.md`. Plan and launch review:
`documentation/plans/PLAN-issue351-candm-repin.md` and `-REVIEW.md` (PASS-WITH-MED; seven MED adopted as plan §6).

## 1. Identity (S1; `S1-identity.txt`)

- `origin/main` = `210ebdc6e7813d421fb902a7c4127571bb49e282`; it differs from CAND-M only in records (`src tools deploy tests package*.json
  next.config.ts`: 0 paths). **CAND-M** = `3439bb3f3c5ebb369deb05b47315a0f8be7c8310`, tree `2a75e8b5` = the tree of `f270a540` (PR #94 head).
  SERVE `7d92042f`, `a21eeb05` and CAND5 `24a21815` are its ancestors. **The candidate tree did not change in this work**: every edit
  here is under `docs/`, `documentation/` or the shared ledgers.
- Migrations CAND5..CAND-M: none. Tree 119 names; digests recomputed from Git names: 119 `e8692e64…`, 118 `e3ffb49e…`, both equal to
  the profile's `EXPECT_LEDGER_NAMES_DIGEST` and `RELEASE_BASE_LEDGER_NAMES_DIGEST`; `M119_SHA` `506dc73e…` unchanged.
- Wrapper, release tool, runner and migrations are byte-identical to N = `a073cdd9` (the 22 Dec lifecycle revision):
  `git diff a073cdd9 3439bb3f -- deploy tools/v2/gap029-ops src/db/migrations tools/db` is empty.
- SERVE..CAND-M class change: five entries (RUNBOOK §1); dependency sets identical; lock differs only in the root `engines`; drop-in
  comment-only. Bound tools: `deploy/release.mjs` `06d79995…` and `package.json` `a80915f4…` changed, five unchanged. Owner-path
  pins (`P_ACCEPT`, `P_PHASE4`, `P_BACKUP`, `P_OWNERCHECKS`, `P_VERIFY` `f0b2da80…`, `P_BUNDLE` `a3682630…`) unchanged.

## 2. The packet re-pin (S2)

`../release-18a018d6-successor-20261201/`: fourteen members re-pinned to CAND-M with the launch review's amendments (plan §6), RUNBOOK
(header, history, §0a, §1, rows 3, 5, **5w**, 5a, **5b**, 6, 7, R, §4a, §5 items 0, 8, 10, 11, §6) and PINS (§2c). Design and runs:
`../release-18a018d6-successor-20261201/evidence/repin-candm-20261222/README.md`. Still **UNDATED**: every `PENDING` literal stays.

## 3. CAND-M qualification (S3; streamanator, Node v22.23.2, a git clone of CAND-M with its own `npm ci`, lock `b00efd0c`)

| Check | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0 | `lifecycle/logs/q-typecheck.log` |
| `npm run lint:gate` | exit 0; ratchet 338 errors in 43 files = baseline 338/43 (existing debt) | `q-lint-gate.log` |
| `vitest` `tests/gap029-ops.test.ts tests/gap029-assembly.test.ts tests/deploy-release.test.ts` | **223 passed / 0 failed** (3 files) | `q-ledger-suites.log` |
| `npm run test:unit` (DB-free) | 14,464 passed / 119 failed / 24 skipped (14,607; 12 of 220 files). **Every failure is environmental**: 99 `ModuleNotFoundError: No module named 'psycopg'` (no test Python on the host), 20 "Required git-ignored source snapshot is missing" (ISSUE-412: absent prerequisites fail, never skip) | `q-unit.log` |
| rerun of the 12 files with `AFLDB_PYTHON` = a venv from `tools/rebuild/python-runtime.requirements.txt` | 919 passed / 20 failed / 1 skipped (940): the 20 are exactly the missing DraftGuru, fitzRoy and coaches snapshots (`draftguru-acquisition` 10, `draftguru-import` 5, `fitzroy-core-import` 4, `coach-reconciliation` 1) | `q-unit-rerun.log` |
| `resolve-site-design.ts --check` on the restored production data (`DATABASE_URL` = `afldb_app`) | `{"design":"classic","source":"db"}`; `site_settings` holds **no** `site.frontend_design` row | `r-resolve-check.log`, `results.tsv` |

No CAND-M defect was found. The 20 snapshot failures are not attributable to CAND-M (no snapshot is in Git; the dedicated-runner
baseline of 22 Dec, ISSUE-412/415, staged them); they are recorded, not waived.

## 4. Lifecycle at CAND-M on a restored copy of the production dump (S4)

Source: a copy of the verified off-host dump `afldb_prod-20261222-022645.dump` (sha256 `99270339…2e11`, `.verified-` marker present),
restored with `pg_restore` exit 0 into `afldb_simprod` on an isolated PostgreSQL 16 cluster (ports 55530–55533, own system identifier).
Restored ledger: 118 rows, last `118_fixtures_unconfirmed_participants.sql`, names digest `e3ffb49e…` = the pinned release base.
Driver `scripts/candm-life.sh` (from the 22 Dec `m119-life.sh`, header lists the changes), every phase in one session. Workspace
`/mnt/ssd/afldb-c1222b-351-candm` (17 GB, mode 700) and its driver directories were **deleted** at 17:46 AEDT after the logs were copied
(no process cwd inside, no `postmaster.pid`, no listener on 55530–55539).

**48 of 49 rows as wanted** (`lifecycle/logs/results.tsv`; the one FAIL is `q-unit`, §3):
- R0 `7d92042f`: `prep` 0, `preflight` at 118 `PREFLIGHT_OK`; CAND-M's `release.mjs` builds R0 with `migration ledger: 118 … (legacy profile …)`.
- CAND-M at 118: `prep` 0 (`LEDGER TREE PASS candidate 119/… digest e8692e64e5224fef; release base 118/…; pending 119_…`), `preflight` 5,
  `ledger base` 0, `ledger candidate` 5. **New, review F-001:** CAND-M's `prep` against a production checkout still at R0 exits 3
  (`STOP: package-lock differs from the production checkout (node_modules not reusable)`), so the wrapper base row runs after P2 (row 5w).
- CAND5's build refused (exit 1).
- Migration 119 by the repository runner as `afldb_owner`: `1 pending.` → applied → `0 pending.`; registry 55/0 → 57/2; `afldb_app`
  SELECT false/false → true/true.
- At 119: `ledger candidate` 0, `ledger base` 5, CAND-M `preflight` `PREFLIGHT_OK`, R0 `preflight` 5.
- **`release.mjs build --revision 3439bb3f… --afldb-env production`** exit 0: `site design baked: classic (source db)`,
  `migration ledger: 119 migrations, last 119_…, names digest e8692e64e5224fef; release base 118/…, pending 119_…`,
  `RELEASE READY 3439bb3f3c5e-GO4B_gSL0yQCjcsUbU0I2`, smoke `/ /seasons /seasons/2026 /players`. `release.json`: `siteDesign`
  `{"design":"classic","source":"db"}`, `migrationHead` `119_…`, `migrationLedger` `{"status":"ok","rows":119,…,"pending":["119_…"]}`
  (`lifecycle/logs/release-n.json`).
- Capture, capture check (`ledger 119`) and restore assembly; the restored ledger is byte-identical to the capture's `ledger-before.tsv`.
- Rollback: no acknowledgement, a wrong one and a same-number name each refused (exit 1); the exact acknowledgement accepted with
  `ledger: the database is 1 migration(s) ahead of the target … accepted with --accept-schema-ahead 119_…`; the 118-built R0 serves
  `/ /seasons /seasons/2027 /players /search` 200 on the 119 schema, 0 error lines; R0's `preflight` then 5 (D-R5's mechanism);
  roll-forward `ledger: target migration head 119_… equals the ledger head`.
- Synthetic 120, renamed 119, removed 050 and digest-only rename: `preflight`, `ledger candidate` and direct capture all exit 5; each
  ledger restored byte-identical.
- A scratch 120 with the profile unmoved: unit test RED, `check-ledger-tree` FAIL, release build REFUSED, wrapper `prep` STOP 3.


## 4a. Packet harnesses at T (S5)

`rehearse-d4` 536/0, `printed-check` 74/0, `succ4-block-test` 13/13, `m119` 57/0 on a restore of the 22 Dec production dump,
`d4p4` 22/22 scenarios; all residue-free. Table and evidence paths:
`../release-18a018d6-successor-20261201/evidence/repin-candm-20261222/README.md`.

## 5. Owner decisions recorded (22 Dec 2026, binding)

| ID | Decision | Where it now binds |
|---|---|---|
| D-R1b | APPROVED: CAND-M `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` is the candidate for the next production release **preparation and qualification**. Not production execution approval | packet RUNBOOK header, §1, §6 statement; PINS §2c |
| D-R4 | APPROVED: advance the profile's release base (`RELEASE_BASE_LEDGER_*` 118 → 119, `RELEASE_PENDING_MIGRATIONS` → empty) **only after** a successful production release **and** completed acceptance checks (RUNBOOK rows 10–15 and N), by a records commit on `main`. **Not done now**: `tools/v2/gap029-ops/profile.production.env` is unchanged | RUNBOOK §5 item 11 |
| D-R5 | APPROVED: no GAP-029 stage executes where the serving release's expected migration head is incompatible with the live database; the reviewed rollback (`--ledger-head`, `--accept-schema-ahead`) and the schema-ahead safeguards are preserved | §6 below; RUNBOOK §5 item 11 and row R; `r1-rollback.sh` prints the rule |

## 6. D-R5: what enforces it, and what stays procedural

Mechanically enforced (cited to the CAND-M lifecycle, `lifecycle/logs/results.tsv`, and the 22 Dec run at N =
`a073cdd9`, whose wrapper and release-tool bytes are identical to CAND-M's, S1):
- **Serving `7d92042f`'s wrapper refuses at 119.** R0's profile pins 118, so its `preflight` exits 5 once 119 is applied
  (`s4-preflight-r0-at-119`), and again after an application rollback to R0 (`s6-preflight-r0-after-rollback`). Every GAP-029 stage from
  the serving revision is blocked while production is at 119.
- **CAND-M's wrapper refuses at 118.** `preflight` exits 5 and `ledger <CAND-M> candidate` lists the missing 119 before row 5a
  (`s2-preflight-n-at-118`, `s2-ledger-n-candidate-at-118`); `capture-prod-stage.sh` refuses before any dump on any ledger that is not the
  reviewed 119 state (`s7`–`s9b`).
- **The release tool.** `build`/`adopt` for production refuse a revision whose profile and migrations disagree (CAND5 refused,
  `build-c5-refused`); `rollback --ledger-head` refuses `name-mismatch` and `schema-behind` with any acknowledgement and needs the exact
  `--accept-schema-ahead` for the 1-ahead state (`s6-*`). P4 refuses to promote CAND-M unless the database is in the 119 state (names
  digest included).
- **The packet.** Row 5w (`ledger … base`, after P2) and row 5b (`ledger … candidate`, after 5a) prove the live ledger at both points;
  rollback `links` prints the D-R5 rule after every rollback.

Procedural only (review F-013 of the 22 Dec plan, confirmed by this run's launch review, question 5): after an application rollback
to `7d92042f` with 119 applied, **CAND-M's** wrapper would still pass its ledger check, because it compares the live ledger with its own
profile only (`tools/v2/gap029-ops/prod-stage.sh`:127-139, 339-352) and nothing under `tools/v2/gap029-ops*` reads the release root,
`release.json` or `migrationHead`. So "do not run a GAP-029 stage from CAND-M while `7d92042f` serves" is a rule, printed by the
rollback and recorded in the RUNBOOK, not a check. The same state arises without any rollback when row 5a has applied 119 and rows
6–8 then refuse (`7d92042f` still serving; review 2 G-002): the RUNBOOK states the rule there too (§4a `5a apply`, §5 item 11), and
the sitting record must carry it. A mechanical guard (the wrapper comparing `current/release.json` `migrationHead`
with the live head) is a change to the candidate tree: **not made; an owner decision** if wanted (it would need a new candidate).

## 7. D-R2: the existing off-host backup infrastructure, options and assessment (the owner decides)

What G0 needs (unchanged, `../backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md` §0-§1; owner
decision 5 Dec, `../open-issues-pass-20261205/README.md`:34, 42, 61-71): a qualified endpoint M (Q1-Q5, a pin `QUALIFIED-ENDPOINT`) whose
authenticated scheduled 03:10 receipt of the night's backup G0 can trust. The workstation wrapper refuses streamanator by name and address
(`DENY_RE='^(streamanator(\..*)?|10\.0\.40\.100)$'`, `review-fixes-r7-20261128/verify/afldb-verify-call.sh`:94, refusal at :169).

| Existing item | What it is | Capacity | Retention | Access | Restore-verification evidence | Q1–Q5 / G0 status |
|---|---|---|---|---|---|---|
| **E1. streamanator `/mnt/ssd/afldb-offhost-prod`** (ISSUE-352 D-HO-3 option A, owner decision 22 Nov; installed in sitting A2, 24 Nov) | the only scheduled off-host copy: cron `10 3 * * *` `afldb-offhost-pull-daily.sh` (read 22 Dec, `crontab -l`), pulling `/home/arm/backups/afldb-scheduled` from production through a key confined by `rrsync -ro` (`../backlog-20261121/kits/afldb-offhost-pull-daily.sh`:2-4, 12-14) | `/dev/sdf1` 938G, 456G free (49% used); the store is 917M for 30 dumps of about 30 MB (read 22 Dec) | newest 30 (`offhost-pull.sh` `KEEP=30`, :27, prune :155; production side `AFLDB_OFFHOST_KEEP` 30, `scheduled-backup.sh`:19, 48); a `.retention-hold` stops all pruning | `arm` on streamanator; alarms by `alarm-email.sh` (Brevo) | every night a `.verified-<dump>` marker after a full transfer and check (the newest eight, 16–22 Dec, read 22 Dec); weekly production restore verification each Wednesday 03:30 (`deploy/afldb-backup-verify.timer`:7; 9/9 parity recorded 25 Nov and 2 Dec, `issues.md` ISSUE-352); full isolated restores of copies from this store on 7–8 Dec (m119 rehearsals), 22 Dec (`afldb_prod-20261222-022645.dump`, ledger 118, names digest = the pin) and in this run (§4) | **Fails Q1–Q4**: `arm` is in `sudo`, `docker` and `lxd`, so root-equivalent and able to forge `G0B PASS` (QUALIFY-OFFHOST §0); refused by `DENY_RE`. Usable for G0 only after the owner accepts that risk in writing **and** a reviewed change of `DENY_RE` plus a `QUALIFIED-ENDPOINT` pin (verify-packet bytes: new `P_VERIFY`, review, OWNER-PROCEDURE re-pin) |
| E2. USB drive `/mnt/backup` on streamanator | a manual one-off copy, 4 Dec (`../closeout-20261204/README.md` §1:12-14, 22) | 931.5G portable SSD | manual, one file | through streamanator | byte-identical to a dump that passed a full restore with 12/12 parity (`closeout-20261204/README.md`:84-90) | not an endpoint: it hangs off streamanator (same refusal); manual recovery evidence only |
| E3. production `/home/arm/backups` | the nightly scheduled backup (02:20, `deploy/afldb-backup.timer`:9) and its weekly restore test | production disk | newest 14 (`AFLDB_BACKUP_KEEP`, `scheduled-backup.sh`:15, 46) | production `arm` | weekly restore verification (above) | on-host, not off-host: refused by the wrapper |
| E4. HomePi | named in earlier records | — | — | — | none in this repository | outside this project (closeout §6; `blockers.md`) |
| (not infrastructure) the workstation runner | the GAP-029 runner route used for the ISSUE-350 opening (`issues/closed/AFLDB-ISSUE-350.md`:177-179); G0b there is ISSUE-332's settle-liveness statement, not a backup receipt | — | — | — | — | not a backup endpoint; Windows, so it fails the host conditions (Debian/Ubuntu cron, `/usr/bin/python3.12`) |

**Assessment and recommendation (asked for by the owner; a recommendation is not a nomination, and the owner decides).** Of the
existing infrastructure only **E1** exists, runs on a schedule, receipts each night and has repeated restore proof; capacity and retention
are ample. E2, E3 and E4 are not candidates under any reading. E1 is **not** eligible under the owner's own 5 Dec criteria, so the two
decision paths are:
- **Path P-existing:** the owner accepts E1 in writing, with these facts in view: a compromised streamanator `arm` could forge the off-host
  receipt G0 trusts (QUALIFY-OFFHOST §0); the release operator's own sessions hold `arm` on streamanator, so that receipt is not
  independent of the party running the release; and it reverses Astra's r9 merge blocker 1 (the wrapper enforces an owner-qualified
  endpoint and refuses streamanator; `issues.md` ISSUE-351 Open Issues row, r9), so the `DENY_RE` / `QUALIFIED-ENDPOINT` / `P_VERIFY`
  change needs Astra's review. Then the owner's G0 install (OWNER-PROCEDURE Phases 0–3).
- **Path P-new:** the owner keeps Q1–Q5 as decided on 5 Dec; no existing item qualifies and a new, independently administered machine is
  needed (QUALIFY-OFFHOST §1), which no realistic schedule completes before 1 Jan (§8).

The most appropriate existing endpoint is E1, because it is the only one; it is eligible only through P-existing. If the owner wants a
release before the ISSUE-410 rollover, P-existing is the only path that can deliver it; whether that risk is acceptable is the owner's
judgement, not this record's.

## 8. D-R3: earliest supported release windows and the blockers

**Objective:** CAND-M (which carries ISSUE-410) serving on production before 2027-01-01T00:00Z = **11:00 AEDT Fri 1 Jan 2027**; after
that, every player whose last match was in 2026 shows a closed span ("2018–2026") until a release (ISSUE-410: Low, display only; the
profile's ISR window is 3600 s). Australia/Melbourne is +11:00 (AEDT) throughout; daylight time ends 4 Apr 2027.

**Fixed timing on production and the off-host side** (each a reason a window avoids that time): nightly backup 02:20
(`deploy/afldb-backup.timer`:9); off-host pull 03:10 (streamanator cron); weekly restore verification Wed 03:30
(`deploy/afldb-backup-verify.timer`:7); AFL Tables settle 04:30 and AFL API settle 05:00, observed finishing about 05:07
(`deploy/afldb-settle-afltables.timer`:13, `deploy/afldb-settle-afl-api.timer`:16); ISR prune at :07/:22/:37/:52
(`deploy/afldb-isr-prune.timer`:10); the hourly settle check from streamanator at :17 (so no new production connection at :16–:18,
RUNBOOK §2). Sitting shape (RUNBOOK §2): a window of at least 120 minutes, cutoff at least 60 minutes before its end, restart deadline
1–30 minutes after the cutoff, latest rollback start 15 minutes before the end; row 5a adds a backup and a one-transaction migration.
G0 on the sitting day D needs D's own qualifying 03:10 receipt at the qualified endpoint; row N needs D+1's receipt and the owner on
D+1 morning (RUNBOOK row N). A typical window: **20:00–22:00 AEDT**, cutoff 21:00, restart deadline 21:05, latest rollback start 21:45
(the 2 Dec shape moved one hour earlier); a daytime alternative is 10:00–12:00 (after the 05:07 settle, clear of the 02:20–05:10 work).

**What still has to happen, in order, before any dated sitting** (none can be done by Claude without new owner input):

| # | Prerequisite | Who | Minimum time |
|---|---|---|---|
| 1 | Finish this re-pin: harness reruns at T, independent review and fixes (done 22 Dec, §4a, §10); merge this record, which P3's `TC_EVIDENCE` names | Claude, then the main session's merge | 22–23 Dec |
| 2 | D-R2 decision (§7) | owner | — |
| 2a | The owner's read-only check of the serving `release.json` `migrationHead` (RUNBOOK §5 item 12; P1 STOPs without it) and the decision on DEV evidence for the Classic bundle (§5 item 10) | owner | minutes, any day |
| 3 | P-existing: reviewed verify-packet change (`DENY_RE`, `QUALIFIED-ENDPOINT` pin for streamanator, new `P_VERIFY`) with the owner's written risk acceptance, **and Astra's review of that change**; best made in the same revision as #7 so the wrapper is changed once. P-new: provision and attest a new host (QUALIFY-OFFHOST §1–§4) | owner + Claude | A: one day; B: days |
| 4 | OWNER-PROCEDURE Phases 0–3 on production (root console; the G0 verifier bundle install) and the endpoint install | owner (sudo, production) | one attended session |
| 5 | The first genuine scheduled 03:10 receipt after qualification; `candidate-version` and `candidate-g0` exit 3 COMPLETE; the qualification record, a second reader, the pin commit, merge, tag move | owner + Claude | the next 03:10 after #3–#4 |
| 6 | Independent release review of `a21eeb05..3439bb3f` (692 paths) or the owner's written decision to credit the per-issue reviews (RUNBOOK §5 item 8a) | owner / external | one to two days |
| 7 | Re-dating for D: the seven literals, the wrapper's release rule and `P_VERIFY`, a new `SREV4` and manifest, the harnesses' DATED branches (phase4 `op-p4-clock` needs a 119-state fixture), Astra's review of the dated revision (§5 item 8b) | Claude + Astra | one day after #2–#6 |
| 8 | The §6 approval file, merge by merge commit, tag move, the owner's clone at it | owner | same day as #7 |

**Earliest eligible windows (P-existing, every external step landing on its first possible day):**
- **Sun 27 Dec 2026, 20:00–22:00 AEDT**: only if #2–#4 happen on Wed 23 Dec, the counted 03:10 receipt is Thu 24 Dec, #6 is done
  by Sat 26 Dec and #7–#8 on Sat 26/Sun 27 Dec. Holidays make this unlikely.
- **Earliest possible if every external step lands on its first day across 25–28 Dec: Tue 29 Dec or Wed 30 Dec 2026, 20:00–22:00 AEDT**,
  with row N the following morning; this keeps one fallback day. Nothing in this record shows the 25–28 Dec steps (Astra's two reviews,
  the release review, the owner's production installs) will land then; each one that slips moves the window by at least a day.
- **Last supported day before the rollover: Thu 31 Dec 2026.** A sitting then leaves no recovery slack before 11:00 1 Jan, and row N
  falls on New Year's Day morning; not recommended except as the fallback.

**P-new (a new independent host)** cannot complete #3–#5 before 1 Jan on any realistic schedule: the release would follow in
January 2027 and ISSUE-410's label flips at 11:00 1 Jan until then (display only).

**Genuine blockers (no window is GO until each is met):** the D-R2 decision and the qualification it implies; production Phases 0–3
(owner, sudo on production; outside this stream's authority); the independent release review of `a21eeb05..3439bb3f` (or the owner's
crediting decision); Astra's reviews of the re-pin and of the dated revision; the DEV-evidence question for the Classic bundle (RUNBOOK
§5 item 10); the owner's dated approval and attendance (sitting and next morning). Nothing in this list waits on a timer other than
the 03:10 receipts.

## 9. Candidate tree, remaining production blockers and the owner decisions needed

**Candidate tree: unchanged.** No edit in this work touches `src/`, `tools/`, `deploy/`, `tests/`, `package*.json` or `next.config.ts`;
CAND-M `3439bb3f` stays the candidate (D-R1b). One possible tree change is identified and **not made**: a mechanical D-R5 guard in the
GAP-029 wrapper (§6). It is an owner decision and would need a new candidate.

**Remaining production blockers (none is in this stream's authority):** D-R2 and the qualification it implies (§7); production
OWNER-PROCEDURE Phases 0–3 (owner, sudo on production); the independent release review of `a21eeb05..3439bb3f` (692 paths) or the
owner's written decision to credit the per-issue reviews (RUNBOOK §5 item 8a); Astra's review of this re-pin (`SREV4` `bb6bcb24`,
item 8b) and later of the dated revision; the DEV-evidence question for the Classic bundle (item 10; superseded the same day, see §11: DEV now serves the
CAND-M application tree with `classic` stored); the re-dating for the chosen day, the §6 approval, merge by merge commit and the tag move; the attended sitting and
row N the next morning.

**Owner decisions needed:**
1. **D-R2:** either P-existing: accept in writing the root-equivalence risk of streamanator's 03:10 pull store as the G0 endpoint (then a
   reviewed `DENY_RE` / `QUALIFIED-ENDPOINT` / `P_VERIFY` change and its Astra review follow), or P-new: keep Q1–Q5 and nominate a new independently
   administered host (no release before 1 Jan then).
2. **D-R3:** the sitting day and window (earliest possible Tue 29 or Wed 30 Dec, 20:00–22:00 AEDT, only if every external step lands on its first day; §8), and attendance on D+1 morning.
3. **Release review:** commission the independent `a21eeb05..3439bb3f` review, or credit the per-issue reviews in writing.
4. **Serving `release.json` (RUNBOOK §5 item 12):** run the one read-only check before dating; expected `118_fixtures_unconfirmed_participants.sql`.
5. **DEV evidence (item 10):** ~~accept the isolated Classic build evidence of §4 in place of DEV serving CAND-M, or require a DEV deploy
   of CAND-M with `classic` stored first.~~ **Superseded (§11):** the DEV deploy of CAND-M's application tree with `classic` stored is done; the
   dated revision decides whether to re-derive `TREE_APP_DEV` from it.
6. **Optional:** whether to add the mechanical D-R5 guard (§6), which means a new candidate and a repeat of this re-pin.

## 10. Independent review 2 and its disposition

`afldb-reviewer`, 22 Dec, of the re-pinned bytes, harnesses, this record and the ledger edits:
`documentation/plans/PLAN-issue351-candm-repin-REVIEW2.md`, **PASS-WITH-MED** (no CRIT/HIGH; G-001…G-011 MED, G-012…G-015 LOW). It
confirmed every pin, the P2/P3b/rollback/m119 logic against the real lifecycle output, and every count. No finding needs new script
bytes; `SREV4` `bb6bcb24` stands. Fixes landed in the RUNBOOK and records at T3 `151af312` (printed-check 76/0, succ4 13/13 there);
the re-pin record lists them per finding. Residuals, stated plainly:
- **G-004 (P3 resolver in its shipped form).** The lifecycle ran `--check` with the DSN exported (`scripts/candm-life.sh`:181, whose
  comment "exactly as P3 will check it" overstates this; the executed driver is left unedited as evidence). In P3 the DSN comes from the
  checkout's `.env` through `@next/env` `loadEnvConfig(dir, false)` (`tools/build/resolve-site-design.ts`:233-238). CAND-M's lock pins
  `@next/env` 16.3.1 (`package-lock.json`:1133-1135); in that version's `dist/index.js` the loader writes nothing to stdout (its only
  output is `console.error` on a parse failure, stderr), so P3's stdout compare sees one JSON line. The `.env` path itself is unrun; a
  failure would be a fail-closed STOP at row 6, after 119 is applied and before any build (a D-R5 state, §6).
- **G-007 (disposable resources).** The lifecycle workspace `/mnt/ssd/afldb-c1222b-351-candm` and `.drv`/`.stage` were removed 22 Dec
  17:46 AEDT after the checks (session output `removed: no afldb-c1222b* left`); the m119 workspaces
  `…/repin-candm-m119-20261222T070120Z` (run 1, no cluster) and `…T070250Z` (run 2; cluster stopped, no `postmaster.pid`, no process
  inside) were removed 22 Dec (session output `removed`); no `repin-candm*` workspace is left. The d4p4 harness used Docker
  (`--network none`, its own image, removed: residue 0) and rehearse-d4 its own systemd user unit (residue `units=0 unitfiles=0`).
- **G-013.** `release.mjs` `check-node-modules` compares the installed tree's hidden lockfile (`node_modules/.package-lock.json`), which
  has no root package entry, so CAND-M's root-only `engines` change does not affect it (reasoning; not separately run on the 984b4422 tree).
- **G-015.** 20 DB-free unit tests did not run their assertions (missing git-ignored snapshots, §3); "qualified" in the ledgers is
  qualified by that statement.

## 11. Addendum (main session, 22 Dec 2026, after this record): DEV now serves the CAND-M application tree

After this stream finished, the owner applied decision A (stored DEV design back to `classic`, 17:12 AEDT) and the main session deployed
origin/main `210ebdc6` to DEV through the normal release route: **`210ebdc6e781-5U-E3z1ZQ8rxgktERSecF`**, Classic baked from the stored
selection (`-AcceptSiteDesign` not used), rollback `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6`
([record](../cycle-20261222-dev-deploy-r2/README.md)). `git diff --name-only 3439bb3f 210ebdc6` lists only `docs/` files and the three
ledgers (PR #95, records), so DEV serves CAND-M's application tree. The DEV release printed the same ledger contract (119, names digest
`e8692e64e5224fef`; base 118, pending 119). Item 10's condition, "DEV serving CAND-M with `classic` stored", is therefore met, and owner
decision 5 of §9 is superseded. Whether `TREE_APP_DEV` is re-pinned from DEV, or the `TREE_APP_CAND` self-pin is kept, is left to the
dated revision and its Astra review. No packet byte or pin of this record was changed by this addendum.
