# Successor release: re-pin preparation, 8 Dec 2026 (records only; PREPARED, NOT REVIEWED, NOT APPROVED)

Status: preparation record. Nothing was installed, deployed, deleted or written on production or DEV. The only execution was a
disposable typecheck and test run on streamanator (§3). This record changes no script in
`../release-18a018d6-successor-20261201/`: that packet still names CAND `a21eeb05` and stays usable for no sitting.

## 0. Owner direction, 8 Dec 2026 (verbatim excerpts)

> Choose option 3. Work through all 11 issues to verified closure, even where that takes more than one sitting. Leave an issue open
> until its recorded closure criteria are met. I am not ending the project or accepting unfinished work.

> For ISSUE-351, prepare the endpoint requirements and identify any evidenced candidate. If I need to nominate one, continue with
> the release preparation, rehearsals and acceptance checks that can be prepared without it. Include the nomination in the
> consolidated decision request.

> Keep the existing timing gates. For 387, verify the result of the 9 December 03:10 pull before installation. Keep 357's
> observation window, the 352/362 January reviews, and the 350/332 season checks on their recorded schedules. Do not open 2027
> early or delete logs to reduce the issue count.

> Prepare the successor release, the 367/376 production acceptance checks and the separate 383/384 data operations. Credit
> completed DEV verification. This choice authorises preparation under the existing permissions. Production execution, deletion
> and deployment still need their specific approvals.

The owner also answered that production keeps running into 2027, with the 2027 opening kept in February (ISSUE-350, D-350-1).

## 1. Why the packet must be re-pinned

The successor packet's CAND `a21eeb05` predates every fix that 367, 376, 383 and 384 need on production apart from 367/376
themselves, and it predates migration 119. Since `a21eeb05`, `main` has gained 35 changed files under `src`, `tools`, `deploy` and
the package files (22 non-merge code commits):

| Issue | Code on `main`, not in `a21eeb05` | Production effect of a release |
|---|---|---|
| 357 | `e17094b1` … `3f3b8da0` (prune job, disk status; kit already installed from its own bundle, Phase A dry run) | none beyond the installed kit; the repository copy catches up |
| 379 | `d42bd7b4`, `fd5bf0b0`, `411fa2ae`, `076f63a1`, `c54dc198` (Grid Solver "drafted" clues, signing labels, bridge lineage, Brisbane era rule) | Grid Solver behaviour; S4's data was already applied on production 7 Dec |
| 380 | `c9db9853` (Player Links search treats U+00A0 as a space) | admin search |
| 381 | `20f9137c`, `c54dc198` (rebuild holds out in-progress-season rows; promotion gate) | rebuild tooling only |
| 382 | `d4ed3c6d` (zero-game queue filter) | admin queue |
| 383 | `a34e20df` (Brisbane Bears Club Champion as its own award; re-key tool) | needs the §1 data step of [RELEASE-DATA-STEPS-383-384.md](../closeout-20261208/RELEASE-DATA-STEPS-383-384.md) |
| 384 | `6a580aa5`, `d4ed3c6d` (first-kick-goal `match_id` and the 2024+ Opening Round rule; AFLDB round aside) | needs the §3 data step of the same file |
| 385 | `5a6ab855` (**migration 119**: `afldb_app` reads `player_link_resolutions`, `data_overrides`) | schema ledger 118 → 119 |
| 387 | `dfb48994` (`deploy/afldb-settle-check.sh`, an owner-host kit on streamanator) | none on production |

367 and 376 are already in `a21eeb05`; re-pinning carries them unchanged.

