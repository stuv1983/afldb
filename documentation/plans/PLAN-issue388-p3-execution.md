<!-- DOC | Execution plan draft for AFLDB-ISSUE-388 phase P3 season club venue coach pages -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# AFLDB-ISSUE-388 P3 execution plan (DRAFT, orchestrator, 11 Dec 2026)

**State: LAUNCHED 11 Dec 2026; launch review PASS-WITH-MED (0 CRIT, 0 HIGH, 16 MED, 4 LOW, 2 INFO;
`PLAN-issue388-site-designs-REVIEW-p3.md`). Every MED is accepted; sections 8 and 9 below are binding and supersede earlier
text of this plan where they conflict.** Dispositions in the issue plan 7h. Contract: `issues/open/AFLDB-ISSUE-388.md` (section 4 row P3; sections 3.4-3.10, 5.1-5.6 and 5.8; 6a-4 finding V-3; 7g),
plus the P2 execution plan `PLAN-issue388-p2-execution.md`. Sections 1, 3, 4 and 12 of that plan apply **unchanged unless this
file says otherwise**. They cover the early-return page branch (I-1), the resolver call (I-2), no new request reads (I-3), equal
metadata and one Classic `h1` (I-4), club by slug (I-5), one-markup phone patterns in scroll regions (I-6), `StatValue` with
Brownlow text verbatim (I-7), `LineageStrip` (I-8), the parity harness, the prop contract and the host kit. Branch
`claude/issue-388-p3`, from `origin/main` once P2's records PR has merged. Tier T3.

## 0. Scope

- **Routes (section 4 P3):** `/seasons`, `/seasons/[year]`, `/clubs`, `/clubs/[slug]` (Club Archive club and era hub),
  `/clubs/compare`, `/venues`, `/venues/[slug]`, `/coaches`, `/coaches/[slug]`, `/coaches/compare`. Each gets Footy Record (FR),
  Stats Desk (SD) and Club Archive (CA) presentations.
- **Carried finding V-3** (6a-4, INFO): CA `season__390x844__*` round accordions ("Ladder after Round N", "Round N") render as
  large serif headings that dominate the 390 view. P3 gives `/seasons/[year]` a CA body whose round headings sit in the design's
  heading scale, with a 390 capture as proof (E9 below).
- **P2 items to revisit here:**
  - The shared footer sentence ("shown as “—”", `src/lib/site-content.ts:740`) disagrees with the designs' `n/r` glyph (closure
    F-001; P2 EYEBALL). It belongs to Classic, so P3 changes it only through a design-shell override, if the review agrees. The
    Classic text stays as it is.
  - P2-F3: the design stylesheets are over the 500-line soft ceiling. P3 adds per-route styles, so S1 decides whether a shell
    change splits each design file into one stylesheet per page group (the scope tests read by name).
- **Out of scope:** P4-P6 routes, including `/venues/[slug]/matches` (P5); `src/search/**`; SQL; migrations; middleware; auth;
  readiness flips (every design stays not ready); production; the D-R1b CAND6 re-pin, ISSUE-332 G0b, ISSUE-351.

## 1. Points for the launch review (new in P3)

