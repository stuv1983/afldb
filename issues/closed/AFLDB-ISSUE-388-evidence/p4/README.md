# AFLDB-ISSUE-388 P4 evidence: design presentations of the records, awards, Brownlow, Hall of Fame and honour-team routes

Routes (fourteen): `/records`, `/records/[category]`, `/records/{after-the-siren,coaches,family,father-son,first-kick-goal}`,
`/awards`, `/awards/[slug]`, `/awards/[slug]/[season]`, `/brownlow`, `/brownlow/[year]`, `/hall-of-fame`,
`/honour-teams/[slug]`. Branch `claude/issue-388-p4`, merge-base `033347cb`. **PR #65 merged 12 Dec 2026** as `03411d33`
(head-SHA guard `0811c9f5`) and **deployed to DEV** the same day (release `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ`). Execution
plan `documentation/plans/PLAN-issue388-p4-execution.md` (criteria E1-E10 in section 8; authorisation section 13; launch-review
amendments section 15, binding). Launch review `documentation/plans/PLAN-issue388-site-designs-REVIEW-p4.md`; end-gate code
review `documentation/plans/PLAN-issue388-site-designs-REVIEW-p4-code.md`. Issue plan `issues/open/AFLDB-ISSUE-388.md` section
7i (dispositions R9-388-01..16, P4 findings, visual review, final run, DEV deploy, E8) and declared differences 3.6 (1)-(8)
(8 reworded at rev 28).

The runs are **loopback builds in disposable workspaces on the DEV host**; the DEV deploy ran through `deploy/sync-dev.ps1`.
The stored design on `afldb_dev` stays Classic. No design is ready (3.3), so no design is selectable live. Agent returns:
`.phaneslight/returns/issue388-p4-20261211/` (00-41, gitignored).

## Runs

