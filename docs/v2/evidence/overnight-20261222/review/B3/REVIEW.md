# B3 review: site-design component trees and styles in the CAND-M release delta

Reviewer B3, 22 Dec 2026. Read-only. No repository edits, no commits, no production or DEV contact.

## 1. Reviewed revisions

- Production base: `7d92042f`. Candidate: CAND-M `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` (confirmed as HEAD of
  `D:\dev\afldb-on-candm`).
- Delta reviewed: `git diff 7d92042f..3439bb3f -- src/components/site-design src/styles`:
  301 files, 45,031 insertions; 300 added, 1 modified (`src/styles/globals.css`).

## 2. Scope

`src/components/site-design/{footy-record,stats-desk,club-archive,pages,primitives}/**`, the four top-level
`src/components/site-design/*.ts(x)` files, and `src/styles/**` (three design stylesheets, `frame.css`,
`classic-font-fallbacks.css`, and the `globals.css` diff).

Out of scope and only read to verify a suspected defect: `src/app/**` page branches, `src/lib/**`, `src/db/queries/**`,
shared Classic components (B2), `tests/**` (B1).

## 3. Coverage statement

| Disposition | Files | What it means |
|---|---|---|
| Deep-read | 36 | Read in full at `3439bb3f` |
| Deep-read (partial) + swept | 18 | The data- or security-relevant part read; the rest pattern-swept |
| Swept | 203 | Pattern sweeps only (list below); not read line by line |
| Swept, uniform dispatchers | 44 | 15-20 line `switch (props.design)` files; 5 of the 49 read in full |
| Not inspected | 0 | Every file in the partition was covered by at least the sweeps |

Per-file dispositions are in `MATRIX.csv`. I do not claim line-by-line review of the 203 swept presentation files
(about 28,000 lines) or of the three design stylesheets (about 11,000 lines).

Sweeps run across the whole partition:

1. Unsafe HTML sinks: `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`,
   `eval`, `new Function`. Zero hits. JSON-LD goes only through the shared `JsonLd` component, whose `jsonLdHtml`
   escapes `<` (`src/lib/structured-data.ts:36`).
2. Navigation sinks: `window.location`, `location.assign/replace`, `router.push/replace`, `useRouter`, `redirect(`.
   Zero hits. No open-redirect surface exists in the partition.
3. Every `href` built by template or concatenation (41 sites) and every `href={identifier}` not from a path helper
   (27 sites). All are site-relative paths built from numeric ids, years, slugs, or page-built strings; the one
   `encodeURIComponent` case (AFLW venue filter) is encoded. Each was compared with the Classic page where Classic has
   the same link (`club1=`, `g=<boardToken>`, `compare?a=`, `aflw/players?sort=`): identical forms.
4. Client components (`'use client'`): 9 files, all read in full. They receive only nav items, a numeric player id and
   a display name. None imports a query module or a server-only module.
5. Value (non-type) imports from `@/db/**`: 5 files (finding B3-003). Every other `@/db` import is `import type`.
6. NULL-to-zero coercions: `?? 0`, `|| 0`, `Number(`, `parseInt`, `parseFloat`, `toFixed`, `Math.round`, `.reduce(`,
   arithmetic on statistic fields, template literals interpolating nullable-looking fields (97 sites). All hits are
   sort keys, counts of rows, or fields typed non-null in the query row type and printed the same way by Classic.
7. Brownlow figures routed through the generic statistic component. Zero: every Brownlow cell uses `formatBrownlow`,
   `formatNumber` or `formatStat` as plain text, matching Classic.
8. Player and coach links not built from the stable id. Zero: all `playerPath` calls take `(slug, id)`; coach links
   use `coachProfilePath({ slug, coachId })` as Classic does. The only name-based link is the "Michael Tuck" example
   chip, which Classic also has (`src/app/page.tsx:203`).
9. Hard-coded Grid Solver or staff links. None outside the audience-filtered `toolNavFor`, except B3-001.
10. Form controls, interactive roles, `tabIndex`, `autoFocus`, focus handling.
11. Stylesheets: `url(`, `@import`, `@font-face`, external URLs, `outline: none`, fixed positioning, and a selector
    scan confirming every rule in the three design files and `frame.css` is scoped under
    `.site-design.ds-root[...]` or `body:has(> .site-design.ds-root[...])`. No `url()`, no external load, no
    unscoped selector.
12. All 49 route pages that dispatch to a design: the position of the design branch against every `await`, gate,
    `notFound` and `redirect` in the file.

