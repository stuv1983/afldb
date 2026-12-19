# ISSUE-388 P6: consolidated owner checkpoint (S7), 16 Dec 2026

Orchestrator 8, per brief 98 item 7 (owner, 16 Dec): **one** document holding gate A, the three gate R readiness
packets (Footy Record, Stats Desk, Club Archive) and the health-event decision. This replaces the plan's three separate
files `p6/READINESS-<design>-<date>.md` (plan section 9.1); the packet content is unchanged. Production is untouched by
everything below.

**Nothing here asks for a live switch.** Readiness approval (gate R) makes a design *selectable* through the S8 flip;
the live switch (gate L, S9) is a separate, later packet and decision. Please answer each numbered decision in section 6
separately.

## 1. State at this checkpoint

| Item | Value |
|---|---|
| Reviewed code head | `53a7bc7d` (branch `claude/issue-388-p6`) |
| PR / merge | PR #71, one head-guarded API merge (method `merge`): `origin/main` = `220a585910d1bd3f5020dc9918eebdbe572dd5c6` (parents `1d819a91`, `bef6da81`; merge tree `17a4ee59` = PR head tree) |
| DEV release | `220a585910d1-rUAFDM_qa3-SONpt-XGhN` (BUILD_ID `rUAFDM_qa3-SONpt-XGhN`; previous `574948f840c4-758OdT0rsI-9Lkq81Mgil`), deployed 16 Dec 10:22Z through `sync-dev.ps1` (assess READY, execute exit 0, `STATUS PASS`); `release.mjs verify` PASS; backup BACKUP-VERIFIED (restore rehearsal, ledger 119) with a hash-verified copy at `/home/arm/backups/afldb-i388-p6-dev-20261216T101025Z/`; route table byte-identical to the `53a7bc7d` cand; E7 body 186/0 and seo 206/0 identical to before; `/aflw` HIT with the declared Cache-Control; smoke 24/24 (12 routes x 390/1440) no overflow, no `.site-design` (`p6/results/s6b-*`) |
| DEV design | Classic (all four workers; `SITE DESIGN CHECK PASS classic` in the gate and separately, cold slugs `brian-mcgowan-2285`, `callum-sinclair-2477`) |
| Readiness constants | `SITE_DESIGN_READINESS` (`src/lib/site-design-names.ts:35-40`): classic `true`; footy-record, stats-desk, club-archive `false` |
| Admin 21 | Disabled (read-only census before and after S6b: disabled since 12 Dec 19:43Z, 0 active and 0 not-revoked sessions). Not reset, not signed in |
| Telemetry | All 2,115 rows tagged `afldb-issue388-p6` deleted in one verified transaction (expected 2,115, 0 references; recount 0); untagged 2,294 unchanged; E7 and smoke delta 0 |
| `app_health_events` | 68 rows; ids 63-68 present and untouched (section 5) |
| Retained P5 backup | Kept (owner disposes), as is the new P6 copy |
| DEV host workspaces | Ten superseded P6 workspaces archived (`D:\tmp\afldb-i388-p6-{parta,cleanup}-host\`, hashes equal) and deleted; kept for S8/S10: kit, base, final-head, R1, controls and the readiness tree. Unrelated: an orphan P5 polling loop (pid 2285284, 4.5 days, reads a deleted path, no port) left alone; you may wish to end it (F-S6b-02 INFO) |

Gates passed on the way here (records: issue plan 7k rows, `issues/open/AFLDB-ISSUE-388.md`): S4a/S4v (every pulled frame
viewed), S5a/S5b/S5c closure PASS, S6a end-gate review PASS-WITH-MED (all MED fixed and re-validated under rule 8.3: S6A-01,
F-S6a-r3-01, F-S6a-r4-01 closed at `53a7bc7d`), supplementary downgrade review (all three CONFIRM), S7 whole-site sweep,
R3 live-path proof, coverage manifest GAP 0, S6b (merge, verified backup, Classic deploy, E7 on the cluster).

## 2. Gate A: admin 21 for E8 on the DEV cluster (S6c)

E8 (plan 5.4/5.5 with a design; new ISR witness `/aflw`) needs a signed-in super admin on the DEV cluster. Loopback E8 is
skipped (P3/P4 precedent; mechanism unchanged since P1a). **E8 has not run in P6; it is the only P6 criterion still
outstanding before the flip.** Procedure (plan 9.4): you reactivate id 21 in `/admin/admins`; a read-only census guard
(enabled, `super_admin`, `must_change_password` false, 0 active sessions, `auth_users` unchanged) stops with nothing
written if any precondition fails; reset through the P5 wrapper, sign-ins, E8, revoke every session, census (0 active,
0 not revoked), secrets shredded with the absence proof; you deactivate before exit (`after-deactivation` census PASS).
Never a role, permission or audience change, never SQL deactivation, never a new admin.

Choose one (P6-I-12):
- **A1, reactivate per use (reviewer-recommended).** Exposure window: from your reactivation to your deactivation after
  E8 (one sitting, expected under 1 h), then again for each later signed-in step (S9 live-switch staff captures and the
  restore, per approved design), each with 0 active sessions outside the sitting. No dormant `super_admin` between uses.
- **A2, keep enabled until the last live switch.** Exposure window: from S6c until after the last S9 restore (days,
  depending on your gate R and gate L timing), with 0 active sessions between uses (revoked after each use, census each
  time). Fewer round trips to you; a dormant enabled `super_admin` for the whole interval.

## 3. Common evidence for all three designs

**Coverage.** `SITE_DESIGN_COVERAGE` (`src/lib/site-design-coverage.ts:27-78`) lists all 50 routes for all three
designs, so `uncoveredRoutes(design)` is empty for each (the flip test `tests/site-design.test.ts:531` asserts it for a
ready design). Visual coverage manifest (script `p6/tools/coverage-manifest.cjs`, `p6/results/s7-visual-coverage-manifest.{tsv,md}`):
**9,506 frames: current 4,187; superseded 1,189; retained by recorded proof 2,954; current-S7-SWEEP 1,176 (separate
class); GAP 0; PENDING 0.** Expected matrix 1,881 cells: 932 current, 949 retained, 0 gap (290 Classic cells not
applicable: Classic has no 360 reference and no 404-class pw frames). Every pulled frame was viewed directly (S4v waves
1-2, R1, r5 privacy frames by the orchestrator; S5b/S5c closure re-derived coverage by script, not self-report).

**S7 sweep: SWEEP (one instance, no states), not phase acceptance.** On the readiness-tree builds (`53a7bc7d`; cand
`F_-Vw8S6hx7MKh8j5BKTz`, fr `Q5vhLR6m6JF_hobvkI-NL`, sd `ZbF5Z_Bqj_677NOYjeYIF`, ca `Dcv6Je3Huu8nq395RFe1Y`): 49 rendered
routes x 360/390/760/761/834/1440 x light/dark = 588 loads per build; load, page overflow and hydration 588/588 in every
build; 0 untagged telemetry; health delta 0 (`p6/results/s7-sweep-summary.md`). **No design-only FAIL on any P6 route.**
Sweep frames (1,176, plus the 28 F-MAN-01 recapture frames) viewed on 766 contact sheets (FR 245, SD 229, CA 289,
recapture 3) by 25 Sonnet viewers (S01-S24 and S03b; brief 126, assignments 126a), each sheet opened with Read, with
native crops where in doubt. Coverage re-derived from the viewers' `VIEWED:` lists by script
(`p6/tools/s7-view-coverage.cjs`, `p6/results/s7-view-coverage.txt`): **766/766 sheets, 0 missing, 0 unknown, 0 double**.
Viewer findings: 0 CRIT, 0 HIGH, 5 MED (all on P1-P5 routes; section 4.4), LOWs and INFOs per design below
(`p6/results/s7-view-S*.md`). Five viewers disclosed a read-only shell command outside their brief (`ls`, `head`/`awk` on
the sheet manifest, `mkdir` of scratch; no file changed): procedural LOW, recorded.

**Regression and Classic parity.** Classic E1 in full PASS at `53a7bc7d` (route tables = base; HTML `p6e1` 57/57;
masked layout/error chunks equal; `/_not-found` chunks equal; CSS +2,459 / +32,661 B; fonts clean; styles 1044/1044
carried) (`p6/results/s6a-r5-*`). SC-1 PASS on all four builds (`/about`, `/privacy` static and Classic HTML
byte-identical). E11 (P5 pw-live per design): FR 37/0 (at `53a7bc7d`); SD 38/0 (at `15662e59`, SD source unchanged since);
CA 35/2 (the two failures are ISSUE-394, CA source unchanged since `fd205ce9`). R3 live-path proof at the readiness tree:
`site-design-check --expect <d>` PASS on 4 workers for each design and for Classic (cold slugs fr `bruce-reid-2407`, sd
`beau-mccreery-1060`, ca `esava-ratugolea-4255`, cand `bailey-banfield-938`); `/aflw` STALE, HIT, HIT with
`s-maxage=3600, stale-while-revalidate=31532400`; body/seo differ from Classic only on the nine route-level 404s P5
accepted. Full DB-free unit run identical to S5a/P3 (92 failing tests, none in a P6 area); focused suite 2134 passed;
typecheck 0; lint gate 338/43; secret scan 0 of 258 files (S5c).

**`/beta` Classic (E10).** `/beta` and `/admin/login` anonymous hold no `.site-design` and match Classic's computed
styles in each design build (S7, `tests/admin-nav/site-design-capture-p6.ts:728`).

**Downgrades (owner item 2; supplementary reviewer, `documentation/plans/REVIEW-issue388-p6-S6x-downgrades.md`).**
Fresh measurements first (`p6/results/s6x-downgrade-measurements.md`), then an independent reviewer against the original
and the fresh evidence: F-S4v-e5-01/-02 MED to LOW **CONFIRM**; FR `/aflw` search hint MED to INFO **CONFIRM**; CA
`/aflw` search hint HIGH to INFO **CONFIRM** (the original `before__` frames were shot mid-typewriter; the completed
strings fit: 180/180, minimum margin FR 43, SD 48, CA 35.76 px).

**Corrected capture assertion (owner item 3).** `ph-probe.cjs:232` shot the served-mode `before__` frame mid-typewriter.
It now waits for a completed configured string held at least 300 ms (20 s bound, else FAIL), measures that string, and
asserts the filter counts **FR 80, SD 64, CA 64** as expected values (`run.sh ph --expect-filter`, exit 5). Negative
controls fail as intended (exit 4). S5c closure: no assertion removed or loosened.

**Switch procedure (S8, per approved design; no live effect).** One commit: `src/lib/site-design-names.ts` line 37, 38 or
39 `false` to `true`, plus the two test files that pin the constant (`tests/site-settings.test.ts:319-325`,
`tests/site-design.test.ts:510-511`); E1 subset; closure delta; PR; one guarded merge; DEV deploy with Classic still
active; `/admin/settings` check. **Declared flip differences (P6-I-10):** the admin client chunk(s) holding the constant
and the `/admin/settings` option for this design becoming selectable; nothing else.

**Rollback.** Revert the flip commit through a PR and a DEV deploy. The stored selection cannot be saved for an unready
design, so a reverted flip cannot leave DEV pointing at it.

**Impact on every DEV worker.** None to the served design: DEV stays Classic on all four workers after S8;
`/admin/settings` lists the design as selectable on all four.

**Production impact.** None now. A future production release of `main` would make an approved design selectable in
production admin; it goes live only through `promote --accept-site-design`.

**Accepted LOWs from earlier phases** stay as recorded at each phase exit (`p1a`..`p5` EYEBALL files and the issue plan).

## 4. Gate R readiness packets

The shared findings first; per-design specifics follow.

### 4.0 Findings common to all three designs

| ID | Grade | Route, width | Finding | Classic | Evidence |
|---|---|---|---|---|---|
| F-S7-01 | MED | `/draft/[year]` (P2), 760/761/834 | Second filter placeholder clipped (FR -40/-40/-17, SD -24/-29/-5, CA -68/-68/-45 px) | Passes at those widths; fails at 1440 (-22.95 px), shared with FR and CA | `p6/results/s7-sweep-summary.md:34-43` |
| Home 360 | LOW (F-S7-02) | `/` (P2), 360 | Hero search placeholder: FR -8.11 px, SD -21 px ("Search or ask a quest"), CA PASS (+30.81); no page overflow | Classic worse (-9.59 at 360, -61.3 at 390) | `s7-sweep-summary.md:45-52` |
| ISSUE-398 | LOW | design header search on AFLW pages | Posts unscoped `q` to `/search` (`FootyRecordHeader.tsx:167`, `stats-desk/TopChrome.tsx:87`, `club-archive/Header.tsx:74`); Classic's `/aflw` field is `scope=aflw` | Classic has no header search | OD-1 (c), `IssuesIndex.md` |
| ISSUE-399 | LOW | error boundary | "Try again" re-renders without re-fetching; E6 as amended is **met** (boundary inside each design frame, one `PAGE_CRASH` beacon, Try again reachable by Tab, click/Enter/Space each re-show the boundary); recovery itself is tracked outside P6 | Same | `p6/results/s4b-*`, S7 fault recapture |
| ISSUE-400 | LOW | AFLW match, latent | A null AFLW club name prints `null` (`src/app/aflw/matches/[key]/page.tsx:93,103,107,228`); no DEV row has one | Same (Classic code) | F-S1b-02 |
| ISSUE-401 | LOW | 404/error frames | Stored dark theme not applied on the error boundary and route-level/unmatched 404s; AFLW nav lost on error frames | Equal | F-E1e-02/-03 |
| ISSUE-395 | LOW | shared footer | Footer says not-recorded shows "—"; designs mark n/r | Classic footer changes too | O-3 |
| F-S7-04 | INFO | `/aflw/match-search`, `/aflw/seasons`, `/aflw/seasons/[key]` | Sweep placeholder probe limits | Shared identically with Classic; `ph` measures these fields | `s7-sweep-summary.md:30-32` |
| S6X-02 | INFO | `/aflw` hero | The typewriter ignores `prefers-reduced-motion` (`src/components/SearchBox.tsx:78-102`, shared component) | Same component | supplementary review |
| F-HE-01/-02 | LOW/INFO | `app_health_events` | Section 5 | - | `p6/results/s6x-health-events-63-68.md` |

S7 viewer findings common to more than one design, on P1-P5 routes (SWEEP, one instance, no states): wide tables whose
trailing columns sit behind the table's own scroll region at 360/390 (the identity column pinned; Classic often clips the
same tables; FR, SD and CA rows below); `/grid-solver` field labels touching their inputs at 1440 (FR S07-3, SD S13-1,
LOW); `/coaches/compare` Career values off the right edge at 390 (FR S03-1 MED, CA S19-2 LOW; Classic cuts the same
values the same way, so this is Classic-equal).

### 4.1 Footy Record (`footy-record`)

Current readiness: `false`. Coverage: 50/50 routes. P6 acceptance: FR counted 14/0, consent 2/0, `ph` 240/240 (EXPECT-FILTER
80/80, completed 20/20), E9 0 failing, E11 37/0 at `53a7bc7d`; S6A-01 and F-S6a-r3-01/F-S6a-r4-01 (`/privacy` cookie table
and the `afldb_consent` mid-word break) fixed and closed (identifier breaks 0 of 20 stops; frames at 360/390/760 light and
dark, mid and max viewed).

| ID | Grade | Route, width | Finding | Classic |
|---|---|---|---|---|
| F-S4v-fr-wide-v24-1 | INFO (was MED, CONFIRM) | `/aflw` hero, `ph` | Capture artefact: shot mid-typewriter; completed strings fit | - |
| F-S4v-fr-390-01 | LOW | `/aflw/players` 390 | Zero premierships shown as "—" reads as not recorded | Equal |
| F-S7V-S03-1 | MED (viewer) | `/coaches/compare` 390 (P3) | Career card values (Win %, Finals, Premierships) cut at the right edge, faint scroll shadow only | **Classic-equal** (Classic cuts the same values) |
| F-S7V-S07-1 | MED (viewer); orchestrator proposes LOW | `/coaches` 1440 (P3) | Coach names are real links (`CoachesIndex.tsx:20`) styled as bold text without link colour or underline; also `/venues` names (S02-1 LOW) | Classic shows blue links |
| F-S7V-S01..S08 | 16 LOW | `/aflw/clubs`, `/aflw/venues` 360 (P6); `/clubs/compare`, Brownlow 2003, `/clubs/fitzroy`, `/players/compare`, player and match-log tables, `/seasons/1964`, `/venues/mcg`, first-kick-goal (P2-P5) | Trailing columns behind in-table scroll; breadcrumb tail cut on `/matches/16726` 360 (S02-2); second stat row rule stops at 720 px on `/matches/[id]` 1440 (S07-4) | Mostly Classic clips too; per row in `s7-view-S01..S08.md` |

The two P6-route LOWs (`/aflw/clubs` extra SPAN column; `/aflw/venues` seasons text) are table-region scroll with the
identity pinned: plan E9 "reachable and clickable = pass, over-wide recorded LOW".

**R2 line (FR): NOT PASS WITHOUT EXCEPTIONS.** Exceptions, each to be accepted or not by name: F-S7-01 (MED, P1-P5 route),
F-S7V-S03-1 (MED, Classic-equal), F-S7V-S07-1 (MED or LOW per your ruling), the 16 FR viewer LOWs, Home 360 (LOW), ISSUE-398, ISSUE-399, ISSUE-400, ISSUE-401, ISSUE-395, ISSUE-397 (LOW, unconfirmed: FR P2-P4
pinned tables keep the faint base edge), and the accepted LOWs/INFOs in `p6/results/s4v-findings-index.md` (FR rows).

### 4.2 Stats Desk (`stats-desk`)

Current readiness: `false`. Coverage: 50/50 routes. P6 acceptance: SD counted 14/0 at `5c526fa7` (R1 builds), consent 2/0,
`ph` 192 (EXPECT-FILTER 64/64), E9 team sheets 0 failing of 1,152 reads, E11 38/0; R1 (`15662e59`: team-sheet player
pinned; venues Seasons label) closed; S7 recapture of the 28 frames R1 reached (F-MAN-01) 28/28 PASS.

**SD players column note (S6X-01, LOW).** At 1440 the `/aflw/players` table sits in a focusable scroll region beside the
Compare tray: TACKLES and PREM are off-screen at rest with no visual cue that more columns exist; every column is
reachable by ArrowRight, wheel and Shift+wheel, identity stays pinned (108/108), End does not scroll (F-S6x-02 INFO). The
same applies to `/aflw/match-search` results (VENUE cut at the edge). Graded LOW (F-S4v-e5-01/-02, CONFIRM).

| ID | Grade | Route, width | Finding | Classic |
|---|---|---|---|---|
| F-S4v-e5-01/-02 | LOW (was MED, CONFIRM) | `/aflw/players`, `/aflw/match-search` 1440 | As above | Classic prints all columns |
| F-S7-03 | LOW | `/clubs/[slug]` region 12, `/players/[slug]/matches` `#` column (P2/P3), 1440 | Pinned identity cell scrolls inside the region at mid/max | Classic has no pinned identity |
| F-S4v-sd-360-01/-02 | LOW | AFLW match team-sheet heading; `/aflw` home field at 360 | Heading/chip wrap; field wider than column | - |
| F-S7V-S09..S13 | 7 LOW | `/aflw/venues` 360 and `/aflw/clubs/[code]` 390 (P6); `/clubs/compare`, `/records/after-the-siren`, `/records/first-kick-goal` 390, `/grid-solver` 1440 (P2-P5) | Seasons text wraps over 2-3 lines (readable); Clubs column cut at the region edge (scrolls); after-the-siren boards show two columns at first view; heading wrap; label touching input; Home 360 cited (F-S7-02) | Per row in `s7-view-S09..S14.md` |

**R2 line (SD): NOT PASS WITHOUT EXCEPTIONS.** Exceptions: S6X-01 / F-S4v-e5-01/-02 (LOW), F-S7-01 (MED, P1-P5), F-S7-03
(LOW, P1-P5), Home 360 (LOW, -21 px), the 7 SD viewer LOWs, ISSUE-398..401, ISSUE-395, and the SD rows of `s4v-findings-index.md`.

### 4.3 Club Archive (`club-archive`)

Current readiness: `false`. Coverage: 50/50 routes. P6 acceptance: CA counted and consent at the final head (`fd205ce9`;
CA source unchanged since), `ph` 192 (EXPECT-FILTER 64/64), E11 35/2 (the two are ISSUE-394).

| ID | Grade | Route, width | Finding | Classic |
|---|---|---|---|---|
| F-S4v-ca-wide-v33-1 | INFO (was HIGH, CONFIRM) | `/aflw` hero, `ph` | Capture artefact; completed strings fit (min 35.76 px) | - |
| ISSUE-394 | LOW | CA P3/P4 pinned edges; St Kilda squad window 119.4 px at 360 on `/matches/16726` | E11 35/2 | - |
| F-S7-03 | LOW | `/players/[slug]/matches` `#` column (P2), 1440 | Pinned cell scrolls out of the region at max | Classic has no pin |
| F-S4v-ca-360-01/-03/-04 | LOW | AFLW club/player tiles; results and scoring-progression pins at 360 | Odd fifth tile; pinned cell is the date / quarter label | - |
| F-S7V-S17-1 | MED | `/venues/[slug]` (MCG) 360 (P3) | Records board "Highest team score" value cut to `216 — Hawt` at the panel edge, no scroll cue (orchestrator viewed the crop) | Classic shows `Hawthorn` in full |
| F-S7V-S19-1 | MED | `/hall-of-fame` 390 (P4) | "All inductees" shows INDUCTED / NAME / STATUS only; Category off-screen, the REMOVED badge clipped at the edge, no scroll cue (orchestrator viewed the crop) | Classic shows Category |
| F-S7V-S20-1 | MED | `/venues` 390 (P3) | Wide SEASONS column pushes MATCHES (the default sort column) to the region edge: header `MATC`, values `3,2` (orchestrator viewed the crop) | Classic's table fits |
| F-S7V-S16..S23 | 15 LOW | `/hall-of-fame` 360 pinned-column rule; wide tables at 360/390 (coaches, records, family, father-son, after-the-siren, match search, `/players`, venue match history); `/venues` 360 MATCHES off-screen; first-kick-goal FIRST column; `/clubs/fitzroy` "Premiers" 3 px over its card cell (390) and the 1,157-row Players table expanded where Classic collapses it (1440); `/coaches/compare` side tables in ~550 px columns and MCG player-leader cards clipping REC. GAMES (1440) | Per row in `s7-view-S15..S23.md` |
| F-S7V-S20-5 | LOW (viewer) | `/seasons` 390 (P3) | 129 of 130 season cards read `not rec.` for Matches and Clubs. Checked: the value is `seasons.match_count` / `club_count` (`src/db/queries/seasons.ts:82`), null on DEV for every season but 2026; Classic renders the same columns through `formatNumber` (`src/app/seasons/page.tsx:144-145`) with the same not-recorded mark, so the design is faithful to the data | Classic-equal in meaning |

**R2 line (CA): NOT PASS WITHOUT EXCEPTIONS.** Exceptions: ISSUE-394 (LOW), F-S7-01 (MED, P1-P5), F-S7-03 (LOW, P1-P5),
F-S7V-S17-1, F-S7V-S19-1, F-S7V-S20-1 (MED, P1-P5), the 15 CA viewer LOWs and F-S7V-S20-5, ISSUE-398..401, ISSUE-395, and the CA rows of `s4v-findings-index.md`.

### 4.4 Dependency ruling: defects on P1-P5 routes (plan 9.1)

The S7 sweep and its frame review found design-only defects on P1-P5 routes. Rule 8.2 does not pre-approve a fix there
(any rule reaching a P1-P5 page needs your ruling first), so none was fixed. **Readiness proceeds only on your ruling,
per design: accept as recorded, or authorise a scoped fix as a separate change** (which would add a rule 8.3
re-validation of that design before its flip). The P1-P5 MED items:

| ID | Design | Route, width | Classic |
|---|---|---|---|
| F-S7-01 | FR, SD, CA | `/draft/[year]` second filter placeholder, 760/761/834 | Passes there |
| F-S7V-S03-1 | FR | `/coaches/compare` Career values, 390 | Same cut (Classic-equal) |
| F-S7V-S07-1 | FR | `/coaches` names without link styling, 1440 (orchestrator proposes LOW: the names are links, only the cue is missing) | Blue links |
| F-S7V-S17-1 | CA | `/venues/[slug]` records board value cut, 360 | Fits |
| F-S7V-S19-1 | CA | `/hall-of-fame` All inductees Category hidden, badge clipped, 390 | Shows Category |
| F-S7V-S20-1 | CA | `/venues` MATCHES column at the edge, 390 | Fits |

SD has no P1-P5 MED. Home 360 (F-S7-02 LOW) and F-S7-03 (LOW) are the other P1-P5 items named by the plan's dependency
clause.

## 5. Health events 63-68 (F-S4a-09)

Rows 63-68: `RECOVERABLE_HYDRATION_ERROR` 418 on `/aflw/zz-not-a-page`, build `jcnHgVdu6V_N98zmuyYLQ` (the P6 cand
loopback build), 14 Dec 23:01-23:34Z, inside the first `pw-classic` run. Untagged because the Classic generic capture
context skips the health sink (`site-design-capture.spec.ts:384`) and the table has no tag column. Monitoring impact: the
only reader is the super-admin app-health page (1/7/30/90-day windows); no alarm, gate or check reads the table (the
ISSUE-357 alarm is disk/ISR only); no purge job; the docs call the table consciously retained.
**Recommendation: KEEP** (baseline 68, six rows attributed in the record). A guarded delete transaction exists as text
only (`p6/results/s6x-health-events-63-68.md` section 4); nothing has been run. F-HE-01 LOW (capture context skips the
sink), F-HE-02 INFO.

## 6. Decisions requested (answer each separately)

1. **Gate A:** A1 (reactivate per use, recommended) or A2 (keep enabled until the last live switch); then reactivate admin
   21 for S6c.
2. **P1-P5 dependency (section 4.4):** per design, accept as recorded or authorise a scoped fix.
3. **ISSUE-398:** competition-aware header search, explicit AFL-only labelling, or keep and declare.
4. **ISSUE-399:** confirm E6 as amended is met (recovery tracked outside P6), or not.
5. **Gate R, Footy Record:** approve readiness, accepting each exception in its R2 line by name, or not.
6. **Gate R, Stats Desk:** the same.
7. **Gate R, Club Archive:** the same.
8. **Health rows 63-68:** KEEP (recommended) or run the guarded delete.

Live-switch approval (gate L) is **not** asked here; it follows S8 for each approved design with its own packet.
