<!-- DOC | Step session summary for ISSUE-388 P4 final evidence, PR 65 merge, DEV deploy, E7, and the admin 21 stop (2026-12-12) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00024: ISSUE-388 P4 final evidence, merge, DEV deploy, E7 and the admin 21 stop (11-12 Dec 2026)

Orchestrator run on branch `claude/issue-388-p4` in worktree `D:\dev\afldb-issue-388`. Procedure followed the P4 plan and the owner's launch decisions.
Records of truth: `issues/open/AFLDB-ISSUE-388.md` section 7i, rows P4-VR, P4-FINAL, P4-E1-LAYOUT, P4-F-CONN, P4-DEV and the Resume point.
Returns: `.phaneslight/returns/issue388-p4-20261211/` (00-40).

## Work completed
- Visual review fixes:
  - `2072ee72`: V-FR-02/03/04 and V-SD-01.
  - `cda41045`: V-SD2-01.
  - `7ebcacf2` plus `1f053d07`: V-CA-01. The nominations table hid columns B and HO at 1440; all 8 now fit, with scrollWidth equal to clientWidth.
- Closure re-checks 2 and 3: PASS (returns 38 and 40).
- Final head `1f053d07`:
  - E1 PASS under the reworded (8).
  - E3-E7 and E9 PASS on the final FR, SD and CA builds.
  - Records commit `0811c9f5`.
- PR #65 merged as `03411d33` with a head-SHA guard.
- DEV backup at `backup-20261211T140810Z`, verified.
- `sync-dev.ps1`: assess READY, execute exit 0. Release `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ`, Classic.
- E7 on the DEV cluster: PASS.

## Findings and dispositions
- **MED, handled: P4-F-CONN.** Parallel builds plus five loopback servers exhausted the `afldb_dev` connection slots, and one SD build failed. The builds were then serialised. The live DEV service was healthy at the 14:08Z state read.
- **LOW, owner visibility: P4-E1-LAYOUT.** The shared layout chunk is +131 bytes, the CA trail mapping, shipped inert. There is no DOM difference.
- **LOW:**
  - V-SD-02: design-consistent, no pin at 390.
  - V-CA-01: scrolls at 900-1023px and at 834, with the pin applied below 900.
  - V-CA-02..06.
- **INFO:**
  - The coach streaming flake.
  - The error-shell harness limits (S4a-F-004).
  - V-FR-01 and R10-388-02: whether a Classic error shell ignores the stored theme is left to the owner.
- **Process note:** I could not send the owner's requested one-line S4a root-cause status mid-run, because the only channel back to the main session ends the run.

## Work outstanding (by step)
- **E8 on DEV**, after the owner reactivates admin 21: census, reset, isr, pw-preview, pw-signout, after-window (3,600 s), revoke, census, shred.
- **S6:**
  - Tagged-row cleanup: expect 4.
  - Delete every P4 DEV-host workspace and the kit.
  - Records PR: README, SHA256SUMS, EYEBALL with contact sheets, issues.md, IssuesIndex.md, CHANGELOG.md.
- **Owner:**
  - Contact-sheet acceptance: `reports/ui-evidence/2026-12-11-issue388-p4-contact-sheets/`.
  - Admin 21 deactivation.
  - Rule on P4-E1-LAYOUT.

## Resumption point
Exactly as in the issue plan's 7i Resume point row. The deploy workspace is `/mnt/ssd/afldb-i388-p4-dev-20261212T0010Z`, and the records branch is `claude/issue-388-p4-records`.
