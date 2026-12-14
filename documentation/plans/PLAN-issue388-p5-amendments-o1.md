<!-- DOC | Binding AFLDB-ISSUE-388 P5 amendments 15.13 onward: O-1, 360 placeholder fit, after-siren table, merge and DEV deploy -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P5 execution plan, section 15 (continued): amendments 15.13 onward (13 Dec 2026)

Split from `PLAN-issue388-p5-amendments.md` (15.1-15.12 stay there) under the 500-line ceiling. **Binding over any earlier section of
the execution plan and of 15.1-15.12 it contradicts.** Subsection numbers are kept so every reference to "plan 15.13x" resolves here.

### 15.13 Owner's conditional acceptance of PR #69: O-1, O-6, F-V5b-02, merge and DEV deploy (13 Dec 2026)

**The owner's words (13 Dec 2026, verbatim):** quoted in full in issue plan 7j, row "Owner: conditional acceptance (13 Dec
2026)". In short: O-1 APPROVED for implementation before merge (Stats Desk pinned row identification at 760 px and narrower,
painted edge in both schemes, long board questions wrap without hiding answers, no C-012 regression); O-2, O-3, O-5, O-7
DEFERRED to tracked follow-ups (O-7 kept UNCONFIRMED); O-4 DECLINED (captions and Leader values stay); O-6 APPROVED (360 px is
the minimum supported mobile viewport; standards, docs and regression coverage updated; P5 verified at 360; no claim for
P1-P4 at 360 without evidence); F-V5b-02 resolved by a wrapped Footy Record square link proven visible, clickable and
navigating at maximum scroll; O-1 validated at 360, 390, 760, 761, 834, 1440, light and dark; then push, one guarded merge,
DEV deploy, post-deploy smoke; stop after DEV verification for the admin 21 deactivation. P6 not begun; production excluded.

**Readings (main session, 13 Dec 2026; readings, not owner wording).** (1) Commands: the section 13 list as approved 12 Dec
governs, plus the owner's merge, DEV deploy (section 9 route: fresh verified backup no older than 12 h, `deploy/sync-dev.ps1`
assess then execute with `-ExpectedRevision <merged main>`, output never piped, rollback by the established procedure) and
post-deploy smoke; excluded: production, `lxc`, `wsl`, untagged DB writes, any stored-setting change, creating an admin, P6.
(2) Exactly one head-SHA-guarded API merge call; any second attempt is the fallback and NOT authorised. (3) Admin 21 stays
enabled and the owner's; this run plans **no** signed-in step (DEV serves Classic; design evidence is loopback); if one became
necessary it runs under decision 2 with the census guard first. (4) Post-deploy records are a LOCAL commit on this branch, not
pushed (they go into the exit-records PR after the deactivation). (5) Deferrals: new or existing issues after a narrow search;
O-4 recorded DECLINED; P1-P4 at 360 recorded as not verified, a follow-up on ISSUE-388.

**Scope (binding).** O-1 is Stats Desk-scoped: CSS under the `<SD>` root inside `@media (max-width: 760px)`, every selector
P5-page-scoped (`.ds-page:is(<the eight P5 data-ds-page ids>)`), as the `:2669` rule; no markup change unless CSS cannot
reach a table, and then only design-only markup read by the Stats Desk presentation. **Stop and report** (scope expansion) if
O-1 needs a shared component, Classic output or chunk bytes (beyond the accepted P5-E1-LAYOUT), `src/search/`, `src/db/`,
`src/app/` or `src/lib/`. The reused Classic NL answer tables (`NlAnswerSection`, `.table-wrap`) keep their markup; if the
probe shows one loses identity at 760 or narrower, a CSS-only pin under the `<SD>` root and `[data-ds-page="search"]
.ds-p5-nl` is in scope; any other treatment is an owner item.

**Design rules for O-1.** (a) Pinned: the first cell of every row (head corner included) of each P5 `.ds-table` in a
`[data-ds-scroll]` region (`P5Table`, `SdTable` on the eight pages: search legacy questions and results, qualifying matches,
match-search results, players, compare career / statistics / match-by-match, match periods and squads, venue matches, board,
drill-down); in every one the row identity is the first column (`th scope="row"`, `sd-p5-*.tsx`, `PlayersIndex.tsx`,
`QualifyingMatches.tsx`). `position: sticky; left: 0; z-index: 1`; an opaque background equal to the row's own (hover and
head states included). (b) Edge: `box-shadow: inset -1px 0 0 var(--text-faint)` (the FIX-3b form; an outer shadow does not
paint in a collapsed table, review 12.2). (c) Board: the row question wraps (`white-space: normal; overflow-wrap: anywhere`)
at a bounded width so that at 360 and 390 the window beside it is at least 120 px and at least the widest square, and every
last-column square lies inside it at maximum scroll; checked with the catalogue's longest question (`GRID_LONG_ROW`) at 360,
390 and 834 (C-012 lesson). (d) Every other pinned column leaves a window of 120 px or more at 360. (e) 761 px and wider:
no rule changes, so no sticky cell exists there.

**O-6 coverage.** The P5 capture spec gains a 360 step inside the 390 project (no new Playwright project, so P2-P4 specs and
frame counts are untouched): per theme, every P5 route instance at 360x780 with the frame saved, page overflow 0, the
`readPinGeometry`/`pinProblems` checks on every wide region at maximum scroll, and `longRowCheck` at 360 as well as 390 and
834. The static suite gains the Stats Desk O-1 cases. Docs: issue plan 5.3 and P5 plan section 6 name 360 as the minimum
supported mobile viewport from P5 on, and say P1-P4 have no 360 evidence beyond the 13 Dec P2 builder probe.

