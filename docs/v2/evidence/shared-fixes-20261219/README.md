<!-- DOC: Shared fixes run (ISSUE-395/396/399/400/401/403, 404 assessment, 405-F), 19-20 Dec 2026: evidence index and results summary -->
<!-- UPDATED: 2026-12-20 -->

# Shared application fixes, 19-20 December 2026: run record

Records written by the run (worker W-5 draft, completed by orchestrator 3 after the DEV deploy and cleanup).

## 1. What the run was

One coordinated development cycle for six open issues and two read-only or maintenance items, on the DEV host and the
workstation, under one owner brief:

| Issue | Subject | Result (drafted; the orchestrator downgrades any entry whose final check fails) |
|---|---|---|
| ISSUE-395 | Footer wording for not-recorded statistics | Resolved |
| ISSUE-396 | Classic `/players` row identity and `/search` placeholders on a phone | Resolved |
| ISSUE-399 | "Try again" on the error boundary cannot recover | Resolved |
| ISSUE-400 | AFLW match page prints "null" for a missing club name | Resolved |
| ISSUE-401 | Theme, AFLW context and keyboard use on error and not-found pages | Resolved |
| ISSUE-403 | Five small reading faults shared by Classic and the three designs | Resolved |
| ISSUE-404 | Hall of Fame and coach data that reads wrongly | Read-only assessment done; stays OPEN (owner decisions) |
| ISSUE-405 | Activation follow-on from ISSUE-388, section F only | Section F done; stays OPEN |

Owner authority: the owner's instruction of 19 December 2026, recorded verbatim in [`OWNER-BRIEF.md`](OWNER-BRIEF.md).
It authorises the scoped work, one consolidated DEV deployment and the records; it forbids production access, activating
any design, changing readiness flags or the stored design selection, enabling admin 21, writing existing DEV data,
touching `.codex/`, removing the retained ISSUE-388 worktree or archives, and starting ISSUE-405 execution. None of
those happened (see sections 7 and 8).

Plan: `documentation/plans/PLAN-shared-fixes-20261219.md` (sections 2 and 6 hold the acceptance and the amendments
A-1 to A-9; section 7 holds the checkpoints). Base: `origin/main` `40a24823`. Branch `claude/shared-fixes-20261219`.

Product commits on the branch (in order): `d4d7b0c9` (399 and 401), `4615d1a0` (395, 396, 400, 403), `174588d5` (405
section F comments), `2eb2d787` (placeholder review follow-ups V-01 to V-03), `2ea395d7` (test re-pin, F-M7-01 census,
tests only), `d3220d80` (F-501 and F-502, the Classic `/players` focus fix). Final head: `bca085cd`.

## 2. Identity and release facts

| Item | Value |
|---|---|
| Code PR | #81, merged as `9393220a` |
| Records PR | the PR that adds this file (head-guarded merge; see `git log` on `main`) |
| DEV release | `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv` (Classic) |
| Rollback release | `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c` (expected `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`) |
| Backup before deploy | taken 14:30Z 19 Dec UTC and restore-verified on isolated PostgreSQL 16 (BACKUP-VERIFIED: pg_restore 0, 19 of 19 counts, ledger 119); copy with SHA-256 check at `/home/arm/backups/afldb-shared-fixes-dev-20261219T1428Z` (`results/s7-dev-backup-verify.txt`) |
| Post-deploy checks | DEV release `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv` (one sync-dev execute, exit 0; rollback `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`): four workers on BUILD_ID `zOcOl6HUXK-JwUDVaeBuv`, health ok, `site-design-check --expect classic --workers 4` PASS twice (cold slugs `john-yeates-7765`, `simon-tregenza-11894`), body witness 186/0 failing, SEO 206/0 different, stored `site.frontend_design` "classic" unchanged, readiness all four true in the bundle and unchanged in source, admin 21 disabled with 0 active sessions, telemetry +0/+0; new footer sentence on `/`, `players-pin` on `/players`, the Hall of Fame empty message, `/aflw/seasons` 2026 "Not yet decided", 404 with no internal-error text (`results/s7-dev-post-checks.txt`) |
| Telemetry deltas | `nl_search_log` 2294 and `app_health_events` 73 at S1 and after every later step, the DEV deploy included (+0/+0); nothing deleted; admin 21 disabled, 0 active sessions throughout |
| Final-head rebuild validation | Classic `aCRE4O0whNsMFvFxP2Sas` and Stats Desk `A-G2P2dDX3onQcets8iTb` rebuilt at `ba5e4aec` (product code `d3220d80`): site-design-check PASS on both; `/players` pin probe 0 fail (422 keyboard steps, 60 pointer clicks, 360 to 1440 px, light and dark); Stats Desk focus-reveal probe 0 fail; Classic equality only the approved rows; styles 112/112; Linux `tests/site-design.test.ts` 488/488; lint gate 338/43 (`docs/v2/evidence/shared-fixes-20261219/results/s6-h6-summary.txt`) |
| Production | not accessed, not changed. Production does not have these changes |