**Proposed candidate, CAND5 = `24a21815706dbff29991bb2bdd32cab253f498db`** (the merge of PR #34, `main` on 8 Dec). Apart from records, its
tree differs from `0fed73d1`, the commit DEV builds and serves, only in `deploy/afldb-settle-check.sh` and
`tests/afl-api-ingestion-safety.test.ts` (387; neither ships to production). Choosing CAND5 is an owner decision of the D4 kind
(§6 item D-R1). A later commit to `main` would need the candidate re-chosen or explicitly kept.

## 2. Verification credited (not repeated)

| Evidence | Where |
|---|---|
| DEV serves `0fed73d1` (the same application tree as CAND5): BUILD_ID `7XGnYaTxKFx_34CKcRX_A` on all four workers, ledger 119, deploy gate passed; re-read 8 Dec (`~/projects/afldb` HEAD `0fed73d1`, branch `dev-v2-main`) | `issues.md` ISSUE-385; memory of the 8 Dec DEV deploy |
| Migration 119, the 383 re-key and club_bf reload and the 384 first-kick-goal reload, each with rollback, on a disposable restore of the 7 Dec 22:00 production dump | [closeout record](../closeout-20261208/README.md) §3.1–§3.4 |
| 383 and 384 data applied on `afldb_dev` (batches 181/182) | `issues.md` ISSUE-383/384 |
| 367: matched regression 17/17 on DEV, negative control 6/17 | `issues.md` ISSUE-367 (5 Dec follow-on) |
| 376: 156/156 on DEV, negative control 12 ISSUE-376 cases fail; Astra's two-worker run | `issues.md` ISSUE-376 |
| Release scripts' harnesses at the dated `SREV4` `3ba4f3ea` (SUCC4 13/13, Phase 4 15/15, release rehearsal 192/0), for CAND `a21eeb05` | `../release-18a018d6-successor-20261201/evidence/` |

The last row must be rerun after the re-pin: its scripts name `a21eeb05` and ledger 118.

## 3. New disposable check of CAND5 (streamanator, 8 Dec)

Workspace `/mnt/ssd/afldb/workspaces/cand5-check-20261208` (`git archive` of CAND5; no database, no service). Script:
`cand5-check.sh` in this directory, with Node 22.23.2 put on PATH explicitly. Result, in [cand5-check.out](cand5-check.out):
- `npm ci` exit 0, lock `984b4422…` unchanged;
- **`npm run typecheck` exit 0**, the evidence for P3's `TC_EVIDENCE`;
- **`tests/deploy-release.test.ts` 64/64**.

A first run failed on the Next.js engine check, because the non-interactive SSH shell puts Node 18.19.1 first on PATH. That is
an environment fault, not a CAND5 finding. Its workspace was removed and the run repeated. The run-2 workspace (1.2 GB) is
retained, and its disposal is listed for the owner.

## 4. What the re-pin must change (work list for the re-pin session)

The packet is `../release-18a018d6-successor-20261201/`. Literal sites naming `a21eeb05`, counted 8 Dec:

| File | Sites |
|---|---|
| `scripts/r1-p1-precheck.sh` | 10 |
| `scripts/r1-p2-ff.sh` | 6 |
| `scripts/r1-p3-build.sh` | 7 |
| `scripts/r1-p3b-build-check.sh` | 6 |
| `scripts/r1-p4-gate-promote.sh` | 9 |
| `scripts/r1-p5-accept.sh` | 7 |
| `scripts/r1-p6-observe.sh` | 4 |
| `scripts/r1-rollback.sh` | 13 |
| `scripts/r1-rawhead.sh` | 4 |
| `scripts/r1-s9-public-smoke.sh` | 3 |
| `scripts/r1-browser.cjs` | 2 |
| `scripts/r1-ready.sh` | 1 |
| `rehearsal/rehearse-d4.sh` | 21 |
| `rehearsal/rehearse-d4-run.sh` | 4 |
| `rehearsal/printed-check.sh` | 5 |

The re-pin is more than changing these literals:

1. **Migration 119 has no row.** P1 asserts `ledger|118|118_fixtures_unconfirmed_participants.sql` (`r1-p1-precheck.sh`:230), and no row
   applies a migration. CAND5 needs 119 applied on production by the migration runner, under the owner role, as its own row with a
   fresh backup first. The clean order is: P1 (ledger 118, unchanged), a new migration row (118 → 119, then `schema_migrations` and
   `afldb_meta.app_readable_tables` 55 → 57 as rehearsed in closeout §3.1), then P2…P5 with the ledger asserted at 119. 119 only adds two
   registry rows and grants, so the serving `7d92042f` tolerates it. Rollback to `7d92042f` (built at 118) then meets
   `checkRollbackLedger` (`deploy/release.mjs`:333) as "database 1 migration ahead". `r1-rollback.sh` must pass
   `--accept-schema-ahead 119_draftguru_gate_app_read.sql` explicitly, and the runbook must say why (§11 of `docs/deployment.md`,
   ISSUE-257 guard).
2. **P3's `TC_EVIDENCE`** must name CAND5's typecheck (§3).
3. **P1's expected live state** (24 Nov record: checkout at OLD `17822b29`, `current` = `7d92042f…`) is re-read on the day, as before.
   Production has had data writes since then (348 load batch 119, 379 S4 batch 120), so any row asserting row counts must be checked
   against those.
4. **The 383/384 data operations stay separate**, after P5 and under their own approvals
   ([RELEASE-DATA-STEPS-383-384.md](../closeout-20261208/RELEASE-DATA-STEPS-383-384.md)). The runbook gains a pointer, not the steps.
   Open preconditions there: whether production's `.env` holds an owner DSN for the 383 re-key (presence only), and placing the
   gitignored `data/records/first-kick-goal.csv` (CRLF-normalised sha `8f234f3b…`) on production.
5. **367/376 acceptance** stays in P5, S9 and the browser row, unchanged in content (§5).
6. **Dates stay undated** until the owner picks a sitting. The G0 wrapper's release rule still accepts only 2026-12-02 and
   2026-12-03 (`review-fixes-r7-20261128/verify/afldb-verify-call.sh`:378), so a dated revision means re-dating that and reinstalling
   the verify bundle (OWNER-PROCEDURE Phase 3). Daylight time ends 4 Apr 2027; a later date must re-check `AEDT=39600`.
7. **Pins:** a new `SREV`, `SHA256SUMS` and manifest pin, `PINS.md` §3, the RUNBOOK header table, §1 (what CAND changes), §5 and
   §6 (approval template). Every script's header history line names the re-pin.
8. **Rehearsals rerun** at the new `SREV`: `rehearsal/rehearse-d4.sh` (SUCC4 block test), `rehearsal/phase4`, the release rehearsal,
   and `printed-check.sh`, on a fresh streamanator workspace.
9. **Independent review** of the re-pinned packet, then merge with a merge commit, the tag `afldb-gate-reviewed` moved to the merge,
   and the owner's approval (§6 of the RUNBOOK).

## 5. ISSUE-367 and ISSUE-376 production acceptance (prepared in the packet)

Both corrections are in CAND5. Their production acceptance is the release runbook's §5, carried by `r1-p5-accept.sh`,
`r1-s9-public-smoke.sh` and `r1-browser.cjs`:

- **367:** the 2026 pages are unchanged; a genuine 404 answers 404; live unaccepted-year controls come from P1's list, or the
  existing test evidence (17/17, negative control 6/17) when P1 lists none (P1 found none on 24 Nov).
- **376:** there is no production award change in the release, so the live check covers the unchanged season-only fan-out.
  LOW, unchanged: unseasoned corrections and other publication flows stay acting-worker-only.

DEV verification is credited (§2). Nothing new needs preparing for them beyond the re-pin.

## 6. ISSUE-351: endpoint requirements and candidates

**Requirements: already complete, not restated.** Q1–Q5 and the host conditions are in
[open-issues-pass-20261205/README.md](../open-issues-pass-20261205/README.md) §"351: the nomination decision". The qualification
procedure is `../backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md`, the record template is
`../open-issues-pass-20261205/QUALIFICATION-RECORD-TEMPLATE.md`, and the evidence order (nine steps, ending in the independent review) is
in the same README.

**Candidates: none evidenced.** The records name four machines, and none is eligible:

- streamanator: refused, root-equivalent `arm`;
- production: refused by the wrapper;
- the USB drive: hangs off streamanator;
- HomePi: outside this project.

No other host appears in the repository, and this pass did not scan the owner's network. The kinds of machine that could meet
Q1–Q5, for the owner to choose from:

- **(a)** a small physical machine on the owner's network, administered only from the workstation (not HomePi, and with no
  storage that streamanator mounts);
