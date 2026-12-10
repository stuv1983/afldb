<!-- DOC | Plan review at launch of AFLDB-ISSUE-388 phase P1b: execution plan interpretations I-1 to I-10 and P1b readiness -->
<!-- DOC-DATE: 2026-12-09 -->
# REVIEW p1b: AFLDB-ISSUE-388 site designs, plan rev 8, phase P1b launch (afldb-reviewer, 9 Dec 2026)

Scope: (a) the execution plan `documentation/plans/PLAN-issue388-p1b-execution.md` (55 lines) against the contract
`issues/open/AFLDB-ISSUE-388.md` rev 8 (read in full) and the owner decisions D-388-1 to D-388-9; (b) whether P1b
can be built and proven as planned, against the code on disk and Next 16.3.1 under `node_modules/next/dist`.
The design and the owner decisions were not reopened. Read-only: no command run, no agent spawned, no code and no
plan edited. "Plan `:N`" is the execution plan; "issue `:N`" is the contract.

## 1. Verdict

**PASS-WITH-MED.** 0 CRIT, 0 HIGH, 7 MED, 4 LOW, 1 INFO. P1b may start. S1 may begin at once. R5-388-01, -02
and -03 are resolved **before S2 writes `frame.css` and the CSS-scope test** (they bind workers C, D and E, who
would otherwise each settle them differently). R5-388-07 before the Stats Desk CSS. R5-388-04 and -05 before S4
and before the first command. R5-388-06 is recorded before S7.

Under the owner instruction quoted at plan `:6-7` (no push, PR, merge or deployment) **P1b cannot be exited in
this run**: issue `:345` makes a PR, a review and a DEV deploy part of every phase. It can be implemented and
evidenced on loopback, and must be reported "implemented, exit criteria PENDING" (R5-388-04).

## 2. Findings

