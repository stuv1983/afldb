# AFLDB-ISSUE-388 P2 evidence: design presentations of `/`, `/players/[slug]`, `/players/[slug]/matches`, `/draft`, `/draft/[year]`

Branch `claude/issue-388-p2` (local commits, not pushed), merge-base `0fcf7e91`. Execution plan
`documentation/plans/PLAN-issue388-p2-execution.md` (criteria E1-E10 in section 7; section 12 binding). Issue plan
`issues/open/AFLDB-ISSUE-388.md` section 7g (dispositions and findings P2-F1..F9). Every run here is on **loopback builds
in disposable workspaces on the DEV host**; nothing was deployed, and the stored design on `afldb_dev` stays Classic.
No design is ready (3.3), so no design is selectable live: P2 is **implemented; exit criteria PENDING** (E10).

## Runs

| Run | Commit | Stamp | Outcome | Evidence |
|---|---|---|---|---|
| E1-early (after S1) | `f8d2372e` | `20261210T0930Z` | Route table identical to base; 8/8 Classic P2 instances equal | `results/e1-early-html-compare.json`, `results/page-diff-S1.txt` |
| S4a | `39d14944` | `20261210T0952Z` | Classic clean; design failures P2-F5..F8 (sideways page scroll, SD selectors, journey click intercepted, CA placeholder) | `results/` (top level), `results/s4a-sha256.txt`; images `reports/ui-evidence/2026-12-10-issue388-p2/` |
| S4a re-run (r2) | `ff28e2a5` (fixes P2-F5..F8) | `20261210T1116Z` | Every S4a criterion PASS | `results/r2/`, `results/r2/sha256.txt`; images `reports/ui-evidence/2026-12-10-issue388-p2-r2/` (361 PNGs, gitignored) |
| S4b | `ff28e2a5` (candidate `20261210T1116Z`) | same | 5.4 items 1-5, 5.5 8/8 + sign-out, staff E1 | `results/s4b/` |
| r3 (closure F-001 fix) | `aac05a94` (design-only files) | `20261210T1217Z` (fr, sd, ca; cand and base reused) | E3-E6, E7 items 1-3 and 5, E9 PASS again; table notes unclipped in every design at 1440/834/390; SD and CA picks tables fit at 1440 | `results/r3/`, `results/r3/sha256.txt`; images `reports/ui-evidence/2026-12-10-issue388-p2-r3/` (262 PNGs incl. 9 note clips, gitignored) |

## Builds (r2 and S4b)

| Label | Workspace | Commit | BUILD_ID | Design | Notes |
|---|---|---|---|---|---|
| base | `/mnt/ssd/afldb-i388-p2-base-20261210T0935Z` | `0fcf7e91` | `oSorVZEp_ovUyfcMLyBi0` | Classic (database) | reused from S4a, single process `:3892` |
| cand | `/mnt/ssd/afldb-i388-p2-cand-20261210T1116Z` | `ff28e2a5` | `K_sKmxamlXNh-TyOppDcZ` | Classic (database) | 4-worker cluster `:3891`; R4-388-01 order: typecheck before build rc 0, direct `next build` refused (no record), `npm run build` OK |
| fr | `/mnt/ssd/afldb-i388-p2-fr-20261210T1116Z` | `ff28e2a5` | `r_QRGo9RirCBsPpCIbntD` | footy-record (env, unready allowed) | `:3893` |
| sd | `/mnt/ssd/afldb-i388-p2-sd-20261210T1116Z` | `ff28e2a5` | `h3PQ13myLXAM3MKC0ftTd` | stats-desk (env, unready allowed) | `:3894` |
| ca | `/mnt/ssd/afldb-i388-p2-ca-20261210T1116Z` | `ff28e2a5` | `11RdDUeXdEQDCrrSLyfc-` | club-archive (env, unready allowed) | `:3895` |
| fr r3 | `/mnt/ssd/afldb-i388-p2-fr-20261210T1217Z` | `aac05a94` | `QS8AcRqriSR0mfPSyFKRF` | footy-record | `:3893` |
| sd r3 | `/mnt/ssd/afldb-i388-p2-sd-20261210T1217Z` | `aac05a94` | `DaIvMGT6D1MGYpD3OZv3f` | stats-desk | `:3894` |
| ca r3 | `/mnt/ssd/afldb-i388-p2-ca-20261210T1217Z` | `aac05a94` | `WumAX4zeoh7yyJbhLyVpZ` | club-archive | `:3895` |

