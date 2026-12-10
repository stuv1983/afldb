<!-- DOC | Launch plan review of AFLDB-ISSUE-388 admin-selectable site designs -->
<!-- DOC-DATE: 2026-12-08 -->
# REVIEW: AFLDB-ISSUE-388 site designs (launch plan review, afldb-reviewer, 8 Dec 2026)

Plan reviewed: `issues/open/AFLDB-ISSUE-388.md` (135 lines, read in full) at worktree `D:\dev\afldb-issue-388`,
branch `claude/issue-388-site-designs` (`ecebec07`). Read-only review: no command was run, no code, plan,
ledger, index or changelog file was edited, no agent was spawned. Owner decisions D-388-1 to D-388-5 are taken
as approved and are not re-argued; where a finding touches one, it is because the plan text does not implement
it or rests on a premise the repository contradicts. Next 16 behaviour I could not settle from
`node_modules/next/dist/docs/` is posed as a numbered LIBRARY QUESTION, not guessed.

## 1. Verdict

**BLOCKED.** Four HIGH findings (R-388-01 to R-388-04). Per CLAUDE.md section 15, HIGH at plan review stops
the run and goes to the user. None needs a redesign: three are plan amendments and one (R-388-01) needs the
owner to re-confirm the wording of D-388-5, because the repository's own records say a restart does not
converge the cache. No CRIT. Eleven MED amendments are binding on the phase named. LOW and INFO create no work.

What is sound is listed in section 5; in short, no migration or grant is needed, the Draft Mode idea is
consistent with the documentation as far as the documentation goes, and all cluster workers share one build.

## 2. Findings

