# Fresh-session prompt: re-pin the successor release packet to CAND5 (use only after owner decision D-R1)

Paste the block below into a new session in `D:\dev\afldb-i379` (or a new worktree from `main`). It assumes the owner has approved
D-R1 (CAND5 = `24a21815706dbff29991bb2bdd32cab253f498db`) in words. If they have not, stop at step 1.

```text
Task: re-pin the AFLDB successor release packet docs/v2/evidence/release-18a018d6-successor-20261201/ from CAND a21eeb05 to
CAND5 24a21815706dbff29991bb2bdd32cab253f498db, as listed in docs/v2/evidence/successor-repin-20261208/README.md §4
(items 1-8). Item 9 (independent review, merge, tag, approval) is the owner's.

Authority (owner, 8 Dec 2026): scoped repository inspection, local edits, local branches and commits, and focused tests and
rehearsals in fresh disposable workspaces on streamanator (ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100; Node
22.23.2 at ~/.nvm/versions/node/v22.23.2/bin must be put on PATH explicitly, since a non-interactive shell gets Node 18).
No production contact, no install, push, PR or merge without a specific approval. Leave the DEV .env backup in place.

Steps:
1. Confirm the owner's D-R1 wording is in issues.md (ISSUE-351). If it is absent, stop and ask.
2. New branch from main. Change CAND literals and header history lines in the 12 scripts and 3 rehearsal scripts (README §4 table).
3. Add the migration-119 row (README §4 item 1): P1 still asserts ledger 118; a new owner row applies 119 under the owner role
   after a fresh backup and verifies 118 -> 119 and app_readable_tables 55 -> 57; P2-P5 assert ledger 119; r1-rollback.sh
   passes --accept-schema-ahead 119_draftguru_gate_app_read.sql with the reason. Reuse the rehearsed commands in
   docs/v2/evidence/closeout-20261208/README.md §3.1.
4. P3 TC_EVIDENCE names docs/v2/evidence/successor-repin-20261208/cand5-check.out.
5. Leave the packet UNDATED (README §4 item 6). Do not re-date the G0 verify bundle.
6. Regenerate SHA256SUMS, PINS.md §3, the RUNBOOK header table, §1, §5 and §6. Write a re-pin evidence README in the packet.
7. Rerun rehearse-d4.sh, phase4, the release rehearsal and printed-check.sh on a fresh streamanator workspace at the new SREV;
   record the counts against the old ones (13/13, 15/15, 192/0).
8. Update ISSUE-351/367/376/383/384 entries, the Open Issues table and IssuesIndex.md. No CHANGELOG entry (records and release
   scripts only, no behaviour change).
9. Commit locally. Return the commit, the counts, and the approval text for: push and PR, independent review, merge with a merge
   commit, and the tag move.
```
