<!-- DOC | Execution plan for AFLDB-ISSUE-388 phase P6 AFLW, about, privacy, not-found, error and design switches -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P6 execution plan (rev 46, 19 Dec 2026)

**Rev 46 (19 Dec 2026): P6 COMPLETE.** E1-E12, R1-R5 and LA1-LA6 met (`p6/READINESS-COMMON-20261219.md` section 7); independent closure PASS-WITH-FLAGS, flags dispositioned; owner final-closure decisions verbatim in `p6/OWNER-DECISIONS-20261219-CLOSURE.md`. Process rule added for every later phase: before removing a workspace, build, server, kit or backup, confirm that every worker or background job that may read it has finished, and log that check beside the removal.

**Rev 45 (owner authorisation of 19 Dec 2026, `p6/OWNER-DECISIONS-20261219-COMPLETION.md`):** RA-01 (FR/CA cue covers), RA-02
(tests), F-002 (keyboard focus clears pinned cells and fixed bars) and the three readiness flags applied; the P6 exit criterion
for the live switch amended to Option A (LA1-LA6, amended LA6) in sections 2 and 5; the mandatory future condition recorded.
Packets `p6/READINESS-{COMMON,FOOTY-RECORD,STATS-DESK,CLUB-ARCHIVE}-20261219.md`.

**Rev 41 (owner decisions of 17 Dec 2026 on the S7 checkpoint):** section 16 adds the approved P1-P5 remediation (ten design-scoped items) and
ISSUE-398 (competition-aware header search); it extends rule 8.2 and section 3 item 6 for those items only. Gate A = A1; gate R withheld.

**Rev 40 (owner decisions of 15 Dec 2026 at the S2 entry, verbatim in
`issues/open/AFLDB-ISSUE-388-evidence/p6/OWNER-DECISIONS-20261215.md`, binding over this file):** OD-1 answered option (c)
(section 9.5; ISSUE-398 decided in every readiness packet, 9.1); OD-2 answered (a) and (b) (E6 amended, rule 8.1 owner
ruling; ISSUE-399); P6-R-01 confirmed conditionally (standing check SC-1, section 3); preflight exception PX-1 (section 10).

**State: launch review PASS-WITH-MED (R22-388-01 to -23: 0 CRIT, 0 HIGH, 11 MED, 9 LOW, 3 INFO), every MED applied in the
body (section 15). Verification pass (15 Dec): 10 of 11 MED RESOLVED, R22-388-10 residual (ledger rows) closed in the
planning commit by the reviewer's acceptance check; no new CRIT/HIGH/MED; LOW -24/-25 and INFO -26 applied. Launch review PASS.**
**Owner point OD-1 (section 9.5) answered 15 Dec 2026 (option (c)); S2 started.** Owner launch
instructions (15 Dec 2026, verbatim, binding over this file): `issues/open/AFLDB-ISSUE-388-evidence/p6/OWNER-LAUNCH-20261215.md`.
Contract: `issues/open/AFLDB-ISSUE-388.md` section 4 row P6, sections 3.2-3.10, 5.1-5.8, 6, 6a-6, 7j. Templates and binding
lessons: P2 plan sections 1, 3, 4, 12 (rulings I-1..I-16: early-return page branches, Classic JSX untouched, parity harness,
prop contract); P3 plan sections 8-9; P4 plan sections 10, 15; P5 plan sections 3, 9, 10 and amendments 15.1-15.13u.
Branch `claude/issue-388-p6` from `main` `1d819a91`. **Base fact (verified 15 Dec):** `git diff --stat 574948f8 1d819a91 --
src tests deploy tools next.config.ts package.json package-lock.json` is empty, so the code equals the DEV release
`574948f840c4-758OdT0rsI-9Lkq81Mgil`. **DEV fact (read-only, 15 Dec 2026):** `release.mjs status --expect
574948f840c4-758OdT0rsI-9Lkq81Mgil` STATUS PASS, design `classic (source env)`, previous `216000d47d6c-59UkLIDVmf1GHklNhqtij`,
health 200; live checkout `574948f8` on `dev-v2-main`; no `/mnt/ssd/afldb-i388-*`; retained backup
`/home/arm/backups/afldb-i388-p5-dev-20261214T073613Z/` present. Admin 21 not yet read (S0b census). Tier T3.

## 0. Scope

- **Twelve page routes, three designs each** (Footy Record FR, Stats Desk SD, Club Archive CA): `/aflw` and its nine
  children, `/about`, `/privacy`. **Two boundary files, CSS only:** `src/app/not-found.tsx`, `src/app/error.tsx`.
- **Then per design:** the readiness switch (3.3) and the DEV live switch (5.7), each only after its own explicit owner
  approval (section 9). Six approvals in total; none is folded into the deploy authority.
- **Section 4 exit:** coverage manifest complete; `/beta` stays Classic; live path proven on all DEV workers. **Amended 19 Dec
  2026 (owner, Option A, `p6/OWNER-DECISIONS-20261219-COMPLETION.md`):** "Classic proven on all DEV workers (LA5) and each
  design's live path proven on loopback DEV-host builds (LA2)"; L1-L3 are replaced by LA1-LA6 for P6 (section 5).
- **Out of scope:** `src/search/**`, `src/db/**` (queries incl. `aflw.ts`, migrations), `tools/` importers (`tools/aflw/`,
  `tools/migration/`), data, middleware, `src/lib/auth/**`, `requireAudience`, stored settings other than the approved
  live-switch selection, `src/app/layout.tsx`, `SiteFrame`, the design shells, `club-archive/nav.ts`, `frame.css`, Classic
  CSS, shared components (`SearchBox`, `TableFilters`, `CollapsibleTable`, `ReorderableSections`, `Breadcrumbs`,
  `Pagination`, `FilterErrors`), production, ISSUE-394..397, the P1-P4-at-360 follow-up (incl. SD Home -21 px, FR Home
  -8.11 px at 360), the footer "—" sentence (ISSUE-395), deletion of admin 21, disposal of the retained P5 backup.

## 1. Verified route inventory (code at `1d819a91`, 15 Dec 2026)

**AFLW: `/aflw` plus nine children, as the issue says.** No `layout.tsx`, `not-found.tsx`, `error.tsx`, `loading.tsx` or
`global-error.tsx` exists under `src/app/aflw/`, `about/` or `privacy/`. All twelve routes are in `SITE_DESIGN_COVERAGE`
(`src/lib/site-design-coverage.ts:28-39, :62`) with `[]`; no earlier phase covers any of them (P1b captured `/aflw`,
`/about`, `/privacy` only as Classic bodies in the design frame; the P1b `/privacy` frames are stale since ISSUE-389).

| Route [page id] | File (lines) | Rendering | Guards before the branch | Reused | DB reads |
|---|---|---|---|---|---|
| `/aflw` [`aflw-home`] | `aflw/page.tsx` (247) | **ISR 3600** (`:29`) | none | `SearchBox` (client, `scope="aflw"`, `placeholders={settings.searchPlaceholdersAflw}` `:197-198`) | `@/db/queries/aflw`, `getSiteSettings`; "From the vault" random (normaliser R5) |
| `/aflw/clubs` [`aflw-clubs`] | `aflw/clubs/page.tsx` (129) | `force-dynamic` | none | `TableFilters`, `FilterErrors`, `CollapsibleTable` | `listAflwClubs`, `listAflwSeasons` |
| `/aflw/clubs/[code]` [`aflw-club`] | `.../clubs/[code]/page.tsx` (260) | `force-dynamic` | `notFound()` x2 (`:60`, `:70`) | `Breadcrumbs` (JSON-LD), `ReorderableSections`, `TableFilters`, `FilterErrors`, `CollapsibleTable` | aflw |
| `/aflw/match-search` [`aflw-match-search`] | `.../match-search/page.tsx` (249) | `force-dynamic` | `redirectPastEnd` | `TableFilters`, `FilterErrors`, `Pagination`, `CollapsibleTable` | aflw |
| `/aflw/matches/[key]` [`aflw-match`] | `.../matches/[key]/page.tsx` (257) | `force-dynamic` | `notFound()` x2 (`:56`, `:65`) | `Breadcrumbs`, `ReorderableSections`, `CollapsibleTable` | aflw |
| `/aflw/players` [`aflw-players`] | `.../players/page.tsx` (210) | `force-dynamic` | `redirectPastEnd` | `TableFilters`, `FilterErrors`, `Pagination`, `CollapsibleTable` | aflw |
| `/aflw/players/[slug]` [`aflw-player`] | `.../players/[slug]/page.tsx` (422) | `force-dynamic` | `notFound()` x2 (`:80`, `:89`), `redirectPastEnd` | `Breadcrumbs`, `ReorderableSections`, `TableFilters`, `Pagination`, `CollapsibleTable` | aflw |
| `/aflw/seasons` [`aflw-seasons`] | `.../seasons/page.tsx` (143) | `force-dynamic` | none | `TableFilters`, `FilterErrors`, `CollapsibleTable` | aflw |
| `/aflw/seasons/[key]` [`aflw-season`] | `.../seasons/[key]/page.tsx` (340) | `force-dynamic` | `notFound()` x2 (`:69`, `:82`) | `Breadcrumbs`, `ReorderableSections`, `TableFilters`, `FilterErrors`, `CollapsibleTable` | aflw |
| `/aflw/venues` [`aflw-venues`] | `.../venues/page.tsx` (107) | `force-dynamic` | none | `TableFilters`, `FilterErrors`, `CollapsibleTable` | aflw |
| `/about` [`about`] | `about/page.tsx` (79) | static, metadata `pageMetadata` | none | `Breadcrumbs` (JSON-LD) | none |
| `/privacy` [`privacy`] | `privacy/page.tsx` (113) | static, metadata | none | `.table-wrap` cookie table, prose `td.wide` (3.6 (7)) | none |

