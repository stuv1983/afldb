<!-- DOC | Independent re-review (r3) of the amended AFLDB-ISSUE-388 site designs plan, rev 3 -->
<!-- DOC-DATE: 2026-12-08 -->
# REVIEW r3: AFLDB-ISSUE-388 site designs, plan rev 3 (afldb-reviewer, 8 Dec 2026)

Reviewed: `issues/open/AFLDB-ISSUE-388.md` rev 3 (526 lines, read in full) against the launch review
(`PLAN-issue388-site-designs-REVIEW.md`), the r2 review (`...-REVIEW-r2.md`, including its section 9 library
answers), `CLAUDE.md`, `.claude/workflows/ui-change.yaml`, the code at worktree `D:\dev\afldb-issue-388`
(`ecebec07`) and the Next 16.3.1 source and docs under `node_modules/next/dist`. Read-only: no command run,
no agent spawned; no code, plan, ledger, index, changelog or earlier review artefact edited. Owner decisions
are taken as given. D-388-9 is treated as an owner matter, not a defect.

## 1. Verdict

**PASS.** 0 CRIT, 0 HIGH, 6 MED, 9 LOW, 4 INFO.

Rev 3 closes R2-388-01 (the only HIGH of r2): a non-Classic design is now built and its route table and cache
behaviour are asserted before readiness (3.3, 5.6). I found no authorisation, CSRF, cookie or shared-cache
defect. The six MED findings are acceptance-check and release-procedure gaps; none needs a redesign or an
owner decision, and each is a plan amendment the orchestrator handles (CLAUDE.md section 15). They should be
folded in before the phase they bind: R3-388-02, -04 and -05 before P1.0; R3-388-01 before P1a; R3-388-03 and
-06 before P1b.

## 2. Findings

