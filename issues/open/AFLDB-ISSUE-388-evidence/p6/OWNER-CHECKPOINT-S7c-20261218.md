<!-- DOC: ISSUE-388 P6 third owner checkpoint after the consolidated remediation -->
<!-- UPDATED: 2026-12-18 -->
# ISSUE-388 P6: third owner checkpoint (S7c), 18 December 2026

All 43 medium findings are fixed in the three designs. The work is merged and on DEV, where Classic is still the live design.
No design was switched to ready or live. `/beta` is Classic. Production was not touched.
**What I need from you:** one signed-in test window with admin 21 (section 15), and then a readiness decision for each design (section 16).

Paths start at `issues/open/AFLDB-ISSUE-388-evidence/p6/` unless they name another file.

## 1. Findings by design: before and now

| Design | Before: MED, LOW, INFO | MED left | LOW and INFO left: accepted as harmless | Left: tracked in an issue |
|---|---|---|---|---|
| Footy Record | 8, 55, 1 | 0 | 12 | 2 |
| Stats Desk | 26, 32, 0 | 0 | 12 | 3 |
| Club Archive | 9, 70, 2 | 0 | 27 | 2 |
| Every design | 0, 9, 8 | 0 | 3 | 13 |

## 2. Disposition totals

| Severity | Fixed | Accepted | Tracked | Total |
|---|---|---|---|---|
| MED | 43 | 0 | 0 | 43 |
| LOW | 103 | 50 | 13 | 166 |
| INFO | 0 | 4 | 7 | 11 |

Each finding has one row in `DISPOSITIONS-20261217.md`. No severity was lowered. The tracked ones are in ISSUE-395, 399, 400, 401, 403 and 404.

## 3. Root causes and fixes

| Cause | Fix | Findings |
|---|---|---|
| A table scrolls without a sign | A shade at the edge where columns are hidden. It goes at that end, and is absent when the table fits | 96 |
| A link looks like plain text | Links in row headers are underlined (Footy Record, Club Archive) | 16 |
| The name of a row leaves the screen, or its edge is invisible | The naming cell stays, with a drawn edge. Match lists keep the date and the home team | 16 |
| A value, label or heading is cut or overlaps | It gets the room it needs, by width or wrapping | 14 |
| Coaching totals wider than their panel | Tighter cells and wrapping; the type size is kept | 2 |
| Venue record board cuts its figure | The label wraps, so the figure is whole | 1 |

Nine more faults of the same kinds were found and fixed under your standing approval.
**The last one was found late:** in the answer to a search question, the player, club or coach scrolled out of view in all three designs. The whole-site check had left these pages out, because each load writes a search log row. They are now checked as well.

## 4. ISSUE-402 (AFLW club names): resolved

Own branch and PR #73, merged as `7bd3be4d`, on DEV. 11 of 11 names find the right club first, on the search page and in the suggestions, for example Adelaide, Melbourne and St Kilda. No source data or database change. Not covered: the "Name contains" filter on `/aflw/clubs`, and AFLW player nicknames.

## 5. ISSUE-394: resolved

The pinned edges of Club Archive now show, and the St Kilda squad table has more than 120 px beside the name at 360 px. The two tests that failed for this issue pass, with no threshold changed. ISSUE-397 (Footy Record edges) is resolved too.

## 6. The 92 failed tests and 1 error

All come from the test computer, not from the code: 80 need a Python database driver, 6 need local source data, 6 cannot run on Windows, and 1 error is a Windows source map problem. The release before this work gives the same result. The database tests were run again on Linux against a separate test database: no new failure compared with that release. Some files fail in both, because that database has no seed data.

**One test rule was changed, please note it.** The Stats Desk browser test required that no column is pinned above 760 px. That contradicted your instruction of 17 December about lost row identity. It now requires the naming column to be pinned at every width where a table scrolls, which asks for more than before.

## 7. Coverage

| Check | Result |
|---|---|
| Browser tests | Footy Record 37 of 37, Stats Desk 38 of 38, Club Archive 37 of 37; AFLW and information pages 14 of 14 in each design |
| Every scrolling table, measured | 82 pages at 13 widths and 148 more at 3 widths, in light and dark: 3,020 page loads for each design |
| Answers to search questions | 22 questions at 13 widths, light and dark: clean in each design |
| Page sweep | 588 loads for each design: no new failure |
| Search prompts | 80, 64 and 64 checks: all pass |
| Frames compared with the earlier run | 7,320 changed, 1,652 equal, 3 new, 272 no longer exist because the table now fits; 0 missing |