**Boundaries.** `src/app/not-found.tsx` (31 lines, server component, static `metadata` noindex; `.empty`, `h1`, `p`,
`.empty-actions`, `.btn`) is prerendered once as `/_not-found` and rendered for every unmatched URL and every route-level
`notFound()`, inside the root layout's children, so inside `SiteFrame`'s public design frame on a design build (3.4).
`src/app/error.tsx` (61 lines, `'use client'`, `.empty`, `h1`, `.btn` reset button, `.btn-secondary` link, optional
`.empty-reference.mono` digest, a `PAGE_CRASH` beacon to `/api/health-event`) is the root segment's error boundary: it
wraps every page segment below the root layout (all twelve routes and every earlier route), renders inside the root
layout's children (so inside the design frame), and does **not** catch errors thrown by the root layout itself.
**There is no `global-error.tsx`**: a root-layout failure renders Next's built-in global error outside the root layout,
untouched by any design (the layout's reads fall back on failure by design, `layout.tsx:69-74`). P6 adds none.
**CSS-only boundary (precise):** both files stay byte-identical to base (SHA-256 pinned by test). Designs may only add
rules in their own `src/styles/designs/<design>.css`, rooted at the design wrapper (scope grammar of
`tests/site-design.test.ts`), written **only** as `<design prefix> .ds-main > .empty ...` (the boundary `div.empty` is the
direct child of `main#main.ds-main`; `.empty` and `.btn-secondary` also render inside the wrapper on P3 compare, P5 NL and FR
profile pages, R22-388-01). `empty-actions`, `empty-reference`, `mono`, `btn-secondary` join `SD_CLASSIC_CLASS_ALLOWLIST`, and
`empty` plus those four join `SD_CLASSIC_CLASS_REQUIRES` with `'.ds-main > .empty'` (both maps, `:910`, `:917-920`,
`:946-954`). E1-early asserts `main#main > .empty` on the stub builds' 404 and fault frames (R22-388-26); S1a asserts statically that no design page
root is itself `.empty`; S4a takes control frames pixel-equal to a `1d819a91` build of the same design: `/clubs/compare` and
`/coaches/compare` empty states, one `/search` NL no-answer state, FR `/players/<slug>`. No markup, no client code, no new boundary file,
no change to the beacon, `reset`, the digest line or the metadata. The staff frame (`/admin/**`, `/beta/**` catch-alls)
keeps Classic styling of the same files.

## 2. Interpretations (ruled by the launch review, 15 Dec 2026; section 15)

| ID | Point (evidence) | Proposed reading |
|---|---|---|
| P6-I-1 | Not-found is listed with error under "(CSS only)" (section 4 row P6); the owner names the CSS-only boundary for error pages | **Ruled: accept with amendment (R22-388-01 selectors).** Both boundaries CSS-only (section 1). A server branch in `not-found.tsx` would add a `draftMode()` read to the static `/_not-found` and to every route-level 404, risking the route table (5.6 item 1) and R10-388-02's accepted shell. Alternative (design markup in not-found) not proposed |
| P6-I-2 | No `global-error.tsx` | **Ruled: accept.** None added; out of scope (new markup outside the root layout). Recorded as a declared limit |
| P6-I-3 | The error state cannot be reached on demand (5.3) | **Ruled: accept with amendment (R22-388-06).** **(a)** `renderToStaticMarkup` cases of `error.tsx` only (h1, both actions, digest line present and absent, no `error.message` in markup) plus the SHA pin (the repository has no DOM test environment; package files are out of scope). **(b) mandatory:** fault-injected loopback runs: a single-process server of the build started with `DATABASE_URL`, `AFLDB_AUTH_DATABASE_URL` and `AFLDB_IMPORT_DATABASE_URL` all overridden in the process environment to a closed loopback port, requesting `force-dynamic` AFLW routes. **Piloted at E1-early** on base and one stub design build before S2: status code, whether `main#main > .empty` sits inside the design wrapper, the stored-dark outcome, the console inventory (Next 16.3.1 behaviour for a thrown server render is established here, not assumed). Playwright intercepts `/api/health-event` and asserts the payload (`eventType: 'PAGE_CRASH'`, `route`, `detail`), clicks "Try again" and observes the re-request. Expected state per frame = the Classic base under the same fault: a theme or console outcome equal to base is INFO (R10-388-02 class); a design-only difference is a finding. **(c)** DOM-injected frames, labelled SYNTHETIC, are supplementary and never satisfy E6: if (b) cannot render the boundary, the error state is `VISUAL: UNVERIFIED`, which blocks readiness and goes to the owner |
| P6-I-4 | AFLW is a separate competition (`docs/aflw.md:55-141`): `season_key` identity (two 2022 seasons; calendar year display only), `team_code` clubs with current names applied retroactively, 2020 no premier and two conference ladders, unplayed fixture is not a draw, empty scoring cell is a real 0, scorer attribution stops after 2021 (column dropped, explained), signed metres gained and fantasy points, no attendance/umpires/awards (absent, not zero), never joined to AFL records | **Ruled: accept with amendment (R22-388-02, R22-388-11).** Designs receive Classic's computed values as props and render Classic's meaning for every AFLW value; **never** `ClubIdentity`, the AFL club map or colour map, the AFL path helpers (`playerPath`, `clubPath`, `seasonPath`, `matchPath`, `venuePath`, `coachPath`), `formatBrownlow`, `RoundLabel` or any AFL primitive on an AFLW page (static import test). S1b classifies **every** `\| null` field of `src/db/queries/aflw.ts` with Classic's rendering at `file:line` as one kind: `not-recorded` (only where Classic prints `.not-recorded`/`NOT_RECORDED` for a statistic or the 2017-2021 scorer name, `matches/[key]/page.tsx:185`; may use `StatValue`), `absent` (Classic's literal dash, `––` or empty text, e.g. `clubs/[code]/page.tsx:127-134` conference, ladder rank, W-D-L, not-premier; never `StatValue`, `data-not-recorded` or a glyph swap; Classic's text kept), `aflw-zero` (Classic's `0`), `signed` (minus kept), `omitted` (column absent as in Classic). Every Classic note and caveat appears verbatim (note inventory). A rendered check: the set of men's-competition tokens (Brownlow, Coleman, Draft, VFL, Hall of Fame, Rising Star) in a design's `main#main` is a subset of Classic's for the same instance; the AFLW nav swap asserted in every shell frame. The claim is scoped to `main#main`: the design header search posts unscoped `q` to `/search` on every page incl. AFLW (P1b shell, `FootyRecordHeader.tsx:167-182`, `club-archive/Header.tsx:86`), declared in the packets; owner point OD-1 (section 9.5) |
| P6-I-5 | `/about`, `/privacy` are policy and project text | **Ruled: accept.** Same text verbatim (normalised text of `main#main` equal to Classic, element order kept); `/privacy` keeps a wrapping, horizontally scrollable cookie table with prose cells wrapping; links unchanged |
| P6-I-6 | Club Archive trail (`club-archive/nav.ts:61-95`): `/aflw/*` get "Home > AFLW [> section]"; `/about`, `/privacy`, not-found get none; `/about` has Classic `Breadcrumbs` | **Ruled: accept with amendment (R22-388-13).** No `nav.ts` or shell edit (any edit changes the shared layout chunk: P5-E1-LAYOUT precedent, owner item). `/privacy` and non-AFLW not-found carry no trail (R7-388-11 exception, declared); an AFLW 404 shows "Home > AFLW [> section]" (`nav.ts:85-88`), declared. The R7-388-11 invariant (`data-ds-shell-trail` iff Club Archive and Classic has no `Breadcrumbs`; `tests/site-design.test.ts:2771-2772`) is extended to the twelve P6 routes |
| P6-I-7 | `ReorderableSections` on four AFLW detail pages | **Ruled: accept.** P4-I-4 / P5-I-8: no reader reordering in designs; Classic default order; section ids kept as anchors |
| P6-I-8 | Stylesheets at `1d819a91`: CA 2,812, FR 2,996, SD 2,871 lines; P5 added about 580-650 per file for eight routes | **Ruled: accept.** Projection +500 to +900 (12 routes, four heavy detail pages): 3,300-3,900, under the ~4,000 threshold (P2-F3). No split unless S1a's measured projection passes 4,000; a split that changes a Classic stylesheet link count goes to the owner |
| P6-I-9 | Readiness packet needs "complete route coverage", "current visual evidence", "outstanding defects" (owner) and 3.3 (2)-(3) | **S7 whole-site readiness sweep** per design at the readiness head: every public route (manifest), one named instance each, automated probes (overflow, placeholder text area, pinned identity, focus, hydration) at 360/390/760/761/834/1440 light and dark, frames at 360/390/1440. P1-P5 findings are **measured and reported, not fixed** (scope); the P1-P4-at-360 defects enter the packet with grades. **Ruled: accept with amendment** (measurement, not scope expansion): the packet labels P1-P4 results "SWEEP (one instance, no states), not phase acceptance"; sweep frames are directly reviewed; `/grid-solver` per R22-388-17 (S0b reads `grid_solver.audience`: if `public`, anonymous; otherwise admin 21 inside the gate A window, or declared "gated; measured at P5" in the packet) |
| P6-I-10 | Readiness constant lives in `src/lib/site-design-names.ts:35` (re-exported by `site-settings.ts`; consumers `admin/settings/actions.ts:170`, `SiteDesignSettings.tsx:104`, `tools/build/resolve-site-design.ts:102`); tests pin all three false (`tests/site-design.test.ts:507-508`, `tests/site-settings.test.ts:319-325`) | **Ruled: accept with amendment (R22-388-05, -08, -18).** Flip = one commit per approved design: the constant plus those tests (the coverage test `site-design.test.ts:528` then binds). `git diff --stat` of the flip lists exactly `src/lib/site-design-names.ts` (one line), `tests/site-design.test.ts`, `tests/site-settings.test.ts` and records. **Expected, declared flip differences:** the client chunk(s) containing the constant (`SiteDesignSettings.tsx` is a client component reading it, `:104-118`) and the `/admin/settings` markup for that design's option only; every public route's document, the route table and every other chunk equal to the pre-flip head; anything else is a FAIL and an owner item. "Readiness head" = merged `main` after S6b, before any flip. Flips approved together may share one PR (one commit per design) and one DEV deploy; approvals stay separate. DEV deploy through the gate: the stored selection is unchanged (absent = Classic), so `SITE DESIGN CHECK PASS classic` |
| P6-I-11 | Live switch (5.7) needs a saved selection; `saveSiteDesign` requires `site.settings` and refuses unready designs | **Ruled: accept with amendment (R22-388-07; section 9.3).** Actor named in each live-switch packet: **the owner in their own session (recommended)** or admin 21 under that approval. Per design: save, `site-design-check --expect <serving>` x4 workers (R22-388-24), negative gate twice (refuse 48, `BUILD_ID` unchanged, check classic after each), `sync-dev.ps1 -AcceptSiteDesign <d>`, checks (section 9.3), then **restore to Classic by 3.2.6 (b)** unless the approval says to leave the design live |
| P6-I-12 | Signed-in work: E8 (5.4/5.5 with a design, new ISR witness `/aflw`) and live-switch staff captures (`/admin`, `/admin/settings`) | **Ruled: accept with amendment (exposure windows stated at S6c).** Admin 21 needed first at **S6c (E8 on the DEV cluster)**; loopback E8 skipped (P3/P4 precedent; mechanism unchanged since P1a; the new witness is exercised on DEV). Census guard first, stop if disabled. One owner question at S6c, stating each option's exposure window: keep admin 21 enabled (0 active sessions between uses) until the last live switch, or reactivate per use (the reviewer's recommendation, 6a-6 rationale: no dormant `super_admin` between uses) |
| P6-I-13 | Telemetry: no P6 route writes (no INSERT under `src/app/aflw`, `about`, `privacy`, `src/db/queries/aflw.ts`); `/aflw` `SearchBox` submits `scope=aflw` (not logged) | **Ruled: accept.** Tag `afldb-issue388-p6`, ledger and untagged census kept (P5 10.2, 15.6): rows come only from E11's P5 regression replays and the S7 sweep's `/search` instances; header search forms never submitted. Expected under 1,500 rows; deleted in one verified transaction per section 10 |
| P6-I-14 | 6a-6 said "delete at the P6 exit" for admin 21; the owner's P6 decision 2 says deactivate, census, preserve audit history | No deletion in P6; deletion only on a separate owner instruction. **Ruled: accept**; the supersession is recorded in issue plan section 6 |
| P6-I-15 | Retained P5 backup must stay until a replacement verified backup exists and its disposal is separately authorised | **Ruled: accept with amendment.** The S6 deploy backup is copied out to `/home/arm/backups/afldb-i388-p6-dev-<UTC>/` before its workspace is deleted and verified as P5 did (`sha256sum -c`, `pg_restore --list` count, `RETENTION.txt`); disposal of the P5 backup is asked in the exit batch, never done otherwise |