| ID | Grade | Statement | Evidence | Recommended plan change |
|---|---|---|---|---|
| R3-388-01 | MED | The DEV gate of 3.2.4 can be passed by running it twice, and its order relative to the in-place build is unstated (R2-388-06 (d) disposition inadequate). "The design DEV is serving" is read from the checkout's previous `site-design.build.json`, a file the resolver itself rewrites. A refusal, or any failed build, after the resolver has run leaves the file naming the NEW design while DEV still serves the old one; the next run compares new with new, sees no change, and builds and restarts without `-AcceptSiteDesign`. Separately, if the comparison happens after `npm run build`, the live bundle has already been replaced (the in-place build deletes `.next/standalone` before it compiles), so a "refusal" leaves old workers over new files. No test or run ever exercises the refusal: 5.7 only runs the accepted path, and the existing sync-dev test homes are not named. | Plan `:104-108`, `:406-411`; `deploy/sync-dev.ps1:339`, `:353`, `:363-405` (install, build, restart are sequential remote steps); `deploy/release.mjs:5-6`; `tests/sync-dev-static.test.ps1`, `tests/sync-dev-remote.test.sh` (exist, unnamed in 5.2) | Detail 3.1. |
| R3-388-02 | MED | Four equalities the plan declares cannot hold as written, so the first P1a exit check fails on the contract, not on the code, and the contract is then amended after apply (which the Visual Evidence Mandate forbids) or tolerated by hand. (a) "Route table identical / equals baseline" (5.1, 5.4.1, 5.6.1, P1a exit) while P1a adds two routes, `admin/[...missing]` and `beta/[...missing]`. (b) `/admin/settings` is one of the 13 DOM-equality routes and 5.7 requires it to "equal the baseline", while P1a adds the Site design section to it. (c) The normaliser lists hashed asset URLs, build ids and flight scripts but not Server Action ids, which are salted with a per-build key; every page that server-renders an action form (`/admin/login`, `/beta`, `/admin/settings`) differs between any two builds of the same commit. (d) An unmatched `/admin/**` URL (signed in) changes under Classic from the static not-found to a dynamic 404 inside the admin shell; 3.6 does not declare it. | Plan `:238-243`, `:297`, `:312-325`, `:372`, `:397-398`, `:410`; `src/app/admin/layout.tsx:11`, `:30-41`; `next/dist/build/webpack-config.js:426`, `:452`, `:1964` (`serverReferenceHashSalt: encryptionKey`); `next/dist/build/index.js:646` (key generated per build) | Detail 3.2. |
| R3-388-03 | MED | The Classic comparison is pinned to `ecebec07` for all of P1a to P6, each "its own branch, PR, review and DEV deploy". `main` moves between phases (its three most recent commits at `ecebec07` are PR merges of the same day), so from P1b on, route-table, DOM and computed-style diffs against `ecebec07` include every unrelated change merged since. The check then fails for reasons outside ISSUE-388, or is normalised until it passes, and a real Classic regression from a later phase can hide in that noise. R2-388-18 fixed which commit; it did not address drift. | Plan `:291`, `:296-303`, `:312`, `:323-325` | 5.1: the per-phase comparison base is the phase branch's merge-base with `main`, built the same day against the same database as the candidate; `ecebec07` (P1.0) stays the before-any-edit anchor for captures and computed styles. The phase report lists the non-388 commits between anchor and base. P1a compares against `ecebec07` directly or its own merge-base, whichever is later. |
| R3-388-04 | MED | 5.1 commits the served HTML of `/admin` and `/admin/settings` (captured with an admin session) to Git under `issues/open/AFLDB-ISSUE-388-evidence/baseline/`. `/admin/settings` renders the whole settings object into the document, including the early-access notification address; the admin shell renders the signed-in account's email. Once pushed this is permanent history. The repository already treats an address in a log as a defect (ISSUE-362). | Plan `:312-320`; `src/app/admin/settings/page.tsx:27`, `:43-49`; `src/app/admin/layout.tsx:34-38`; CLAUDE.md section 11 | 5.1: staff HTML (`/admin`, `/admin/settings`) is NOT tracked; only its SHA-256 goes into the tracked `SHA256SUMS`, with the computed-style JSON (no content) tracked as now. Public routes, `/beta` and `/admin/login` HTML stay tracked. Acceptance: a grep of the evidence folder for `@` addresses returns nothing before the P1.0 commit. |
| R3-388-05 | MED | The reference design exists only as an external artifact URL. Nothing in the repository describes Footy Record, Stats Desk or Club Archive (tokens, type scale, shell anatomy, page layouts); `afldb-worker` and `afldb-closure` hold no tool that can open the link, and the link's content can change after apply. P1b to P6 would be implemented and checked against a reference neither agent can read: the mechanical checklist passes on an invented design, and the mismatch surfaces only at the owner's readiness approval, after every phase is built. Sixteen boards also cannot cover 50 routes in three designs, and the plan is silent on routes with no board. | Plan `:20`, `:354`, `:139-144`; `.claude/workflows/ui-change.yaml:37-41` ("silence is not" acceptable); a repository search for the three design names finds only the plan, the ledger, the index and the reviews | P1.0 adds: export the boards (images plus a written token and component specification) to `issues/open/AFLDB-ISSUE-388-evidence/reference/`, hashed in the tracked `SHA256SUMS`. 5.3 maps each board to a route and state; every route or state with no board is declared "no reference; composed from the design's primitives; owner eyeball at phase exit". |
| R3-388-06 | MED | Beyond P2 nothing mechanical proves a design presentation shows the same facts as Classic. "One fetch, several presentations" (3.9) means about 150 new presentation components that format nullable statistics and re-emit page furniture. (a) NULL versus zero: `StatValue` is tested, but a presentation that computes a bar width, a difference or a total with `?? 0` fabricates history, and the only declared state is one pre-1965 player table in P2; P3 to P5 routes with unrecorded statistics (old matches, seasons, compare) name none. (b) Seven pages emit JSON-LD from the page body and `Breadcrumbs` emits another; a design presentation that omits them, or the `h1`, loses structured data on a production switch with every check green. | Plan `:273-278`, `:299-303`, `:362-363`; `src/lib/format.ts:16-19`; JSON-LD in `src/app/players/[slug]/page.tsx`, `clubs/[slug]`, `matches/[id]`, `coaches/[slug]`, `brownlow/[year]`, `records/[category]`, `page.tsx`, `src/components/Breadcrumbs.tsx` | Detail 3.3. |
| R3-388-07 | LOW | In `PHASE_PRODUCTION_BUILD` the config accepts `AFLDB_SITE_DESIGN` when the record is absent, so a direct `next build` skips the resolver and readiness. | Plan `:91-93` | Config requires the record only; the resolver is its sole writer. |
| R3-388-08 | LOW | Candidate and adopted releases without a record are underspecified: a candidate built from a pre-388 revision has no record (should read `classic`, `source: "none"`); `adopt` of a post-388 in-place bundle reads `classic` whatever it was built as. The promote refusal text should name both exits (accept, or rebuild with `AFLDB_SITE_DESIGN=<serving>`). | Plan `:94-103`; `deploy/release.mjs:1855-1899` | State both in 3.2.3; one unit case each. |
| R3-388-09 | LOW | `site-design-check` has no inputs for the season, club slug, on-demand slug and unmatched URL it must request, and the design-change smoke's "one ISR path" is unnamed while `--smoke-paths` defaults to empty. | Plan `:109-113`, `:97-99`; `deploy/release.mjs:1021` | Name the arguments; the smoke may use `/` (ISR, `src/app/page.tsx:26`). |
| R3-388-10 | LOW | The CSS-scope test covers selectors and class names; `@keyframes` and other at-rule names are global and ship on every route. Classic defines `admin-nav-pending` and `nav-sheet-in`. | `src/styles/globals.css:1558`, `:1824`; plan `:165`, `:333` | Test also requires `ds-` on at-rule names in design CSS. |
| R3-388-11 | LOW | The shell's Grid Solver read must swallow failures to "omit": `getSiteSettings()` rethrows everything but a missing table, and the root layout has no `global-error.tsx`. | `src/db/queries/site-settings.ts:40-47`, `:76-97`; plan `:253-255` | A `getGridAudienceForNav()` getter in the `getSiteTheme` shape, default omit. |
| R3-388-12 | LOW | Preview spec ordering: the sign-out case destroys the server session behind the shared `state.json`, so every later case and the three capture projects run signed out; a second login inside one TOTP step is refused. Also "after sign-out `/` shows no witness" passes through a hard navigation whether or not sign-out did a full load. | `src/app/admin/logout-action.ts:12`; `tests/admin-nav/auth.setup.ts:17-19`; `playwright.admin-nav.config.ts:35-49`; plan `:338-344` | Sign-out runs last in its own project that depends on the others; assert the witness after an in-page link click. |
| R3-388-13 | LOW | The resolver cannot import the application's database client (`server-only`), and must load env exactly as the build does. | `src/db/client.ts:7`, `:19`; plan `:81-85` | Own `postgres` connection from `DATABASE_URL`; `loadEnvConfig(dir, false)`. |
| R3-388-14 | LOW | D-388-8 says incomplete designs reach a browser "only through authorised preview", while 3.3 adds the loopback `env-unready` build. The exception is sound (loopback, operator only, refused by both release paths) but is not written under the decision the owner will read. | Plan `:134-138`, `:439-440` | One sentence under D-388-8 in section 6. |
| R3-388-15 | LOW | Draft Mode responses for prerendered routes still carry the header that tells the client router the payload is static, so the previewing admin's own browser may keep preview payloads after claim expiry, where no full load occurs. That admin only. | `next/dist/build/templates/app-page-runtime.js:1049-1061` | See LQ3-2; the "claim-expiry banner" case reloads before asserting. |
| R3-388-16 | INFO | `/aflw/<unmatched>` already mismatches on hydration in Classic (static not-found prerendered outside `/aflw`, client pathname inside it). 5.6 item 4 should use a non-AFLW URL, or it fails on a pre-existing condition. | `src/components/SiteNav.tsx:34-36`; `src/lib/site-nav-model.ts:115-117` | Name the URL. |
| R3-388-17 | INFO | `tests/deploy-release.test.ts` drives a fixture build; it must write the resolution record for the new cases. | `tests/deploy-release.test.ts:686` | None. |
| R3-388-18 | INFO | `draft-mode.md:308` is the guide (`02-guides`), not the API reference of the same name. Content matches. | `next/dist/docs/01-app/02-guides/draft-mode.md:308` | None. |
| R3-388-19 | INFO | `IssuesIndex.md:8` still reads "plan PROPOSED"; P0 covers it (R2-388-23). | `IssuesIndex.md:8` | None. |