**Steps.** M0 plan review (`afldb-reviewer`). M1 implementation on disjoint files: worker A `stats-desk.css` and
`tests/site-design.test.ts` (O-1 rules and static cases, red before green); worker B capture spec 360 step and kit
`vr-probe.cjs` additions (P8 wrapped link, P9 O-1 matrix, (e-paint) on Stats Desk, `edgeOf` reads an inset negative-x shadow,
F-V5d-01); orchestrator the O-6 docs. Workstation gates: typecheck, focused vitest (section 4 list plus `site-design.test.ts`),
`lint:gate`, `src/search/` guard empty, 0 deleted Classic lines; local fix commit X. M2 host builds at X, one at a time: base
(`0c75e90b`), cand, sd, fr, ca (each BUILD_ID new). M3 Classic E1 (as V5a: routes, html all, masked layout/error gate, css-bytes
delta traced to `stats-desk.css` and declared, styles 798/798, font, overflow). M4 Stats Desk full re-capture (sdcheck, body,
seo, pw-live with the 360 step, overflow, E3/E4/E6/E9) and probes: P3, P4 with (e-paint), P1a-P1c, P7, P9 at 360, 390, 760,
761, 834, 1440, light and dark; desktop-unchanged proof at 761, 834, 1440 (no sticky cell; frames against the sd1 frames of
`2026-12-13-issue388-p5-r4`, differences listed and explained). M5 Footy Record and Club Archive at X: sdcheck, the capture
spec's 390 project (360 step and e5-scroll), probes P1a-P1c, P3, P4 (e-paint) at 360 light and dark; P8 (F-V5b-02) on fr at
390 and 360, light and dark. M6 crops, SD contact sheets (rows 1440, 834, 390, 360 in both schemes), hashes; telemetry ledger
= DB, the 10.2 delete, recount 0; servers stopped; every loopback workspace and the kit deleted. M7 reviewer verdict on the
after-evidence (grades recorded unchanged; new artifact `PLAN-issue388-site-designs-REVIEW-p5-o1.md`). M8 `afldb-closure`.
M9 records (7j, resume point, p5 README, `p5/EYEBALL-20261214.md` or dated, `SHA256SUMS`, issues.md, Open Issues table,
IssuesIndex.md, CHANGELOG, deferral issues, `doc-index`, `doc-check`). M10 end-gate review of the new commits. M11 push,
verify head/base/checks/mergeability, one guarded merge, verify main. M12 DEV deploy (section 9), checks, smoke. M13 local
post-deploy records commit; stop.

**Acceptance (O-1, per width and scheme).** At 360 and 390 (and 760 where a region scrolls): on every scrolling P5 region at
`scrollLeft` 0, `max/2` and `max`: pinned background alpha 1; first, a middle and the last column each wholly visible at some
scroll position and hit-testable; window >= 120 px; on the board every last-column square inside the window with the long
question too; (e-paint) PASS (>= 3:1 on >= 90% of pinned rows) in both schemes; page `scrollWidth <= innerWidth`. At 761, 834,
1440: 0 sticky cells, layout as sd1. Classic: E1 equal (only the declared css-bytes delta). Search: guard empty, NL suites
pass, NL subtree equal (E4). F-V5b-02: both line boxes of a wrapped square link inside the window and right of the pin;
`elementFromPoint` at each line centre returns the link; a pointer click on each line navigates to the link's own `href` and
the drill-down loads. Any FAIL that is not a probe artefact stops the run (report); a new defect at 360 in FR or CA is a
material new defect (stop).

**Stop path (R13-388-06) on every exit.** Servers stopped, ledger = DB, 10.2 delete, recount 0, workspaces deleted.

#### 15.13a M0 plan review (R15-388-01..11; verdict PASS-WITH-MED; binding over 15.13)

Returns `92` (brief) and `93` (review): 0 CRIT, 0 HIGH, 8 MED, 2 LOW, 1 INFO. Every MED accepted as written in `93`; LOW
R15-388-09 and -10 taken; R15-388-11 INFO (M7 looks at the row rules under the pin). In short:

- **R15-388-01 (NL tables).** In O-1, decided now: under `<SD> .ds-page[data-ds-page="search"] .ds-p5-nl .table-wrap`, inside
  the same `(max-width: 760px)` block, pin `tbody td.wide:first-child` and the head corner of a table that has one
  (`table:has(tbody td.wide:first-child) thead th:first-child`), overriding Classic's `td.wide { min-width: 12rem }` there.
  The Season-first table (`NlAnswerSection.tsx:529-566`, player third) is not pinned: an **owner exception**, recorded.
  Regions in the spec's SD 360/390 checks and probe P9 include `.ds-p5-nl .table-wrap`. No markup change; E4 stays green.
- **R15-388-02 (width mechanism).** Replaces design rules (c) and (d): every pinned cell at 760 and narrower is
  `white-space: normal; overflow-wrap: anywhere` with an explicit `min-width` and equal `width`, never `max-width`. The board's
  column head cells wrap too, so a square column is its 9rem floor plus padding (W_s); W_q + W_s <= region clientWidth at 360
  with window >= max(120, W_s); other tables W_q <= clientWidth at 360 less 120. The arithmetic goes in the CSS comment. P9
  asserts each pinned column's measured width equals the declared one (0.5 px) at 360 and 390; the long question runs as row 1
  and as column 3 (`GRID_LONG_COL` or a labelled synthetic head); a labelled synthetic 30-character identity in row 1 of the
  players, squad and compare tables keeps window >= 120 at 360.
- **R15-388-03 (360 step).** Hard SD expectations keyed on the real viewport width: at 760 or less every wide region has a pinned
  head corner and a pinned first cell in every body row; at 761 or more none. The 360 step asserts `innerWidth === 360`, names
  files `360x780`, uses its own record keys (`e5-scroll-360`, `long-row` `360`); 390 records and frame counts unchanged against
  r4. Pin checks and scrolled shots at 360 and 390 in light and dark. Skips (shell geometry: no 360 reference) recorded per
  route. More than 12 wide regions fails. Same-build CSSOM negative control (O-1 rules disabled: P9 and (e-paint) FAIL on sd at
  360, then PASS). Static cases as listed in `93`, each red before green.
- **R15-388-04 (placeholder at 360).** The 360 step measures `readConfiguredPlaceholders`/`measurePlaceholders` on all three
  designs. By the stylesheet's arithmetic the longest configured placeholder is cut in Stats Desk below about 381 px (and by
  the 12 Dec E9 margins, fr 3.0 px and ca 2.0 px at 390, probably in Footy Record and Club Archive too). **Owner question
  before M2**: accept as a recorded exception to the 360 claim, or name a change (no font under 12 px, no string change under
  this approval). Without an answer the records say "P5 verified at 360 except E9 placeholder fit" and step 8 is not satisfied.
- **R15-388-05 (P8).** As written in `93`: a wrapped link (`getClientRects().length >= 2`) visible at `scrollLeft = max` is a
  precondition (another solved instance, else a labelled synthetic name; zero wrapped links is NOT RUN, never PASS); each
  client rect inside pinRight..regionRight; `elementFromPoint` at each rect's centre; a `page.mouse.click` at each line's centre
  on a fresh, re-scrolled page; destination = the link's own `href` (`?g=<token>&cell=r-c`), the drill-down heading
  `<row> × <column>`, the square marked open with `aria-current="true"`, the list holding the link's text. The destination is
  the square's drill-down, not a player profile; the owner file says so.