## 3. Validation totals (from the persisted worker returns)

Local (workstation, Windows):

- `npm run typecheck`: exit 0 (workers, closure, and again after `d3220d80`).
- `npm run lint:gate`: 338 errors in 43 files against a baseline of 338 in 43, PASSED (ratchet unchanged).
- Focused vitest at closure (`AFLDB_TEST_DATABASE_URL` unset): 7 files, 2070 passed, 25 skipped (all in
  `tests/deploy-release.test.ts`, not investigated), 0 failed. After `d3220d80`: six suites, 2015 passed, 0 failed.
  `tests/site-design.test.ts` 485 of 485; `tests/site-design-parity.test.ts` 1296; `tests/format.test.ts` 138;
  `tests/site-settings.test.ts` 50; `tests/grid-solver-spec.test.ts` 26.

Linux (DEV host, disposable workspaces, no shared service touched):

- Production-mode builds at `2eb2d787`: Classic (cand) `KHatnsarqKSvrRSxT-x7V`, Footy Record `Qcu5Mvt2VsQ-o1FofbGfY`,
  Stats Desk `8-v1uJ3Aw8ZbJyr5p0y4J`, Club Archive `6AhsNggGm3q15KwzwJKFL`; base `40a24823` `sK-ffgRthi1u2fZbnxEqM`.
  Readiness block identical to base in every bundle (all true). New selectors are present in the built CSS.
- `site-design-check --workers 4`: PASS in all four (`results/s5a-site-design-check-*.txt`).
- DB-free full vitest: base 322 files, 110 failing files, 86 failed tests (environmental: integration tests needing
  `AFLDB_TEST_DATABASE_URL`, python and sample-data tests); candidate 111 failing files, 87 failed tests. The single
  candidate-only failure was the F-M7-01 cancel-button census (finding F-101), fixed by the recorded test re-pin
  `2ea395d7`. No Linux re-run of `tests/site-design.test.ts` followed the re-pin before the final-head run (closure
  C-009); see section 2 for the final-head result.
- `lint:gate` on Linux 338 in 43 PASS; `tests/sync-dev-remote.test.sh` 42 passed, 0 failed (generated-payload cases
  NOT RUN by design).
- Classic equality, base against candidate, 206 routes: noise baseline 204 equal and 2 streaming-order noise routes;
  body HTML differs on 22 routes, all on rows approved in `APPROVED-DIFFS.md`; 178 routes differ only in script chunk
  references (judged LOW findings F-301 and F-302 in `APPROVED-DIFFS.md`); computed styles equal on 112 of 112 unaffected
  combinations, with the `/players` positive control differing as approved.
- 399 fault injection (Classic and Footy Record, `/aflw/clubs` and `/clubs`, 390 and 1440): requests equal clicks, no
  document request, no loop, transient fault recovers with one RSC request and no reload.
