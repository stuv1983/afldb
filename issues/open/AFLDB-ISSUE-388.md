# AFLDB-ISSUE-388 — Admin-selectable site designs: Footy Record, Stats Desk, Club Archive

**Status:** Open · Low (enhancement) · Frontend / design · opened 8 December 2026.
**Plan state:** PROPOSED. Owner decisions D-388-1 to D-388-5 approved (8 Dec, §6). Not yet reviewed by `afldb-reviewer`. Nothing implemented.

## 1. Request and decisions

Owner request (8 Dec 2026): "add all to site and allow admin to set what ui is used", following the
design exercise on the canvas <https://claude.ai/artifact/FWvXisAJRUc85LaboHttxn> (three directions,
16 boards, comparison board; Stats Desk recommended there).

Owner answers (8 Dec 2026, same session):

| Question | Answer |
|---|---|
| How much of the site each design changes | **Every public page** |
| Relationship to today's Theme (5 presets) and Layout (Classic/Sidebar) settings | **New "Site design" switch**: Classic (today's site, still governed by Theme and Layout), Footy Record, Stats Desk, Club Archive. Default Classic. |
| Preview | **Yes, admin-only preview** before switching the live site |

## 2. Current state (verified 8 Dec 2026, read-only)

- `src/lib/site-settings.ts:591-633`: `SiteTheme` (classic, modern, editorial, data-dense, minimal) and
  `SiteLayout` (classic, sidebar) with `SITE_THEMES` / `SITE_LAYOUTS`, parsers and defaults.
- `src/db/queries/site-settings.ts`: one `site_settings` read per request (`getSiteSettings`, React
  `cache`), `getSiteTheme` / `getSiteLayout` swallow failures to defaults.
- `src/app/layout.tsx`: sets `data-site-theme` / `data-site-layout` on `<html>`; the sidebar layout
  moves `PrimaryNav` beside `<main>` (ISSUE-173 landmark rules: `<main id="main">` wraps only page
  content; nav is a sibling, never a child).
- `src/app/admin/settings/actions.ts:92-138`: saves both keys and calls `revalidatePath('/', 'layout')`.
- `site_settings` values are free key/value rows; no migration found constraining theme/layout values.
- 22 public routes export `revalidate` (ISR). Fonts are self-hosted with `next/font` because the CSP
  allows `font-src 'self'` only.
- Grid Solver (`src/app/grid-solver/page.tsx`) is gated by `requireAudience` and is not in the public
  nav (`src/lib/site-nav-model.ts`).
- Next 16 Draft Mode (`node_modules/next/dist/docs/01-app/02-guides/draft-mode.md`): requests carrying
  the bypass cookie skip the ISR response cache; other visitors keep cached pages.

## 3. Architecture (binding for implementation)

1. **Setting.** `SiteDesign = 'classic' | 'footy-record' | 'stats-desk' | 'club-archive'`,
   `SITE_DESIGNS`, `DEFAULT_SITE_DESIGN = 'classic'`, `parseSiteDesign`, new `SETTING_KEYS.frontendDesign`
   in `src/lib/site-settings.ts`; `getSiteDesign()` in `src/db/queries/site-settings.ts` with the same
   swallow-to-default shape. Admin control in `/admin/settings` beside Theme and Layout; when a
   non-Classic design is selected, the form states that Theme and Layout do not apply.
2. **Classic is untouched.** With `classic` selected the rendered markup of every route is identical to
   today's (a snapshot test pins the root layout and two representative pages).
3. **One fetch, three presentations.** Each page keeps its existing data loading and hands the same
   typed data to `Classic…`, `FootyRecord…`, `StatsDesk…` or `ClubArchive…` presentational components.
   Queries, SQL and data semantics do not change.
4. **Effective design.** `getEffectiveSiteDesign()` returns the live setting, unless Draft Mode is
   enabled AND the request carries a valid admin session AND a preview-design cookie, in which case it
   returns the previewed design. Cookies are read only inside the Draft Mode branch, so ordinary
   requests stay static/ISR. **Must be proven** in phase 1 by the build's route table (no public route
   changes from static/ISR to dynamic) and a DEV check that a second worker still answers `HIT`.
5. **Preview controls.** Admin-only POST route handlers enable/disable Draft Mode and set/clear the
   preview cookie (`httpOnly`, `sameSite=lax`, `secure`, admin-session-bound). A preview banner with
   an exit button renders whenever preview is active.
6. **Shells.** The root layout renders one of four shells; each keeps the ISSUE-173 landmark rules and
   the skip link. Navigation items come from `src/lib/site-nav-model.ts`, never a second hand-written
   list. Footy Record: masthead, section bar, mobile menu. Stats Desk: tool bar (Search, Compare, Grid
   Solver), left rail, bottom tabs, compare tray. Club Archive: archive nav, breadcrumbs, Tools drawer.
7. **Styling.** `src/styles/designs/<design>.css`, scoped under `html[data-site-design="…"]`. New fonts
   (Barlow Condensed, Barlow, Source Serif 4, Libre Caslon Text, Libre Franklin, Courier Prime) via
   `next/font/google` with `preload: false` except for the active design's.