- **R15-388-06 (FR/CA).** Admissibility gate: `git diff --name-only e8ce9d75 X -- src/` lists only `stats-desk.css` and every
  added selector starts at `<SD>`; else FR and CA are re-captured in full. Existing FR/CA sheets keep their own labels (fr1
  `01d8677a`, ca2 `e8ce9d75`). One 360 supplement sheet per design for FR and CA, hashed; M7 reads them at native
  resolution, else FR/CA at 360 are `VISUAL: UNVERIFIED`.
- **R15-388-07 (merge and DEV).** Before the merge call `git diff --name-only X <PR head> -- src/` empty; after it the merge
  tree equals the PR head tree, beside `ls-remote` and the API. M12 as written in `93` (section 9 items 1-3 in full; BUILD_ID
  and worker health; anonymous Classic smoke of the eight P5 routes at 390 and 1440 with frames, overflow 0, `h1` equal; a
  per-worker count witness that the served design stylesheet holds the O-1 selector; no `/search?q=` load unless tagged and
  ledgered; cluster count deltas 0). The report says the O-1 behaviour was not viewed on DEV (`VISUAL: UNVERIFIED` there);
  the owner action offers an admin-preview look at `/players` and `/grid-solver` in Stats Desk at phone width before the
  deactivation. Step 8 is recorded satisfied only if no exception stands.
- **R15-388-08 (docs wording).** Every record that mentions 360 says: "Phases P1-P4 have no 360 px evidence of any kind and are
  not claimed at 360 (a tracked follow-up on ISSUE-388). Before this run the only 360 measurement was probe P2 of the 13 Dec
  visual review, an observation on the P5 grid-solver builder."
- **R15-388-09/-10 (LOW, taken).** P9 compares the pinned cell's colour with the effective background of the next unpinned
  cell (body, head, hover, both schemes). `/players` is `SdDataTable`. `edgeOf` reads "an inset shadow with a negative x
  offset on a sticky cell" and still skips the open-square marker. Focus from the right on the sd board: observation.

**Order change.** M1 runs now. The run stops after M1 (fix commit X local, workstation gates green) and returns to the main
session with the R15-388-04 owner question; M2 starts only after the answer.

M1 done 13 Dec 2026: fix commit X = `eebdd132` (local, not pushed); the run stopped with two owner questions (R15-388-04, the
360 placeholder fit; R15-388-01 (4), the Season-first after-siren table).

#### 15.13b Owner's answers to the two M1 questions (13 Dec 2026, verbatim) and the main session's readings

Question 1 (R15-388-04): the longest configured `/search` placeholder is cut about 21 px at 360 in Stats Desk by arithmetic
(`stats-desk.css:2686-2710`), Footy Record and Club Archive probably too; accept an exception or shorten shared strings?
Question 2 (R15-388-01 (4)): the Season-first NL after-siren answer table (`NlAnswerSection.tsx:524-560`) has the player in its
third column and stays unpinned at 760 or narrower; accept the exception?

> **(1)** Option 4 — investigate and implement a design-scoped fix. / Retain 360px as the minimum supported viewport. / Measure
> every configured placeholder string in Footy Record, Stats Desk and Club Archive at 360px and 390px. / First investigate whether
> the clipping can be resolved through design-scoped layout adjustments, including: - Reducing unnecessary horizontal padding.
> - Reclaiming available input width. - Adjusting the search field or surrounding layout. - Using a responsive, design-specific
> shorter placeholder where layout adjustments are insufficient. / Preserve the shared placeholder strings and Classic behaviour.
> / Do not reduce the placeholder font below 12px, compromise contrast, reduce usable controls or introduce horizontal page
> overflow. / Verify all three designs in light and dark modes, including empty, focused and populated search fields. / Add
> appropriate regression coverage and update the evidence. / If no reasonable design-scoped solution exists, report the measured
> shortfall for each design and the proposed alternatives before accepting an exception or expanding Classic scope. / Continue all
> other approved P5 work where independent. / Existing merge, deployment and production restrictions remain unchanged.
>
> **(2)** Do not accept the exception yet. / Investigate a Stats Desk-only solution that preserves player identity for
> Season-first "after the siren" NL results. / Consider: - Pinning the third column using design-scoped CSS. - Allowing the first
> two columns to scroll away before the player column becomes sticky. - Using existing semantic selectors or stable table
> identifiers to target the correct column. / Do not modify shared Classic markup, column order, search logic, result data or
> Classic styling. / Avoid brittle selectors that assume every NL answer table has the same column structure. / Verify at 360,
> 390, 760 and 761px in light and dark modes: - Player identity remains visible when scrolling right. - All columns remain
> accessible. - Pinned content does not obscure neighbouring data. - Long player names remain readable. - No regression to other
> NL answer tables or Classic. / If a maintainable design-scoped solution is not feasible, report the technical limitation,
> supporting screenshots and measured impact before requesting a named exception. / Continue independent approved P5 work.

