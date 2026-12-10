<!-- DOC | Execution plan for AFLDB-ISSUE-388 phase P1b: shells, design CSS, fonts, primitives, TOOL_NAV, verification -->
<!-- DOC-DATE: 2026-12-09 -->
# AFLDB-ISSUE-388 P1b execution plan (afldb-orchestrator, 9 Dec 2026)

Contract: `issues/open/AFLDB-ISSUE-388.md` rev 8, section 4 row P1b, sections 3.3-3.9, 5.1-5.6, 6, 7.
Owner instruction 9 Dec 2026: "Start P1b on a fresh branch from main". Branch `claude/issue-388-p1b` from
`origin/main` `f76904ad` (worktree `D:\dev\afldb-issue-388`), local commits only; no push, PR, merge or deployment.
This file states HOW P1b is executed and the interpretations the plan leaves open. It does not redesign the plan.

## 1. Interpretations to confirm in the launch review

| ID | Plan text | Interpretation for P1b |
|---|---|---|
| I-1 | 3.9 lists seven primitives; 4 says P1b "primitives"; R4-388-03 deferred `format.test.ts` to P1b | P1b builds and tests `StatValue`, `ClubIdentity`, `RoundLabel` (`tests/format.test.ts`: null/undefined -> not recorded with hidden text, 0 -> 0, Classic markup of `formatStat` unchanged; Bears and Lions distinct by id; null era year renders nothing). `StatGroupSwitcher`, `PinnedColumnTable`, `SeasonCards`, `LineageStrip` have no consumer before P2/P3 and cannot be visually evidenced in P1b: they are built and tested in the first phase that renders them. The "Brownlow states in each design" case has no subject before P4 (no Brownlow presentation exists): deferred to P4. |
| I-2 | 3.8 "Six families"; SPEC.md gives Stats Desk IBM Plex Sans 400-700 and Plex Mono 400-600 | Stats Desk reuses Classic's already-loaded `--font-plex-sans` (400/500/600) and `--font-plex-mono` (400/500). Classic's font calls are NOT changed (any change alters Classic's `<head>`/CSS). SPEC weights 700 and Mono 600 map to 600 and 500: a declared difference from the board, recorded in the evidence. The six new families (Barlow Condensed, Barlow, Source Serif 4, Libre Caslon Text, Libre Franklin, Courier Prime; SIL OFL 1.1) are `next/font/google`, `preload: false`, `display: 'swap'`, variable classes on the wrapper only, in one module `src/lib/site-design-fonts.ts`. |
| I-3 | 3.4 "every design rule is scoped to `.site-design[data-site-design="x"]` or `body:has(> .site-design[...])`" | Each design has `src/styles/designs/<design>.css`. One shared file `src/styles/designs/frame.css` carries the token neutralisation and typography reset common to all three; its every selector begins `.site-design[data-site-design]` or `body:has(> .site-design[data-site-design])`. The CSS-scope test accepts exactly these two prefixes in `frame.css` and the `="<design>"` forms in a design's own file; every class and at-rule name defined starts `ds-`. |
| I-4 | 3.4 "the wrapper declares the complete token set on itself" | Every custom property declared by `globals.css` and by the five presets in `themes.css` (and `layouts.css`, if any) is redeclared on the wrapper for light and dark, so Classic-fallback page bodies render in the design's palette and no preset reaches inside the wrapper. Proven by the "preset and layout equality runs" (5 presets x 2 layouts, set client-side; computed styles of `html`, `body` and the element list inside the wrapper identical across all 10). |
| I-5 | 3.7 "Items come only from `src/lib/site-nav-model.ts`" and SPEC nav vocabularies | Hrefs come only from `PRIMARY_NAV` / `AFLW_PRIMARY_NAV` / `QUICK_TABS` / `TOOL_NAV`. Design-specific labels (Club Archive "People" for `/players`, "Grounds" for `/venues`, "Drafts" for `/draft`; Stats Desk "VFL/AFL" for `/`) live in one map `DESIGN_NAV_LABELS` in `site-nav-model.ts`. SPEC's "Eras" has no route and is omitted (declared). Parity rule per design: at 1440, 834 and 390 every `PRIMARY_NAV` item (under `/aflw`: every `AFLW_PRIMARY_NAV` item) and every visible `TOOL_NAV` item is reachable (directly or behind the design's More / menu / drawer). |
| I-6 | 3.7 Club Archive "breadcrumbs" | The shell renders a section-level trail (Home > section label) from the nav model, plain markup with NO JSON-LD (5.6 item 5 requires JSON-LD equal to Classic). Page-level trails stay the pages' own until their phase. |
| I-7 | 3.7 compare tray (D-388-4) | Stats Desk only; client component; `localStorage['afldb-compare']` holds at most two numeric player ids (the compare page takes `a` and `b`); a pure `compareTrayHref(ids)` builds `/players/compare?a=<id>&b=<id>` and refuses non-numeric ids. No "add" control exists before P2 (profiles); the "two players" capture state seeds `localStorage`. |
| I-8 | 3.7 Grid Solver entry | `TOOL_NAV = [Search /search, Compare /players/compare, Grid Solver /grid-solver (audienceGated)]`; `toolNavFor(gridAudience)` keeps Grid Solver only for `'public'`. `getGridAudienceForNav()` (same cached row as `getSiteTheme`, any failure -> `'omit'`). The root layout calls it ONLY in the non-Classic branch, so a Classic render reads nothing new. |
| I-9 | 5.4/5.5 "re-run with a non-Classic design incl. the cold route" | One design, Stats Desk (canvas recommendation), carries 5.4 items 1-5 and the preview spec; the witness is `data-site-design="stats-desk"` plus the banner. 5.6 items 1-3 run for all three designs. 5.6 item 4 (unmatched URL, no hydration error) is cheap and is run too; item 5 is P2 onward (no converted page body in P1b). |
| I-10 | 5.3 P1b states | Captured in preview on the candidate: consent unanswered at 390/1440; Footy Record menu, Stats Desk bottom tabs and rail, Club Archive Tools drawer open at 390; compare tray empty and with two players; theme toggle switched; system-dark and system-light frames on `/` at 390 and 1440; empty search result (`/search?q=zzqxv`); not-found; banner on, off, "preview ended" (off = the 5.6 anonymous captures). Player not-recorded cells appear in the Classic-fallback body (`/players/jack-dyer-6244`). |