## 3. Classic no-change argument, declared differences and guards

1. Root layout, `SiteFrame`, shells, `nav.ts`, `frame.css` not edited. 2. In each of the twelve `page.tsx`, everything
before the new conditional and the Classic `return` byte-identical (invariant test `P6_PAGES`, `BRANCH_PAGES` 37 → 49;
`git diff 1d819a91 -- <12 files>` zero deleted lines). 3. `not-found.tsx`, `error.tsx` byte-identical. 4. Presentations
are separate modules; CSS joins files that already ship inert. 5. No new font, weight or preload.
6. **Allowlist guard (E4, R22-388-03):** `git diff --name-only 1d819a91...HEAD -- src tools deploy next.config.ts package.json
package-lock.json` may list only (i) the twelve P6 `page.tsx` (modified); (ii) new files under `src/components/site-design/pages/`
and `src/components/site-design/<design>/pages/` (`--diff-filter=A`; any modified existing module is a stop); (iii) the three
`src/styles/designs/<design>.css`; (iv) `src/lib/site-design-coverage.ts`; (v) at a flip only, `src/lib/site-design-names.ts`.
Run at S1a, S2 close, S5, the PR head and each flip head. Anything else stops the run; never a silent revert. Tests under
`tests/` are outside this guard and disclosed per commit.
**Admissible Classic differences against base `1d819a91` (R22-388-04):** only 3.6 (1) (stylesheet bytes, declared; link count
unchanged) and 3.6 (8) (the `/seasons/[year]` chunk fold or split). 3.6 (2)-(7) and P5-E1-LAYOUT are already in the base and
give no allowance: `app/layout-*.js` and `app/error-*.js` are masked-**equal** to base with no exception. Any other difference
is a FAIL and an owner item, except at a flip head the declared flip differences of P6-I-10 (R22-388-25). INFO classes, never Classic differences: streaming flush-timing on dynamic routes (equal on one of two runs); the
route-level 404 error shell (R10-388-02); `/aflw/<unmatched>` hydration mismatch (pre-existing in Classic, 3.2.5).
**Comparison base:** `1d819a91` (= `574948f8` code), built the same day against the same database.
**Standing check SC-1 (owner P6-R-01, 15 Dec 2026; recorded by name each time at E1-mid, S4a and every S8 flip head):**
`/about` and `/privacy` remain statically generated (route table symbol equal to base on cand and every design build),
their Classic HTML equals base, and the existing parity checks (`/about`, `/privacy` text equality, E1 HTML) pass. A
failure is a Classic difference (stop, owner item).

## 4. Tests (existing homes first)

| Suite | P6 cases |
|---|---|
| `tests/site-design.test.ts` | `P6_PAGES` invariant (one resolver call, branch after the last `notFound`/`redirectPastEnd`, token counts pinned at S1a); boundary files SHA-pinned; `error.tsx` and `not-found.tsx` `renderToStaticMarkup` cases (P6-I-3 (a)); manifest (twelve routes per design as each lands); scope grammar: `empty` plus the four boundary classes in both maps with `'.ds-main > .empty'` (R22-388-01); no design page root is itself `.empty`; P6 selectors page-scoped (`[data-ds-page="<p6 id>"]`) or `ds-p6-` classes, the prefix absent from every pre-P6 module, no P6 page id inside `:has()` (R22-388-12); P6 AFLW modules import none of `ClubIdentity`, `RoundLabel`, Brownlow helpers, the AFL path helpers, the AFL club colour map, `@/db/` (P6-I-4); the R7-388-11 trail invariant over the twelve P6 routes (R22-388-13); FR fit CSS; at readiness, the flip expectations (P6-I-10) |
| `tests/site-design-parity.test.ts`, `tests/site-design-parity/<design>.ts`, new fixture modules `fixtures-aflw.ts`, `fixtures-static.ts` | One case per rendered route: cells by (table, row, column) per S1b kind: `data-not-recorded` count and positions equal Classic's not-recorded cells, `absent` cells equal Classic's text without `data-not-recorded` (R22-388-02), zero stays zero; `aflw-zero` and signed columns; fixtures with a null ladder row, a non-2020 conference, 2020, a null club name; row order; identity links (`aflwPlayerPath`, `aflwClubPath`, `aflwSeasonPath`, `aflwMatchPath`); anchors; Classic note inventory; season labels; `/about` and `/privacy` text equality |
| `tests/site-settings.test.ts` | Changed only at a readiness flip (P6-I-10) |
| `tests/admin-nav/site-design-capture.spec.ts` + new `site-design-capture-p6.ts` (and `-p6-tables.ts` if over 500 lines) | P6 passes (E3, E5-E7, E9-E10) |
| `tests/admin-nav/site-design-preview.spec.ts`, `tests/e2e/responsive-nav.spec.ts` | Unchanged (E8, Classic parity) |
| P5 regression: `site-design-capture-p5*.ts`, the C-012, F-M7-01, F-V5b-02 static cases | Unchanged; re-run at S4a (E11) |

