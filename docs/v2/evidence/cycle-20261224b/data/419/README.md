# AFLDB-ISSUE-419: remaining admin workflow validation (cycle 24 Dec 2026 (b), stream data)

This updates [`DEV-FIRST-USE-PACKET.md`](../../../cycle-20261224/open-issues/419-dev-first-use/DEV-FIRST-USE-PACKET.md) (the packet). Its procedure
stands; section 2 lists what changes. **Nothing was written to shared DEV, no discrepancy was created there, and no writer refusal was bypassed.**

## 1. DEV preconditions, read again (read-only, 24 Dec 07:23Z)

[`results/dev-reconfirm.txt`](results/dev-reconfirm.txt), against the serving release `035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA`:
- the DEV checkout is now at `035bc2ad`, clean; its `tools/`, `src/` and `data/reference/` trees equal `main` `5ef8bff7`;
- ledger 120; pre-checks `[1]` 0, `[3]` 0/0, `[5]` all 0, `[6]` 0/0; ledger rows 0, unledgered 0; DraftGuru batches 9, latest 182; backlog people 0;
- the three Gary Stevens rows, the writer DSN targets, Python/psycopg and the 43 snapshot files as in the packet;
- the gate `plan` refuses on the same four checks and the same one person. No reboot is pending.

Every packet §3c figure still holds.

## 2. Changes to the packet

| Packet | Now |
|---|---|
| §3 item 4 and §3b: DEV checkout and pin at `1dd26324` | **`035bc2ad`**. In §3b use `git … archive 035bc2ad`. Between the two, the two writers this packet runs differ only in `backlog_issues.sql` (ISSUE-427, same rows); all figures below are from the current code |
| §3a `REV` (`1c9dc445…`) | **Unchanged**: it only fetches three helper files whose SHA-256 values are pinned, and they still match |
| §3 item 2 and §8: no DEV restore procedure | Written and rehearsed, including as the rollback of a complete ISSUE-419 run: [`../dev-restore/README.md`](../dev-restore/README.md). Take its `facts` right after the §3b dump. Using it on DEV still needs the owner's approval |
| §5: a gate `verify` after the DraftGuru run was "not tried" | Rehearsed. It needs the pins of the §5 `plan`: `--expect-after-sha256`, `--expect-picks-after-sha256`, `--expect-newly-linked-sha256`, `--expect-baseline-sha256`, and `--expect-batches-before 10`, **not 9**, because the dry run adds a batch row first. PASS: `VERIFY: OK`, exit 0. Run it before the birth-date stage |
| §5: the refusal of `plan` | After the real run on the copy, `plan` reports `PLAN: OK`: the run itself removes the cause. This informs O-419-DEV-2; it does not decide it |
| §6: `--validate-only` "NOT REHEARSED" | Rehearsed: "21 club artefacts verified, 16,731 rows", "done (validate only)", exit 0 |
| §7: figures "follow by arithmetic; not observed" | **Observed exactly**, for one acceptance and its reopen through the real page. After the reopen `resolved_accepted` stays 1 (the reopened row is history) |

## 3. Rehearsal through the real page

Private stand-in (a restore of the fresh DEV dump, database named `afldb_dev`, `127.0.0.1:55931`), served by a copy of the DEV release's own build on
loopback, with two synthetic administrators, real sign-in with TOTP and the real Server Actions. Transcripts: [`writers`](results/writers.txt),
[`page`](results/page.txt), [`backlog`](results/backlog.txt), [`verify`](results/verify.txt).

| Step | Observed |
|---|---|
| Access | anonymous → 307 `/admin/login`; plain administrator → `/admin`, page not shown |
| Whitespace-only reason (both kinds) | refused: "A resolution reason is required. Nothing was changed." |
| Birth-date run | fill 92, agree 13,253, disagree 2, filed 2; again: fill 0, unchanged 2 |
| Accept one birth-date row | open 1, accepted 1, ledger `accepted` 1, disputed 1; writer again: unchanged 1, nothing refiled |
| Reopen it | open 2, ledger `reopened` 1, disputed 2; writer again: unchanged 2 |
| **Backlog kind** (one SYNTHETIC source figure, set by SQL on the copy) | importer opens 1; accepted on the page; importer again opens 0; source figure changed: importer opens a new issue; accepted; reopened on the page; importer again opens 0. Unledgered 0 throughout |

(The harness line "the accepted view names it" looks for the issue number in the text; the accepted view does not print that number. The counts are the check.)

## 4. Defect found and fixed

At 390 px the whole page scrolled 257 px sideways. The latest DraftGuru import's note is one unbroken 624 px token, which any link-only import writes.
Fixed with `overflowWrap: 'anywhere'` on that span in `src/app/admin/player-links/discrepancies/page.tsx`, with a regression test in
`tests/player-link-mutations.test.ts`. Built and measured again: section 6.

Not changed (LOW): at 1280 px, with both sidebars open, the decision block (48 rem) is about 60 px wider than its column, so its right edge is reached by
scrolling the table.

## 5. Status, stated separately

**Proven in isolation:** both kinds end to end (importer, page, ledger, re-import, changed evidence, reopen), access control, gate `verify`, and undoing a
whole run by restore.

**Outstanding on shared DEV:** the first use itself. No writer has run and no decision has been made there. DEV has no backlog person, so the backlog kind
cannot be exercised on DEV with real data. Owner decisions: O-419-DEV-1, O-419-DEV-2, use of the DEV restore procedure as the rollback, and the birth-date
run (it also fills 92 birth dates and rewrites 13,347 evidence rows).

**Production obligations (unchanged; production not contacted):** migration 120 and its grants before the code; the residual-loss count before the next
promotion; approval of the release; no acceptance on production before migration 120 is there.

## 6. The fix, built and measured

[`results/fix-check.txt`](results/fix-check.txt).