- 401 theme and AFLW context: 0 wrong themes in 180 frames across four builds; AFLW home link present on every
  `/aflw` not-found frame; global-error exercised by chunk rewrite (8 frames).
- Placeholders (Chromium): all 59 displayed strings whole in Classic at 360 to 1440; reduced motion shows one value over
  10 s in 72 cells; 0 React #418, #423 or #425 in 72 loads.
- Final-head probes (rebuild of Classic and Stats Desk at the final head): Classic `aCRE4O0whNsMFvFxP2Sas` and Stats Desk `A-G2P2dDX3onQcets8iTb` rebuilt at `ba5e4aec` (product code `d3220d80`): site-design-check PASS on both; `/players` pin probe 0 fail (422 keyboard steps, 60 pointer clicks, 360 to 1440 px, light and dark); Stats Desk focus-reveal probe 0 fail; Classic equality only the approved rows; styles 112/112; Linux `tests/site-design.test.ts` 488/488; lint gate 338/43 (`docs/v2/evidence/shared-fixes-20261219/results/s6-h6-summary.txt`).

## 4. Review findings and dispositions

| Review | Verdict | Disposition |
|---|---|---|
| 02, plan review (S0) | PASS-WITH-MED | All MED folded into the plan (section 6, A-1 to A-9) before any code |
| 08, diff review of `0f004571` | PASS-WITH-MED (V-01, V-02, V-03) | All three MED fixed in `2eb2d787`; V-04 to V-06 LOW recorded as declared limits (399, 403, 400); V-07 to V-10 INFO |
| 16, delta review `2ea395d7..d3220d80` | PASS | D-001 to D-003 LOW and D-004, D-005 INFO recorded; Footy Record and Club Archive judged not to need a rebuild at the final head (see section 6) |
| 14, closure (phase close) | No MED or above | C-001 to C-005 LOW and C-006 to C-009 INFO recorded; C-004 acted on (census test tightened); C-07 API diff reconciled |

Worker escalations and their dispositions: H1 F-001 MED (placeholders cannot fit by CSS alone) decided as plan A-9(e);
H2 F-101 MED (stale F-M7-01 pin) fixed by test re-pin `2ea395d7`; H5 F-501 and F-502 MED (keyboard focus under the pinned
column; sort links without a ring) fixed in `d3220d80`; D1 F-001 MED (Haydn Bunton Jr identity link) recorded as X-1 in
ISSUE-404 (data, not fixed here).

## 5. Declared limits (each is written into the issue it belongs to)

- 403-4 window (R-09, V-05): a live AFLW season reads complete once no fixture is scheduled and before the finals
  fixtures load. Pre-existing, not worsened.
- V-06: other AFLW lists (match search, season results, AFLW home, season ladder) still print an empty club link when a
  club name is null. It never prints "null".
- A-9(b): React #418 and one recoverable-hydration beacon on an unmatched `/aflw/*` address. Pre-existing; the static
  not-found cannot know the path. The page reads correctly after hydration and the stored theme is re-applied.
- A-9(d): a reader without JavaScript gets an empty shell on an error or route-level not-found page (framework behaviour).
- V-04 / F-401: no in-flight or pending state on "Try again". Requests still equal clicks; no loop or timer.
- Placeholder fit proven in Chromium only; WebKit and Firefox are not installed on the host.
- F-503: forward Tab can leave a link partly clipped at the table's right edge (not pin-specific).
- F-504 and D-001: `/players` at 1024 px scrolls about 130 px with no pin, as specified; the focus reveal also scrolls to
  un-clip a keyboard-focused link there (benign).