(" / " marks the owner's line breaks.) **Readings (main session, 13 Dec 2026; readings, not owner wording).** (P) A
"design-specific shorter placeholder" is a design-scoped presentation only: the shared placeholder strings, the props and markup
`SearchBox` gives Classic, and Classic output stay byte-identical (E1, layout and error chunk bytes included beyond the accepted
+26/+28 B); a route that needs shared markup or JS changing Classic bytes, or touching `src/search/`, stops with the per-design
measured shortfall and the alternatives. The 12 px floor, contrast (at least the FIX-5 level), control size and zero page
overflow are hard limits. Measured: every configured string (not only the one shown) in all three designs at 360 and 390, light
and dark, empty, focused and populated, the header search box as well as the page form where a design has both. (N) The
after-siren table is targeted only by a stable hook already in the rendered markup (a semantic attribute, a table or section
identifier, a column key); adding one would change shared markup and is NOT authorised (stop and report with screenshots and
measurements before asking for a named exception); no `:nth-child` that assumes a column structure shared by other NL tables
unless scoped by such a hook; every other NL answer table is checked for regression. (O) Both items are planned as an amendment
(15.13c) reviewed by `afldb-reviewer` as a delta before M2; their code lands before the one capture and probe pass that binds
evidence to a commit (R13-388-01: a later `src/` change reopens capture). M2 onward otherwise as 15.13 and 15.13a.

#### 15.13c Amendment: 360 placeholder fit (all designs) and the after-siren table (Stats Desk)

**Facts (source and the 13 Dec `sd1` probe file, `p5/results/vr-v5b-probe-results.sd1.json`, P6b).** Configured AFL strings: 7
(one "Search players, clubs, venues, seasons…" plus six "Try …"/"Ask …" examples, stored settings read from the flight payload by
`readConfiguredPlaceholders`); AFLW strings from `/search?scope=aflw`. Stats Desk at 390: field content 330.4 px, widest string
317 px at 12 px (428 at 16), so at 360 (300.4 px) only that string is cut, by 16.6 px; the header field ("Search or ask a
question", 178 in 242) fits. Footy Record (`footy-record.css:2941-2970`) is at 12 px with 8 px field padding; the 12 Dec E9 margin
was 3.0 px at 390, so about 27 px short at 360. Club Archive (`club-archive.css:2746-2777`) steps the placeholder to **11 px at
549 px and narrower**, which is below the owner's 12 px floor: the reading here is that the fix raises it to 12 px at every width
(the 12 Dec margin of 2.0 px at 11 px implies about 26 px short at 390 and 56 px at 360 at 12 px). The after-siren event table
(`NlAnswerSection.tsx:524-581`): `td.wide` is the player cell, the third cell of each body row. Every NL answer table renders
exactly one `td.wide` per body row (14 tables, `NlAnswerSection.tsx:154-745`); it is the first cell in 13 and the third in this one.
`td.wide` is Classic's existing identity-column class and already the hook of the 15.13a NL rule. The instance is
`nl-after-siren-event` (`/search?q=goals%20after%20the%20siren%20to%20win`, 62 rows; logging, tagged and ledgered).

**Item N (Stats Desk only, CSS only, inside the existing O-1 `(max-width: 760px)` block).** (N1) The NL body rule becomes
`.ds-p5-nl .table-wrap tbody td.wide` (any position; with one `td.wide` per row it equals the current rule on the 13 tables), with
the same sticky, width (9rem), wrap, edge and background declarations. A third-column sticky cell keeps its place until the
scroll reaches it, so Season and Round scroll away first and the player then stays at the left edge; Season and Round are read at
`scrollLeft` 0. (N2) The head cell over the identity column is pinned by an index matched to the hook, never assumed:
`table:has(> tbody > tr > td.wide:nth-child(K)) > thead > tr > th:nth-child(K)` for K = 1 to 4 (each `:nth-child` is scoped by the
`td.wide` hook at the same index, so no column structure is assumed). (N3) Static cases: the NL rules name `td.wide` and no
unscoped `:nth-child`; a parse of `NlAnswerSection.tsx` asserts every `td.wide` sits at a body-row index the head rule covers (a
new table with the identity at 5 or later fails the test) and at most one per row. (N4) No markup, column order, Classic CSS,
`src/search/`, data or other design changes. **Not feasible** if the rendered after-siren table lacks `td.wide` or renders it
more than once per row: stop and report (limitation, frames, measurements) before asking for a named exception.

**Item P (all three designs, CSS only, P5 `/search` page form and, where cut, the header field).** Candidate ladder, the smallest
first, each design-scoped under its root and `[data-ds-page="search"]` (header rules under the design's header hook, only in a
`max-width` query below 390 px, so no 390, 834 or 1440 reference moves): (P1) field side padding down to no less than 6 px; (P2)
the card or slip side padding (CA `.ds-ca-enquiry`, FR slip) down to no less than 6 px; (P3) the `/search` page gutter (main side
padding) down to no less than 10 px; (P4) Club Archive only: the 11 px step raised to 12 px at every width, fit restored by P1-P3.
Hard limits on any candidate (reading P): placeholder font size at least 12 px (CSS `font-size` and computed), placeholder
contrast against the field background not lower than today's per scheme (and at least 4.5:1, the FIX-5 level), field height and
submit-button box unchanged (min-height 44 or 48 px as today), the field's own font-size unchanged (no iOS zoom), page
`scrollWidth <= innerWidth`, and a margin of at least 4 px between the widest string and the content box (rendering slack).
Selection: the smallest rung set that fits every configured string (AFL and AFLW) and the header placeholder at 360 and 390,
light and dark. **Not feasible** if P1-P4 cannot fit a design within the limits: stop and report per design the measured
shortfall per string and width and the alternatives (a design-only fixed short text drawn by CSS over a transparent placeholder,
which drops the rotating examples; a narrower loaded font family at 12 px; shortening the shared strings or changing Classic,
both owner items; a named exception). A design-only shorter placeholder string set needs markup or JS and is out of reach under
reading P.

**Steps (before M2; numbering continues 15.13).** **M1r** delta review of this amendment by `afldb-reviewer`. **I1** investigation
on the DEV host (worker, kit, section 13 commands): throwaway builds `sd`, `fr`, `ca` at `eebdd132` (one at a time, BUILD_IDs
recorded, never evidence); per design, at 360 and 390, light and dark: `readConfiguredPlaceholders` + `measurePlaceholders` on
`/search` and `/search?scope=aflw` for the page and header fields in the empty, focused (`focus()`, box re-read) and populated
(the longest string typed: `scrollWidth`, caret at End reachable, text not clipped by the button) states; the box chain (viewport,
gutter, card padding and border, field border and padding, button box, field height, computed placeholder font and colour,
contrast); then each ladder rung injected through the CSSOM under the design root and re-measured with page overflow. Stats Desk
only: the N1/N2 rules injected on `nl-after-siren-event` at 360, 390, 760, 761, light and dark: the player cell pinned at
`scrollLeft` 0, max/2 and max (alpha 1, opaque background, edge), every column wholly visible at some scroll and hit-testable, the
window, a labelled synthetic 30-character player name in row 1, and no sticky cell at 761; the other NL instances re-read with
N1/N2 injected (no change to which cells pin). Telemetry ledgered; the I1 workspaces are deleted or rebuilt at M2; the ledger
carries into M6. **I2** implementation (worker on disjoint files): the chosen rungs and N1/N2 in the design CSS with the arithmetic
in comments; static cases (placeholder `font-size` floor 12 px in every P5 `/search` rule, the chosen paddings, N3), red before
green; the capture spec and `vr-probe.cjs` read the NL identity as the row's `td.wide` and its index-matched head, and run
`nl-after-siren-event` in the SD 360/390 checks and P9 (760 and 761 too) under `--p9-logging`; workstation gates as M1; local
commit Y. **Consequences:** M2 builds at Y; if Y changes `footy-record.css` or `club-archive.css`, R15-388-06's admissibility gate
fails by design and Footy Record and Club Archive are re-captured in full at Y (M5 becomes a full pass, as M4); the E1 css-bytes
delta is traced to the three design files and declared; P9 and the owner file add the after-siren table and the placeholder
table (design x string x width x scheme x state). Stop rule: see 15.13d R16-388-01 (a not-feasible design or item stops only
itself).

#### 15.13d M1r delta review (R16-388-01..11; verdict PASS-WITH-MED; binding over 15.13c)

Returns `98` (brief) and `99` (review): 0 CRIT, 0 HIGH, 7 MED, 2 LOW, 2 INFO. Every MED accepted with the reviewer's wording;
both LOWs taken; INFOs to M7. Superseded by this section: R15-388-01's owner exception for the Season-first table (Item N replaces
it), R15-388-04's "verified at 360 except E9 placeholder fit", and R15-388-06's assumption that only `stats-desk.css` changes.

- **R16-388-01 (Club Archive predicted infeasible).** By 15.13c's figures Club Archive at 12 px is predicted NOT to fit at 360
  with P1-P3 (about 56 px short against at most 28 px recoverable) and is marginal at 390. I1 therefore measures Club Archive at
  both 11 px (today) and 12 px on every rung, and in the same pass the alternatives the report must offer: the card's 4 px spine
  and 1 px borders, placeholder `letter-spacing` and font family at 12 px, and the CSS-drawn fixed text. P4 is applied only if
  12 px fits at every width in its query with the 4 px margin; never where it would cut a width that fits today. If Club Archive
  is not feasible, the report puts to the owner, per string and width: (a) the 11 px step kept as a named exception with the
  rungs; (b) each measured alternative. **A not-feasible result for one design or item stops only that design or item: I2
  proceeds for the feasible ones as local commit Y, and M2 waits for the owner's answer** (reading O, one binding capture pass).
- **R16-388-02 (bounds).** Each rung states its `max-width` bound in the CSS comment, with the arithmetic at the bound. For each
  design, fit with the 4 px margin is measured at 360, 390, at each rung's upper bound and one pixel above it, and one pixel
  either side of the existing font-step bound (SD 500/501, FR 480/481, CA 549/550). Page-form rungs may apply at 390 where the
  margin there is under 4 px; the header limit (below 390 only) is unchanged. The static cases assert each bound.
- **R16-388-03 (P3 mechanism).** P3 is taken on the search form's own block (a negative inline margin, or the equivalent, on
  `.ds-p5-searchbox` / the slip / the card, each no less than 10 px from the viewport edge), not on `.ds-main` padding, so no
  other `/search` block and no O-1 region width moves. If I1 shows only the main gutter works, the selector is
  `<root> .ds-main:has(> .ds-page[data-ds-page="search"])`; the O-1 comment arithmetic, the O-1 static cases and P9's declared
  windows are redone for `/search`, and M7 reads the header-to-content alignment at 360. Stats Desk has no P2 rung.