| ID | Grade | Evidence | Statement | Recommended disposition |
|---|---|---|---|---|
| R5-388-01 | MED | Plan `:16`; issue `:202-205`, `:216`, `:318-320`, `:417`; `src/styles/globals.css:71`, `:98` | The scope test as worded ("every selector **begins** with" one of two prefixes; "every class ... defined starts `ds-`") rejects rules the contract requires: dark tokens keyed on `<html data-theme>` (3.8), and the consent-banner rule 3.4 itself names. Three parallel workers will each work around it. | Detail 3.1. Fix the accepted grammar and the class policy before S2. |
| R5-388-02 | MED | Plan `:16-17`; issue `:217`; `src/styles/themes.css:50`, `:111`, `:178`; `src/app/layout.tsx:5-18`; `flight-client-entry-plugin.js:505-518`, `:533`; `config/blocks/css/index.js:545` | Both accepted prefixes **tie** on specificity with the three preset rules that are not tokens, and `frame.css` ties with each design file. Source order in the built sheet is not something Next guarantees. Issue `:217` requires the design to win by specificity. | Detail 3.2. A written specificity rule plus one test. |
| R5-388-03 | MED | Plan `:17`; `tests/admin-nav/site-design-capture.spec.ts:48-52`, `:174`; `src/styles/globals.css:1897-1908`; `src/app/layout.tsx:248`; `.split` at `src/app/page.tsx:110`, `:200` and `src/app/aflw/page.tsx:101`, `:139`, `:220` | "The element list inside the wrapper" is undefined. Inherited from the capture spec, four of its ten entries are Classic-only and return null in a design frame, and nothing covers `.split` or the consent banner (which sits **outside** the wrapper and reads `:root` tokens). The equality run can pass while a preset is visibly applied. Token completeness (I-4) has no check at all. | Detail 3.3. |
| R5-388-04 | MED | Plan `:45-47`, `:6-7`; issue `:345`, `:352`, `:444-447`, `:465-466`, `:490`, `:581`, `:597`, `:641`; p1a `README.md:34` | S5 is one line. It has no criterion-by-criterion table and no RUN/PENDING state (R4-388-08, repeated). Eight exit items are missing or cannot be run as written. | Section 6. Write the table into the plan before S4; report against it. |
| R5-388-05 | MED | Plan `:45`; CLAUDE.md §9, §10, §12 and the third pinned deviation; p1a `README.md:56-66` | S1 to S6 run commands (vitest, typecheck, five builds on the DEV host, Playwright) and S5 writes to `afldb_dev` (a temporary admin, audit rows, `nl_search_log` rows and their deletion). The plan records no authorisation for any of it. P1a's approvals were given per task. | The orchestrator records the owner's authorisation verbatim (commands, DEV-host workspaces, each database side effect and its clean-up) before the first command. Without it, every command is proposed to the user and the criterion is PENDING. |
| R5-388-06 | MED | Plan `:14`; issue `:336-337`, `:352`, `:355`, `:419`, `:636` | I-1 moves four primitives and the Brownlow case out of P1b. Sound in substance, but it changes an owner-approved phase row ("primitives", unqualified) and re-defers a case that R4-388-03 had deferred **to** P1b. Unrecorded, nothing obliges a later phase to build them. | Detail 3.4. Accept, with a named receiving phase per item written into the issue (rev 9) and stated plainly in the phase report. |
| R5-388-07 | MED | Plan `:15`; `reference/boards/sd-home.dc.html:12`, `:25`, `:43`; `reference/SPEC.md:53-54`; `font-data.json:6900-6906`; `src/app/layout.tsx:34-46` | I-2 is consistent with 3.8 (six **new** families; Stats Desk is not among them). But the board uses weight 700 and loads Plex Mono 600. A Stats Desk rule that asks for a weight heavier than the loaded faces gets a substituted or synthesised face. | Detail 3.5. Choose A (map down, guarded and declared) or B (two more `preload: false` calls) before the Stats Desk CSS is written. |
| R5-388-08 | LOW | Plan `:18-19`; `sd-home.dc.html:32`; `fr-home.dc.html:51`; `src/lib/site-nav-model.ts:42-46`; `src/app/search/page.tsx:82-83` | I-5 declares only "Eras". Also off the nav model: Stats Desk "How the data works", the Footy Record "Puzzles" group label. Under `/aflw` the shell's search form and `TOOL_NAV` lead to AFL surfaces. I-6: a Club Archive page shows the shell trail and the page's own `Breadcrumbs` until its phase. | Declare each in the reference-difference record. Give the shell trail its own accessible name. State the `/aflw` behaviour (search has `scope=aflw`). |
| R5-388-09 | LOW | Plan `:20`; `src/app/players/compare/page.tsx:70-71`; issue `:492-494` | `localStorage` is reader-controlled. "Refuses non-numeric ids" admits `007`, `1e3`, `2147483648`. What the tray shows for a seeded id is unstated. A tray that reads storage during render mismatches on hydration (5.6 item 4). | Canonical positive int4 only (`parseCanonicalId`, `src/lib/params`), two distinct ids. Read storage after mount. Render any stored label as text only. |
| R5-388-10 | LOW | Plan `:42-44` | S2 typechecks a registry whose three shells arrive in S3. S4 writes a design-agnostic spec with no agreed hooks. S3's "local dev-render sanity" is not an acceptance check (CLAUDE.md §15 forbids prose approval). | S2 ships typed placeholder shells and the hook contract (stable `data-ds-*` attributes for menu button, drawer, tabs, tray, nav landmarks). S3's acceptance is typecheck plus the scope test; visuals are S5. |
| R5-388-11 | LOW | Plan `:51`; issue `:289-295`; `baseline/tools/normalise-html.cjs:10-11`; `webpack-config.js:937-967`; p1a `README.md:35` | "Only stylesheet links change" is unproven. P1a had **one** sheet, so P1b most likely changes that sheet's bytes, not the link count. The shells also add client modules to the root layout's client chunk; an added `<script>` element in Classic HTML is not a declared difference. | 5.1 shows either (the normaliser keeps elements). A changed sheet is the R4-388-10 reading of 3.6 item 1. An added script element is a FAIL that goes to the owner; the frozen normaliser is not edited. |
| R5-388-12 | INFO | Issue `:509-510`; `documentation/plans/_index.md` (no P1b entry); `google/loader.js:101-102` | Implied work: issue rev 9 with a 7f table for these findings and the I-1 to I-10 record; `CHANGELOG.md` `Unreleased`; trackers; `doc-index` (the execution plan is not in the generated index, and this file will not be). All subsets' faces are emitted for each family, so the added CSS is larger than "latin" suggests: record the bytes. | Text and records. `doc-index` is a command (§9). |