## 3. Detail

### 3.1 R3-388-01: the DEV gate

Failure scenario. DEV serves Classic. An admin saves a ready Stats Desk. The operator runs `sync-dev.ps1` for
an unrelated change. The resolver runs (it is the first command of `npm run build`), writes
`{ design: "stats-desk" }`, and the script refuses for want of `-AcceptSiteDesign`. The operator, who wanted
only the unrelated change, runs it again. "Previous record" now says `stats-desk`, the resolved design is
`stats-desk`, no change is seen, DEV is rebuilt and restarted in Stats Desk with no acceptance given. The same
happens after any build that fails once the resolver has run. If instead the comparison is made after the
build, the refusal arrives when `.next/standalone` already holds the new build and its static assets, with
the old workers still running.

Plan change (3.2.4, 5.2, 5.7):
1. The resolver gains a no-write mode. `sync-dev.ps1` runs it as its own remote step BEFORE `npm run build`.
2. The serving design comes from the running service: the witness reader that `site-design-check` already
   needs, against `http://127.0.0.1:3100` with the minted claim. Unreachable or ambiguous: refuse unless
   `-AcceptSiteDesign` is given. The resolver's record is never read as evidence of what is served.
3. Cases in `tests/sync-dev-static.test.ps1` and `tests/sync-dev-remote.test.sh`: the gate step precedes the
   build step; a refusal writes nothing; `env-unready` is refused.