- **R16-388-04 (measurable limits).** Field height and submit-button height unchanged, neither narrower than today;
  `measurePlaceholders` gains a `margin` field (`contentWidth - textWidth`) and the capture spec and P9 assert `margin >= 4` (or
  `transparent`) for every configured string at 360 and 390, red before green; contrast is computed from the computed
  `::placeholder` colour against the field's effective (composited) background, per scheme, compared with the same reading at
  `eebdd132`.
- **R16-388-05 (after-siren geometry).** With N = the player cell's offset at `scrollLeft` 0: at every sampled `scrollLeft` s,
  the cell's left equals `regionLeft + max(0, N - s)` within 0.5 px. Samples are 0, N - 1, N, N + 1, max/2 and max. For s >= N:
  alpha 1, opaque background, edge, window (clientWidth - 144) >= 120, and the head `th` at the same index at the same left.
  Season and Round are wholly visible at s = 0. The range of s (if any) at 360 and 390 where the player cell is partly outside
  the region before it pins is measured and stated in the owner file, with a frame. No sticky cell at 761. The same-build
  negative control (N rules disabled: FAIL, then PASS) runs on this table.
- **R16-388-06 (implied work, I2).** `nl-after-siren-event` is a NEW instance, added to the instance catalogue and the telemetry
  ledger; the record and frame-count delta against r4 is declared per project (new keys only, no existing key changes). The
  spec's `exception` flag (`site-design-capture-p5-tables.ts:475-493`) is removed: after Y an NL table with no pinned `td.wide` at
  760 or narrower is a FAIL. Static case O-1 (h) and its label (`site-design.test.ts:907`, `:1365-1378`) are rewritten to the new
  contract, red before green (a replacement, not a weakening). The O-1 comment (`stats-desk.css:2743-2744`) is rewritten. All
  five NL selectors change together: the sticky body rule, body background, row-hover background, head sticky and head
  background (`:2788-2808`).
- **R16-388-07 (sheets).** If FR or CA is re-captured in full at Y, M6 produces full FR and CA contact sheets at Y (rows 1440,
  834, 390, 360, both schemes), hashed; the fr1 and ca2 sheets are relabelled superseded for `/search` at 390 and narrower. M7
  reads the new sheets at native resolution, and the owner file lists the FR/CA before and after `/search` frames at 390. The M4
  desktop-unchanged proof also runs for FR and CA at 834 and 1440 against their last sheets (no rung applies there). M12's
  per-worker stylesheet witness uses the selector text as committed at Y.