Not done: no build, no browser run, no test execution. Statements about runtime behaviour are from reading code.

## 4. Findings

No CRIT, HIGH or MED findings.

| Severity | Count |
|---|---|
| CRIT | 0 |
| HIGH | 0 |
| MED | 0 |
| LOW | 2 |
| INFO | 8 |

None of the ten findings blocks the CAND-M release and none requires a replacement candidate. Eight of them can only
occur when a non-Classic design is the effective design, which is not the state this release ships.

### LOW

**B3-001 (LOW): Club Archive section trail names the Grid Solver without the audience filter**

- Where: `src/components/site-design/club-archive/nav.ts:74` (`sectionTrail` spreads the unfiltered `TOOL_NAV`), rendered
  by `src/components/site-design/club-archive/Trail.tsx:17-19`, mounted with no props at
  `src/components/site-design/club-archive/Shell.tsx:29`. The header beside it is correctly given
  `toolNavFor(input.gridAudience)`.
- Defect: every other Grid Solver link in the three designs is filtered by audience. The trail is not.
- Failure scenario: Club Archive is the live design and the Grid Solver audience is not `public`. A visitor requests a
  path under `/grid-solver/` that has no route, or a signed-in staff user below the required role requests
  `/grid-solver` (`requireAudience` calls `notFound()`, `src/lib/auth/audience.ts:36`). The not-found page renders
  inside the layout, and the trail prints "Home > Grid Solver" with a link to `/grid-solver`. The feature's name and
  path are disclosed; no data is.
- Not verified in a browser. A signed-out visitor to `/grid-solver` itself is redirected before any HTML is sent.
- On production today: no (file is new). Introduced by the delta. Design-only: unreachable while Classic is live.
- Blocks CAND-M: no. Replacement candidate needed: no.
- Fix: give `ClubArchiveTrail` a `tools: NavItem[]` prop from `toolNavFor(input.gridAudience)` and have `sectionTrail`
  take the tool list as an argument instead of importing `TOOL_NAV`. Extend the existing nav test in
  `tests/site-design*.test.ts` with an `omit` audience case.

**B3-002 (LOW): design menus are non-modal panels that stay open when keyboard focus leaves them**

- Where: `src/components/site-design/stats-desk/BottomChrome.tsx:113-185` (More panel),
  `src/components/site-design/club-archive/Header.tsx:119` (Tools drawer),
  `src/components/site-design/footy-record/FootyRecordHeader.tsx:147-155` (phone menu).
- Defect: Escape closes each panel and returns focus, so none is a keyboard trap. But Tab past the last link leaves
  the panel open. The Stats Desk More panel is fixed to the viewport, so focus can then sit on page content behind
  it. The Club Archive drawer and the Footy Record phone menu also have no close on an outside pointer press; the
  Stats Desk panel and Footy Record's desktop "More" do.
- Failure scenario: a keyboard or switch user on a phone-width Stats Desk page opens More, tabs through it, and
  continues into content hidden under the still-open panel (WCAG 2.2 SC 2.4.11 Focus Not Obscured).