| Run | Code head | Outcome | Evidence |
|---|---|---|---|
| E1-early (after S1) | `908173f1` vs base `033347cb` | Route tables identical; normalised HTML 89/89 equal (second run); F-001 coach streaming flake ruled INFO | `results/e1-early-*`, `results/page-diff-S1.txt` |
| E1-mid (after S2) | `bf651aa8` | 86/89 equal; `/seasons/{1911,1964,1999}` one more async chunk script (P4-E1-mid-F-001, **owner-accepted**, 3.6 (8) reworded) | `results/e1mid-*` |
| S4a run 1 | `34a3a72b` | Classic clean apart from F-001; design captures stopped on four capture-spec defects and one Club Archive trail defect, fixed `89d5074a`; S4a-F-003 (4 tagged search rows) | `results/s4a-*` |
| S4a final | `89d5074a`, then `c8db9268` (R10-388-01) | E1 PASS under the reworded (8); captures PASS | `results/s4a-final-*` |
| Final | `1f053d07` (cand, ca); FR `2072ee72`, SD `cda41045` (design code unchanged to the head) | E1 PASS; E3-E7 and E9 PASS; P4-E1-LAYOUT reported to the owner | `results/final-*` |
| S4b | — | **Skipped by owner ruling, 11 Dec 2026** ("DEV-only E8") | — |
| DEV backup and deploy | `03411d33` (merge of PR #65) | Backup `BACKUP-VERIFIED`; assess READY; execute exit 0, `STATUS PASS`, `SITE DESIGN CHECK PASS classic` | `results/dev-backup-*`, `results/dev-execute-console.txt` |
| E7 on the DEV cluster | release `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ` | PASS | `results/dev-e7-*` |
| E8 on the DEV cluster | same release | See E8 below | `results/dev-e8-*` |

`0811c9f5` adds records only over `1f053d07`, and `03411d33` is the merge of `0811c9f5` (tree equal to the branch head), so the
final evidence stands for the merged code.

## Builds (final run)

| Label | Workspace (`/mnt/ssd/...`) | Commit | BUILD_ID |
|---|---|---|---|
| base | `afldb-i388-p4-base-20261211T0902Z` | `033347cb` | `xrtYF7Kmz7BmQZDYJd_Yn` |
| cand | `afldb-i388-p4-cand-20261211T1430Z` | `1f053d07` | `0I8FfQt-MjB-4YXtaITtR` |
| ca | `afldb-i388-p4-ca-20261211T1430Z` (and `T1440Z`) | `1f053d07` | `pj67HBnZ5CdFZMoTxfLxU` |
| fr | `afldb-i388-p4-fr-20261211T1300Z` (and `T1410Z`, `T1440Z`) | `2072ee72` | `Dw26IDlm0KUCmAsQMwDS3` |
| sd | `afldb-i388-p4-sd-20261211T1345Z` (and `T1410Z`, `T1440Z`) | `cda41045` | `o4cU4Ez4EQ5qoTDRQPz8d` |

Earlier builds (read from each workspace before deletion): run 1 at `34a3a72b` cand `pVEAoWCjHu3pLzs3HwKhQ`, ca
`HitFUBO6Au3KSTPE09l2C`, fr `JTn_k0RpBF40C1XKha6Ei`, sd `SL7br1xZaQus90zUJ2x1v`; `89d5074a` cand `HMds3T0K7GjruABcuU_oJ`, ca
`Aunc--WDMWg0H9oXFNs9y`; `c8db9268` cand `mBC6qpyBMtvlD6wISB5fL`, ca `2Fp1Ia_zvcXnkxJ7oWu-p`; `7ebcacf2` cand
`o4CWQ0MaY492XuDHuyUP4`, ca `9IsOEA9Bv0YfVBJ43Cu3v`. E1-early cand `uEr32DLYbE-cPu7FGT2_U` and E1-mid cand
`DV4mvPYdDN4b37eJIjh8X` were deleted during the run.

## Criteria

| # | Criterion | State | Evidence |
|---|---|---|---|
| E1 | Classic equals baseline | **PASS under the reworded 3.6 (8).** Route tables of cand, fr, sd and ca identical to base. HTML 86/89 equal; the three `/seasons/[year]` instances differ only by the declared split (cand-only 7,007-byte chunk plus a 135-byte page chunk); `/coaches/josh-carr-243` streaming flake (INFO). CSS +25,075 decoded / +1,693 transferred (3.6 (1)). Fonts: 0 violations. **P4-E1-LAYOUT (LOW, owner visibility):** the shared `app/layout-*.js` chunk is +131 bytes (inert Club Archive trail code), no DOM or HTML difference; owner ruling open | `results/final-e1-*` |
| E2 | Tests | **PASS (focused).** Closure re-check 3 (independent): typecheck clean; focused 1142/1142 (9 files); lint gate 338/43 (baseline) | returns 23, 31, 38, 40 |
| E3-E7, E9 | Captures, parity, tables, not-recorded and zero, live-path proof, round asides | **PASS** on the final FR, SD and CA builds (7i P4-FINAL): overflow 0 on cand, fr, sd and ca; frfit 1440 0 failures; `site-design-check` PASS on fr, sd, ca and cand, 4 workers each; body/seo differences only the five route-level 404s x 3 designs (error shell harness limit S4a-F-004). **E7 on the DEV cluster PASS** (7i P4-DEV): release route table identical to loopback base and final cand; `site-design-check` Classic (spare slug `leo-ryan-8605`); body witness 80 routes, 0 failing; seo-compare 84/89 EQUAL, the five 404s equal in every field | `results/final-*`, `results/dev-e7-*` |
| E8 | 5.4 items 1-5 and 5.5 with Stats Desk | **Loopback skipped (owner ruling).** **PASS on the DEV cluster** (11 Dec 18:58-20:02Z): witnesses `/seasons/1964`, `/clubs/fitzroy`, `/brownlow/2003`; cold slug `rod-vernon-11192`; after-window repeat PASS; preview 8/8 and sign-out 1/1 (see "E8 on DEV") | `results/dev-e8-*` |
| E10 | Closure, PR, review, DEV deploy, owner eyeball | Closure PASS (returns 23, 31, 38, 40). End-gate review BLOCKED on R10-388-01 (HIGH), fixed `c8db9268` and re-checked. Merged `03411d33`; DEV deploy exit 0; E7 and E8 on the DEV cluster; tagged rows and every P4 DEV-host workspace cleaned up. **PASS (12 Dec 2026): the owner accepted the contact sheets (`EYEBALL-20261212.md`) and deactivated admin 21 (audit and census below); P4 EXITED.** The rulings P4-E1-LAYOUT, V-SD-02 and V-FR-01 / R10-388-02 were accepted by the owner the same day (owner, 12 Dec 2026: "accept all three rulings"); no work | — |

## E8 on DEV

Through `http://localhost:3100`, release `03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ` (workers 1-4 on `_Ct0as38o_o8Zd9T1tvXJ`), driver
`tools/dev-deploy-host.sh` in the deploy workspace `/mnt/ssd/afldb-i388-p4-dev-20261212T0010Z`. Times UTC (11 Dec, = 12 Dec
AEDT).

- **5.4 item 2:** `/seasons/1964` (16 requests) and `/clubs/fitzroy` (4) served by workers 1, 2, 3 and 4.
- **5.4 item 3 (18:59:04-05Z, all on worker 4):** the preview answers carry the Stats Desk witness and the page-body witness
  (`season-year`, `club-hub`, `brownlow-year`), `private, no-store`; two anonymous answers on the same worker each carry no
  witness (`/seasons/1964` HIT, `/clubs/fitzroy` HIT, `/brownlow/2003` STALE); no witness in any on-disk entry. Preview banner,
  design witness and page-body witness on `/`: 1 each; blocked requests 0.
- **5.4 item 4 (cold slug `rod-vernon-11192`):** no ISR entry before; the preview (witness `player-profile`) wrote none; the
  anonymous MISS at 18:59:07Z wrote `.html`, `.rsc`, `.meta` and `.segments`, with no witness.
- **5.4 item 3 after the window (20:02:34Z, 3,810 s after the 18:59:04Z preview; all on worker 1):** `/seasons/1964` and
  `/brownlow/2003` (both `revalidate = 3600`): the preview answers carry the witness (`season-year`, `brownlow-year`); two
  anonymous answers each are `STALE` with no witness; no witness on disk. `/clubs/fitzroy` declared not repeated (its
  revalidate is longer than the window); its on-disk entry is checked clean. PASS, blocked 0.
- **5.5:** preview spec 8/8 (setup, start, staff screens, Exit, claim expiry, soft navigation after Exit with no witness
  (5.4 item 5), cross-origin replay refused, staff screens Classic with `/admin` and `/beta` catch-alls 404) at 18:59:17-49Z;
  sign-out 1/1 (with its setup) at 18:59:52Z-19:00:12Z.

Evidence: `results/dev-e8-isr-proof.{txt,json}`, `results/dev-e8-isr-cold-slugs.json`,
`results/dev-e8-pw-preview.txt`, `results/dev-e8-preview-evidence.stats-desk.json`, `results/dev-e8-pw-signout.txt`,
`results/dev-e8-preview-signout-evidence.stats-desk.json`, `results/dev-e8-isr-after-window.{txt,json}`,
`results/dev-e8-after-window-console.txt`. The after-window repeat ran from a `nohup` job on the DEV host scheduled for
20:01:30Z (a local waiter could have hit the tool timeout); the first local waiter was stopped before it ran anything.

## Admin 21

Owner: "reactivated admin 21 on DEV" (12 Dec 2026). Read-only censuses on `afldb_dev`:

| Point | At (UTC) | State | Sessions total / not revoked / active | Verdict | Evidence |
|---|---|---|---|---|---|
| First guard (return 41) | 18:52:11Z | **disabled** (`disabledAt` 08:13:53Z, the P3 deactivation) | 87 / 0 / 0 | after-reactivation **FAIL**; run stopped before reset, nothing written | `results/dev-e8-census-after-reactivation.raw` |
| Second guard | 18:58:09Z | enabled, `super_admin` | 87 / 0 / 0 | after-reactivation PASS | `results/dev-e8-census-after-reactivation-2.json` |
| Reset (repository tool on the existing id 21) | 18:58:16Z | enabled | 87 / 0 / 0 | tool rc 0, 1 ready line | `results/dev-e8-reset.txt` |
| After the sign-ins, before revocation | 20:02:46Z | enabled | 91 / 3 / 3 | — | `results/dev-e8-admin-sessions-revoke.json` (`before`) |
| After revoking 3 | 20:02:46Z | enabled | 91 / 0 / 0 | after-revoke PASS | `results/dev-e8-census-after-revoke.json` |
| First after-deactivation check | 20:20:31Z | enabled (the owner's first deactivation had not saved) | 91 / 0 / 0 | after-deactivation **FAIL**; exit held | `results/dev-admin21-census-before-deactivation.json` |
| After the owner's deactivation | 20:21:11Z | **disabled** (`disabledAt` 20:20:45.075Z) | 91 / 0 / 0 | after-deactivation PASS | `results/dev-admin21-census-after-deactivation.json` |

Four sign-ins (ISR proof, preview setup, sign-out setup, after-window); audit `admin.login` 87 → 91, `admin.logout` 8 → 9,
`settings.design_preview_started` 158 → 165, `settings.design_preview_ended` 24 → 27. The password, TOTP secret, reset output,
address file and browser state were shredded at 20:02:46Z and proven absent (`results/dev-e8-shred.txt`, rc 0), then the
workspace was deleted. Self-deactivation is refused and scripting under the owner's account is forbidden, so the owner
deactivated admin 21 in `/admin/admins` (12 Dec 2026): audit row 1497 `admin.deactivated` 20:20:45.075Z, actor user 4 (the
owner's account), target id 21, 0 sessions revoked; the reactivation was audit row 1481 `admin.reactivated` 18:57:16.598Z by the
same actor (`results/dev-admin21-audit-lifecycle.json`, read-only, keys and numbers only). Read-only census `after-deactivation`
PASS 20:21:11Z: disabled, 91 sessions, 0 not revoked, 0 active, audit kept. A first check at 20:20:31Z, 14 s before that audit
row, still read the account enabled and held the exit until the owner deactivated it again.

## Tagged search rows

`nl_search_log` rows tagged `afldb-issue388-p4` on `afldb_dev`: 4, unchanged since S4a run 1 (S4a-F-003: the capture spec's
header-search submits, `/search?q=an` with the run tag). The DEV deploy, E7 and E8 wrote none. **Cleanup 11 Dec 20:02:54Z:**
count 4 at 20:02:50Z (no other tags); one transaction asserted `current_database() = 'afldb_dev'` and an expected count of 4,
counted 4, deleted 4; recount 0 (`results/dev-search-count-before.json`, `results/dev-search-log-delete.json`,
`results/dev-search-count-after.json`).

## Workspaces

Every P4 DEV-host workspace was deleted on 11 Dec 2026 between 20:03:57Z and 20:05:15Z (`results/dev-workspace-delete.txt`):
30 loopback workspaces (base 1, cand 14 including the `-ca`, `-fr` and `-sd` capture workspaces, ca 7, fr 4, sd 4; about 75 G by `du`, the later same-build copies reading 0),
the deploy workspace `/mnt/ssd/afldb-i388-p4-dev-20261212T0010Z` (2.4 G: merged checkout, verified backup, 0600 `.env` copy,
isolated cluster stopped) and the kit `/mnt/ssd/afldb-i388-p4-kit` (834 M). No server was running (0 listeners on 3890-3899,
0 browser processes). Before deletion, the frames had been pulled to `reports/ui-evidence/2026-12-11-issue388-p4/`
(gitignored), the summarised evidence to `results/`, and the remaining text evidence (logs, txt, rc, json, kit scripts; 759
files; no HTML dumps or images) was archived to `D:\tmp\afldb-i388-p4-host-evidence-20261212\p4-host-evidence-20261212.tar.gz`
(15,332,860 bytes, SHA-256 `5f8abade3f5b6821e6157df1ce4a7a2c218eb7e9a74d0fcc2f3f7e690a65b2de`; scanned: no secret files or
values). Afterwards: no `/mnt/ssd/afldb-i388-*` path left; the service unchanged (MainPID 1707552, release
`03411d33b4bc-_Ct0as38o_o8Zd9T1tvXJ`) and healthy. Ports 3100 and 8090 and the live checkout were touched only by the gated
deploy.

Hashes: `SHA256SUMS` (this folder's committed files).