- **R16-388-08 (LOW, taken).** 13 tables, 14 `td.wide` cells (`HeadToHeadTable` has two body rows); K is 1 and 3 (replaces "1 to
  4"); N3 asserts that for every table the count of `th` before the identity head equals the count of `td` before `td.wide`,
  with no conditional, `colSpan` or `rowSpan` cell before either.
- **R16-388-09 (LOW, taken).** Each injected candidate uses the selector and `@media` it will be committed with; the fit is
  re-measured at Y in M4/M5, which is the only binding reading.
- **R16-388-10, -11 (INFO).** No rung changes a field background (CA light token is thin on darker surfaces); M7 looks at the
  mid-table inset edge of the after-siren table at rest, with the R15-388-11 row rules.

#### 15.13e I1 outcome (13 Dec 2026; measurement only, not binding evidence)

Return `101` (brief `100`); results `p5/results/i1-*`, frames `reports/ui-evidence/2026-12-13-issue388-p5-i1/` (gitignored).
Throwaway builds at `eebdd132`, stamp `20261213T0731Z`: sd `VU1eVBxpv36AbJPwnr4ID`, fr `RegNFr5mjh0cAfxpEVmM4`, ca
`nbI2fzc3BAv7P5Nhj27Vm` (no cand build). Minimum margin over every configured string (px; 4 needed), 360/390:
**Stats Desk** today -16.6/13.4; **P1+P3 9/39** (149 at 500), every hard limit held: FEASIBLE. **Footy Record** today -27/3 (AFLW
-5 at 360); **P1+P2+P3 21/51** (141 at 480): FEASIBLE. **Club Archive** today at 11 px -19/11; at 12 px **none within P1-P4**
(P4+P1+P2+P3 -2/28; only "Try “Scott Pendlebury”, …" fails, at 360, by 2 px; AFLW minimum 24): NOT FEASIBLE within the ladder.
Measured alternatives on top of 12 px P4+P1+P2+P3 (360/390): card spine removed -6/24; spine and borders removed -5/25;
`letter-spacing: -0.01em` 4.96/34.96 and `-0.02em` 11.92/41.92, every limit held; Libre Caslon -12/18; Courier Prime -77/-47; a
CSS-drawn fixed text (rotating examples lost) margin 187, every limit held; 11 px with P1+P2+P3 29/59 (below the floor). CA's
header placeholder is transparent at every width (label carries it). **Item N** (K = 3): PASS at 360, 390 and 760, light and
dark, on all six R16-388-05 samples (N = 241.02 px; the player cell is partly outside the region before it pins for s < 57.02 at
360 and s < 27.02 at 390); 0 sticky cells at 761; negative control FAIL then PASS; regression read: 8 NL instances with a
`.table-wrap` table pin exactly the same cells before and after. **Measured cost (F-I1-03, graded MED by the orchestrator):** the
after-siren "What happened" column is 269 px wide (Classic `th, td { white-space: nowrap }`, `globals.css:486`) and is never wholly
visible at 360 or 390 once the player is pinned (window 184/214 px); every part of it is visible at some scroll position. Telemetry:
27 tagged rows, ledger 27 = DB, 0 untagged, 0 health; not deleted (M6). Host: three I1 workspaces and the kit kept, servers stopped.
**Run state:** per 15.13d R16-388-01 the run stopped for the owner (Club Archive alternatives; the F-I1-03 trade-off); I2 not
started; M2 waits for the answer.

#### 15.13f Owner's answers to the I1 questions (13 Dec 2026, verbatim), readings, and the I2 design

**Club Archive placeholder (owner, verbatim):**

> Approved — Option 1.
> Apply -0.02em letter-spacing to the Club Archive /search placeholder at narrow widths only.
> Requirements:
> - Preserve all rotating placeholder examples.
> - Maintain the 12px minimum font size.
> - Apply letter-spacing to ::placeholder only, leaving user-entered text unchanged.
> - Preserve existing contrast and control dimensions.
> - Keep Classic, Stats Desk and Footy Record unchanged.
> - Verify all configured strings at 360px and 390px in light and dark modes.
> - Confirm readability and at least 4px clearance.
> - Verify the responsive breakpoint introduces no clipping immediately above or below it.
> Add regression coverage and record the measured results in the P5 evidence.
> Continue the remaining approved P5 work under the existing merge and DEV deployment authority.
> No production changes.

**After-siren table, F-I1-03 (owner, verbatim):**

> Approve the player-column pin as measured.
> Investigate and implement a targeted Stats Desk-only wrapping rule for the "What happened" column of the Season-first "after the siren" NL answer table at 760px and narrower.
> Requirements:
> - Preserve the existing player-column pin.
> - Allow descriptive text to wrap naturally within the available visible width.
> - Ensure the complete cell can be read without additional horizontal scrolling once that column is in view.
> - Avoid fixed row heights, truncation and ellipses.
> - Preserve numeric, date and identity column formatting.
> - Use stable existing selectors.
> - Leave Classic, the other designs and unrelated NL answer tables unchanged.
> Verify at 360, 390, 760 and 761px in light and dark modes.
> Recheck the eight previously unaffected NL tables, add regression coverage and obtain the targeted reviewer check.
> If targeted wrapping is not maintainable without affecting other NL tables, proceed with Option 1 instead and create a tracked follow-up with the measured evidence.
> Continue under the existing P5 approval boundaries.

**Readings (main session, 13 Dec 2026; readings, not owner wording).** (1) "Keep ... Stats Desk and Footy Record unchanged" in the
Club Archive answer is about the letter-spacing rule (Club Archive-scoped only). The Stats Desk and Footy Record placeholder rungs
from I1 (SD P1+P3, FR P1+P2+P3, at 12 px, every limit held) proceed under the earlier answer (15.13b (1)) and stay in I2. The Club
Archive route is P4 (the 11 px step raised to 12 px) + P1+P2+P3 + `letter-spacing: -0.02em` on `::placeholder` only, within the
existing Club Archive rung bound. Both sides of each design's rung bound (bound and bound+1, plus the wrap-row bound and +1) are
measured for clipping. (2) "The complete cell can be read without additional horizontal scrolling once that column is in view"
means: at some scroll position the whole cell (every line) is inside the visible window beside the pinned player at 360 and 390,
which implies a bounded width no greater than the window (184/214 px measured) less a safety margin. "Stable existing selectors":
only that table is targeted, by an existing hook in the rendered markup that distinguishes it from the other NL tables. If none
exists, or the rule would change any of the eight other NL tables (identical sticky-cell sets, identical cell boxes for text
columns), the owner's fallback applies: the pin only, plus a tracked follow-up with the I1 measured evidence; that fallback is
pre-authorised and needs no stop. Nothing may change shared markup, Classic, `globals.css`, other designs or `src/search/`. (3) The
targeted reviewer check of the wrap and of the placeholder rungs is an `afldb-reviewer` dispatch after measurement and before
commit Y is treated as final for M2.

**I2 design (orchestrator, 13 Dec 2026).** All CSS, design-scoped, each rule under its design root and the design's `/search`
page prefix; the arithmetic and the bound go in each comment.

- **Stats Desk placeholder** (bound 500, the existing 12 px step): inside `@media (max-width: 500px)`, P1 field
  `padding-inline: 6px`; P3 `.ds-p5-searchbox` `margin-inline: -6px` (field edge 10 px from the viewport). Content at 360:
  360 - 2 x (10 + 1 + 6) = 326 px against the widest string 317 px (I1: margin 9; 390: 39; 500: 149; 501 and 601 unchanged).
- **Footy Record placeholder** (bound 480, the existing 12 px step): inside `@media (max-width: 480px)`, P1 field side padding
  0.5rem to 6px; P2 slip `.ds-fr-p5-enquiry` `padding-inline: 6px`; P3 slip `margin-inline: -12px`. Content at 360:
  360 - 2 x (4 + 6 + 2 + 6) = 324 px (I1: margin 21; 390: 51; 480: 141; 481 and 601 unchanged).
- **Club Archive placeholder** (bound 549, the existing step): inside `@media (max-width: 549px)`, P4 `::placeholder` 11px to 12px
  with `letter-spacing: -0.02em` on `::placeholder` only; P1 field `padding-inline: 6px`; P2 card `.ds-ca-enquiry`
  `padding-inline: 6px`; P3 card `margin-inline: -16px` (card at the viewport edge, field 10 px from it on the spine side).
  Content at 360: 360 - 4 - 1 - 12 - 2 - 12 = 329 px (I1: margin 11.92; 390: 41.92). From 550 px nothing changes (17 px, I1
  margin 8 at 550).
- **Item N** as 15.13c N1/N2 with R16-388-08: the three NL body rules name `td.wide` (any position); the two head rules name
  `table:has(> tbody > tr > td.wide:nth-child(K)) > thead > tr > th:nth-child(K)` for K = 1 and 3.
- **The "What happened" wrap.** Hook: `td.wide:nth-child(3)`. Every NL answer table renders exactly one `td.wide` per body row
  (Classic's identity class, already the O-1 hook); only the Season-first after-siren event table has it third (15.13c, I1
  regression read), and the N3 static case fails on any new table with the identity elsewhere. The column is reached as a later
  sibling of that hook: `... .ds-p5-nl .table-wrap tbody > tr > td.wide:nth-child(3) ~ td:nth-child(6)`, inside the O-1
  `(max-width: 760px)` block: `white-space: normal; overflow-wrap: break-word; min-width: 10rem; width: 10rem` (160 px outer,
  border-box; window 184 px at 360 and 214 px at 390, so 24 px and 54 px spare). No head rule (the "What happened" head is narrower
  than 160 px; measured at M4). No other column, table, design, Classic or markup changes. A static case asserts, by a parse of
  `NlAnswerSection.tsx`, that the one table with `td.wide` third is `AfterSirenEventTable`, its sixth head is "What happened" and
  its sixth body cell is the plain label cell; a column reorder fails it. If the measurement or the reviewer finds the hook
  unmaintainable or any of the eight other NL tables changed, the fallback in reading (2) applies.
- **Verification additions.** `vr-probe.cjs` P9 runs `nl-after-siren-event` at 360, 390, 760, 761, light and dark, with the
  R16-388-05 geometry and a wrap check (column 6 width equal to 160 px within 0.5 at 360 and 390; at one scroll position every
  column-6 body cell lies wholly inside the window right of the pin and is hit-testable; no cell scrolls inside itself; no
  ellipsis; at 761 the column as served before Y) plus a wrap-isolation read (each of the eight other NL tables: sticky-cell set
  and every cell box identical with the wrap rule disabled through the CSSOM; the after-siren table FAIL disabled, PASS enabled).
  The placeholder matrix (every configured AFL and AFLW string; page and header fields; empty, focused, populated; 360, 390, each
  bound and bound+1, each wrap-row bound and +1; light and dark) is re-run on the served CSS at Y with `i1-probe.cjs` mode `p` in a
  served-only form (binding at M4/M5, R16-388-09).

**I2 outcome (13 Dec 2026).** I2-A (`104`), I2-B (`105`), pre-Y measurement I2m (`107`, throwaway builds; F-I2m-01 MED fixed by
the orchestrator: at 760 the region's maximum scroll 193 is below N 241, so P9 reports the s >= N verdicts N/A only when the player
cell is wholly inside the region at every sample, `identityVisible`). **Targeted reviewer check** (`109`, brief `108`):
**PASS-WITH-MED, wrap maintainable: yes** (no fallback). R17-388-01 MED (no frame of the widest string at rest or of typed text in
the PAGE field): `i1-probe.cjs --served-only` now captures both at 360 and 390 (`widest-at-rest`, `typed-page`) in M4/M5, else
`VISUAL: UNVERIFIED`. LOW R17-388-03 (wrap-hook prefix check), -04 (NaN margin), -05 ("12 of the 13 tables") fixed in Y; -02 (the
row height without the wrap is not yet read; no "no row grew" claim). INFO -06 (expected at M4 760: pinLeft PASS, identityVisible
PASS, six pin verdicts N/A), -07 (keep `--p9-wrap-iso` at M4), -08 (Club Archive card flush at 549 and narrower: owner eyeball on
the full 360 frame at M7). Gates at Y: focused + NL 19 files 2944/2944, `site-design.test.ts` 325/325, typecheck 0, `lint:gate`
338/43, `src/search/` guard empty. **Commit Y = `45a026e4`** (local).

#### 15.13g M2-M5 outcome at Y and the run stop (14 Dec 2026)

M2/M3 (`112`): builds at Y `45a026e4`, stamp `20261213T0925Z` (base `ecywCPiAhXgXDFNTXcXRI`, cand `IFigHWgbKT5lhrfY8_uTR`, sd
`k_aAS6atK5nQ3fCt10mHR`, fr `4E0esa6zyocaK3B8-Fu99`, ca `Tf-nymggS8WMpziwLKSN2`); Classic E1 PASS (only the accepted P5-E1-LAYOUT
module; css-bytes +4085/+53666 traced to the three design CSS files, declared). M4/M5 (`114`, brief `111`): placeholder fit PASS in
all three designs (minimum margin 360/390: SD 9/39, FR 8/38, CA 11.92/41.92; 0 strings under 8 px; every hard limit held; both
R17-388-01 frames captured, `attrSurvives` true); after-siren pin and wrap PASS at 360/390/760 (760 N/A as designed, identityVisible
PASS), controls and isolation PASS, rows 38-59 px without the wrap and 59 px with it; F-V5b-02 P8 PASS; desktop unchanged (6
typewriter-timing pairs only); E3/E4/E6/E9 and overflow PASS; telemetry 859 = DB. **Failures (the 15.13 stop rule "any FAIL that is
not a probe artefact stops the run"):** (B) **SD `grid-empty-axis` board at 360/390**: the square column is 247 px (caption 227 px)
against a window of 166/196, so the last-column squares are never wholly inside (pw-live 4 failures, P1b, P9 board) - introduced
by O-1 (no pin before), the C-012 class the owner named; (A) **SD columns wider than the window beside the pin** (P9 `columns`,
P4 (b)) on match-search results, players, compare match-by-match, venue, `nl-coach-record`, `aflw-results-players` at 360/390 - the
V-VR-07 class graded LOW by the 13 Dec independent review ("read in two takes"), now present in SD because O-1 pins, but a FAIL of
15.13's acceptance as written; (C) **SD board `bgEqual`** on every board at 360/390 (pinned row question vs the next square's
effective background; artefact or defect not yet established); (D) **Club Archive `match-16726-bv-full` squad (St Kilda) at
360**: window 119.4 px against 120 (pw-live 2 failures), a pre-existing Club Archive pin at the newly measured width - "a new
defect at 360 in FR or CA" (stop); (E) FR/CA P4 (b) at 360 on players/compare/match-search (V-VR-07 class; FR and CA 390 rows were
already LOW at V5) and FR P1a/P1c r3 at 360 (as at 390 since V5b; r3 not deciding). **Run stopped for the main session** after
M5 with servers stopped; workspaces at `20261213T0925Z` and the kit kept; 859 tagged rows = ledger, not deleted (M6 not run).