- Not verified in a browser; the P6 focus work (F-002) covered pinned cells and the bottom bar, not open panels.
- On production today: no. Design-only. Blocks CAND-M: no. Replacement candidate needed: no.
- Fix: close the panel on `focusout` when `relatedTarget` is outside the panel and its toggle (the pattern Footy
  Record's desktop More already uses at `FootyRecordHeader.tsx:201-204`), and add the outside-press close to the
  other two.

### INFO

**B3-003 (INFO): five design components run a club-list read that the Classic page does not**

- Where: `src/components/site-design/primitives/ClubIdentity.tsx:44-48`,
  `club-archive/pages/ClubHub.tsx:80`, `footy-record/pages/ClubHub.tsx:74`, `stats-desk/pages/ClubHub.tsx:67`,
  `club-archive/pages/DraftYear.tsx:83`.
- The prop contract says "a presentation runs no query" (`src/components/site-design/pages/types.ts:83-88`). These
  five call `getAllClubsCached`, `getClubIdBySlugMap` or `getClubIdentityMap` (`src/db/queries/clubs.ts:98-142`), all
  React `cache()` wrappers over one `listClubs()` read per request. The data is the public club list, resolved by
  stable id or slug, never by name. This is the only query divergence from Classic I found: one extra read of public
  data per request on those pages. No restricted field is involved.
- No action needed for the release. The contract comment should say "no query except the cached club list".

**B3-004 (INFO): design stylesheets are imported from the root layout's module graph**

- `src/app/layout.tsx:9` imports `shells.tsx`, which imports `frame.css` and the three shells, each importing its own
  stylesheet. Source sizes: club-archive 155,583 bytes, footy-record 153,956, stats-desk 180,062, frame 4,889.
- The ISSUE-388 record declares added stylesheet bytes on Classic routes as accepted difference 3.6 (1), with
  per-phase measurements (for example "+25,075 decoded / +1,693 transferred" in `issues/closed/AFLDB-ISSUE-388.md`).
  I did not build, so I cannot say what a Classic route transfers at `3439bb3f` against `7d92042f` in total.
- Suggested check for the validation stream: total CSS transferred by a Classic page on the CAND-M build against
  production. Not a blocker; the rules are inert without the design wrapper (scope scan, sweep 11).

**B3-005 (INFO): every design table adds a tab stop**

- `src/components/site-design/primitives/DsStatTable.tsx:162-168` and about 20 sibling wrappers render
  `role="region" tabIndex={0}` on every table's scroll container whether or not it overflows. A club hub has more than
  a dozen tables, so a keyboard user gets that many extra stops and named regions. This is the standard pattern for
  scrollable regions and conforms; it is a usability cost, not a defect. Design-only.

**B3-006 (INFO): the Privacy text exists in four copies, and Stats Desk's browser storage is not in it**

- `src/app/privacy/page.tsx` plus one `Privacy.tsx` per design carry the same text by hand. A later edit to one must
  be mirrored in the others.
- Stats Desk writes `localStorage['afldb-compare']` (up to two numeric player ids; never sent to the server,
  `stats-desk/compare-store.ts:63-72`). The Privacy page inventories cookies only. Production Classic already uses
  unlisted local storage for the theme, so this is the same class, not a new one. Worth a sentence if Stats Desk is
  ever activated.

**B3-007 (INFO): first-kick-goal source link is a database URL with no scheme check**

- `club-archive/pages/FirstKickGoal.tsx:93`, `footy-record/pages/FirstKickGoal.tsx:255`,
  `stats-desk/pages/FirstKickGoal.tsx:151` render `<a href={provenance.url}>`. Classic does the same on production
  today (`7d92042f:src/app/records/first-kick-goal/page.tsx:353`). The value comes from the import source record, and
  React 19 refuses `javascript:` URLs. Parity with production; no new exposure.

**B3-008 (INFO): React keys built from a player name**

- `club-archive/pages/club-hub-tables.tsx:290`, `footy-record/pages/ClubLists.tsx:137`,
  `stats-desk/pages/sd-club-parts.tsx:325` key best-and-fairest rows by `${season}-${playerName}`. Two same-named
  winners in one season would collide. Keys only: no link or identity decision uses the name.

**B3-009 (INFO): "Add to compare" explains its replace rule only through `aria-description`**

- `stats-desk/AddToCompare.tsx:39`. Screen-reader support for `aria-description` is uneven, and sighted users get no
  visible statement that a third player replaces the older one. Design-only.

**B3-010 (INFO): keyboard focus within one second of a pointer press is not revealed**

- `primitives/PinnedFocusReveal.tsx:56-69`. A Tab pressed within 1,000 ms of a click is treated as pointer focus and
  is not scrolled clear of a pinned column. This was a deliberate choice in the P6 F-002 follow-up (commit
  `ac35f473`). It also applies to Classic `/players` on production after this release, through
  `PLAYERS_PIN_FOCUS_SCOPE`. Recorded so the trade-off is visible, not as a defect.

## 5. Checks that passed (the brief's focus list)

- Unsafe HTML: none in the partition.
- URL construction and open redirects: no redirect or navigation sink; all links site-relative from ids and slugs.
- Client and server data leakage: the nine client components take nav items, one player id and one name. No query
  module reaches a client bundle from this partition.
- Restricted data: the Grid Solver gate (`requireAudience`) and the search page's `canReachGridSolver` decision both
  run before the design branch (`src/app/grid-solver/page.tsx:156`, `src/app/search/page.tsx:50-58, 87`), so a design
  receives only what Classic would show. `UnmatchedPlayer` is Classic's own component, still super-admin-only.
- Query divergence: in all 49 dispatching pages the design branch sits after the page's last data call. The only
  `await` after a branch is `src/app/players/compare/page.tsx:157`, which precedes its own comparison-state branch at
  line 194. The one divergence is B3-003.
- NULL versus zero: `StatValue` and `FormattedStatValue` decide "not recorded" on `=== null || === undefined` only
  (`primitives/StatValue.tsx:38, 71`); `formatStat`, `formatNumber`, `formatPercentage`, `formatAttendance` return the
  dash for null. No call site converts a nullable statistic to a number first. Quarter scores test
  `period.points !== null` exactly as Classic does. Win rate, crowd, ladder rank and percentage keep null distinct
  from zero. Empty top-five boards for seasons where a statistic was never collected are suppressed in all three
  designs, as in Classic.
- Identity: clubs by stable id or slug through `ClubIdentity`; lineage from `buildClubLineage` on ids; eras grouped by
  each row's own `identitySlug`, never by year range (`club-archive/pages/club-eras.tsx:29-44`).
- In-progress season notices, partial-disposals notice, debut note and Brownlow status notes are present in all three
  designs wherever Classic has them.
- Accessibility basics: every search input and form control has a label; skip link first in each shell; Escape closes
  every disclosure and restores focus; no `outline: none`.

## 6. Classic-facing changes in this partition

These are the parts of the partition that run on production while Classic is live:

1. `src/styles/globals.css` (+155 lines): `/players` pinned first column at 1023px and below (ISSUE-396);
   `.sort-control:focus-visible` ring; root `scroll-padding-top` on pages with the Classic header, with the two
   existing `scroll-margin-top` rules zeroed under the same `:has()` selector so anchors land where they did
   (ISSUE-406); `scroll-padding-bottom` above the mobile tab bar; `.grid-solver-field` (ISSUE-403); SearchBox
   stacking at 430px and below and placeholder ellipsis (ISSUE-396); preview banner styles (Draft Mode only).
   I checked that the padding rule and the margin-zeroing rule share one selector condition, so a browser without
   `:has()` drops both and keeps today's behaviour, and that no other `scroll-margin-top` rule exists that would now
   be doubled. No defect found. These were visually reviewed under their own issues.
2. `src/styles/classic-font-fallbacks.css` (new, ISSUE-391): three fallback `@font-face` blocks. Values not
   independently verified against a build.
3. `usePinnedFocusReveal` with `PLAYERS_PIN_FOCUS_SCOPE` (B3-010): two document listeners on `/players`.
4. Design CSS and header code in the shared layout assets (B3-004; accepted difference 3.6 (1) and DECL-01).

## 7. Previously known findings confirmed addressed

- P2-F001 (table note clipped with the scrolling table): note is a `figcaption` outside the scroll region
  (`DsStatTable.tsx:96-104`).
- R7-388-04 (Brownlow figures must not use the statistic component): confirmed by sweep 7.
- ISSUE-398 (header search loses AFLW scope on `/search`): `SearchPageHeaderSearch` reads `scope` on `/search` only
  (`header-search-scope.tsx:25`), used by all three headers.
- ISSUE-403 (compare tray on AFLW pages): hidden under `/aflw` without clearing the selection (`CompareTray.tsx:54`).
- P6 F-002 (focus under pinned cells and the bottom bar): `PinnedFocusReveal.tsx`, plus the no-script root padding in
  `globals.css`.
- ISSUE-406 double-offset risk: handled by zeroing the margins under the same selector.

## 8. Accepted limitations (owner references)

- Design CSS and layout script bytes on Classic routes: plan 3.6 (1), DECL-01
  (`issues/closed/AFLDB-ISSUE-388-evidence/p6/DISPOSITIONS-20261217.md`, owner decision 5).
- Compare tray shows "Player #id", not names: D-388-4.
- Home pages use a fixed short placeholder, not the admin-configured placeholders: P2-F8.
- Match section reorder not offered in designs: P5-I-8.
- Club Archive "Eras" nav item omitted: P1b plan I-5.

## 9. Release blockers

None from this partition.

## 10. Readiness verdict: READY

Reasons:

- No CRIT, HIGH or MED finding. The two LOW findings are reachable only when a non-Classic design is live.
- The design presentations receive the Classic page's already-loaded data after every gate; I found no path by which
  a design shows data Classic hides, no unsafe HTML sink, no redirect sink, and no NULL-to-zero conversion.
- The Classic-facing changes are small, scoped CSS and one focus hook, each tied to a closed issue.

Limits on this verdict: it rests on full reads of 36 files, partial reads of 18, and pattern sweeps of the other 247.
It covers code only; I ran no build, test or browser. If a design is ever activated on production, B3-001 and B3-002
should be fixed first on a separate branch; neither needs a replacement CAND-M.