## 2. Frame shape

`SiteFrame` keeps the staff branch exactly as P1a. Its public branch becomes
`<div class="site-design ds-root <font vars>" data-site-design="x">{shell.before}<main id="main" class="ds-main">{children}</main>{shell.after}</div>`
with the skip link first in `shell.before`, the preview banner after it, `children` placed once. Shells are server
modules `src/components/site-design/<design>/Shell.tsx` returning `{ before, after }`, chosen by a registry
`src/components/site-design/shells.tsx`; pathname-aware pieces (active section, AFLW swap, menus, drawer, tabs,
tray, breadcrumbs) are small client components inside the shell. Overlays render inside the wrapper (no portals).
Each shell renders `ThemeToggle`, a GET search form to `/search` (`name="q"`), the footer lines from
`getSiteFooter()`. The Classic branch of `src/app/layout.tsx` is not edited at all (P1a F2: tree shape).

## 2a. Shell test-hook contract (binds S3 shells and the S4 capture spec)

- Every rendered nav link carrying a model item: `a[data-ds-nav-item]` with its `href`; primary items inside an element
  `[data-ds-nav="primary"]`, tool items inside `[data-ds-nav="tools"]` (a shell may have several of each: desktop bar,
  rail, menu, drawer, tabs).
- Every control that reveals hidden nav (Footy Record menu or More, Stats Desk tabs "More"/rail toggle, Club Archive
  Tools drawer): `button[data-ds-toggle="<name>"]` with `aria-expanded` and `aria-controls` naming the panel; the panel
  carries `data-ds-panel="<name>"` and is `hidden` when closed. Names: `menu` (FR), `more` (any desktop/tablet More),
  `rail` (SD), `tools` (CA).
- Stats Desk bottom tabs: `nav[data-ds-tabs]`. Compare tray: `[data-ds-compare-tray]` with `data-ds-compare-count="<n>"`
  after mount, its link `a[data-ds-compare-link]` (absent when empty).