#### 15.13h Owner's decisions on the M5 stop (14 Dec 2026, verbatim), readings, and the Y' design

The main session asked two questions; the owner chose (option text as put to the owner):

> **(1)** Stats Desk columns wider than the window beside the pin (F-M45-003 (A), and (E) FR/CA P4 (b) at 360): **"Reachable = pass,
> LOW (Recommended)"**. "Apply the V-VR-07 standard: every part reachable and clickable passes; record each over-wide table as LOW,
> per design and width, with its measurements. No more CSS."
> **(2)** Club Archive `match-16726-bv-full` St Kilda squad window 119.4 px at 360 (F-M45-001, (D)): **"Accept LOW, track
> (Recommended)"**. "Record it as LOW (0.6px under a guideline, content reachable) and attach it to the deferred Club Archive
> pinned-column follow-up (O-2), so it is fixed with the other Club Archive pinned-column work."

**Readings (main session, 14 Dec 2026; readings, not owner wording).** (B) F-M45-002 is fixed now within O-1 (a square is a cell the
user acts on; decision 1 does not cover squares): Stats Desk-scoped CSS in the `<= 760` block; acceptance: every last-column square
wholly visible beside the pin at max scroll and hit-testable, 360/390, light/dark, on the empty-axis, long-row and solved boards. (C)
board `bgEqual`: a probe artefact gets a recorded probe correction with evidence; a real mismatch a Stats Desk-scoped fix (beyond the
O-1 block: stop). Decision 1 amends 15.13's column acceptance to V-VR-07: every column has every part visible and hit-testable at
some scroll position; each over-wide table is recorded LOW with measurements per design/width/scheme; P9 `columns` and P4 (b) report
against that standard; no other check is weakened; FR P1a/P1c r3 at 360 stays as recorded since 13 Dec (not deciding). Decision 2:
(D) is LOW, attached to the O-2 deferral issue with its measurement; the spec's 120 px rule for that one region at 360 is a known LOW
exception tied to that issue (no threshold change in code). Y' reopens capture (R13-388-01): targeted `afldb-reviewer` check of the
delta, workstation gates, then M2-M13 again from M2 at Y'.