| ID | Grade | Statement | Evidence | Recommended plan change |
|---|---|---|---|---|
| R-388-01 | HIGH | "Restart after switching" (plan 3.9, D-388-5 as implemented) does not converge the site. A restart discards the one in-memory invalidation and every worker then serves on-disk entries judged fresh by file time. | `src/lib/acquisition/season-revalidation.ts:11-21`; `docs/v2/evidence/remediation-20261114/run6/RELEASE-AND-REPAIR-PACKET-6.md:237-244`; `docs/v2/evidence/remediation-20261114/run2/ops/procedures/01-season-opening.md:96-98`; `docs/deployment.md:918`; plan `:69-72`, `:103-104` | Correct 3.9 and the admin-form wording; owner re-confirms D-388-5 with accurate text (rebuild and restart, or wait out the windows, or fan-out). Add a two-worker acceptance check. Detail 3.1. |
| R-388-02 | HIGH | "Admin routes stay in their own shell" (plan `:86`) is contradicted by the code: there is one root layout and `/admin/**`, `/admin/login`, `/beta` render inside it. The three new shells and `html[data-site-design]` CSS would wrap and restyle every admin page. | `src/app/layout.tsx:91-197`; `src/app/admin/layout.tsx:19-41` (nested, adds only `.admin-shell` inside `<main>`); the only nested layout under `src/app` is `admin/layout.tsx` | Add an architecture item naming the mechanism that keeps admin, login and beta on the Classic shell and outside the design CSS scope, with its own acceptance check and captures. Detail 3.2. |
| R-388-03 | HIGH | P1 ships the live control for all four values while P2 to P6 pages do not exist. Nothing stops a super admin switching the live site to a design whose pages are still Classic markup; because of R-388-01 the mistake cannot be reverted at once on other workers. | plan `:79-84`; `src/app/admin/settings/actions.ts:32-36`, `:92-93`, `:138` | Until P6 exit, the server action stores only `classic` as the LIVE value unless a per-design readiness flag is set; preview stays available. Define the fallback for a page with no presentation for the effective design. Detail 3.3. |
| R-388-04 | HIGH | Visual evidence contract is partial against the binding workflow: two viewports (834 tablet dropped with no stated reason), no states declared, colour schemes not addressed, and no bounded route matrix for a phase that changes every route. | `.claude/workflows/ui-change.yaml:39-49`, `:96-102`; plan `:93-94` | Amend section 5: three viewports or a stated reason; states per route; scheme captures; a named route matrix per phase. Detail 3.4. |
| R-388-05 | MED | D-388-1 (light only, toggle hidden) has no mechanism for visitors whose stored or OS preference is dark. Classic dark tokens outrank a selector of the planned shape, and the hidden toggle removes the way back. | `src/styles/globals.css:70-71`, `:98`; `src/lib/theme.ts:18`; `src/app/layout.tsx:127`, `:144`; plan `:62` | P1: state how dark tokens are neutralised under a non-Classic design (both the media-query and the `data-theme='dark'` path) and capture one dark-emulated frame per design. |
| R-388-06 | MED | D-388-2 (Grid Solver entry only for audiences that can open it) cannot be decided per viewer in a static shell without reading the session, which would make every ISR route dynamic. | `src/lib/auth/audience.ts:31-38`; `src/app/search/page.tsx:48-56` (existing per-viewer check, on a force-dynamic page); plan `:60-61` | State the rule: the shell shows the entry only when `gridAudience === 'public'`; otherwise it is omitted from the public shell (staff reach it from admin), or a client island asks a dynamic endpoint. Never `getAdminUser()` in the shell outside the Draft Mode branch. |
| R-388-07 | MED | Preview handlers are under-specified for this repository's own rules: no CSRF statement, no capability named, no location, no cookie-binding mechanism, no expiry or logout behaviour. | `src/lib/ingest/upload-request.ts:50`; `src/app/admin/content/media/route.ts:20-21`, `:38`; `src/lib/auth/capabilities.ts:177`; `tests/auth.test.ts:1852-1864`, `:1999`; `src/middleware.ts:107-115`; plan `:55-57` | Detail 3.5. |
| R-388-08 | MED (HIGH if Q-4 is "yes") | DEV serves plain HTTP on the LAN. If the production-build bypass cookie is `Secure; SameSite=None`, a browser drops it over HTTP and preview cannot be shown or captured on DEV, so P1's "preview visible to an admin only" is unprovable there. | `src/lib/cookie-security.ts:6-7`, `:25-27`; `deploy/Caddyfile:142`; `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/draft-mode.md:44` | Answer Q-4 before P1 starts. If yes, the plan names where preview is proven (loopback Playwright on the host, or an HTTPS host) before any code is written. |
| R-388-09 | MED | "Classic snapshot unchanged" and "route table unchanged" have no baseline step. A snapshot written after the edit pins nothing against today; no existing test renders `src/app/layout.tsx`; a unit snapshot cannot see added font preload links. | plan `:45-46`, `:53-54`, `:79`; `src/app/layout.tsx:116-122`; no test under `tests/` references `app/layout.tsx` | First P1 step, before any edit: capture on `ecebec07` (a) the build route table, (b) the Classic snapshot, (c) the served HTML of `/`, one player page and `/about`. P1 exit compares against these. State whether Classic may gain `data-site-design="classic"` or extra font classes (recommended: neither). |
| R-388-10 | MED | The ISR proof ("second worker answers HIT") does not test the two things that matter for preview safety, and it will misread on DEV without a beta cookie. | plan `:53-54`; `issues/closed/AFLDB-ISSUE-163.md:448`; `docs/v2/evidence/remediation-20261114/run6/public/PUBLIC-CHECKS.md:120-123`; `deploy/server-cluster.mjs:147`, `:203`; `deploy/release.mjs:877-880` | Detail 3.6. |
| R-388-11 | MED | "`preload: false` except for the active design's" treats a build-time font option as a runtime choice. Fonts declared for the root layout preload on all routes, so Classic would gain preload links or none of the new designs would preload. | `node_modules/next/dist/docs/01-app/03-api-reference/02-components/font.md:184-186`, `:466-468`, `:1046-1050`; `src/app/layout.tsx:20-43`; plan `:62-64`, `:124` | Decide in the plan: all six new families `preload: false` (accepting swap on new designs) unless Q-6 shows a per-design scope works. Add "Classic `<head>` gains no font link" to the P1 exit check. |
| R-388-12 | MED | `StatValue` as described is a second null renderer with a different glyph and one meaning. Today null is an em dash via `formatStat`, and Brownlow has five distinct absent-states that must not collapse into "not recorded". | `src/lib/format.ts:13-19`, `:44-61`; plan `:65-66`, `:82` | `StatValue` wraps `formatStat` semantics (null and undefined only; 0 stays 0) and is never used for Brownlow votes, which stay on `formatBrownlow`. Unit tests: pending, not_applicable and not_collected render their own text in every design. Record the "n/r" versus em dash choice as per-design presentation of one rule. |
| R-388-13 | MED | "Queries do not change" (3.3) conflicts with primitives that need data pages do not all carry (era years, lettered tag, lineage), and the identity inputs are not stated. A name-keyed lookup would mislabel Brisbane Bears versus Lions and every renamed club. | plan `:47-49`, `:66-68`; `src/app/players/compare/page.tsx:70-71`; `src/db/migrations/017_club_organizations.sql:1-13` | State per primitive: `ClubIdentity` takes the historical club identity (id or slug), never a name; where era data is missing, one shared cached club-identity read is the single permitted new query, named in the plan. Compare tray stores stable player ids and builds `/players/compare?a=&b=`. |
| R-388-14 | MED | Test homes and nav rules: suites already exist for the parser and the save action; the nav parity test and the AFLW nav swap are not mentioned; Stats Desk tool entries are not in the nav model the plan says is the only source. | `tests/site-settings.test.ts:276-282`; `tests/admin-settings-actions.test.ts:40-49`; `tests/e2e/responsive-nav.spec.ts`; `src/lib/site-nav-model.ts:13-16`, `:21-54`; `src/components/SiteNav.tsx:34-36`; plan `:59-61`, `:90-91` | Parser tests go in `tests/site-settings.test.ts`, action tests in `tests/admin-settings-actions.test.ts`; a new file is justified only for the resolver. Add tool entries (Search, Compare, Grid Solver) to `site-nav-model.ts`; every new shell keeps the AFLW swap from P1; extend `responsive-nav` per design. |
| R-388-15 | MED | Work the plan implies and never states. | `src/app/admin/settings/actions.ts:122-136`; `src/app/error.tsx:1`; `src/app/not-found.tsx:15`; CLAUDE.md section 5 | Detail 3.7. |
| R-388-16 | LOW | A save from a stale admin tab that lacks the new field parses to `classic` and silently resets the live design (same shape as Theme and Layout today). | `src/app/admin/settings/actions.ts:92-93`, `:110-111` | None required. |
| R-388-17 | INFO | "22 public routes export `revalidate`" is 20 pages plus `sitemap.ts` and `sitemap-index.xml/route.ts`. Production runs 2 workers and DEV 4, not 4 and 4. | `deploy/afldb.service:82-83`; `src/lib/acquisition/season-revalidation.ts:18-20` | None. |
| R-388-18 | INFO | The bypass cookie value changes on every build, so each deploy silently ends any open preview; the leftover preview-design cookie is inert. | `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/draft-mode.md:43` | None; worth one sentence in the admin form. |