## 3. Detail

### 3.1 R5-388-01: the scope test's grammar

Three places where the wording at plan `:16` and the contract disagree:

1. **Theme keying.** 3.8 (issue `:318-320`) keys each design's dark tokens on `data-theme` "with the same three
   paths Classic uses". That attribute is on `<html>` (`globals.css:71`, `:98`). The natural rules are
   `:root[data-theme='dark'] .site-design[data-site-design="x"]` and, inside `prefers-color-scheme: dark`,
   `:root:not([data-theme='light']) .site-design[...]`. Neither **begins** with an accepted prefix. The contract
   says "scoped to" (issue `:202`), not "begins with".
2. **Classic classes.** The contract requires `body:has(> .site-design[...]) .consent-banner` (issue `:202-203`)
   and CSS-only restyling of error and not-found markup (issue `:220`, `:357`). A selector cannot tell a class
   it "defines" from one it targets, so a literal "`ds-` only" check rejects both.
3. **Selector lists.** `.site-design[data-site-design="x"] .ds-a, a:hover` passes a starts-with check on the
   rule and styles every staff link.

Smallest fix, decided before S2: a selector is accepted when, after an optional theme anchor (exactly the two
forms above), it continues with one of the two prefixes. The test parses with `postcss` (`package.json:97`),
checks **each** selector of a list, descends into `@media` and `@supports`, and refuses `@import`, `@font-face`,
nesting and any other `:root` or `html` selector. Classes are `ds-*`, or `site-design`, or on a short allowlist
of Classic classes kept in the test with a reason each. Negative fixtures (one per refusal) prove the test can
fail, as PR41-R3 did for the payload strip.

### 3.2 R5-388-02: specificity ties

| Preset rule | Specificity | Plan's rule on the same element | Specificity |
|---|---|---|---|
| `themes.css:111` `:root[data-site-theme='data-dense'] body` (font-size, line-height) | 0,2,1 | `body:has(> .site-design[data-site-design])`, with or without `="x"` | 0,2,1 |
| `themes.css:50` `:root[data-site-theme='modern'] .panel` (shadow, border colour) | 0,3,0 | `.site-design[data-site-design] .panel`, with or without `="x"` | 0,3,0 |
| `themes.css:178` `:root[data-site-theme='minimal'] .split` (border colour) | 0,3,0 | `.site-design[data-site-design] .split` | 0,3,0 |
| a `frame.css` rule on the wrapper or below it | 0,2,n | the same rule in `<design>.css` | 0,2,n |

A tie is decided by position in the built sheet. That position is not a contract here: CSS reached from the
root layout is collected in module-traversal order (`flight-client-entry-plugin.js:505-518`), re-sorted with a
comparator that is not a total order (`:533`), and extracted with `ignoreOrder: true`
(`config/blocks/css/index.js:545`). In `layout.tsx` the component imports (`:5-9`) precede the three sheets
(`:16-18`), so design CSS imported through a shell module may land before or after `themes.css`.

Failure: Theme "Data Dense" with any design. Body text (and the consent banner, which inherits from `body`) is
13px or the design's size depending on which rule the build emitted last, and it can change between builds with
no source change. Theme "Minimal": the rules of the home page's `.split` (`src/app/page.tsx:110`) vanish or
stay the same way. The `.panel` row is latent: a targeted search found no public page using that exact class
today, but the preset rule exists and the contract names it (issue `:217`).