| ID | Point | Proposed reading |
|---|---|---|
| P3-I-1 | `/seasons/[year]` (827 lines, `revalidate = 3600`) and `/clubs/[slug]` (691 lines, `revalidate = 86400`) are the 5.4 ISR witness routes (`/seasons/1964`, `/clubs/fitzroy`) and the `site-design-check` defaults (`--season 1964 --club fitzroy`) | Converting them turns both checks into page-body checks: the design witness then appears in the body, not only the frame. The isr-proof and `site-design-check` expectations must still hold for Classic: no witness on an anonymous answer, HIT on every worker. Re-prove 5.4 items 1-5 with Stats Desk on these two routes in E8 |
| P3-I-2 | `ReorderableSections` (client) on `/seasons/[year]` and `/clubs/[slug]` | As in P2 (R6-388-10), the design bodies do not offer reader reordering. Declare this; Classic keeps it |
| P3-I-3 | `/coaches/[slug]` is `force-dynamic` with `generateStaticParams` and reads `searchParams` (opponent selector) | I-3 applies: the design gets the already-parsed opponent state as props, with no new read. Its route-table row must stay identical (E7 item 1) |
| P3-I-4 | `/clubs/compare` and `/coaches/compare` render client views (`ClubComparisonView`, `CoachComparisonView`) and a busy state from `./state` | Proposed: the design branch wraps the same client view in the design's page frame and section heading only. It does not fork the client component, and the comparison logic and URL state stay shared. The review rules whether that meets "presentation" for these two routes |
| P3-I-5 | Section 4 P3 criterion "Lineage shown; historical names by club id" | `/clubs/[slug]` shows the club's lineage with `LineageStrip`, built from the P2 helper `src/lib/club-lineage.ts` and the cached `listClubs()` map (no SQL). Season and match rows keep the club name as it was that season. Fixtures cover the P2 cases: Bears and Lions, Fitzroy, Footscray and Western Bulldogs, Kangaroos, South Melbourne and Sydney |
| P3-I-6 | CA "club and era hub" (SPEC.md section 4: entry through a club and its eras) | CA `/clubs/[slug]` is organised by era (identity ranges from the lineage helper), each era listing its seasons and records from data the page already loads. No new query; an era with no loaded data shows only its name and years |
| P3-I-7 | No reference boards for any P3 route (`reference/boards/` holds home, profile and draft only) | Every P3 frame is no-reference: "composed from the design's primitives; owner eyeball at phase exit". Contact sheets as in the P2 EYEBALL, made with the consent banner declined from the start (P2 lesson) |
| P3-I-8 | Brownlow and award text on season and club pages | Verbatim as Classic (`formatBrownlow`, award status text), never `StatValue` (R6-388-04 carried) |
| P3-I-9 | Wide tables (season ladder, club records, venue records, coach career) | Ruling I-6: a focusable named scroll region, never page-level sideways scroll. FR desktop tables are sized so the numeric columns fit at 1440, the P2-F11 lesson: `min-width: 0` plus a wrapping text column under `(min-width: 1000px)`, with a CSS test |

## 2. Files (expected; S1 confirms)

| Unit | Files touched or added |
|---|---|
| Ten `page.tsx` files | I-1 branch only (imports, the resolver call, the conditional return); Classic JSX and every data, metadata and static-params export byte-identical (static test) |
| Presentations | `src/components/site-design/<design>/pages/{SeasonsIndex,SeasonYear,ClubsIndex,ClubHub,ClubCompare,VenuesIndex,Venue,CoachesIndex,Coach,CoachCompare}.tsx` |
| Prop types | `src/components/site-design/pages/types.ts` (one type per route from the row types the page already imports) |
| Primitives | Reuse `StatValue`, `ClubIdentity` (slug form), `RoundLabel` (rounds on season pages where Classic uses it), `LineageStrip`, `PinnedColumnTable`, `StatGroupSwitcher`, `SeasonCards`; new primitives only if S1 shows the need |
| CSS | `src/styles/designs/<design>.css`, or split per P2-F3 if S1 decides so |
| Manifest | `src/lib/site-design-coverage.ts`: the ten routes for all three designs; readiness unchanged |
| Tests | `tests/site-design.test.ts` (page-diff static check, manifest, scope grammar), `tests/site-design-parity.test.ts` (parity per converted route: not-recorded cells, zero cells, Brownlow text), `tests/format.test.ts` (any new primitive), the capture spec's P3 passes |
| Host kit | `issues/open/AFLDB-ISSUE-388-evidence/p3/tools/`, copied from `p2/tools/` and adapted. Keep the P2 fixes: `run.sh` shred, `dev-deploy-host.sh` fresh-workspace check, `isr-proof.cjs` loopback guard, `search-log-cleanup.cjs` |

## 3. Instances (looked up 10 Dec 2026 22:45Z, read-only `afldb_dev`; `p3/instances.json`, R7-388-14)