## 3. Detail for the findings that need it

### 3.1 R-388-01 (HIGH): a restart does not converge a design switch

What the repository records:
- `revalidatePath()` writes to `tagsManifest`, "a module-level `Map` in the worker's own heap", read together
  with a per-process LRU in front of the file cache (`season-revalidation.ts:11-15`). A restart empties both
  on every worker, including the acting worker's invalidation.
- "each worker keeps its own memory layer over the release's on-disk entries; staleness is judged from the
  entry's file time, so a restart does not refresh a recent entry" (`RELEASE-AND-REPAIR-PACKET-6.md:237-238`).
- The season-opening procedure says outright "Do **not** restart `afldb` as a fallback" (`01-season-opening.md:96-98`).
- What does refresh is "a rebuild and restart" (`docs/deployment.md:918`); a new release starts with its own
  empty ISR directory and prerenders from current data (`run7/RELEASE-PACKET-7.md:41-46`).

Failure scenario. Production, 2 workers, live design Classic. A super admin saves Stats Desk on worker 1 and
restarts as the form instructs. Both workers now start with empty memory and read the disk. Every entry
written before the switch and still inside its window is served as a fresh HIT in Classic: up to 24 h for
`/clubs/[slug]`, `/awards/**`, `/venues/[slug]`, `/honour-teams/[slug]` and five `/records/*` pages
(`revalidate = 86400`), up to 1 h for the 3600 routes. Routes with no `revalidate` export (`/about`,
`/privacy`, the prerendered not-found) have no window at all and stay Classic until the next build unless
worker 1 happened to regenerate them between the save and the restart. Routes rendered on demand
(`force-dynamic`) show Stats Desk at once. The site is therefore mixed for up to a day **after** the step the
form says fixes it, and the same holds in reverse when the admin switches back to Classic to undo it. On a
client-side navigation the retained shell and a stale page payload can also disagree (Q-8), so a reader can
see one design's page markup inside another design's shell, where the scoped CSS of neither fully applies.

