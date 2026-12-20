<!-- DOC: Run record of the ISSUE-404/ISSUE-406 run (20-21 Dec 2026): what was decided, merged, deployed to DEV, applied, verified and left pending -->
<!-- DOC: Entry point for this evidence folder; details live in the linked sub-records. Production was not accessed for writing; nothing was executed there. -->

# ISSUE-404 / ISSUE-406 run, 20-21 December 2026

Authority: [`OWNER-BRIEF.md`](OWNER-BRIEF.md) (owner instruction verbatim and the owner decisions after launch). Plan and resume blocks:
`documentation/plans/PLAN-issue404-406-20261220.md`. Branch `claude/issue-404-406`, worktree `D:\dev\afldb-issue-404` (kept).

## 1. Outcome

| Item | State |
|---|---|
| ISSUE-404 | **RESOLVED** (code and DEV data). Production corrections written and rehearsed, NOT executed: **ISSUE-408** |
| ISSUE-406 | Fix merged and on DEV; Chromium clean in every design. **Stays open** for residuals: Firefox 1 step at 390, WebKit unverified, admin sub-nav unmeasured |
| New issues | **ISSUE-407** (search suggestions list covers focus on `/search` results; pre-existing), **ISSUE-408** (404 production corrections pending), **ISSUE-409** (DEV lacks the ISSUE-333 O1 2026 coach assignments; proposal only) |
| Code PR | #83, merged as `3d3b89fbe0e76187e4f11e1792a8700e7d078ceb` (merge commit; tree equal to head `8a9aaf63`) |
| DEV | release `3d3b89fbe0e7-Q8qYIkKA_0Wq6fSlsaJt6`, BUILD_ID `Q8qYIkKA_0Wq6fSlsaJt6`, Classic; rollback `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv`; backup `/home/arm/backups/afldb-i404-dev-20261220T2009Z` (restore-verified, kept) |
| Production | not accessed for writing; one read-only check on 20 Dec for decision H ([`env/H-CARR-FRASER.md`](env/H-CARR-FRASER.md)) |

Not changed, by the brief: no design activated, readiness flags and stored design (`classic`) unchanged, admin 21 still disabled, no existing
admin account touched, ISSUE-405 not started, no Carr or Fraser coaching data written, `.codex/` untouched.

## 2. Sub-records

| Folder / file | What |
|---|---|
| [`env/S1-BASELINE.md`](env/S1-BASELINE.md) | S1 DEV baseline (read-only) |
| [`env/H-CARR-FRASER.md`](env/H-CARR-FRASER.md) | Decision H: Carr and Fraser, source vs DEV vs production |
| [`data-repair/README-HOF.md`](data-repair/README-HOF.md), [`data-repair/README-COACH.md`](data-repair/README-COACH.md) | Packets 00 (actor), 01 (Hall of Fame: A, B, C, E; F no change), 02 (coaches: D, G) and the presentation change; rehearsals; production packet procedures (`01-hof-PROD-PACKET.md`, `02-coach-PROD-PACKET.md`) |
| [`issue-406/ISSUE-406-A11Y-EVIDENCE.md`](issue-406/ISSUE-406-A11Y-EVIDENCE.md) | ISSUE-406 root cause, fix, before/after on loopback builds |
| [`validation/VALIDATION.md`](validation/VALIDATION.md) | S6 consolidated validation (typecheck, lint, unit, integration, 4 builds, render, keyboard Chromium/Firefox) and section 6, the 21 Dec re-rehearsal of packet 02 with the actor role guard |
| [`dev-deploy/DEV-APPLY.md`](dev-deploy/DEV-APPLY.md) | S8: backup, the one release-route deploy, packets applied to `afldb_dev`, re-read, fingerprints, ISR refresh, DEV checks |

Agent returns of the run: `.phaneslight/returns/issue-404-406-20261220/` (index `LEDGER.md`); a copy is in the external archive.

## 3. Reviews and findings

| Review | Verdict | Findings and disposition |
|---|---|---|
| R01 plan review (S0) | BLOCKED (1 HIGH, 10 MED, 2 LOW) | Run stopped and went to the owner per the launch rule. S0-01 HIGH (correction actor): owner chose Option 1 (a disabled attribution-only actor); the MED/LOW items folded into the plan (for example S0-09 ordering: backup before deploy, deploy before data) |
| R03 Hall of Fame worker | done | F-A1 MED (`.invalid` actor email refused by the production identity gate): resolved, email `system-data-corrections@afldb.com` |
| R04 coach worker | done | F-C2, F-C3 LOW (no work) |
| R05 accessibility worker | done | F-406-2 LOW (admin `.admin-nav` unmeasured, kept in ISSUE-406); F-002-INFO (Club Archive hydration window) not the same cause, stays INFO |
| R06 review (S6) | PASS-WITH-MED | S6-01 MED (recapture Classic `/coaches` after deploy): done at S8 ([`dev-deploy/DEV-APPLY.md`](dev-deploy/DEV-APPLY.md) section 5); S6-02..05 LOW fixed in `7c7382f5` |
| R07 validation (S6) | PASS | F-V1 MED: new ISSUE-407; F-V2 LOW: in ISSUE-406; F-V3 LOW: in ISSUE-407; F-V4..F-V8 INFO |

The production packet `02-coach-PROD-PACKET.md` wrongly expected Carr and Fraser among production's coaches without a match row (a DEV-only
fact); corrected on 21 Dec (LOW).

## 4. Validation totals

S6 at `fbddd075` (R07): typecheck rc 0; lint gate 338 errors / 43 warnings = baseline; unit 14,464 tests with 0 new failures (3 base failures,
draftguru, identical on base); integration with no candidate-attributable failure; 4 Linux production builds and `site-design-check` x4 PASS;
render checks 36/36 per design; keyboard Chromium 0 wholly covered, Firefox residual 1 (F-V2); WebKit cannot launch on the DEV host (F-V4).
Rehearsals: combined 00+01+02 apply / repeat / rollback with fingerprint equality and negative guards (S6), and the S7 re-rehearsal of 02
with the role guard (VALIDATION section 6). DEV after apply: see `dev-deploy/DEV-APPLY.md`.

## 5. External archive (large UI evidence)

`D:\afldb-retained\issue404-406-20261221\` on the operator workstation (not in Git):

| File | What |
|---|---|
| `ui-evidence-part1-20261221.tgz` | 85 files removed from the worktree on 21 Dec: 48 `data-repair/02-coach-ui-evidence/*.png`, 32 `issue-406/frames/*.png`, `issue-406/results/raw-results-20261220.tgz`, 4 `validation/png/*.png` |
| `ui-evidence-part1-files.txt`, `ui-evidence-part1-files.sha256` | the file list and per-file SHA-256 (verified by extraction) |
| `ui-evidence-part2-20261221.tgz` and its lists | S8 DEV images (`/coaches` recapture, render shots) |
| `returns-20261221.tgz` | copy of `.phaneslight/returns/issue-404-406-20261220/` |
| `SHA256SUMS` | SHA-256 of every archive file (`sha256sum -c SHA256SUMS` OK) |