4. 5.7 adds a negative run: with the ready design saved, `sync-dev.ps1` WITHOUT the flag, twice. Both refuse
   before the build; `BUILD_ID` is unchanged; `site-design-check --expect classic` passes after each.

Production is not affected: `release.mjs` compares release records in a fresh workspace.

### 3.2 R3-388-02: declare the differences before apply

Plan change (3.6, 5.1, 5.4, 5.6):
- (a) Route table: every baseline row is unchanged; exactly two rows are added, `/admin/[...missing]` and
  `/beta/[...missing]`, both dynamic. Any other difference is a FAIL.
- (b) `/admin/settings` leaves the DOM-equality set from P1a; it keeps computed-style equality of the listed
  elements and its captures. 5.7 compares `/admin`, `/admin/login`, `/beta` by DOM and `/admin/settings` by
  computed style.
- (c) The normaliser also removes Server Action ids. It is frozen at P1.0 by a control: build `ecebec07`
  twice in separate workspaces, normalise the 13 routes' HTML, and require an empty diff; the normaliser's
  hash is recorded with the baseline. A normaliser changed later needs the control re-run. This replaces
  judgment about what may be normalised with a test, and removes the dependency on LQ3-1.
- (d) 3.6 declares the staff 404 change and P1a captures it once.

### 3.3 R3-388-06: presentation parity

Failure scenarios. (a) P5, Stats Desk `/players/compare`: a difference column computed as
`(a ?? 0) - (b ?? 0)` shows a figure for a statistic neither player has recorded. The named instance is two
modern players; captures pass; readiness flips. (b) P2, Club Archive `/players/[slug]`: the presentation
omits the `playerSchema` block the Classic body emits. Every check is green; the production switch removes
structured data from about 13,000 pages.

Plan change (5.2, 5.3, 5.6):
1. `tests/site-design.test.ts`: for each converted route, render the Classic and each design presentation
   from one fixture that contains null and zero statistics, and require the same count and order of
   not-recorded cells and the same set of zero cells. Fails on any coercion in either direction.
2. 5.3: each of P3 to P5 names one pre-recording-era instance per route that carries nullable statistics.
3. 5.6 adds item 5: for the phase's routes, the design build's `<title>`, canonical link, robots meta, `h1`
   text and parsed JSON-LD blocks equal the same-day Classic build's.

## 4. Owner-decision conformance

| Item | State | Plan | Reason |
|---|---|---|---|
| 1. D-388-5: rebuild and restart through the release gate; saving is not publishing; build input; every worker; restore; hourly, daily, `/about`, `/privacy`, not-found; per-worker decision kept | MET for production mechanism and DEV; production attribution OPEN (D-388-9) | 3.1, 3.2, 5.7, section 6 | All elements specified and asserted; production per-worker proof correctly left to the owner and gates only the production switch. DEV gate defect: R3-388-01. |
| 2. D-388-6: admin, login, beta keep their UI; wrapper only if it isolates; code evidence | MET | 3.4 | Surface-by-surface table, rejected alternatives with source evidence, stop condition if P1 proofs fail. Citations verified. |
| 3. D-388-7: real browser, production build, HTTPS or host localhost; Secure kept; authorisation, CSRF, expiry, ending, cache proof | MET | 3.5, 5.4, 5.5 | Environment decided before code with a stop condition; guard, origin check, 2 h claim, endings and the no-leak proof (with cold path) are specified. |
| 4. D-388-8: readiness enforced by the save action; Classic selectable; unready only by preview; definition; negative test | MET | 3.3, 5.2 | Enforced in action and build; strict validator; direct-save negative test named. Loopback exception should be written under the decision (R3-388-14). |
| Every MED resolved | PARTIAL | 7a, 7b | All have dispositions; R2-388-06 (d) is inadequate (R3-388-01). R2-388-11 is the owner's (D-388-9). |
| Classic baseline before any edit; per-phase routes and states at 1440, 834, 390, light and dark | PARTIAL | 5.1, 5.3 | Present, pinned and before any edit; the comparison contract needs R3-388-02, -03, -04. |
| Theme toggle with saved and system preferences; D-388-1 amended | MET | 3.8, section 6 | Three paths mirror `globals.css:70-122`; system-dark and system-light frames declared. |
| Grid Solver navigation without dynamic public pages | MET | 3.7, 5.6 | Stored audience only, no session read; proven per design by route table and cache assertions. |
| `formatStat` reused, `formatBrownlow` states kept, stable club ids | MET | 3.9, 5.2 | Matches `format.ts:16-19`, `:44-61`; identity by id. Verification should extend past P2 (R3-388-06). |
| Every R-388 finding has a disposition and a concrete verification | MET | 7a | All 18 plus Q-8. |
| Revision history and Plan state line | MET | `:4-15` | Both present and current. |