Rule to write into the plan: **no design or frame rule may rely on source order.** A rule on `body`, `.panel` or
`.split` out-specifies the preset by at least one class (for example the `ds-root` class the plan already puts on
the wrapper, plan `:28`). `frame.css` and a design file never declare the same property on the same element at
equal specificity. One test asserts the first half from the parsed selectors; R5-388-03's run proves the result.

### 3.3 R5-388-03: what the equality run must measure

- **Element list, per design frame:** `html`, `body`, the wrapper, `main#main`, first `h1`, first `th`, first
  `td`, first link inside `main`, the first `.split` on `/` (in the Classic fallback body until P2; a `.panel`
  wherever one is present), and `.consent-banner` with its first button in a consent-unanswered context. A
  selector that is required and missing is a FAIL, never a null that compares equal.
- **Why the consent banner:** it is rendered after the frame (`layout.tsx:248`), so the wrapper's tokens do not
  reach it. It reads `--bg`, `--text`, `--border-strong`, and through `.btn` and `.container` the accent, radius
  and measure, all from `:root`. Failure: Theme "Modern" with Stats Desk shows a blue, rounded consent button on
  a green design. The design's `body:has(...) .consent-banner` rule has to redeclare the tokens on the banner.
- **Token completeness (I-4), static:** one vitest case collects every custom property declared under a `:root`
  selector in `globals.css` and `themes.css` (28 today, `globals.css:14-63`) and asserts each design declares
  every one on its wrapper in the light rule, and in both dark rules every one that any Classic dark block sets.
  Without it a token the capture's 39 properties never touch (`--win`, `--loss`, `--draw`, `--edge-shadow`)
  keeps Classic's value inside a design and no test fails. It also catches a token added to Classic later
  (issue `:676-677`).
- `html` needs no design rule: only custom properties and `color-scheme` vary on it, and neither varies by
  preset in the 39 measured properties (`globals.css:126-130`; `themes.css` sets tokens only on `:root`).

### 3.4 R5-388-06: I-1

Accept. `StatValue`, `ClubIdentity` and `RoundLabel` carry the data rules (NULL is not zero, identity by id) and
are testable now. The other four are presentational with no consumer, and the Brownlow case lands on a criterion
P4 already has (issue `:355`). Conditions: (1) issue rev 9 amends the P1b row and names the receiving phase:
`StatGroupSwitcher`, `PinnedColumnTable`, `SeasonCards` to P2 (the season table of `/players/[slug]`,
`SPEC.md:29`); `LineageStrip` to P2 (`/draft/[year]`, `SPEC.md:30`) with P3 reusing it; the Brownlow case to P4;
(2) the `tests/format.test.ts` row (issue `:419`) is annotated the same way; (3) the phase report says so in its
first lines. The `StatValue` test must drive the "not recorded" branch from `value === null || value ===
undefined`, never from falsiness or from the formatted string, and assert `0` renders `0` in every design.

### 3.5 R5-388-07: I-2

- **A (the plan):** reuse the loaded 400/500/600 and 400/500 faces. Then no Stats Desk rule may request sans
  700 or mono 600 (a scope-test assertion on `font-weight` in `stats-desk.css`), the difference from the board
  is written into the evidence, and the owner sees it at the phase-exit eyeball. Whether Chromium synthesises
  bold for a 600 request on a 500 face is LQ5-3; the assertion makes the answer irrelevant.
- **B:** two more calls in the fonts module, `IBM_Plex_Sans` weight 700 and `IBM_Plex_Mono` weight 600,
  `preload: false`, own variables. `layout.tsx:34-46` is untouched, Classic's class names do not move (they are
  hashed from each call's own CSS, `next-font-loader/index.js:103-104`), and the board is matched. Cost: more
  inert `@font-face` bytes on every route.

Either is within 3.8. The orchestrator chooses and records it.

## 4. The interpretations

