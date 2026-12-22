# CAND-M re-pin of the successor packet (22 December 2026): CAND 3439bb3f, UNDATED

**Status: PREPARED AND REHEARSED; NOT REVIEWED BY ASTRA; NOT APPROVED; NOT RUN ON PRODUCTION; UNDATED.** Owner decision D-R1b
(22 Dec 2026): CAND-M `3439bb3f` is the candidate for the next production release preparation and qualification; this is not
production execution approval. Record of the stream: [`../../../issue351-candm-repin-20261222/README.md`](../../../issue351-candm-repin-20261222/README.md).

| Item | Value |
|---|---|
| CAND | `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` (release ids `3439bb3f3c5e-<BUILD_ID>`); replaces CAND5 `24a21815`, which `release.mjs` now refuses |
| Prepared from | `origin/main` `210ebdc6e7813d421fb902a7c4127571bb49e282`, branch `claude/issue-351-candm-repin` |
| `SREV4` (the scripts) | `bb6bcb24807651aef1110429f5283f6c87b593a4` |
| Manifest pin (`scripts/SHA256SUMS`) | `f8a32c8b741904637df9d97d6716adeecc571c3ab0ccbc4b6709360f87bd2f36` (14 members, 15 entries, text form) |
| Predecessor | review-fix `SREV4` `0da4fe66…` / `64592b33…`; [REPIN.diff](REPIN.diff) = `git diff 0da4fe66 bb6bcb24 -- scripts/` (15 files, +219 −128) |
| Plan review | `afldb-reviewer` before any edit: PASS-WITH-MED, MED F-001…F-007 adopted (`documentation/plans/PLAN-issue351-candm-repin-REVIEW.md`) |

## Design decisions, each with its reason