**Orchestrator findings (14 Dec 2026).** (B) root cause: the 227 px element is the square's note `span.ds-p5-sq-note` ("the column
question matches any player here", 12 px). `td.ds-p5-sq { white-space: normal }` (`stats-desk.css:2637-2641`, specificity 0,5,1)
loses to `.ds-page .ds-table td { white-space: nowrap }` (`:1431-1438`, 0,6,1), so the note never wraps and the O-1 rule's
`overflow-wrap: anywhere` (`:2810-2812`) has no effect; the column is 247 px (note 227 + 2 x 10 padding), not the 144 px the O-1
comment assumes. Fix: `white-space: normal` added to that O-1 board-square rule (inside `@media (max-width: 760px)`, the existing
selector), so the square column is its 9rem floor at 760 and narrower; 761 and wider unchanged. (C) classification: **probe
artefact.** In all 26 failing P9 states (`m4-probe-results.sdY.json`) exactly one row fails, body row 0, pinned = `--bg` (255,255,255 /
14,21,18) and next = `--bg-hover` (230,239,233 = `#e6efe9` / 31,43,37 = `#1f2b25`): the next unpinned cell is the OPEN square, tinted
by design (`td.ds-p5-sq[data-ds-open]`, `:2653-2656`; Classic opens the first solved square by default, `src/app/grid-solver/page.tsx:127-142`).
Correction (kit only): P9's colour pair skips a `[data-ds-open]` cell and compares with the next unpinned square (the open-square pair is
recorded beside it). Probe standard (decision 1): P9 `columns` PASSES when each sampled column is wholly visible at some state, or, if
wider than the window, lies wholly in the reachable band (`pinRight <= left`, `right <= regionRight + max`) and is hit-testable;
over-wide columns are listed (`overWide`: index, width, window) and recorded LOW. P4 (b) the same (`overWide` list; (b) FAILS only on
an over-wide column outside the reachable band; hit-testing stays in (f)).

**Targeted check (R18-388-01..07; returns `115` brief, `116` review): PASS-WITH-MED, 0 CRIT, 0 HIGH, 2 MED, 3 LOW, 2 INFO.**
R18-388-01 (MED, taken, the minimum alternative, pre-declared before M4): P4 (c) is unchanged; the audit records `rightOk` (every
last-column cell's right edge within the region at max) and `cLow = lastOverWide && rightOk`; a (c) FAIL with `cLow` is the decision-1
LOW class and non-stopping; any other (c) FAIL stops. R18-388-02 (MED, taken): P4 and P9 lines print `LOW-overWide=[...]` (and P4
`cFails=[... cLow|cSTOP ...]`); P9 records every head column wider than the window (`overWideAll`; one outside the reachable band
FAILS `columns`) and flags `wide` so a sampling straddle is listed apart from a true over-wide column. R18-388-05 (LOW, taken): the
skip matches `td.ds-p5-sq[data-ds-open]` only. R18-388-03 (LOW): P4 (b) is now a record, not a discriminator; hit-testing stays in
(f) and P9 `columns`. R18-388-04 (LOW): an SD square link that wraps to two lines and fails r3 at its box centre is read as the
recorded FR r3 method limit (P8 per-line hits decide), declared now. R18-388-06 (INFO, visual declaration): affected states
`grid-empty-axis` (and every SD board) at 360/390/760, light and dark; at 760 the empty-axis board stops scrolling, its rows grow
(two-line note); 761 and wider unchanged. R18-388-07 (INFO): FR/CA evidence stays labelled build Y `45a026e4`; the FR/CA P4 re-read
is labelled "amended probe on Y builds".