| ID | Judgment |
|---|---|
| I-1 | Faithful in substance; a recorded scope move, not a silent one, once R5-388-06 is done. |
| I-2 | Faithful to 3.8. Needs the guard or option B (R5-388-07). |
| I-3 | The generic `[data-site-design]` prefix keeps the staff isolation (no staff document contains the wrapper). Two defects in the test wording and the specificity (R5-388-01, -02). |
| I-4 | Faithful. Unproven as planned (R5-388-03). |
| I-5 | Faithful: the contract outranks a board on nav items, and the parity rule correctly adds what the boards omit (Awards, Coaches, AFLW). Three more omissions to declare (R5-388-08). |
| I-6 | Faithful and required by 5.6 item 5. Duplicate trail to declare (R5-388-08). |
| I-7 | Faithful to D-388-4. Input rule to tighten (R5-388-09). |
| I-8 | Faithful to D-388-2 and 3.7. `getGridAudienceForNav` reads the row the layout already reads (`src/db/queries/site-settings.ts:30`, `:76-97`); calling it only in the non-Classic branch is right. |
| I-9 | Faithful: the exit row says "a non-Classic design". The no-leak mechanism does not vary by design, and all three are rendered in preview and built live under 5.6. |
| I-10 | Faithful to 5.3's state list. Route list and consent state incomplete (section 6). |

## 5. Next.js 16.3.1 answers (from `node_modules/next/dist`)

1. **Does a `preload: false` font emit a preload link or change Classic's `<head>`? No.** With `preload: false`
   the Google loader marks no file for preload (`compiled/@next/font/dist/google/loader.js:101-102`), so no
   emitted file carries `.p` (`build/webpack/loaders/next-font-loader/index.js:72-85`). The manifest lists only
   `.p` files (`build/webpack/plugins/next-font-manifest-plugin.js:28-30`, `:70-79`), and only listed files are
   preloaded (`server/app-render/get-preloadable-fonts.js:18-27`). The preconnect branch
   (`get-layer-assets.js:35-47`) needs an entry with no preloaded file and nothing injected before it; the root
   layout already preloads Classic's three families. `next-size-adjust` is already emitted for Classic
   (`app-render.js:1219-1220`, `:1535`). `subsets` is not required when `preload` is false
   (`validate-google-font-function-call.js:27-29`).
2. **Does a font module reached from the root layout put `@font-face` into every route's CSS? Yes.** A font
   call becomes a CSS import (`next-font-loader/index.js:26-34`), and every CSS module reachable from a server
   entry is collected for that entry's client bundle (`flight-client-entry-plugin.js:491-497`, `:522-527`).
   Staff routes included. This is declared (issue `:219`, `:290-291`).
3. **CSS imported from a Server Component module the layout imports:** collected the same way. Order: see 3.2.
4. **Can the stylesheet link count or order change for Classic?** Not settled statically. P1a measured one
   sheet for `/` (p1a `README.md:35`). Client `splitChunks` leaves webpack's default groups on, with a 20 kB
   floor (`webpack-config.js:937-967`); new CSS reached only from the layout stays in the layout's chunk, so one
   larger sheet is the likely outcome. The 5.1 comparison settles it (R5-388-11).
5. **Classic's font classes on `<html>`** do not move when more calls are added elsewhere: the class hash is
   taken from that call's own CSS (`next-font-loader/index.js:103-104`).

**Library questions handed to the orchestrator (not guessed here):**
- **LQ5-1.** What `next/font/google` does when called without the compiler transform (vitest). If a unit test
  imports a shell module, it imports the fonts module. Keep the fonts module out of unit-test import graphs or
  mock it; confirm which.
- **LQ5-2.** Libre Caslon Text lists weights 400, 700 and styles normal, italic separately
  (`font-data.json:8566-8570`). Whether the 700 italic tuple exists upstream, and what the loader does if it
  does not, cannot be read from the repository. A build failure would be loud; a second call (italic 400 only)
  is the fallback.
- **LQ5-3.** Chromium's synthetic-bold rule for a requested weight above the heaviest loaded face (R5-388-07).