- Club Archive section trail: `nav[aria-label="Section"][data-ds-trail]` (not "Breadcrumb": pages own that name).
- Search form: `form[data-ds-search][action="/search"][method="get"]` with `input[name="q"]`.
- Masthead/header root: `[data-ds-header]`; footer root: `[data-ds-footer]`.
- Parity rule the spec asserts per design and viewport: after opening every visible `[data-ds-toggle]`, the set of
  visible `a[data-ds-nav-item]` hrefs contains every `PRIMARY_NAV` href (under `/aflw`: every `AFLW_PRIMARY_NAV` href)
  and every `toolNavFor(<stored audience>)` href.

## 3. Steps

| Step | Owner | Scope | Acceptance |
|---|---|---|---|
| S0 | reviewer | Launch review of this plan against rev 8 | No CRIT/HIGH |
| S1 | worker A | `site-nav-model.ts` (`TOOL_NAV`, `toolNavFor`, `DESIGN_NAV_LABELS`, `compareTrayHref`), `getGridAudienceForNav`, `StatValue`/`ClubIdentity`/`RoundLabel`, `site-design-coverage.ts`, tests in `site-design.test.ts` and `format.test.ts` | focused vitest, typecheck |
| S2 | worker B | fonts module, `frame.css`, shell registry, `SiteFrame` public branch, layout non-Classic branch, CSS-scope test | typecheck; scope test; Classic branch diff empty |
| S3 | workers C, D, E (parallel, disjoint files) | Footy Record, Stats Desk, Club Archive shells and CSS (light + dark), from `reference/` boards and SPEC.md | typecheck, scope test, local dev-render sanity |
| S4 | worker F | capture spec P1b passes (per-design preview, states, nav parity, preset/layout equality, system scheme), preview spec design parameter, host kit under `p1b/tools` | spec lists, typecheck |
| S5 | orchestrator (+ worker) | DEV host: workspaces base (`f76904ad`), cand, fr, sd, ca; 5.1 Classic comparison; preview captures; 5.4; 5.5; 5.6 items 1-4 per design; temp admin lifecycle; search-log tag | evidence `p1b/` |
| S6 | closure | independent typecheck, focused tests, visual checklist | flag report |
| S7 | orchestrator | records, local commits | trackers synchronised |

## 3a. Authorisation for this run (R5-388-05), verbatim from the main session's launch brief, 9 Dec 2026

Owner instruction: "Start P1b on a fresh branch from main". Push, PR, merge and any deployment (DEV or production) are
NOT approved. Authorised for this task: "Workstation: edit repo files in the worktree; local git add/commit/status/
diff/log on `claude/issue-388-p1b` (no push/PR/merge/force/reset); focused `npx vitest run`, `npm run typecheck`,
`npm run lint:gate`, `npm run preflight -- --mode implementation --issue 388`, `tests/sync-dev-static.test.ps1`, node
scripts, Playwright." "DEV host streamanator ...: NEW disposable workspaces only (`/mnt/ssd/afldb-i388-p1b-<label>-<UTC>`,
refuse existing); ship commits as a git bundle; `npm ci --include=dev`; copy the live checkout's `.env` 0600 (read only);
builds (including `AFLDB_SITE_DESIGN=<design> AFLDB_SITE_DESIGN_ALLOW_UNREADY=1` per 5.6); serve on loopback ports only
(never 3100/8090); integration tests only against `AFLDB_TEST_DATABASE_URL` (must end `_test`). Keep the workspaces at
the end ... stop the servers; leave deletion to the owner and list them." "Temporary admin `auth_users.id` 21 ... reset
its password and TOTP with the repo's own admin tool (secrets only in 0600 files, never printed), sign in only to
loopback builds, and at the end revoke all its sessions through the tool's revoke path, confirm zero active, delete the
secret files. Keep the account and every audit row." "`/search` renders ...: tag them `run_tag = 'afldb-issue388-p1b'`
and report the count; do NOT delete them (not approved this time)." NOT authorised: push/PR/merge; `sync-dev.ps1`
execute or assess, `release.mjs build|promote`; anything in the live checkout, `afldb.service`, timers or the live site
(no requests to :8090 or :3100); production; any other DB write; saving a site design in admin on afldb_dev; sudo;
`wsl`; deleting workspaces or the temp admin.

