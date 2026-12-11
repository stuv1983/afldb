# AFLDB-ISSUE-388 P3 evidence: design presentations of the seasons, clubs, venues and coaches routes

Routes: `/seasons`, `/seasons/[year]`, `/clubs`, `/clubs/[slug]`, `/clubs/compare`, `/venues`, `/venues/[slug]`, `/coaches`,
`/coaches/[slug]`, `/coaches/compare`. Branch `claude/issue-388-p3`, merge-base `8ef7c1af`. **PR #62 merged 11 Dec 2026** as
`a3dd404c` and **deployed to DEV** the same day (release `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba`). Execution plan
`documentation/plans/PLAN-issue388-p3-execution.md` (criteria E1-E10 in section 7; sections 8-10 binding; owner rulings in
section 9). Launch review `documentation/plans/PLAN-issue388-site-designs-REVIEW-p3.md`; end-gate code review
`documentation/plans/PLAN-issue388-site-designs-REVIEW-p3-code.md`. Issue plan `issues/open/AFLDB-ISSUE-388.md` section 7h
(dispositions, P3-F1..F3, P3-V1, closure, PR) and declared differences 3.6 (1)-(8).

The runs are **loopback builds in disposable workspaces on the DEV host**; the DEV deploy ran through `deploy/sync-dev.ps1`. The
stored design on `afldb_dev` stays Classic. No design is ready (3.3), so no design is selectable live. Agent returns:
`.phaneslight/returns/issue388-p3-20261211/` (00-25, gitignored).

## Runs