## 5. Closure audit

Launch review: R-388-01 closed. R-388-02 closed. R-388-03 closed. R-388-04 closed (reference durability is
new: R3-388-05). R-388-05 closed. R-388-06 closed. R-388-07 closed. R-388-08 closed. R-388-09 closed as
raised (follow-on R3-388-02, -03, -04). R-388-10 closed. R-388-11 closed. R-388-12 closed (follow-on
R3-388-06). R-388-13 closed. R-388-14 closed. R-388-15 closed. R-388-16 closed. R-388-17 closed. R-388-18
closed.

r2 review: R2-388-01 closed. R2-388-02 closed. R2-388-03 closed. R2-388-04 closed. R2-388-05 closed.
R2-388-06 (a), (b), (c) closed; **(d) not closed** (R3-388-01). R2-388-07 closed as raised (follow-on
R3-388-02, -03, -04). R2-388-08 closed (ordering note R3-388-12). R2-388-09 closed. R2-388-10 closed.
R2-388-11 closed as an owner item (D-388-9 OPEN, handled safely). R2-388-12 closed. R2-388-13 closed.
R2-388-14 closed. R2-388-15 closed. R2-388-16 closed. R2-388-17 closed. R2-388-18 closed. R2-388-19 closed.
R2-388-20 closed. R2-388-21 closed. R2-388-22 closed. R2-388-23 closed (pending P0).

## 6. LIBRARY QUESTIONS for the orchestrator

- **LQ3-1.** Server Action ids are salted with the build's encryption key (`webpack-config.js:426`, `:452`,
  `:1964`; `build/index.js:646`). Is that key reused from `.next/cache` between builds in one checkout, and
  in what form do ids reach server-rendered HTML in React 19 (hidden `$ACTION_ID_` inputs)? Depends on it:
  the 5.1 normaliser. The two-build control in 3.2 (c) removes the dependency.
- **LQ3-2.** A Draft Mode response for a prerendered route is sent with the "is prerender" header
  (`app-page-runtime.js:1049-1061`, not conditioned on Draft Mode). Does the 16.3.1 client router then keep
  that payload for the static stale time? Depends on it: whether the "Preview ended" states (claim expiry,
  capability loss) need a forced reload, and how the claim-expiry spec case must be written (R3-388-15).
- **LQ3-3.** Is `config.env` serialised into the standalone bundle (`required-server-files.json` or
  `server.js`)? Only relevant if the orchestrator wants an in-bundle record of the built design for `adopt`
  and `status` (R3-388-08); R3-388-01 does not depend on it.

## 7. Checked and found sound

- Build input: `env` values are defined for every compiler (`define-env.js:54`, `:62`; `env.md:53`); phase
  function form (`01-next-config-js/index.md:85-88`). No test or tool imports `next.config.ts` as a value
  (`tests/admin-upload-route.test.ts:299` reads it as text), so the phase function breaks no caller.
- Release path: the build runs `npm run build` in a fresh extract with the checkout's `.env`
  (`release.mjs:1079-1090`), `tsx` is installed (`npm ci` without `--omit=dev`, `release.mjs:1081`;
  `package.json:84`), the record can be read before `:1111`, the smoke tolerates a 307 today (`:864-875`)
  and the claim mint is reusable (`:779-787`). A shell `AFLDB_SITE_DESIGN` reaches the build (`:1047-1053`).