- **(b)** a VPS in a cloud account whose credentials streamanator never held, with local disk only.

Either needs Debian or Ubuntu with `/usr/bin/python3.12`, the `Australia/Melbourne` time zone, a root console, and a non-privileged
`arm`. The nomination is the owner's (§7 D-R2).

**What runs without the nomination:** production Phases 0–2 of OWNER-PROCEDURE, which are owner actions on production with their own
approval. Before the endpoint exists, G0 answers `qualification=none` and row 0 STOPs, by design, so no sitting can be GO.

## 7. Owner decisions this preparation needs

- **D-R1:** CAND5 = `24a21815…` as the successor candidate, replacing `a21eeb05`. This authorises the re-pin of §4 and its review;
  it approves no release.
- **D-R2:** nominate the ISSUE-351 off-host endpoint, with Q1–Q5 attested (§6).
- **D-R3:** a sitting date and window. This waits on D-R2 and the qualification steps. The 2027 opening (Tue 23 Feb 11:00, ISSUE-350)
  must not share the day.

## 8. Fixed timing gates (kept, per §0)

| Issue | Gate |
|---|---|
| 387 | install only after the 9 Dec 03:10 pull, and only when `i387/install-gate.sh` prints GO |
| 357 | Phase A assessment on or after Sun 20 Dec 13:37 AEDT (`i357/assess-phase-a.sh`), then the Phase B decision |
| 352 | D-HO-7 at R7, on or after Thu 7 Jan 2027 |
| 362 | R5 disposal (Option 1 approved) at the first attended sitting on or after Thu 7 Jan 2027 |
| 350 | capture Fri 19 Feb 2027, opening Tue 23 Feb 2027 11:00 AEDT (inside D-350-1, 15 Feb–3 Mar) |
| 332 | G0 by 10 Mar 2027; G0c on the first nightly after the opening; G1–G7 in the 2027 season |