1. **P2's class rule is the exact five-entry set SERVE..CAND-M**, each with a pinned blob: `M deploy/afldb.service.d/release-route.conf`
   (and its non-comment lines must equal SERVE's), `M next.config.ts`, `M package-lock.json`, `M package.json`, `A …/119_…sql`
   (`506dc73e…`). Reason (F-003): the earlier "one class change" rule no longer holds; the lock differs only in the root `engines` and
   the dependency sets are identical, so production's `node_modules` stays valid, but each change is now pinned rather than claimed.
2. **`TREE_APP_DEV` becomes the self-pin `TREE_APP_CAND`** (F-005): DEV has not served CAND-M and stores a different design, so a DEV
   pin would be false; DEV evidence for the Classic bundle is an open item (RUNBOOK §5 item 10).
3. **Site design is checked where it is decided** (F-002): `release.mjs build` has no design option and the build resolves the stored
   `site.frontend_design` from the database; P1 refuses any `AFLDB_SITE_DESIGN` line in `.env`, P3 runs `resolve-site-design.ts --check`
   and needs exactly `{"design":"classic","source":"db"}`, P3b asserts `release.json` `siteDesign`, `migrationHead` 119 and the full
   `migrationLedger` (status ok, 119, digest, base 118, pending 119).
4. **Wrapper ledger rows 5w (after P2, `ledger … base`) and 5b (after 5a, `ledger … candidate`)** (F-001): CAND-M's `prep` refuses
   (exit 3) against a checkout whose lock differs, so it cannot run before P2; `prep` writes the ops root and is a production write.
5. **Rollback `links` prints its restart instruction first, then `ROLLBACK LEDGER PASS` or `ROLLBACK LEDGER CHECK FAIL` (exit 3,
   naming `not-checked` / `target-unknown`), then the D-R5 rule on both paths** (F-004): a ledger verdict must never hide the fact that
   the links already moved.
6. **The m119 block adds the names digest** and the bound tools carry CAND-M's `deploy/release.mjs` `06d79995…` and `package.json`
   `a80915f4…`. The block markers keep their CAND5 wording because the harnesses extract by that text.
7. **Harnesses** (F-006, F-007): BASE / PREP is T itself (it descends from CAND-M and its `SHA256SUMS` is the staged manifest); the
   m119 harness takes its repository from a shipped bundle, never from the live DEV checkout, and restores a copy of the verified
   22 Dec off-host dump; new negative fixtures E2 (P2), E3 (P1, P3), E4 (P3b), H2 (rollback links) and renamed-row ledger cases.

## Runs at T

T = `5ed511ae9fb84b9f69ad0091240b4a537e8a726e` (contains `SREV4`, RUNBOOK and PINS); T2 = `1f0d044f84fd4a25947431829436d183a4e7279c` =
T plus one harness fix (`m119-host.sh` verified the bundle outside a repository, which git 2.43 refuses; run `candm-m119-1` stopped
there before any cluster, output kept). T3 = `151af312c7ad689388125b719b8c272413a10dfd` = T2 plus the review-2 RUNBOOK text fixes and two `printed-check.sh` assertions. The
scripts and manifest are identical at T, T2 and T3. The T and T2 runs stand at T3: `rehearse-d4.sh` reads only the §6 template block of
the RUNBOOK, which T3 does not change; the m119 and d4p4 harnesses read no RUNBOOK text.

| Harness | At | Result | Baseline at `0da4fe66` (8 Dec) | Evidence |
|---|---|---|---|---|
| `rehearse-d4-run.sh` (streamanator) | T | **536 passed, 0 failed**; residue none (stage directories, workspaces, user units 0) | 474/0 | `../rehearsal/candm-d4-1-run.txt` |
| `printed-check.sh` (workstation) | T | **74 passed, 0 failed** | — | `../printed/candm-pc-1-run.txt` |
| `succ4-block-test.sh` (workstation) | T | **13 of 13** | 13/13 | `../succ4/candm-s4-1-run.txt` |
| `printed-check.sh` after review 2 (rows 5w, 5a, 6 and the new assertions) | T3 | **76 passed, 0 failed** | — | `../printed/candm-pc-2-run.txt` |
| `succ4-block-test.sh` after review 2 | T3 | **13 of 13** | 13/13 | `../succ4/candm-s4-2-run.txt` |
| `m119/m119-run.sh` (streamanator; a copy of `afldb_prod-20261222-022645.dump`, sha256 `99270339…`) | T2 | **57 passed, 0 failed**; the names digest read from the real restored dump equals `e3ffb49e…` at 118 and `e8692e64…` at 119 and the git-derived digest; a renamed ledger row classifies as other at both states | 29/0 and 42/0 | `../m119/candm-m119-2-run.txt` |
| `phase4/d4p4-run.sh` (streamanator containers, `--network none`) | T2 | **22 of 22 scenarios**; residue 0 containers, 0 images, 0 workspaces, build cache 0 | 22/22 | `../phase4/candm-p4-1-run.txt`, `-summary.txt` |

Every disposable resource these runs created on streamanator was removed: the m119 workspace
`/mnt/ssd/afldb/workspaces/repin-candm-m119-20261222T070250Z` (cluster stopped, no `postmaster.pid`, no process inside) by the
orchestrator; the rehearse-d4 and d4p4 harnesses remove their own and prove it in their residue lines.

## Review 2 (independent, `afldb-reviewer`, 22 Dec): PASS-WITH-MED

`documentation/plans/PLAN-issue351-candm-repin-REVIEW2.md`: no CRIT/HIGH; eleven MED, four LOW; no finding needs new script bytes.
Disposition (RUNBOOK and records at T3; stream record §10): G-001, G-003, G-005 (rows 5w, 5a, 6, §2 budget; printed-check asserts),
G-002 (D-R5 after 5a), G-008 (§6), G-011 (§5 item 12, owner read before dating) fixed; G-006, G-007 records fixed; G-009, G-010 owner-facing
text fixed in the stream record and ledgers; G-004 resolved by source reading plus a recorded residual (stream record §10). LOW: G-012
(header comment in `r1-m119-migrate.sh`) deferred to the dated revision, which needs new script bytes anyway; G-013 reasoning recorded in
§10; G-014: P2's ancestry no longer names DEV5 `0fed73d1` (an immutable fact, still shown by the d4 run's `d4-dev5` ref); G-015 wording
changed in the ledger.