This does not reopen D-388-5 (accept the per-worker effect, no fan-out). It says the remedy the owner approved
alongside it does not do what the plan and the planned admin-form sentence claim, so the form would state
something false.

Plan change:
1. Rewrite 3.9 and the form text to what is true: the saving worker changes at once; other workers and
   already-cached pages change as each page's window expires (1 to 24 hours); pages with no window change
   only on the next build; a rebuild and restart (a new release, or `deploy/sync-dev.ps1` on DEV) switches
   everything together.
2. Put that wording to the owner as a re-confirmation of D-388-5. This is the user decision that stops the run.
3. Optional and small, if the owner wants the mixed state to be benign: each page's presentational root
   carries its own design attribute and the per-design page CSS scopes on that wrapper rather than only on
   `<html>`, so a stale page inside a fresh shell still styles coherently.
4. Acceptance check (P1, production build, 2 workers, modelled on the ISSUE-376 two-worker run recorded at
   `issues.md:56251`): switch the design, restart, then request one 86400 route and `/about` on each worker
   over fresh connections with `x-afldb-worker` visible; record the design served and `x-nextjs-cache`. The
   result must match the amended wording, whatever it is.
5. Section 5's "DEV smoke with the setting switched through all four values" is not deterministic on DEV's
   four workers for the same reason. Evidence captures use preview (Draft Mode renders per request) or follow
   a rebuild; the smoke states which.

### 3.2 R-388-02 (HIGH): admin, login and beta pages are inside the root layout

`src/app/layout.tsx` is the only layout that renders `<html>`, the header, `PrimaryNav`, the footer and
`TabBar`. `src/app/admin/layout.tsx` is nested beneath it and adds only `.admin-shell` inside `<main>`. There
is no route group and no second root layout.