- Draft Mode: enabled only when the cookie equals the build's id (`draft-mode-provider.js:18-20`); `Secure;
  SameSite=None` outside development (`:35-41`); `isEnabled` is false in every legacy prerender
  (`request/draft-mode.js:52-56`, `:121-126`); a Draft request has no cache key and is `private, no-store`
  (`app-page-runtime.js:373`, `:1001-1003`); action requests never take a cache key (`:373`).
- CSRF: Origin host must equal the forwarded or direct host (`action-handler.js:438-466`); the admin and
  claim cookies are `SameSite=Lax` (`session.ts:221`).
- Authorisation: `site.settings` is super admin only (`capabilities.ts:177`); kinds cannot cross
  (`tokens.ts:101`); the two-file split satisfies the per-file boundary policy and a `page.tsx` catch-all is
  a listable boundary (`tests/auth.test.ts:1856-1867`, `:1914-1921`, `:2002`, `:2037-2044`).
- Staff catch-alls: a dynamic segment with no `generateStaticParams` is rendered per request and never
  cached (`generate-static-params.md:57`), so `/beta/[...missing]` adds no anonymous cache-write surface;
  `/admin/**` is `force-dynamic` (`admin/layout.tsx:11`).
- Cache assertions are observable: `/` exports `revalidate` (`src/app/page.tsx:26`); `/seasons/[year]`,
  `/clubs/[slug]` and `/players/[slug]` export `revalidate` and `generateStaticParams`; `/about` and
  `/privacy` export neither `revalidate` nor `dynamic`; `x-nextjs-cache` is set for every prerendered route
  (`app-page-runtime.js:1049-1056`).
- Route-group rejection: derived tags come from the route file path (`implicit-tags.js:15-42`, `:63`;
  `revalidatePath.md:149-151`, `:161-162`); cross-root navigation is a full load (`layout.md:145`).
- LQ-1 answer: CSS is collected from the import graph whether or not rendered
  (`flight-client-entry-plugin.js:491-497`).
- No `loading.tsx` or `template.tsx` exists under `src/app`, so no loading state is reachable; only
  `error.tsx` and `not-found.tsx`.
- No migration, grant or query change; no file under `src/search/`; `formatBrownlow` states intact.
- 5.5: loopback 3100 is the cluster (`deploy/Caddyfile:142-149`); DEV traces requests (`sync-dev.ps1:21`).

## 8. Files written

Only this file. Nothing else under `documentation/` was read except the two reviews named in the brief.

## 9. ORCHESTRATOR ADDENDUM

Written by the orchestrator (afldb-orchestrator, 8 Dec 2026), not the reviewer. Nothing executed.

| LQ | Answer | Effect |
|---|---|---|
| LQ3-1 | **Not traced to a conclusion, and no longer needed.** The plan adopts the reviewer's two-build control (5.1): the normaliser strips Server Action ids and is frozen only when two separate-workspace builds of `ecebec07` normalise to an empty diff, so the exact key reuse and HTML form do not matter. | None beyond rev 4 section 5.1. |
| LQ3-2 | **Not settled from source; treated as "the payload may be kept".** The plan therefore never relies on the client router dropping a preview payload: Start and Exit force a full document load (3.5), sign-out in Draft Mode ends with a full load, and the claim-expiry case reloads before asserting (5.2). Residual exposure is that admin's own browser only, until its next full load. | R3-388-15 folded (rev 4, 5.2). |
| LQ3-3 | **Not needed.** Rev 4 records the design in `release.json` from the resolver's record and states the `adopt` behaviour explicitly (`source: "adopted"`, overridable with `--site-design`), so no in-bundle record is required. | R3-388-08 folded (rev 4, 3.2.3). |

**Disposition of this review.** Verdict PASS (no CRIT/HIGH): the re-review loop stops here (round 2 of a
maximum 3 re-review rounds). All 6 MED and 9 LOW and the 4 INFO items are folded into plan rev 4 by the
orchestrator and listed in its section 7c; rev 4 was not sent for a further review round. D-388-9 remains an
open owner decision gating only a production design switch.

**Durable-return note:** writes were limited to the plan and review artifacts under `documentation/plans/`; the
reviewer's return is persisted here (sections 1 to 8 are its content) rather than under `.phaneslight/returns/`.
