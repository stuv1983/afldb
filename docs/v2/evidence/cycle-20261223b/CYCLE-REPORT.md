# AFLDB development cycle, 23–24 December 2026 (b, evening): report

Owner-authorised evening cycle under the owner's 23 Dec (b) instruction (§1–§12). **Production was not contacted by
anyone.** CAND-M `3439bb3f` (the ISSUE-351 release candidate) is unchanged and frozen; nothing merged this cycle is in it.
No owner decision is recorded as made, except where the 23 Dec (b) instruction itself makes it: the migration 120 DEV
approval (§2), ISSUE-419 Q1–Q5 (§3), ISSUE-411 A–D (§4), the ISSUE-406 remediation and the development-only axe-core
dependency (§6), ISSUE-414 staying on Node 22 and ISSUE-405 staying preparation-only (§9). **OD-12 is not accepted.**
Sources: the stream returns and reviews under the coordinator's cycle directory, checked against the merged repository.

## 1. Executive summary

- **Seven PRs**, each independently reviewed to a final MERGE round and merged at its pinned, reviewed head (§3):
  #117 (ISSUE-351), #118 (D-R2 and the `offhost-pull.sh` 0700 fix), #119 (open issues), #120 (E2E lanes), #121
  (ISSUE-411 club filter), #122 (ISSUE-419 fixes and the migration 120 DEV evidence) and #123 (ISSUE-406 and axe-core).
  Final `origin/main` is `1dd26324`; the records PR (#124) merges on top of it.
- **Migration 120 was applied to DEV** (owner-approved, DEV only) on 23 Dec 07:40:29Z through the migration-only route
  (ledger 119 → 120). Only the predicted three fingerprint rows changed, and the rollback was rehearsed (§4.1).
- **E2E suite:** the 24 pre-existing failures were traced to test data and environment, with 0 application defects.
  163 / 24 / 3 (exit 1) became 189 / 0 / 3 on the new seeded lane, and the DEV-smoke lane gives 175 / 0 / 3 (§7).
- **Accessibility:** public Classic keyboard-focus residuals were fixed (Chromium wholly covered 4 → 0, partly 108 → 0),
  and an axe-core lane was added: 40 / 0 / 0 on each of the four designs, 0 WCAG A/AA violations (§8).
- **ISSUE-411:** the club filter `?club=` (works without JavaScript, shareable, no ISR fan-out), generic cancellation
  status and fixture-only seasons. 120 isolated-build screenshots plus 6 from DEV (§6).
- **ISSUE-351: a new HIGH release blocker.** Migration 120 on `main` makes RUNBOOK row 5a STOP at the sitting. The
  proposed fix A′ goes into the dated revision C8 and waits on owner decision OD-R1. W30 (Wed 30 Dec) is now unlikely
  (§12).
- **Consolidated validation of `1dd26324` (stream V): no blocker.** Its one Medium finding became ISSUE-427 (§7.1).
- **DEV deployed once** to `1dd263245056-vjr5_HaCN44E-TEZNYNLH` (rollback `a46d891799eb-AQCXt31AyXDW5E09JghCr`; ledger
  120 → 120). All after-checks PASS. The DEV host rebooted itself before the execute, which the cycle did not cause (§5).
- **New issues 423–427** (§15). Open issues: 16 → 19.
- **Privacy:** two stream branches carried authentication-table digests and were deleted and rebuilt clean before any PR.
  127 already-committed evidence files carry such digests, and the decision on them is the owner's under ISSUE-362 (§14).

## 2. Main and DEV revisions

| | Start | End |
|---|---|---|
| `origin/main` | `79c755ae` | `1dd26324` (PR #123; the records PR merges on top of it) |
| DEV release | `a46d891799eb-AQCXt31AyXDW5E09JghCr` (Classic) | `1dd263245056-vjr5_HaCN44E-TEZNYNLH` (Classic) |
| DEV migration ledger | 119 | 120 (migration 120 applied 23 Dec 07:40:29Z; the deploy itself was 120 → 120) |
| CAND-M | `3439bb3f` | `3439bb3f` (frozen; unchanged) |

## 3. PRs and merge commits

| PR | Scope | Pinned head | Merge | Review (final) |
|---|---|---|---|---|
| #117 | ISSUE-351: migration 120 vs the CAND-M sitting (row 5a), the OD-12 decision document, the release-blocker refresh; RR2's LOWs on PR #111's records (records only) | `de9db672` | `082994d6` | RR3: round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #118 | D-R2 provider comparison, enquiry, endpoint runbook and kit; `offhost-pull.sh` keeps the copy directory 0700 (F-B1) | `d1cf8528` | `1acb2405` | RB: round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #119 | Open issues: query-builder `player_match_stats` FK LEFT JOIN (ISSUE-424), ISSUE-414 LOW-5, DEV XFF doc, triage and packets (357, 383, 384, 408) | `e6fae8a6` | `a19b50a6` | RO2: round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #120 | E2E: the 24 failures fixed; seeded, DEV-smoke and production-parity lanes (ISSUE-423) | `f21ad863` | `af29c653` | RE: round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #121 | ISSUE-411 club filter, generic cancellation status, discoverability | `3dd73fb1` | `121fb046` | RF: round 1 MERGE (6 LOW, applied), round 2 MERGE |
| #122 | ISSUE-419 lock-order fix (R2-LOW-2) and validation gaps; migration 120 DEV-apply evidence | `7a0b947a` | `0c03e241` | RQ: round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #123 | ISSUE-406 Classic focus reveal; axe-core lane | `7dd76caa` | `1dd26324` | RA: round 1 MERGE-WITH-FIXES, round 2 MERGE |
| #124 | This report, the DEV deploy record and the ledger (`issues.md`, `IssuesIndex.md`, `CHANGELOG.md`, runbooks 367/376) | `claude/c23b-records` | the next `main` merge | coordinator check of every figure against the returns |

## 4. Per-issue outcomes (owner instruction §2–§9)

### 4.1 Migration 120 on DEV (§2)
- **Approved by the owner for DEV only.** Production approval of 120 and its grants is a separate owner decision.
- **Applied** on 23 Dec at 07:40:29Z by stream Q, through the migration-only route (`sync-dev.ps1 -SkipBuild
  -SkipRestart`), pinned at `79c755ae`. Gate records under `/mnt/ssd/afldb/records/deploy-preflight/`:
  `20261223T074009Z-…-assess-2399743.txt` and `20261223T074029Z-…-execute-2403467.txt`, both exit 0. Post-migration
  parity 120/120. The serving release was not rebuilt or restarted.
- **Backup:** `/home/arm/backups/afldb-c23b-mig120-20261223T0659Z`, verified.
- **Ledger:** 120, last `120_data_issue_adjudications.sql`, checksum `8b28942e…4ccf`. Rows 117–119 are unchanged.
- **Rehearsed on a copy first:**
  - fingerprints: 103 equal and 3 different, exactly the predicted three (`app_readable_tables` 57 → 58,
    `schema_migrations` 119 → 120, `data_issue_adjudications` absent → empty);
  - the documented rollback (`mig120/iso/rollback-120.sql`, one owner transaction) restored 105 / 0;
  - DEV matched the prediction.
- **Checks after the apply:**
  - grants equal to the rehearsal;
  - `afldb_app` holds no write anywhere;
  - the admin census is identical;
  - `--phase adjudications` PASS;
  - the pre-cutover residual-loss count is 0, but the phase refuses overall on the disabled ISSUE-388 admin 21, a
    fixture identity. That is recorded under ISSUE-405.
- Evidence: `docs/v2/evidence/cycle-20261223b/mig120/`. Authentication digests are redacted to counts.

### 4.2 ISSUE-419: open (Medium) (§3)
- The owner decided Q1–Q5, recorded verbatim in the issue.
- Fixed and merged in PR #122:
  - R2-LOW-2 lock order;
  - the validation gaps;
  - LOW-1 try/finally.
- All validation ran on isolated copies.
- DEV holds 0 real discrepancy rows.
- After the DEV deploy, the page `/admin/player-links/discrepancies` sends anonymous and beta-claim-only requests to
  `/admin/login`. No admin signed in.
- **Stays open:** the DEV first use (owner-run writers, a first acceptance of each kind, the writers re-run unchanged)
  is not done. The production obligations also remain: migration 120 and its grants with owner production approval,
  the residual-loss count before the next promotion, the release approval, and `profile.production.env` if CAND-M is
  released first.
- Q5 (`dob_internal_conflict`) → ISSUE-426.

### 4.3 ISSUE-411: open (Low) (§4)
- **Decisions A–D implemented:**
  - A: `?club=` filter. A GET form that works without JavaScript and can be shared, served through a rewrite to a dynamic
    child; the unfiltered page stays ISR. 480 distinct club requests left the ISR store unchanged.
  - B: no public free-text cancellation reasons. They are no longer selected, and an abandoned fixture shows a generic
    status.
  - C: "local time" is kept. `venue.timezone` was investigated (present in 218/218 DEV payloads) and documented, not
    adopted.
  - D: fixture-only seasons are listed on `/seasons`.
- Review RF verified 37 hostile club values and confirmed that the Caddyfiles need no change.
- **DEV smoke 12 / 12** after the deploy (§5). A bare `?club=` serves the cached all-clubs page (200) by design (RF L-4).
- **Stays open:** there is no stored postponed state (D-411-5). Also pending: D-411-1 (zone source) and D-411-7/10/11
  (refresh cadence).

### 4.4 ISSUE-423: opened and RESOLVED (Medium) (§5)
The 24 repo E2E failures were 12 tests × 2 projects, all test-side, with 0 application defects. Their causes:
- production-pinned identities and counts;
- one missing fixture;
- the environment (Grid Solver audience, consent banner);
- stale selectors.

Three false passes were also fixed. There are three lanes:
- seeded;
- DEV-smoke, read-only and enforced by an auto-fixture;
- production parity, which refuses without an explicit flag and an https URL and was not run.

Mutations M1–M3 are detected. Follow-ups, including RE round 2 LOW-R1, are listed in the issue.

### 4.5 ISSUE-406: open (Low) (§6)
- `CLASSIC_FOCUS_SCOPE` and whole-pixel scrolling, with fixes A3–A5 (Club Archive table-cell links and search-button
  contrast; Stats Desk `/draft`; the left-only pinned-cell probe).
- The light faint token was darkened.
- Final numbers are in §8.
- **Stays open for the declared residuals:**
  - Firefox tall table regions (4 steps, consent declined);
  - footer links under the unanswered consent banner;
  - the banner's 40 % cover at 320×568;
  - the designs' Firefox reverse-Tab steps;
  - Stats Desk tall regions and `.try-chips`;
  - Windows Firefox 390 (owner eyeball);
  - Safari on real hardware.

### 4.6 ISSUE-351: open (Medium) (§7)
- **New HIGH blocker and fix A′.** See §12.
- **Migration 119 review and OD-12.** See §11.
- **Migration 120 and the other release-base checks:** only row 5a is affected. The qualification scripts and rollback
  procedures for the migration-119 CAND-M release are not.
- **RR2's independent re-review of PR #111's post-review fixes:** CONFIRMED-CLEAN. LOW-1..3 were applied, with
  `SHA256SUMS` regenerated.
- **D-R2.** See §10.
- **New release-sitting risk (§5):** the DEV host's unattended automatic reboot. It is an owner decision.

### 4.7 Remaining open issues (§9)
- **352:** F-B1 was fixed (PR #118). L-6 (a missed night raises no alarm) and L-7 (the restore check has run only on a
  synthetic dump) are open.
- **357:** the owner-host half of the Phase A assessment is done (410/410 hourly samples OK). The journal half is an owner
  packet.
- **383, 384 and 408:** re-rehearsed at CAND-M on the 23 Dec scheduled off-host production dump (a copy; not production
  contact), unchanged. **384 is explicitly tracked for the pre-Round 1 production release**: the owner chooses (A) a
  release carrying `bcc49760` before Wed 17 Mar 2027, or (B) accepting B2-006 for 2027 rounds 1–2.
- **414:** LOW-5 fixed (`069dcdfc`). MED-3 is infeasible without a new reviewed runtime. **Stays on Node 22.**
- **405:** stays preparation-only. DEV admin 21 makes the pre-cutover gate refuse DEV promotion rehearsals until 405
  closes.
- **362:** the privacy decision (§14).
- **424:** opened and RESOLVED by PR #119 (the ISSUE-422 follow-up). The query-builder relationships use LEFT JOINs over
  the NOT NULL FKs, and load-independent plan tests replace the single-sample timing.
- **332, 367, 376 and 409:** unchanged. The 367 and 376 runbooks gained a 23 Dec status line.

## 5. DEV deployment and rollback identity (§10)

| Item | Value |
|---|---|
| Deployed | `1dd263245056-vjr5_HaCN44E-TEZNYNLH` (`main` `1dd26324`). Execute 23 Dec 16:11:42Z (24 Dec 03:11 AEDT), restart 16:22:16Z, exit 0, run once |
| Rollback (previous) | `a46d891799eb-AQCXt31AyXDW5E09JghCr` |
| Assess | READY, exit 0: `/mnt/ssd/afldb/records/deploy-preflight/20261223T160729Z-streamanator-79c755ae62f6-assess-15355.txt` |
| Execute | exit 0: `/mnt/ssd/afldb/records/deploy-preflight/20261223T161142Z-streamanator-79c755ae62f6-execute-24026.txt` |
| Backup before | `/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z` (`afldb_dev-20261223T155409Z.dump`, ledger 120), BACKUP-VERIFIED (isolated restore 19/19) |
| Migrations | 120 → 120 (none applied) |
| Designs | stored Classic (`updatedAt` unchanged); Classic is the only LIVE design; Footy Record, Stats Desk and Club Archive are READY; in-script and cold site-design checks PASS Classic |
| After checks | all PASS. 16/16 requests across the 4 workers on the new BUILD_ID; health ok; admins byte-identical (no sign-in, no enablement); data fingerprints byte-identical; authentication tables 7/7 EQUAL (compared on the host only); telemetry 2312/73 unchanged; ISSUE-410 career 19/0 + AFLW; ISSUE-411 12/12; protections (anonymous `/admin*`, including the ISSUE-419 page, → `/admin/login`; revalidate GET 405, POST without the secret 401; beta gate); ISSUE-406 walk 0 covered (§8); DEV-smoke E2E 175/0/3, exit 0 |
| Caddy | no change needed, none made |
| Host reboot | at 23 Dec 16:00Z (24 Dec 03:00 AEDT), unattended-upgrades rebooted streamanator for a kernel update, before the gate. The cycle did not cause it. Every before-check was re-taken after the reboot. Recorded under ISSUE-351 as a release-sitting risk |

Record: [dev-deploy/README.md](dev-deploy/README.md).

## 6. Fixture screenshots

- **Isolated production builds, all four designs (stream F):** 120 PNGs in
  `docs/v2/evidence/cycle-20261223b/411/screens/`, mapped in [411/README.md](411/README.md) under "Screenshots". They
  cover:
  - all clubs;
  - a club view (Richmond, West Coast);
  - the unconfirmed opponent and finals;
  - 2026 completed rows linking to matches;
  - a known club with no fixture (Fitzroy) and a hostile value;
  - phone round navigation;
  - the club panel.
- **Live DEV, Classic (stream D):** 6 PNGs in `docs/v2/evidence/cycle-20261223b/dev-deploy/shots/`, at 1280×800 and
  390×844: all clubs, `?club=carlton` and `?club=richmond` (the empty state). See [dev-deploy/README.md](dev-deploy/README.md)
  §4.

## 7. Test totals

Host streamanator, Linux, Node 22.23.2 unless stated. A skip is not a pass; expected failures are labelled.

| Stream | Revision | Check | Passed / failed / skipped | Exit |
|---|---|---|---|---|
| E | `79c755ae` (base) | repo E2E (`playwright.config.ts`) | 163 / 24 / 3 | 1 (the pre-existing failures) |
| E | `f21ad863` | seeded E2E lane | 189 / 0 / 3 | 0 |
| E | `f21ad863` | DEV-smoke lane, read-only and guarded | 175 / 0 / 3 | 0 |
| E | `f21ad863` | DB-free; focused | 14,805 / 0 / 22; 16 / 0 / 0 | 0 |
| B | `cc5b4a7f` | DB-free; deploy-web-unit; harness ×2 | 14,794 / 0 / 24; 47 / 0 / 0; 55 / 0 / 0 | 0 |
| B | pre-fix | F-B1 negative control | 0 / 1 / 46 | 1 (expected) |
| O | `eab7508c` (deleted branch; code identical to `e6fae8a6`) | DB-free (`npm run test:unit`) | 14,794 / 0 / 24 | 0 |
| O | control | T-A5 on the old query | 24 / 1 | 1 (by design) |
| F | `3dd73fb1` | DB-free; fixtures integration; build checks | 14,842 / 0 / 24; 101 / 0; 84 / 0 | 0 |
| Q | `517331bd` (deleted branch; code identical to `7a0b947a`); `9b524a46` (LOW-1) | DB-free; receipts; focused integration (r3); LOW-1 try/finally | 14,793 / 0 / 24; 7; 67 / 0 / 0; 32 / 0 / 0 | 0 |
| A | `7dd76caa` | DB-free; axe four designs | 14,854 / 0 / 24; 40 / 40 each | 0 |
| D | `1dd26324` on DEV | DEV-smoke E2E | 175 / 0 / 3 | 0 |

### 7.1 Consolidated validation (stream V, final `main` `1dd26324`; phase-1 lanes at `0c03e241`, which `..1dd26324` does not touch under `src/db`, `tools` or `tests/integration`)

| Lane | Result | Exit |
|---|---|---|
| Typecheck; lint gate | clean; 338 / 43 (baseline) | 0 |
| DB-free, source root / no root | 14,856 / 0 / 22; 14,854 / 0 / 24 | 0 |
| Seeded rebuild with migration 120 | `AFLDB-FINAL-VALIDATION PASSED: 91 checks` | 0 |
| Integration per file, tier P | 3,847 / 9 / 84: 6 = V-1 (ISSUE-427), 3 = V-2 statement timeouts under host load, plus the Coleman file-level refusal by design. Focused re-runs: `draftguru-import` 35 / 0 / 0, `player-matching` 27 / 0 / 0 | 1 |
| Integration per file, seeded | 3,852 / 4 / 84: G-a, G-b and N7 by design, plus 1 V-2 timeout (`admin-brownlow`, 48 / 0 / 0 re-run alone) | 1 |
| Dedicated suites | all VERIFIED | 0 |
| Release gates | 87 / 0 / 0 | 0 |
| ISSUE-421 gates | PASS | 0 |
| Rebuild-and-promotion survival E2E | 12 / 12 (closes RQ LOW-3) | 0 |
| Production build | Classic, 1,520 / 1,520 pages | 0 |
| Repo E2E, seeded lane | 189 / 0 / 3 | 0 |
| axe-core | 40 / 0 / 0 on each of the four designs | 0 |
| Browser re-checks | ISSUE-406, 407 and 411 OK | 0 |

Verdict: no blocker for `1dd26324`. V-1 is ISSUE-427 (Medium, open); V-2 is recorded in 427's notes.

## 8. Accessibility results (§6)

- **axe-core** (`@axe-core/playwright`, development-only; its own config and spec; no rule disabled):
  - Classic went from 40 / 40 failing (3 serious) to passing.
  - Club Archive had 6 failures (table-cell links, MED; search-button contrast 4.35:1, LOW), fixed in A3.
  - Final (stream V): **40 / 0 / 0 on each of the four designs, 0 WCAG A/AA violations.** The only best-practice note
    is the moderate `landmark-unique`, in the three alternative designs.
- **Keyboard focus, Classic, Linux, 320/390/1024/1440, forward and reverse** (base `79c755ae` → merged tree `bdffd0f4`):

| Engine | Consent | Steps | Wholly covered | Partly under chrome | Cell clipped |
|---|---|---|---|---|---|
| Chromium 151 | declined | 4,120 | 4 → 0 | 108 → 0 | 32 → 0 |
| Firefox 153 | declined | 3,956 | 1 → 0 | 71 → 4 | 31 → 0 |
| Chromium 151 | unanswered | 4,168 | 670 → 66 | 812 → 66 | 32 → 0 |
| Firefox 153 | unanswered | 3,992 | 653 → 68 | 809 → 69 | 31 → 0 |

- Windows Firefox 390 partly covered went 23 → 3. Admin Chromium went 7 → 0, and admin settings in Windows Firefox 390
  is 0.
- **On live DEV after the deploy** (Classic, consent declined): Chromium 151, 873 steps, and Firefox 153, 960 steps, at
  390 and 1440. 0 wholly covered, 0 partly under chrome, 0 centre covered.

## 9. Independent reviews

| Review | Subject | Round 1 | Final |
|---|---|---|---|
| RR2 | PR #111's post-review fixes (`5c8f1d97..939d0f1a`) | CONFIRMED-CLEAN (0 CRIT/HIGH/MED; LOW-1..3 applied in #117) | — |
| RR3 | #117 | MERGE-WITH-FIXES (0 CRIT/HIGH, 2 MED, 4 LOW); the HIGH finding and fix A′ independently confirmed | round 2 MERGE |
| RB | #118 | MERGE-WITH-FIXES (0 CRIT/HIGH, 2 MED, 7 LOW) | round 2 MERGE |
| RO2 | #119 | MERGE-WITH-FIXES (1 MED privacy, which the coordinator treated as HIGH; 4 LOW); branch rebuilt clean | round 2 MERGE (optional LOW N-1, fixed in the records PR) |
| RE | #120 | MERGE-WITH-FIXES (0 CRIT/HIGH, 2 MED, 6 LOW) | round 2 MERGE (1 LOW follow-up, in ISSUE-423) |
| RF | #121 | MERGE (0 CRIT/HIGH/MED, 6 LOW, all applied) | round 2 MERGE |
| RQ | #122 | MERGE-WITH-FIXES (0 CRIT, 1 HIGH privacy, 2 MED, 3 LOW); branch rebuilt clean | round 2 MERGE |
| RA | #123 | MERGE-WITH-FIXES (0 CRIT/HIGH, 5 MED, 6 LOW) | round 2 MERGE (4 LOW; R2-01 wording fixed in the records PR) |

## 10. Backup provider comparison (D-R2, §8)

Source: [dr2/PROVIDER-COMPARISON.md](dr2/PROVIDER-COMPARISON.md). It uses the providers' own documentation and public
APIs, read 23 Dec. No provider was contacted and nothing was purchased.

| Option | Melbourne price (incl. GST) | Storage | Verdict |
|---|---|---|---|
| **Vultr Cloud Compute Regular `vc2-1c-1gb`** | AUD 8.48 | documented local (API `storage_type` `local_storage`) | **preferred** (recommendation, not a decision); TOTP + WebAuthn MFA; only port 25 blocked |
| BinaryLane Standard | AUD 5.39 | undocumented: needs a written W1 "yes" | runner-up; outbound 22 blocked for new accounts until a review (24–48 business hours; Q7 critical path); TOTP only |
| Linode `au-mel` Nanode | AUD 8.48 | W1 required | alternate |
| AWS Lightsail | AUD 11.87 | system disk not documented as local | not recommended |
| OVHcloud | — | — | could not be assessed |
| Hetzner | — | — | no Australian location |
| DigitalOcean | — | — | excluded (production's provider) |

- Written confirmations W1–W9 are needed. W1, host-local storage, is the only Q2 item. The owner can send the
  enquiry himself: [dr2/PROVIDER-ENQUIRY.md](dr2/PROVIDER-ENQUIRY.md).
- The endpoint runbook is prepared, not executed: [dr2/ENDPOINT-RUNBOOK.md](dr2/ENDPOINT-RUNBOOK.md).
- Generic components were tested 55 / 0 / 0 twice on disposable infrastructure.
- **Q2 stays open until W1 is answered "yes" in writing.** Whether Vultr's published wording alone satisfies Q2 is the
  owner's backup-independence judgement, not made here.

## 11. Migration 119 privilege recommendation (§7)

Source: [351/OD-12-DECISION.md](351/OD-12-DECISION.md).
- **What 119 grants:** table-level SELECT for `afldb_app` on `player_link_resolutions` (12 columns) and `data_overrides`
  (9 columns).
- **Origin:** the DEV/test DraftGuru gate (ISSUE-385). The owner's "Approve 119" was a content approval, with production
  "a separate decision".
- **Need:** no CAND-M application path needs it. The release mechanics do: P4 requires the 119 state. ISSUE-419 on
  `main` reads `player_link_resolutions` through `afldb_app`.
- **What is exposed:** DEV aggregates only, read as `afldb_app`. 53 curator notes, mostly owner-decision provenance
  with no contact details; 5 unexplained name-like pairs; one retired coach override holding a date of birth. Production
  was not read.
- **Narrowing:** 119's bytes cannot change, so any narrowing is a later migration and needs no new candidate.
- **Recommendation (stream R, not a decision):** Option 1, accept for CAND-M, plus the tracked post-release narrowing,
  ISSUE-425. Declining means a new candidate and no release before 1 Jan.
- **OD-12 is open and NOT accepted.**

## 12. Remaining production release blockers (CAND-M, ISSUE-351)

1. **HIGH, new: RUNBOOK row 5a STOP.**
   - **Mechanism:** at the sitting, P2 sets the production checkout's `origin/main` to PREP, which descends from
     migration 120. Row 5a's `m119_inventory` and CAND-M's `tools/db/migrate.ts` then refuse
     `missing-base-migration 120_data_issue_adjudications.sql`, by the deliberate F-001 guard. Reproduced DB-free.
   - **Fix A′, in the dated revision C8:** for row 5a only, point `origin/main` at CAND and hold PREP as
     `refs/remotes/r1-hold/prep`, restoring it under a trap.
   - **RR3's conditions:**
     - a read-only pre-freeze ref check over `CAND..PREP`, plus a third harness case;
     - the restore tolerates a mid-row fetch and asserts the final ref state;
     - no migration ≥ 121 merges to `main` between C8 and row N.
   - Astra's C10 scope grows.
   - **Owner decision OD-R1 (open).** Record: [351/MIGRATION-120-VS-CANDM.md](351/MIGRATION-120-VS-CANDM.md).
2. **Owner decisions** OD-1 (D-R2), OD-2, OD-3, OD-4, OD-6, OD-7/7a, OD-12, OD-14 and OD-15. The 23 Dec (b) instruction
   decides none of them and prohibits accepting backup-independence risk. G0 therefore needs a new qualified endpoint
   whose provider confirms host-local disk in writing.
3. **Timing** ([351/RELEASE-BLOCKERS-20261223b.md](351/RELEASE-BLOCKERS-20261223b.md)): **W30 (Wed 30 Dec 19:30) is
   unlikely.** **T31 (Thu 31 Dec 13:30)** needs:
   - OD-6 on Wed 23 (not recorded as made);
   - OD-1 by Thu 24;
   - the provider's written Q2 confirmation and the account by Sun 27;
   - C2 + C3 by Mon 28 evening;
   - C8 with fix A′ by Tue 29.

   The deadline stays: CAND-M serving before 11:00 AEDT Fri 1 Jan 2027 (ISSUE-410).
4. **Then**, in order: the first genuine 03:10 night (C4); q-vc, q-enrol and q-candidate (C5); the qualification record
   and pin (C6); Phase 4 (C7); packet re-dating (C8); Astra (C10); the tag move and `main` freeze (C11); the sitting;
   row N.
5. **After the release:**
   - the 383/384/408 data steps (OD-9);
   - D-R4's records commit cuts `main`'s `RELEASE_PENDING_MIGRATIONS` to `120_…` only;
   - the GAP-029 profile follow-up if CAND-M ships first;
   - ISSUE-425.
6. **Sitting risk (not a blocker): unattended automatic reboots.**
   - **What happened:** the DEV host rebooted itself at 03:00 AEDT for a kernel update. The release host gate also warns
     that the needrestart holds for `afldb` and PostgreSQL are missing.
   - **Risk:** a reboot inside a sitting window would interrupt long jobs. Between promote and the attested restart, it
     would open the unattended-activation window ISSUE-351 describes.
   - Production's configuration was not read. The owner decides (§13).

## 13. Outstanding owner decisions (none recorded as made)

| Item | Question | Recommendation (stream) |
|---|---|---|
| OD-R1 (351) | Approve fix A′ in C8, with RR3's three conditions? | Yes (R) |
| OD-12 | Accept migration 119 for CAND-M? | Option 1 plus ISSUE-425 (R) |
| OD-1 / D-R2 | Provider and plan. Without a written W1 "yes", does Vultr's published wording satisfy Q2? | Vultr `vc2-1c-1gb`; send the enquiry (B) |
| OD-2, OD-3, OD-4, OD-6, OD-7/7a, OD-14, OD-15 | As the overnight report §23 | As there |
| 351 (new) | Disable or reschedule unattended automatic reboots (and add needrestart holds) before sittings, on DEV and production? | — |
| 362 | Redact the 127 files forward only, or also rewrite history and ask GitHub Support to purge? | — |
| 419 | Production approval of migration 120 and its grants; the residual-loss count on production before the next promotion; the release approval | — |
| 411 | D-411-5 (postponed indicator), D-411-1 (zone source), D-411-7/10/11 (refresh cadence) | As the decision table (F) |
| 406 | The declared residuals (§4.5); Windows Firefox 390 eyeball; Safari on hardware | — |
| 384 | (A) a release with `bcc49760` before Wed 17 Mar 2027, or (B) accept B2-006 for 2027 rounds 1–2 | — |
| 383, 408 | Approve the data steps after the CAND-M release (OD-9) | — |
| 357 | Run the production journal packet for Phase A | — |
| 352 | D-HO-7 at R7 on or after Thu 7 Jan 2027 | — |
| 426 | A read-only production count of `dob_internal_conflict` | Design only if rows exist (Q) |
| 409 | A DEV variant, a refresh, or accepting the divergence | — |

## 14. Privacy findings (ISSUE-362)

- **Within the cycle:**
  - RO2 M-1: stream O's 408 evidence carried md5 digests over production admin rows, computed from the scheduled off-host
    production dump copy.
  - RQ HIGH-1: stream Q's migration 120 evidence carried digests over DEV authentication tables, and MED-1 printed a DEV
    admin login address.
  - Both remote branches (`claude/c23b-open`, `claude/c23b-419`) were deleted before any PR was opened and rebuilt clean
    from `79c755ae`. The coordinator verified 0 old tokens and 0 added authentication digest lines in each new history.
  - The deleted branches' commits `c50bf3f7` and `28aa190e` may stay fetchable by SHA.
  - O's 3.7 GB restore of the production-dump copy was removed from the host.
  - The new kits record authentication tables as counts only.
- **Already on `main` (owner decision, open): 127 committed evidence files** in six evidence directories carry md5
  digests of `auth_*`/`beta_*` tables. 9 of them (under `issue350-readiness-20261221`) were computed from a copy of a
  production dump. The tip can be redacted forward. Full removal needs a history rewrite plus GitHub Support. No value
  is quoted here.
- The DEV deploy compared authentication fingerprints on the host only. Its raw console log is summarised, not
  committed, because it names the host's private address and a database connection target.

## 15. New issues

| ID | Severity | Title | State |
|---|---|---|---|
| 423 | Medium | The repo E2E suite pinned production identities and counts | opened and RESOLVED (PR #120) |
| 424 | Low | Query-builder relationship single-sample timing (ISSUE-422 follow-up) | opened and RESOLVED (PR #119) |
| 425 | Low | Narrow migration 119's `afldb_app` reads after the release | open |
| 426 | Low | `dob_internal_conflict` has no adjudication path (ISSUE-419 Q5) | open |
| 427 | Medium | DraftGuru importer backlog step can take a quadratic plan inside the import transaction (V-1; V-2 in its notes) | open |

## 16. Open issues by severity (19)

- **High (1):** 367.
- **Medium (7):** 332, 351, 352, 357, 376, 419, 427.
- **Low (11):** 362, 383, 384, 405, 406, 408, 409, 411, 414, 425, 426.
- **Opened and resolved this cycle:** 423, 424.

## 17. Cleanup and outstanding processes

Cleanup was in progress at the time of writing; see the coordinator's CYCLE-RECORD and RESOURCE-MANIFEST for what was
removed.
- **Retained:**
  - the DEV backups `/home/arm/backups/afldb-c23b-mig120-20261223T0659Z` and
    `/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z`;
  - the previous DEV release `a46d891799eb-…` in the release root;
  - the coordinator's cycle directory `D:\tmp\cycle-20261223b`;
  - stream V's evidence, copied durably to `/mnt/ssd/afldb/records/cycle-20261223b-v-evidence/` (434 files,
    sha256-identical);
  - the DEV deploy workspace `/mnt/ssd/afldb-c23b-devdeploy-20261223T1552Z`, until cleanup.
- **Outstanding processes:** stream D left none running (its isolated cluster was stopped, and its probe, screenshot and
  smoke runs finished). DEV's service is the AFLDB server running there.
