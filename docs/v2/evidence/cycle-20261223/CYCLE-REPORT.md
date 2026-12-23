# AFLDB development cycle, 23 December 2026: report

Owner-authorised day cycle following the overnight cycle of 22–23 Dec. Planning targets (not approvals): release Wed 30 Dec
2026 19:30 AEDT, fallback Thu 31 Dec. **Production was not contacted by anyone.** CAND-M `3439bb3f` (the ISSUE-351 release
candidate) is unchanged and frozen; nothing merged this cycle is in it. No owner decision is recorded as made, except OD-N4,
answered "not yet" by the owner's 23 Dec instruction (quoted in §4.5).


## 1. Executive summary

- **Five PRs**, each independently reviewed (#112-#114 merged at the reviewed head; #111 at its fix head after RR's single MERGE-WITH-FIXES round; #115 at `1cba58ad`, RP having passed `c68b4591`, the later commits documentation and evidence only): #111 (ISSUE-351 records), #112 (ISSUE-422 fix,
  ISSUE-414 N-1), #113 (ISSUE-411 verification and fixes), #114 (ISSUE-406 admin focus, open-issue triage), #115 (ISSUE-421
  + ISSUE-419, migration 120; merged after the consolidated validation, `origin/main` `85b96b41`).
- **Consolidated validation PASS** (Stream V, Linux, Node 22.23.2): every lane exit 0 or its documented by-design refusal, except the repo E2E suite (163 / 24 / 3, exit 1; its 24 failures are a subset of the base build's 25 on the same data); no candidate defect (§7.1).
- **Resolved:** ISSUE-422 (a real regression: the per-row accepted Brownlow reader crossed PostgreSQL's JIT threshold; now
  per season, ~200 ms → ~40 ms) and ISSUE-421 (append-only adjudication ledger, replay and promotion gates; one owner item
  open: the production residual-loss count before the next promotion).
- **Still open, advanced:** 351 (D-R2 Option 2 confirmed and refined; migration 119 privilege review; OD-12 text), 406
  (admin G-1/G-2 fixed), 411 (all four designs verified on isolated builds; four layout fixes; DEV needs no Caddy change), 414 (N-1 locked),
  419 (audited reopen and decision history; owner Q1/Q5, confirm Q2–Q4).
- **DEV deployed once** to `a46d891799eb-AQCXt31AyXDW5E09JghCr` (`main` `a46d8917`), with DB fingerprints and the admin census
  byte-identical before and after. Migration 120 is **not** on DEV.
- **No new issue ID.** Follow-ups were recorded inside the issue entries. Open issues: 18 → 16.

## 2. Main and DEV revisions

| | Start | End |
|---|---|---|
| `origin/main` | `8aaf8be0` (PR #110) | `85b96b41` (PR #115; the records PR merges on top of it) |
| DEV release | `210ebdc6e781-5U-E3z1ZQ8rxgktERSecF` (Classic) | `a46d891799eb-AQCXt31AyXDW5E09JghCr` (Classic) |
| DEV migration ledger | 119 | 119 (migration 120 not applied) |
| CAND-M | `3439bb3f` | `3439bb3f` (frozen; unchanged) |

## 3. PRs and merge commits

| PR | Scope | Branch head | Merge | Review (final) |
|---|---|---|---|---|
| #111 | ISSUE-351 D-R2 assessment, release-prep refresh, migration 119 privileges (records only) | `939d0f1a` | `c89a1d4f` | RR MERGE-WITH-FIXES (1 MED, 7 LOW), all applied |
| #112 | ISSUE-422 accepted Brownlow reader per season; ISSUE-414 N-1 engine lock | `1753e5fa` | `474141a4` | RT round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #113 | ISSUE-411 verification and layout fixes | `4cbe947b` | `386a89b5` | RX round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #114 | ISSUE-406 G-1/G-2 admin focus reveal; open-issue triage | `15b6497d` | `a46d8917` | RO round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #115 | ISSUE-421 adjudication ledger (migration 120) + ISSUE-419 reopen and history | `1cba58ad` | `85b96b41` | RP round 1 MERGE-WITH-FIXES, round 2 MERGE |
| (records) | This report and the ledger (`issues.md`, `IssuesIndex.md`, `CHANGELOG.md`) | `claude/c23-records` | the next `main` merge (see the PR) | coordinator check of every figure against the returns |

## 4. Per-issue outcomes

### 4.1 ISSUE-421: RESOLVED on merge of PR #115 (Medium, data / promotion)
- **Cause (traced, reproduced end to end):** `data_issues` is import-writable with no promotion-inventory entry, and the
  writers honour only resolutions in the same database, so every human resolution reopened after a rebuild and promotion
  and `players.dob_disputed` was set again.
- **Fix (option (a), chosen by stream P to meet the owner's 23 Dec requirement; no formal owner choice among (a)/(b)/(c)):** migration 120 `data_issue_adjudications`, an append-only ledger keyed on the stable subject
  with an evidence fingerprint; triggers refuse UPDATE/DELETE for every role; reinstated on promotion;
  `tools/migration/replay_data_issue_adjudications.ts` re-applies standing acceptances and never undoes a concurrent reopen;
  new read-only gates `--phase adjudications` (replay outstanding) and `--phase pre-cutover` (lists and refuses unledgered
  human resolutions unless the exact count is acknowledged).
- **Evidence:** E2E (real rebuild, real promotion plan, replay, changed evidence) 12/12; gate FAILS with 6 pending before
  the replay and PASSES after; race test fails on the pre-fix path (34/1/0) and passes on the branch.
- **Open owner items:** the production residual-loss count (`docs/production-promotion.md` §3) before the next promotion
  (not run; shared DEV held 0 such rows); acceptance of migration 120's `afldb_app` read of the ledger (like OD-12);
  the DEV 119 → 120 transition approval.
- **Follow-up (LOW, no ID):** RP R2-LOW-2 lock order in `reopenDiscrepancyLocked` (a possible detected deadlock, 40P01,
  rolls back whole; nothing written incorrectly). Recorded under ISSUE-419.

### 4.2 ISSUE-419: open (Medium, admin / data quality)
- Audited "Reopen this acceptance", per-row decision history, "not yet replayed" state and banner (PR #115); R2-L1 layout
  fixed at 390 px.
- Q2, Q3 and Q4 addressed by the implementation; **owner to confirm each**. Q1 (adopt source date; recommended no) and
  Q5 (`dob_internal_conflict`; recommended defer) are the owner's.
- The round-1 page is on DEV (since `a46d8917`); migration 120 and the reopen/history are not.
- **Caution stands:** no production acceptance until migration 120 is deployed there and the owner confirms Q3.

### 4.3 ISSUE-411: open (Low, public fixtures enhancement)
- All four designs verified on isolated production builds: 32/32 requirement checks each; dates and times 135/135 against
  the raw feed; fixtures change no statistics (57 tables, 111 reader outputs hashed).
- Four rendering defects fixed (label note page scroll at 360 px; pinned-Home overlap and wrapped dates; club panel date on
  four lines; Club Archive hovered-row Home cell).
- **DEV needs no Caddy change** (live DEV Caddyfile has no path-shape deny; confirmed by the coordinator; nothing changed).
  On DEV after the deploy: `/seasons/{2027,2026,1990}/fixtures` 200; anonymous via Caddy → `/beta`; `/admin*` →
  `/admin/login`; revalidate GET 405, POST without secret 401. DEV data shows no season link or club panel (no 2027
  `seasons` row, 2 visible 2027 fixtures).
- Owner: D-411-1..12 (decision table), and a new question: list one club's whole season (recommended: a client-side club
  filter, else accept). Residual note recorded for the DEV proxy owner: DEV relies on Caddy's default `X-Forwarded-For`
  handling, not the `header_up` lines `docs/deployment.md` describes for the tracked files.

### 4.4 ISSUE-422: RESOLVED (Low, test performance ceiling)
- Real regression since `4a2eea89` (21 Oct): `acceptedBrownlowRowsSql()` evaluated the acceptance predicate per vote row;
  plan cost ~134,000 > `jit_above_cost` 100,000, so six statements JIT-compiled (~84 ms each).
- Fix `c1fb530c`: semi-join over accepted seasons; identical rows (16,120 = 16,120; review RT proved equivalence over 108
  season states). One statement 195-233 ms → 37.5-46.5 ms; plan cost 138,433 → 3,889. A load-independent test pins the
  plan below the JIT threshold. Ceilings unchanged.
- Follow-up (Low, no ID): `query-builder` single-sample 1,000 ms bound with 5% headroom under load.

### 4.5 ISSUE-414: open (Low, rehearsal guard)
- R414 N-1 fixed: `process.binding('crypto').setEngine` locked, fail-closed; `db-test-rebuild` 1,221/0/1 on Node 22 (1,218/2/1
  with the old guard).
- OD-N4 answered "not yet" by the owner's 23 Dec instruction: "Retain Node 22 as the only qualified runtime. Do not adopt the
  pending Node requalification branch yet. Preserve the branch and evidence." `claude/on-414` (`8c6ae2f1`) untouched.
- Still open: one end-to-end policy-v3 rehearsal on Node 22.23.2 (R414 MED-3). Optional follow-up RT LOW-5 (engine-less
  OpenSSL build would be refused: fail-closed).

### 4.6 ISSUE-406: open (Low, keyboard focus)
- Admin G-1 (Firefox 390 tab bar: 7 → 0) and G-2 (Chromium 390 `/admin/nl-search` table: 30 → 0) fixed by
  `AdminFocusReveal` (admin only; public captures byte-identical 16/16).
- WebKit 26.5 (not Safari): 0 covered steps on public Classic. Widths 320-1024 probed.
- Owner: public Classic Firefox residual (recommended: apply `revealEdgesPastFixedBars` as a Classic change), Chromium
  sideways public tables, Safari on hardware, Windows Firefox 390 Tab through `/admin/settings` (owner eyeball; see §6).

### 4.7 ISSUE-351: open (Medium, release)
- Independent D-R2 assessment (§8), release-prep latest-date table for 27 prerequisites, reference check (73 forms; 0 out of
  range), packet identity holds at `main` (`scripts/` tree `7eacd2bc` = `SREV4` `bb6bcb24`).
- Release inputs from other streams: ISSUE-384's `bcc49760` is not in CAND-M (2027 rounds 1-2 first-kick-goal links get
  no match on a CAND-M production unless a later release lands before 17 Mar 2027); migration 120 follows CAND-M, so if
  CAND-M ships first the GAP-029 production profile moves its base to 119 and pending list to 120 (record in the CAND-M
  release record, RP INFO-1).

### 4.8 Migration 119 privileges (OD-12)
- 119 grants `afldb_app` table-level SELECT on `player_link_resolutions` (12 columns) and `data_overrides` (9 columns), and
  nothing else (no write, sequence, default privilege or role change).
- **No CAND-M production path needs it:** every CAND-M read runs as `afldb_import` or `afldb_auth`; the only `afldb_app`
  consumer is the DEV/test DraftGuru bridge gate. New exposure: `player_link_resolutions.note` (curator free text), retired
  override payloads, admin ids.
- **`main` (ISSUE-419) depends on it:** the discrepancy page reads `player_link_resolutions` via `afldb_app`. Any later
  narrowing must first move those reads.
- **OD-12 statement:** `docs/v2/evidence/cycle-20261223/351/MIGRATION-119-PRIVILEGES.md` §6 (text for the owner to sign;
  not recorded as made). Recommended: accept for CAND-M; optionally alternative A (a DEV/test-only gate role) after the release.

## 5. DEV deployment and rollback identity

| Item | Value |
|---|---|
| Deployed | `a46d891799eb-AQCXt31AyXDW5E09JghCr` (`main` `a46d8917`), 23 Dec 2026 02:41–02:51Z (13:41–13:51 AEDT) |
| Rollback (previous) | `210ebdc6e781-5U-E3z1ZQ8rxgktERSecF` |
| Assess | READY, exit 0: `/mnt/ssd/afldb/records/deploy-preflight/20261223T024103Z-streamanator-210ebdc6e781-assess-1796016.txt` |
| Execute | exit 0: `/mnt/ssd/afldb/records/deploy-preflight/20261223T024146Z-streamanator-210ebdc6e781-execute-1800877.txt`; MainPID 1832536 |
| Backup before | `afldb_dev-20261222T233336Z.dump`, BACKUP-VERIFIED (isolated restore), `/home/arm/backups/afldb-c1223-devdeploy-20261222T2332Z` |
| Migrations | 119 → 119 (none applied) |
| Site design | stored Classic (`updatedAt` unchanged); build bakes classic (db; `release.json` records the source the build read, `env`); in-script and cold site-design checks PASS Classic; Footy Record, Stats Desk, Club Archive READY |
| After checks | BUILD_ID on all 4 workers (16 requests); health ok; readiness all true; DB fingerprints and admin census byte-identical before and after; telemetry 2295/73 unchanged; ISSUE-410 career 19/0 + AFLW PASS; fixtures routes and protections (§4.3) |
| Caddy | no change needed, none made |
| Migration 120 | NOT on DEV; the next DEV deploy needs the owner's approved 119 → 120 transition (`-ExpectedLedgerBefore 119 -ExpectedLedgerAfter 120`) |

## 6. DEV browser results

Against live DEV (release `AQCXt31AyXDW5E09JghCr`, loopback 3100, beta claim, consent declined), Firefox 153 and Chromium 151 at
390 and 1440 px (`dev-deploy/out/br/`):

- **ISSUE-407 search:** `/search` Tab walk forward and back, 0 focus rings covered, partial or under the list (Firefox 30
  steps, Chromium 18 / 22); typed list opens, Escape closes, Enter and option click go to the player. Suggestions-list
  scrollbar press keeps the list open with focus in the field (Chromium; Firefox has 0-px overlay scrollbars, so the list
  edge press is checked instead, also PASS).
- **ISSUE-406 / 420 public:** 0 covered focus steps on the search walk; the trail routes return their expected status in
  both engines; Classic has no design menu toggles (expected).
- **ISSUE-411:** Classic `/seasons/{2027,2026,1990}/fixtures` screenshots at 1280×800 and 390×844
  (`dev-deploy/screens/`), reviewed: correct heading, summary and plan notice, round chips, round tables, unconfirmed
  "Date TBC" / "TBC", cancelled status with reason; the mobile tables scroll sideways with the edge fade.
- **Not done on DEV:** admin pages (406 G-1/G-2 and `/admin/settings` Firefox 390). They need an admin sign-in, and no
  admin enablement is authorised. Covered on isolated builds by Stream O and Stream V; a Windows Firefox 390 Tab
  through `/admin/settings` stays an owner eyeball item.

## 7. Test totals

Host streamanator, Node 22.23.2 unless stated. A skip is not a pass; expected failures are labelled.

| Stream | Revision | Check | Passed / failed / skipped | Exit |
|---|---|---|---|---|
| T | `78f6ee79` | DB-free full suite | 14,770 / 0 / 24 | 0 |
| T | `78f6ee79` | Integration list per-file, seeded copy (105 files) | 3,846 / 3 / 84 (3 = tier-P Gridley G-a, G-b, N7; Coleman refuses by design) | 1 (expected) |
| T | `3cb03205` | Brownlow-reader integration files per-file | 464 / 0 / 4 | 0 |
| T | `3cb03205` | `brownlow-pending-populated` dedicated step | 4 / 0 / 0 VERIFIED | 0 |
| T | `3cb03205` | `db-test-rebuild` | 1,221 / 0 / 1 | 0 |
| T | `c1fb530c` | `club-comparison` alone, quiet ×3 / under load ×3 | 71 / 0 / 0 each | 0 |
| T | `c1fb530c` + old reader | discrimination (quiet / load) | 70 / 1 / 0; 69 / 2 / 0 | 1 (expected) |
| T | `c1fb530c` | `workflow-preflight`; guard reproducer | 92 / 0 / 0; 61/61 | 0 |
| X | `bf9240e7` | DB-free full suite | 14,773 / 0 / 24 | 0 |
| X | `bf9240e7` | Focused (fixtures, site-design, parity) | 1,887 / 0 / 0 | 0 |
| X | `47161352` | Fixtures integration (4 files, seeded tier S copy) | 99 / 0 / 0 | 0 |
| O | `490849db` | DB-free full suite | 14,770 / 0 / 24 | 0 |
| O | `490849db` | Focused (site-design, parity, settings) | 1,900 / 0 / 0 | 0 |
| O | `8aaf8be0` | Triage integration (awards-reload-links, brownlow-pending-projection, brownlow-season-attachment) | 132 / 0 / 0 | 0 |
| P | `4cdafe8c` | DB-free full suite | 14,780 / 0 / 24 | 0 |
| P | `efe3a3d8` | Focused integration (6 files) | 266 / 0 / 7 (the 7 run as receipts) | 0 |
| P | `efe3a3d8` | Receipts | 7 / 0 / 0 | 0 |
| P | `efe3a3d8` | E2E survival | 12 / 12 checks | 0 |
| P | `efe3a3d8` mutated | MED-1 mutation (race test must fail) | 34 / 1 / 0 | 1 (expected) |
| P | `92d50ef5` | DB-free files reading `docs/production-promotion.md` | 1,013 / 0 / 0 | 0 |
| T, X, O, P | each final code | typecheck; lint gate (338 in 43 = ratchet baseline) | pass | 0 |
| R | — | none (records only) | — | — |
| coordinator | `a46d8917` | DB-free in the bare deploy workspace | 14,621 / 119 / 25: all environmental (no `.venv` psycopg, 11 files; missing `data/sources`, 16) = the known overnight 119 set; not authoritative | 1 |

### 7.1 Consolidated validation (Stream V, `claude/c23-integ` = `main` `386a89b5` + `claude/c23-406` `15b6497d` + `claude/c23-421` `c68b4591`)

Candidate `570c90cc`. Merged `main` `85b96b41` differs from it in 7 documentation files only (PR #115's runbook fix and
evidence after `c68b4591`; the doc-reading DB-free suites ran 1,013 / 0 / 0 at `1cba58ad`). Host streamanator, Node 22.23.2,
Python 3.12.3 + psycopg 3.3.4, PostgreSQL 16.16, clean clone with the snapshots staged by name. Evidence:
`validation/` (Stream V return, logs and reports).

| Lane | Result | Exit |
|---|---|---|
| Typecheck | pass | 0 |
| Lint gate | ratchet 338 errors / 43 files = baseline | 0 |
| DB-free, source root | 221 files, 14,795 / 0 / 22 | 0 |
| DB-free, no root (`npm run test:unit`) | 14,793 / 0 / 24 (skips = testing.md §9; Brownlow B1, B2 blocked, not passed) | 0 |
| ISSUE-418 ladder label contract | 132 PASS / 0 FAIL | 0 |
| Seeded rebuild through the migration runner, migration 120 | `AFLDB-FINAL-VALIDATION PASSED: 91 checks`, ledger 120, 876 s | 0 |
| ISSUE-421 gates (read-only), rebuilt DB / bridged base / overlay | replay PASS (pending 0); unledgered-resolutions PASS (0); table present, 0 rows, both triggers | 0 |
| Integration per file, tier P copy | 105 files, 3,851 / 0 / 84 | 1 (by-design Coleman refusal only) |
| Integration per file, seeded copy | 3,848 / 3 / 84 (G-a, G-b, N7 by design; identical skip titles) | 1 (by design) |
| Release-gates alone | 87 / 0 / 0 | 0 |
| Dedicated suites | VERIFIED: OD-5 74; Brownlow pending 4; Gridley tier P 1,223; Brownlow strict 8 + 3 (root), 5 + 3 and 1 + 2 blocked (no root, ISSUE-413); Coleman 28 (schema-only; populated negative control correctly NOT VERIFIED); match-lock 1; receipts 7 (base at 120); lifecycle 17; Phase B 11/11 | 0 |
| New negative tests | 421 no-transfer, changed evidence, race; migration 120 triggers; 422 JIT-plan gate; 51 ISSUE-414 refusals; 406 sticky/fixed-ancestor | 0 |
| Production build | `npm run build` 297 s, 1,520 static pages; fresh DB resolves Classic (db); route smoke as expected; 0 server errors | 0 |
| Browser (Firefox 153, Chromium 151; 390 / 1440) | ISSUE-407: list never covers focus, closes on tab-out; ISSUE-406 admin walks 0 covered (4 routes, both directions); public: one Firefox 390 step on `/seasons/2026` 25 % under the tab bar (the known 406 public residual) | 0 |
| Repo E2E suite (`playwright.config.ts`) | 163 / 24 / 3 on the candidate vs 162 / 25 / 3 on base `8aaf8be0` against the same DB; the 24 are a subset of the base's 25 (production-pinned ids and counts, admin-only Grid Solver on a fresh DB) | 1 (pre-existing, data-pinned) |

Not run: the release lifecycle on a production dump (out of scope), the admin-nav design capture and save specs (they write
designs). No axe suite exists in the repo, so accessibility is verified only by the keyboard walks.

## 8. Backup endpoint (D-R2): comparison and recommendation

Source: `docs/v2/evidence/cycle-20261223/351/D-R2-ASSESSMENT.md` (§4 matrix, §5 prices read 23 Dec 2026).

| Option | Verdict as the G0 endpoint M | Note |
|---|---|---|
| 1. New VPS in production's DigitalOcean account | Conditional, not recommended | Q1 rests on an attestation no record supports; one account compromise reaches both hosts |
| 1/2. New VPS, separate DigitalOcean account | Pass subject to the Q2 condition | about AUD 10.23 a month incl. GST; same provider as production |
| **2. New VPS, separate account at another provider** | **Pass subject to the Q2 condition (recommended)** | BinaryLane about AUD 5.39 or Vultr about AUD 8.53 a month incl. GST (Vultr to be confirmed in the console) |
| 3. Immutable object store (S3 Object Lock / WORM) as M | Fail (no root, cron, journal or verifier: Q5–Q7) | Recommended as an addition after row N: under AUD 0.20 a month |
| 4. Restricted storage endpoint (borg/restic append-only, rsync.net) as M | Fail | Not recommended |
| 5. Existing host (HomePi, workstation) | Fail on the records | HomePi excluded by the owner; the workstation is the `[WS]` trust root |

**Recommendation (Stream R; not an owner decision):** Option 2 refined: a new account at BinaryLane or Vultr (not
DigitalOcean), Melbourne, ≥ 1 GB RAM / ≥ 20 GB local disk, no attached volume or network mount, owner-only MFA, qualified
unchanged by QUALIFY-OFFHOST §2–§4. **Q2 condition:** the provider must document the plan's disk as host-local (not
network block storage); unverified for both providers. Open the account on 23 Dec (activation time is the one new
external risk). Wed 30 needs C2 + C3 by Sat 26 evening with zero slips; Mon 28 evening is the last day for Thu 31.

## 9. Remaining release blockers (CAND-M, ISSUE-351)

Unchanged in order from the overnight report §10, with this cycle's refinements:
1. Owner decisions OD-1 (endpoint, as refined), OD-2, OD-3, OD-4, OD-12 (§4.8), OD-15; Astra starts 8b on `bb6bcb24` (OD-6).
2. Production Phases 0–3 with the E1 pull switch (C2), and endpoint M provisioned and installed (C3), by Sat 26 evening for
   Wed 30 (Mon 28 evening for Thu 31).
3. First genuine 03:10 night (C4), q-vc / q-enrol / q-candidate (C5), qualification record and pin (C6), packet re-dating
   (C8), Phase 4 (C7), Astra review (C10), tag move and `main` freeze (C11), the sitting and row N.
4. After the release: the 383/384/408 data steps (OD-9); the GAP-029 profile follow-up for migration 120 (§4.7).

## 10. Outstanding owner decisions (none recorded as made)

| Item | Question | Recommendation (stream) |
|---|---|---|
| OD-1 (D-R2) | Adopt Option 2 as refined, subject to the Q2 condition; open the account today? | Yes (R) |
| OD-12 | Sign the migration 119 acceptance (`MIGRATION-119-PRIVILEGES.md` §6)? | Accept for CAND-M (R) |
| OD-2, OD-3, OD-4, OD-6, OD-7/7a, OD-8..OD-11, OD-13..OD-15 | As the overnight report §23 | As there |
| Post-release | Add an S3 Object Lock copy after row N? | Yes (R) |
| OD-N4 | Requalification `8c6ae2f1` | Answered "not yet" by the owner's 23 Dec instruction |
| ISSUE-421 | Production residual-loss count before the next promotion; accept migration 120's app read of the ledger; approve the DEV 119 → 120 transition | Run the count before the freeze (P, RP) |
| ISSUE-419 | Q1 adopt source date; Q5 `dob_internal_conflict`; confirm Q2–Q4 | Q1 no; Q5 defer (P) |
| ISSUE-411 | D-411-1..12; per-club whole-season listing; D-411-12 public cancellation reasons | As the decision table; client-side club filter if wanted (X) |
| ISSUE-406 | Public Classic Firefox residual; Chromium sideways public tables; Safari on hardware | Apply `revealEdgesPastFixedBars` as a Classic change, decided together (O) |
| ISSUE-384 | A release with `bcc49760` before 17 Mar 2027, or accept B2-006 for 2027 rounds 1-2? | List it in the 351 release decision set (O) |
| ISSUE-357 | Read the production prune journal, or authorise a production read, for the overdue assessment | — |
| Follow-up (Low, no ID) | `query-builder` relationship-shape case: 1,000 ms bound on one wall-clock sample, 5 % headroom under load (recorded in ISSUE-422) | T proposed a new Low issue now; coordinator: kept inside ISSUE-422 (no new ID this cycle), allocate one before changing the test (median of samples or a plan-shape assertion) |
| DEV proxy | Qualify `docs/deployment.md` for DEV, or add the three `header_up` lines to DEV's Caddyfile | Either (X) |

## 11. Open issues by severity (16)

- **High (1):** 367 (Brownlow year page publishes unaccepted votes; CAND-M release scope).
- **Medium (6):** 332 (2027 operations), 351 (release), 352 (backup and off-host recovery), 357 (ISR cache limits), 376
  (award fan-out), 419 (discrepancy workflow).
- **Low (9):** 362, 383, 384, 405, 406, 408, 409, 411, 414.
- **Resolved this cycle:** 422, 421 (on merge of PR #115).

## 12. Cleanup

- **Workstation:** three stale bash trees from earlier sessions killed at the owner's request (09:50 AEDT; PIDs 5784, 27992,
  7776; no cycle stream affected). Two stale agents from before the cycle closed.
- **Removed (23 Dec, cycle-created only, by literal path):**
  - streamanator `/mnt/ssd/afldb-cycle-20261223` (semaphore, stream workspaces T, X, O, P, M and reviewer leftovers; all clusters
    and servers stopped first; P's synthetic admin credential file went with P; the semaphore log is committed as
    `heavy-semaphore.log`) and the DEV deploy workspace `/mnt/ssd/afldb-c1223-devdeploy-20261222T2332Z` (evidence committed
    in `dev-deploy/`). Three leftover Stream V log-tail watchers on streamanator were stopped first.
  - Worktrees `D:\dev\afldb-c23-{351,422,411,406,421,integ,deploy}`; branches `claude/c23-{351,422,411,406,421,integ}`, local
    and on GitHub (each head confirmed merged into `main`, or for `integ`, equal to `main` but for documentation).
  - Source transport tarballs and bundles under `D:\tmp\cycle-20261223\returns\` (O 2 × 740 MB, P 4, V 379 MB; reproducible from
    Git) and the session scratchpad.
- **Kept:** the DEV backup `/home/arm/backups/afldb-c1223-devdeploy-20261222T2332Z` (verified; keep at least until the next
  DEV deploy); `D:\tmp\cycle-20261223` (cycle record, briefs, returns, reviews; 190 MB); `claude/on-414` (`2aa0635e`, containing `8c6ae2f1`) and its evidence;
  tag `afldb-gate-reviewed` (`0ace82f6`); ISSUE-350, 388 and 331 materials; `.codex/`; unrelated worktrees and processes
  (e.g. the `streamanator_dashboard` server on :8600).
- **Removed after the records merge:** worktree `D:\dev\afldb-c23-records` and branch `claude/c23-records`, and the read-only
  CAND-M worktree `D:\dev\afldb-c23-candm` (detached `3439bb3f`; CAND-M itself is a commit and is unaffected).
- **Processes:** no cycle cluster, server or watcher remains on streamanator (cycle ports 55710-55829 and 3640-3709 free);
  DEV's service is the only AFLDB server running there.
