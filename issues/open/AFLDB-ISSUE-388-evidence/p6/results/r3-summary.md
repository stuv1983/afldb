<!-- DOC: ISSUE-388 P6 R2 to R4 validation summary -->
<!-- UPDATED: 2026-12-17 -->
# ISSUE-388 P6: validation of the approved remediation and ISSUE-398

Code head `1c01a541`. Builds `20261216T2215Z` (cand, fr, sd, ca). Classic base `-base-20261216T2150Z` (`220a5859`, built the same day). Design bases `-{fr,sd,ca}-20261216T0530Z` (readiness tree).
Every non-zero result below is explained. Files are in this folder with the prefix `r3-` unless named.

| Check | Result | File |
|---|---|---|
| Site-design tests | 441 of 441 | return 144 |
| Full tests without a database | 14,037 passed, 92 failed, 1 error, 233 skipped. The same 113 files fail as in the recorded baseline (they need a database or local data) | `r2-full-vitest.txt` |
| Typecheck; lint gate | Clean; 338/43 PASSED | return 144 |
| Route tables | Identical to the base in all four builds | `route-tables.txt` |
| Classic HTML | Equal on every route, apart from the script file name of the shared layout. `coach-josh-carr-zero-games` differs by stream timing only: both builds give the same two versions | `e1-html-all.txt`, `e1-html-all2.txt`, `r2-zero-games-variants.txt` |
| Classic script files | The shared layout file differs in the three design headers and the new scope module only (declared). The gate prints DIFFERENT for that reason | `chunk-gate.txt`, `notfound-chunks.txt` |
| Classic styles, fonts | Equal. The stylesheet grew; no Classic rule changed. 8 of 208 computed-style reads differ: the random block on `/` and `/aflw` | `css-run1.txt`, `css-run2.txt`, `font.txt`, `styles.txt` |
| Page sweeps, 588 loads each | Classic: no change. FR 10, SD 8, CA 8 results went from FAIL to PASS. None went from PASS to FAIL | `sweep-*.txt` |
| Approved items | FR 60 loads, 0 failing. SD 10 and CA 22 failing lines belong to items that were not approved (SD and CA Career card; CA coach link underline) | `remed-*.txt`; before: `remed-base-*.txt` |
| Draft field at the new width step (559, 560, 561) | PASS in three designs; column count equal to the base; smallest free space 222 px. The base fails there | `breakpoint-*-{new,base}.txt` |
| Header search strips, 288 per design | 0 failing. Before: 228 of 288 failing in each design | `scope-fr.txt`, `scope-sd.txt`, `scope-ca-strips-run2.txt`; before: `scope-base-*.txt` |
| Header search flows | FR 46 + 6 without JavaScript, SD 52, CA 52: 0 failing | `scope-fr.txt`, `scope-fr-nojs.txt`, `scope-sd.txt`, `scope-ca-run1.txt` |
| Pages outside the approval, new against old build | 206 routes per design. HTML differs only on AFLW routes, the AFLW-scoped search and the random home block (`coach-josh-carr` as above). Header compare: 102 per design, 0 different | `pair-html-*.txt`, `pair-header-*.txt` |
| P6 counted pass; consent | 14 of 14; 2 of 2, in each design | `counted-*.txt`, `consent-*.txt` |
| Search prompts (`ph`) | PASS in each design | `ph-*.txt` |
| P5 live suite (E11) | FR 37/0, SD 38/0, CA 35/2. The two are ISSUE-394 | `e11-*.txt` |
| Design served by four workers | PASS for Classic, FR, SD, CA | `sdcheck-*.txt` |
| `/aflw` page cache | HIT, one hour, in all four builds | `aflw-cache-*.txt` |
| Body and SEO | 9 lines per design fail: the missing-record 404 pages that P5 accepted. The same 9 as at the readiness capture | `body-*.txt`, `seo-*.txt` |
| `/beta` and staff login (E10) | Classic in each design build | `e10-*.txt` |
| Links that look like plain text | FR 14 routes (each has its own exception row); SD 0; CA 0 | `row-links-*.txt` |
| Tables that scroll without a sign | FR 6, SD 26, CA 6 routes; Classic 0 (each has its own exception row) | `region-cue-*.json` |
| Frames | 10,749 in the manifest, GAP 0; every new frame viewed | `visual-coverage-manifest.md`, `frame-views.md` |
| Search log rows | 681 tagged, 0 untagged; health events +0 | `search-count-after.txt`, `ledger-after.txt` |

Two result files hold an older run of a tool that was corrected later. `scope-fr.txt`: its six failures are the no-JavaScript part; that part passes in `scope-fr-nojs.txt` (closure F-C01, reviewer R24-388-02).
`scope-ca-run1.txt`: its 96 strip failures measure a prompt that is transparent by design; the strips pass in run 2 (closure F-C04).

## Reviews

- Launch review R0: PASS-WITH-MED, 9 MED applied.
- Closure (return 144): FLAG. F-C01 closed above. F-C02: the tables without a scroll sign go to the owner with the MED grade kept. F-C03, F-C05: LOW.
- End-gate review (return 147): PASS-WITH-MED, no code change required. R24-388-01 closed by the width-step run. R24-388-02 closed by `scope-fr-nojs.txt`. R24-388-03 and -05: four rows raised from LOW to MED. R24-388-04: LOW, a wrong CSS comment (`footy-record.css:3031`), to correct with the next code change.
- Reviewer's ruling on the new "no scroll sign" findings: outside this approval; report each one; they do not stop the merge; they stand against gate R.
