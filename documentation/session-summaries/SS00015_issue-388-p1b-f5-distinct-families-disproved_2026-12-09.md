<!-- DOC | Step session summary for the ISSUE-388 P1b-F5 distinct-family font fix check, disproved and reverted (2026-12-09) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00015 — ISSUE-388 P1b-F5: distinct self-hosted family names tried, disproved, reverted (2026-12-09)

Orchestrator run `issue388-p1b-20261209`, step "F5 fix" (owner decision 9 Dec: "Fix F5 with self-hosted fonts under
distinct family names", diagnose first, stop and report if it does not remove the miss). No sub-agent dispatched in
this step; returns folder unchanged (`.phaneslight/returns/issue388-p1b-20261209/`). Nothing pushed, merged or deployed.

## What was done
- `fc5aa9ad`: Stats Desk's faces moved to `next/font/local` as `AFLDB Stats Sans` (400/500/600 on the Plex Sans
  variable file, 700 static) and `AFLDB Stats Mono` (400/500/600); five latin woff2 files byte-identical to the
  Google builds in the P1b workspaces (fontkit-verified family, weight and latin coverage), OFL text (body identical to
  Debian's copy) and a README with SHA-256; wrapper tokens repointed; tests extended. Focused vitest 103/103,
  typecheck 0, lint:gate ratchet PASSED.
- Candidate workspace rebuilt in place at `fc5aa9ad` (BUILD_ID `0DXEFNXXFGy08ku6Z1rvb`, first attempt).
- Diagnose-first check, `tools/font-diag.cjs` (F5 revision), 3 runs: `AFLDB Stats Mono` 600 `unloaded` at first
  render with 248 elements asking for it; first `th` 68.5625 px, then 67.8438 px after one recalculation. Same as
  before the change. Result file `issues/open/AFLDB-ISSUE-388-evidence/p1b/results/font-diag-fc5aa9ad.txt`.
- Stopped as instructed: `455f15c2` reverts `fc5aa9ad`; `git diff 9883619f 455f15c2` is empty, so the earlier P1b
  verification still describes the branch tree.
- Records: evidence README F5 row, `SHA256SUMS`, plan rev 10 (header, revision row, 7f F5 row), issues.md 388 entry
  and row, ISSUE-391 note (option b still open for all three designs), IssuesIndex 388 row. No CHANGELOG entry (no
  retained behaviour change).

## State and open items
- P1b-F5 MED, open, owner decision: the shared family name is not the cause; mechanism still not established.
- DEV host: candidate workspace now holds the `fc5aa9ad` build (not the reverted tree); its earlier outputs are in
  `p1b/out-edb500c2`. All P1b servers stopped. Temp admin 21: password and TOTP reset 03:27Z, 3 new sessions revoked,
  49 total, 0 active; secrets shredded. Search-log rows tagged `afldb-issue388-p1b`: 120 (none added).
- Resumption point: owner decision on F5 (and ISSUE-391); then push/PR approval for `claude/issue-388-p1b`.
