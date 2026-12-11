<!-- DOC | Step session summary for ISSUE-388 P4 E8 on the DEV cluster, tagged-row and workspace cleanup, and the records PR (2026-12-12) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00025: ISSUE-388 P4 E8 on DEV, cleanup and records (12 Dec 2026)

Orchestrator run (resumed after the admin 21 stop) in worktree `D:\dev\afldb-issue-388` on `claude/issue-388-p4-records`.
Trigger: the owner's "reactivated admin 21 on DEV". Records of truth: `issues/open/AFLDB-ISSUE-388.md` 7i rows P4-E8, P4-S6
and the Resume point; `issues/open/AFLDB-ISSUE-388-evidence/p4/README.md`. Returns: `.phaneslight/returns/issue388-p4-20261211/`
(00-41; no agent was dispatched in this step, so no new return).

## Work completed
- Census guard after-reactivation PASS (18:58:09Z; return 41's 18:52:11Z census had read id 21 disabled and stopped).
- Reset, `isr`, `pw-preview` 8/8, `pw-signout` 1/1; after-window repeat at 20:02:34Z (3,810 s) PASS.
- Revoke (3), census after-revoke PASS (91 / 0 / 0), shred proven.
- Tagged rows: 4 counted, 4 deleted in one verified transaction on `afldb_dev`, recount 0.
- Every P4 DEV-host workspace (30 loopback, the deploy workspace) and the kit deleted, text evidence archived first to
  `D:\tmp\afldb-i388-p4-host-evidence-20261212\`.
- Records: evidence README, `EYEBALL-20261212.md`, `SHA256SUMS`, E8 results; issue plan rev 29; `issues.md`, `IssuesIndex.md`,
  `CHANGELOG.md`.

## Findings and dispositions
- None new. No Classic difference, no E8 failure, counts as expected.
- **Process note:** the after-window wait moved from a local background sleep (which a tool timeout might kill) to a `nohup`
  job on the DEV host; the local waiter was stopped before it ran anything, so the repeat ran exactly once.

## Work outstanding
- **Owner:** accept the P4 contact sheets (exits P4); deactivate admin 21; rule on P4-E1-LAYOUT, V-SD-02 and V-FR-01 /
  R10-388-02; merge the records PR.

## Resumption point
As in the issue plan's 7i Resume point row.
