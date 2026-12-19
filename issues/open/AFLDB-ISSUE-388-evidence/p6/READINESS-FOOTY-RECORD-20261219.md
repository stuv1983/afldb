<!-- DOC: ISSUE-388 P6 final readiness packet for the Footy Record design at ac35f473 (19 Dec 2026) -->
<!-- UPDATED: 2026-12-19 (closure amendments, section 6) -->
# ISSUE-388 P6 final readiness packet: Footy Record (19 December 2026)

Shared part (revision, criteria table, shared findings, owner acceptances, future-live condition): `READINESS-COMMON-20261219.md`.

**Recommendation: READY. Not LIVE.** R2 reads **NOT PASS WITHOUT EXCEPTIONS**: the exceptions are listed in section 4.

## 1. Revision and build

`ac35f4735939f5d7c1a002b06c11a63adfc98551`; readiness entry `51af8ced` (`'footy-record': true`). Loopback build `EsgLzAnLYSLbL9aU2dc7x`
(`/mnt/ssd/afldb-i388-p6-fr-20261219T0451Z`, `site-design.build.json` footy-record, source `env`).

## 2. Evidence at the final revision

| Check | Result | File |
|---|---|---|
| Route table equals Classic | PASS (171 lines, identical) | `results/final-route-tables.txt` |
| `site-design-check --expect footy-record`, four workers, caching | PASS, `cache=HIT` on every path; cold slug `tom-williams-12691` | `results/final-validation-summary-20261219.md` B |
| Anonymous preview isolation | 35/35 | idem C |
| Body, SEO, unmatched URL | PASS (route-level 404 shells: accepted INFO class) | idem D |
| RA-01 scroll cue (all instances; 360, 390, 760, 761, 834, 1024, 1440; light and dark; scroll 0, mid, max) | text cut under a weak shade: **5 regions before, 0 after**; 16 measurement rows (scroll 0, light and dark) with a weak right shade, all padding only (counted as regions: F-004, section 4); no shade down a table that fits | `results/ra01-summary-20261219.md`, `results/final-measure-summary-20261219.md` |
| F-002 keyboard focus | `.focus()` failures in the sample **294 before, 0 after**; Tab 58 to 0; Shift+Tab 199 to 0; large sample 0 of 16,506; already-clear controls moved 0 of 635; clicks unaffected; console errors 0 | `results/f002-summary-20261219.md`, `final-measure-summary` |
| Browser suites | `pw-live-p6` 14 passed / 10 skipped; `pw-live` 37 passed / 44 skipped (same as before); 0 failed | `results/final-pw-*` |
| Viewed frames | RA-01 text-cut and fix frames; F-002 `/aflw/seasons/2017` at 390: before (light) and after (light and dark). The dark "before" frame was not viewed; the measurement covers it (rule 8; RA-05) | `reports/ui-evidence/2026-12-19-issue388-p6-final/` (archived) |
| Preview on the DEV cluster | Never shown by the DEV cluster (RA-10, LOW, stands: no non-Classic design may be live on DEV in P6). E8's preview route is shared code and PASS | `READINESS-COMMON` section 2 |

## 3. Fixed since the 19 Dec assessment

RA-01 (`8a13132d`), F-002 (`759caedd`, `ac35f473`), RA-02 tests (`82694f32`). The 8 MED of 17 Dec were fixed in R8 (`DISPOSITIONS-20261217.md`).

## 4. Exceptions (each by identifier, grade and authority)

| Identifier | Grade | What | Authority |
|---|---|---|---|
| 11 LOW + 1 INFO listed in `OWNER-ACCEPTANCE-REVIEW-20261219.md` section 2 "Footy Record" | LOW / INFO | 17 Dec dispositions | Owner group acceptance 19 Dec; condition met for all 12 |
| ISSUE-398-limit-b, F-HE-01, DECL-01 | LOW, LOW, INFO | every design | idem; DECL-01 with the corrected wording |
| RA-01 F-004 (FR 12 regions after the fix: std 8, 360 8, 834 10, 1024 2 rows) | LOW | 2-4 px of cell padding under a weak right shade; no glyph cut | **Owner acceptance by name, 19 Dec (final closure)**, LOW residual: "the remaining 2–4 px of padding beneath weak edge shading"; condition met (all `PADONLY`, cut 0); `OWNER-DECISIONS-20261219-CLOSURE.md` section 2 |
| RA-01 F-005 | LOW | At max scroll the start of a wide last cell sits under the pinned cell (`/records/first-kick-goal` NOTE 16 rows at 390; `/coaches/dan-minogue-20` "GF" 1 row); readable by scrolling back | **Owner acceptance by name, 19 Dec (final closure)**, LOW residual: "the start of wide final columns beneath pinned cells"; condition met (pinned cells 0 clipped, last column no clipped glyph at max scroll); `OWNER-DECISIONS-20261219-CLOSURE.md` section 2 |
| `/coaches/dan-minogue-20` coach-clubs "FINALS" | LOW | first cell at scroll 0 covered in 2 rows (light and dark); clear at max scroll (`eMax.firstCov` 0) | Not accepted by name (not one of the owner's four items); part of the RA-01 measurement; judged non-material |
| ISSUE-395, 399, 400, 401, 403, 404 | LOW | shared, tracked | `READINESS-COMMON` section 4 |
| F-002-INFO, F-004-INFO (final) | INFO | hydration timing; shade between loads | recorded |

"Judged non-material" is the main session's judgment under the owner's rule "a design must remain unready if a material defect cannot be
resolved and verified"; the owner may reverse it.

## 5. Readiness and live

READY on the merge of this branch (flag `true`). LIVE: **no** (Classic only; owner 19 Dec). Future live: `READINESS-COMMON` section 6.

## 6. Closure amendments (19 Dec 2026, after the independent closure verification)

READY confirmed at P6 exit: merged in PR #78 (`origin/main` `c0696402`), deployed to DEV in release `c0696402165f-6JMvTHwB5DFXw-6e6Zp4c`
(Classic served; selection "classic"). Changes to this packet: F-004 and F-005 accepted by name by the owner (section 4); closure flags
C-01 (unit of the weak-shade count) and C-02 (frames viewed) corrected in section 2. Closure verdict and dispositions:
`OWNER-DECISIONS-20261219-CLOSURE.md` section 3.
