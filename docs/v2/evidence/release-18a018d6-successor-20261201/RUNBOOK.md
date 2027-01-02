# Successor release packet for CAND 3439bb3f (owner decision D-R1b, 22 Dec 2026; CAND-M re-pin; C8 fix A-prime 24 Dec, OD-R1; C8 r5 30 Dec, option 4 as a second backup class): UNDATED (PENDING); PREPARED; NOT APPROVED (§2, §5)

| Item | Value |
|---|---|
| Release candidate (CAND, the build target) | **CAND-M re-pin (owner decision D-R1b, 22 Dec 2026: CAND-M is the candidate for the next production release preparation and qualification; not execution approval):** `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` (the merge of PR #94, tree `2a75e8b5`), release ids `3439bb3f3c5e-<BUILD_ID>`. It replaces CAND5 `24a21815`, which the corrected release tool refuses (ISSUE-351 migration-119 ledger contract). Against the serving `7d92042f` it adds migration 119 (row 5a, unchanged) and changes `package.json` (`engines.node 22.x`; `build` runs `tools/build/resolve-site-design.ts` first), `package-lock.json` (the root `engines` entry only; the package set is identical), `next.config.ts` (the ISSUE-388 site-design build input) and the repository copy of the drop-in (comment lines only); P2 pins all five (§1). **The 692 non-record paths `a21eeb05..CAND` are NOT independently reviewed as a release delta** (§1, §5 item 8). Below, "CAND5" text is history. Record: [evidence/repin-candm-20261222/README.md](evidence/repin-candm-20261222/README.md) and `docs/v2/evidence/issue351-candm-repin-20261222/README.md`. |
| CAND5 (superseded 22 Dec) | `24a21815706dbff29991bb2bdd32cab253f498db`, release ids `24a21815706d-<BUILD_ID>`. **CAND5 re-pin (owner decision D-R1, 8 Dec 2026):** it replaces the D4 amended `a21eeb05` (2 Dec), which replaced `18a018d6` (1 Dec) and `17822b29`. CAND descends from `a21eeb05` through DEV's `0fed73d1`; its application tree equals `0fed73d1`'s except two ISSUE-387 paths (P2, `TREE_APP_DEV`). Against the serving `7d92042f` it adds **one migration, `119_draftguru_gate_app_read.sql`**, applied by the new row 5a; no package, `next.config.ts`, unit, drop-in, supervisor, `deploy/release.mjs` (blob `7b192a9a`) or `package-lock.json` (`984b4422…`) change. **The 69 non-record paths `a21eeb05..CAND` are NOT independently reviewed** (§1, §5 item 8). |
| Reviewed base (PREP) | **Not a packet literal (dated packet, 2 Dec).** PREP is the commit that `main` and the peeled tag `afldb-gate-reviewed` both name **on the day**, read from the authority remote and verified by the printed §0a block (`PREP VERIFIED <40-hex>`), which rows 0, 3 and 5 require. Merging this packet moves `main` (and the owner must move the tag to it, §5 item 5); a later owner commit (the approval file) moves both again; §0a always yields the current one, so no commit has to carry the previous merge SHA. PREP is never built: P1/P2 compare it with `origin/main` (P2's drift refusal is unchanged) and P2 builds CAND exactly. History: `1175f212` (2 Dec, the merge of PR #8; tag object `a9cbdb93`), then `d28d716007e681a3d13329fa27672fd068416b9c` (2 Dec, the merge of PR #7, M^1 `1175f212`, M^2 `585a606d`, tree `b8e29f54`; tag object `bf763ae87861812313c79da2473729a9e510f45a` peels to it), the base the dated revision was prepared from. CAND5 re-pin (8 Dec): prepared from `main` `9b4931ddf6b6972f1c24450eeda14db9684b51f6` (the merge of PR #35, which descends from CAND); §0a requires CAND `24a21815` to be an ancestor of PREP. |
| Stale candidates | OLD `17822b29e6de2b6248cd7ada4221800fd81e0003`: its `deploy/release.mjs` (blob `a0c82aa2`) has neither `--access-hold` nor `--not-after`, so every path that would release it STOPs (§4; Phase 4 scenario `hostgate-old-tool`). The production checkout was left at OLD by the 24 Nov P2 ([sitting record](../release-17822b29-20261124/SITTING-20261124.md):198). The superseded CANDs `18a018d6` and `a21eeb05`, and DEV's `0fed73d1`, are not start states either (P1/P2 refuse them), and a `a21eeb05c18f-*` release id is refused by P3b–P6 and rollback. |
| Serving now, rollback target (live state, re-checked by P1 on the day) | `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (revision `7d92042f`), previous `c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC`, as recorded on 24 Nov. |
| Scripts | `scripts/` in this directory, sixteen members plus `SHA256SUMS` (seventeen entries; CAND5 re-pin adds `r1-m119-migrate.sh`, C8 r3 adds `r1-reboot-check.sh`, revised in C8 r4 and r5, C8 r7 adds `r1-writer-guard.sh`), staged only from `SREV4` (§0). Nothing is staged from the historical `release-17822b29-20261124/scripts/`. |
| Sitting date and window | **UNDATED (CAND5 re-pin, 8 Dec).** P1, P2, P3, `r1-rawhead.sh` and `r1-m119-migrate.sh` carry `SITTING_DATE='PENDING'`; P4 carries `CUTOFF_LOCAL='PENDING'` and `RESTART_BY_LOCAL='PENDING'`. Each STOPs on its PENDING literal before any lease or production read. A sitting date and window are the owner's input; dating is a new revision (§2). The 2 Dec dated revision (`SREV4` `3ba4f3ea`) was NO-GO ([SITTING-20261202.md](SITTING-20261202.md)) and its literals are not carried. |
| Out of scope | Production contact of any kind, the build, P2's fast-forward, migration 119 (row 5a), promotion, any install, R6, the reboot and the ISSUE-383/384 data steps (each needs its own approval). The verify bundle's re-dating and the G0 verify packet (§5 item 2). |

**Status.** This file supersedes, *for future use only*, the historical RUNBOOK's §0 staging blocks, its §2 dates and its §4 rows for
P1–P6, raw head, S9, browser and rollback ([historical RUNBOOK](../release-17822b29-20261124/RUNBOOK.md)). The historical RUNBOOK,
[APPROVAL-20261124.md](../release-17822b29-20261124/APPROVAL-20261124.md), the [sitting record](../release-17822b29-20261124/SITTING-20261124.md),
its PARSER logs, `scripts/` and every `review-fixes-r*` record are records and are unchanged: no SHA or date in them was rewritten, **except two
files re-dated in place by the dated packet (2 Dec):** `review-fixes-r7-20261128/verify/` (`bundle/g0-core.sh`:18, `afldb-verify-call.sh`:84,
:91 and :378, and the two `SHA256SUMS`) and `review-fixes-r8-20261128/OWNER-PROCEDURE.md` (its `REV`, `P_VERIFY` and `P_BUNDLE` pin sites and a
history note). In place is forced: the path is pinned by `P_ACCEPT` and by row 0. R6's `ATTENDED-PLAN-R6-20261125.md` therefore names superseded
pins, and R6's own amendment must re-pin (R6 stays NO-GO).
Where this file is silent, the historical RUNBOOK §3 (route), §4.1/§4.1a (G0 owner path and its installation preconditions), §4.2,
§4.3, §5, §6 (rollback; the scripts now come from `"$SUCC4/…"`) and §7 still describe the procedure, **with the substitutions
below**, and OWNER-PROCEDURE §A is still the only active form of every owner block.

**History of this file.** 1 Dec: prepared for CAND `18a018d6` with `SREV4` `f83c19ccd9bf44e68f019fd0bbf36c5299acf83e` and manifest
`fe9431c5c710e6bdeb1603d570aeb6114f1241456adaf816339cbb186ac1e501` (eleven members), PR #7. 2 Dec (D4 amended): CAND `a21eeb05`, PREP
`1175f212`, the six PR #7 review findings (a)–(f) fixed in the scripts, `SREV4` and manifest re-pinned (§0). The 1 Dec values are
superseded for every future use and are kept only in the commits that carried them. 2 Dec, later (Astra r1, her review of `afe99c12`):
P2 STOPs on a failed `git fetch origin`; row N binds its dates to the preserved sitting and the authenticated G0 verdict; row 0 validates
one complete §6 approval statement (after the review of `576b0ba2`: the whole approval file, plain ASCII, must be that statement and
nothing else); P4 checks the sitting date; row 0's endpoint check is "pin present"; a failed raw-head baseline is
kept only as a diagnostic; `SREV4` and the manifest re-pinned again (§0; evidence README, "Astra r1"). 2 Dec, dated (this revision): the six literals carry the
sitting date 2026-12-02, cutoff 22:00 and restart deadline 22:05 (window 21:00–23:00), the role comments say PREP is read on the day (§0a), the G0
verify packet is re-dated in place to accept 2026-12-02 and 2026-12-03, `SREV4` `3ba4f3ea…` and the manifest `3549d933…` are re-pinned (§0), and
OWNER-PROCEDURE's `REV`, `P_VERIFY` and `P_BUNDLE` with them (§5 item 2). [DATED.diff](DATED.diff) shows every member at the dated `SREV4` against
`1ccc333f`, and the verify packet against `b83a7130`. [AMENDED.diff](AMENDED.diff) shows every member at
the Astra r1 `SREV4` against the 1 Dec one; [PREDECESSOR.diff](PREDECESSOR.diff) (1 Dec) still shows the 1 Dec members against their predecessors. **8 Dec (CAND5 re-pin, this
revision; owner decision D-R1):** CAND `24a21815`; P2 allows exactly the added migration 119 and pins CAND5's state; the new member
`r1-m119-migrate.sh` (row 5a: backup, then 119 through the repository runner as `afldb_owner`); P4 promotes only at the 119 state; P1
requires the owner DSN line and accepts ledger 118 or 119; rollback passes `--accept-schema-ahead 119_draftguru_gate_app_read.sql`;
P3's `TC_EVIDENCE` names the 8 Dec CAND5 run; the literals are **PENDING again** (undated); `SREV4` `95cb6bb4…` and the manifest
`71bac8c4…` (§0). The design decisions, the reviewer's plan review and the rehearsals: [evidence/repin-cand5-20261208/README.md](evidence/repin-cand5-20261208/README.md);
[REPIN.diff](evidence/repin-cand5-20261208/REPIN.diff) shows every member at the re-pin `SREV4` `95cb6bb4` against the dated `3ba4f3ea`.
**8 Dec, later (review fixes, this revision):** the independent review of the re-pin ([REVIEW.md](../review-cand5-repin-20261208/REVIEW.md),
which assessed `95cb6bb4` and whose PASS does **not** cover these bytes) found B-01 to B-04. One member changed, `r1-m119-migrate.sh`:
`verify` now checks the sitting date before its one connection (B-01), and `apply` accepts a backup directory only directly under
`/home/arm/backups`, holding one `afldb_prod-*.dump` that `pg_restore --list` names (B-02). Row 4's baseline file name is corrected (B-03).
`SREV4` is now `0da4fe66…` and the manifest `64592b33…` (§0); `95cb6bb4…` / `71bac8c4…` are superseded. CAND is unchanged (`24a21815`).
Record, tests and the focused re-review: [review-fixes-20261208](../review-fixes-20261208/README.md); the member's diff is
[REVIEWFIX.diff](../review-fixes-20261208/REVIEWFIX.diff).
**22 Dec (CAND-M re-pin, this revision; owner decision D-R1b):** CAND `3439bb3f`; P2's class rule allows exactly the five pinned
class changes and the drop-in's non-comment lines must be unchanged; `TREE_APP_DEV` becomes the self-pin `TREE_APP_CAND` (DEV has
not served CAND-M); P1 requires no `AFLDB_SITE_DESIGN` line in `.env` and the serving release's `migrationHead` = 118; P3 checks the
design input (`resolve-site-design.ts --check` = `{"design":"classic","source":"db"}`) before the build; P3b asserts `siteDesign`,
`migrationHead` and `migrationLedger`; the m119 state block adds the ledger names digest; the bound tools carry CAND-M's
`deploy/release.mjs` and `package.json`; rollback `links` always prints its restart instruction before its ledger verdict and prints
the D-R5 rule; new wrapper rows 5w and 5b (§4). `SREV4` is now `bb6bcb24…` and the manifest `f8a32c8b…` (§0); `0da4fe66…` / `64592b33…` are superseded. The tested revision T and the runs are in
[evidence/repin-candm-20261222/README.md](evidence/repin-candm-20261222/README.md).
**24 Dec (C8 fix A-prime, this revision; owner decision OD-R1: implementation and isolated qualification only, not production
release approval):** `main` carries migration 120, which CAND-M does not ship, so row 5a was NO-GO (cycle-20261223b). Two members
change: `r1-m119-migrate.sh` (backup and apply take the §0a PREP and run the inventory and the runner inside the A-prime ref bracket,
after the exact `CAND..PREP` migration delta is proved to be the pinned 120; repair of an interrupted bracket; RESULT only after the
refs are restored; header G-012) and `r1-ready.sh` (input 8 `refs`, the pre-freeze ref check). Row 5a sends PREP; §4a, §5 item 13.
CAND is unchanged (`3439bb3f`), still **undated**. `SREV4` was then `b924365b…` and the manifest `004d0814…` (C8 r2, review RR: the
bracket's EXIT trap closes it even when the session's output is dead, M-1; L-1; L-3). `659f92e3…` / `5fac1590…` (C8 r1) and `bb6bcb24…` /
`f8a32c8b…` are superseded and stay intact in their commits. Change record, the four migration sets, the re-dating procedure and
the rehearsals: [docs/v2/evidence/cycle-20261224/351/](../cycle-20261224/351/README.md).

**24 Dec, later (C8 r3, then C8 r4; precondition B22, cycle c24b; preparation only, not production release approval):** a fifteenth member,
`r1-reboot-check.sh` (read-only reboot and maintenance pre-check), and rows 0r and 7r and §4b that use it. The other fourteen members are
byte-identical to C8 r2. C8 r4 changes only that member, after internal review rev-351 (a failed read could pass; a cron reboot was not a STOP). `SREV4` was
then `f60ee471…` and the manifest `f47ad693…`; `ee9aa209…` / `0eacb74a…` (C8 r3) is superseded and was never used; `b924365b…` / `004d0814…` (C8 r2) are superseded and stay
intact in their commits. CAND is unchanged (`3439bb3f`), still **undated**. Change record and runs:
[docs/v2/evidence/cycle-20261224b/351/](../cycle-20261224b/351/C8-R3-CHANGE-RECORD.md).

**30 Dec (C8 r5, this revision; PROPOSAL on an unmerged branch; not reviewed by Astra; no approval of any kind):** row 0, row 1 (G0) and row N accept, besides
the qualified endpoint, the class `owner-held-copy` that the owner may choose for one named sitting (§5a; statements E, F1, F2, none of them approved). The endpoint
route keeps every condition it had. Five members change: `r1-ready.sh`, `r1-next-morning.sh`, `r1-reboot-check.sh` (the gaps of §4b, and `/tmp`), and one line
each in `r1-p5-accept.sh` and `r1-rollback.sh` (they use the physical path of their private tool directory); the wrapper and the acceptance checker change with them (`P_VERIFY`, `P_ACCEPT`; **`P_BUNDLE` does not, so nothing
is reinstalled on production**). `SREV4` was then `06fcb8f0…` and the manifest `132ceea6…`. CAND is unchanged (`3439bb3f`), still **undated**. Change record:
[C8-R5-CHANGE-RECORD.md](../cycle-20261230c/351/C8-R5-CHANGE-RECORD.md).

**C8 r6 (30 Dec 2026; answers to part 1 of the external review; PROPOSAL, nothing approved, UNDATED).** Five members change: `r1-rollback.sh`, `r1-m119-migrate.sh`, `r1-reboot-check.sh`, `r1-ready.sh`,
`r1-next-morning.sh`; every row now sends its script through `r4` (§0), and the procedure changes in §0, §4, §4a to §4c carry the mark C8 r6. `SREV4` is now `19d62434…` and the manifest `c89009b5…` (§0). CAND is
unchanged. Open: the D-R5 guard (§4a). Finding by finding: [response](../cycle-20261230d/351/RESPONSE-PART1.md).

| Historical text (17822b29 RUNBOOK) | Read instead, for this packet |
|---|---|
| §4.2 :456 restart "no later than 11:35" | by P4's `RESTART_BY_LOCAL` (PENDING; printed by P4, not clock-enforced; §2) |
| §4.2 :467 expected journal line `… release <NEW_ID> revision 17822b29e6de2b6248cd7ada4221800fd81e0003` | `[afldb] serving build <NEW_BUILD> release <NEW_ID> revision 3439bb3f3c5ebb369deb05b47315a0f8be7c8310` (`<NEW_ID>` = `3439bb3f3c5e-<NEW_BUILD>`); a line naming `17822b29…`, `18a018d6…`, `a21eeb05…` or `24a21815…` after a promote is a STOP (wrong release serving). After a rollback, unchanged: `… release 7d92042fd110-XWruOm_9nLCSMY8nGPqYU revision 7d92042f…` |
| §4.3 :481-482 `cd "$ST/$R/scripts"` then `node.exe r1-browser.cjs …` | row 14 below: the origin and a **new** output directory are arguments; no working-directory label is written any more |
| §6 :542 rollback "start no later than 12:15" | the window end − 15 min on the sitting date (PENDING; owner procedure, not script-enforced; §2) |
| §6 :544 "refuses unless `current` is a 17822b29e6de-* release" | refuses unless `current` is a `3439bb3f3c5e-*` release (`r1-rollback.sh`) |
| §7 :559 record in `release-17822b29-20261124/SITTING-20261124.md` | record in a **new** file `docs/v2/evidence/release-18a018d6-successor-20261201/SITTING-<YYYYMMDD>.md` named for the sitting date. Never append to or edit `SITTING-20261124.md` or any other historical record |

**Script header run lines.** Every member's header run line now reads `"$SUCC4/<script>"` (reviewer F-001, closed 2 Dec). They are
still not instructions: run a script only as its §4 row prints it. A shell in which the historical §0 block also ran must not be used;
open a new shell and repeat §0 of this file. Of the owner-path pins, `P_BACKUP`, `P_OWNERCHECKS`,
`P_PHASE4` and `P_ACCEPT` are byte-identical at `b83a7130`, the dated `SREV4`, CAND5 `24a21815`, `9b4931dd`, CAND-M `3439bb3f` and `main` `210ebdc6` (re-checked 22 Dec; `P_VERIFY` `f0b2da80…` and `P_BUNDLE` `a3682630…` likewise unchanged; C8 r5 changes `P_VERIFY` and `P_ACCEPT`, see above); the dated packet moves `REV` to `3ba4f3ea…` and
re-pins `P_VERIFY` and `P_BUNDLE` for the re-dated verify packet (§5 item 2; [PINS.md](PINS.md) §3).

**D2 (owner, 1 Dec): the four evidence-freshness limits are accepted unchanged, as policy values and not measurements.** 3 h, 1 h,
10 min and 5 min stay exactly as enforced at `../backlog-20261121/r6-20261125/review-fixes-r9-20261128/accept/afldb-gate-accept.sh`:163-166
(`MAXEV=10800`, `MAXCHK=3600`, `SKEW=300`, `MAXCF=600`; blob `44394298`, `P_ACCEPT` `9e57adfe…`, identical at `b83a7130`, the dated `SREV4`, CAND5 `24a21815` and CAND-M `3439bb3f`, re-checked 22 Dec; C8 r5 moves `P_ACCEPT` to `f3c9f827…` and keeps the four values).
No byte changes. The words "proposed defaults pending owner acceptance" at OWNER-PROCEDURE :69, :264, :694, :772, :831 and the
historical RUNBOOK :319 and :381 are superseded by D2 and are left unedited as records. D2's limits bound how old the gate evidence may
be; how long the access hold lasts is bounded by P4's cutoff (§2), PENDING in this undated revision.

**Roles never merge.** `SREV4` (the tested commit of these scripts) is not CAND and not PREP. The old invariant "`SREV` =
OWNER-PROCEDURE `REV`" (historical RUNBOOK :141, :158) is retired for this packet. In the dated packet `REV` (the installed bundles) moved
to `3ba4f3ea…`, the same commit as `SREV4`, because the scripts and the re-dated verify packet changed in that one commit (F-007); the
roles stay distinct: `REV` pins OWNER-PROCEDURE's installed bundles, and `SREV4` names only this directory.

**30 Dec (C8 r7; review finding A11; engineering and isolated rehearsal only, no approval of any use on production):** the writer guard. A sixteenth member,
`r1-writer-guard.sh`; rows 5g, 5a, 8, R and the new rows 15c and 15w; §4d; and what to do when the guard outlasts the sitting: [RECOVERY-DR5.md](RECOVERY-DR5.md).
`r1-m119-migrate.sh`, `r1-p4-gate-promote.sh` and `r1-rollback.sh` change with it. `19d62434…` / `c89009b5…` (C8 r6) is superseded. CAND is unchanged and still **undated**.

**30 Dec, later (C8 r8; no approval of any use on production):** the clear of the guard no longer rests on transcripts alone. `r1-writer-guard.sh` reads journal, health, served build and `events.log` on the host again, and
refuses contradictory or partial transcripts; `r1-rawhead.sh` prints which release and start it looked at (§4d). No other member changes. The guard and the migration row ran together over a Unix socket:
[COMBINED-REHEARSAL](../cycle-20261230e/351/COMBINED-REHEARSAL.md). C8 r5 to r7 were local commits that are not published; their files are commit `d9849d293`.

**31 Dec (C8 r9; answers to part 2 of the external review, which ended with FAIL; engineering only, nothing approved, UNDATED):** six members change. A rollback needs the writer guard before it moves anything, and
promotion, rollback, clear and lift exclude each other (`r1-rollback.sh`, `r1-p4-gate-promote.sh`, `r1-writer-guard.sh`; rows Rg and R). The clear counts only an acceptance made since the present suspension, looks twice, and
suspends again if the release changed meanwhile; a later candidate can take a suspension over; the emergency lift is bound to one suspension (§4d, [RECOVERY-DR5.md](RECOVERY-DR5.md)). A failed update no longer closes the timer's
pause, and `decide-by` gives the last moment of a decision (`r1-next-morning.sh`; §4c, §4a). `r1-m119-migrate.sh` reads the longer marker. `7245b1bc…` / `f6dc1736…` (C8 r8) is superseded and stays in its commit. CAND is unchanged.
Finding by finding: [response](../cycle-20261231/351/RESPONSE-PART2.md).

**31 Dec, later (C8 r10; answers to part 3 of the external review, which ended with FAIL; engineering only, nothing approved, UNDATED):** three members change. The emergency rollback refuses whenever the database answers, never shows
`release.mjs`'s restart instruction, and ends with the prohibition (`r1-rollback.sh`; §4a). The clear reads the journal again after its last request and after its change; takeover and lift need the release that really serves, and a lift
ends with its decision (`r1-writer-guard.sh`; §4d, [RECOVERY-DR5.md](RECOVERY-DR5.md)). `pause-close` takes only the complete line of `od16-state` (`r1-next-morning.sh`; §4c). C8 r9 is superseded and stays in its commit. CAND is unchanged.
Finding by finding: [response](../cycle-20261231b/351/RESPONSE-PART3.md).

**1 Jan 2027 (C8 r11; answers to part 4 of the external review, which ended with FAIL; engineering only, nothing approved, UNDATED):** three members change. Every refusal of the emergency rollback ends with the prohibition too, and
`release.mjs`'s output is in the private file while it runs (`r1-rollback.sh`; §4a). A repeated takeover says whether the service runs, and **a lift does not end by itself: the owner ends it by hand** (`r1-writer-guard.sh`; §4d,
[RECOVERY-DR5.md](RECOVERY-DR5.md)). `pause-close` compares instants and refuses AEST or AEDT that is wrong for the date (`r1-next-morning.sh`; §4c). C8 r10 is superseded and stays in its commit. CAND is unchanged.
Finding by finding: [response](../cycle-20270101/351/RESPONSE-PART4.md).

**1 Jan 2027, later (C8 r12; answers to part 5 of the external review, which ended with FAIL; engineering only, nothing approved, UNDATED):** two members change. The prohibition at the end of the emergency rollback no longer depends on the
clean-up, and a failed recording is reported, before the move as a STOP (`r1-rollback.sh`; §4a). A lift whose answer was lost ends `WG UNKNOWN`, exit 4, with the steps of reconciliation, and the interval after the last look at the end
of a decision is named (`r1-writer-guard.sh`; [RECOVERY-DR5.md](RECOVERY-DR5.md)). C8 r11 is superseded and stays in its commit. CAND is unchanged. Finding by finding: [response](../cycle-20270101b/351/RESPONSE-PART5.md).

**2 Jan 2027 (C8 r13; answers to part 6 of the external review, which ended with FAIL; engineering only, nothing approved, UNDATED):** one member changes, `r1-writer-guard.sh`. A clear or a lift whose end is not known stays **`WG STATE UNRESOLVED`**, exit 4, however often the role reads
as suspended. Only `G set` that ends with `WG RESULT SET` settles it: it waits for the earlier transaction and shuts a later one out ([RECOVERY-DR5.md](RECOVERY-DR5.md), "An answer that was lost"). **In every row of this document "anything else" includes `UNRESOLVED`: stop, then that section.**
C8 r12 is superseded and stays in its commit. CAND is unchanged. Finding by finding: [response](../cycle-20270102/351/RESPONSE-PART6.md).

## 0. Staging (workstation Git Bash, in the owner's clone after `git -C /d/dev/afldb fetch origin`)

Stage once, verify, and use only the staged copy. The block is one checked chain in a private directory. It sets `SUCC4` only when
every step succeeded, and otherwise prints `SUCC4 STOP`, leaves `SUCC4` unset and returns 1. It uses new names (`SREV4`, `SD4`,
`SUCC4`), so the historical block (which sets `SUCC` for the 17822b29 scripts and still prints `SUCC VERIFIED` for them) cannot
satisfy any row below (rehearsal n5d).

```bash
SREV4=af36a720f94af68343f776b040023948710c4457
SD4=docs/v2/evidence/release-18a018d6-successor-20261201/scripts
unset SUCC4 SU4 SM4 SN4
r4() { local m b; m=$(cat "${SUCC4:?}/SHA256SUMS"; echo .); b=$(cat "$1"; echo .)
  if [ "$(printf %s "${m%.}" | sha256sum | cut -c1-64)" = "${SM4:0:64}" ] && [ "$(printf %s "${b%.}" | sha256sum | cut -c1-64)" = "$(awk -v n="${1##*/}" '$2 == n { print $1 }' <<< "${m%.}")" ]; then printf %s "${b%.}"
  else echo "R4 STOP ${1##*/} is not the verified script any more: it was not sent; stage again" >&2; echo 'echo "R4 STOP the script was not sent"; exit 9'; fi; }
if SU4=$(mktemp -d /tmp/afldb-d4-succ.XXXXXX) && git -C /d/dev/afldb archive --format=tar --output="$SU4/succ.tar" "$SREV4" "$SD4" && mkdir "$SU4/x" && tar -xf "$SU4/succ.tar" -C "$SU4/x" && (cd "$SU4/x/$SD4" && sha256sum -c --strict SHA256SUMS) && SM4=$(sha256sum < "$SU4/x/$SD4/SHA256SUMS") && [ "${SM4:0:64}" = 44bc4679ed5dcd3e26aa9aa6cc2f53ef269c0e3ed0dfb8a7f7f89dfc1e02e628 ] && SN4=$(find "$SU4/x/$SD4" -mindepth 1 -maxdepth 1 -printf x) && [ "$SN4" = xxxxxxxxxxxxxxxxx ]; then SUCC4="$SU4/x/$SD4"; echo "SUCC4 VERIFIED $SUCC4"; else unset SUCC4; echo "SUCC4 STOP"; false; fi
```

STOP before row 0 unless the sixteen member lines say `OK` and the last line is `SUCC4 VERIFIED <path>`: the manifest digest is
`44bc4679ed5dcd3e26aa9aa6cc2f53ef269c0e3ed0dfb8a7f7f89dfc1e02e628` at `SREV4` and the directory holds exactly the manifest and its sixteen members (seventeen entries). `SUCC4 STOP`, or any
`git`, `mktemp`, `tar`, `sha256sum` or `find` error, means STOP. Every row in §4 uses only `"$SUCC4/<script>"` and starts with
`: "${SUCC4:?}" &&` (F-011), so a shell without `$SUCC4` fails before it runs anything. A new shell has no `$SUCC4`: repeat this
block, never fall back to a bare filename or to the historical `scripts/` directory.

**What is sent is what was verified (C8 r6, review A13).** The staged directory can change after this block, so a row that runs on production sends its script through
`r4`: it reads the file once, compares exactly those bytes with the verified manifest, and sends them. If they differ, the row prints `R4 STOP` and nothing of the script
runs. Keep the private directory until the sitting is closed. After a workstation restart, a new shell, or anything unexpected in it: repeat this block, never copy a
file into it. `SREV4` (the reviewed scripts) says nothing about the approval and endpoint files: those are read from PREP, by row 0.

**The migration freeze (C8 r6, review A10).** No branch on GitHub may hold a migration above 120, from the day the freeze begins until row N has passed. `bash "$SUCC4/r1-ready.sh" refs
/d/dev/afldb`, after `git -C /d/dev/afldb fetch --prune origin`, checks it: it asks GitHub for the branches as they are now, requires the clone to hold exactly those, and lists the migrations of every
branch that CAND does not contain. A branch or list that cannot be read is a STOP. Run it when the freeze begins, before the tag moves, and directly before row N; row 0 repeats it as input 8.

### 0a. PREP: obtain and verify the reviewed `main` (same shell, directly after §0, before row 0)

PREP is **never a packet literal**. Merging this packet moves `main`, and so does any later owner commit (the approval file, an
endpoint pin), so no committed file can name the commit that will be `main` on the day without needing yet another commit. PREP is
therefore read from the authority remote on the day and verified before any row uses it. The block is one checked chain: it sets
`PREP` only when every check passed and prints `PREP VERIFIED <40-hex>`; otherwise it prints `PREP STOP`, leaves `PREP` unset and
returns 1.

```bash
unset PREP PU4 PL4 PM4 PD4 PT4 PS4
if : "${SUCC4:?}" && PU4=https://github.com/stuv1983/afldb.git && [ "$(git -C /d/dev/afldb remote get-url origin)" = "$PU4" ] && PL4=$(git -C /d/dev/afldb ls-remote -- "$PU4" refs/heads/main refs/tags/afldb-gate-reviewed 'refs/tags/afldb-gate-reviewed^{}') && PM4=$(awk -F'\t' '$2 == "refs/heads/main" { print $1 }' <<< "$PL4") && PD4=$(awk -F'\t' '$2 == "refs/tags/afldb-gate-reviewed" { print $1 }' <<< "$PL4") && PT4=$(awk -F'\t' '$2 == "refs/tags/afldb-gate-reviewed^{}" { print $1 }' <<< "$PL4") && PT4=${PT4:-$PD4} && echo "PREP READ origin=$PU4 main=$PM4 afldb-gate-reviewed=$PT4" && [[ $PM4 =~ ^[0-9a-f]{40}$ ]] && [ "$PT4" = "$PM4" ] && [ "$(git -C /d/dev/afldb rev-parse --verify --quiet refs/remotes/origin/main)" = "$PM4" ] && [ "$(git -C /d/dev/afldb rev-parse --verify --quiet HEAD)" = "$PM4" ] && git -C /d/dev/afldb merge-base --is-ancestor "$SREV4" "$PM4" && git -C /d/dev/afldb merge-base --is-ancestor 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 "$PM4" && PS4=$(git -C /d/dev/afldb cat-file blob "$PM4:$SD4/SHA256SUMS" | sha256sum) && [ "${PS4:0:64}" = "${SM4:0:64}" ]; then PREP=$PM4; echo "PREP VERIFIED $PREP"; else unset PREP; echo "PREP STOP"; false; fi
```

STOP before row 0 unless the last line is `PREP VERIFIED <40-hex>`. The block requires, from **one** `git ls-remote` snapshot of the
authority remote (the constant URL the `ws-accept` checker uses; the clone's `origin` must be that URL), read by exact ref name (a
pattern matches by tail, so an exact-name parse is required), with its exit status checked: `refs/heads/main` is one 40-hex commit;
`afldb-gate-reviewed` names the same commit (peeled `^{}` for the annotated tag; a lightweight tag is read directly, as the checker
reads it); the clone's `origin/main` (the §0 `fetch`) and the clone's `HEAD` are that commit (row 0 reads the approval, the endpoint
pin and the verify packet at the clone's `HEAD`, and `ws-accept` requires the checker checkout to be `main` = tag); `SREV4` and CAND
are ancestors of it (a squash merge, which would orphan `SREV4`, STOPs); and the `scripts/SHA256SUMS` committed at it is the manifest
§0 verified (so the `main` being released ships exactly the staged scripts). Rows 0, 3 and 5 start with `: "${PREP:?}"`, so a shell
in which this block did not pass cannot run them. `PREP` is consumed by P1 (which checks `git ls-remote origin refs/heads/main` =
PREP on the host) and P2 (which STOPs on a failed `git fetch origin` and on `origin/main` ≠ PREP, "unexpected remote drift", and
requires CAND to be an ancestor of PREP); both checks are unchanged, so `main` moving between this block and P2 still STOPs. If
`main` or the tag moves after this block, repeat §0a (and row 0) in a new shell; never type a SHA in its place.

## 1. What CAND changes, and the tested basis

**CAND-M (22 Dec 2026; this revision).** Every value below was re-derived from Git objects on 22 Dec
(`docs/v2/evidence/issue351-candm-repin-20261222/S1-identity.txt`; [PINS.md](PINS.md) §2c).
* `7d92042f..CAND`: `DELTA` `2ff8ae9d…` (8191 paths), `DELTA_EXEC` `7eaab014…` (724 non-record paths). Its migration, dependency,
  `next.config.ts`, unit and drop-in changes are **exactly five**, each blob-pinned in P2: `A src/db/migrations/119_draftguru_gate_app_read.sql`
  (`506dc73e…`, unchanged since CAND5), `M package.json` (`a80915f4…`: `engines.node 22.x`; the `build` script runs
  `tools/build/resolve-site-design.ts` before `next build`; three new scripts; **dependency sets identical**), `M package-lock.json`
  (`b00efd0c…`: only the root `engines` entry; all 553 package entries otherwise identical, so production's `node_modules`, installed
  from `984b4422`, hold the same package set), `M next.config.ts` (`9856b416…`: the ISSUE-388 build-time site design, read from
  `site-design.build.json`), `M deploy/afldb.service.d/release-route.conf` (`f2e0672f…`: **comment lines only**; P2 asserts the
  non-comment lines are SERVE's; the drop-in installed on production is not changed by the release, P1's `ROUTE_SHA` stays `14942fc5…`).
  `deploy/afldb.service` and `deploy/server-cluster.mjs` (`SUP_NEW` `4e8ea9b5…`) are unchanged.
* **Site design.** CAND-M ships the ISSUE-388 site designs; the live design is a build constant chosen by `resolve-site-design.ts`
  from `AFLDB_SITE_DESIGN` or the stored `site.frontend_design` (all four designs are ready at CAND-M). This release is **Classic only**
  (design activation is not authorised): P1 requires no `AFLDB_SITE_DESIGN` line in `.env`, P3 STOPs unless the resolver prints
  `{"design":"classic","source":"db"}`, P3b requires `release.json` `siteDesign` classic/db, and `release.mjs promote` refuses a design
  change without `--accept-site-design` (which no row passes). The 22 Dec production dump resolves `classic (source db)`.
* **Release tool.** `deploy/release.mjs` is `06d79995…` (the ledger contract, the rollback name/behind refusals, the site-design
  checks). `release.mjs build --afldb-env production` refuses a revision whose profile and migrations disagree; at CAND it prints
  `migration ledger: 119 migrations … release base 118/…, pending 119_draftguru_gate_app_read.sql` and records `migrationLedger`.
* **Not independently reviewed: `a21eeb05..CAND`, 692 non-record paths** (`NEW_DELTA` `7d774ec5…`; P2 prints them; ISSUE-388 site designs
  dominate, with ISSUE-404, 410, 412, 414 and the 351 ledger contract). Per-issue reviews exist for most of them (each issue's
  record), but no release review covers the delta. **An independent release review of `a21eeb05..3439bb3f` is a precondition of the §6
  approval** (§5 item 8).
* **No DEV identity.** CAND5's `TREE_APP_DEV` proved identity with the commit DEV served. DEV has not served CAND-M (the 22 Dec DEV
  deploy of `3439bb3f` stopped at its before-checks on DEV's stored design `footy-record`), and a DEV build would bake that design, not
  Classic. P2 therefore pins `TREE_APP_CAND` (`c29ee99e…`, CAND's own application tree) and prints only that; DEV evidence for the
  Classic bundle is an **open owner precondition** (§5 item 10).
* **Qualification and lifecycle at CAND** (streamanator, Node 22.23.2, isolated PostgreSQL 16 restored from a copy of the verified
  22 Dec off-host production dump): `docs/v2/evidence/issue351-candm-repin-20261222/README.md` §3–§4.

**CAND5 (8 Dec 2026; history).**
* `7d92042f..CAND` (serving to CAND) is pinned in P2 as one raw delta (`DELTA` `c3b3a939…`, 2959 paths) and its non-record part
  (`DELTA_EXEC` `ef58ae59…`, 105 paths). Its migration, dependency, `next.config.ts`, unit and drop-in changes are **exactly** the added
  `src/db/migrations/119_draftguru_gate_app_read.sql` (sha256 `506dc73e…`, pinned): `afldb_meta.grant_app_read()` for
  `player_link_resolutions` and `data_overrides` (two `app_readable_tables` rows, 55 -> 57, and `SELECT` to `afldb_app`). It is
  additive with no down path; row 5a applies it inside the access hold, before P3, and a rollback leaves it applied. The supervisor
  `deploy/server-cluster.mjs` is still `SUP_NEW` `4e8ea9b5…`; `deploy/release.mjs`, `deploy/post-install-check.sh`,
  `tools/maintenance/revalidate-season.ts`, `src/lib/acquisition/season-revalidation.ts`, `package-lock.json`, `tools/db/migrate.ts`,
  `tools/db/migration-safety.ts` and `tools/maintenance/backup.sh` are the same blobs at `a21eeb05` and CAND.
* **Not independently reviewed: the code added since `a21eeb05`.** `a21eeb05..CAND` has 69 non-record paths (`NEW_DELTA`
  `04ef00d0…`; P2 prints them): `src/` 14 (`src/db` 6 including migration 119, `src/lib` 4, `src/app` 3, `src/search` 1),
  `tools/` 14 (`tools/migration` 5, `tools/rebuild` 4, `tools/db` 2, `tools/records` 2, `tools/maintenance` 1), `deploy/` 7
  (`afldb-disk-check.sh`, `afldb-disk-status.sh`, `afldb-settle-check.sh` and the new `afldb-isr-prune` service, drop-in, script and
  timer, which no row installs), `data/` 5 and tests 29. Astra's PASS covered `a21eeb05`; these paths reached `main` through later
  merges and DEV, not through a release review. **An independent review of `a21eeb05..24a21815` is a precondition of the §6 approval**
  (§5 item 8).
* The tested basis: `a21eeb05` (below) is an ancestor of DEV's `0fed73d1`, which is an ancestor of CAND; CAND's application tree minus
  `deploy/afldb-settle-check.sh` and `tests/afl-api-ingestion-safety.test.ts` (ISSUE-387, after DEV's deploy) equals `0fed73d1`'s
  (`TREE_APP_DEV` `9e24b7b2…`). That DEV serves `0fed73d1` is the main session's record of the 8 Dec DEV deploy; neither P2 nor this
  re-pin checks it. All P2 digests were re-derived on 8 Dec from Git objects ([PINS.md](PINS.md) §2).
* **Type-check: CAND PASSES.** 8 Dec, owner-authorised DEV run of a clean `git archive` of `24a21815` after a fresh `npm ci` (Node
  22.23.2, lock `984b4422`): `npm run typecheck` exit 0 and `vitest run tests/deploy-release.test.ts` 64/64
  (`../successor-repin-20261208/cand5-check.out`). P3's `TC_EVIDENCE` names that run and the full CAND.
* Row 5a rehearsed on a real database (DEV, isolated PostgreSQL 16 restored from the 7 Dec production dump): the 118 state, the
  runner's own ref inventory refusing a colliding ref and a moved `origin/main` (and the runner refusing too, ledger still 118), backup,
  apply, the 119 state without `tools/db/privileges.ts`, P4's check at 118 and at 119, a re-sit ([evidence/repin-cand5-20261208/README.md](evidence/repin-cand5-20261208/README.md)).

**The a21eeb05 basis (2 Dec; history, still true of CAND's ancestry).**

* `17822b29..CAND` changes six non-record files (pinned as one raw-delta digest in P2, `D4_DELTA` `37bfa08a…`): `deploy/release.mjs`
  (blob `7b192a9a`: `--access-hold`, `--not-after`), `deploy/post-install-check.sh` (wording), `tools/maintenance/scheduled-backup.sh`
  (an opt-in status variable; **production's backup units run this checkout copy, so P2 changes the file the nightly units run**;
  with the variable unset the behaviour is unchanged), `tools/maintenance/offhost-pull.sh` (off-host receipt output) and two
  `tests/*.ts` files (`tests/deploy-release.test.ts` is blob `082ef080` at CAND, the ISSUE-378 typings fix). No `src/`, migration,
  package, `next.config.ts`, unit, drop-in or `deploy/server-cluster.mjs` change: SUP_NEW stays `4e8ea9b5…` (blob `c365d465`, the
  same at OLD and CAND).
* The basis P2 enforces: `69538980` (Astra: READY FOR ATTENDED APPLICATION RELEASE) is an ancestor of OLD, OLD of CAND, CAND of PREP;
  OLD's application tree equals `69538980`'s (`TREE_APP` `a8c3623f…`, unchanged); CAND's equals `69538980`'s except the six paths
  (`TREE_APP_D4` `70807dd4…`, unchanged: the six are excluded). All five P2 digests were re-derived on 2 Dec from Git objects
  ([PINS.md](PINS.md) §2, with the commands).
* **Type-check: a21eeb05 PASSED.** 1 Dec, owner-authorised DEV run of a clean `git archive` of `a21eeb05` (tar commit id = a21eeb05) after a
  fresh `npm ci`: `npm run typecheck` exit 0 (0 TS errors) and `vitest run tests/deploy-release.test.ts` 64/64
  ([evidence README](evidence/README.md) run 11, `evidence/typecheck/i378tc-fix-run.txt`); the same harness on `18a018d6` still finds the
  five TS2345 errors (run 12). P3's `TC_EVIDENCE` literal names that run and the full CAND, and P3 passes it to
  `release.mjs build --typecheck off-host` (`deploy/release.mjs`:1018 requires evidence "where this exact revision passed
  `npm run typecheck`"). The 2 Dec rerun under the new harness `tc-d4.sh` is recorded in the evidence README.
* Evidence at CAND (DEV, from clean exports; [evidence README](evidence/README.md)): the Phase 4 container harness on CAND's real
  `release.mjs` and these scripts (including operator-form P1/P2/P3/raw-head/rollback scenarios), the release rehearsal (P1–P6
  functions, P2's real fast-forward, real promote/rollback, systemd user units, S9 and the browser runner against a loopback stub, the
  next-morning and readiness scripts on fixtures), the printed §0 block harness, and the type-check harness.

## 2. Sitting date, window, cutoffs and timing: UNDATED (PENDING)

This revision carries **no** sitting date. P1, P2, P3, `r1-rawhead.sh` and `r1-m119-migrate.sh` carry `SITTING_DATE='PENDING'`, and P4
`CUTOFF_LOCAL='PENDING'` and `RESTART_BY_LOCAL='PENDING'`; each STOPs on them (`STOP sitting date PENDING`, `STOP promotion cutoff
PENDING`) before any lease, node call or production read, and row 0 reports `sitting-date` and `window` pending. No value is an
argument or an environment variable.

**Dating is a new revision and needs all of:** the owner's sitting date, window, cutoff and restart deadline; new script bytes (the
seven literals; a zone check on DEV as the 2 Dec revision did); a new `SREV4` and manifest pin; the harnesses rerun at it (the phase4
`op-p4-clock` DATED branch then also needs a 119-state fixture: P4 now reads the 119 state after its lease, evidence README); a G0
verify packet whose release rule accepts the sitting date and the next morning (§5 item 2; **not touched by this re-pin**); Astra's
review; and a new §6 approval. The budget shape and the connection exclusions of the 2 Dec revision (history in that revision's §2 and
[SITTING-20261202.md](SITTING-20261202.md)) still apply as procedure: a window of at least 120 minutes, the cutoff at least 60 minutes
before its end, the restart deadline 1–30 minutes after the cutoff (P4 enforces), the latest rollback start 15 minutes before the window
end, and no new connection at minute :16–:18 of any hour. Row 5a adds a backup (about 30 MB, minutes) and a one-transaction migration
between P2 and P3; a window should allow for both. Rows 5w and 5b (CAND-M) add a pack on the workstation, one upload of about
30 MB and three short read-only or idempotent wrapper connections (allow 10 minutes), each spaced and outside :16–:18.

**C8 (24 Dec 2026): still UNDATED.** The C8 logic revision (§5 item 13) changes row 5a and row 0 only; dating it follows the re-dating
procedure in the [C8 change record](../cycle-20261224/351/C8-CHANGE-RECORD.md) §5. Row 5a's bracket adds two `git update-ref`
transactions and one `git diff-tree` per mode (seconds).

**The 2 Dec sitting was NO-GO** (recorded in [SITTING-20261202.md](SITTING-20261202.md); not re-litigated). P2 did not run then, so no
row N is owed for it.

## 3. Route and identity

Unchanged from the historical RUNBOOK §3. CAND's supervisor blob equals OLD's, so P3b, P5 and rollback verify the same `SUP_NEW` and `SUP_OLD`.

## 4. Procedure (rows that select a script)

Claude runs each arm row with `S='C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb'`, only after §0 printed `SUCC4 VERIFIED`,
only after §0a printed `PREP VERIFIED` in the same shell, only after row 0 printed `READY RESULT PASS`, and only under a new owner approval statement (§6). The owner rows are OWNER-PROCEDURE §A
blocks, as printed there. **Directly after row 0 prints `READY RESULT PASS`**, in the same shell, make the sitting's evidence
directory once: `SIT=~/afldb-d4-sitting-<SITTING_DATE> && mkdir -- "$SIT"` (STOP if it already exists; never reuse an earlier
sitting's directory). So `$SIT` exists before any production row, including a rollback entered from rows 8–12. Rows 13, 14 and R
start with `: "${SIT:?}" &&` and create their own subdirectories in it, refusing one that exists (re-pin r2, R2-004).

**No row is runnable.** This revision is UNDATED (§2): with it merged, the tag moved and the clone at it, row 0 STOPs on five pending
inputs (sitting-date, window, approval, endpoint, g0-date), and P1, P2, P3, raw-head baseline, row 5a and P4 STOP on their PENDING
literals before any production write. Row 5a (migration 119) runs after P2 and before P3, inside the same access hold. Rehearsal
evidence: [evidence/repin-candm-20261222/README.md](evidence/repin-candm-20261222/README.md) (CAND-M; history:
[evidence/repin-cand5-20261208/README.md](evidence/repin-cand5-20261208/README.md)) and the [evidence README](evidence/README.md).

| Order | Step | Command | PASS line |
|---|---|---|---|
| 0 | **Readiness** (workstation; reads the staged scripts and Git objects of the owner's clone; contacts only the Git remote, for the branch list; no writes) | `: "${SUCC4:?}" && : "${PREP:?}" && [ "$(git -C /d/dev/afldb rev-parse HEAD)" = "$PREP" ] && bash "$SUCC4/r1-ready.sh" /d/dev/afldb "$SREV4" "${SM4:0:64}" <CLASS>` | **`<CLASS>` (C8 r5) = the backup class of this sitting, `qualified-endpoint` or `owner-held-copy` (§5a). There is no default: without it the script stops, exit 2.** `READY RESULT PASS` (exit 0). In a shell where §0a did not print `PREP VERIFIED`, or with the clone's `HEAD` no longer PREP, the prefix fails and nothing runs. Anything else: STOP before row 1. It checks (re-pin r2) that the staged scripts verify, that their manifest is the digest passed and is `SHA256SUMS` at `SREV4` in the clone (`packet`, R2-001), and that no earlier next-morning cycle is left unclosed (`next-morning`, R2-002); then the five `SITTING_DATE` literals are one real date, the window (same date, restart-by 1–30 min after the cutoff), `TC_EVIDENCE` names CAND, `APPROVAL-<SITTING_DATE>.md` in this directory at the clone's HEAD **being exactly one complete §6 statement and nothing else** (Astra r1, whole file: every field equal to its packet input, see §6; a placeholder, a second statement, fields scattered, any heading or other text before or after the statement, a file that is not plain ASCII or not a regular file, or a verify packet that is not `OWNER-PROCEDURE.md`'s one `P_VERIFY` is `PENDING approval`), for class `qualified-endpoint` that `QUALIFIED-ENDPOINT` is at HEAD (**pin present** only: whether the endpoint is qualified is G0's to judge at row 1), for class `owner-held-copy` the policy and the owner's four statements (§5a; the line ends with `policy-sha256=`, which row 1 needs), never both files, and that the reviewed G0 core and wrapper accept the sitting date and the next day. With this revision merged by merge commit, the tag moved, the clone checked out at it and no unclosed next-morning marker: `READY RESULT STOP: 5 input(s) pending (sitting-date window approval endpoint g0-date)` (rehearsed by printed-check on a fixture clone, CAND5 re-pin evidence README; not observed in the owner's clone). Before the merge §0a prints `PREP STOP` and the row's prefix refuses, so `r1-ready.sh` does not run. **C8 input 8 (`refs`, the read-only pre-freeze ref check, review RR3 MED-2):** `READY refs PASS` only when `CAND..HEAD` changes `src/db/migrations` by exactly the pinned excluded 120 (no migration merged to main since C8) and CAND, PREP and every `refs/remotes/origin/*` ref not merged into CAND carry one blob per migration name, one name per number and only `NNN_description.sql` names (the set row 5a's bracket gives the runner); otherwise `PENDING refs` names the refs, and the remedy is to delete or advance them on origin, then `git fetch --prune origin`. **Run row 0 also before the tag move (§5 item 5, C11)**, in the owner's clone at the commit the tag will name: its `refs` line is the pre-freeze check, independent of the other inputs |
| 0p | **Pause the droplet agent's update timer** (owner, admin session; OD-16, option A; inside the approved window, directly before 0r; not for an early run of 0r on another day) | **First, on the workstation (C8 r6):** `bash "$SUCC4/r1-next-morning.sh" pause-open <SITTING_DATE>` (`PAUSE OUTSTANDING …`; without it no pause). Then §4c steps 1 to 3: `od16-state`, `od16-pause`, `od16-state` | `OD16 RUNNING next=…` before, `OD16 PAUSED` after. `OD16 WAIT`: the update is running; wait, never kill it, repeat `od16-state`. **`OD16 RUNNING` after the pause: pause once more (step 3 says why); still RUNNING after the second pause: STOP, the sitting ends.** Anything else: STOP (§4c). **From here on, every way out of the sitting goes through row Z** |
| 0r | **Reboot pre-check, sitting start** (C8 r4, B22; read-only; needs no approval date: the owner may also run it alone on an earlier day) | `: "${SUCC4:?}" && r4 "$SUCC4/r1-reboot-check.sh" \| $S bash -s -- start <END>` | `<END>` = the approved window end, Australia/Melbourne, `YYYY-MM-DDTHH:MM`, within 24 hours. Last line `REBOOT RESULT PASS` (exit 0): go to row 1; record the `REBOOT TOKEN` line for row 7r. `REBOOT RESULT DECISION: n item(s)` (exit 3): no check found anything due before the window end plus 30 minutes, but STOP until the owner has written a decision for each `DECISION` line in the sitting record. **Whatever the result, read the three `RECORD` lines `other timers due before the horizon`, `timer units running now` and `cron files with jobs` (C8 r5), and look up each timer or file named there in the §4b tables of recorded production timers and cron files.** In the table and not `droplet-agent-update.timer`: record its name. **`droplet-agent-update.timer`: in a sitting it is paused (row 0p), so if it is named, STOP and see §4c ("If row 0r or 7r names the timer": one repeat, then the sitting ends); in an early run on another day it is active, and being named is expected: record it.** Not in the table: since C8 r6 the script itself prints a `DECISION` line for it, running, due or a cron file: say in the sitting record what it runs and that it cannot reboot, upgrade or restart anything; if you cannot, STOP. `REBOOT RESULT STOP …` (exit 1), exit 2, or no RESULT line: do not start; how a STOP may be cleared: §4b. The owner also answers the `OWNER` line (root's and other users' crontabs, `atq`, provider notices: not visible to arm). What each result means and the recovery: §4b |
| 1 | **G0** (owner path) and acceptance | OWNER-PROCEDURE §A `ws-vars`, `ws-kh`, `ws-v7`, `ws-4.6`, `ws-gate-g0` with `G0DATE=<the sitting date>`, `ws-accept`. `ws-v7` takes `BCLASS=<CLASS>` and `OHC` (the `policy-sha256=` of row 0, or `none`); `ws-gate-g0` takes `LCOPY`. For `owner-held-copy` see §5a, "Row 1" | `GATE ACCEPT RELEASE-G0 GO transport=production` (historical §4.1); for `owner-held-copy` the line also ends with the class label and `owner-held-copy=<OHC>`. **GO is the machine's answer; the owner then writes their own decision in the sitting record.** **Blocked (§5 items 2, 3, 5, 15; the 2 Dec sitting is NO-GO, §2)** |
| 2 | **H** access hold | §A `adm-hold` with the GO's `access-epoch=` and `boot=` | `PHASE4 HOLD ACTIVE hold-id=<HOLD_ID>` |
| 3 | **P1** serving release and route | `: "${SUCC4:?}" && : "${PREP:?}" && r4 "$SUCC4/r1-p1-precheck.sh" \| $S bash -s -- "$PREP"` | `P1 RESULT PASS`. Before any checkout tool runs it requires: the sitting date; `git status` to **succeed** with empty output; HEAD on `main` and one of 7d92042f, 17822b29 or CAND; the `afldb` service `ActiveState=active` and `NRestarts=0` (otherwise STOP, never PASS). CAND5: `.env` names `AFLDB_OWNER_DATABASE_URL` exactly once (counted, never printed; row 5a's runner uses it), and the ledger is 118 (row 5a applies 119) or 119 (an earlier sitting's row 5a applied it). **CAND-M:** `.env` has **no** `^AFLDB_SITE_DESIGN` line (counted, never printed: an env-chosen design would bypass the stored Classic), and the serving release's `release.json` `migrationHead` is exactly `118_fixtures_unconfirmed_participants.sql` (the rollback's ledger check depends on it; absent or other: STOP for the owner) |
| 4 | **Baseline** raw head | `: "${SUCC4:?}" && r4 "$SUCC4/r1-rawhead.sh" \| $S bash -s -- baseline <UNACCEPTED_YEARS>` | `RAWHEAD RESULT baseline PASS` and `RAWHEAD BASELINE WRITTEN …`; it writes `/home/arm/r1-rawhead-baseline-3439bb3f-<SITTING_DATE>.json` (dated, F-006; never overwritten) **only from a passing sample** (Astra r1, R2-012b). A failing sample prints `RAWHEAD RESULT baseline FAIL` and `RAWHEAD DIAGNOSTIC …` and is kept only as `…-<SITTING_DATE>.FAILED-<UTC time>.json`; the baseline path stays free, so the row may be repeated the same day (owner decides). A connection error leaves no file at all |
| 5 | **P2** fast-forward to CAND exactly | `: "${SUCC4:?}" && : "${PREP:?}" && r4 "$SUCC4/r1-p2-ff.sh" \| $S bash -s -- "$PREP" <HOLD_ID>` | `LEASE ACTIVE …`, `origin/main = <PREP>` (the §0a value), `P2 RESULT PASS`, HEAD = CAND. If `git fetch origin` fails, P2 prints `STOP git fetch origin failed (exit …)` and exits 1 before reading `origin/main` (Astra r1 MED 1: a cached `origin/main` is never taken for the remote's); HEAD and the working tree are unchanged. CAND-M: P2 also STOPs unless the migration, dependency, Next config, unit and drop-in changes from 7d92042f are exactly the five of §1, each with its pinned bytes, and the drop-in's non-comment lines are SERVE's; it pins `TREE_APP_CAND` and prints the 692 `a21eeb05..CAND` paths as not independently reviewed (CAND5 form: exactly the added 119, 69 paths; history) |
| 5w | **Wrapper ledger, after P2** (before 5a; the production checkout is now CAND, so the wrapper's `prep` compares `package.json`/lock like for like: before P2 it STOPs 3, lifecycle `s2x`) | Workstation Git Bash, in the owner's clone at PREP, with the ISSUE-350 runner's node (`issue350-final-readiness-20261221/README.md` §2–§3.2; `tools/v2/gap029-stage.ts`:5, 79-95, 71-72 at CAND): W1 `node --import tsx tools/v2/gap029-stage.ts pack --rev 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 --out-dir <NEW_DIR>` (prints the tarball path and its sha256 `<H>`; record both); W2 `$S 'umask 077; mkdir -p -m 700 /home/arm/ops/gap029-stages/3439bb3f/in && cat > /home/arm/ops/gap029-stages/3439bb3f/in/cand.tar.gz' < <TARBALL>`; W3 `$S 'cd /home/arm/ops/gap029-stages/3439bb3f && [ "$(sha256sum in/cand.tar.gz \| cut -d" " -f1)" = <H> ] && { [ -d cand ] \|\| tar xzf in/cand.tar.gz; } && bash cand/tools/v2/gap029-ops/prod-stage.sh prep 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 <H>'`; W4 `$S 'bash /home/arm/ops/gap029-stages/3439bb3f/cand/tools/v2/gap029-ops/prod-stage.sh ledger 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 <WANT>'` with `<WANT>` = `base` when P1 printed ledger 118 and `candidate` when P1 printed 119 (a re-sit after an earlier row 5a) | W3: `== DONE prep …` after `LEDGER TREE PASS candidate 119/119_draftguru_gate_app_read.sql digest e8692e64e5224fef; release base 118/118_fixtures_unconfirmed_participants.sql; pending 119_draftguru_gate_app_read.sql` (lifecycle `s2-prep-n`). W4 base: `LEDGER_OK want=base` (lifecycle `s2-ledger-n-base-at-118`); W4 candidate (re-sit): `LEDGER_OK want=candidate` (lifecycle `s4-ledger-n-candidate-at-119`; then row 5a prints `ALREADY APPLIED` and row 5b is repeated as the same check). **`prep` is a production write** (it extracts the pinned checkout under the wrapper's `OPS_ROOT` and links `node_modules`; §4a); `ledger` is read-only. Anything else, including `want=base` exiting 5 at a 118 P1 line: STOP, the release does not continue to 5a |
| 5g | **Writer guard: set** (C8 r7; owner, admin root session; after 5w, before 5a; same hold; §4d) | §4d `guard-send` and `guard-stage`, then `G state`, then `G set 118 <HOLD_ID>`. On a re-sit whose database is at 119 already: `G set 119`. Then the independent proof, as `arm`: `: "${SUCC4:?}" && r4 "$SUCC4/r1-m119-migrate.sh" \| $S bash -s -- writer refused` | `WG RESULT SET ledger=118 token=<TOKEN>` as the last line: copy the token into the sitting record. Then `M119 RESULT WRITER REFUSED`. `WG STOP`: nothing was changed; a session of the import role is the usual cause: wait until that job or edit has ended, never end it. `WG HELD` (exit 3): the role is suspended but a session is left: repeat the same command when it has gone. `WG UNKNOWN`, or no last line at all: `G state` decides; until then the role counts as suspended and the release as stopped. **From here nightly imports, promotion of submissions and most admin edits are refused** |
| 5a | **M119** migration 119 (after P2, before P3; same hold) | A1: `: "${SUCC4:?}" && : "${PREP:?}" && r4 "$SUCC4/r1-m119-migrate.sh" \| $S bash -s -- backup "$PREP" <HOLD_ID>`; then, on `M119 RESULT BACKUP PASS` and within 60 minutes of its dump, A2: `: "${SUCC4:?}" && : "${PREP:?}" && r4 "$SUCC4/r1-m119-migrate.sh" \| MSYS_NO_PATHCONV=1 $S bash -s -- apply "$PREP" <HOLD_ID> <BACKUP_DIR>` (`<BACKUP_DIR>` is the directory A1 printed). **C8 fix A-prime:** both send the §0a PREP and run the inventory and the runner inside the ref bracket (below) | A1: `LEASE ACTIVE …`, `PASS checkout HEAD = CAND …`, `PASS … pinned …`, **C8:** `PASS the migration delta CAND..<PREP> is exactly the excluded A 120_data_issue_adjudications.sql (blob db11d48da3a8, sha256 8b28942ea993): this release does not ship it`, `BRACKET OPEN refs/remotes/origin/main PREP … -> CAND …; PREP held as refs/remotes/r1-hold/prep …`, `PASS migration inventory … base refs/remotes/origin/main = 3439bb3f… (inside the C8 bracket: CAND) …`, `PASS the 118 state …`, `RECORD free space …`, `M119 BACKUP DONE …`, `PASS refs: refs/remotes/origin/main = PREP <PREP>, no ref under refs/remotes/r1-hold/` (the bracket closed), `PASS refs: …` again, `M119 RESULT BACKUP PASS` (last); or, on a re-sit after 119 was applied, `M119 RESULT ALREADY APPLIED` (no backup, no apply: go to row 5b, then row 6). A2: the delta, `BRACKET OPEN`, the inventory and the 118 state again, `PASS backup … under <BACKUP_ROOT> verified (checksum, pg_restore --list names afldb_prod), <n> min old (limit 60), taken at the current ledger` (review-fixes 8 Dec, B-02: `<BACKUP_DIR>` must be directly under the backup folder that the script names (`<BACKUP_ROOT>`) and hold one `afldb_prod-*.dump` that `pg_restore --list` names), `status-before AFLDB migrations -> prod (afldb_owner@localhost:5432/afldb_prod)`, `PENDING  119_draftguru_gate_app_read.sql` and `1 pending.`, `LEASE ACTIVE (before-migrate)`, `Applied 1 migration(s).`, `PASS runner: … 0 pending`, `PASS the 119 state …`, `PASS refs: …` (the bracket closed), `PASS checkout HEAD = CAND …`, `PASS refs: …`, `M119 RESULT PASS ledger 118 -> 119, app_readable_tables 55 -> 57, …` (last). **C8 bracket** (`r1-m119-migrate.sh`, the two C8 blocks; [C8 change record](../cycle-20261224/351/C8-CHANGE-RECORD.md)): main carries migration 120, which CAND-M does not ship, and P2 leaves `origin/main` = PREP, so without the bracket the runner's own inventory and the runner refuse (`missing-base-migration`). The bracket first repairs an interrupted bracket of an earlier run (C8 r6: only if the hold is the verified PREP, that PREP passes the exclusion check, and `origin/main` is CAND or PREP; otherwise `STOP unexplained refs`, both kept), requires `origin/main` = PREP and the `CAND..PREP` migration delta to be **exactly** `A src/db/migrations/120_data_issue_adjudications.sql` with blob `db11d48d…` and sha256 `8b28942e…` (any other migration added, removed or changed on main STOPs, before any ref or database change), then in one atomic `git update-ref` transaction holds PREP as `refs/remotes/r1-hold/prep` and moves `refs/remotes/origin/main` PREP -> CAND; the inventory and the runner run unchanged with base CAND and PREP still counted as an unmerged ref; the bracket then restores `origin/main` = PREP (a fetch meanwhile that left it at PREP is accepted) and deletes the hold, and only then is a RESULT line printed. SIGHUP, SIGINT and SIGTERM, and a write to a dead session (an ssh drop, the workstation sleeping, Ctrl-C on the pipe), close it through an EXIT trap that runs even with no output (C8 r2, review RR M-1: after an interrupted A2 the operator may see nothing at all; re-run A1, which reads the state); after SIGKILL or power loss the next `backup` or `apply` repairs it first (`REPAIR …`). **One row 5a at a time:** an exclusive lock on production, held from before the first look to the end of the process and of everything it started, refuses a second A1 or A2 (`STOP another row 5a is still running`, C8 r6). After a lost session that answer means the first one is alive: wait, never kill it. Only those two refs of the production checkout change, for the row's duration. A STOP `the bracket cannot be closed safely` or `the refs are not restored` is for the owner (the database is in whatever state the row's RESULT would have reported; `… -- verify` reads it). **What the operator saw does not prove the database unchanged (C8 r6, review A06):** the connection can be lost after the migration has committed and before `Applied` is shown. After any A2 that did not end in a `M119 RESULT` line, read the ledger (`… -- verify`, or A1 again) before anything else; only a STOP that itself says `nothing was changed` or `nothing was migrated` is a statement about the database. `M119 RESULT` is the last line, after every check. The bracket's two refs are restored before a STOP is final (`PASS refs: …` after it), or see §4a (review RR L-2); a STOP after the runner started is for the owner (`… -- verify`, read-only, prints `M119 RESULT VERIFIED` at the 119 state; review-fixes 8 Dec, B-01: `verify` checks the sitting date first, like `backup` and `apply`, so on the undated packet or on any other day it prints `STOP sitting date …` and makes no connection). The owner DSN reaches only the runner's environment and is never printed. `tools/db/privileges.ts` is not run (rehearsed) |
| 5b | **Wrapper candidate ledger** (after 5a passes, before P3; same runner session as 5w) | `prod-stage.sh ledger 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 candidate` (read-only) | `LEDGER CHECK PASS want candidate: live 119/119_draftguru_gate_app_read.sql digest e8692e64e5224fef …` and `LEDGER_OK want=candidate`: the live ledger equals CAND's tree, names included, so every later GAP-029 preflight from CAND passes its ledger check. Anything else: STOP (the database is at 119 whatever follows; row 8 refuses to promote unless the 119 state holds) |
| 6 | **P3** build CAND | `: "${SUCC4:?}" && r4 "$SUCC4/r1-p3-build.sh" \| $S bash -s -- <HOLD_ID>` | `LEASE ACTIVE …`, `PASS the build's site design resolves to classic (source db): the Classic bundle will be baked`, `P3 build finished`, `LOG …` (it checks HEAD = CAND and a clean checkout under the lease, then **CAND-M:** runs `resolve-site-design.ts --check` in the checkout and STOPs unless it prints exactly `{"design":"classic","source":"db"}`, then builds with the type-check evidence above; `release.mjs build` takes no design option) |
| 7 | **P3b** | `: "${SUCC4:?}" && r4 "$SUCC4/r1-p3b-build-check.sh" \| MSYS_NO_PATHCONV=1 $S bash -s -- <LOG>` | `P3b RESULT BUILD PASS 3439bb3f3c5e-…`; **CAND-M:** it also requires `release.json` `siteDesign` classic/db, `migrationHead` `119_draftguru_gate_app_read.sql` and `migrationLedger` status ok, 119 rows, pending exactly `119_draftguru_gate_app_read.sql` |
| 7r | **Reboot pre-check, before the promote** (C8 r4, B22; directly before row 8, repeated if row 8 does not start within 15 minutes) | `: "${SUCC4:?}" && r4 "$SUCC4/r1-reboot-check.sh" \| $S bash -s -- promote <END> <TOKEN>` | `<TOKEN>` = the `REBOOT TOKEN` value row 0r printed. `PASS no reboot, and no restart of afldb or PostgreSQL, since row 0r`, then `REBOOT RESULT PASS`, or `REBOOT RESULT DECISION` whose `DECISION` lines are exactly the ones the owner decided at row 0r. **First the owner repeats `od16-state` in a second `[ADM-ROOT]` session, never in the hold's terminal (§4c): it must print `OD16 PAUSED`** (this row names the timer only when its next run is before the horizon, so late in the window its silence proves nothing). Then read `RECORD other timers due before the horizon` again: a timer not accounted for at row 0r is a STOP, and so is `droplet-agent-update.timer` (§4c step 3: one repeat in a sitting at most). A new DECISION line, STOP, exit 2 or no RESULT line: do not promote (§4b) |
| 8 | **P4** host gate + promote (owner present) | `: "${SUCC4:?}" && r4 "$SUCC4/r1-p4-gate-promote.sh" \| $S bash -s -- <NEW_ID> <HOLD_ID>` | `PASS sitting date …`, `LEASE ACTIVE …`, both `… ENFORCED …` lines exactly once, `P4 RESULT PROMOTED`. Before the checkout check and the lease it requires today's Australia/Melbourne date to be the date of `CUTOFF_LOCAL` (Astra r1, R2-008), so a leftover unpromoted build is never promoted on another day. Undated (this revision) it STOPs first: `STOP promotion cutoff PENDING`. CAND5: after the lease and before the cutoff check and the host gate it reads the database state read-only as `afldb_backup` and STOPs unless it is the 119 state: `STOP the database is not in the 119 state (RUNBOOK row 5a has not passed): do not promote; production unchanged` |
| 9 | **Restart** (owner) | §A `adm-use-restart` with `HOLD_ID`, by `RESTART_BY_LOCAL` | `PHASE4 USE DONE hold-id=<HOLD_ID> command-exit=0` |
| 10 | **P5** acceptance, then `release` in the hold session | `: "${SUCC4:?}" && r4 "$SUCC4/r1-p5-accept.sh" \| $S bash -s -- <NEW_ID> <INV> <HOLD_ID>` | `LEASE ACTIVE …`, `TOOLS BOUND …`, `P5 RESULT ACCEPT PASS (1-5)`; `PHASE4 HOLD DRAINED`, `RELEASED`. P5 runs `release.mjs`, `post-install-check.sh` and `revalidate-season.ts` only from a private `git archive` of CAND taken from the checkout's object database and checked against seven sha256 pins, never from the working tree; check 5 (service active, `NRestarts=0`) is a rollback trigger |
| 11 | **Raw-head check** | `: "${SUCC4:?}" && r4 "$SUCC4/r1-rawhead.sh" \| $S bash -s -- check <UNACCEPTED_YEARS>` | `RAWHEAD RESULT check PASS` (it reads this sitting's dated baseline), then `RAWHEAD SERVING-AFTER release=<NEW_ID> invocation=<INV>` (C8 r8: the clear reads the two SERVING lines) |
| 12 | **P6** observation | `: "${SUCC4:?}" && r4 "$SUCC4/r1-p6-observe.sh" \| $S bash -s -- <NEW_ID> <INV>` | `P6 RESULT OBSERVATION PASS (4 ticks)` |
| 13 | **S9** (workstation) | `: "${SUCC4:?}" && : "${SIT:?}" && bash "$SUCC4/r1-s9-public-smoke.sh" https://beta.afldb.com "$SIT/s9-promote" <NEW_BUILD> XWruOm_9nLCSMY8nGPqYU` | `S9 CONFIG origin=https://beta.afldb.com mode=live evidence=$SIT/s9-promote …`, then `S9 RESULT PASS`; transcript `$SIT/s9-promote/s9.txt`. The origin is an argument; an inherited `S9_BASE` is refused; curl runs with `-q --noproxy '*'`; `--print-config` as a fifth argument prints the configuration and contacts nothing |
| 14 | **B** browser (owner) | `: "${SUCC4:?}" && : "${SIT:?}" && "/c/Program Files/nodejs/node.exe" "$SUCC4/r1-browser.cjs" https://beta.afldb.com "$SIT/browser" <UNACCEPTED_YEARS>` | `BROWSER CONFIG origin=https://beta.afldb.com mode=live … headless=no cookie-seam=no`, then `VERDICT PASS n/n`. With the live origin `R1_BROWSER_BASE`, `R1_BROWSER_OUT`, `R1_BROWSER_COOKIE`, `R1_HEADLESS` and `R1_PLAYWRIGHT` are refused; an existing output directory is refused before a browser starts |
| 15 | **Owner journal check**, end of P6 (admin session) | the two lines P6 prints (historical §4.2 :470-473) | `JOURNAL PASS rc=0 entries=0` |
| 15c | **Writer guard: clear** (C8 r8; owner, admin root session; after rows 10 to 15 have all passed and the hold is released; at once, because imports wait for it; what it proves and what is the owner's statement: §4d) | `G state` prints `<TOKEN>` and `<SINCE>`; workstation: `: "${SUCC4:?}" && : "${SIT:?}" && bash "$SUCC4/r1-writer-guard.sh" evidence "$SIT" <NEW_ID> <INV> <TOKEN> <SINCE>`; then in the root session, within an hour: `G clear accepted <TOKEN> <NEW_ID> <INV> <EVIDENCE>` | `WG EVIDENCE wgev2:…`; then four lines `host: row…`, the list of what stays the owner's statement, `the last look agrees with the first`, and `WG RESULT CLEARED (accepted) ledger=119` as the last line. **`WG HELD RE-SUSPENDED` (C8 r9, r10): the release changed or logged an error at that moment and the role was suspended again: §4d.** `NOT SHOWN row N`: something that passed earlier fails now. `WG STOP`: the guard is still set; the line says why. After a stop before 5a A2 wrote anything: `G clear aborted <TOKEN>` instead |
| 15w | **Writers work again** (C8 r7; arm; directly after every clear) | `: "${SUCC4:?}" && r4 "$SUCC4/r1-m119-migrate.sh" \| $S bash -s -- writer open`; then the reconciliation list of §4d | `M119 RESULT WRITER OPEN` |
| Z | **Close the sitting: start the droplet agent's update timer again** (owner, admin session; OD-16). Required whenever row 0p's `od16-pause` was run: after row 15, **and after every early exit, STOP, abort or rollback** (when exactly: the table in §4c) | §4c steps 5 and 6: `od16-restart`, `od16-state`, in a second `[ADM-ROOT]` session while the hold is active; then on the workstation `bash "$SUCC4/r1-next-morning.sh" pause-close '<the OD16 line>'`, then the closing checklist in §4c | `OD16 RUNNING next=<date and time>`, copied into the sitting record, and `PAUSE CLOSED …`. `OD16 PAUSED` here means it was not started: repeat step 5. **`OD16 FAILED next=… ran=…` (C8 r9): the timer has a next run, but the last update failed: `pause-close` writes that down, prints `PAUSE OUTSTANDING` and does not close;** §4c step 6. The sitting is not closed before `PAUSE CLOSED`, and neither row N nor a later row 0 starts |
| N | **Next-morning backup acceptance** (workstation + owner path; read-only on production), required **whenever P2 ran**, including a sitting deferred or refused after P2 | **first (C8 r6):** in the owner's clone after `git fetch --prune origin`, `r1-ready.sh refs /d/dev/afldb` must print `REFS RESULT PASS` (the migration freeze still holds), and `r1-next-morning.sh pause-check` must print `PAUSE NONE` (`preserve` refuses otherwise); then in order: (1) `: "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" preserve <SITTING_DATE>` (moves the sitting's `~/afldb-r9-accept` to `~/afldb-r9-accept-sitting-<SITTING_DATE>`, never overwriting, and starts an empty one; Astra r1: `<SITTING_DATE>` must be the `SITTING_DATE` literal of the staged P2, any other date is refused, exit 2, nothing moved); (2) the owner's §A `ws-vars`, `ws-kh`, 4.4, 4.5 and 4.5a afresh, transferring this morning's 4.4 and 4.5 files, then `ws-v7` and `ws-4.6`; (3) `: "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" check`; (4) §A `ws-gate-g0` with `G0DATE=<the next day's date>` and `ws-accept`; (5) `: "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" classify <the next day's date>`; (6), whatever (5) said, once the owner has read it: `: "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" close <the next day's date>` (moves the morning's `~/afldb-r9-accept`, marker included, to `~/afldb-r9-accept-morning-<the next day's date>`, never overwriting, and leaves none, so a later sitting starts afresh; re-pin r2, R2-002) | (1) `NEXT-MORNING PRESERVED …`; (3) `NEXT-MORNING EVIDENCE FRESH` (otherwise `EVIDENCE STOP`: stale or missing owner evidence, repeat (2); **not** a backup failure); (5) `NEXT-MORNING RESULT PASS: GATE ACCEPT RELEASE-G0 GO transport=production …`, and as **last** line `NEXT-MORNING OUTCOME PASS` (C8 r5: always one of the seven words of §5a, "Outcomes"; only `PASS` is an acceptance). The class, the policy or pin and the dump are compared with those of the sitting, which `preserve` wrote down: another class, another policy or the sitting's own dump is never a PASS. Astra r1 (MED 2): steps (4)–(6) take **exactly** the next calendar date after the preserved sitting (derived by the script from the marker; month and year ends included); `classify` or `close` with any other date STOPs, exit 2, and changes nothing. PASS also needs g0.txt to hold exactly one `OWNER VERDICT ` line, the `OWNER VERDICT G0 PASS transport=production` line, with exactly one `date=` equal to that date and `g0a-at=` equal to the GO line's `verdict-at=`; a missing or ambiguous verdict or date is `RESULT EVIDENCE` (repeat the gate), and a valid GO for another day is `RESULT WRONG-DATE` (not an acceptance, not a failure: owner). `RESULT BACKUP FAILURE` (a failed backup check with the wrapper's authenticated STOP verdict) is an incident for ISSUE-352 before any further sitting; `RESULT BLOCKED` (the gate never judged the backup: date not accepted or no qualified endpoint), `RESULT EVIDENCE` and `RESULT UNCLASSIFIED` go to the owner. (6) `NEXT-MORNING CLOSED …`; until it runs, row 0 of any later sitting STOPs (`PENDING next-morning`). A retry of (2)–(5) on the same morning needs no close. Not required for 2 Dec: P2 did not run, so row N does not apply and `preserve` must not be run for 2026-12-02 ([SITTING-20261202.md](SITTING-20261202.md)) |
| Rg | **Before every rollback: the writer guard** (C8 r9, review R8-02; owner, admin root session; §4d) | `G state`. `SUSPENDED` with ledger 119: go on with R1. **Anything else, also when the site is down: `G set 119`, repeated until it prints `WG RESULT SET`,** which means that the role cannot log in and has no session left. It needs the database, not the site. Only then R1. If the database does not answer: §4a, "A rollback without a database". Afterwards [RECOVERY-DR5.md](RECOVERY-DR5.md), case E | `WG STATE SUSPENDED ledger=119` or `WG RESULT SET ledger=119` **before** R1; the same `G state` after R2. `WG HELD`: a session can still write: find its job (`G set` prints it), let it end or stop that job by its own unit, and repeat. `WG HELD … not clean`: another way to write exists; [RECOVERY-DR5.md](RECOVERY-DR5.md), "When neither set nor clear works", says how each is closed. R1 has not started until then |
| R | **Rollback** (historical §6; read row Rg first) | R1: `: "${SUCC4:?}" && r4 "$SUCC4/r1-rollback.sh" \| $S bash -s -- links`; after the owner's bare restart, R2: `… -- verify <INV> <NEW_BUILD>`, then `: "${SUCC4:?}" && : "${SIT:?}" && bash "$SUCC4/r1-s9-public-smoke.sh" https://beta.afldb.com "$SIT/s9-rollback" XWruOm_9nLCSMY8nGPqYU <NEW_BUILD>`. If R1 STOPs with `… tools cannot be bound` (CAND's objects missing, `mktemp`/`tar` failure, or a pin mismatch; nothing was run), the owner decides between freeing `/tmp` and repeating R1, or a named manual `release.mjs rollback --attended --to 7d92042fd110-XWruOm_9nLCSMY8nGPqYU --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql` from a checkout that passes `r1_at_cand`, **and only directly after `G state` printed `WG STATE SUSPENDED ledger=119` (C8 r9: this form checks no guard and takes no lock, so nothing else may run)** (re-pin r2, R2-013; CAND5: migration 119 stays applied, the target release records head 118, so the rollback names the live ledger 119 and accepts it, as `r1-rollback.sh` does) | as historical §6. `current` must be a `3439bb3f3c5e-*` release and the target the retained `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`; **CAND-M:** **C8 r9: R1 first takes the serving lock and reads the guard itself; `STOP ROLLBACK NOT STARTED` means that nothing moved and nothing may be restarted: row Rg.** **As soon as `current` names the old release, R1 prints `ROLLBACK RESULT LINKS SWITCHED … OWNER NOW: RESTART`, whatever failed afterwards (C8 r6, review A01).** That line alone decides the restart; `LINKS MOVED, NOT GUARDED` (exit 6, only after the emergency form) forbids it. Then its ledger verdict (`ROLLBACK LEDGER PASS` only for the printed `ledger: the database is 1 migration(s) ahead of the target … accepted …` line; anything else, including `not-checked` or `target-unknown`, is a distinct non-zero result for the owner: the links are switched and the restart instruction stands). **If R1's output was lost, run R1 again: it moves nothing and says whether a restart is owed.** `ROLLBACK INCOMPLETE …` (exit 4) names what did not complete after the switch (`previous`, the event log, the tool): restart all the same, then R2; do not repair links by hand. `STOP … NO restart is owed`: nothing moved. `STOP … do NOT restart`: `current` names neither release; the owner decides at once. **The ledger PASS is about the head R1 supplies, 119, not about the live database (review A12):** the recovery is complete, and other data work may start, only after R2 said `writer guard in force` (exit 5, `BUT NOT GUARDED`: `G set 119` at once, then R2 again) and row 5a's `… -- verify` has printed `M119 RESULT VERIFIED`. Then the **D-R5 rule** (owner decision, 22 Dec): no GAP-029 production stage runs while the serving release's migration head (118, `7d92042f`) differs from the live ledger head (119), until a roll-forward, a new reviewed release or a recorded owner decision; `links` and `verify` run `release.mjs`, `post-install-check.sh` and `revalidate-season.ts` only from the bound copy of CAND (as P5), so a drifted or moved checkout cannot change what runs; `verify` requires `<NEW_BUILD>` to be the BUILD_ID of `previous` (F-008) |

### 4a. Stop boundaries: what can already have been written when a later row refuses

A refusal at a later row does not undo an earlier row. The writes that can precede a refusal, and what each requires:

| Row that wrote | What it leaves | If a later row refuses |
|---|---|---|
| 0, 0r, 3, 7, 7r, 12, 13 (print-config) | nothing on production | — (row Z still applies if row 0p ran) |
| 0p | `droplet-agent-update.timer` stopped (still enabled); nothing else | **row Z starts it again, whichever row refused** (§4c) |
| 1 | the owner's workstation evidence (`~/afldb-r9-accept`) and the verifier's own records (OWNER-PROCEDURE §A) | nothing to undo; row N's `preserve` keeps them |
| 2 | the access hold on production | release or drain it as OWNER-PROCEDURE §A prints |
| 4 | `/home/arm/r1-rawhead-baseline-3439bb3f-<SITTING_DATE>.json` (a passing sample only) | stays; a later sitting uses its own dated file |
| 4 failing | only the diagnostic `/home/arm/r1-rawhead-baseline-3439bb3f-<SITTING_DATE>.FAILED-<UTC time>.json` (none after a connection error); an existing baseline is unchanged | stays as evidence; the baseline path is free, so row 4 may be repeated the same day (owner) |
| 5 refusing at its fetch | at most what the failed `git fetch origin` itself left (partial objects); P2 reads no ref after it and moves neither HEAD nor the working tree | nothing to undo; no row N (P2 did not move HEAD) |
| 5 refusing after its fetch | `git fetch origin` has updated the checkout's objects and remote-tracking refs; HEAD and the working tree are unchanged | nothing to undo; no row N (P2 did not move HEAD) |
| 5 | the production checkout fast-forwarded to CAND, which changes the `scheduled-backup.sh` the nightly backup units run | **row N is required the next morning**; the checkout stays at CAND (a start state for the next sitting) |
| 5w prep | the pinned GAP-029 checkout of CAND under the wrapper's `OPS_ROOT` (`in/cand.tar.gz`, the extracted `cand/`, a `node_modules` link to the production checkout's) and its `runs/`, `accepted/` directories; nothing else (`prep` takes no backup and opens no database session; `ledger` is read-only) | stays (the wrapper's own idempotent state; a later stage's `prep` reuses it) |
| 5g (C8 r7) | the login of `afldb_import` suspended, with this procedure's marker as the role's comment; a private folder `/root/afldb-r1-guard` with the script, its lock file | **the guard stays until it is cleared by its own command; nothing ends it by itself, also not a reboot.** Nothing migrated (ledger 118): `G clear aborted <TOKEN>`, then row 15w. Migrated: it stays; [RECOVERY-DR5.md](RECOVERY-DR5.md) |
| 5a bracket (C8) | for the row's duration only: `refs/remotes/origin/main` = CAND and `refs/remotes/r1-hold/prep` = PREP in the production checkout; restored (`origin/main` = PREP, no hold) before any RESULT line, by the EXIT trap after SIGHUP/SIGINT/SIGTERM or a dead session (C8 r2), or by the next `backup`/`apply` after SIGKILL or power loss (`REPAIR …`), only from the two states an interrupted run of this sitting leaves; one row 5a at a time, by an exclusive lock on production (C8 r6: `STOP another row 5a is still running` also after a lost session: wait, never kill it). The empty `.git/r1-m119.lock` stays | a STOP `cannot be closed safely` / `the refs are not restored` leaves them for the owner: never delete `refs/remotes/r1-hold/prep` by hand while `origin/main` = CAND; re-run A1 **while the writer guard is still set, so before any `G clear aborted`** (C8 r7: without the guard A1 stops before it repairs) (it repairs, then reads the state: `ALREADY APPLIED` at 119) or, with the owner, the block `m119-refs` below this table: one conditional transaction. **`STOP unexplained refs` (C8 r6): both refs stay as they are for the owner; no block repairs that state.** The refs have no database effect; what the row did to the database is a separate question (next row but one) |
| 5a backup | a new `/home/arm/backups/afldb-r1-m119-pre-<UTC>` (one `afldb_prod-*.dump`, `SHA256SUMS`, `LEDGER-118-DIGEST`; `--keep 1000` prunes nothing) | stays for the owner; a repeated A1 makes another directory |
| 5a apply | migration 119 applied: ledger 119, `app_readable_tables` 57, `afldb_app` `SELECT` on `player_link_resolutions` and `data_overrides` | **stays applied whatever follows** (additive, no down path): a refusal of rows 6–8 leaves the database at 119 serving 7d92042f, which reads neither table. **D-R5 (owner, 22 Dec): in that state no GAP-029 stage runs from any revision** (the serving revision's wrapper refuses at 119; CAND-M's would pass its ledger check, so this is a rule, recorded in the sitting record, not a check; **C8 r7, review A11: the writer guard of row 5g enforces it and stays set; imports and admin edits are refused as long: [RECOVERY-DR5.md](RECOVERY-DR5.md), case C**) until CAND serves or the owner decides otherwise; a rollback passes `--accept-schema-ahead` 119; a later sitting's P1 accepts 119 and its row 5a prints `ALREADY APPLIED`; row N applies as after P2 |
| 6 | an unpromoted `releases/3439bb3f3c5e-<BUILD_ID>`, its build log, the build script `/home/arm/r1-build-<TS>.sh` and its tmux session | stays unpromoted (obsolete; recorded); the script and session are the owner's to remove |
| 9 | the restart: the new release is serving | as row 8 promoting |
| 10 | two `events.log` `status-pass` lines, the email-intake POST and the season cache expiry (`r1-p5-accept.sh` header) | stay; a rollback re-expires the cache (row R2) |
| 11 | nothing on production (it reads the dated baseline) | — |
| 8 refusing (cutoff passed, restart-by more than 30 min after the cutoff, not the sitting date, the checkout not a clean CAND, not the 119 state, host gate) | before it switches any link: `current`/`previous` unchanged | no rollback; rows 4–6's writes stay as above and row N applies |
| 8 promoting, then a rollback trigger | `current` = the new release | rollback (row Rg, then row R), then row N. Triggers: P5 checks 1, 2, 3 and 5 (P5 prints `NOT a rollback trigger` for check 4); a failed S9 or browser verdict, or a failed P6 or raw-head check, is decided with the owner, as the next table says |

**Every row: a lost connection is never a pass.** A row has passed only when its terminal line was seen complete, with the token or id expected there, and ssh ended with 0. Partial output proves nothing.

**Rows 11 to 15 and check 4 of P5 (C8 r6, review A19; C8 r9, review R8-05).** The owner writes the decision and its time in the sitting record. **The last moment for it is the earliest of three:** 30 minutes after
the failed line; the latest safe start of a rollback, 15 minutes before the approved window ends (§2); any earlier hard deadline of that sitting. It counts from the first failure, or from the time a row should have ended
when its line is missing; a repeat does not move it. Ask the script, on the workstation:

```bash
bash "${SUCC4:?}/r1-next-morning.sh" decide-by '<FAILED OR MISSED AT, YYYY-MM-DD HH:MM>' '<WINDOW END>' ['<EARLIER HARD DEADLINE>']
```

`DECIDE BY …` (exit 0) is the time. **`DECIDE NOW` (exit 3): it has passed; no more investigation and no repeat, but row Rg and row R at once,** unless the owner has already written why the new release stays.
The 30 and 15 minutes are a proposal; the approval of a sitting may set others, only shorter without a new review. **If writers are already open, run `G set 119` at the failure, not at the decision:** it costs only the acceptance, which has failed anyway, and jobs that are still writing can end meanwhile. The 15 minutes contain no
time for waiting on them. **Row 12 alone takes 31 minutes,** so a row 12 that fails cannot be repeated inside these limits.

| What was seen | Disposition |
|---|---|
| **confirmed:** another build than CAND's is served after the restart; the service is not active or restarted without a cause; the public site fails or shows wrong data, seen twice and from the origin as well | **rows Rg and R**, unless the owner writes before the `decide-by` time why the new release stays |
| an answer from the **old** build after the new one was established (the known supervisor fault ISSUE-446, which CAND-M and the serving release both have, also at a rollback and at any later restart) | investigate at once: read which processes hold the port, ask again from the origin; if it is seen again it is "confirmed" above. The correction of the supervisor belongs to the next release |
| check 4 (season refresh) failed | establish what visitors see; the owner decides. Never restart for it |
| **not established:** the test itself failed (a missing browser, a refused argument, a lost connection, an unreadable journal) | repeat that row, inside the same `decide-by` time; it is neither a failure of the release nor a pass |
| **missing at the end:** a row was not run, or has no terminal line | the release is **not accepted**, and `decide-by` applies from the time it should have ended. Say so in the record; "no error was seen" is not an acceptance |

An incomplete rollback (exit 4 of R1, or a failed R2) is not the end either: the sitting is closed only when R2 and its S9 check have passed, the ledger was read, and row Z is done.

**A rollback without a database (C8 r9, review R8-02).** The older release reads the same database, so moving it does not repair one that is down. In this order:
1. **Repair the database first.** The new release stays the current one, also while it is down. The guard is a property of the database: a role that was suspended is still suspended when it comes back.
   As soon as it answers: `G set 119`, then row R.
2. **If the owner nevertheless wants the older release current before that,** it is an exception of its own, for this one time, with a decision id in the sitting record: `r1-rollback.sh links emergency <DECISION>`. The script
   accepts it only when the server gives no answer at all, over TCP and over its socket, and asks again directly before the move. A wrong password, a broken `.env` line or a server that is starting is an answer: then `G set 119` as root is
   possible, and is the way. **It refuses as well when the guard is intact (C8 r10):** a guard that can be read means a database that answers, so rows Rg and R apply.
   It moves the links, prints `ROLLBACK EMERGENCY NOT GUARDED` and `LINKS MOVED, NOT GUARDED`, ends with exit 6, also when repeated, and **forbids the restart. Nobody then knows whether writers are stopped, and nobody may call that state guarded.**
   * The last line is `ROLLBACK EMERGENCY END … Do NOT restart`, also of a refusal, a usage error and a failed read (C8 r11); it says whether the tool was asked to move anything. Only a script that was killed outright (SIGKILL, a power
     cut, a lost connection) leaves no such line. **A missing last line means the same prohibition:** nothing is restarted; read `current` and the private file, and the same command may be repeated.
   * `release.mjs` itself orders a restart after every rollback. **That order does not apply here.** The script shows only its ledger, result, refusal and error lines. Its whole output goes to `~/r1-rollback-emergency-<UTC>-….` on the host (mode 600)
     while it runs; a first `RECORD` line names the file before anything is moved, a last one its checksum. After a kill there is no checksum, and what the tool had not yet printed is not in the file. The file is evidence for the sitting record; nobody follows an instruction in it.
   * **`RECORD RECORDING FAILED` (C8 r12):** the file is not complete evidence, and the line says why. Before the move the script then stops and moves nothing: make room or repair the home folder, then repeat. After the move the result stands (exit 6):
     copy the terminal's output into the sitting record. `RECORD the private tool directory … could not be removed` changes nothing either; remove that folder later. In both cases the prohibition is still the last line.
   In this order, all of it the owner's:
   1. write down `systemctl list-unit-files 'afldb*'`; then stop **and disable** the site and every enabled unit of that list: `systemctl disable --now afldb.service <each enabled timer>`. Stopping alone is not enough: the site
      restarts by itself (`Restart=always`), and an enabled unit starts with the host. The script refuses while one runs or is enabled;
   2. `r1-rollback.sh links emergency <DECISION>`;
   3. repair and start the database; `G set 119` until `WG RESULT SET`;
   4. `r1-rollback.sh links` again, without `emergency`: it moves nothing, reads the guard, and prints the restart;
   5. `systemctl enable afldb.service`, the restart, R2; then `systemctl enable --now` for exactly the timers written down in step 1, and compare the list.

   This containment is written, and rehearsed with a stand-in for the unit list and with CAND's own `release.mjs`, not on production's units. The dated packet has to record production's real unit list and the way back for each unit of it.

**Block `m119-refs` (C8 r6; owner, as `arm`, in the production checkout, `PREP` set to the §0a value).** Since C8 r9 it takes the lock of row 5a itself and refuses while a row 5a, or anything it started, is alive. It changes both refs in one
transaction and only from the one state it names. If `origin/main` is anything else, for example a newer fetched `main`, it changes nothing and prints both values: keep them and find out.

```bash
# BLOCK m119-refs [owner, arm]
( O=refs/remotes/origin/main H=refs/remotes/r1-hold/prep C=3439bb3f3c5ebb369deb05b47315a0f8be7c8310; L=$(git rev-parse --absolute-git-dir)/r1-m119.lock
if [ -L "$L" ] || { [ -e "$L" ] && [ ! -f "$L" ]; } || ! exec 7>> "$L" || ! flock -n 7; then echo "REFS STOP: row 5a, or something it started, still holds $L, or it cannot be taken; nothing was changed"; exit 1; fi
if [ "$(git rev-parse --verify -q $O)" = "$C" ] && [ "$(git rev-parse --verify -q $H)" = "${PREP:?}" ]; then
  printf 'update %s %s %s\ndelete %s %s\n' "$O" "$PREP" "$C" "$H" "$PREP" | git update-ref --stdin && echo "REFS RESTORED"
else echo "REFS STOP: not the state of an interrupted bracket; nothing was changed"; git for-each-ref "$O" refs/remotes/r1-hold/; exit 1; fi )
```

### 4b. Reboot pre-check (rows 0r and 7r; precondition B22): expected results, STOP conditions, recovery

CAND-M's frozen host gate (row 8) sees only `apt-daily-upgrade.timer`, a running package manager, a pending reboot (a warning) and the
needrestart hold. `r1-reboot-check.sh` adds logind's scheduled shutdown, `Automatic-Reboot`, every timer that reboots, upgrades or
restarts (by name and by what it runs), system cron, an overdue kernel and a change token. It writes nothing and uses no sudo. A probe
that fails, answers in an unexpected form, prints anything on stderr, or meets a file or directory it cannot read prints `UNKNOWN`, and
`UNKNOWN` counts as a STOP.

**Not covered; the operator or owner answers for these:** what a script does under a neutral name (every other due timer is listed in
`RECORD other timers due before the horizon`, every running one and every cron file in the two other `RECORD` lines; read each one); root's and other users' crontabs, `at` jobs and provider maintenance (the
`OWNER` line); `arm`'s own crontab and systemd user timers. System cron covers `/etc/crontab`, `/etc/anacrontab`, `/etc/cron.d` and
`/etc/cron.hourly`, `daily`, `weekly` and `monthly`.

**Closed in C8 r5** (the gaps that C8 r4 listed here):
* **C8 r6: what is not in the two tables below is a `DECISION`, not only a `RECORD`:** an unknown timer that is due, an unknown unit that is running now, an unknown cron file with
  jobs. The script holds the names of the tables. A named unit that is not loaded is `UNKNOWN`, also when its timer has no next run (review A07). `do-agent` was never read, so expect one `DECISION` for it.
* **Owner-only checks need evidence that they ran:** the `OWNER` line now asks for each command's exit code. An empty answer without it is not an empty schedule.
* **Cron files with jobs are listed by name**, in `RECORD cron files with jobs`. A name says nothing about what the file does: read each one that is not in the table below.
* **More restart forms are a STOP**, in cron and in what a timer runs: `pg_ctlcluster … restart|stop`, `service … restart|stop`, `init 0|6`, `telinit 0|6`, `/etc/init.d/… restart|stop`, `invoke-rc.d … restart|stop`, `pg_ctl … restart|stop`.
* **A timer's unit that is running now is listed** under any name, also when its next run is after the horizon: `RECORD timer units running now`.
* **`/tmp` and `TMPDIR` are checked.** Row 10 (P5) and row R run CAND's `release.mjs` from a private directory below `${TMPDIR:-/tmp}`. **That program does nothing and exits 0 when its path contains a
  symbolic link.** So the row STOPs unless `/tmp` is a plain directory that `arm` can write and `TMPDIR` is not set; P5 and the rollback also resolve the directory before use.

**Still open, by design:** the script lists a neutral name, it does not judge it. Nothing here was run on production in C8 r5.

| Cron file | What is recorded | In a sitting |
|---|---|---|
| `/etc/cron.daily/do-agent` | on production in the 14 Nov listing (`../remediation-20261114/hostops/prod-ro/prod-ro-backup.txt`:126); **content not read**; the published DigitalOcean form calls an update script | `cron.daily` runs at 06:25. A window that includes 06:25 needs the owner to read the file first |
| `/etc/crontab` | not in the 14 Nov listing; the stock file starts the hourly, daily, weekly and monthly directories, so a healthy host lists it here | read it on the host: only those four lines are expected |
| `/etc/cron.daily/apport`, `apt-compat`, `dpkg`, `logrotate`, `man-db`, `sysstat`; `/etc/cron.d/e2scrub_all`, `sysstat` | the same listing: stock Ubuntu names; content not read. `/etc/crontab` and the hourly, weekly and monthly directories are not in that listing | `apt-compat` calls `apt.systemd.daily`, which on a systemd host leaves at once. If the row STOPs on one of them: "When a STOP may be cleared", 4 and 5 |
| any other name | – | say in the sitting record what it runs and that it cannot reboot, upgrade or restart anything; if you cannot, STOP |

**Timers recorded on production.** Read on 14 Nov (`../remediation-20261114/hostops/prod-ro/prod-ro-backup.txt`:96–114), 15 Nov
(`../remediation-20261114/run5/b0-prod-probe.result.txt`:64–85) and 7 Dec 2026 (`../issue348-load-20261207/raw/i348-probe-20261207.out`:6–30, 22
timers); not re-read since. **Production's installed unit files and scripts were not read for this table.** What each runs comes from CAND-M's
`deploy/` for the `afldb-*` units, from the DEV host's stock Ubuntu 24.04 units (24 Dec) for the others, and from DigitalOcean's public source for
its agent. If a unit on the day runs something else, it is not in this table.

| Timer | When (7 Dec) | What it runs | In a sitting |
|---|---|---|---|
| `sysstat-collect`, `sysstat-summary` | every 10 min; 00:07 | activity statistics (`sa1`, `sa2`) | no reboot, upgrade or restart |
| `afldb-isr-prune` | every 15 min | `afldb-isr-prune.sh` as `arm`: looks for persisted 404 and redirect entries. As shipped it is a dry run and deletes nothing; it deletes only if the Phase B drop-in (`phase-b-delete.conf`) is installed, which was not checked on production | no reboot, upgrade or restart |
| `fwupd-refresh` | about hourly | `fwupdmgr refresh`: firmware metadata only | no reboot, upgrade or restart |
| **`droplet-agent-update`** | **hourly, up to 15 min late** | **`update.sh`: when a newer version is published, `apt-get install -y --only-upgrade droplet-agent droplet-agent-keyring`** | **can upgrade a package: paused for the window (OD-16, §4c)** |
| `apt-daily` | twice a day, random | `apt.systemd.daily update`: package lists, no installation | while it runs, the row is a STOP: wait and repeat |
| `motd-news`, `update-notifier-motd`, `update-notifier-download` | random or weekly | login messages; data files for installed packages | no reboot, upgrade or restart |
| `dpkg-db-backup`, `man-db`, `systemd-tmpfiles-clean`, `fstrim`, `e2scrub_all` | daily or weekly | housekeeping | no reboot, upgrade or restart |
| `logrotate` | 00:00 | log rotation; its scripts may reload logging services | read `/etc/logrotate.d` first if the window includes midnight |
| `afldb-backup`, `afldb-backup-verify` | 02:20; Wed 03:30 | `scheduled-backup.sh` | outside a daytime or evening sitting; if due, choose another window |
| `afldb-settle-afl-api` | 05:00 | the nightly settle, which writes data | outside a daytime or evening sitting; if due, choose another window |
| `apt-daily-upgrade` | 06:00–07:00 | installs security updates | the script checks it: due before the horizon is a STOP |
| `apport-autoreport`, `snapd.snap-repair`, `ua-timer` | no next run | nothing while they have none | not listed; if one is listed, treat it as not in this table |

**`droplet-agent-update.timer`: OD-16 is DECIDED, option A, by the owner on 24 December 2026** (typed in the coordinator session; relayed to this stream by the
coordinator): "pause the droplet-agent-update timer for the release window". The steps are in §4c.

Why it matters: it is due in every sitting. In the public source it installs a package only when a newer agent is published, so most runs change nothing. When it
does install, `apt` calls needrestart, which on this host may restart any service that uses outdated libraries, except `afldb` and PostgreSQL while their hold
is in place. It also restarts the droplet agent, which serves the provider's console. An installation in progress makes row 7r and row 8 refuse.

| Option (history) | What it was | Outcome |
|---|---|---|
| **A. Pause it for the window** | stop the timer before row 0r and start it again at the end (§4c) | **chosen, 24 Dec 2026** |
| B. Go on with it active | go on only while rows 0r and 7r both print `PASS needrestart holds afldb and postgresql` and `PASS no package upgrade is running` | not chosen. It is not a fallback when the pause fails |
| C. Neither | row 0r is a STOP on every day | not chosen |

**Expected on production, from the last reads (14, 22 and 24 Nov 2026; not re-read since; not a prediction of today's state):** the needrestart hold and the
PostgreSQL blacklist installed, `Automatic-Reboot` not set, `apt-daily-upgrade.timer` in the early morning, and a **pending reboot with an
overdue kernel** (24 Nov: `WARNING reboot pending (6 kernel package(s))`). If that is still so, the result is `DECISION: 2 item(s)`, not PASS.

| Finding | Class | What it means for the sitting |
|---|---|---|
| a shutdown or reboot scheduled in logind, at any time | STOP | the owner cancels it (`sudo shutdown -c`) or takes it in an owned window first |
| `Automatic-Reboot` on, or a reboot timer active, while a reboot is pending or that is unknown | STOP | the host will reboot itself |
| an upgrade, reboot or restart timer due before `<END>` + 30 min; a package manager running now | STOP | choose another window, or wait and repeat |
| a cron line or cron script that reboots, upgrades or restarts, **whenever it runs** (its time is not evaluated); a reboot or upgrade unit running now | STOP | none is expected: see "When a STOP may be cleared" below |
| row 7r: the token differs | STOP | the host rebooted, or afldb or PostgreSQL restarted, inside the sitting: the hold, the baseline and the build must be judged again from row 0 |
| any `UNKNOWN` | STOP | find the cause ("When a STOP may be cleared" below); never treat it as "nothing found" |
| **C8 r5:** `/tmp` is a link or not writable, or `TMPDIR` is set | STOP | rows 10 and R could report success without having done anything. The owner finds out who changed it; nothing is run with a changed `TMPDIR` |
| a reboot pending, or a newer kernel installed than running | DECISION | reboot first in an owned window (recommended), or go on in writing: any restart of the host during or after the sitting then loads a kernel it has not run |
| `Automatic-Reboot` on with nothing pending; a hold or the blacklist missing; an unexplained or unreadable timer after the horizon; no hook writes `reboot-required` | DECISION | the state differs from the record of 22 Nov; explain it before going on |

**When a STOP may be cleared, and by whom.** A `STOP` or `UNKNOWN` is never overruled: no one may go on past it in that run, and a written decision
cannot replace it (written decisions are for `DECISION` lines only). **It is cleared only when the whole row is run again and no longer prints it.**
1. **It passes by itself** (a package manager or `apt-daily.service` running): the operator waits and repeats the row, inside the cutoff.
2. **Anything else:** the operator copies the line into the sitting record and reads the named file or unit, read-only, to find the cause. The
   operator changes nothing.
3. **The cause is real, or cannot be established:** the sitting ends, or the owner deals with it as the table above says.
4. **The cause is harmless** (for example apt's notice about a stray file in `apt.conf.d`): **only the owner** may say so, in writing, with the line,
   the file and the reason. The owner then removes the cause under a separate approval for that change, and the row is repeated.
5. **Harmless, but it should not be removed** (for example a stock cron script that only contains the word "upgrade"): the sitting ends. The
   pattern is corrected in a new reviewed `SREV4`, not on the day.

**Run `start` on an earlier day** (it is read-only and needs no sitting date), so that cases 4 and 5 are found before a window is booked.

**Recovery.** Changing any of these on production (cancelling a shutdown, stopping a timer, installing a hold, rebooting) is an owner act
with its own approval; no row does it, except rows 0p and Z for the one timer that OD-16 covers. The attended reboot, its checks and the console fallback are `../remediation-20261114/hostops/README.md`
§6a (the GRUB and provider-console recovery is **not verified**), the weekly window §6b. **A reboot also starts the paused timer again: §4c "After a reboot".** If the host reboots or a service restarts:
* **before row 5:** the checkout, the build and the database are untouched, but two things may remain: row 2's access hold (gone or stale after a
  reboot; otherwise release it as §4a says) and row 4's baseline file (keep it; take a new one next time). End the sitting, or start
  again from §0 in a new shell if the window allows.
* **between rows 5 and 8:** the access hold is gone or stale and nothing is promoted: `current` still names `7d92042fd110-…`. Do not
  promote. Confirm the site serves that release, treat what rows 5–6 left as §4a says, and row N still applies. If row 5a was running, its next
  `backup` run repairs the bracket and reads the ledger state.
* **after row 8:** the restart starts whatever `current` names, so the new release may already be serving without row 9: run row 9's
  checks and row 10. A failed row 10 is a rollback trigger as usual (row R).

### 4c. Pausing `droplet-agent-update.timer` for the window (OD-16, option A), and the closing checklist

**What the decision covers:** stopping this one timer inside the approved release window, and starting it again. **It does not approve** a sitting, a date, any
other timer, or disabling, masking or uninstalling anything. These steps run only in a sitting the owner has approved separately (§6), not before that
approval's `<start>`. Starting the timer again is always allowed, also after `<end>`. Nothing here has been run on production, and production's installed copy of the
timer has not been read: step 1 is the first read.

The owner runs the blocks in an admin root session (`[ADM-ROOT]`). `od16-state` prints one `OD16` line; copy every one into the sitting record with its time.
**From row 2 until the hold is released (row 10, or an early exit), use a second `[ADM-ROOT]` session** (`adm-vars` first), as for `adm-use-restart`. **Never use the terminal that
runs `adm-hold`:** it reads its input, so a block pasted there does not run, and Ctrl+C there releases the hold.

```bash
# BLOCK od16-state [ADM-ROOT] (read-only)
U=droplet-agent-update; r=$(systemctl show -p ExecMainStartTimestamp --value $U.service 2>&1); [[ $r == *20[0-9][0-9]-* ]] || r=never; t=$(systemctl is-active $U.timer 2>&1); s=$(systemctl is-active $U.service 2>&1); e=$(systemctl is-enabled $U.timer 2>&1); n=$(systemctl show -p NextElapseUSecRealtime --value $U.timer 2>&1)
case "$t/$s/$e" in
  active/inactive/enabled) if [[ $n == *20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]* ]]; then echo "OD16 RUNNING next=$n ran=$r"; else echo "OD16 STOP the timer is active but has no next run"; fi;;
  active/failed/enabled) if [[ $n == *20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]* && $r != never ]]; then echo "OD16 FAILED next=$n ran=$r"; else echo "OD16 STOP the last update failed and the timer has no next run"; fi;;
  inactive/inactive/enabled) echo "OD16 PAUSED (stopped, still enabled; the update is not running)";;
  active/activating/enabled|inactive/activating/enabled) echo "OD16 WAIT the update is running now (timer $t): do not kill it; repeat this block";;
  *) echo "OD16 STOP timer=$t service=$s enabled=$e";;
esac
```

```bash
# BLOCK od16-pause [ADM-ROOT]
sudo systemctl stop droplet-agent-update.timer
```

```bash
# BLOCK od16-restart [ADM-ROOT]
sudo systemctl start droplet-agent-update.timer
```

1. **Before the pause:** run `od16-state`. It must print `OD16 RUNNING next=…`. `OD16 PAUSED` here means someone stopped it already, perhaps an earlier sitting that never
   started it again: STOP and find out. `OD16 WAIT`: repeat until it prints RUNNING.
2. **Pause (row 0p):** run `od16-pause`. It stops the timer only. It does not stop an update that has already started.
3. **Confirm:** run `od16-state` until it prints `OD16 PAUSED`. On `OD16 WAIT`, wait; **never kill, stop or signal the update**, because an interrupted package installation can
   leave `dpkg` half configured. If it is still WAIT when the time left no longer allows the sitting, go to step 5 and end the sitting.
   * **`OD16 RUNNING` here, with or without a WAIT before it: do step 2 once more, then this step again.** The usual cause is harmless: the update was running, installed a new version,
     and the package's own install script started the timer again (public source, `after_install.sh`).
   * **Still `OD16 RUNNING` after that second pause: STOP. Do not pause a third time.** One update brings the agent up to date, so something else is starting the timer, or the stop
     does not work. The sitting ends; run steps 5 and 6 as usual.
   * **How the limits combine:** two pauses at most in each run of steps 1 to 3, and **steps 1 to 3 may be run again once in a sitting, for any reason**: a reboot, a deferral, or
     the timer running again at row 0r or 7r. If they would be needed a third time, the sitting ends. **After row 8 the new release is already
     serving by then:** **no further pause** is made (steps 1 to 3 are over), but starting the timer again (steps 5 and 6, row Z) still has to be done; and the owner must still decide at once, in writing, between row R and finishing rows 9 to 15. Ending the sitting does not make the release accepted.
   * **Only after `OD16 PAUSED`,** run row 0r.
4. **Before every run of row 7r:** `od16-state` must print `OD16 PAUSED` again.
5. **Start it again (row Z):** run `od16-restart`.
6. **Confirm:** `od16-state` must print `OD16 RUNNING next=<date and time> ran=<date and time, or never>`. Give `pause-close` the whole line: without `ran=`, with a time that does not exist, or with a last run in the future it
   closes nothing (C8 r10). On `OD16 WAIT`, a missed check is running, which is expected after a pause: repeat until RUNNING.
   * **RUNNING does not mean the missed check is over.** In the public unit a missed check also gets the random delay, so it usually starts within about 15 minutes, after RUNNING was
     printed. That is normal; nothing in the sitting may still be running by then.
   * **`OD16 FAILED next=… ran=…` (C8 r9, review R8-01): two facts, kept apart.** The timer is scheduled (`next`), and the update that began at `ran` failed (a repository or network error is enough). A failed update is not a
     completed one, so the pause stays outstanding:
     1. give the line to `pause-close`. It writes it down and prints `PAUSE OUTSTANDING … failed` (exit 1);
     2. after the time in `next`, repeat `od16-state` and `pause-close`. `OD16 RUNNING` with a later `ran` closes it normally;
     3. if that later run failed too, read the update log (`/var/log/droplet-agent.update.log` in the public unit; read only), write a decision with an id in the sitting record, and run
        `r1-next-morning.sh pause-close-failed <DECISION> '<the line>'`. It needs the first failure on record, a later failed run and a next run in the future. Repairing the agent is separate work.
     Until one of the two says `PAUSE CLOSED`, row N and row 0 of any later sitting do not start.
   * **No next run, or one in the past:** the timer is not shown to be scheduled. Nothing closes the pause; repeat step 5, then find the cause.

`OD16 STOP` at any step means the timer is not in a state this procedure knows (disabled, masked, not installed, or `systemctl` did not
answer). `OD16 STOP`, and `OD16 FAILED` as well: before the pause, or between the pause and row 8, it is a STOP for the sitting, also when only the last update failed. The owner reads the cause; OD-16 does not cover
repairing it. If the pause was already made, still run steps 5 and 6.

**When to run steps 5 and 6.** Whenever `od16-pause` was run, on every path:

| The sitting ends because | Start the timer |
|---|---|
| all rows passed | after row 15 |
| a STOP, an unapproved DECISION, a refusal, a missed cutoff or an owner abort, at or before row 8, with nothing promoted | as soon as no row is running and the decision to stop is made |
| a rollback (row R) | after R2 and its S9 check have finished, not between R1 and R2: a missed check may start within minutes and install a package |
| a rollback that does not complete (R1, R2 or its S9 check fails) | when the owner has decided what happens next and no row is running; not while a repeat of R1 or R2 is still intended |
| a STOP or failure after row 8 promoted, or at rows 9 to 15, where the owner keeps the new release, or defers the decision | when that decision is made and no row is running. A deferral does not keep the timer stopped: start it, and pause it again (steps 1 to 3; step 3's limit) if rows resume inside the window |
| the admin session or the network is lost | open a new admin session (`adm-vars` first) and run them. If the host cannot be reached, the sitting record stays open until they are done |
| the host rebooted | see below |

**After a reboot.** The timer is stopped, not disabled, so a reboot starts it again, and a missed check usually runs within about 15
minutes.
* **If the sitting ends there,** that is safe: the timer is back as it was. Run step 6 only, to confirm.
* **If the sitting goes on** (§4b "Recovery"), the pause is gone. Do steps 1 to 3 again (step 3's limit) **without delay**, inside the window, before anything else, including before rows 9 and 10 when the reboot
  came after row 8; then row Z at the end as usual.

**If row 0r or 7r names the timer during a sitting, or `od16-state` prints RUNNING before row 7r:** STOP. The pause was missed or something started the timer. If the cause is known (a
reboot or a missed step), do steps 1 to 3 again and repeat the whole row; row 7r's token shows whether the host rebooted or `afldb` or PostgreSQL restarted meanwhile. **This is the
one repeat that step 3 allows in a sitting.** If the cause is not known, or the repeat is already used, the sitting ends. **An update that was running at the pause is not a known cause
here:** step 3 ended in `OD16 PAUSED`, which means no update was running.

**A forgotten restart (C8 r6, review A09).** `r1-reboot-check.sh` lists only timers that are due, so a stopped timer looks the same as a quiet one there; only `od16-state` shows it.
So `pause-open` writes a file on the owner's workstation **before** the pause, and only `pause-close`, given `od16-state`'s own line with a next run in the future and no failed update, closes it (after a second failed update: `pause-close-failed`, with a decision). Closing is one rename: a cut leaves the pause outstanding. A cut session, a
crash or a missed checklist leaves it there. While it is there, `pause-check` prints `PAUSE ESCALATE`, row N does not start, and row 0 of any later sitting is pending. It is on one workstation:
the owner also sets a reminder for the evening of the sitting on another device. If the timer is still stopped at row N: steps 5 and 6 come first, before the backup is judged.
**Before the first pause ever, the owner reads the installed unit and `update.sh` on production, read-only; what is written here comes from the public source only.**

**Closing checklist (every sitting that ran `od16-pause`, however it ended). Copy it into the sitting record:**
- [ ] `od16-restart` was run, at (time): ____ (or: the host rebooted at ____ and the sitting ended)
- [ ] `od16-state` printed `OD16 RUNNING next=____ ran=____`, `next` in the future; or, after two failed updates, both lines and the decision id ____ are recorded
- [ ] the access hold is released or drained (§4a, row 2)
- [ ] what the sitting left behind is recorded (§4a)
- [ ] row N is due tomorrow: yes, if P2 ran / no
- [ ] `pause-close` printed `PAUSE CLOSED …`, and `pause-check` prints `PAUSE NONE`
- [ ] if the first three boxes are empty, the sitting is **not closed**: name who does them and when. Before row N starts, check them again

### 4d. The writer guard (rows 5g, 15c, 15w; C8 r7, review A11)

**Not approved for production.** The commands are here so that they can be reviewed. What it does: PostgreSQL refuses every new login of the role `afldb_import`. That is the role of every GAP-029
stage, of the nightly imports, of the promotion of submissions and of most admin edits. Public pages, sign-in, backups and the migration use other roles.

All commands run in an owner `[ADM-ROOT]` session (`adm-vars` first), **never in the terminal that runs `adm-hold`**. `guard-send` runs on the workstation after §0
and `ws-vars` (it uses `ADM`).

```bash
# BLOCK guard-send [WS]
: "${SUCC4:?}" && r4 "$SUCC4/r1-writer-guard.sh" | ADM 'umask 077; cat > ~/r1-writer-guard.sh' && awk '$2 == "r1-writer-guard.sh" { print "GUARD SHA256 " $1 }' "$SUCC4/SHA256SUMS"
```

```bash
# BLOCK guard-stage [ADM-ROOT] (GSHA is typed: the 64 characters guard-send printed)
GSHA='<64 characters>'; GD=/root/afldb-r1-guard
[ ! -L $GD ] && install -d -o root -g root -m 0700 $GD && install -o root -g root -m 0600 /home/afldb-admin/r1-writer-guard.sh $GD/r1-writer-guard.sh && echo "$GSHA  $GD/r1-writer-guard.sh" | sha256sum -c - && echo "GUARD STAGED" || echo "GUARD STOP"
G() { echo "$GSHA  $GD/r1-writer-guard.sh" | sha256sum -c --quiet - && bash $GD/r1-writer-guard.sh "$@"; }
```

STOP unless the last line is `GUARD STAGED`. `G` checks the bytes before each use. In a new root session run `guard-stage` again; the staged file stays until the guard is cleared.

* **`G state` changes nothing** and may be run at any time. Run it before row 5a, before row 8, before any rollback, after any lost connection, and after a reboot. Rows 5a and 8 and the rollback check the
  guard again themselves (login, marker, sessions, members, prepared transactions, other writers); the role's other attributes and the cluster are checked by `G state` alone.
* **One at a time (C8 r9, review R8-03).** Row 8, the rollback's R1, the clear and the lift hold one lock, `.r1-serving.lock` in the releases folder, until each has ended. A second one stops and changes nothing. A restart is not in
  that lock: the owner restarts only as rows 9 and R say.
* **Transcripts for the clear.** Save the output of rows 10, 11, 12, 14 and 15 on the workstation as `$SIT/acc-p5.txt`, `$SIT/acc-rawhead.txt`, `$SIT/acc-p6.txt`, `$SIT/acc-browser.txt` and
  `$SIT/acc-journal.txt`: `set -o pipefail` once in that shell, then `<the row's command> 2>&1 | tee "$SIT/acc-….txt"`. Row 13 writes its own.
  Row 15 runs in an administrator session, where `$SIT` does not exist: copy its output into `$SIT/acc-journal.txt` by hand. **Row 10 comes first:** a file older than `acc-p5.txt` is refused, so after any restart of
  the service repeat all rows from 10 on. Without all six, the clear refuses. **One run per file:** a file with two result lines is refused as contradictory, so a repeated row replaces its file
  (`tee` without `-a`). The start time inside each file counts, not the time of the copy; the limit is four hours.
* **What the clear proves (C8 r8).** The host itself, at that moment: the ledger; the running release and its start (at least 30 minutes ago); row 10's status pass, with no later promote, rollback or begun rollback;
  rows 12 and 15, no journal entry of the service at error or worse since its start; row 12's health, four of four; row 13, that the new build's manifest is served and the old one is not. A journal that cannot be read counts as a failure.
  One entry at error priority since the start blocks the clear, as it blocks row 15: find its cause, then a restart and rows 10 to 15 again. "No entry" is weak evidence of health, because ordinary error output of the application has a lower priority.
* **Since this suspension, and twice (C8 r9).** The status pass, the start time inside every transcript and the start of the acceptance must be later than the suspension (`<SINCE>`), and the evidence carries its token. So an acceptance
  made before a second `G set 119` does not count: rows 10 to 15 again. The ticks must span the full 30 minutes; there is no tolerance. Directly before the change the script looks again: first the host's own checks (up to about a minute and a half), after them the release, its own record
  (`release.json`), its start, the role and the ledger, and last the journal once more (C8 r10): an error written while the service answered those checks counts. All of this except the requests is read again directly after the change.
* **What cannot be closed.** PostgreSQL and systemd share no transaction. If somebody restarts or replaces the service in the moment between that last look and the commit, the role is enabled for moments although the accepted release
  no longer serves; the same holds for an error in that moment. The same run then reads the state and the journal again and suspends the role: `WG HELD RE-SUSPENDED`. Read which jobs started in between (checklist below). If the run is killed there too, the role stays open; the script had written
  the attempt down, so `G state` prints `WG DANGER … cut` and exits 4: `G set 119` at once. **After every clear that did not end with a `WG` last line, run `G state` first.** `r1-rollback.sh links` refuses in that state; only the named manual form of row R checks nothing.
* **What stays the owner's statement**, because the host cannot see it: row 11 (raw head), the four ticks of row 12 over 30 minutes, the public answers of row 13 through the public address, and row 14 (browser).
  The evidence text ties them to this release, this start, this suspension and one digest of the six files. It shows that the files agree, not that nobody edited them.
* **What it does not stop.** The guard controls one identity: `afldb_import`. It says nothing about the administrator, `afldb_owner`, or any other login that has the right to write; `G set` lists the logins that can write
  `matches` and refuses when there is another than `afldb_owner`. **Prohibited for this release, from row 5g through deployment, rollback, recovery and normal operation afterwards, until a corrected, independently verified release
  serves:** every invocation of `apply-gap029-match-events-production.ts` (`baseline`, `plan` and `apply`, by hand or from any script), and starting any GAP-029 tool with the connection of `afldb_owner` or a superuser. The 64
  labels stay as they are. **Not for operational use until qualified or reviewed for one named operation:** the rookie selections tool and the pre-draft selections tool of ISSUE-336. The sentence for the sitting record: [RECOVERY-DR5.md](RECOVERY-DR5.md#the-label-tool).

**Reconciliation after a clear (owner; copy into the sitting record). Nothing is started again by itself, and nobody replays a job without reading these first:**
- [ ] row 15w printed `M119 RESULT WRITER OPEN` at (time): ____
- [ ] which jobs failed while the guard was set: `systemctl list-timers 'afldb-*'` and `systemctl --failed` (read only). Failed with `not permitted to log in`: expected. Any other cause: find it first
- [ ] the next scheduled AFL API run is left to its timer; it reads the whole season again, so one good run catches up. Record the run and its result: ____ (AFL Tables is retired: its unit does nothing)
- [ ] Brownlow: its next run after the clear ended without that error: ____
- [ ] submissions: every file of match results or player statistics that was **validated** while the guard was set shows an error about unreadable authority: validate it again before judging it.
  Files that wait for promotion are promoted by hand, as usual
- [ ] admin edits that were refused while the guard was set were saved by nobody: tell the editors
- [ ] no failure mail is left unexplained

## 5. Pending owner inputs and blocking dependencies (nothing here is chosen by this packet)

0. **Type-check evidence: CAND-M `3439bb3f` passes (22 Dec, streamanator, Node 22.23.2, `docs/v2/evidence/issue351-candm-repin-20261222/lifecycle/`, `q-typecheck` exit 0); P3's `TC_EVIDENCE` names it.** History: CAND5 `24a21815` passed on 8 Dec (`../successor-repin-20261208/cand5-check.out`).
   History: D4 amended (2 Dec) chose a candidate that fixed the five test typings (`a21eeb05`, run 11); AFLDB-ISSUE-378 is resolved.
1. **Sitting date and window: UNDATED in the CAND5 re-pin (8 Dec); the owner's input** (§2). History of the 2 Dec dated revision, NO-GO:
   - The owner supplied 2026-12-02, 21:00–23:00, cutoff 22:00 and restart deadline 22:05. The six literals carry them in new bytes at `SREV4` `3ba4f3ea…` (§0); the harnesses were rerun at the dated revision (evidence README, "Dated packet").
   - A replacement date is the owner's choice and means re-dating (§2).
   - Fixed in this revision, from the 1 Dec independent review's script items:
     - F-001: header run lines;
     - F-003: the sitting-date literal;
     - F-006: the dated baseline file;
     - F-007: the stale browser label (the output directory is now an argument);
     - F-008: the rollback `verify` bound to `previous`;
     - F-010: the 30-minute proximity bound;
     - F-011: the `: "${SUCC4:?}" &&` row prefixes.
   - F-012 (P1 live pins in PINS.md) stays open, because the live values can be read only on the day (PINS.md §4).
   - The 2 Dec independent review of the delivered packet (R2-001…R2-014) is answered in re-pin r2 (evidence README, "Re-pin r2").
2. **G0 gate date: re-dated in place in the verify bundle (2 Dec); not installed and not reviewed.**
   - `review-fixes-r7-20261128/verify/bundle/g0-core.sh`:18 and the wrapper `verify/afldb-verify-call.sh`:378 accept exactly `^(2026-12-02|2026-12-03)$`.
   - The comment on the wrapper's `AEDT=39600` (:91) names both dates. Both are +11:00 AEDT (DEV zoneinfo, §2). Daylight time ends in early April 2027, so any later re-dating must check the offset again.
   - The wrapper's `BUNDLE_SHA` (:84) and both manifests were regenerated only by `verify/build-sums.sh`, then `--check` (F-003). The new pins are `P_VERIFY` `1064e0166e3abc38f952ee37449b8ba04c47665984d789a93f0b68fa3b0d5be7` and `P_BUNDLE` `4f80528ebd6087b18ab4f29f47a40b8d8c6776a4b27f82015ea09f35b9b5c820`, at `REV` `3ba4f3eac1373cfbc518ba3af644bb8da317d19f`.
   - `OWNER-PROCEDURE.md` carries them at every pin site, plus a history note (F-004). Its other four pins are unchanged at `REV` (F-005 checks, evidence README).
   - **Superseded 4 Dec 2026 (qualify-before-sitting; PREPARED, NOT REVIEWED, NOT INSTALLED):** `g0-core.sh` is date-independent (any real date, only on that Melbourne day) and `candidate-g0` accepts any real date in 2026–2030; the wrapper's release rule still accepts exactly 2026-12-02 and 2026-12-03, so row 0's `g0-date` check (`r1-ready.sh`) reads the same result. `REV`, `P_VERIFY` and `P_BUNDLE` in `OWNER-PROCEDURE.md` move to `c911a53e…`, `f0b2da80…` and `a3682630…`. A future re-dating changes only the wrapper's release rule (:394 at `c911a53e`) and `P_VERIFY`; the installed bundle stays. Record: `docs/v2/evidence/qualify-before-sitting-20261204/README.md`.
   - Still needed: Astra's review, then the owner's reinstall (OWNER-PROCEDURE Phase 3). G0 refuses an installed bundle that was not reinstalled.
   - Left unedited as records: the r9–r12 `offhost/tests/r*q-wrapper-test.sh` (`D=2026-11-25`) and the `test-gate-accept*` suites no longer run against the HEAD wrapper.
   - `a2-core.sh` (same blob, :174) and `r6-pre-verify.sh` (2026-11-25) are R6's and are unchanged. R6 stays NO-GO.
3. **Qualified off-host endpoint.** `review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` is absent, which is the fail-closed state:
   G0 answers `qualification=none` and STOPs, and row 0 STOPs. Creating it is Stu's qualification act (QUALIFY-OFFHOST.md), which includes a
   genuine scheduled 03:10 transfer to the endpoint. This is the first NO-GO reason for 2 Dec (§2). **C8 r5:** the second class, `owner-held-copy` (§5a), needs no endpoint, but
   its own approvals; its policy file is absent too, so today row 0 STOPs for either class.
4. **Owner installs and Phases 0–4** of OWNER-PROCEDURE, unchanged.
5. **Authority after merge.** `ws-accept`'s checker requires `refs/heads/main` and `afldb-gate-reviewed` to name one commit and the
   checker checkout to be it. Merging this branch moves `main`; the owner must then move the tag to the new `main` (or `failed=authority`),
   and again after every later commit to `main` (the approval file included), and check out that commit in the clone `/d/dev/afldb`
   (§0a requires the clone's `HEAD` = `main` = the tag). Merge with a merge commit only: a squash makes `SREV4` unreachable from `main`
   and voids §0 (§0a STOPs on it).
6. **R6 scripts** still bind 17822b29 release ids and 25 Nov: R6 stays NO-GO and needs its own amendment.
7. **Live production state** assumed from the 24 Nov record and re-checked only on the day by P1/P2: checkout at OLD (or 7d92042f/CAND),
   `current`/`previous` links, the leftover unpromoted `17822b29e6de-dbJRijbyEKVd4WDNTmOju` (obsolete; P1 records it).
8. **Reviews before the approval (CAND-M re-pin, 22 Dec).** (a) An **independent release review of `a21eeb05..3439bb3f`**, the 692 non-record paths P2 prints (§1); (b) Astra's review of this re-pin (the `SREV4` of §0, `bb6bcb24…`: the five-entry class rule, `TREE_APP_CAND`, P1's design and `migrationHead` checks, P3's design-input check, P3b's `release.json` assertions, the m119 names digest, the bound tools, the rollback's verdict ordering and D-R5 line, rows 5w and 5b); then a new owner approval statement (§6). The stream-351 independent review of the re-pin (`afldb-reviewer`) is recorded in [evidence/repin-candm-20261222/README.md](evidence/repin-candm-20261222/README.md); it does not replace (a) or (b). History, CAND5 re-pin (8 Dec): (a) An **independent review of `a21eeb05..24a21815`**, the 69 non-record paths P2
   prints (§1), none of which a release review has covered; (b) Astra's review of this re-pin (`SREV4` `0da4fe66…`, which is the re-pin `95cb6bb4…` plus the 8 Dec review fixes B-01 and B-02 in `r1-m119-migrate.sh`: the P2 redesign,
   `r1-m119-migrate.sh`, P4's 119-state check, P1's ledger and owner-DSN checks, the rollback's accept flag); then a new owner approval
   statement (§6). History: Astra's review of this packet, and a new owner approval statement naming `SREV4`, the manifest pin and the window. Recorded
   2 Dec (owner, via the main session): Astra gave **OVERALL: PASS** for the prepared, unapproved packet at `585a606d` (PR #7 head,
   merged as `d28d7160`) and confirmed CAND `a21eeb05`. That verdict covers the undated packet only; the dated revision prepared from
   `d28d7160` (§0a and the dated literals) is new bytes and **needs Astra's review** before the owner's §6 approval. Not given before the 2 Dec cutoff (NO-GO reason 3, §2);
   the dated revision is usable for no sitting, so a replacement date needs a re-dated revision and Astra's review of that.
9. **Migration 119 on production (row 5a).** Its preconditions are checked on the day: the ledger exactly 118 with the 118 state (row 5a
   STOPs otherwise), `.env` naming `AFLDB_OWNER_DATABASE_URL` once (P1). Evidence that the owner DSN existed on production as
   `afldb_owner@localhost:5432/afldb_prod`: Block M on 2 Nov (`docs/v2/evidence/block-m-a-20261102/m1-migrate-readback.txt`:44); not
   re-read since. The migration is in the §6 statement by name.

10. **DEV evidence for the Classic bundle (CAND-M, open).** DEV has not served CAND-M: the 22 Dec DEV deploy of `3439bb3f` stopped at its
   before-checks because DEV's stored design is `footy-record`, and a DEV build would bake that design. Whether DEV must first serve
   CAND-M as Classic (or the owner accepts the lifecycle's Classic build and smoke on the restored production data instead) is an owner
   decision; no row checks it.
11. **Owner decisions of 22 Dec 2026 (ISSUE-351).** D-R1b (CAND-M, preparation and qualification only) APPROVED; **D-R4 APPROVED:** the
   profile's release base (`RELEASE_BASE_LEDGER_*` 118, `RELEASE_PENDING_MIGRATIONS` 119) advances to 119 only after a successful
   production release **and** completed acceptance checks (rows 10–15 and N), by a records commit on `main`; not before. **D-R5
   APPROVED:** no GAP-029 stage executes while the serving release's expected migration head is incompatible with the live database;
   the reviewed rollback (`--ledger-head` / `--accept-schema-ahead`) and schema-ahead safeguards stay. What enforces D-R5 and what is
   procedural: `docs/v2/evidence/issue351-candm-repin-20261222/README.md` §6; it covers both states where 119 is live and
   `7d92042f` serves: after a rollback (row R) and after row 5a when rows 6–8 refuse (§4a `5a apply`). D-R2 (endpoint) and D-R3 (date)
   are open (item 3, §2).
12. **Production fact P1 now depends on (review G-011, open; owner, read-only, before dating).** P1 STOPs unless the serving
   release's `release.json` names `migrationHead` `118_fixtures_unconfirmed_participants.sql`. The serving `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`
   was built at `7d92042f`, whose `deploy/release.mjs` (since `c3364559`, 14 Nov; an ancestor of `17822b29` and `7d92042f`) writes
   `migrationHead` at build and adopt (`7d92042f:deploy/release.mjs`:1137, 1685), so the field is expected, but nobody has read it on
   production. The owner reads it (read-only, outside :16–:18):
   `ssh afldb 'node -e "const j=require(\"/home/arm/afldb-releases/releases/7d92042fd110-XWruOm_9nLCSMY8nGPqYU/release.json\");console.log(typeof j.migrationHead===\"string\"?j.migrationHead:\"absent\")"'`;
   expected `118_fixtures_unconfirmed_participants.sql`. Anything else is a STOP for dating: P1 and the rollback design then need a
   reviewed change (a new `SREV4`), decided before the sitting, never on the night.
13. **C8 fix A-prime (24 Dec 2026; owner decision OD-R1: "approval for remediation and qualification only. It is not production release
   approval").** `main` carries migration 120 (`120_data_issue_adjudications.sql`, since `85b96b41`), which CAND-M does not ship; without
   the C8 bracket row 5a is NO-GO (`../cycle-20261223b/351/MIGRATION-120-VS-CANDM.md`). This revision is the C8 **logic** revision,
   **undated**: it implements and rehearses the bracket, the exact exclusion pin and row 0's `refs` input
   ([C8 change record](../cycle-20261224/351/C8-CHANGE-RECORD.md), [rehearsal](../cycle-20261224/351/README.md)). Still owed before §6:
   (a) the dated C8 revision by the re-dating procedure in the change record (the seven literals, the G0 wrapper rule, a new
   `SREV4`, manifest and `P_VERIFY`); (b) the harnesses not run in this cycle (rehearse-d4, d4p4, g0date) rerun at that revision.
   **26 Dec 2026: `g0date` cannot run at any revision that has the 4 Dec verify packet, dated or not.** Its driver and its fixture builder expect the 2 Dec form of `g0-core.sh`:18 and
   stop there. `../qualify-before-sitting-20261204/`'s `qbs-wrapper-test.sh`, `qbs-redate-export-test.sh` and `zone-rule-check.sh` (no containers) and `qbs-run.sh` (docker) are owed in its place;
   (c) **no migration numbered 121 or above, and no change to 120 or any earlier migration, merged to `main` between C8 and row N**
   (row 0's `refs` input and row 5a's delta pin STOP otherwise, and only a new reviewed revision clears that); (d) Astra's review (C10)
   of the dated C8 revision. An internal review is never Astra's approval.
14. **C8 r3 and r4, reboot pre-check (B22, 24 Dec 2026, cycle c24b).** `r1-reboot-check.sh` is written and simulated
   ([change record](../cycle-20261224b/351/C8-R3-CHANGE-RECORD.md)); it has **not** run on production. Owed: Astra's review with the rest of C8 (C10); rows 0r and
   7r on the day; and, recommended before the freeze, one early owner run of `start`, because the last record (24 Nov) shows a pending
   reboot, which is an owner decision (reboot first in an owned window, or go on in writing). **OD-16 is decided (owner, 24 Dec
   2026, option A):** "pause the droplet-agent-update timer for the release window"; rows 0p and Z, §4c. It approves no sitting and no date. The script gaps listed in §4b are closed in C8 r5.

15. **C8 r5: option 4 as a second backup class (30 Dec 2026; engineering only, UNDATED, NOT APPROVED).** Both classes are supported; none is preferred by a script. Record: `../cycle-20261230c/351/`. Owed before a sitting under
   class `owner-held-copy`: the owner's statements E, F1 and F2, preparations a to d, the sitting statement and the policy file (§5a); Astra's review of this revision, dated, with the wrapper and the checker. OD-12 (`../cycle-20261230b/351/OD-12.md`) is open.
17. **C8 r9 and r10: outstanding evidence, all of it from production or from DEV serving CAND-M; no undated revision can supply it.** The Classic bundle on a real host (item 10); root's own call to the database and the import role's state (item 16);
    every other login that can write; the list of AFLDB units with their states and the way back for each (§4a, emergency form); the timers that are switched on, root's and other users' cron, `atq` and provider notices (rows 0r and 7r); the installed unit and script of the droplet agent; the capacity and the real mount
    for the off-host volume; real durations. The dated revision needs Astra's review of its own, after these.
16. **C8 r7: the writer guard (30 Dec 2026; built and rehearsed on an isolated database, NOT APPROVED for production).** Owed before a sitting may use it: one read-only `G state` on production on an earlier day, with its own approval, because the expected cluster name, the absence of a comment on the role and `afldb_owner` as the only other writer were never read there by this script (review F-012); the owner's written approval of the suspension
    of `afldb_import` on production; who may decide on an emergency lift, and the times in [RECOVERY-DR5.md](RECOVERY-DR5.md); a read-only look, on the day, at which import timers are enabled there; and
    the independent review, part 2. Without the guard rows 5a and 8 refuse, so without that approval there is no sitting on this packet.

## 5a. The backup class: qualified endpoint, or owner-held copy (C8 r5)

**One sitting has one class.** It is named by the owner, given to row 0 as `<CLASS>` and to `ws-v7` as `BCLASS`, and written down by row N's `preserve`. No script chooses or changes it. An absent endpoint does not lead to the other class; the sitting stops.

| | `qualified-endpoint` | `owner-held-copy` |
|---|---|---|
| Rule | QUALIFY-OFFHOST.md, unchanged | section 1 of `../cycle-20261228/backup/OWNER-DECISION.md`: preparations a to d, conditions 1 to 9 |
| Committed file in `review-fixes-r9-20261128/offhost/` | `QUALIFIED-ENDPOINT` | `OWNER-HELD-COPY`, for one sitting |
| Who proves the second copy | the endpoint's verifier, asked over ssh | this workstation reads the bytes of the owner's file and compares them with production's answer of the same call |
| Valid | until the pin is withdrawn | the sitting day and the next day; never after 30 June 2027; not once an endpoint is committed |
| streamanator | refused | refused, and not asked anything |

Both files at once: every script STOPs.

### Statements and policy file (class `owner-held-copy`)

Five files, made in this order and committed together by a reviewed merge **on or before the sitting day, before the tag moves**. Each statement file holds the statement and nothing else, in plain ASCII. **An agent may prepare the files; the words are valid only when the owner has sent them. A file on disk is no approval, and row 0 cannot tell who wrote it.**

1. `offhost/records/ohc-E.txt`, `ohc-F1.txt`, `ohc-F2.txt`: statements E, F1 and F2 of [the approval paper](../cycle-20261230b/backup/APPROVALS.md) section 6, without the quotation marks. F2 must name the commit of the **dated** wrapper and checker and the result `PASS`.
2. `offhost/records/ohc-sitting-<SITTING_DATE>.txt`: the text below. **PROPOSED wording: the owner may change it, which makes a new script revision.**
3. `offhost/OWNER-HELD-COPY`: eleven lines `key=value`, nothing else needed: `format=afldb-owner-held-copy-v1`, `endpoint=owner-held-copy`, `independent-storage=yes`, `independent-administration=no`, `workstation-inbound=none`, `record-file=records/ohc-sitting-<SITTING_DATE>.txt`,
   `record-sha256=<sha256 of that file>`, `accepted-on=<date of E or later>`, `policy-expires=<at the latest 2027-06-30>`, `sitting=<SITTING_DATE>`, `prod-restore-on=<date of the weekly restore>`.

```text owner-held-copy-sitting
S: I name the sitting on [DATE] for the class 'owner-held copy' of F1: CAND [REV], successor scripts at SREV4 [REV] with manifest [SHA].
Preparation a: production's Phases 0 to 4 were done on [DATE].
Preparation b: in the same session as Phase 3, on [DATE], the 03:10 pull was switched to the new directory, and on [DATE] a new dump had arrived.
Preparation c: production's administration key was removed from streamanator and replaced on [DATE].
Preparation d: on [DATE] the archives reported healthy, the newest workstation copy was of [DATE], and a decryption check passed on [DATE].
I read on production that its scheduled weekly restore last succeeded on [DATE].
Nothing on streamanator reaches my workstation: no shared folder, no login, no backup made by it.
The disk that will hold the copy is inside my workstation.
I will make each gate call myself, keep the transcript and keep the copy until row N has passed, and then delete it, at the latest on [DATE].
This approves no merge, no other sitting and no release.
```

Row 0 refuses: a changed, missing or added word; a date that is not real, lies in the future or is out of order; another candidate, script revision, manifest or sitting; a workstation copy more than 3, a decryption check more than 7 or a weekly restore more than 9 days before the sitting; a last day other than the sitting + 3;
a reviewed commit whose wrapper or checker differs from the clone's by one byte; a policy changed after the statement was signed. The release approval (§6) is separate and still needed.

### Row 1 under `owner-held-copy`

1. **In the owner's own Git Bash window.** The block refuses a window that is not interactive or belongs to an automated session. An agent may prepare the values; it does not make the call and does not judge it.
2. After 02:20 production's dump exists. The owner brings **that** file, `afldb_prod-<YYYYMMDD of the sitting>-<HHMMSS>.dump`, from any source to one folder on the workstation's own encrypted disk, for example `C:/afldb-g0/`: readable by the owner's account only, not shared, not synchronised. **The workstation fetches it; nothing pushes it.** Do not open it. Keep its name.
3. `ws-vars`, `ws-kh`, `ws-v7` with `BCLASS=owner-held-copy` and `OHC=<policy-sha256 of row 0>`, `ws-4.6`, `ws-gate-g0` with `LCOPY=<full path>`, `ws-accept`.
4. The owner reads the GO line and writes the decision to go on, or not, into the sitting record.

**Rows 1 and N read the policy file and the digest of the sitting statement, not the words of E, F1 and F2.** Only row 0 reads those; so row 0 must have passed on this `PREP`. The window check is a tripwire against a mistake, not proof of who types.

**If it is interrupted** (window closed, computer restarted, connection lost): nothing on production changed. Open a new window and repeat from `ws-vars`. Earlier transcripts are kept as `kept-<time>-…`; never delete them. A half-copied file is refused by its checksum: copy it again. A transcript without `g0.exit` was interrupted and counts as no answer.
**If the policy file has changed since row 0,** `ws-v7` STOPs: repeat §0a and row 0. **If the workstation is not available,** there is no G0 and no sitting; nothing else may take its place.

### Row N under `owner-held-copy`

The next morning needs **that morning's** dump, copied anew. The sitting's file does not serve: its name, its bytes and its digest are refused one by one. If row N passes, delete both plain copies the same day and record it, at the latest on the sitting + 3 days; the same day if the sitting is cancelled.

**If row N is still open on the sitting + 3 days (C8 r6; a proposal, the owner decides with statement S).** The two rules meet: keep the copy until row N passes, delete it by that day. Then:
the gate stays closed, no further sitting and no new use of this class; the owner opens an incident under ISSUE-352 that day and writes in it whether the sitting's plain copy is the only one that
is proved. If another proved copy exists (a restore of the encrypted archive, with the same digest), the plain copy is deleted as planned. If not, it is kept in its encrypted, unsynchronised
place under that incident, with a new last day of at most 7 days written by the owner. No script extends the day, and keeping the copy does not make row N pass.
**Then retire the policy, whether the sitting passed, failed or was cancelled:** a reviewed commit removes `offhost/OWNER-HELD-COPY` (the statements under `records/` stay). While it is committed, a later endpoint is refused ("exactly one may exist") and every G0 and version call STOPs once it has expired.

### Outcomes

The wrapper ends every `OWNER VERDICT G0` line with `outcome=<word>`, and row N's `classify` ends with `NEXT-MORNING OUTCOME <WORD>`. **Only `pass` is a pass. A missing or unknown word is never one.**

| Outcome | Means | Do |
|---|---|---|
| `pass` | every condition that a program can check holds | the owner reads and decides |
| `fail` | the verifier judged the backup and answered no: bad, or its origin is not proved | an incident for ISSUE-352; no sitting |
| `stop` | refused before a judgement (policy, date, identity), or a verifier failed its own self-check (`exit=3`) | find the cause; a new run. **`exit=3` is a possible incident: do not repeat before the owner has read it** |
| `not-judged` | no class is committed, or the date is not of this packet: **nothing was checked** | this is not a good result; owner |
| `missing-evidence` | a file or record is not there | the local copy: bring it, repeat. An endpoint's transfer record: possible incident for ISSUE-352, not to be repaired by hand |
| `invalid-evidence` | something is there and is wrong: name, bytes, checksum, digest, another day | keep it, find out why, repeat with the right one |
| `execution-failure` | a program or connection failed, or was interrupted | repeat |

## 6. Owner approval statement (template only; not approved)

Recorded, when given, as `APPROVAL-<SITTING_DATE>.md` in this directory (row 0 reads it at the clone's HEAD). **The file is exactly
the four lines below, with every `<…>` filled, and nothing else** (only line wrapping and surrounding whitespace may differ): no heading, no quotation marks, no label, no note and no decision
line before or after it.

```text
I approve the attended release of CAND 3439bb3f3c5ebb369deb05b47315a0f8be7c8310 on <date> between <start> and <end>
Australia/Melbourne, with promotion cutoff <CUTOFF_LOCAL> and restart deadline <RESTART_BY_LOCAL>, using the successor scripts at
SREV4 <40-hex> with manifest <64-hex>, G0 by my owner path with the reviewed verify packet <P_VERIFY>, inside an access hold, including migration 119_draftguru_gate_app_read.sql.
Production release only; R6, the reboot and the 383/384 data steps are not approved.
```

Until every `<…>` is filled by Stu and §5 items 1–5, 8, 9 and 10 are met (item 10 by the owner's recorded decision either way), the release is NO-GO. The statement names migration 119 because row 5a writes the production schema; it does not by itself record the independent review of `a21eeb05..3439bb3f` (§5 item 8), which is a precondition, not a clause. Explanatory notes, context, conditions and
instructions for the sitting (the kind `APPROVAL-20261124.md` carried) go in the sitting record `SITTING-<YYYYMMDD>.md` (§7
substitution above), never in the approval file.

How row 0 reads it (Astra r1 MED 3, whole-file form; engineering form, for the owner to confirm, wording unchanged). The file must be
committed as a regular file (not a symlink) in **plain ASCII**: printable characters, tabs and line breaks only (CRLF is fine; a
UTF-8 byte-order mark, UTF-16, a non-breaking space or any other byte is `PENDING approval`, with its own message; Windows
PowerShell 5.1 `Out-File -Encoding utf8` writes a byte-order mark, so use an editor that saves plain text). Row 0 then normalises the
**whole file** (CR removed, tabs and line breaks made spaces, runs of spaces made one, leading and trailing whitespace dropped; nothing
else is removed) and requires the result to **be** the statement above, case for case, anchored at both ends. Line wrapping and
surrounding blank lines or indentation are therefore free; any other text in the file, before, after or inside the statement
(backticks included), is `PENDING approval`, whatever it says. The template prints no heading, so a heading is refused too. `<date>` is the sitting date `YYYY-MM-DD` and must equal the
five `SITTING_DATE` literals; `<start>` and `<end>` are Australia/Melbourne `HH:MM` on that date (no packet literal holds them: row 0
requires start before end, start before the cutoff time and the restart deadline no later than the end; the 24 Nov budget shape in
§2 is not enforced); `<CUTOFF_LOCAL>` and `<RESTART_BY_LOCAL>` are P4's literals exactly (`YYYY-MM-DD HH:MM`); `SREV4` and the
manifest are the §0 values; `<P_VERIFY>` is the sha256 of `review-fixes-r7-20261128/verify/SHA256SUMS` at the clone's HEAD (the
packet row 0's G0-date check reads), and it must also be the one `P_VERIFY=` value in `review-fixes-r8-20261128/OWNER-PROCEDURE.md`
at the clone's HEAD, the reviewed pin that `ws-gate-g0` and `ws-accept` pass (review A1-002; a re-dated verify packet updates both,
§5 item 2). Also refused: any `<…>` or `PENDING` left in the file, a second statement, and a reworded, partial or split sentence. Row
0 checks the text's form and fields; it cannot prove who wrote it.