Failure scenario. Stats Desk goes live. `/admin/settings` itself renders inside the Stats Desk tool bar, left
rail, bottom tabs and compare tray, with the admin's own rail nested in `<main>`; `html[data-site-design=
"stats-desk"]` tokens and fonts restyle every admin form and table; the theme toggle is hidden for staff too.
`/admin/login` and `/beta` get the same treatment. None of it is captured, because the plan declares admin
out of scope. The screens staff use to correct data, and the screen used to switch the design back, are the
ones left unverified.

Plan change. Add an architecture item choosing the mechanism, then test it. The two candidates I can see, for
the orchestrator and owner to choose between and not for me to pick:
- (a) Keep one root layout. The design shell and the design CSS scope apply to a wrapper element that is not
  rendered for `/admin` and `/beta` paths. The path is known only to a client component (`usePathname`, as
  `SiteNav.tsx:34-36` already does), so this needs a small client boundary and a statement of what the server
  HTML contains for those paths.
- (b) Split into route groups with separate root layouts. Correct by construction, but it moves every public
  route file, changes `tests/auth.test.ts`'s `ADMIN_ROOT` assumptions only if admin moves, and makes a
  navigation between the groups a full page load. Much larger blast radius; needs Q-1 and Q-2 answered first.

Either way: an explicit exit criterion in P1 ("`/admin`, `/admin/login`, `/admin/settings`, `/beta` render
identically to today under each of the four values") and those four screens in the capture matrix.

### 3.3 R-388-03 (HIGH): the live switch needs a guard until the pages exist

Failure scenario. P1 merges. `main` is the release source, and an unrelated production release (they are
frequent in this repository) carries it. The control sits in `/admin/settings` beside Theme and Layout. A
super admin selects Footy Record. Every public page now renders Classic page markup inside the Footy Record
shell under Footy Record tokens, for all visitors, and by R-388-01 switching back does not clear other
workers' newly cached pages for up to a day.

Plan change:
1. `SITE_DESIGNS` carries a readiness flag per design (or one build-time switch). `saveSiteSettings` stores a
   non-Classic value as the LIVE design only when that design is ready; otherwise it stores `classic` and says
   so. Enforced in the action, not the form: "the form is a convenience, not the validation"
   (`actions.ts:32-36`). Preview is unaffected, which is what P2 to P5 need for review.
2. The flag flips in P6 as its exit step, with its own test in `tests/admin-settings-actions.test.ts`.
3. Section 3.3 states the fallback for a route with no presentation for the effective design (recommended:
   Classic presentation), so a preview before P6 degrades predictably and a missed route after P6 is a
   visible, testable condition. P6's "every public route has all three presentations" then gets a mechanical
   check: a test that enumerates `src/app/**/page.tsx` outside `admin` and fails on a route with no mapping.
4. Rollback is already safe and should be written down: an older build ignores the unknown key and renders
   Classic (`034_site_settings.sql:14-17`).

### 3.4 R-388-04 (HIGH): the evidence contract

The workflow's declaration has three mandatory parts and a default of three viewports, narrowed "only with a
stated reason" (`ui-change.yaml:42-49`); a partial declaration is refused before apply (`:39-41`).

- Viewports. The plan names 1440 and 390. 834 is where a left rail gives way to bottom tabs and where a
  pinned-column table beside a rail is most likely to overflow; "no horizontal page scroll" is a checklist
  item (`:98`). Dropping it needs a reason, and I cannot see one.
- States. None declared. At minimum: a player season table with not-recorded cells, an empty search result,
  the not-found page, the error boundary, preview banner on and off, the mobile menu or drawer open, the
  compare tray empty and populated.
- Colour schemes. The change touches theming, so "both colour schemes render" applies (`:101`). For Classic
  that means light and dark, to show it is untouched. For the new designs it means a dark-emulated capture
  showing the page stays light and legible (R-388-05).
- Reference. Named (the canvas, plan `:9`), which is adequate as a reference; I could not open it.
- Size. P1 changes the root layout, so "every changed route in every design" is every route times four
  designs times viewports times states. The plan should fix a route matrix per phase: for shell phases a
  representative set (home, one player, one club, one season, search, `/about`, not-found, one AFLW page, and
  the four admin and beta screens from R-388-02); for page phases, the routes that phase converts.
- Capture needs an admin session plus the preview cookies (`ui-change.yaml:85-89`); see R-388-08.

### 3.5 R-388-07 (MED): preview handlers

Bind these in 3.5 of the plan:
1. Location and guard. Put enable under `src/app/admin/settings/` so the admin door in middleware applies
   (`src/middleware.ts:107-115`) and `tests/auth.test.ts` holds it to "requireCapability before anything else"
   automatically (`:1852-1864`, `:1999`). A handler under `src/app/api/` gets neither.
2. Capability. Name it: `site.settings`, super admin only (`capabilities.ts:177`), the same people who can
   switch the live design. The resolver checks the same capability on every request, not merely "a valid
   admin session".
3. CSRF. A Server Action has the framework origin check; a Route Handler has none and must call
   `sameOriginRefusal` (`upload-request.ts:50`, the ISSUE-334 rule stated at `media/route.ts:20-21`). The
   Next guide permits enabling Draft Mode from a Server Action (`draft-mode.md:308`), which is the smaller
   choice here.
4. Cookie. State how "admin-session-bound" is done (the existing signed-claim helpers in
   `src/lib/auth/tokens.ts` are the obvious reuse) and that the value is passed through `parseSiteDesign`
   before use. `secure` must come from `secureCookies()`, not a literal, or the cookie fails on DEV.
5. Expiry. When the admin session ends, the bypass cookie remains until the browser closes
   (`draft-mode.md` API reference `:77`). The resolver then returns the live design, which is right, but the
   banner must still render whenever Draft Mode is enabled, and the exit action must work without a session,
   or the user is left uncached with no way out. Signing out clears both cookies.
6. Audit. Enable and exit are audited like every other admin act.
7. Unit test for the resolver, with all four combinations: Draft off and cookie present returns live (and
   does not read cookies); Draft on without session returns live; Draft on with session but an invalid cookie
   returns live; Draft on with session and a valid cookie returns the preview.
Rendering live data uncached for the previewing admin is acceptable: the same public queries, no new data.

### 3.6 R-388-10 (MED): what the ISR proof must show

1. Build route table equal to the baseline (R-388-09). This is the static-versus-dynamic proof.
2. On DEV, with a minted beta cookie and a control route (`AFLDB-ISSUE-163.md:448`; an anonymous request is
   only a 307), and with `x-afldb-worker` on (`server-cluster.mjs:147`, `:203`): two workers each answer
   `x-nextjs-cache: HIT` for one 3600 route and one 86400 route.
3. No leak. An admin in preview requests route R on worker W: the response carries the preview design and
   `Cache-Control: private, no-cache, no-store` (`draft-mode.md` guide `:23`). An anonymous (beta-cookie)
   request for R that lands on W straight afterwards gets the live design and `HIT`. Repeat once after the
   route's window would have triggered regeneration, if practical, since that is where a leak would be written.
4. Order: 1 before any DEV deploy; 2 and 3 on the P1 DEV deploy before P2 starts. The release smoke already
   records `x-nextjs-cache` per page (`release.mjs:877-880`) but does not assert it.

### 3.7 R-388-15 (MED): implied work to state

- `audit('settings.saved', …)` gains the design (`actions.ts:122-136`).
- `CHANGELOG.md` `Unreleased` entry per phase with retained behaviour; `issues.md` and `IssuesIndex.md` state
  per phase (CLAUDE.md section 5); the plan-state line at plan `:4` updated after this review.
- Where the "operating note" (plan `:72`) lives under `docs/`.
- `src/app/error.tsx` is a Client Component and receives no server data; `not-found.tsx` is static. P6 needs a
  stated mechanism for the design to reach them (a context from the root layout, or CSS only). The design
  value must reach client components as a server-rendered prop or context, never read from the DOM or a
  cookie on the client, or it reintroduces hydration mismatches.
- `npm run build` in every phase that adds a Client Component import (`ui-change.yaml:69-76`); the plan's
  build-per-phase covers this, keep it.
- `documentation/plans/_index.md` regeneration after this artifact (generated index; not hand-edited).

## 4. LIBRARY QUESTIONS for the orchestrator (context7 or source; I hold neither)

- **Q-1.** In Next 16.3.1 without `cacheComponents`, does `await draftMode()` and reading `isEnabled` in the
  root layout leave routes with `export const revalidate` static/ISR? The docs imply yes (the guide renders a
  banner "from your root layout", `draft-mode.md:204`; `isEnabled` is readable where `cookies()` is not, API
  reference `:45`) but never say it for this caching model. Empirical proof is R-388-09/10 item 1.
- **Q-2.** Does calling `cookies()` only inside the `isEnabled` branch keep those routes static at build and
  at background regeneration, and is `cookies()` readable during a Draft Mode request to such a route?
- **Q-3.** The guide states a Draft Mode page "is excluded from the ISR response cache" (`:23`). Confirm for
  16.3.1 that a Draft Mode request can neither write nor trigger a background rewrite of the shared entry.
- **Q-4.** Exact attributes of `__prerender_bypass` in a production build (`Secure`? `SameSite=None`?). The
  API reference's note about HTTP testing (`:44`) suggests both. Decides R-388-08.
- **Q-5.** Is the bypass secret read from the build output (so the workers started from one
  `.next/standalone`, `server-cluster.mjs:226`, all accept the same cookie), not generated per process?
- **Q-6.** `next/font/google`: must `preload` be a build-time literal; are fonts imported by components the
  root layout imports preloaded on all routes (`font.md:1046-1050`) or "only when rendered" (`:466-468`);
  does `preload: false` keep the `@font-face` and drop only the link; and does a production build fail when a
  build host cannot fetch one of six more families?
- **Q-7.** Does anything in 16.3.1 persist a `revalidatePath` invalidation across a process restart? The
  repository says no. And does `revalidatePath('/', 'layout')` regenerate routes with no `revalidate` export?
- **Q-8.** On a client-side navigation, when the target route's cached payload was rendered with a different
  root layout output, does the client keep its current root layout? Sizes the mixed state in R-388-01.

## 5. Checked and found sound

- **No migration, seed row or grant is needed.** `site_settings` has no CHECK on key or value by design
  (`034_site_settings.sql:14-18`); `afldb_app` has SELECT and `afldb_auth` SELECT, INSERT, UPDATE (`:43-57`,
  `tools/maintenance/privileges.sql:542`); the save is an upsert on the auth pool (`actions.ts:113-118`); an
  absent key parses to the default. Nothing here trips the fail-closed rule or ISSUE-027 ordering.
- **Rollback of the setting is safe**: an older build ignores an unknown key (`034_site_settings.sql:14-17`).
- **Plan section 2 line references are accurate** (`site-settings.ts:591-633`, `actions.ts:92-138`,
  swallow-to-default readers at `src/db/queries/site-settings.ts:76-97`).
- **One build for all workers** (`deploy/server-cluster.mjs:226`), so a bypass cookie is not per-worker,
  subject to Q-5.
- **Draft Mode as the preview carrier** matches the documented behaviour: other visitors keep cached pages
  (`draft-mode.md` guide `:12`, `:23`).
- **Middleware does not interfere** with a preview path under `/admin`, and its matcher and cookie handling
  do not touch the bypass cookie (`src/middleware.ts:101-169`).
- **CSP**: `font-src 'self'` and `style-src 'self' 'unsafe-inline'` (`next.config.ts:49-51`) are compatible
  with self-hosted `next/font` files and scoped stylesheets; no header change is needed.
- **No duplicate resolver exists**: nothing today resolves a design or skin; the null renderer and round
  helpers do exist and must be reused (R-388-12, `format.ts:148` for `aflDbRoundAside`).
- **Parameterisation and NL search are untouched** by the plan as written; P5's "NL output unchanged" needs
  no corpus run so long as no file under `src/search/` changes, which the plan should say.

## 6. Files written by this review

Only this file. Its two header lines follow the brief's example; the folder's existing files use other
header shapes, so `doc-check` should confirm the format when the index is regenerated.

## 7. ORCHESTRATOR ADDENDUM (afldb-orchestrator, 8 Dec 2026): answers to the library questions

Written by the orchestrator, not the reviewer. Every answer comes from the Next 16.3.1 source or docs read
on 8 Dec 2026 (the worktree's `node_modules` is a junction to `D:\dev\afldb\node_modules`). context7 was
not needed: the installed source settles the questions more exactly than published docs. Nothing was
executed. "Source" means the code says so; empirical confirmation is still required where noted.

| Q | Answer | Evidence | Effect on findings |
|---|---|---|---|
| Q-1 | **Yes, routes stay static/ISR.** Without `cacheComponents` (none in `next.config.ts`), prerender runs in a `prerender-legacy` work unit, where `draftMode()` returns a null-provider `DraftMode` whose `isEnabled` is `false`. Only `enable()`/`disable()` call `trackDynamicDraftMode`. Reading `isEnabled` does not. | `next/dist/server/request/draft-mode.js:52-56`, `:121-126`, `:127-140`, `:212-221`; `next.config.ts:94-135` | Plan 3.4 is sound in principle. R-388-09 baseline plus route-table diff is still the empirical proof. |
| Q-2 | **Yes, from source.** `isEnabled` is `false` in every prerender, including background regeneration, so a `cookies()` call guarded by it never runs there. A Draft Mode request sets `supportsDynamicResponse` and renders in a `request` store, where `cookies()` is legal. | `next/dist/build/templates/app-page-runtime.js:348-351`; `draft-mode.js:38-39` | Confirm empirically under R-388-09/10. The guard must be `isEnabled` first and then the cookie read, never the reverse. |
| Q-3 | **Confirmed. A Draft Mode request neither writes nor triggers a rewrite of the shared entry.** The SSG cache key is computed only when `!isDraftMode`. With no key there is no response-cache read and no write, so no stale-while-revalidate is triggered. The response is forced to `private, no-cache, no-store` with cache control `revalidate: 0`. | `app-page-runtime.js:373`, `:1001-1003`, `:1015-1028`, `:1077-1083` | The preview-leak risk via the ISR cache is closed by the framework. R-388-10's no-leak check stays as the acceptance proof. Caddy must not cache `private` responses either; it does not cache today. |
| Q-4 | **Yes. In a production build `__prerender_bypass` is `HttpOnly; Secure; SameSite=None; Path=/`.** `lax` and non-Secure apply only when `NODE_ENV === 'development'`. `next start` and the standalone server run as production. | `next/dist/server/async-storage/draft-mode-provider.js:36-41`, `:50-56` | **R-388-08 is promoted to HIGH.** On the plain-HTTP LAN DEV host a browser drops the Secure cookie, so preview cannot be shown or captured there. P1 must name where preview is proven before any code: HTTPS (the public DEV hostname, if it has one) or loopback on the host (browsers treat `http://localhost` as a secure context). |
| Q-5 | **The secret comes from the build output and is shared.** `previewModeId` is generated at build (`build/index.js:2687`) into `prerender-manifest.json`'s `preview`. Each request is validated against `prerenderManifest.preview`. All workers import one `.next/standalone/server.js` (`deploy/server-cluster.mjs:226`), so they all accept the same cookie. A new build changes it (R-388-18). | `next/dist/server/route-modules/route-module.js:574-582` | (d) is resolved. There is no per-worker preview inconsistency. |
| Q-6 | **Partly resolved.** `preload` is an option of the font call, which next/font compiles at build time, so it cannot follow a runtime setting. Root-layout font calls preload on all routes (`font.md:1046-1050`). The build host already fetches Google families (`src/app/layout.tsx:2`), so six more add fetch volume but no new capability. Self-hosted files satisfy `font-src 'self'`. | `font.md:13`, `:184-194`, `:1046-1050` | R-388-11 stands as written. Adopt "all six `preload: false`" and the P1 exit check "Classic `<head>` gains no font link". Whether `@font-face` CSS for the unused families ships on Classic pages is confirmed at the R-388-09 baseline diff. |
| Q-7 | **Nothing persists a `revalidatePath` invalidation across a restart.** The tags manifest is a module-level `Map` in each process. The file-system cache takes `lastModified` from file mtime and checks expired tags against it. A restarted worker has an empty manifest and serves on-disk entries by mtime. The second half (pages with no `revalidate` export) is **not settled from source** and is left to the R-388-01 two-worker check. | `next/dist/server/lib/incremental-cache/tags-manifest.external.js:27-43`; `file-system-cache.js:95-117`, `:222`, `:242` | **R-388-01 is confirmed at framework level.** HIGH stands. |
| Q-8 | **Not resolved from source.** This is App Router client-cache behaviour on soft navigation across a changed root-layout output. It only sizes R-388-01's mixed state and does not change any grade. | — | Leave as an observation in the R-388-01 two-worker check: capture one soft navigation. |

**Net effect on the verdict:** BLOCKED stands. HIGH findings are now R-388-01, -02, -03, -04 and **-08**
(promoted by Q-4). There is no CRIT. Per CLAUDE.md §15 the run stops and goes to the user, together with
the D-388-5 wording re-confirmation that R-388-01 needs.

**Durable-return note:** the brief limited writes to this one file. The reviewer's return is therefore
persisted here (sections 1-6 are its content) rather than under `.phaneslight/returns/`, and no separate
returns file was created.
