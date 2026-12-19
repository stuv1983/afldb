<!-- DOC: ISSUE-388 P6 final readiness packet for the Club Archive design at ac35f473 (19 Dec 2026) -->
<!-- UPDATED: 2026-12-19 (closure amendments, section 6) -->
# ISSUE-388 P6 final readiness packet: Club Archive (19 December 2026)

Shared part (revision, criteria table, shared findings, owner acceptances, future-live condition): `READINESS-COMMON-20261219.md`.

**Recommendation: READY. Not LIVE.** R2 reads **NOT PASS WITHOUT EXCEPTIONS**: the exceptions are listed in section 4.

## 1. Revision and build

`ac35f4735939f5d7c1a002b06c11a63adfc98551`; readiness entry `2fc16876` (`'club-archive': true`). Loopback build `OOl0wBruvrmB5gekMKeg8`
(`/mnt/ssd/afldb-i388-p6-ca-20261219T0451Z`, `site-design.build.json` club-archive, source `env`).

## 2. Evidence at the final revision

| Check | Result | File |
|---|---|---|
| Route table equals Classic | PASS (171 lines, identical) | `results/final-route-tables.txt` |
| `site-design-check --expect club-archive`, four workers, caching | PASS, `cache=HIT` on every path; cold slug `graham-moss-5358` | `results/final-validation-summary-20261219.md` B |
| Anonymous preview isolation | 35/35 | idem C |
| Body, SEO, unmatched URL | PASS (route-level 404 shells: accepted INFO class) | idem D |
| RA-01 scroll cue (all instances; 360, 390, 760, 761, 834, 1024, 1440; light and dark; scroll 0, mid, max) | text cut under a weak shade: **8 regions before, 0 after**, except F-003 (section 4); 7 measurement rows with a weak right shade at scroll 0: 3 padding only, 4 the F-003 header-only rows (text cut, section 4); fit tables: 1-2 px corner speck in 12 rows, no shade down a table | `results/ra01-summary-20261219.md`, `results/final-measure-summary-20261219.md` |
| F-002 keyboard focus | `.focus()` failures **278 before, 0 after** (2 s settle; 1 at the probe's 150 ms settle, before hydration: F-002-INFO); Tab 91 to 0; Shift+Tab 144 to 0; large sample 0 of 15,760; already-clear controls moved 0 of 595; clicks unaffected; console errors 0 | `results/f002-summary-20261219.md`, `final-measure-summary` |
| Browser suites | `pw-live-p6` 14 passed / 10 skipped; `pw-live` 37 passed / 44 skipped (ISSUE-394 resolved 18 Dec; same as before); 0 failed | `results/final-pw-*` |
| Viewed frames | RA-01 text-cut and fix frames incl. `/records/first-kick-goal?q=zzzzqx` at 360/390; F-002 `/aflw/seasons/2017` at 390: before (light) and after (light and dark). The dark "before" frame was not viewed; the measurement covers it (rule 8; RA-05) | `reports/ui-evidence/2026-12-19-issue388-p6-final/` (archived) |
| Preview on the DEV cluster | Never shown by the DEV cluster (RA-10, LOW, stands). E8's preview route is shared code and PASS | `READINESS-COMMON` section 2 |

## 3. Fixed since the 19 Dec assessment

RA-01 (`8a13132d`), F-002 (`759caedd`, `ac35f473`), RA-02 tests (`82694f32`). The 9 MED of 17 Dec were fixed in R8; ISSUE-394 resolved 18 Dec.

## 4. Exceptions (each by identifier, grade and authority)

| Identifier | Grade | What | Authority |
|---|---|---|---|
| 25 LOW + 2 INFO listed in `OWNER-ACCEPTANCE-REVIEW-20261219.md` section 2 "Club Archive" | LOW / INFO | 17 Dec dispositions | Owner group acceptance 19 Dec; condition met for all 27 |
| ISSUE-398-limit-b, F-HE-01, DECL-01 | LOW, LOW, INFO | every design | idem; DECL-01 with the corrected wording |
| **RA-01 F-003** `/records/first-kick-goal?q=zzzzqx` (search with no result), 360 and 390, light and dark | LOW | The table has a header row and no body row; the head cells are opaque, so no edge shade shows; 40-70 px of column-label text lies past the right edge, reachable by scrolling the focusable region. Same class as Stats Desk L-C1-02 | At the 19 Dec assessment not accepted by name (the owner had accepted L-C1-02 for Stats Desk only). Not fixed: it would need an overlay cue over sticky head cells in every design, a new mechanism for an empty table's labels. **Owner acceptance by name, 19 Dec (final closure)**, LOW residual: "Club Archive empty search header clipping"; condition (complete headers reachable by horizontal scrolling) met: cut 69.6 / 39.6 px < scroll range 82 / 52 px, region focusable; `OWNER-DECISIONS-20261219-CLOSURE.md` section 2 |
| RA-01 F-004 (CA 3 regions after the fix: std 2, 390 8 rows; 360 CUE-R 2) | LOW | 2-4 px of padding under a weak shade; no glyph cut | **Owner acceptance by name, 19 Dec (final closure)**, LOW residual: "the remaining 2–4 px of padding beneath weak edge shading"; condition met (`PADONLY`, cut 0); `OWNER-DECISIONS-20261219-CLOSURE.md` section 2 |
| RA-01 F-005 | LOW | At max scroll the start of a wide last cell sits under the pinned cell (`/records/first-kick-goal` NOTE 12 rows at 390 and 360; `/clubs/compare` 17 rows at 360); readable by scrolling back | **Owner acceptance by name, 19 Dec (final closure)**, LOW residual: "the start of wide final columns beneath pinned cells"; condition met (pinned cells 0 clipped, last column no clipped glyph at max scroll); `OWNER-DECISIONS-20261219-CLOSURE.md` section 2 |
| ISSUE-395, 399, 400, 401, 403, 404 | LOW | shared, tracked | `READINESS-COMMON` section 4 |
| F-002-INFO, F-004-INFO (final) | INFO | the focus listener attaches 0.7-1.1 s after load on `/clubs/western-bulldogs` and `/clubs/footscray`; shade between loads | recorded |

"Judged non-material" is the main session's judgment under the owner's rule "a design must remain unready if a material defect cannot be
resolved and verified"; the owner may reverse it.

## 5. Readiness and live

READY on the merge of this branch (flag `true`). LIVE: **no** (Classic only; owner 19 Dec). Future live: `READINESS-COMMON` section 6.

## 6. Closure amendments (19 Dec 2026, after the independent closure verification)

READY confirmed at P6 exit: merged in PR #78 (`origin/main` `c0696402`), deployed to DEV in release `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`
(Classic served; selection "classic"). Changes to this packet: F-003, F-004 and F-005 accepted by name by the owner (section 4); closure
flags C-01 (the 7 weak-shade rows) and C-02 (frames viewed) corrected in section 2. Closure verdict and dispositions:
`OWNER-DECISIONS-20261219-CLOSURE.md` section 3.