`aac05a94` changes only design-scoped files (`src/components/site-design/**`, `src/styles/designs/**`, `tests/format.test.ts`), so the Classic candidate and the S4b evidence at `ff28e2a5` stand for it (closure re-check, scope item).

S4a builds at `39d14944` (stamp `20261210T0952Z`): cand `H0nUxX9Ze5bAwF2OYBvB-`, fr `TtksCHgJfCp5DHo83zoRg`, sd
`ryZRro_qjrnF0_I6RCSLr`, ca `6LLaeAEO1gpJlqMVXfObu`.

## Criteria (state at the end of this run)

| # | Criterion | State | Evidence |
|---|---|---|---|
| E1 | Classic equals baseline | **PASS.** Route tables of cand, fr, sd, ca identical to base. HTML 17/17 public/anon routes equal to base after the declared stylesheet links (5 vs 4, 3.6 item 1). Staff `/admin` and `/admin/settings` equal to base (signed in, S4b; staff HTML stays on the host, hashes only). Classic computed style cand vs base 54/54. No Classic page requests a design font (34 pages, cand and base). Against the frozen P1.0 hashes both builds differ alike (stored Classic theme changed on `afldb_dev` since P1.0; same-day base comparison unaffected) | `results/r2/route-tables.txt`, `results/r2/html-compare.txt`, `results/s4b/html-compare-staff.txt`, `results/r2/classic-style-cand-vs-base.json`, `results/r2/classic-font-check-*.json` |
| E2 | Tests | **PASS (focused), full run environmental failures only.** Focused 357/357 (`format`, `site-design`, `site-design-parity`, `coach-profile-route`, `seo`); typecheck clean; lint gate 338/43 (ratchet). Full `npx vitest run` on the Windows workstation at `ff28e2a5`: 12,481 passed, 233 skipped, 92 failed; the failures are 101 integration files refusing without `AFLDB_TEST_DATABASE_URL` and 11 tooling suites needing Python `psycopg`, gitignored source data, symlink rights or Git timing (`after-siren-normalisation`, `b1a-successor-lib`, `brownlow-season-artefact`, `coach-reconciliation`, `draftguru-acquisition`, `father-son-reconciliation`, `fitzroy-core-import`, `height-reconciliation`, `prune-not-found`, `reference-data`, `sibling-reconciliation`), none importing a file P2 changed. Capture spec lists 46 P2 tests (design run) | this README |
| E3 | Captures (5.3) | **PASS.** Frames fr 82, sd 88, ca 83; 0 hydration failures, 0 page errors, 0 aborted, 0 frames with page-level horizontal scroll; console errors only the 404 document of the unmatched URL (as Classic) | `results/r2/pw-live-*/capture-meta.p2.*.json` |
| E4 | Journey search → profile → draft | **PASS** in every design at 1440 and 390, from the home search and the header search: `/search?q=Martin+Leslie` 200 (suggestion list dismissed), `/players/martin-leslie-9175`, `/draft/1986` pick row; every request tagged | `results/r2/pw-live-*/p2-checks.*.json` (`e4`) |
| E5 | Mobile season tables | **PASS.** FR pinned season cell stays at the region's left edge after `scrollLeft` 240; SD each of four groups shows only its own cells; CA cards 7/7 (Leslie) and 19/19 (Dyer), breakpoint 900; no page-level scroll (overflow probe 12/12 escape 0) | `results/r2/pw-live-*/p2-checks.*.390.json`, `results/r2/probe/overflow-*.json` |
| E6 | Not-recorded cells | **PASS.** Jack Dyer: Classic 95 not-recorded, 0 zero cells; each design 95 and 0, equal by row and column, at 1440 and 390; parity unit tests | `results/r2/classic-nr.json`, `results/r2/pw-live-*/p2-checks.*.json` |
| E7 | Live-path proof 5.6 items 1-5 | **PASS on loopback** (items 1 route tables; 2 `site-design-check` 7 paths x 4 workers per build incl. the on-demand slug; 3 captures; 4 unmatched URL; 5 `<title>`, canonical, robots, `h1`, JSON-LD 27/27 equal to the Classic candidate). DEV cluster PENDING (owner DEV window) | `results/r2/site-design-check-*.txt`, `results/r2/seo-compare.txt` |
| E8 | 5.4 items 1-5 and 5.5 with Stats Desk | **PASS on the loopback candidate** (`ff28e2a5`, 4 workers): 5.4 item 2 workers HIT for `/seasons/1964` and `/clubs/fitzroy` on workers 1-4; item 3 preview then anonymous on the same worker for `/seasons/1964`, `/` and `/players/martin-leslie-9175` (SD witness `data-site-design="stats-desk"`, banner and page-body witness on the preview answer only, none on the anonymous answer) PASS at 11:58Z and again after the 3600 s window at 13:01Z; item 4 on the cold slug `maurie-sheahan-9360` PASS; 5.5 preview spec 8/8 and sign-out 1/1 with Stats Desk through `http://localhost:3891`. DEV cluster PENDING (owner DEV window) | `results/s4b/` |
| E9 | V-2, V-4 placeholder fit | **PASS** every design and viewport (table below); CA 390 header placeholder transparent with a visible label carrying the same words (accepted, 12.5); CA 390 visible submit, Enter submits to `/search?q=` | `results/r2/pw-live-*/p2-checks.*.json` (`e9`) |
| E10 | Closure, PR, review, DEV deploy, owner eyeball | **S5 closure RUN** (flag report, `.phaneslight/returns/issue388-p2-20261210/13-closure-S5.md`; re-check `16-closure-r3-recheck.md`): typecheck, focused 357 (358 after `aac05a94`), lint gate, applied vs intended (no drift, page branches insert-only, `clubs.ts` no SQL change) and E1/E3-E7/E9 confirmed independently; API baseline PENDING (phaneslight scripts not authorised; manual export comparison done). Visual: 15 boarded frames checked; SD and CA `/draft/1986` 1440 FAIL at S5, fixed by `aac05a94` and PASS at the re-check; **FR `/draft/1986` 1440 picks table scrolls in-region (P2-F11, open)**; frames under the fixed cookie banner and the lower parts of tall frames VISUAL: UNVERIFIED. Owner eyeball of the 238 no-reference frames PENDING. Push, PR, review, merge, DEV window and the owner's eyeball of the no-reference frames: PENDING (owner) | — |