## 3b. Launch-review dispositions (`PLAN-issue388-site-designs-REVIEW-p1b.md`, PASS-WITH-MED)

- **R5-388-01 (scope-test grammar).** Accepted as the review's section 3.1: parsed with `postcss`; each selector of a
  list checked; descends `@media`/`@supports`; refuses `@import`, `@font-face`, nesting and any other `:root`/`html`
  selector. A selector = optional theme anchor (`:root[data-theme='dark'] ` or, inside `prefers-color-scheme: dark`,
  `:root:not([data-theme='light']) `; light equivalents likewise) + one of the file's prefixes (R5-388-02). Classes:
  `ds-*`, `site-design`, or a short allowlist of Classic classes kept in the test with a reason each
  (`consent-banner`, `btn`, `container`, `panel`, `split`, `skip-link`, the preview banner's, error/not-found classes as
  needed). Every `@keyframes`/at-rule name `ds-`. Negative fixtures, one per refusal.
- **R5-388-02 (no reliance on source order).** Wrapper classes `site-design ds-root ds-<design>`. Prefixes:
  `frame.css` `.site-design.ds-root[data-site-design]` (0,3,0) and `body:has(> .site-design.ds-root[data-site-design])`
  (0,3,1); `<design>.css` `.site-design.ds-root.ds-<design>[data-site-design="<design>"]` (0,4,0) and the `body:has(> …)`
  form (0,4,1). Both beat every preset rule (max 0,3,0 / 0,2,1), and a design file beats `frame.css` at the same anchor.
  `frame.css` declares NO custom properties and has NO theme anchor (tokens live only in design files), so a frame rule
  never meets a design token rule. The scope test asserts the exact prefixes per file, which fixes the specificity.
- **R5-388-03 (what equality measures).** Element list per design frame: `html`, `body`, the wrapper, `main#main`, first
  `h1`, first `th`, first `td`, first `a` inside `main`, first `.split` on `/` (and first `.panel` where present), and in
  a consent-unanswered context `.consent-banner` and its first button. A required element missing is a FAIL. Static
  vitest: every custom property declared under a `:root` selector in `globals.css` and `themes.css` is declared by each
  design's light wrapper rule, and each one any Classic dark block sets is declared by both of the design's dark rules.
  The consent banner (outside the wrapper) is restyled by `body:has(> <design prefix>) > .consent-banner`, which
  redeclares the tokens it reads.
- **R5-388-04 (criterion table).** Section 4 below. P1b is reported "implemented; exit criteria PENDING (PR, review,
  DEV deploy; owner eyeball)" — never complete in this run.
- **R5-388-05.** Section 3a.
- **R5-388-06 (I-1).** Accepted. Issue rev 9 amends the P1b row: `StatGroupSwitcher`, `PinnedColumnTable`, `SeasonCards`,
  `LineageStrip` move to P2 (P3 reuses `LineageStrip`); the Brownlow-in-each-design case moves to P4; the 5.2
  `format.test.ts` row is annotated. `StatValue` drives "not recorded" from `value === null || value === undefined` only;
  `0` renders `0` in every design.
- **R5-388-07 (Stats Desk weights): option B.** Two more calls in the fonts module, `IBM_Plex_Sans` weight 700 and
  `IBM_Plex_Mono` weight 600, `subsets: ['latin']`, `preload: false`, own variables (`--font-ds-plex-sans-700`,
  `--font-ds-plex-mono-600`); `layout.tsx:28-46` untouched. Stats Desk composes `font-family` from the Classic
  variables plus these. Matches the board; cost is inert `@font-face` bytes, recorded in 5.1(d).
- **LQ5-1.** No unit test imports the fonts module: `src/lib/site-design-fonts.ts` is imported only by
  `src/app/layout.tsx`, which passes the wrapper's font class string to `SiteFrame` as a prop; shells never import it.