| Route | Purpose |
|---|---|
| `/seasons`, `/seasons?from=1990` (redirects to `?year_min=1990`), `/seasons?league=AFL&year_max=1950` (empty) | Index, legacy redirect, empty filter |
| `/seasons/1964` | ISR witness; historical row names Footscray (id 8), South Melbourne (19), Fitzroy (7); anchors `#round-5` |
| `/seasons/1911` | Pre-1924: no Brownlow (empty block), null player statistics, 71 of 93 matches with NULL attendance |
| `/seasons/1999` | Kangaroos (id 14) as the row name |
| (none) | In-progress season: DEV has none (all 130 complete); covered by parity fixtures only, declared |
| `/clubs` | Index (no filter, so no empty state) |
| `/clubs/fitzroy` | ISR witness; merged into Brisbane Lions 1997 |
| `/clubs/footscray`, `/clubs/kangaroos` | Historical identity (renamed): era caption and whole-club-record notice |
| `/clubs/brisbane-lions`, `/clubs/sydney`, `/clubs/western-bulldogs` | Two predecessors; relocation; rename (current identities) |
| `/clubs/university` | Folded 1915, no successor |
| `/clubs/compare` with `?club1=carlton&club2=collingwood` (compared), `?club1=carlton` (unselected), `?club1=carlton&club2=carlton` (same), `?club1=carlton&club2=not-a-club-zz` (invalid) | Compare states (organisation slugs) |
| `/venues`, `/venues?q=zzzzqx` (empty) | Index, empty filter |
| `/venues/melbourne-cricket-ground` (1897-2026, 3,202 matches), `/venues/toorak-park` (1942-43, 13) | Long and short history |
| `/venues/corio-oval` | 191 of 371 matches with NULL attendance |
| `/coaches` | Index (no filter) |
| `/coaches/dan-minogue-20`, `?opponent=geelong` (38 games), `?opponent=not-a-club-zz` (unknown) | Multi-club coach; opponent states |
| `/coaches/josh-carr-243` | Zero-game coach |
| `/coaches/compare` with `?a=1&b=3` (compared), none (unselected), `?a=1&b=1` (same), `?a=1&b=2147483647` (invalid) | Compare states |
| Cold player slug (5.4 item 4) | First unused of `tom-de-koning-12518`, `beau-waters-1063`, `arthur-edwards-783`, ... (12 listed in `instances.json`) |

DEV data note (instance lookup F-001, LOW, not P3 scope): `seasons.match_count` and `club_count` are NULL on DEV for
1897-2025, so the season header and the `/seasons` Matches/Clubs columns print no number in Classic and in every design alike.

## 4. Visual evidence declaration (5.3)

- **Viewports:** 1440x900, 834x1112, 390x844.
- **Schemes:** stored light and stored dark.
- **Consent:** declined from the start, so no banner covers content. Run one consent-unanswered pass for the banner check only.
- **States:** CA season accordions at 390 (V-3); each wide table at 390 after a horizontal scroll; the coach opponent selector;
  compare with one and two subjects; the empty state of each filterable index.
- **Reference board:** none for any frame (P3-I-7).
- **Output:** `reports/ui-evidence/2026-12-<dd>-issue388-p3*/`, hashes in `p3/SHA256SUMS`. Closure runs the visual
  checklist; the owner eyeballs the contact sheets.

## 5. Steps