Limits:
- **Not every changed frame was looked at one by one.** Contact sheets of the 49 main page types, the changed tables and the search answers were viewed. The rest is covered by measurement and tests (`results/r8-coverage.md`).
- **The table measurement and the page sweep ran one commit before the final build.** A comparison of the built stylesheets shows that the last commit changed search page rules only.
- **Left as it is:** six Stats Desk tables are 9 to 12 px too wide at 1024 px, and their shade falls on empty cell space.

## 8. Classic

Equal to before on 206 pages, in the page structure and in the fonts. The one difference is DECL-01, which you accepted: the design stylesheets that Classic also loads grew by 5,789 bytes in transfer. The ISSUE-402 search result is a separate, intended change in Classic.

## 9. Independent review

| Review | Result |
|---|---|
| Final review | Pass with medium findings; all were fixed |
| Two follow-up reviews of the later changes | Pass, with nothing of medium grade or above |

The second follow-up review covers the last design commit.

## 10. Pull requests

| PR | Content | Merged as |
|---|---|---|
| #73 | ISSUE-402 | `7bd3be4d72f2f5ee11f490fc5c5f8b0569295152` |
| #74 | ISSUE-388 P6 remediation | `3208d92971303275e7910e4a6ae992344f92b43c` |

The records of this checkpoint follow in a separate documents-only PR.

## 11. DEV

| Item | Value |
|---|---|
| Release | `3208d9297130-xT7plZUB6SQmhSgDQYl_E`, live since 18 December 03:24 AEDT |
| Workers | All four serve this release and Classic |
| Health | Good; no new health row from the deploy or the tests |
| Pages before and after the deploy | 186 pages and 206 title and search-engine checks: equal |

## 12. Backup and rollback

The backup was made before the deploy and verified by a test restore: `/home/arm/backups/afldb-i388-p6-dev-20261217T161136Z/`. The three older backups are kept.
Rollback is ready: the release `b5974982589e-bHhy41Bshk_qeWvnxDhz3` is in place and passes its check. No rollback was run.

## 13. Cleanup

- **Search log:** 2,001 tagged test rows deleted, 0 left. The other 2,294 rows are unchanged.
- **Health rows:** 72, all kept, including 63 to 68.
- **Workspaces:** the superseded builds were archived and deleted (`results/r8-workspaces-cleanup.txt`). Kept: the final builds, the Classic base, the tools, and the workspace for the signed-in test.

## 14. Admin 21

**Observed at 2026-12-17T16:43:54Z (18 December 03:43 AEDT, read-only): ENABLED, 0 active sessions.** It was also enabled at 07:10Z on 17 December, the first check of this run. I did not sign in, reset or change it. Its state after that time is unknown.

At 07:05Z on 17 December the page `/admin/admins` failed twice, because the open tab was older than the deploy (health rows 71 and 72). If you tried to deactivate the account then, it did not work.

## 15. What you do for the signed-in test (E8)

1. Open `/admin/admins` on DEV and **reload the page first**. The deploy makes older tabs fail.
2. Decide about admin 21:
   - **Test now:** leave it enabled and tell me to start.
   - **Test later:** deactivate it now, reactivate it when you are ready, and tell me.
3. Wait for my message "E8 done, sessions revoked". It takes about 75 minutes; 65 of them are a wait for the page cache.
4. Deactivate admin 21 and tell me. I then check that it is disabled and has no session.

The steps and stop rules are in `S6C-E8-PREPARED-20261217.md`.

## 16. Readiness recommendation

| Design | Recommendation | Why |
|---|---|---|
| Footy Record | Approve after E8 passes | No medium finding left; every check passes |
| Stats Desk | Approve after E8 passes | As above. Look at a few pages yourself: it had the most findings and changed the most |
| Club Archive | Approve after E8 passes | As above; the two old test failures are gone |

"Ready" only allows a design to be chosen. Making one live stays a separate decision.

## 17. Time

Started 17 December 18:15 AEDT. Finished 18 December about 03:50 AEDT: about 9 hours 35 minutes.
The main delays were three extra build and test rounds for faults that the whole-site check and the frames showed.
Remaining: about 75 minutes for E8 after your go-ahead, and about 15 minutes for its records.