- **LQ5-2.** Libre Caslon Text: one call weights 400/700 normal, a second call 400 italic (own variable); if the build
  still fails, italic is dropped and declared.
- **LQ5-3.** Moot under option B.
- **LOW R5-388-08..11.** Declared in the evidence: "How the data works" is `/about`; "Puzzles" groups `TOOL_NAV`'s Grid
  Solver in Footy Record's menu; under `/aflw` the shells swap to the AFLW lists and keep `TOOL_NAV` and the search
  form (site-wide); Club Archive's section trail can sit above a page's own trail until that page's phase. Tray ids are
  canonical positive int4 (`/^[1-9][0-9]{0,9}$/`, ≤ 2147483647), read from storage after mount only. S2 ships
  placeholder shells implementing the shell contract so S2 typechecks alone. An added `<script>` in Classic HTML is
  caught by 5.1 and would be a FAIL.

## 4. P1b exit criteria and how this run evidences them (R5-388-04)

| # | Criterion | How | State in this run |
|---|---|---|---|
| E1 | Classic equals baseline (5.1) | Same-day base `f76904ad` vs candidate, both `npm run build` (db → classic): route table; 13 routes normalised (11 public + `/admin/login` + `/beta` vs base and the data-free ones vs P1.0; `/admin` and `/admin/settings` as same-day pairs, hashes only); no new font link, no new script; CSS bytes of `/`; non-388 commits `ecebec07..f76904ad` listed | RUN |
| E2 | Captures (5.3), public | Preview on the candidate (4-worker traced loopback cluster): 9 public routes x 3 designs x 3 viewports x 2 stored schemes = 162; plus system-dark/system-light on `/` at 390 and 1440 per design (12); states: consent unanswered at 390/1440, FR menu / SD tabs+rail / CA drawer open at 390, tray empty and with two players (SD), toggle switched, preview-ended banner | RUN; dark, 834 and no-reference frames need the owner's eyeball → PENDING owner |
| E3 | Captures (5.3), staff | `/admin`, `/admin/settings` in preview of each design (3 x 3 x 2 = 36): no `.site-design`, computed styles equal to the base. `/admin/login` and `/beta`: anonymous captures on each env-unready build (3 x 2 x 3 x 2 = 36): no wrapper, computed styles equal to the baseline | RUN |
| E4 | CSS-scope and computed-style tests | vitest scope + token-completeness; capture spec nav parity (incl. AFLW swap) and preset/layout equality (5 x 2 per design) un-skipped | RUN |
| E5 | 5.4 items 1-5, design witness | Stats Desk preview on the candidate cluster: items 1, 2, 3 (+ after-window repeat, 3600 s), 4 (cold slug untouched by any earlier capture or check on that build), 5 | RUN |
| E6 | 5.5 with a non-Classic design | Preview spec with Stats Desk on the candidate through `http://localhost:<port>` | RUN (loopback build); DEV cluster PASS 10 Dec (`p1b/ADDENDUM-20261210-dev-deploy.md`) |
| E7 | 5.6 items 1-3 per design (+ item 4) | Three env-unready workspaces: route table vs base; `site-design-check --expect <design> --workers 4` incl. an on-demand slug outside the prebuilt 500; anonymous, consent-unanswered captures of the 9 public routes x 3 viewports x 2 schemes; unmatched URL with no hydration error | RUN |
| E8 | R-388-18 / R2-388-10 redeploy observation | A preview cookie jar minted on the candidate replayed against an env-unready build: no banner, that build's live witness, `x-nextjs-cache` present | RUN (loopback); DEV 10 Dec: observation only (issue plan rev 14), preview survived the in-place redeploy (P1b-F6) |
| E9 | PR, review, DEV deploy (issue `:345`) | Owner-approved DEV deploy through the gate | DEV deploy PASS 10 Dec; review and merge PENDING owner |

## 4b. Risks noted at launch

- Classic DOM equality (P1a F2): the Classic branch is not touched; only stylesheet links change (declared 3.6 item 1).
- New `@font-face` and design CSS ship on every route (LQ-1): bytes recorded; no font preload link on Classic.
- `next/font/google` downloads at build time on the DEV host (Classic already does).