| Step | Owner | Scope | Acceptance |
|---|---|---|---|
| S0 | `afldb-reviewer` | Launch review of this plan | No CRIT/HIGH; dispositions in issue plan 7h |
| S1 | worker A | Prop types, manifest, the ten branches (stubs with the Classic `h1`), parity harness per route, the P2-F3 decision | focused vitest, typecheck, lint gate |
| S2 | workers B (FR), C (SD), D (CA), parallel on disjoint files | Each design's ten presentations and CSS (light and dark); CA V-3 | focused vitest, parity green per design, CSS scope test |
| S3 | worker E | Capture spec P3 passes; host kit `p3/tools/` | spec lists the new tests |
| S4a | orchestrator | DEV host loopback builds: base, cand, fr, sd, ca; E1, E3-E7, E9 | evidence `p3/` |
| S4b | orchestrator | E8 on the loopback candidate. **Needs an owner decision** on the temporary admin (admin 21 is deactivated by the owner after P2; never create an admin, never script under the owner's account) | census before and after |
| S5 | `afldb-closure` | Independent checks, applied vs intended, visual checklist | flag report |
| S6 | orchestrator | Records, push, PR, review, merge, DEV deploy (owner window), owner eyeball | trackers synchronised |

## 6. Exit criteria

| # | Criterion |
|---|---|
| E1 | Classic equals base: route tables, normalised HTML of the baseline and P3 instances, computed style, no design font request |
| E2 | Focused tests, typecheck, lint gate; one full DB-free vitest run before records |
| E3 | Captures (section 4): 0 hydration errors, 0 pages scrolling sideways |
| E4 | Lineage shown and historical names by club id (P3-I-5) in each design |
| E5 | Wide tables in scroll regions at 390 and 834 (I-6); FR desktop tables fit at 1440 (P3-I-9) |
| E6 | Not-recorded cells equal Classic by row and column on the pre-recording-era season and club; Brownlow text verbatim |
| E7 | Live-path proof 5.6 items 1-5 per design (route tables, `site-design-check` incl. on-demand slugs, captures, unmatched URL, metadata and JSON-LD equal to Classic) |
| E8 | 5.4 items 1-5 and 5.5 with Stats Desk on `/seasons/1964` and `/clubs/fitzroy` (P3-I-1), the cold slug, and after the window |
| E9 | V-3: CA round headings at 390 within the design's heading scale (measured font size and frame) |
| E10 | Closure, PR, review, merge, DEV deploy through `sync-dev.ps1` (P2 section 8 route), owner eyeball |

## 7. Records

Issue plan: state line, revision row, section 4 P3 row, 7h. Also `issues.md`, `IssuesIndex.md`, `CHANGELOG.md`, and `p3/README.md`
with `SHA256SUMS`. No staff HTML and no `@` address in evidence. Run `doc-index` and `doc-check`. Tagged search rows use the tag
`afldb-issue388-p3`; deleting them needs an owner approval. Delete the workspaces at the end of the run.

## 8. Launch review amendments (S0, 11 Dec 2026; binding)

Review `documentation/plans/PLAN-issue388-site-designs-REVIEW-p3.md` ("artefact"): **PASS-WITH-MED**. Every MED is accepted as
the artefact recommends; its detail sections 3.1-3.10 are binding text of this plan. Return persisted in
`.phaneslight/returns/issue388-p3-20261211/01-reviewer-S0-launch-review.md`. Rulings: P3-I-2, -7, -9 accepted; P3-I-1, -3,
-4, -5, -6, -8 accepted with the amendments below.

### 8.1 Tests and harness (R7-388-01, -02, -03, -04, -10, -20)

- `tests/coaches.test.ts` gains `vi.mock('@/lib/site-design', () => ({ getEffectiveSiteDesign: async () => 'classic' as const }))`.
  **Focused run** at S1, S2 and S5: `npx vitest run tests/format.test.ts tests/site-design.test.ts tests/site-design-parity.test.ts
  tests/coach-profile-route.test.ts tests/seo.test.ts tests/coaches.test.ts tests/settle-season-revalidation.test.ts
  tests/club-comparison-view.test.ts`. One full DB-free `npx vitest run` before records (E2). The two integration compare
  suites need a `_test` database and are declared not run.
- **Page-branch invariant** generalised as artefact 3.2 (one `P3_PAGES` list or the P2 block generalised, not copied;
  `return` followed by `(` or `<`; plain `redirect(` is a guard; no-guard pages `/clubs`, `/venues`, `/coaches`, both compare
  pages; no `searchParams` anywhere in `/seasons/[year]`, `/clubs`, `/clubs/[slug]`, `/venues/[slug]`, `/coaches`).
  Insertion points at `8ef7c1af`: `/seasons` after `:72`; `/seasons/[year]` `:147`; `/clubs` `:21`; `/clubs/[slug]` `:155`;
  `/clubs/compare` `:41` (before the busy return); `/venues` `:43`; `/venues/[slug]` `:132`; `/coaches` `:23`;
  `/coaches/[slug]` `:147`; `/coaches/compare` `:39`. One-time `git diff 8ef7c1af -- <ten files>` in `p3/results/`: zero deleted
  lines, imports plus one contiguous block. The design branch builds `clubSchema` / `coachSchema` itself from the same inputs.
- **Parity (artefact 3.3):** S1b writes the per-route parity table into this plan as section 10 before S2 (tables, row keys,
  statistic / text / Brownlow columns, Classic default order, sections, per-Classic-component reuse decision). Null is tested
  on the source value before any conversion; fixture rows hold a null and a `'0.0'` percentage. A row-order assertion compares
  each design's `data-ds-row` sequence with Classic's server-rendered order per table (copy, then sort). Mocks are route-aware.
- **Brownlow (R7-388-04, replaces P3-I-8):** each Brownlow figure renders the exact Classic text through the formatter Classic
  uses for it (season votes `formatNumber`, round votes raw, club medallists `formatNumber`), as a `brownlow` column, never
  `StatValue`, never `data-not-recorded`. The empty block, "Winner" / "Ineligible" marks and the in-progress notice keep
  Classic's words. Parity compares these texts, including a pre-1924 season.
- **Anchors (R7-388-10):** each design keeps Classic's in-page ids (`round-<n>` on `/seasons/[year]`, `#seasons`, `#venues`
  and any other id Classic renders). Parity asserts Classic's id set is present in each design; the capture spec loads
  `/seasons/1964#round-5` per design and asserts the target is in view.
