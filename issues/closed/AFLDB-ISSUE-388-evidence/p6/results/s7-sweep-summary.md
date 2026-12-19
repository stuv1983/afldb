# S7 whole-site readiness sweep and R3 live-path proof (brief 118, 16 Dec 2026)

Builds (readiness tree, code `53a7bc7d`, return 115): cand `F_-Vw8S6hx7MKh8j5BKTz` (`-cand-20261216T0525Z`), fr `Q5vhLR6m6JF_hobvkI-NL`, sd `ZbF5Z_Bqj_677NOYjeYIF`,
ca `Dcv6Je3Huu8nq395RFe1Y` (`-{fr,sd,ca}-20261216T0530Z`); base `-base-20261214T1959Z`. Kit files sha256-equal to repo (run.sh 46bb3dee, sweep-p6.cjs 894af6d7). No kit file was edited.
Window 2026-12-16T07:55:42Z to 10:03:27Z. P1-P5 route results below are "SWEEP (one instance, no states), not phase acceptance".

Shake-down (not counted): `sweep fr`, /aflw, 360, light: 1 load PASS (`s7-shakedown-fr.txt`). The first attempt was refused by the kit's budget check: `run.sh` forwards ONE extra argument
(`$7`), so `--widths=360 --schemes=light` never arrived and the plan was 12 loads against a budget of 1. Not a defect (documented, run.sh header); the narrowing was re-supplied through the
tool's own env (`AFLDB_SWEEP_ROUTES/_WIDTHS/_SCHEMES`). Counted runs used no narrowing: 49 routes x 6 widths x 2 schemes = 588 loads and 294 frames per build.

## Totals per design (probe verdicts over 588 loads; frames = 294 PNG at 360/390/1440, light and dark)
| build | load | overflow | frame | focus P/F | placeholder P/F/NA | pinned P/F/NA | hydration |
|---|---|---|---|---|---|---|---|
| Classic (cand) | 588/588 | 588/588 | 294 + 294 NA | 300/288 | 168/72/348 | 102/390/96 | 588/588 |
| Footy Record | 588/588 | 588/588 | 294 + 294 NA | 564/24 | 518/70/0 | 410/82/96 | 588/588 |
| Stats Desk | 588/588 | 588/588 | 294 + 294 NA | 528/60 | 520/68/0 | 352/152/84 | 588/588 |
| Club Archive | 588/588 | 588/588 | 294 + 294 NA | 564/24 | 346/68/174 | 414/78/96 | 588/588 |

Every load returned the instance's status with the stored theme applied and the build's `data-site-design`; zero page overflow, zero hydration errors, no beacon left the browser, 0 logging loads.
(Frames at widths with a fixed bottom bar show the bar mid-page: a full-page capture artefact, not a layout fault.)

## FAIL probe-cells and the Classic counterpart (full tables: `s7-sweep-summary-gen.md`; every cell: `s7-sweep-fail-cells.tsv`)
| design | probe | FAIL cells | SHARED with Classic | DESIGN-ONLY |
|---|---|---|---|---|
| Classic | focus 288, placeholder 72, pinned 390 | 750 | - | - |
| Footy Record | focus 24, placeholder 70, pinned 82 | 176 | 170 | 6 |
| Stats Desk | focus 60, placeholder 68, pinned 152 | 280 | 270 | 10 |
| Club Archive | focus 24, placeholder 68, pinned 78 | 170 | 162 | 8 |

**P6 routes (/aflw*, /about, /privacy): no design-only FAIL in any design.** Design FAILs on P6 routes are three placeholder cases that Classic fails identically: `/aflw/match-search`
(`text-area-unreadable`), `/aflw/seasons` and `/aflw/seasons/[key]` (`field-not-painted`, closed `<details>`): probe limits shared with Classic, not a design regression. Classic's 300-plus
pinned/focus FAILs are Classic's own baseline (no pinned identity; unstyled sort buttons); the designs pass every P6 pinned and focus cell.

**Design-only FAILs (all on P1-P5 routes; measured, not fixed):**
| design | route | probe | widths | numbers |
|---|---|---|---|---|
| fr | /draft/[year] | placeholder filter2 | 760, 761, 834, light and dark | clearance -40.42, -40.11, -17.23 px |
| sd | /draft/[year] | placeholder filter2 | 760, 761, 834 | -23.89, -28.89, -4.56 px |
| ca | /draft/[year] | placeholder filter2 | 760, 761, 834 | -68.23, -67.92, -45.05 px |
| sd | /clubs/[slug] | pinned region 12 "Highest home-and-away crowd" | 1440 | identity cell 215..446 / 158..389 in region 272..1140 at mid / max scroll |
| sd | /players/[slug]/matches | pinned region 0 (identity cell "311", the `#` column) | 1440 | cell 214..258 / 156..200 in region 273..1139 |
| ca | /players/[slug]/matches | pinned region 0 (cell "311") | 1440 | cell 33..87.59 / -97..-42.41 in region 163..1277 |
Classic passes the same cells (Classic also fails /draft/[year] filter2 at 1440, -22.95 px, shared with fr and ca at 1440).

