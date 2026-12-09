<!-- DOC | Step session summary for ISSUE-388 P1b-F5 resolved by declared difference and font-loading test, P1b ready for review (2026-12-09) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00016 — ISSUE-388 P1b-F5 resolved by declared difference plus test; P1b ready for review (2026-12-09)

Orchestrator run `issue388-p1b-20261209`, step "F5 resolution". Owner decision (9 Dec, verbatim): "Accept the swap and
make the equality check wait for fonts". Returns: `.phaneslight/returns/issue388-p1b-20261209/` (10 closure re-check).
Nothing pushed, merged or deployed; no source change (`git diff 1b6f5541 HEAD -- src` empty).

## Done
- `938d896f` (tests only): the capture spec's preset/layout sweep, before each of the 10 measurements, enumerates every
  (style, weight, first family) the measured elements' text uses from computed styles, calls `document.fonts.load`
  with that text, waits for `fonts.ready`, checks each font; a rejected load, a web-font family with no face for latin
  text, or a font still unloaded fails the check. Loads recorded in the 1440 meta JSON. No tolerance or row relaxed.
- Plan rev 11: 3.6 declared difference (5) (design faces fetched on first use may reflow wrapper text once; not
  Classic; evidence `results/font-diag*.txt`), revision row, header, 7f P1b-F5 resolved.
- DEV host: candidate rebuilt in place at `938d896f` (BUILD_ID `aYIA6D-s8UeD2MyavYLTH`); design builds stay `653bcac3`
  (`src/` identical). Preview 76 passed / 0 failed / 27 skipped, 249 captures, preset/layout equality PASS for all
  three designs (0 differences, 0 font failures); live 6 passed / 12 skipped per design, 198 captures. Evidence
  `issues/open/AFLDB-ISSUE-388-evidence/p1b/results/f5-938d896f/`, `SHA256SUMS` 697 lines.
- Workstation: focused vitest 452/452, typecheck 0, lint:gate PASSED (343 in 48).
- Records: evidence README (state, commits, builds, E2, E7, tests, F5, T3), issues.md 388 bullet, row and next action,
  IssuesIndex 388 row, CHANGELOG P1b bullet (the declared behaviour).

## State
- Every loopback criterion PASS; **P1b ready for review**. PENDING owner: E6/E8 on DEV, E9 (PR, review, DEV deploy),
  owner eyeball, ISSUE-391.
- Temp admin 21: reset 03:39Z, 1 session revoked, 50 total, 0 active; secrets shredded. Search-log rows tagged
  `afldb-issue388-p1b`: 156 (36 added by the preview run; none deleted). All P1b servers stopped.