- **P2 lessons as S2 rules (R7-388-20):** P2-F5 descendant space after the wrapper (static test exists); P2-F6 every scroll
  region and card container `position: relative` (S1 adds a static CSS test); P2-F7 dismiss `/search` suggestions in journeys;
  P2-F8 measure placeholder fit; P2-F10 table notes in a `figcaption` outside the scroll region; P2-F11 FR desktop tables fit
  at 1440 (`min-width: 0` plus a wrapping text column under `(min-width: 1000px)`, CSS test); P2PR-02 copy before sorting,
  designs keep Classic's row order; P2PR-01 glyph captions say `n/r`, never a dash (S1 adds a parity assertion against dash
  wording in design keys/captions).

### 8.2 Routes (R7-388-05, -06, -07, -08, -09, -11, -18, -19)

- **P3-I-1 (R7-388-05):** `deploy/release.mjs` is not edited. `p3/tools/isr-proof.cjs` maps the ten page ids and its
  `witnessRoutes` holds `/seasons/1964` and `/clubs/fitzroy`; E7 item 2 gains the body assertion (`data-ds-page="<id>"` on
  every P3 instance of each design build, absent on the Classic candidate). The after-window repeat runs on `/seasons/1964`
  (3,600 s) only; `/clubs/fitzroy` (86,400 s) is declared not repeated, its on-disk entry still checked.
- **P3-I-3 (R7-388-06):** `/coaches/[slug]` is fully dynamic and has no `generateStaticParams`. The design gets `opponent`,
  `organizations`, `selection`, `path`, `playingCareerPath` and the computed description string as props and reuses
  `CoachOpponentSelector` unchanged. "Cold coach slug" is struck; 5.4 item 4 stays a cold player slug. E7 item 5 covers
  `/coaches/<slug>?opponent=<club>`.
- **P3-I-4 (R7-388-07, artefact 3.5):** both compare views are Server Components with their own `h1`. The design presentation
  is a bare `<div class="ds-page" data-ds-page="club-compare|coach-compare">` around the unchanged view (and around
  `ClubCompareBusy` on `/clubs/compare`, branch before the busy return): no heading, eyebrow or trail. E5 on these two routes is
  "no page-level sideways scroll at 390, 834, 1440" (declared I-6 exception). Each compare capture waits for the `h1` "A v B".
  Contact sheets flag these two bodies as the shared view in design styling.