## 6. P1b exit criteria against S5 (issue `:352`)

| Exit item | In the plan | Gap, and what to write into the plan |
|---|---|---|
| Classic equals baseline (5.1) | S5 "5.1 Classic comparison", base `f76904ad` (correct, issue `:386-388`) | Name the 13 routes. `/admin` as a same-day candidate and base pair (R4-388-05). `/admin/settings` is now DOM-comparable to the base, which contains the section. No new font link. CSS bytes of `/`. List the non-388 commits between `ecebec07` and `f76904ad` (issue `:388`). |
| Captures PASS (5.3): 9 public routes per design in preview | S4, I-10 | State the count: 9 x 3 designs x 3 viewports x 2 schemes, plus the state list. |
| Captures (5.3): `/admin`, `/admin/login`, `/admin/settings`, `/beta` in preview of each design | Not named | `/admin/login` redirects a signed-in admin (p1a `README.md:34`), so it cannot be captured in preview. D-388-6 evidence for the login page and `/beta` under a design comes from each **env-unready loopback build**: add both, anonymous, with a no-wrapper assertion and computed-style equality to the baseline. |
| "No reference" frames (dark, 834, states) | Not named | Issue `:320`, `:442-443`: approved only by the owner's eyeball on captures. Until then "captures PASS" is PENDING, not PASS. |
| CSS-scope and computed-style tests | S2, S4 | R5-388-01, -02, -03. Un-skip the two placeholders (`site-design-capture.spec.ts:348-354`). |
| 5.4 items 1-5 with a design witness | S5 "5.4" | Item 2 needs a traced multi-worker loopback cluster. Item 3 includes the repeat after the window (3600 s). Item 4's slug must not be touched by any earlier capture or check on that build. |
| 5.5 with a non-Classic design | S5 "5.5" | Loopback build through `localhost`: RUN. Against the DEV cluster: PENDING (no deployment). |
| 5.6 items 1-3 per design | S5 (items 1-4) | Item 3 requires **consent unanswered**; the capture spec always sets `afldb_consent=declined` (`:174`). Add the mode. `--player` must be outside the prebuilt 500. |
| R-388-18, R2-388-10: "P1b redeploy: no banner, live witness" (issue `:581`, `:597`) | Absent | Run on loopback (a preview cookie jar from the candidate replayed against another build on the same host), or record PENDING until P1b is deployed. |
| PR, review, DEV deploy (issue `:345`) | Excluded by plan `:6-7` | PENDING. S7 records "P1b implemented; exit criteria PENDING", never "complete". |

## 7. Checked and found sound

- The Classic branch (`layout.tsx:185-222`), `<html>` (`:167-173`) and `<head>` (`:174-184`) need no edit for
  the frame at plan `:27-34`. Shell elements built before the `return` and rendered only in the non-Classic
  branch cannot move Classic's tree-position ids (P1a-F2).
- `SiteFrame` (`src/components/SiteFrame.tsx:40-67`) can take the shell as two more server-rendered props; the
  staff branch stays as it is. `isStaffPath` (`site-nav-model.ts:125-128`) is unchanged.
- `/search` reads `q` (`src/app/search/page.tsx:34`); `/players/compare` reads `a` and `b`
  (`players/compare/page.tsx:70-71`); `gridAudience` exists in the settings model (`src/lib/site-settings.ts:290-296`,
  `:661`). `ThemeToggle`'s two faces are switched by `:root`-anchored Classic rules (`globals.css:291-295`), so
  it works unchanged inside a design frame.
- No migration, grant, query file, Server Action, middleware or `src/search/` change is planned or needed.
- All six families exist in this Next version's font data (`font-data.json:1732`, `:1737`, `:4118`, `:8566`,
  `:8571`, `:17319`).

## 8. Files written

Only this file. It was created directly with the two DOC header lines; `new-file` and `doc-index` are commands
(CLAUDE.md §9) and are left to the orchestrator.