## Home (/) at 360 (the known "360 Home clipping"), light and dark identical
| build | page overflow | placeholder (home hero field) | Classic same cell |
|---|---|---|---|
| Classic | PASS (360/360, pageH 2896/2881) | page:q FAIL textWidth 295, text area 285.41, margin -9.59 px; at 390 margin -61.3 px | - |
| Footy Record | PASS (360/360, pageH 3291) | home:q FAIL "Find a player or ask a question" textWidth 220, area 211.89, margin -8.11 px; header:q PASS +7.89; at 390 PASS +21.89 | FAIL (shared) |
| Stats Desk | PASS (360/360, pageH 2574) | home:q FAIL "Search or ask a question" textWidth 178, area 157, margin -21 px (frame shows "Search or ask a quest"); header:q PASS +19; at 390 PASS +9 | FAIL (shared) |
| Club Archive | PASS (360/360, pageH 3387) | PASS: home:q +30.81 px; header:q NA (transparent placeholder) | - |
The Home "clipping" is the hero search placeholder, not page overflow. Focus on Home: designs PASS (36-40 stops); Classic FAIL (first stop is the Search button, not the skip link).

## R3 live-path proof at the readiness tree (loopback)
| item | fr | sd | ca | cand (Classic) |
|---|---|---|---|---|
| route table = base | IDENTICAL (return 115, same builds) | IDENTICAL | IDENTICAL | IDENTICAL |
| `site-design-check --expect <d>`, 4 workers alone, 7 paths, caching | PASS, cold `bruce-reid-2407` | PASS, cold `beau-mccreery-1060` | PASS, cold `esava-ratugolea-4255` | PASS, cold `bailey-banfield-938` |
| `/aflw` repeat (3 GETs): `x-nextjs-cache`, Cache-Control | PASS: STALE, HIT, HIT; `s-maxage=3600, stale-while-revalidate=31532400` | PASS same | PASS same | PASS same |
| `body` vs Classic (83 routes x 2) | 9 failing: the 9 route-level 404 instances (no `.site-design` frame on a notFound()) | same 9 | same 9 | n/a |
| `seo` vs Classic/base (176 comparisons) | 9 different: the same 9 (robots `noindex` vs `noindex, nofollow`) | same 9 | same 9 | Classic cand vs base EQUAL on every row |
| hydration | 588/588 loads, 0 errors (sweep) | 588/588 | 588/588 | 588/588 |
| E10 `/beta`, `/admin/login` anonymous | PASS 1/1 | PASS 1/1 | PASS 1/1 | - |
The 9 body/seo instances (qm-bare-404, qm-malformed-404, qm-wrong-grain-404, match-leading-zero-404, match-zero-404, match-trailing-text-404, match-oversized-404, match-unknown-404,
venue-unknown-404) are the set P5 recorded as accepted (`p5/results/s4a-h-e7-body-fr.log`: 9 failing, README E7 "differ only on the 9 route-level 404s"). No new instance.
E10 method: the kit's own spec test `[p6:<design>] E10 staff pages: /beta and /admin/login anonymous hold no .site-design`
(`tests/admin-nav/site-design-capture-p6.ts:728`, `e10Pass`: `.site-design, [data-site-design]` count 0 and `styleRead` equal to the Classic file's `p6.e10` read, both stored schemes), run at capture-1440 through
`s7-adhoc-s7-e10.sh` (a copy of run.sh `pw` with its own evidence directory so the S6a `pw-live-p6-<d>` output is not merged into). The sd first attempt used a wrong path for BUILD_ID/env
(my error, `s7-e10-sd-run1-wrongenv.log`) and was re-run correctly; fr and ca ran with the corrected script.

## 4b coverage-gap recapture (F-MAN-01, sd build `ZbF5Z_Bqj_677NOYjeYIF`, same names)
- First paint (`first-paint-p6.cjs`, 12 frames: match-2017-gf 360/390/760, players 760, venues 360/390, light and dark): 12/12 PASS: `aria-expanded` false on every in-nav toggle, every `[data-ds-panel]`
  hidden and not rendered, page overflow 0, hydrated, status 200 (`s7-first-paint-fp{1,2,3}.log`, `.json`).
- Fault (`run.sh fault sd`, `/aflw/venues` at 360 and 390, 16 frames; `fault env count 3` confirmed): FAULT-PILOT sd 4 frames, 0 check failures: status 500, `main#main > .empty` direct child inside
  `.site-design`, h1 "Something went wrong", one PAGE_CRASH beacon per frame intercepted, "Try again" reached by Tab with `:focus-visible`; click, Enter and Space each: 1 request (the beacon), document not
  re-requested, boundary shown again, no page error. Identical to the S4b sd measures (`s4b-fault-pilot-sd.txt`).

## Telemetry
Before (07:55:42Z): tagged 2005, nl_search_log 4299, app_health_events 68, rows 63-68 present. After (10:03Z): tagged 2115 (+110), nl_search_log 4409, health 68 (delta 0), rows 63-68 present.
Windowed: untagged 0 (null 0, other 0). Ledger logging 110 = DB 110 (verdict equal): the 22 logging `/search` instances x 5 builds of `body`/`seo`; the sweep, E10, first-paint, fault, sdcheck and
`/aflw` checks were 0 logging loads. No 53300, no refused start. No server running at the end; no 389x listener; pid 272379 and the four cluster workers (2-day-old, not mine) untouched.

Files: `s7-*` in this folder (sweep txt/json.gz/console, sdcheck, body, seo, aflw-cache, e10, first-paint, fault, census/count/ledger, done log, ad hoc scripts); frames in
`reports/ui-evidence/2026-12-16-issue388-p6-s7/{sweep/<d>,recapture/{first-paint,fault}}` with `SHA256SUMS.txt` (host and local sums compared: 1204 equal).