Focused run at S1, S2, S5: `npx vitest run tests/format.test.ts tests/site-design.test.ts tests/site-design-parity.test.ts
tests/site-settings.test.ts tests/seo.test.ts tests/auth.test.ts`; `npm run typecheck`; `npm run lint:gate` (baseline
338/43); one full DB-free `npx vitest run` before records (environmental failures compared with P5's set). No NL corpus run.

## 5. Acceptance criteria (fixed before implementation; a failed check is never recorded as a pass)

| # | Criterion | Measure (all on loopback builds of the final head unless stated; DEV where stated) |
|---|---|---|
| E1 | Classic equals base | Route tables identical; normalised HTML (frozen normaliser, R5/R6, email redaction) of the 13 baseline routes and every Classic P6 instance equal; computed style list equal; no design font; link count; CSS bytes declared; masked `app/layout-*.js` and `app/error-*.js` equal to base with no exception (section 3), and every other chunk the `/_not-found` document loads masked-equal; redirects (`redirectPastEnd`) equal. Early (stubs), mid (first landed design), final |
| E2 | Tests | Section 4 focused list, typecheck 0, lint gate 338/43, one full DB-free run |
| E3 | Captures and responsive | Every P6 instance per design at 1440x900, 834x1112, 390x844, 360x780; 760 and 761 for every instance with a table, filter form or search field; light and dark (stored); one system-light and system-dark frame per design on `/aflw` at 390 and 1440; consent declined plus one unanswered frame per design on `/aflw` at 390 and 1440; theme toggle switched; AFLW nav swap in every shell (FR menu, SD tabs and rail, CA drawer open at 390). States per section 6. Zero hydration errors (except the declared `/aflw/<unmatched>`), zero unintended page-level horizontal scroll (`scrollWidth <= clientWidth + 0.5` on `html` and `body`), zero clipped `h1`-`h3`, `caption`, `figcaption`, `label`, `button`, `a`, `summary`, `th`, `legend`, `select` and `input` value text (ink or box extent beyond its clipping ancestor, kit `vr-probe`; R22-388-16), every frame's expected state asserted first; one frame per design and Classic of `/aflw/<unmatched segment>` at 390 and 1440 (mismatch logged as declared; final DOM shows the AFLW nav and the boundary; R22-388-19) |
| E4 | Forbidden zones and data | Section 3 item 6 allowlist guard holds; no file under `src/search/`, `src/db/`, importers, migrations; no DB write by P6 code; `nl_search_log`/`app_health_events` deltas on DEV 0 around every DEV pass |
| E5 | AFLW and missing-data semantics (P6-I-4) | Parity, both directions, per route and (table, row, column): **each nullable cell renders Classic's meaning** by its S1b kind (R22-388-02): the count and positions of `data-not-recorded` equal Classic's not-recorded cells; `absent` cells equal Classic's text and carry no `data-not-recorded`; 0 stays 0; `aflw-zero` cells print `0`; signed cells keep `-`; omitted columns omitted (scorer column after 2021); no attendance/umpire/award cell invented; note inventory equal (every Classic note, caveat and empty-state sentence in the design `main#main`); identity links equal; season labels from `season_key`; fixtures and named instances incl. 2017, Season Six and Seven (2022), 2020 (two conference ladders, no premier), 2026 in progress, a null ladder row, a non-2020 conference, a null club name, an unplayed/cancelled fixture context; **no AFL primitive or men's label in `main#main`** (static import test per P6-I-4, the token-subset check, the nav swap per shell frame; the header search field declared, OD-1) |
| E6 | Not-found and error, CSS only | Both files SHA-equal to base; render tests pass; route table entry `/_not-found` unchanged per design; `/afldb-design-check-404` and one route-level `notFound()` per AFLW detail route in every design frame, both schemes, four widths, no hydration error, `h1` and actions visible, Classic text; error frames from the mandatory fault-injected run (P6-I-3 (b)) in each design at 1440/390/360, both schemes, against Classic base under the same fault, `main#main > .empty` inside the design wrapper, beacon payload asserted; **"Try again" (owner OD-2 (a), 15 Dec 2026, replacing "focusable and re-requesting"):
keyboard accessible (reached by Tab with a visible focus ring), activated correctly by pointer click and by keyboard
(Enter and Space, each from a fresh load), and its behaviour under the fault equal to Classic base under identical
forced-error conditions (requests issued, boundary shown again or not, focus after activation, beacons), each measure
recorded as demonstrated; E1-early demonstrated for pointer only: `reset()` re-renders without re-fetching, the only
request is a second `PAGE_CRASH` beacon, the boundary shows again, base and Stats Desk equal; recovery itself is
ISSUE-399, outside P6**; SYNTHETIC frames never satisfy E6; boundary CSS only as `.ds-main > .empty`, with the P3/P5/FR control frames pixel-equal (section 1); staff catch-all 404s Classic |
| E7 | Live-path proof 5.6 items 1-5 per design | Route table per design equals base; `site-design-check --expect <d>` (incl. `/about`, `/privacy`, unmatched, on-demand slug) PASS with caching; `/aflw` repeat answers `x-nextjs-cache: HIT`/`STALE` without `private`/`no-store`; anonymous captures; item 4 no hydration error; item 5 `<title>`, canonical, robots, `h1`, JSON-LD (Breadcrumbs on four AFLW detail routes and `/about`) equal to Classic. Loopback, then the DEV cluster after the deploy (Classic) |
| E8 | 5.4 items 1-5 and 5.5 with a design on the DEV cluster | Witnesses incl. `/aflw` (ISR 3600) with the after-window repeat; `/seasons/1964`, `/clubs/fitzroy` kept; dynamic AFLW routes "no ISR instance"; cold slug; preview 8/8, sign-out 1/1. Census guard first; admin 21 |
| E9 | Fit, identity, keyboard, placeholders | Wide tables in a focusable named scroll region with `position: relative`; row identity visible at 0, mid and max horizontal scroll, light and dark, at **every declared width (360, 390, 760, 761, 834, 1440) where the region's `scrollWidth > clientWidth`**; widths with no overflow record "fits" with the two numbers (R22-388-09) (pinned first cell or an identity column wholly in view; P5 O-1 and V-VR-07 standards: reachable and clickable = pass, over-wide recorded LOW); pinned edge contrast at least 3:1 painted (pixel check), both schemes, at the same widths; FR desktop tables fit at 1440; long names and notes wrap (no ellipsis on identity text); **placeholders**: every configured string of every search field on P6 routes (AFLW `SearchBox` with `searchPlaceholdersAflw`, design header fields, `TableFilters` text placeholders) at 360/390 and each field breakpoint +/-1, light and dark, empty/focused/typed/cleared: font-size >= 12 px and clearance >= 4 px against the **rendered text area** from CDP (the F-M7-01 probe, `p5/tools/ph-probe.cjs`, `::-webkit-search-cancel-button` space included, fail closed on an unreadable text area), plus the reference-extent pixel check; keyboard: Tab order reaches skip link, nav, every control and scroll region with a visible focus ring; the AFLW `SearchBox` listbox operable by arrows and Escape |
| E10 | `/beta` and staff frames Classic | On every design build and during each live switch: `/beta`, `/admin/login` (anonymous) and signed-in `/admin`, `/admin/settings` (live switch) contain no `.site-design` and match baseline computed styles; staff catch-all 404s in the Classic frame |
| E11 | P5 lessons retained | At the final head: P5 static cases (C-012 board windows, F-M7-01 text-area false-pass cases, F-V5b-02 P8) pass; P5 pw-live in all three designs with the same results as at `fe553e80` (SD 38/0, FR 37/0, CA 35/2: the two ISSUE-394 failures stay recorded as failures, not passes; any other change is a finding) |
| E12 | Closure, review, merge, DEV, cleanup, owner eyeball | Closure flag report; end-gate review (code and frames); one guarded merge verified; DEV deploy with a fresh verified backup; E7 and E8 on the cluster; telemetry cleanup; workspaces deleted; contact sheets with every frame directly reviewed; the owner's acceptance |

**Per design, readiness (R) and live switch (L):** R1 manifest covers every public `page.tsx` and `uncoveredRoutes(d)` is
empty; R2 every phase verdict PASS with no `VISUAL: UNVERIFIED` (issue plan 3.3 (2)); **each exception** (e.g. ISSUE-394's two
failing Club Archive pw-live tests, P5's DEV design `VISUAL: UNVERIFIED`, P1-P4 without 360 evidence, the S7 sweep findings)
is listed in the readiness packet by ID with its grade and is accepted, or not, **by name** in the owner's readiness
approval; the packet's R2 line reads "NOT PASS WITHOUT EXCEPTIONS" wherever one exists; no earlier phase-exit acceptance is
carried into readiness silently (R22-388-08); R3 live-path proof at the readiness head (merged `main` after S6b, before any
flip); R4 the owner's readiness approval recorded verbatim in issue plan section 6; R5 flip merged, deployed,
`/admin/settings` shows the design ready, DEV still Classic, and `release.mjs verify` of the prior release PASS
(R22-388-18). L1 the owner's live-switch approval recorded verbatim; L2 the 5.7 sequence PASS (section 9.3); L3 restore (or
the approved hold) PASS, rollback capability verified against an explicitly named verified release id, and a read-only
census that `site.frontend_design` on `afldb_dev` equals the design DEV serves (R22-388-07). **P6 exits** when E1-E12 are met
and, for each design, R1-R5 and L1-L3 are met or the owner has recorded a decision not to switch it; the selection census
is repeated at exit.

**Amendment, 19 Dec 2026 (owner-approved alternative live-switch criterion, Option A, with the LA6 amendment; verbatim in
`p6/OWNER-DECISIONS-20261219-COMPLETION.md`; definitions `p6/PROPOSAL-ALT-LIVE-SWITCH-CRITERION-20261219.md` section 2).** The owner
recorded the decision not to switch any design live in P6: "I do not authorise Footy Record, Stats Desk or Club Archive to become
LIVE on the shared DEV service or in production during P6. I approve the amended Option A alternative live-switch exit criterion.
Classic must remain the only LIVE design. READY status is authorised separately for each design that satisfies its readiness
requirements." For P6, L1-L3 are replaced by **LA1-LA6** per design: LA1 the decision and this approval recorded verbatim; LA2 each
design's live path (5.6 items 1-5) proven on loopback DEV-host builds at the final head; LA3 the release gates refuse an unaccepted
design switch (focused tests); LA4 saving gated, preview the only way a non-live design is shown; LA5 Classic served on all four
DEV workers and the stored selection Classic, repeated read-only at exit; LA6 (amended) "LA6 permits the owner-approved readiness
flag changes and their deployment to DEV while prohibiting changes to the stored design selection, activation of a non-Classic
design on the shared DEV service and any production access or changes." Not replaced: E1-E12, R1-R5. **Mandatory future
condition:** "Before any non-Classic design becomes LIVE anywhere, perform the full approved DEV switch-and-restore sequence
through the real deployment route under separate owner authorisation." Loopback testing does not prove the shared-service switch.

## 6. Instances and visual evidence declaration (5.3; before any apply)

**Instances** (read-only `afldb_dev` lookups before S1 into `p6/instances.json`; candidates unverified until looked up):
`/aflw` home; clubs index default, filtered, empty filter result, filter error; a club detail with full history and one
of the four clubs first seen in Season Seven (Essendon, Hawthorn, Port Adelaide, Sydney; `docs/aflw.md:85-88`); seasons index; season detail for 2017, Season Six (two cancelled fixtures), Season
Seven, 2020 (conferences A and B, no premier), 2026 (in progress, scheduled fixtures); the 2017 grand final
`2017-gf-brl-ade`, a post-2021 match (no scorer column), a match with negative metres gained or fantasy points; players
default, filtered, empty, page past the end (redirect), the longest name; player detail with a long career, one with a
shared-name note if any, page 2 of matches; match-search no search, a result list, no result, an error; venues index;
unknown key per detail route (404); `/about`; `/privacy`; `/afldb-design-check-404`. Stability: in-progress 2026 content
may change between builds; base and candidate are fetched in one window and a data-driven difference is re-run once.
**Viewports, schemes, states:** E3 as declared. States: empty (filter no-result, match-search no result), long names,
missing data (scorer column absent, not-recorded cells, absent attendance), historical (2017, 2020), error (filter errors,
route-level 404, error boundary per P6-I-3), every wide table scrolled to middle and maximum at every declared width where
it overflows (E9), focus states,
AFLW `SearchBox` suggestions dismissed (never captured open) and one listbox-open keyboard frame per design.
**Reference:** none for P6 routes (`reference/README.md:28-39`): "no reference; composed from the design's primitives and
SPEC; owner eyeball". **Output:** `reports/ui-evidence/<date>-issue388-p6*/` (gitignored), hashes in `p6/SHA256SUMS`.
**Direct review:** every contact-sheet frame is viewed by the orchestrator and the end-gate reviewer views every flagged
frame and at least the 360 and dark frames of every route at native resolution; an automated pass without a viewed frame
is not acceptance. `afldb-closure` runs the visual checklist; otherwise `VISUAL: UNVERIFIED` (blocks readiness).

## 7. Stages

| Step | Owner | Scope | Gate |
|---|---|---|---|
| S0 | `afldb-reviewer` | Launch review of this plan, P6-I-1..15 (this planning run; DONE, section 15) | No open CRIT/HIGH/MED; issue plan 7k exists and names the next step (R22-388-10) |
| S0b | orchestrator | `npm run preflight -- --mode implementation --issue 388`; read-only: DEV status, admin 21 census (expect disabled), `grid_solver.audience` (decides the S7 `/grid-solver` method, R22-388-17), run-tag count check, retained backup listing, free disk on `/mnt/ssd` and `/home`, the release count and retention under `/home/arm/afldb-releases` (R22-388-20), `max_connections`; instances lookup | Facts recorded in 7k |
| S1a | worker A | `pages/types-p6.ts`; twelve dispatchers; one stub per design per route (Classic `h1`, JSON-LD, `data-ds-page`); twelve page branches; invariant, boundary SHA and render tests; guard; stylesheet projection | focused vitest, typecheck, lint gate |
| S1b | worker B | Parity fixtures and cases; table `documentation/plans/PLAN-issue388-p6-parity.md` (every `\| null` field of `src/db/queries/aflw.ts` with Classic's rendering at `file:line` and one kind: `not-recorded`, `absent`, `aflw-zero`, `signed`, `omitted` (P6-I-4); notes; anchors; per-component reuse) | parity green on Classic self-tests |
| E1-early | orchestrator | Host builds base and cand (stubs), one at a time; one stub design build; **error-boundary pilot** (P6-I-3 (b)) on base and that design build; `main#main > .empty` check | Classic difference stops S2, owner item; a failed pilot goes to the owner before S2 |
| S2 | workers FR, SD, CA in parallel | Only new `<design>/pages/*` P6 files, that design's CSS (P6 rules and the boundary rules), `tests/site-design-parity/<design>.ts` | OD-1 answered 15 Dec (option (c)); focused vitest, scope tests, allowlist guard |
| E1-mid, manifest | orchestrator | Classic cand rebuilt at the first landed design; routes join the manifest per design | E1 subset; SC-1 |
| S3 | worker E | `site-design-capture-p6*.ts`; kit `p6/tools/` copied from `p5/tools/` (tag, ledger, pacer, `ph-probe`, `vr-probe`, overflow, census, cleanup) | kit self-check |
| S4a | orchestrator (workers per pass) | Builds base, cand, fr, sd, ca at the head; E1, E3, E5-E7, E9-E11 on loopback; P6-I-3 (b) error frames | evidence `p6/results/`; SC-1 |
| S4v | orchestrator and workers only (the reviewer views frames once, at S6a; R22-388-15) | Direct frame review; contact sheets; findings graded on user impact | no open HIGH/MED |
| S5 | `afldb-closure` | Independent typecheck, tests, lint, guard, drift, visual checklist | flag report |
| S6a | `afldb-reviewer` | **Combined end-gate review** (code diff and the S4v frames, one pass) | no open CRIT/HIGH/MED |
| S6b | orchestrator | Push, PR, one guarded merge (section 8); fresh verified backup; `sync-dev.ps1` deploy (Classic); E7 on the cluster | `STATUS PASS`, `SITE DESIGN CHECK PASS classic` |
| S6c | orchestrator | **Owner gate A (admin 21)**; census guard; E8 on DEV; revoke, census | E8 |
| S7 | orchestrator | Whole-site readiness sweep per design (P6-I-9); three readiness packets (section 9.1); **owner gate R** (one message, three separate approvals) | approvals recorded verbatim |
| S8 | orchestrator | Per approved design: flip commit, E1 subset, closure delta, PR, guarded merge, DEV deploy (Classic), `/admin/settings` check | R5; SC-1 |
| S9 | orchestrator | Live-switch packets (section 9.2); **owner gate L** per design; the 5.7 sequence (9.3) | L2, L3 |
| S10 | orchestrator, `afldb-closure` | Owner deactivates admin 21; census; telemetry cleanup; workspaces deleted; final closure; records; exit PR (guarded merge); owner eyeball and exit batch | E12, P6 exit |

Host rules (P5 15.7, binding): one build at a time, `AFLDB_BUILD_WORKERS=4`, slot budget 30 (97 usable - DEV 52 - 15),
at most three single-process loopback servers or one four-worker server alone, `pg_stat_activity` read before each start
(refuse under 20 free), ports 3890-3899, never 3100 or 8090 outside a gated deploy. Escalation per CLAUDE.md section 15.

## 8. Rules for efficiency (owner decision 4; standards not weakened)

1. **Criteria fixed now** (section 5); a criterion changes only by a recorded owner ruling.
2. **Pre-approved design-scoped CSS remediation.** The orchestrator may fix a P6 finding without asking when the change
   is only in `src/styles/designs/{footy-record,stats-desk,club-archive}.css`, every new or changed selector is rooted at
   that design's wrapper and scoped to a P6 page id (`[data-ds-page="<p6 id>"]`), a P6-only class (fixed prefix `ds-p6-`; a
   static test asserts the prefix appears in no pre-P6 module, R22-388-12), or the boundary form `.ds-main > .empty`
   (section 1), and the scope tests pass. Not pre-approved (owner ruling first): any change to Classic CSS, `frame.css`, a
   shell rule or any rule reaching a P1-P5 page; a P6 page id inside `:has()` (it would restyle the shell); any markup, JS or behaviour change outside the P6 presentation modules; any shared
   component; any change that alters text, data, links, focus order or ARIA semantics.
3. **Targeted re-capture admissibility** (P5 R19-388-05, 15.13q basis). For each change after a capture pass, an
   admissibility row records: previous and current commit; changed files; every changed selector with its reach (the
   `[data-ds-page]` ids it can match, proven by the scope test); invalidated items, re-taken in full (every frame and probe
   on a reachable route, the changed design's pw-live in full, Classic E1 in full on any `src/` change); retained items,
   each with its basis: **scope** (selector cannot match the route) plus a **masked comparison** of one re-taken control
   frame per design per viewport outside the reach (pixel-equal outside the masked changed region); any difference
   invalidates that group. A change touching markup, a shared module or a non-P6 selector invalidates the whole design's
   evidence. The table goes into the evidence README and the end-gate review checks it.
4. **Evidence carry-forward for unchanged areas.** P1-P5 evidence is retained while the section 3 item 6 allowlist guard
   holds and every changed selector is P6-scoped by rule 2 (checked at S5 and each flip head). E11 and
   the S7 sweep re-measure the retained areas at the final head; their pass is the carry-forward proof.
5. **Combined reviews:** one end-gate review covers code and frames (S6a); one closure per stage boundary; the three
   readiness approvals asked in one message, the live-switch approvals likewise, each answered separately. The launch
   review and the final independent closure (S10) are kept.
6. **Routine findings:** LOW/INFO recorded; MED fixed under rule 2 with rule 3 re-validation; HIGH/CRIT through the
   decision matrix (defer with record, or `afldb-reviewer`).
7. **Owner decisions batched** at S6c, S7, S9 and S10 only, plus any stop condition.

## 9. Owner gates, packets and the switch procedures

### 9.1 Readiness packet (one per design, file `p6/READINESS-<design>-<date>.md`)

Design and current readiness (`false`); complete route coverage (the manifest list, `uncoveredRoutes` empty at the head);
every outstanding defect with grade, route, width and evidence (accepted LOWs per phase, ISSUE-394..397, the P1-P4-at-360
findings from S7, the 360 Home clipping, the unscoped header search on AFLW pages per OD-1's answer);
**owner-decision lines (rev 40), each answered separately in the approval: ISSUE-398 (header search on AFLW pages:
competition-aware search, explicit AFL-only labelling, or keep and declare) and ISSUE-399 (error recovery; E6 as
amended is met or not, recovery itself tracked outside P6)**; the SC-1 results; the R2 line with
every exception by ID and grade, reading "NOT PASS WITHOUT EXCEPTIONS" where any exists, each to be accepted or not by name
in the approval; current visual evidence (contact sheets per phase and the S7 sweep sheets labelled "SWEEP (one instance,
no states), not phase acceptance", hashes); regression and Classic parity results (E1, E11); exact switch procedure (the S8
commit diff: the one constant and the two test files, the PR, the merge, the DEV deploy; no live effect) with the
**expected, declared flip differences** (the admin client chunk(s) holding the constant and the `/admin/settings` option for
this design; nothing else, P6-I-10); rollback (revert commit through a PR and a DEV deploy; the
stored selection cannot be saved for an unready design); expected impact on every DEV worker (none to the served design:
DEV stays Classic; `/admin/settings` lists the design as selectable on all four workers); `/beta` Classic proof (E10);
production impact (a future production release of `main` makes the design selectable in production admin; no live effect
without `promote --accept-site-design`). **Dependency for the owner:** if S7 finds a defect at 360 on a P1-P5 route (the
Home clipping is already known), readiness proceeds only on the owner's ruling (accept as recorded, or authorise a scoped
fix as a separate change).

### 9.2 Live-switch packet (one per design, file `p6/LIVE-SWITCH-<design>-<date>.md`)

Design and readiness state (ready, deployed); route coverage; outstanding defects; current visual evidence (including
anonymous loopback captures of the live-path build); regression and parity results; exact procedure (9.3) with the actor
who saves the selection (owner session recommended, or admin 21); rollback (9.3 step 7 and the fast route); expected impact
per DEV worker (all four serve the design after the restart; in-flight ISR entries are rebuilt by the release build;
preview cookies unaffected; the selection stays saved until restored); `/beta` Classic proof; the final state requested
(restore to Classic, the default, or hold the design live); the statement that this is the **first non-Classic build through
the ISSUE-392 release route**, with the exit-code table (`deploy/sync-dev.ps1:552-570`: 48 gate refusal, 50 pin would not bake
the design, 51 candidate design or verify, 52 build, 53 promote refused, 54 automatic rollback after which `previous` names
the failed release, 55 not fully rolled back, 56/57 route preconditions) and the step 5a failure path; the authority for the actor to
re-save the prior design under the same approval if step 5 fails.

### 9.3 Live switch and restore on DEV (5.7; per approved design)

1. Fresh verified backup (`BACKUP-VERIFIED`, under 12 h) and `release.mjs verify` of the previous release (node v22.23.2 at
   `/home/arm/.nvm/versions/node/v22.23.2/bin/node`; plain ssh `node` is v18).
`<serving>` is the design DEV serves before the switch (Classic, or a design the owner approved to hold); `<prior>` the
design to return to (R22-388-07). Record the verified release id that rollback would target before step 5.
2. The named actor saves the design in `/admin/settings` (audit `settings.design_selected`).
3. `site-design-check --expect <serving> --workers 4` PASS (saving does not publish).
4. Twice: `sync-dev.ps1 -Phase assess` (READY; assess does not run the design gate, R22-388-14) then `-Phase execute`
   **without** `-AcceptSiteDesign`: execute refuses with exit 48, nothing built, `BUILD_ID` unchanged,
   `site-design-check --expect <serving>` PASS after each.
5. `sync-dev.ps1 -Phase execute -AcceptSiteDesign <d> -SiteDesignPlayer <slug-id outside the prebuilt 500>` (same
   parameters as P5 section 9 otherwise): `STATUS PASS`, `SITE DESIGN CHECK PASS <d>`.
5a. **On any non-zero exit at step 5: stop.** The named actor re-saves `<serving>` (what DEV still serves) under the same approval;
   `site-design-check --expect <serving>` on four workers; `release.mjs status`; the selection census. After a 54, the
   rollback line names the verified release id explicitly, never "previous". No retry without a new owner go.
6. Separate `site-design-check --expect <d>` with caching on all four workers for every path (incl. `/about`, `/privacy`,
   unmatched, `/aflw`); anonymous captures of one instance per phase route group at 390 and 1440; `/admin/login`, `/beta`
   anonymous and `/admin`, `/admin/settings` signed in (no preview) equal the baseline computed styles (E10).
7. Restore (default): save `<prior>`, `sync-dev.ps1 -AcceptSiteDesign <prior>`, `site-design-check --expect <prior>` PASS
   on all workers; rollback capability: `release.mjs status` and `verify` of the named verified release PASS; read-only
   census: `site.frontend_design` on `afldb_dev` equals the design DEV serves (also at P6 exit). A failure after
   promote is the script's automatic rollback (exit 54, never a bare `rollback`); an attended `release.mjs rollback
   --attended --to <verified id>` needs the owner's restart and is the owner's action.

### 9.4 Admin 21 (owner gate A)

At S6c only: stop and ask the main session; the owner reactivates id 21 in `/admin/admins`. Read-only census guard
(enabled, `super_admin`, `must_change_password` false, 0 active sessions, `auth_users` unchanged); disabled or any failed
precondition stops with nothing written. Reset with `tools/admin/create-admin.ts` through the P5 wrapper (15.9), sign-ins,
checks, revoke every session, census (0 active, 0 not revoked), shred secrets with the absence proof (each secret matched
individually, F-E8-01 lesson). Never change role, permissions or audience; never SQL deactivation; never a new admin. Before
exit the owner deactivates; a read-only `after-deactivation` census PASS (disabled, 0 not revoked, 0 active, audit rows
kept) is an exit condition. The S6c question states each option's exposure window (P6-I-12).

### 9.5 Owner point OD-1 (launch review R22-388-11; asked with the planning hand-back, needed before S2)

Every design header carries a site-wide search form posting `q` to `/search` with no `scope` (P1b shells:
`FootyRecordHeader.tsx:167-182`, `club-archive/Header.tsx:86`), also on AFLW pages; Classic has no header search and its
`/aflw` field is `scope="aflw"`. Options: **(a)** accept as recorded since P1b and declare it in the readiness and
live-switch packets (no work; reviewer's default); **(b)** authorise a scoped shell change adding the AFLW scope under
`/aflw` in the three headers (a shared-module edit with a layout-chunk delta: an added allowlist entry, Classic E1 owner
item, decided before S2 so no evidence is invalidated); **(c)** track as a separate issue and decide at readiness. S0b and
S1 proceed either way.
**Answered 15 Dec 2026: option (c)** ("Retain the existing AFL search behaviour during P6 implementation"; no change to
shared search behaviour, `src/search/` or database queries). Tracked as ISSUE-398; every readiness packet (9.1) carries
its decision line. S2 unblocked.

## 10. DEV deploy, merge, telemetry, evidence, rollback

- **Deploy (S6b, S8, S9):** fresh `BACKUP-VERIFIED` backup in `/mnt/ssd/afldb-i388-p6-dev-<UTC>`; `sync-dev.ps1` assess then
  execute with `-ExpectedRevision <merged main> -ExpectedBranch dev-v2-main -RemoteRef dev-v2-main`, the approval window,
  `-BackupDir`, `-SiteDesignPlayer` (a cold slug); output never redirected or piped (ISSUE-390). After S6b the backup is
  copied to `/home/arm/backups/afldb-i388-p6-dev-<UTC>/` and hash-verified (P6-I-15). Deploy workspaces deleted after
  checks; a host delete refused by the permission classifier is recorded and handed back, never worked around (F-N11-01).
- **Preflight exception PX-1 (owner, 15 Dec 2026):** `preflight --mode implementation` failed only "working tree is clean"
  at S0b (7k P6-S0b) because of five pre-existing untracked files: `.codex/agents/afldb-closure.toml`,
  `.codex/agents/afldb-mechanic.toml`, `.codex/agents/afldb-orchestrator.toml`, `.codex/agents/afldb-reviewer.toml`,
  `.codex/agents/afldb-worker.toml`. They are never staged, committed, deleted or modified, and `.gitignore` is not changed.
  Before every push, merge and deploy, `git status --porcelain` must list nothing but those five paths (as `?? .codex/`) and
  the orchestrator's own intended uncommitted files, named in the record; anything else stops the run.
- **Merge (each PR):** exactly one head-SHA-guarded GitHub API merge call after every gate passes; counted only when
  `git ls-remote origin refs/heads/main` and the API agree on the merge SHA and the merge tree equals the head tree. If it
  does not register, or any second attempt would be needed (a 5xx retry included): **stop and report**.
- **Telemetry (P6-I-13):** P5 10.2 and 15.6 with tag `afldb-issue388-p6`; ledger reconciled after each pass; untagged
  census `IS DISTINCT FROM`; one deleting transaction asserting `afldb_dev`, the expected count and 0 references; recount 0.
- **Evidence:** `issues/open/AFLDB-ISSUE-388-evidence/p6/` (`README.md` with a "State" column per criterion, `results/`,
  `tools/`, `instances.json`, packets, `EYEBALL-<date>.md`, `SHA256SUMS`); images gitignored under `reports/ui-evidence/`;
  host text archived under `D:\tmp\afldb-i388-p6-*`. No staff HTML, `.env` content, credential, cookie, token or `@`
  address in committed evidence (searched before each commit).
- **Rollback:** code by a revert PR (never force-push); DEV by the script's automatic rollback (54) or the owner-attended
  `rollback --to <verified id>`; designs by 9.3 step 7. No schema change is expected, so no data restore; the backups stay.

## 11. Command authority (owner decision 1, 15 Dec 2026; CLAUDE.md sections 9 and 12)

| Where | Authorised under the reviewed plan |
|---|---|
| Workstation | preflight; the section 4 vitest lists and one full DB-free run; typecheck; lint gate; Git (`status`, `diff`, `log`, guard `diff --name-only`, `add`, `commit`, `push`, `fetch`, `ls-remote`, `switch`); PR and one guarded merge per PR through the GitHub API (token never printed); `node .phaneslight/scripts/cli.js new-file`, `doc-index`, `doc-check` |
| DEV host (`ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100`) | disposable workspaces `/mnt/ssd/afldb-i388-p6-<label>-<UTC>`; git bundle; `npm ci --include=dev`; 0600 `.env` copies; builds; loopback servers 3890-3899; Playwright; `release.mjs status`, `verify`, `site-design-check`; `sync-dev.ps1` deploys (S6b, S8, and S9 only after gate L); deletion of P6 workspaces |
| `afldb_dev` | read-only lookups and censuses; tagged P6 rows and their verified deletion; admin 21 reset, sign-ins, revocation (after gate A); the selection save (after gate L, by the named actor) |
| Excluded | production; untagged writes; any other stored setting; creating or deleting an admin; changing admin 21's role or permissions; `wsl`; `lxc`; the quarantined stores (CLAUDE.md section 11); disposal of the retained P5 backup |

## 12. Stop conditions (owner's list) and the resume convention

Stop only for: a material scope expansion; an unresolved HIGH or MED preventing acceptance; a failed safety gate not
resolvable in scope (allowlist guard, Classic difference, telemetry mismatch, `53300`, merge not registering, deploy
refusal not explained); an owner-controlled account action (gate A, deactivation); readiness or live-switch approval (gates
R, L); an unexpected production or data-integrity risk. Independent authorised work continues while a decision is awaited.
**Resume convention:** issue plan section 7k is the run's state. Each orchestrator appends one row per stage outcome and
ends 7k with exactly one row titled "Resume point" (earlier ones relabelled "Resume point (superseded)"), naming: branch and
commits, DEV release, host workspaces and servers, tagged-row count, admin 21 state, open findings with grades, owner items
pending, the returns folder `.phaneslight/returns/issue388-p6-<date>/` and the exact next step. A successor resumes from 7k
and the evidence README, re-reading from disk, never from agent memory. Returns are persisted verbatim before the next
dispatch.

## 13. Records

Issue plan state line, revision rows, section 4 P6 row, 7k; `issues.md` ISSUE-388 entry and Open Issues row; `IssuesIndex.md`;
`CHANGELOG.md` `Unreleased` at S6 (design presentations of the P6 routes, none live) and at each readiness flip and live
switch; `doc-index` after each review artefact.

## 14. Risks

- AFLW semantics differ from the AFL side (P6-I-4); a shared AFL primitive would mislabel or misjudge zeros. Static import
  test and parity classes guard it.
- In-progress AFLW season data may change between builds (section 6 stability rule).
- Readiness exposes P1-P5 at 360 (P6-I-9); the packets carry it to the owner rather than widening P6.
- Six DEV deploys for switches and restores; each needs a fresh backup and the gate's refusals proven.
- Context: orchestrators hand off at a safe checkpoint with the 7k resume point.

## 15. Launch review dispositions (R22-388-01 to R22-388-23, 15 Dec 2026)

Review: `documentation/plans/PLAN-issue388-site-designs-REVIEW-p6.md` (PASS-WITH-MED). Every MED is applied **in the body**
(no separate amendment file); LOW applied where cheap; INFO recorded.

| ID | Grade | Applied at |
|---|---|---|
| R22-388-01 | MED | Section 1 (boundary selectors `.ds-main > .empty`, both allowlist maps, S1a assertions, S4a control frames), rule 8.2, E6 |
| R22-388-02 | MED | P6-I-4 (column kinds incl. `absent`, S1b classification of every `aflw.ts` nullable field), E5 (Classic's meaning, `data-not-recorded` count and position, fixtures) |
| R22-388-03 | MED | Section 3 item 6 (allowlist guard), E4, rule 8.4 |
| R22-388-04 | MED | Section 3 (only 3.6 (1) and (8) admissible; layout and error chunks masked-equal), E1 |
| R22-388-05 | MED | P6-I-10 (declared flip differences, flip `git diff --stat`), 9.1 |
| R22-388-06 | MED | P6-I-3 ((a) static, (b) mandatory with three DSN overrides, beacon intercept, reset click, Classic-under-fault baseline; (c) never sufficient), E1-early pilot, E6 |
| R22-388-07 | MED | 9.3 (`<serving>`/`<prior>`, named release id, step 5a), 9.2 (first non-Classic release-route build, exit codes, re-save authority), L3 and exit census (section 5) |
| R22-388-08 | MED | R2 (exceptions by ID, accepted by name, "NOT PASS WITHOUT EXCEPTIONS"), 9.1 |
| R22-388-09 | MED | E9 and section 6 (every declared width where the region overflows; "fits" with the numbers) |
| R22-388-10 | MED | Issue plan 7k created in this planning commit with a single "Resume point" row; S0 gate |
| R22-388-11 | MED | P6-I-4 and E5 scoped to `main#main`; 9.1 declares the header field; owner point OD-1 (9.5) gates S2 |
| R22-388-12 | LOW | Rule 8.2 (`ds-p6-` prefix with a static test; `:has()` not pre-approved) |
| R22-388-13 | LOW | P6-I-6 (AFLW 404 trail declared; R7-388-11 invariant extended) |
| R22-388-14 | LOW | 9.3 step 4 |
| R22-388-15 | LOW | S4v row |
| R22-388-16 | LOW | E3 element list |
| R22-388-17 | LOW | S0b, P6-I-9 |
| R22-388-18 | LOW | R5, "readiness head" defined, P6-I-10 (shared flip PR and deploy) |
| R22-388-19 | LOW | E3 (`/aflw/<unmatched>` frames) |
| R22-388-20 | LOW | S0b (free disk, release count and retention) |
| R22-388-21 | INFO | Recorded; not fixed (out of scope: `tools/build/resolve-site-design.ts:85` message names the wrong file) |
| R22-388-22 | INFO | P6-I-10 pin corrected to `:319-325` |
| R22-388-23 | INFO | Recorded; page line counts and `reference/README.md:28-39` unverified by the reviewer |
| R22-388-24 | LOW | Verification pass: 9.3 step 5a re-saves and checks `<serving>`; P6-I-11 `--expect <serving>` |
| R22-388-25 | LOW | Verification pass: section 3 names the P6-I-10 flip differences as the only flip-head exception |
| R22-388-26 | INFO | Verification pass: the `main#main > .empty` frame assertion placed at E1-early (section 1) |

Rulings: accept P6-I-2, 5, 7, 8, 13, 14; accept with amendment P6-I-1, 3, 4, 6, 9, 10, 11, 12, 15 (marked in section 2).

## 16. Approved remediation and ISSUE-398 (rev 41, 17 Dec 2026; launch review applied)

**Launch review R0: PASS-WITH-MED** (`REVIEW-issue388-p6-R0-remediation.md`, R23-388-01 to -14: 9 MED, 3 LOW, 2 INFO); every MED is applied below.

Authority: `issues/open/AFLDB-ISSUE-388-evidence/p6/OWNER-DECISIONS-20261217.md` (verbatim, binding over this file). It is the owner ruling that
rule 8.2 asks for on P1-P5 pages, for the ten items of 16.1 only. Other owner answers: gate A = **A1** (admin 21 per window, disabled until the
signed-in test is ready); E6 as amended **met**, ISSUE-399 stays open; gate R **withheld** for all three designs; health rows 63-68 **KEEP**; P5 and P6
backups kept until P6 closure. No readiness flip, no live switch, `/beta` Classic, no production.

### 16.1 Items, intended fix and closing measure (light and dark; a finding closes on a measured fix, never on a lower grade)

| Item | Route | Intended fix (CSS rooted at the design wrapper and `[data-ds-page]`, unless stated) | Closes when |
|---|---|---|---|
| F-S7-01 FR, SD, CA | `/draft/[year]` "Drafted from" field | `div:has(> input#origin)` (the filter grid cell; no Classic class, so the scope allowlist is unchanged) takes `grid-column: 1 / -1`, and `span 2` only from 560px, where the panel always holds two tracks; the hidden clear button leaves layout while the placeholder shows (F-M7-01 rule). Text unchanged | Every text placeholder of the panel: font >= 12 px, clearance >= 4 px in the rendered text area at 360, 390, 760, 761, 834, 1440 and at the new breakpoint +/-1; no page overflow; track count of each `.filter-grid` equal to base, no other field narrower, panel `scrollWidth <= clientWidth`; filter order, labels and submitted fields unchanged |
| F-S7V-S03-1 FR | `/coaches/compare` Career | Totals table only (`table:has(tr > th[scope="row"] ~ th[scope="row"])`): below 1000px smaller side padding and wrapping text, so the four cells fit | All six values of both coaches wholly inside the table window at scroll 0 at 360 and 390 (or `scrollWidth <= clientWidth`); the same at 760-1440; the Biggest win and loss and Venue history tables equal to base |
| F-S7V-S07-1 FR | `/coaches` name links | `[data-ds-page="coaches-index"] .ds-table tbody th a` gets the design's plain-link cue: underline at rest, accent on hover | `text-decoration-line: underline` at rest; link text contrast >= 4.5:1 in both schemes; focus ring unchanged; `thead` sort links stay un-underlined. Every other Footy Record page with a row-header link is listed and, if not fixed, gets its own exception row (no widening) |
| F-S7V-S17-1 CA | `/venues/[slug]` record board | Pinned label column wraps inside a measure, the figure cell is narrower or wraps between words | Every Figure value whole in the window beside the pinned column at scroll 0 at 360 and 390; row label whole at 0, mid, max |
| F-S7V-S19-1 CA | `/hall-of-fame` All inductees (`[data-ds-table="all-inductees"]`) | Same approach: name wraps in a measure, cell padding reduced on phones; a scroll cue | Name, Status (Legend and REMOVED badge with all four borders) and Category whole at scroll 0 at 360 and 390; Club and Career reachable; name pinned at 0, mid, max; the Legends table equal to base |
| F-S7V-S20-1 CA | `/venues` | Venue name wraps and phone padding is reduced, so the three columns fit | `scrollWidth <= clientWidth` at 360 and 390, MATCHES header and values whole |
| F-S7-02 FR, SD | `/` hero field at 360 | Clear-button rule as above; SD: less side padding or button on its own row below a measured width | Clearance >= 4 px, font >= 12 px at 320 (recorded), 359, 360, 390, 760, 761; at 1440 unchanged or better |

Outcome list of the owner, applied to every item: where a table still scrolls it has a visible edge cue at rest on the side that has more (checked by
pixels in both schemes), the cue goes at the far end, the region stays focusable and named, the pinned cell is opaque and keeps the row's identity.
Classic is not changed; its own clipping (`/draft/[year]` 1440, `/` 360/390, `/coaches/compare` 390) is recorded as existing. Other LOWs are out of
scope; one resolved as a by-product is recorded. If CSS cannot meet a measure, a small markup change in that design's own presentation module is
allowed; a shared component, Classic CSS, data, wording or placeholder change is not: stop and report first.

### 16.2 ISSUE-398 design (header search on AFLW routes)

- **Existing contract (verified in source):** `scope=aflw` on `/search` -> `aflwOnlySearch` (`src/db/queries/search.ts:804`: players 20, clubs 6; no
  AFL rows, no NL answer, no `nl_search_log` row); `/api/search/autocomplete?...&scope=aflw` -> AFLW clubs and players only. `SearchDesign` already
  renders the scoped states. Reused unchanged; no edit in `src/search/`, `src/db/`, `src/app/` or `SearchBox`.
- **R23-388-03, mechanism:** outside `/search` the three headers render the same element tree as at `220a5859`: inline JSX plus a pure function, no new component, no
  `<Suspense>`. A static test pins the form markup at `/` and `/players/x` to the base string; `/aflw` differs only by the hidden input, label and placeholder.
- **Change:** new client module `src/components/site-design/header-search-scope.tsx`, used by the three header forms. `inAflw(pathname)` adds
  `<input type="hidden" name="scope" value="aflw">` and AFLW wording (label and placeholder name players and clubs only, no seasons, no questions).
  AFL routes keep today's markup and text.
- **(i) `/search?scope=aflw`:** only when `pathname === '/search'` the module reads `useSearchParams()`, **with no `<Suspense>`** (R2 finding F-R2-01 MED, fixed: with one, React
  streamed the AFL fallback first on a result page over 12,800 bytes, so a reader without JavaScript got the AFL form). `/search` is
  `force-dynamic`, so the server HTML already carries the scope (it works without JavaScript) and no static route calls the hook (no client bailout,
  route table unchanged). A missing or other `scope` value is the AFL search, as in `search/page.tsx`. Cost: the field remounts on a soft navigation to or
  from `/search` (unsubmitted header text is dropped there only).
- **(ii) Error and 404 frames:** scope follows the same pathname as the AFLW nav swap. Route-level `notFound()` under `/aflw` is measured. Error frames under `/aflw` show the
  AFL nav today (F-E1e-03, ISSUE-401), so their header is the AFL search with AFL wording. `/aflw/<unmatched>` is scoped after hydration, AFL without JavaScript. Both are stated
  limits with their own exception row in each packet. **Invariant on every frame and in a static test: hidden scope field, AFLW wording and AFLW nav are all present or all absent**
  (on `/search?scope=aflw` the nav stays AFL by design; field and wording move together). AFLW wording without the scope field is a FAIL.
- **(iii) Client navigation** AFL -> AFLW -> AFL adds and removes the field; tested with the static and the live DOM; hydration errors 0.
- **(iv) Suggestions:** the headers have none today; none are added. Suggestions are verified on the `/aflw` and `/search?scope=aflw` SearchBox.
- **Verify per design:** submitted search from every AFLW route kind, from `/search?scope=aflw` and without JavaScript; results link to `/aflw/...`; empty
  state; a name held in both competitions returns the AFLW identity and no AFL row; AFL pages still unscoped; new wording passes the placeholder rule at
  360, 390, 760, 761, 834, 1440; Classic HTML unchanged. ISSUE-398 resolves only after this passes.

### 16.3 Allowed files (extends section 3 item 6 for this change; compared with `220a5859`)

`src/styles/designs/{footy-record,stats-desk,club-archive}.css`; `footy-record/FootyRecordHeader.tsx`, `stats-desk/TopChrome.tsx`,
`club-archive/Header.tsx` (the form only); the new `header-search-scope.tsx`; only if CSS fails, `footy-record/pages/CoachesIndex.tsx` and
`club-archive/pages/{venue-tables,hof-tables,VenuesIndex}.tsx`. Tests and kit tools as disclosed. Anything else stops the run.

### 16.4 Comparison base, invalidation and re-capture

- **Base:** the Classic readiness-tree build at `53a7bc7d` (same `src/` as DEV `220a5859`), `-cand-20261216T0525Z`; design bases `-{fr,sd,ca}-20261216T0530Z`.
- **Base age (R23-388-06):** `src tools deploy next.config.ts package*.json` have no difference between `53a7bc7d` and `220a5859` (checked 17 Dec). The bases are rebuilt on the day of the
  final-head builds, or proof is recorded that the data did not change between the two build times.
- **Declared Classic differences (R23-388-05; amends section 3 and E1 for this head only):** stylesheet bytes (3.6 (1)); `app/layout-*.js` and any chunk holding the three headers or the
  new module. Bound: the differing modules are only those four; every other chunk, `app/error-*.js` included, is masked-equal; Classic HTML, hydrated DOM, computed styles, fonts, redirects and
  request list equal. Declared, and listed at R7 as a named Classic difference for the owner's acceptance. Anything else is a stop. Section 3 item 1 has the same one exception (three header forms).
- **Carry-forward proof for P1-P5 (R23-388-04; replaces rule 8.3's whole-design invalidation for this change, listed at R7 by name), all three parts required:** (1) normalised HTML of every non-AFLW
  instance except `/search` equal between the old and new build of each design; (2) one instance per P1-P5 route at 390 and 1440: hydrated `[data-ds-header]` equal, hydration errors 0, one control frame
  pixel-equal to the retained frame; (3) the scope test: every changed selector names a 16.1 page id of that design (or the home search class) and sits before the P6 banner. A failure invalidates that
  design's P1-P5 evidence in full. E11 (P5 pw-live) runs again per design.

| Evidence | Ruling | Action |
|---|---|---|
| 16.1 routes, the named design | Invalidated | Re-captured at six widths, light and dark, full page, plus scroll start, mid, max where a table still scrolls; `ph` filter counts |
| `/search`, all states, all designs | Header strip re-captured; body retained by the masked comparison | Top-of-page frame at six widths, light and dark |
| AFLW routes, all designs, header strip (wording changes, geometry must not: same header box under both wordings) | Header strip invalidated; page body retained by proof | One top-of-page frame per AFLW route and of `/search?scope=aflw` (empty, results, no result) at six widths, light and dark; the counted P6 pass runs again and its frames are compared with the retained ones with the header search masked: equal -> body retained, unequal -> the frame is current and is viewed |
| Classic | E1 in full, SC-1 | Run once at the final head |
| R3 live-path, E7 loopback, E9, E10 | Re-run per design | Three design builds at the final head |

Every new frame that is kept as evidence is viewed; then `coverage-manifest.cjs` runs again (current, superseded, retained; GAP 0).

### 16.5 Stages

| Step | Work | Gate |
|---|---|---|
| R0 | `afldb-reviewer` launch review of this section | No CRIT or HIGH; MED applied |
| R1 | Baseline and injection pre-checks on the existing readiness builds (measure before code); then the code and tests: `site-design.test.ts:2941` exempts `header-search-scope.tsx` from the `useSearchParams`/`searchParams` tokens only, with cases for one hook call, no `<Suspense>`, `/search` only, no `@/db/`, `@/search/`, `next/headers` import; the markup pin, the invariant and the scope test above | Focused suite, typecheck, lint gate 338/43, allowlist guard |
| R2 | One final head; builds cand, fr, sd, ca; E1, SC-1; captures; ISSUE-398 checks; E9, E11, R3 | Telemetry ledger = database, 0 untagged, health delta 0 |
| R3v | Frames viewed; findings by measure; manifest GAP 0 | No open MED or above |
| R4 | `afldb-closure`, then one `afldb-reviewer` end-gate over code and frames | Flag report; no open CRIT, HIGH, MED |
| R5 | Push, PR, one guarded merge, verified backup, Classic DEV deploy, E7, smoke, health, tagged-row deletion, workspace archive and cleanup, rollback readiness (previous release `verify` PASS, no rollback run) | Section 10 gates |
| R6 | S6c (E8) prepared on the new DEV release without any sign-in | Census read-only: admin 21 disabled |
| R7 | `p6/OWNER-CHECKPOINT-S7b-<date>.md` with three regenerated packets, every exception on its own row; then stop | Owner |

## 17. Consolidated remediation (17 Dec 2026, owner answers to the S7b checkpoint)

**Authority:** owner prompt of 17 Dec 2026. Approved: all 43 MED findings and the related LOW ones in the named categories (scroll cues, pinned edges, row identity, unreachable columns, link recognition, clipped text,
overlap, responsive faults), P1 to P6, in the three designs only; DECL-01; the carry-forward of unchanged evidence; ISSUE-402 in its own pull request; one verified Classic DEV deploy. Withheld: readiness of all three
designs, any live switch, production. One orchestrator (the main session), one independent final review, one final build per design.

| Step | Result |
|---|---|
| Root causes | Six groups (G1 scroll cue, G2 links, G3 identity and edge, G4 coaching totals, G5 venue record board, G6 cut text); one block per stylesheet, before the P6 banner. Register: `p6/DISPOSITIONS-20261217.md` |
| Tool | `p6/tools/region-audit.cjs` measures every scrolling region of a build: cue by scroll position, naming cell in view, readable window, gap between stuck cells, shared pin text, cut text, plain links, page overflow, status |
| Tests | `tests/site-design.test.ts`: contracts R-1 to R-7 for the block; the P5 contract O-1 still covers the P5 rules |
| Final review | `afldb-reviewer`, read-only, at `681b015e`: PASS-WITH-MED (no CRIT or HIGH). F-001 (13px type in the totals card) fixed by tighter cells at full size; F-002 (AFLW nickname above the AFL club) fixed on the ISSUE-402 branch; F-003 (gaps in the audit tool) fixed and the audit run again. LOW: hover on pinned cells and `em` sizes fixed; a pin gap between 760 and 761 px at fractional zoom, and forced-colors mode, accepted |
| Test reconciliation | The 92 failures and 1 error are environmental (80 no psycopg, 6 no `data/sources`, 6 Windows-only, 1 Windows source map), the same at `b5974982`. With an isolated database the same files fail at both heads for lack of seed data; the files that differed between the two long runs give equal results on fresh databases (15 failures at each, none new) |
| Delta review | `afldb-reviewer`, read-only, `681b015e` to `7a9a035d`: PASS (no CRIT, HIGH or MED). Five LOW accepted: default widths of the audit tool, Stats Desk dates on two lines up to 1599 px, the clock cell without its own hover, a wrap rule that can match any unlabelled three-column table, and an English-name partial at 250. A second delta review, `7a9a035d` to `11eabb7a`: PASS (five LOW, four INFO). Outdated comments corrected; the claim that contract R-7 misses the background and edge does not hold, as R-4 checks every pinned cell |
| Final builds | `11eabb7a`, stamp `20261217T1340Z`: cand `K2FjgkA8USn5agdf7iu3a`, fr `HH_pYbdSe-Ktj6WtVhzSH`, sd `fKDTng1jnC4-W50TPw4_H`, ca `QQBCKiNMfKSeKe041sC9l`. Three earlier sets (`0834Z`, `0953Z`, `1101Z`) were superseded by faults that the audit and the frames showed. The commits after `11eabb7a` change comments and records only |
| Classic | Equal to base: route tables identical; 206 pages, 42 differ by the declared stylesheet links only; 193 pages with equal links; no design font. CSS +5,789 B transferred, +82,207 B decoded, in the design files (DECL-01) |
| Region audit | 82 routes, 13 widths, light and dark: 2,132 loads for each design; 148 further routes: 888 loads for each design. Left, accepted: six Stats Desk tables that overflow by 9 to 12 px at 1024 px, where the shade falls on empty cell padding; repeat players in three record lists, where the player cell stays. These loads ran on `1101Z`; the last commit changed search page rules only (built stylesheets compared rule by rule) |
| Search answers (N-09) | The audit had left out `/search?q=` pages, as each load writes a search log row. Run on 22 questions, it showed that the player, club or coach scrolled away in all three designs. Fixed in `11eabb7a`; 22 questions, 13 widths, light and dark on the final builds: clean |
| Browser tests | P6 set 14 of 14 for each design; P4 and P5 set Footy Record 37 of 37, Club Archive 37 of 37 (the two ISSUE-394 failures are gone), Stats Desk 38 of 38 |
| Test rule changed | `pinRuleProblems` (capture tests, Stats Desk): the owner approved the pin at 760 px and below on 13 Dec, and our plan then required no pinned cell above 760 px. The remediation brief of 17 Dec covers lost row identity at 360 to 1440 px, so a table that scrolls must now keep its naming cell at every width, with the home team or the clock where a date or a quarter is shared. The first run of the final builds failed on the old rule (81 reads above 760 px, 48 reads that counted one cell for each row); no other check failed |
| Sweep | 588 cells for each design: no new failure; Footy Record 60, Stats Desk 136 and Club Archive 60 earlier failures now pass |
| Frames | `p6/results/r8-coverage.md`: gaps 0 |
| Merge | PR #74, one head-guarded call: `origin/main` = `3208d92971303275e7910e4a6ae992344f92b43c` |
| DEV | Backup verified by a test restore; `sync-dev.ps1` assess READY, execute exit 0; `3208d9297130-xT7plZUB6SQmhSgDQYl_E` on four workers, Classic. 186 pages and 206 SEO comparisons equal before and after (a first pass that read the cache from before the deploy was discarded); ISSUE-398 4 of 4, ISSUE-402 11 of 11, smoke 24 of 24 |
| Telemetry | 2,001 tagged rows: 1,995 matched to a ledger line, 6 from the ISSUE-402 browser check (same tag, no ledger). Deleted in one verified transaction, 0 left, 2,294 other rows unchanged. Health rows 72: 71 and 72 (17 Dec 07:05Z) are failed actions from an old `/admin/admins` tab, not from this work |