- **P3-I-5 / P3-I-6 (R7-388-08, -09, artefact 3.6):** the page's own `lineage` and `relations` rows are the source for what is
  said; every design keeps Classic's three notices and the "<club> whole club record" heading in Classic's words.
  `LineageStrip` is an addition with a unit check against the page rows. Props `isContinuing`, `hasLineage`, `otherEras`,
  `clubRecordName`, `eraTotals`, `relations`. CA eras group season rows by the row's `identitySlug`, never by year range;
  only seasons (and premierships through their season) go in an era block; lineage-wide figures stay in one block headed
  `clubRecordName`; an era with no loaded rows shows name, years and a link, no figure.
- **CA trail (R7-388-11):** the six P3 roots with no Classic `Breadcrumbs` (four indexes, both compare pages) carry
  `data-ds-shell-trail`, and `club-archive.css`'s hide rule excludes it; no `Breadcrumbs` is added where Classic has none.
  The capture spec asserts exactly one visible trail per CA P3 frame.
- **Section order (R7-388-18):** designs use Classic's default section order (season page: Matches first) or declare it.
- **R7-388-19:** "`RoundLabel` (rounds on season pages where Classic uses it)" is struck; rounds keep Classic's formatter.
- **Footer (R7-388-17, LOW):** not changed in P3 (admin-editable content; any default change is the owner's).

### 8.3 Steps, files and the stylesheet decision (R7-388-12, -13)

| Step | Owner | Scope |
|---|---|---|
| S1a | worker A1 | `pages/types.ts`; ten dispatchers `src/components/site-design/pages/<Route>Design.tsx`; one stub per design per route (Classic `h1`, JSON-LD equal and in order, `data-ds-page`); the ten page branches; the generalised invariant test; `tests/coaches.test.ts` mock; any new primitive column kind (e.g. string-nullable percentage) in `primitives/*` with `tests/format.test.ts` cases; static `position: relative` test; `frame.css` if needed |
| S1b | worker A2 (after S1a) | Parity harness and fixtures for the ten routes in `tests/site-design-parity.test.ts` (route-aware mocks, row order, anchors, Brownlow text, dash wording), per-design `it.todo` cases in `tests/site-design-parity/<design>.ts`; writes section 10 (parity table and per-component reuse decision) |
| E1-early | orchestrator | Base `8ef7c1af` and candidate Classic builds on the host: route table identical; normalised HTML of the ten Classic P3 instances equal; link count and CSS bytes recorded; an added script element stops S2 |
| S2 | workers B (FR), C (SD), D (CA) in parallel | Only `<design>/pages/*`, that design's CSS, `tests/site-design-parity/<design>.ts`; D also the CA trail rule and V-3. Anything else escalates |
| Manifest | orchestrator | A design's ten routes join `SITE_DESIGN_COVERAGE` when that design lands; readiness unchanged |

**Stylesheet split (P2-F3) decided at S1 (orchestrator, 11 Dec 2026): no split in P3.** The three files are ~1,800-1,900
lines; the threshold the review recommends is about 4,000. Classic stylesheet link count stays unchanged; E1-early records
link count and bytes. P2-F3 stays a LOW carried to P4.

### 8.4 Instances, consent and E9 (R7-388-14)

Instances are looked up read-only before S1 (`p3/tools/dev-instances.cjs`, output `p3/instances.json`) and replace section 3,
adding `/clubs/footscray`, `/clubs/kangaroos`, `/clubs/university`, a pre-1924 season, an in-progress season if DEV has one,
a season with Kangaroos, a venue with some NULL attendance, a zero-game coach if any, `?opponent=` resolved and unknown, each
compare state (unselected, invalid, same subject, compared), `/seasons?from=1990` and one empty filter per index. **Consent:**
captures are taken with the consent banner declined (P2 lesson), a departure from 5.6 item 3's "consent unanswered" recorded
in issue 5.6 and 7h; one unanswered frame per design at 390 and 1440 checks banner placement. **E9 (V-3):** at 390 in CA,
each round disclosure heading on `/seasons/1964` has a computed font size no larger than the design's section-heading (`h2`)
size, and no one heading box is taller than 15% of the viewport height (126 px); recorded per heading with a frame.

### 8.5 Criteria amendments (R7-388-16, artefact 3.10)

Section 6 gains a "State in this run" column, maintained in `p3/README.md`. E1 adds E1-early and the ten named Classic P3
instances with link count and CSS bytes; E2 the focused list of 8.1; E3 anchors, one CA trail, the compare `h1`; E4 the
row-by-row club name and link comparison and the notice texts per design on the club instances; E5 the compare exception;
E6 season, club, venue and coach instances, row order and Brownlow text; E7 on loopback and on the DEV cluster, item 2 with
the body assertion, item 5 on the ten routes including `?opponent=` and compared states; E8 both runs (loopback and DEV
cluster), the 3,600 s repeat on the season route only; E10 through merge and DEV deploy, P3 exiting only on the owner's
contact-sheet acceptance and confirmed deactivation of admin 21, tagged-row cleanup recorded.

## 9. Authorisation for this run (owner, 11 Dec 2026, as given to the orchestrator; R7-388-15)

1. "**Command authorisation (CLAUDE.md section 9), approved as listed:** workstation build, test and Git commands;
   disposable DEV-host workspaces and loopback servers; read-only `afldb_dev` queries; tagged test search rows (tag them
   `afldb-issue388-p3`; delete them at the end in one verified transaction on `afldb_dev` only, checking the database name and
   the expected count, recording before/after counts); `node .phaneslight/scripts/cli.js doc-index` / `doc-check`.
   Production, untagged DB writes and creating admin accounts stay excluded."
2. "**E8 admin: 'Reactivate admin 21'.** The owner reactivates admin 21 in `/admin/admins` when you reach S4b. ... After
   reactivation you may run the census guard, the password/TOTP reset with `tools/admin/create-admin.ts` on the existing id 21,
   the sign-ins, the E8 checks, then revoke every session, census (0 active), and shred the secrets. The owner deactivates it
   again afterwards (self-deactivation is refused; never deactivate by SQL; never script under the owner's account)."
3. "**End gate: 'Through merge and DEV deploy'.** Same as P2: commit, push, open the PR via the GitHub API with the stored git
   credential (no `gh`; never print the token), an `afldb-reviewer` code review of the full branch diff, merge after validation
   with a head-SHA guard, verify the merge through the API and fetch. Then the DEV deploy only through the current
   `deploy/sync-dev.ps1` ... Then E7/E8 on the DEV cluster (E8 needs admin 21 again: if it has been deactivated by then, stop
   and ask via the main session), tagged-row cleanup, records PR ... Stop for the owner's contact-sheet acceptance (E10 eyeball)
   and admin 21 deactivation; P3 exits only on those."

**Host steps mapped:** disposable workspaces `/mnt/ssd/afldb-i388-p3-<label>-<UTC>` (refuse an existing path; ignore `out/` in
the fresh-workspace check), commits shipped as a git bundle, `npm ci --include=dev`, a 0600 copy of the live checkout's
`/home/arm/projects/afldb/.env`, `npm run build`, loopback servers, Playwright inside the workspaces: all under decision 1
("disposable DEV-host workspaces and loopback servers"), as in P2 12.6. Servers stopped and workspaces deleted at the end,
recorded.

**Admin 21, one sequence across both E8 uses:** the owner reactivates once; the run stops and asks via the main session before
each use; each use is census guard (enabled, 0 active) → reset → sign-ins → checks → revoke every session → census (0 active,
0 not revoked) → shred secrets; between the uses the account is enabled with no known credential and 0 sessions (the request
tells the owner it stays enabled across the PR and the deploy); the owner deactivates after the DEV-cluster use. P2 12.6
items 1-7 apply to both uses, the abort path included.

**Tag:** `afldb-issue388-p3` everywhere in `p3/tools` (no `issue388-p2` string except path references to P2 evidence). No P3
pass uses `/search`, so the expected tagged-row count is 0; the cleanup still records before and after counts on `afldb_dev`.