- F-509: the sticky site header can cover a keyboard-focused control already in the viewport, site-wide (pre-existing; no
  `scroll-padding-top`). With H6-2 (Classic's fixed mobile tab bar at 390 px, not measured) it is tracked as new ISSUE-406.
- F-601 / D-003: Stats Desk sort links gain a 2 px ring, Footy Record and Club Archive keep their own 3 px rules.
- D-002: keyboard focus within 1 s of a pointer press is not revealed (inherited 1000 ms window).
- C-005: fixture coverage: the `2017-gf` AFLW fixture lost one position-cell pin (Bianca Sample) to satisfy the mutation
  self-test.
- A stored footer override on another environment keeps its own text (395; DEV has none; production not checked).
- The 401 theme sweep covered widths 360, 390 and 1440 on Classic and 390 and 1440 only on the three designs.
- Transient recovery of `global-error.tsx` is unit-covered only; the browser probe exercised its document, theme, focus
  and persistent retry.

## 6. Recorded supersession of ISSUE-388 P6-I-1

ISSUE-388 P6 pinned the boundary files and Classic and shared CSS as untouched. This run moved those pins deliberately,
each commented in place:

- `tests/site-design.test.ts` SHA-256 pins of `src/app/error.tsx` and `src/app/not-found.tsx` (A-2): re-pinned; the
  no-design-import assertions are kept.
- F-M7-01 cancel-button census (`2ea395d7`): the files naming `-webkit-search-cancel-button` are now the three design
  stylesheets plus `src/styles/globals.css`, with an exact-line check of the one Classic-scoped rule and its body
  (`display: none`).
- F-501 and F-502 (`d3220d80`): two source pins on the literal focus-reveal listener replaced by five pins through the
  shared `usePinnedFocusReveal` hook.

Footy Record and Club Archive were built and checked at `2eb2d787`, not rebuilt at the final head: the design path of
`PinnedFocusReveal` is statement-equivalent and pinned by unit tests (review 16), and the only design-visible change, the
`.sort-control` ring, is out-ranked by their own `!important` rules. Stats Desk, rebuilt at the final head, is the live
stand-in for the shared hook.

## 7. Disclosures

- No production access of any kind. No database write. No `lxc`, `wsl` or sudo. The shared DEV service on :3100 and
  :8090 was never used for fault injection or probing. Admin 21 stayed disabled (census before and after).
- Two read-only Git commands (`git log --oneline -3`, `git status --short`) were run by the H5 worker, which its brief
  and CLAUDE.md section 9 did not authorise; they changed nothing. The H4 worker ran one read-only `git status --short`
  for the same reason (no effect). Both were disclosed by the workers in their returns.
- `afldb-closure` regenerated `.phaneslight/registry/` (gitignored) for the API diff: added 21, removed 0, changed 1
  (`scoringColumns` gains an optional `sides` parameter), reconciled.
- Not-found edits (`src/app/not-found.tsx`, `src/components/NotFoundAflwLink.tsx`) are in no worker return but are
  disclosed in the `d4d7b0c9` message and plan A-3(d) (closure C-001).
- PNG frames are gitignored under `reports/ui-evidence/2026-12-19-shared-fixes/` (H4 131 files, H5 461 files); their
  SHA-256 lists are in `results/s5b-h4-png-sha256.txt` and `results/s5b-h5-png-sha256.txt`.

## 8. Evidence index

Records and plans:

- [`OWNER-BRIEF.md`](OWNER-BRIEF.md): the authority record.
- [`APPROVED-DIFFS.md`](APPROVED-DIFFS.md): approved Classic differences, masks and judged findings.
- [`ISSUE-404-ASSESSMENT.md`](ISSUE-404-ASSESSMENT.md) (decision table in section 8) and
  [`ISSUE-404-EXTERNAL-CHECKS.md`](ISSUE-404-EXTERNAL-CHECKS.md).
- `documentation/plans/PLAN-shared-fixes-20261219.md`.

`results/` by group:

- S1 base investigation (`s1-*`): telemetry before and after, admin 21 census, stored settings, build record, error and
  not-found frames, Classic mobile measurements (3d placeholders, 3e `/players`).
- S5a candidate validation (`s5a-*`): readiness and CSS selector checks, builds (cand, fr, sd, ca), `site-design-check`
  x4, vitest diff base against candidate, lint gate, `sync-dev-remote`, Classic equality (`s5a-equal*`,
  `s5a-html-compare*`, residual analysis), computed styles, telemetry and admin 21 before.
- S5b(a) 399 and 401 (`s5b-h4-*`): fault injection, theme and AFLW frames, global-error rewrite, PNG hashes.
- S5b(b) visuals (`s5b-h5-*`): placeholders per design, `/players` pin, Stats Desk tray, console, 403 frames, footer,
  PNG hashes.
- S6 final head (`s6-h6-*`): Classic `aCRE4O0whNsMFvFxP2Sas` and Stats Desk `A-G2P2dDX3onQcets8iTb` rebuilt at `ba5e4aec` (product code `d3220d80`): site-design-check PASS on both; `/players` pin probe 0 fail (422 keyboard steps, 60 pointer clicks, 360 to 1440 px, light and dark); Stats Desk focus-reveal probe 0 fail; Classic equality only the approved rows; styles 112/112; Linux `tests/site-design.test.ts` 488/488; lint gate 338/43 (`docs/v2/evidence/shared-fixes-20261219/results/s6-h6-summary.txt`) (currently `results/s6-h6-summary.txt` and the probe outputs
  written by the H6 worker).

`tools/` by group (all SELECT-only or loopback-only; none writes data):

- Kit: `lib-telemetry.cjs`, `build.sh`, `search-log-count.cjs`, `admin21-census.cjs`, `settings-read.cjs`.
- Fault injection: `fault-proxy.cjs`, `fault-server.cjs`, `probe-error-frames.cjs`, `probe-classic-mobile.cjs`.
- S5a: `s5a-run.sh`, `s5a-equal.cjs`, `s5a-styles.cjs`, `s5a-vitest-diff.cjs`.
- S5b: `s5b-fault.cjs`, `s5b-theme.cjs`, `s5b-global-error.cjs`, `probe-h5-placeholders.cjs`, `probe-h5-pin.cjs`,
  `probe-h5-checks.cjs`.
- S6: `probe-h6-pin.cjs`, `probe-h6-sd.cjs` (and any file the H6 worker adds).

## 9. Deploy, cleanup and checksums (placeholders)

- Deploy (one consolidated DEV deployment through `deploy/sync-dev.ps1`): `results/s7-dev-summary.txt`, `s7-dev-assess-console.txt`, `s7-dev-execute-console.txt`, `s7-dev-gate-assess-record.txt`, `s7-dev-gate-execute-record.txt`, `s7-dev-host-phases.txt`, `s7-dev-backup-verify.txt`, `s7-dev-post-checks.txt`.
- Post-deploy confirmations (plan A-6): DEV release `9393220a2dcb-zOcOl6HUXK-JwUDVaeBuv` (one sync-dev execute, exit 0; rollback `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`): four workers on BUILD_ID `zOcOl6HUXK-JwUDVaeBuv`, health ok, `site-design-check --expect classic --workers 4` PASS twice (cold slugs `john-yeates-7765`, `simon-tregenza-11894`), body witness 186/0 failing, SEO 206/0 different, stored `site.frontend_design` "classic" unchanged, readiness all four true in the bundle and unchanged in source, admin 21 disabled with 0 active sessions, telemetry +0/+0; new footer sentence on `/`, `players-pin` on `/players`, the Hall of Fame empty message, `/aflw/seasons` 2026 "Not yet decided", 404 with no internal-error text (`results/s7-dev-post-checks.txt`).
- Cleanup of host workspaces, kit directory and lock directory, with proof that no worker, browser, server or chain was
  alive: all seven run workspaces, the kit and the deploy workspace removed from `/mnt/ssd` after a liveness check and after archiving to `D:\afldb-retained\shared-fixes-20261219\` with verified SHA-256 (`results/s8-cleanup.txt`); backups, releases, protected worktrees kept.
- `SHA256SUMS` of this directory: `docs/v2/evidence/shared-fixes-20261219/SHA256SUMS` (every file in this folder except itself).
