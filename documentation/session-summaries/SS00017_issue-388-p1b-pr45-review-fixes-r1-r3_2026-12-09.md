<!-- DOC | Step session summary for ISSUE-388 P1b PR 45 review findings R1 to R3 fixed and pushed (2026-12-09) -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# SS00017 — ISSUE-388 P1b: PR #45 review findings R1-R3 fixed (2026-12-09)

Orchestrator run `issue388-p1b-20261209`, step "PR #45 review fixes". Owner instruction (9 Dec, verbatim): "Fix the
three review findings and push to PR #45". Returns: `.phaneslight/returns/issue388-p1b-20261209/` (11 closure
re-check). Push authorised for this step only (fast-forward of `5d1db216`); no merge, deploy or PR-state change.

## Done
- `062beab6` (tests only): capture spec checks R1 (tap on the current page's link closes each menu, 390/834), R2
  (body link then Back keeps each menu closed, 390/1440), R3 (consent banner bottom = viewport bottom, or Stats Desk's
  tab-bar top, on every design capture with the banner); static R3 rule check in `tests/site-design.test.ts`.
- `be7d70ba`: Stats Desk `BottomChrome.tsx` / `TopChrome.tsx` close on a click inside a link; Club Archive
  `Header.tsx` clears `openAt` on pathname change during render; `club-archive.css` banner `bottom: 0`.
- Before (spec `062beab6`, pre-fix builds): preview 5 failed (R1 SD 390/834, R2 CA 390/1440, R3 CA 390), live CA 2
  failed (R3 390 light/dark); static R3 test fails with `bottom: 0` removed.
- After (cand/sd/ca rebuilt at `be7d70ba`, first attempt each): preview 88 passed / 0 failed / 33 skipped; live 6/12
  skipped per design (fr build unchanged at `653bcac3`); `site-design-check` PASS x3; E1 re-run PASS (route tables
  identical, HTML 12/13 equal to base as before, CSS +4 B gzip, computed style vs base 76/78: `home` 390 height, the
  vault's random draw). Another admin (id 4) saved the `afldb_dev` settings at 04:59:04Z (theme `modern`, layout
  `sidebar`): dynamic routes differ from P1.0 in candidate and base alike; recorded, not this run's doing.
- Teardown 05:05Z: servers stopped (no listener on 3890-3899), temp admin 21 6 sessions revoked, 0 active of 56,
  secrets shredded; search-log rows tagged `afldb-issue388-p1b` 232 (76 added, none deleted).
- Workstation: focused vitest 455/455, typecheck 0, lint:gate PASSED (343 in 48).
- Records: evidence README (PR #45 section, builds, E1/E2/E7, tests, findings, T4), `results/pr45-be7d70ba/`,
  `SHA256SUMS`, plan rev 12 (7f PR45-R1..R3, R3 why-missed), issues.md, IssuesIndex, CHANGELOG P1b bullet, `run.sh`.

## State
- Every loopback criterion PASS; P1b ready for review on draft PR #45. PENDING owner: E6/E8 on DEV, E9, eyeball,
  ISSUE-391. Temp admin 21 and search-log rows: see the README side-effects section.
