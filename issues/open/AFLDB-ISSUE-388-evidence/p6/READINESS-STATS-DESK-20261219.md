<!-- DOC: ISSUE-388 P6 final readiness packet for the Stats Desk design at ac35f473 (19 Dec 2026) -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6 final readiness packet: Stats Desk (19 December 2026)

Shared part (revision, criteria table, shared findings, owner acceptances, future-live condition): `READINESS-COMMON-20261219.md`.

**Recommendation: READY. Not LIVE.** R2 reads **NOT PASS WITHOUT EXCEPTIONS**: the exceptions are listed in section 4.

## 1. Revision and build

`ac35f4735939f5d7c1a002b06c11a63adfc98551`; readiness entry `a59ef172` (`'stats-desk': true`). Loopback build `uYXvnCJeRhNLxY6mUk3vx`
(`/mnt/ssd/afldb-i388-p6-sd-20261219T0451Z`, `site-design.build.json` stats-desk, source `env`). The Stats Desk stylesheet equals
the C1 build's (check F: PASS); the only Stats Desk change after C1 is F-002.

## 2. Evidence at the final revision

| Check | Result | File |
|---|---|---|
| Route table equals Classic | PASS (171 lines, identical) | `results/final-route-tables.txt` |
| `site-design-check --expect stats-desk`, four workers, caching | PASS, `cache=HIT` on every path; cold slug `denis-marshall-3647` | `results/final-validation-summary-20261219.md` B |
| Anonymous preview isolation | 35/35 | idem C |
| Body, SEO, unmatched URL | PASS (route-level 404 shells: accepted INFO class) | idem D |
| Stats Desk CSS identity with C1 | PASS | idem F |
| C1 scroll cue (unchanged since C1) | text cut 0 at `a557e41b`; signed-in preview on DEV `8cac2953` 222/222 rows | `results/c1-summary-20261218.md`, `results/c1dev-sd-preview-20261219/README.md` |
| F-002 keyboard focus | `.focus()` failures **525 before, 0 after** (276 were the fixed bottom tab bar `NAV.ds-sd-tabs`, now 0; 360 with the bar 0); Tab 52 to 0; Shift+Tab 186 to 0; large sample 0 of 12,940; already-clear controls moved 0 of 430; clicks unaffected; console errors 0 | `results/f002-summary-20261219.md`, `final-measure-summary` |
| Browser suites | `pw-live-p6` 14 passed / 10 skipped; `pw-live` 38 passed / 43 skipped (same as C1); 0 failed | `results/final-pw-*` |
| Viewed frames | F-002 `/aflw/seasons/2017` at 390 (light, dark), `/brownlow/2003` at 390 with the bottom bar, before and after | `reports/ui-evidence/2026-12-19-issue388-p6-final/` (archived) |
| Preview on the DEV cluster | E8 PASS 18 Dec on `3208d929`; signed-in preview PASS 19 Dec on `8cac2953` (the release this branch builds on); no preview, cache or session code changed since | `READINESS-COMMON` section 2 |

## 3. Fixed since the 19 Dec assessment

F-002 (`759caedd`, `ac35f473`) including the bottom tab bar; RA-02 tests (`82694f32`). C1 (18 Dec) and the 26 MED of 17 Dec before that.

## 4. Exceptions (each by identifier, grade and authority)

| Identifier | Grade | What | Authority |
|---|---|---|---|
| 12 LOW listed in `OWNER-ACCEPTANCE-REVIEW-20261219.md` section 2 "Stats Desk" | LOW | 17 Dec dispositions | Owner group acceptance 19 Dec; condition met for all 12 |
| ISSUE-398-limit-b, F-HE-01, DECL-01 | LOW, LOW, INFO | every design | idem; DECL-01 with the corrected wording |
| L-C1-01 (five faint-shade measurements), RA-06 (four padding-only tables: `/clubs/fitzroy` 360, `/grid-solver` 390, `/clubs/kangaroos` 1024, `/matches/2762` 1024), L-C1-02 | LOW | padding only / empty-table head | **Owner acceptance by name 19 Dec**, condition met 10/10 (L-C1-02 with the review's wording correction A2-01) |
| `/draft/2024` row heights (C3 deferred) | LOW | ~120 px rows at 1024 and 1280 | Owner graded LOW and accepted by name, 18 Dec (`OWNER-DECISIONS-20261218-CHECKPOINT4.md`) |
| 2026 Semi Final at 1024: 2 px of text cut, now under a visible shade | LOW | `c1-summary-20261218.md:135-136` | **Not accepted by name**; C2 (its fix) not authorised by the owner, 18 Dec. Known to the owner at the readiness decision of 19 Dec 01:19Z. Judged non-material |
| E8 after-window not run on `8cac2953` (RA-09) | LOW | declared | stands |
| ISSUE-395, 399, 400, 401, 403, 404 | LOW | shared, tracked | `READINESS-COMMON` section 4 |

## 5. Readiness and live

READY on the merge of this branch (flag `true`). LIVE: **no** (Classic only; owner 19 Dec). Future live: `READINESS-COMMON` section 6.