| Run | Code head | Outcome | Evidence |
|---|---|---|---|
| E1-early (after S1) | `f8e57221` vs base `8ef7c1af` | Route tables identical; 44/44 Classic HTML equal | `results/e1-early-*`, `results/page-diff-S1.txt` |
| S4a run 1 + resume | `562e4828` | Classic clean except P3-F1 (one fewer async chunk on `/seasons/[year]`, owner-accepted as 3.6 (8)); E4/E6 failed only from P3-F2 (spec) and P3-F3 (CA dropped "Played as" links) | `results/s4a-*` |
| Rerun | `7a7cffe1` (P3-F2/F3 fixed) | All PASS | `results/s4a2-*` |
| Final | `bb43d1f3` (visual fixes SD `1d01df81`, CA `bb43d1f3`) | All PASS | `results/s4a3-*` |
| r4 | `36faac46` (CA pinned header cell; cand and ca rebuilt) | All PASS; pinned header read from captures | `results/s4a4-*` |
| S4b | — | **Skipped by owner ruling, 11 Dec 2026** ("skip loopback E8, run it only on DEV") | — |
| DEV backup and deploy | `a3dd404c` (merge of PR #62) | Backup `BACKUP-VERIFIED`; assess READY; execute exit 0, `STATUS PASS`, `SITE DESIGN CHECK PASS classic` | `results/dev-backup.txt`, `results/dev-execute-console.txt` |

`28d3a293` (closure C-001/C-002) changes one Stats Desk selector to match only the P3 page ids (the P3 pages render as before)
and a test helper; `a3dd404c` adds records only. So the r4/final evidence stands for the merged code.

## Builds

| Label | Workspace (`/mnt/ssd/...`) | Commit | BUILD_ID |
|---|---|---|---|
| base | `afldb-i388-p3-base-20261210T2300Z` | `8ef7c1af` | `TjcmQFCcmbXBHc3oSTtl9` |
| cand (r4) | `afldb-i388-p3-cand-20261210T2340Z` | `36faac46` | `Rr7l0NA3mRw-yAKW8W2Uf` |
| ca (r4) | `afldb-i388-p3-ca-20261210T2340Z` | `36faac46` | `teapnBhtXCSfrJbge5fOJ` |
| sd (final) | `afldb-i388-p3-sd-20261210T2340Z` | `bb43d1f3` | `dFERJ0QtxmKUegUNgXW1t` |
| fr | `afldb-i388-p3-fr-20261210T2340Z` | `562e4828` (FR code unchanged since) | `_XZepMyGFtUg33y6lIU6E` |

Earlier: run 1 cand `VEHGQ4j1tSDKcpvYx1iht`, fr `_XZepMyGFtUg33y6lIU6E`, sd `JiNuqCdj6fXcg5MVikaI4`, ca `lDuI6BxGXf1SUihiJ2uKf`;
rerun cand `saj2cnIgH4RIDpY99_fzf`, ca `NPaEI2KM64cUwjm4qZyYx`; final cand `N1UbP5tlwR6EO3ccf_a80`, ca `gl5fiogU8yO36hVBIFY-v`.

## Criteria (state at the end of run 2, 11 Dec 2026)

| # | Criterion | State | Evidence |
|---|---|---|---|
| E1 | Classic equals baseline | **PASS.** Route tables of cand, fr, sd and ca are identical to base (171 lines). HTML is 41/44 routes equal; `/seasons/{1964,1911,1999}` differ by exactly one removed async chunk script (3.6 (8), owner-accepted). CSS bytes change only in the declared places (+1978 gz / +22933 decoded, 5/5 links). Computed style is 258/258 equal. No Classic page requests a design font (96 pages each). | `results/s4a4-{routes,html,html-season-chunk-diff,css-bytes,styles,classic-font-check-*}.*` |
| E2 | Tests | **PASS (focused).** Closure (independent): typecheck clean; focused 630/630; lint gate 338/43 (no ratchet). Full DB-free run at `562e4828` gave 92 failed / 12,760 passed, the same environmental set as P2. | `results/e2-full-vitest.txt`; return 21 |
| E3 | Captures | **PASS.** FR 259, SD 258, CA 259 frames, all status 200; 0 hydration, page or console errors; 0 sideways overflow; 0 search requests. | `results/s4a3-pw-live-*`, `results/s4a4-pw-live-ca*` |
| E4 | Parity | **PASS** in FR, SD and CA, 12 routes at 1440 (and at 390 for FR and CA): 26851 Classic cells = 26851 design cells. Club-link rows: sydney 95, western-bulldogs 80, 0 missing. | same |
| E5 | Tables | **PASS.** FR 530, SD 532, CA 534 regions: 0 unwrapped, 0 unfocusable, 0 unnamed, 0 page overflow. The 390 scroll pass gives a region shot each. | same |
| E6 | Not-recorded and zero | **PASS.** 79/79 not-recorded and 3161/3161 zero cells (Classic = design) at 1440 and 390. Order, Brownlow, notices and anchors: 0 problems. | same |
| E7 | Live-path proof 5.6 items 1-5 | **PASS on loopback**: route tables; `site-design-check` 4 builds x 7 paths; body witness 37 routes x 4 builds; CA consent banner; `pw-404`; SEO 132/0. **PASS on the DEV cluster** (11 Dec 06:42-06:43Z, release `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba`): item 1 route table (171 lines from the release `build.log`) identical to the r4 base and candidate; item 2 `site-design-check` Classic 7 paths x 4 workers in the gate and separately (cold slug `lee-spurr-8461`), body witness 34 P3 instances 0 failing; item 3 design captures stay the loopback runs (DEV serves Classic); item 4 `/afldb-design-check-404` 404 Classic on workers 1-4; item 5 `seo-compare` DEV against the Classic candidate 44/44 EQUAL | `results/s4a4-*`, `results/dev-e7-*` |
| E8 | 5.4 items 1-5 and 5.5 with Stats Desk | **Loopback skipped (owner ruling).** **PASS on the DEV cluster** (11 Dec, release `a3dd404cade1-elnTKhl_6ap-6pW7OW-Ba`, through `http://localhost:3100`): 5.4 item 2 `/seasons/1964` and `/clubs/fitzroy` served by workers 1-4; item 3 preview answer carries the SD witness, banner and page-body witness (`season-year`, `club-hub`), the anonymous answers on the same worker carry none, and no witness on disk (07:02:34Z); item 4 cold slug `joe-poulter-7380` (no ISR entry before; preview wrote none; the anonymous MISS wrote one, no witness); item 3 again after the window at 08:05:04Z (3,750 s later): anonymous `STALE`, no witness, `/clubs/fitzroy` on-disk entry clean; item 5 soft navigation after Exit shows no witness (in 5.5). 5.5 preview spec 8/8 and sign-out 1/1 with Stats Desk (cross-origin replay refused, staff screens Classic, `/admin` and `/beta` catch-alls 404) | `results/dev-e8-*` |
| E9 | V-3 (CA round headings at 390) | **PASS** in all three live runs | `results/s4a3-pw-live-*` |
| E10 | Closure, PR, review, DEV deploy, owner eyeball | Closure PASS (return 21; C-001/C-002 fixed `28d3a293`). Code review PASS (0 CRIT/HIGH/MED). Merged `a3dd404c`; DEV deploy exit 0. E7/E8 on the DEV cluster PASS; tagged rows and the deploy workspace cleaned up; records PR from `claude/issue-388-p3-records`. **PASS (11 Dec 2026): the owner accepted the contact sheets (`EYEBALL-20261211.md`) and deactivated admin 21; P3 EXITED.** | — |

## Visual review

- One reviewer per design reviewed the run-1 frames (returns 13-15; coverage was partial and the gaps are listed in each return).
- Contact sheets (gitignored), in `reports/ui-evidence/2026-12-11-issue388-p3-contact-sheets/`: `p3-footy-record-a.png`,
  `p3-footy-record-b.png`, `p3-stats-desk-a.png` and `p3-stats-desk-b.png` (r3 frames), and `p3-club-archive.png` (r4 frames).
- 13 MED were raised. Six were fixed and checked from captures: V-SD-02, V-SD-03, V-CA-01, V-CA-02, V-CA-03 and V-CA-05. The
  rest were downgraded with reasons in 7h P3-V1:
  - Classic-identical reuse;
  - the P2-accepted FR row-header link style;
  - plan 10 absence words.
- The closure visual checklist was 8/8 PASS.

## Declared differences and notes

- Classic: 3.6 (1) (one extra stylesheet link) and (8) (one fewer async chunk on `/seasons/[year]`). The page branches only add
  lines.
- Each design's compare pages reuse Classic's compare views whole. Reused Classic components (`ClubCrowdRecords`,
  `VenuePlayerLeaders`, `CoachBiggestWinLossTable`, the opponent body) keep their Classic layout, including the note above the
  heading and the narrow leader boards (plan 10.1).
- Club Archive era blocks keep Classic order within each block. Each era heading links its identity (not on the page's own
  era).
- Footer sentence: Classic's "—" wording is unchanged (R7-388-17).
- Code-review LOWs R8-388-01..03 are carried to P4.

## Admin 21

The owner reactivated `auth_users.id` 21 in `/admin/admins` on 11 Dec ("admin 21 reactivated") and approved the writes
(plan section 9 decision 2). Read-only censuses on `afldb_dev`:

| Point | At (UTC) | State | Sessions total / not revoked / active | Verdict | Evidence |
|---|---|---|---|---|---|
| Before reset (guard) | 07:01:37Z | enabled, `super_admin` | 83 / 0 / 0 | after-reactivation PASS | `results/dev-e8-census-after-reactivation.json` |
| Reset (repository tool on the existing id 21) | 07:01:43Z | enabled | 83 / 0 / 0 | tool rc 0, 1 ready line | `results/dev-e8-reset.txt` |
| After the sign-ins, before revocation | 08:05:15Z | enabled | 87 / 3 / 3 | — | `results/dev-e8-admin-sessions-revoke.json` (`before`) |
| After revoking 3 | 08:05:15Z | enabled | 87 / 0 / 0 | after-revoke PASS | `results/dev-e8-census-after-revoke.json` |

Four sign-ins (ISR proof, preview setup, sign-out setup, after-window); audit `admin.login` 83 → 87, `admin.logout` 7 → 8,
`settings.design_preview_started` 151 → 158, `settings.design_preview_ended` 21 → 24. The password, TOTP secret, reset output,
address file and browser state were shredded at 08:05:15Z and proven absent (`results/dev-e8-shred.txt`, rc 0), then the
workspace was deleted. Self-deactivation is refused, so the owner deactivated admin 21 in `/admin/admins`: audit `admin.deactivated` 08:13:53Z by the owner's account, target id 21; read-only census `after-deactivation` PASS 08:14:23Z: disabled, 87 sessions, 0 not revoked, 0 active, audit kept
(`results/dev-admin21-census-after-deactivation.json`).

## Tagged search rows

`nl_search_log` rows tagged `afldb-issue388-p3` on `afldb_dev`: 0 after every loopback run (no P3 pass uses `/search`).
The DEV deploy, E7 and E8 wrote none either. **Cleanup 11 Dec 08:05:25Z:** count 0 at 08:05:19Z (`afldb_dev`, no other
tags); one transaction asserted `current_database() = 'afldb_dev'` and an expected count of 0, counted 0, deleted 0; recount 0
(`results/dev-search-count.json`, `results/dev-search-log-delete.json`).

## Workspaces

Deleted on the DEV host 11 Dec 2026 after their servers were stopped (no listener on 3890-3899): base `20261210T2300Z` (3.6 G, 06:44:52Z), cand (4.1 G, 06:44:55Z), fr (5.4 G, 06:45:01Z), sd (5.2 G, 06:45:07Z), ca (5.6 G, 06:45:11Z), each `20261210T2340Z`, and the kit `20261210T2340Z` (2.7 M, 06:45:11Z). Earlier builds were deleted and rebuilt in place by the runs that replaced them (returns 11, 12, 18, 19, 20). The DEV deploy workspace `/mnt/ssd/afldb-i388-p3-dev-20261211T0629Z` (merged checkout, verified backup, 0600 `.env` copy) was kept for E8 and deleted at 08:05:56Z (2.4 G, no process using it, isolated cluster stopped; `results/dev-workspace-delete.txt`). Afterwards: 0 listeners on 3890-3899, 0 browser processes, no `/mnt/ssd/afldb-i388-*` path left, the service unchanged (MainPID 944912) and healthy. Ports 3100 and 8090 and the live checkout were touched only by the gated deploy.

Hashes: `SHA256SUMS` (this folder's committed files).