E9 placeholder text width / input content-box width (px):

| Design | Viewport | Header | Home |
|---|---|---|---|
| FR | 1440 / 834 / 390 | 232/420, 232/284, 220/258 | 232/540, 232/540, 220/258 |
| SD | 1440 / 834 / 390 | 168/524, 168/320, 178/242 | 178/646, 178/614, 178/202 |
| CA | 1440 / 834 / 390 | 219/390, 219/390, 231/233 (hidden, label) | 153/512, 153/512, 153/230 |

## Declared differences and notes

- Classic: one extra stylesheet link per page (3.6 item 1); no other Classic change (page branches add lines only).
- Club Archive home uses the design's own short placeholder "Name, club, season" at every width instead of the
  admin-configured strings (P2-F8; a recorded difference from `SPEC.md`); the label above the field reads "Find a club,
  person or season". Between 761 and 1023 px the CA header puts its actions on a second row so the search keeps its width.
- The journey passes through the Classic-bodied `/search`; the SD compare tray lists "Player #id" (R6-388-18).
- FR club colour band dropped (no data source, R6-388-17).
- The `/search` suggestion list opens over the results on load in every design and Classic (pre-existing, not a P2
  change; the harness dismisses it with Escape before following a result).
- Closure LOW items, no work: CA 390 season card "Won-lost-drawn" and "1-3-0" wrap (F-003); CA 390 vault score alignment (F-004); SD profile "BROWNLOW VOTES" label wraps (F-005); the unanswered cookie banner covers part of every full-page frame (F-006, capture state); Classic pages carry one more stylesheet (+69,810 decoded bytes; F-007, declared 3.6 item 1); board elements absent with no data source and not named in plan 12: SD "On this page" rail, Totals/Per-game toggle and CSV, SD draft filter bar and lineage callout, FR club chip in the pinned season cell (F-009, dropped under I-3, for the owner eyeball); CA picks at 834 and SD/CA match logs at 1440 scroll in-region (re-check F-R3-B, F-R3-C; ruling I-6).
- P2-F3 (LOW): each design stylesheet is about 1,780-1,860 lines, over the 500-line soft ceiling; not split in P2.