8. **Shared primitives** (unit-tested, used by all three designs): `StatValue` (null renders "n/r"
   with "not recorded" for assistive tech; 0 renders 0), `ClubIdentity` (historical club name, era
   years, lettered tag; never colour alone), `RoundLabel` (wraps `aflDbRoundAside` in
   `src/lib/format.ts`), `StatGroupSwitcher`, `PinnedColumnTable`, `SeasonCards`, `LineageStrip`.
9. **Invalidation.** Saving a new design calls `revalidatePath('/', 'layout')` as today. On a
   multi-worker host that refreshes the acting worker only (ISSUE-376, ISSUE-357 pattern), so other
   workers can serve the old design until they revalidate or restart. Phase 1 documents this in the
   admin form and in the operating note; a fan-out is out of scope (D-388-5, approved 8 Dec).

## 4. Phases (each its own branch, PR, review and DEV deploy)

| Phase | Scope | Exit criteria |
|---|---|---|
| P0 | Records: this plan, ledger entry, index row | Plan reviewed by `afldb-reviewer`; no CRIT/HIGH open |
| P1 | Setting, admin control, effective-design resolver, preview handlers and banner, fonts, three shells, design CSS tokens, shared primitives | Classic snapshot unchanged; route table unchanged; preview visible to an admin only; unit tests for parsers, resolver and primitives |
| P2 | Home, player profile (`/players/[slug]`, `/players/[slug]/matches`), draft (`/draft`) | Journey search → profile → draft works in all three designs; mobile season-table behaviour per design |
| P3 | Seasons, clubs (Club Archive club/era hub), venues, coaches | Club lineage shown on club pages; historical names preserved |
| P4 | Records (all categories incl. first-kick-goal, after-the-siren, family, father-son, coaches), awards, Brownlow, Hall of Fame, honour teams | Round asides and n/r rendering consistent |
| P5 | Search, advanced search, players list and compare, match pages, venue matches, Grid Solver page (audience gate unchanged) | NL search output unchanged (presentation only) |
| P6 | AFLW routes, about, privacy, beta pages, not-found and error pages | Every public route has all three presentations |

Admin routes (`/admin/**`) stay in their own shell and are out of scope.

## 5. Verification per phase (user-executed, §9)

- Focused Vitest in the closest existing suites (§10), plus a new `tests/site-design.test.ts` only for
  the setting/resolver if no existing suite fits.
- `npm run typecheck`; `npm run build` at the end of each phase (the route table check in P1).
- Visual evidence at 1440 and 390 px for every changed route in every design, captured with the
  repository's Playwright on streamanator; otherwise `VISUAL: UNVERIFIED` (Visual Evidence Mandate).
- DEV deploy (`deploy/sync-dev.ps1`) and smoke with the setting switched through all four values.

## 6. Owner decisions

**8 Dec 2026, owner decision (verbatim): "approve all recommended decisions D-388-1 to D-388-5".**
In force: D-388-1 (a) light only for the three new designs, theme toggle hidden while one is active;
D-388-2 Grid Solver entry shown only to audiences that can open it today; D-388-3 photo slots hidden
on the live site until a sourced, licensed image exists; D-388-4 compare tray for players only, linking
to `/players/compare`; D-388-5 accept per-worker effect, with a restart after switching designs (state
this in the admin form). The options as first proposed follow.

- **D-388-1 Dark mode.** The designs were drawn light only. Options: (a) light only for the three new
  designs, toggle hidden; (b) design dark variants in P1; (c) follow Classic's dark tokens. Recommended (a) first, (b) later.
- **D-388-2 Grid Solver in navigation.** Show the entry only to audiences that can open it today
  (recommended), or change its audience (separate decision).
- **D-388-3 Photographs.** Footy Record and Club Archive photo slots stay hidden on the live site until a
  sourced, licensed image exists (recommended); no placeholders in production.
- **D-388-4 Compare tray (Stats Desk).** Players only, linking to the existing `/players/compare`
  (recommended); clubs and seasons would be a separate issue.
- **D-388-5 Multi-worker switch.** Accept "takes effect per worker" with a restart after switching
  (recommended for now), or add a fan-out like `src/lib/admin/award-season-fanout.ts`.

## 7. Risks

- Scope: every public page × three designs triples presentational code to maintain. Mitigated by the
  shared primitives and by keeping data loading single.
- Static rendering regression if the resolver reads cookies outside Draft Mode (guarded by the P1
  route-table check).
- Mixed designs across workers after a live switch (section 3.9).
- Font payload: six new families; only the active design's fonts preload.

## 8. Execution model

T3 (multi-module). Per CLAUDE.md §15, a plan of five or more steps is executed by
`afldb-orchestrator`, whose first act is an `afldb-reviewer` review of this plan. Work happens in a
dedicated worktree created by the operator:

```text
npm run worktree:bootstrap -- --issue 388 --branch claude/issue-388-site-designs
npm run preflight -- --mode implementation --issue 388
```