## Admin 21 (S4b; owner-approved writes)

Owner reactivated `auth_users.id` 21 before the run and approved the writes (password and TOTP reset with the repository tool, the session and audit rows the sign-ins create, revocation). Read-only censuses (`results/s4b/`): **before reset** 11:56:52Z enabled, sessions 73 total / 0 not revoked / 0 active (also `results/admin21-census-before-s4b.json`, 10:27:59Z); **after the sign-ins, before revocation** 13:01:12Z 79 total / 5 active (`admin-sessions-revoke.json`, `before`); **after revocation** 13:01:12Z 79 total / 0 not revoked / 0 active, audit `admin.login` 79 (+6), `admin.logout` 6 (+1), `settings.design_preview_started` 144 (+7), `settings.design_preview_ended` 18 (+3), verdict PASS. Secret files (password, TOTP secret, reset output, address file) and the Playwright browser state were removed and checked absent at 13:01:19Z (the kit `shred` phase exited 1 after removing them: its leftover `find` over the just-removed `test-results` fails under `pipefail`, a tool defect; absence proven by a direct check), then the whole workspace was deleted. **Admin 21 is still enabled: the owner deactivates it in `/admin/admins`**; the after-deactivation census is for the next run.

## Tagged search rows

`nl_search_log` rows tagged `afldb-issue388-p2` on `afldb_dev`: 22 after S4a, 37 after the r2 run (11:53:37Z),
50 after the r3 run (12:49:19Z) and 50 at the end (13:01:30Z). Not deleted (deletion needs a separate owner approval).

## Workspaces

Created on the DEV host and all deleted 10 Dec 2026 13:02Z after their servers were stopped (no listener on 3891-3896 afterwards; nothing left in `/tmp`): base `20261210T0935Z` (3.5 G), cand `20261210T1116Z` (3.7 G), fr/sd/ca `20261210T1116Z` (4.1/4.1/4.3 G), fr/sd/ca `20261210T1217Z` (4.1/4.1/4.3 G) and the kit `/mnt/ssd/afldb-i388-p2-kit` (5.4 M). Earlier P2 workspaces (S1 cand, S4a cand/fr/sd/ca) were deleted by the previous run (issue plan 7g). Ports 3100 and 8090, the live checkout and `afldb.service` were not touched.

Hashes: `SHA256SUMS` (this folder's committed files); image hashes in `results/r2/sha256.txt` and `results/s4a-sha256.txt`.
