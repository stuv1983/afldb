<!-- DOC | Independent re-review (r2) of the amended AFLDB-ISSUE-388 site designs plan, rev 2 -->
<!-- DOC-DATE: 2026-12-08 -->
# REVIEW r2: AFLDB-ISSUE-388 site designs, plan rev 2 (afldb-reviewer, 8 Dec 2026)

Reviewed: `issues/open/AFLDB-ISSUE-388.md` rev 2 (453 lines, read in full) against the launch review
`documentation/plans/PLAN-issue388-site-designs-REVIEW.md` (R-388-01..18, Q-1..Q-8), `CLAUDE.md`,
`.claude/workflows/ui-change.yaml`, the code at worktree `D:\dev\afldb-issue-388` and the Next 16.3.1 source
and docs under `node_modules/next/dist`. Read-only: no command run, no agent spawned, no code, plan, ledger,
index or changelog edited. Rev 1 was not re-read from Git (no Git access); the launch review's quotations stand
in for it. Owner decisions are taken as given and not re-argued.

## 1. Verdict

**BLOCKED.** 1 HIGH, 11 MED, 6 LOW, 5 INFO. No CRIT.

The architecture is sound and I found no authorisation, CSRF or cache-leak defect in the design itself. The
HIGH is an acceptance-check hole, not a redesign: nothing in the plan ever proves that a non-Classic design
keeps the site's routes static/ISR, and the plan as written lets that defect reach a production switch with
every exit criterion green. It needs a plan amendment only (no owner decision), but per CLAUDE.md section 15 a
HIGH at plan review stops the run. One owner line is also needed for R2-388-11.

## 2. Findings

| ID | Grade | Statement | Evidence | Recommended plan change |
|---|---|---|---|---|
| R2-388-01 | HIGH | No check ever proves a non-Classic design keeps routes static/ISR. With the built constant `classic` the root layout and every page take the Classic branch, so design shells and presentations never execute during prerender; every "route table equals baseline" exit is therefore a statement about Classic only. The resolver refuses to build an unready design, so no non-Classic build exists before the P6 flip; `site-design-check` only records `x-nextjs-cache`; 5.6 and the P6 exit assert the marker, not caching. | Plan `:143-144`, `:84-85`, `:109-110`, `:283-289`, `:365-370`, `:420`. Dynamic use in a legacy prerender flips the route silently, no build error: `next/dist/server/request/draft-mode.js:212-221`; `x-nextjs-cache` is only set for SSG responses: `next/dist/build/templates/app-page-runtime.js:1049-1056`. 20 pages export `revalidate` (e.g. `src/app/seasons/[year]/page.tsx:46`, `src/app/clubs/[slug]/page.tsx:58`). | Detail 3.1. |
| R2-388-02 | MED | The no-leak proof (5.4 item 3) cannot run as written in the phase that schedules it, and is never scheduled with a real design. P1a previews Classic only; Classic has no marker by 3.6, so "response has the preview marker" is impossible and "count of `data-site-design=\"<preview>\"` is 0" is trivially true. P1b's exit does not re-run 5.4 or 5.5. The cold path (a slug with no on-disk entry) is not tested. | Plan `:283-284`, `:222-223`, `:348-351`. Framework behaviour itself is confirmed: `app-page-runtime.js:373`, `:1001-1003`, `:1079-1083`. | P1a: the witness is the preview banner (give it a stable attribute, e.g. `data-preview-banner`); grep the on-disk entry for that. P1b exit: re-run 5.4 item 3 and the 5.5 spec with a non-Classic design, plus one cold route (a player slug never requested since the build): after the preview request no `.html`/`.rsc` exists for it; after an anonymous request it exists without the marker. |
| R2-388-03 | MED | `preview-actions.ts` cannot satisfy the boundary policy as specified. The policy is per FILE: a file in `PRE_AUTH_BOUNDARIES` is skipped by the guard-first rule and must contain no `requireCapability` at all; a file not listed must guard every exported function. One file holding guarded `startSiteDesignPreview` and unguarded `exitSiteDesignPreview` fails one test or the other; the tempting fix (list the file, or weaken the test) removes the guard-first check from the start action. | `tests/auth.test.ts:2002`, `:2006-2011`, `:2037-2044`; plan `:193-202`, `:314`. | Two files: `preview-actions.ts` (start only, guarded, NOT listed) and e.g. `src/app/admin/preview-exit-action.ts` (exit only, listed with its reason, like `logout-action.ts` at `tests/auth.test.ts:1919`). 5.2 names both. |
| R2-388-04 | MED | Strict validation is specified with a lenient parser. 5.2 defines `parseSiteDesign` as "unknown, absent -> classic" (the repository's parser shape), yet 3.1 routes the save through it while 5.2 expects "unknown value refused", 3.5 "refuses an unknown design", and 3.2.1 "fails the build on an unknown value". Through the lenient parser a direct `design=garbage` save silently stores `classic` (resetting a pending selection, the R-388-16 failure by another door) and a corrupt row builds Classic. | `src/lib/site-settings.ts:603-607`, `:629-633`; plan `:65-66`, `:84-85`, `:195-196`, `:311-312`. | Define two functions: lenient `parseSiteDesign` (display reads only) and strict `isSiteDesign` used by `saveSiteDesign`, `startSiteDesignPreview`, claim verification and the build resolver. Tests: garbage save writes nothing; row holding an unknown value fails the resolver. |
| R2-388-05 | MED | "Attribute absent" is not evidence of Classic. `site-design-check --expect classic`, the release smoke and the `sync-dev.ps1` pre-read pass on anything without the attribute: a 307 to `/beta` (a failed claim mint), an error page, a pre-388 build. 5.6's "saving does not publish" check can pass vacuously. The smoke already accepts `/` as a 307 when no claim exists, where no marker can be read at all. | Plan `:93-94`, `:100`, `:109`, `:367-368`; `deploy/release.mjs:864-875` (smoke accepts 307 to `/beta`), `:779-787`; `src/middleware.ts:156-160`. | Every marker assertion requires status 200 (404 for the unmatched path), `text/html`, and for Classic a positive witness that is already in today's DOM (e.g. `<html ... data-site-layout=` plus `class="site-header"`) together with the attribute's absence. A redirect is a FAIL, not a pass. State what the smoke does when `/` is not rendered (refuse a design-change build). |
| R2-388-06 | MED | Release-gate edge cases are unspecified, and each is hit on the first release that carries P1a. (a) The serving release has no `siteDesign` (every pre-388 release; any release made by `adopt`, which runs no build): promote must treat absence as `classic` or it either throws or demands a flag nobody expects. (b) Hotfix while a selection is pending: the build bakes the pending design, promote refuses, and the only clean path (rebuild with `AFLDB_SITE_DESIGN=<serving>`) is not written down; under time pressure the operator passes `--accept-site-design` and publishes early. (c) Whether readiness applies to `source: env` is not stated. (d) The `sync-dev.ps1` pre-read of "the design DEV is serving" is behind the beta gate. | `deploy/release.mjs:1135-1160` (record fields), `:1855` (`cmdAdopt`), `:1047-1053` (shell env reaches the build unless `.env` names it), `:1504-1532`; plan `:83-85`, `:91-102`, `:115-119`. | 3.2.3: absent `siteDesign` reads as `classic` (unit case in `tests/deploy-release.test.ts`, including an adopted release). 3.2.6: add (c) "hotfix with a pending selection: build with `AFLDB_SITE_DESIGN=<serving>`; record shows `source: env`". 3.2.1: readiness applies to both sources in release builds. 3.2.4: the pre-read uses the previous `site-design.build.json` or `site-design-check`, not an anonymous fetch. |
| R2-388-07 | MED | The baseline is neither durable nor reproducible. It is stored under `reports/ui-evidence/`, which is gitignored, on a host whose workspaces are disposable, across six separately deployed phases; a lost baseline cannot be told from one re-captured after the edit. Separately, "DOM identical" compares HTML captured at P1.0 with HTML rendered days later from a database that keeps changing, so any data- or date-bearing route (`/`, player, club, season) will differ for reasons unrelated to the change, and the comparison gets "normalised" until it passes. | `.gitignore:50`; CLAUDE.md section 11 (disposable workspaces); plan `:282`, `:297-305`. | (1) Text artefacts (route table, HTML, computed-style JSON) are tracked beside the runbook (`issues/open/AFLDB-ISSUE-388-evidence/`), images hashed in a tracked `SHA256SUMS`; the issue records the manifest hash before the first P1a commit. (2) The DOM comparison builds the baseline commit and the candidate on the same day against the same database; the P1.0 capture remains the visual and computed-style baseline. Data-free routes (`/about`, `/privacy`, not-found, `/admin/login`, `/beta`) may compare against P1.0 directly. |
| R2-388-08 | MED | The Playwright wiring the plan relies on does not exist. The admin harness runs only `admin-nav.spec.ts`, so the new preview spec is never executed (a run without a file filter passes with zero preview tests). `tests/e2e/responsive-nav.spec.ts` runs in a config with no admin session or setup project, so "nav parity per design (preview session)" cannot run there. No project provides 834 or 390 with a session. The auth setup declines the consent banner, which shapes every capture. | `playwright.admin-nav.config.ts:16`, `:35-49`; `playwright.config.ts:27-30`, `:43-55`; `tests/admin-nav/auth.setup.ts:32-35`; plan `:317-318`, `:339`, `:428`. | State the config change (a `site-design-preview` project depending on `setup`, or a dedicated config), the three viewport projects, and `AFLDB_E2E_BASE_URL=http://localhost:3100` for 5.5. Move per-design nav parity into the admin-session harness; keep `responsive-nav.spec.ts` for Classic. Acceptance: the run lists the preview spec's test count. |
| R2-388-09 | MED | Evidence-contract defects in 5.3. (a) "The 10 public routes of 5.1": 5.1 names 12 routes of which 8 are public; closure cannot tell a complete set from a short one, and `/search` (in the launch review's set) is absent. (b) The unanswered consent banner is not a declared state: it renders outside the design wrapper with Classic and preset tokens, fixed to the bottom above `z-index` 30, exactly where Stats Desk's bottom tabs and the drawers sit, and the capture session has already declined it. (c) The preset proof is scoped "inside the wrapper", but `body` and `html` are outside it and a preset styles `body` at a specificity equal to `body:has(> .site-design[...])`, so source order decides. (d) A design overlay portalled to `<body>` escapes every scoped selector; the plan does not forbid it. | Plan `:298-300`, `:329-331`, `:151`, `:162-163`; `src/app/layout.tsx:194`; `src/components/ConsentBanner.tsx:42-61`; `src/styles/globals.css:1897-1902`, `:1759-1765`; `src/styles/themes.css:111-114`. | (a) Name the routes; correct the count. (b) Add state "consent unanswered" at 390 and 1440 per design (fresh context, no stored consent) and decide whether the banner sits inside the public frame. (c) Add `html` and `body` to the preset-equality element list. (d) 3.4: overlays render inside the wrapper; no portal to `<body>`. |
| R2-388-10 | MED | The R-388-18 verification cannot produce its stated result, and 3.5 misdescribes the new-build case. After a new build the old bypass cookie no longer matches `previewModeId`, so Draft Mode is NOT enabled; the banner renders only when it is, so no "Preview ended" banner can appear. An executor following section 7 meets a contradiction at the P1b redeploy. | `next/dist/server/async-storage/draft-mode-provider.js:18-20`; plan `:208-212`, `:432`. | 3.5: after a new build the visitor is silently back on the live, cached site; both stale cookies are inert until Exit or expiry. Section 7 expected observation: no banner, live design, `x-nextjs-cache` present. The banner cases are claim expiry, session end and capability loss only. |
| R2-388-11 | MED | Owner decision 1 asks how EVERY worker is verified. On production the check has no worker attribution (the header exists only under `AFLDB_TRACE_REQUESTS=on`), so it is zero-mismatch sampling, not per-worker proof. The technical risk is small (one build, one inlined constant), but the plan substitutes a weaker check without an owner line. | `deploy/server-cluster.mjs:147`, `:203-206`; plan `:111-114`. | Section 6 records one of: tracing is enabled for the design-switch release (the restart is happening anyway), or the owner accepts the unattributed form for production. 3.2.5 follows that choice. |
| R2-388-12 | MED | 5.4 item 3 and the preview spec assert `Cache-Control: private, no-cache, no-store` and a per-design marker, while the first statically rendered frame of any design that anonymous visitors will see (no Draft Mode, consent unanswered, ISR HIT) is captured only in 5.6, after the readiness flip that 3.3 defines without it. Readiness can therefore be granted on Draft-Mode-only evidence. | Plan `:129-134`, `:289`, `:365-370`. | 3.3 adds condition (4): the live-path run for that design (R2-388-01 items 2-3 and anonymous captures of the phase routes from a design build) is PASS before the flip commit merges. Resolved together with R2-388-01. |
| R2-388-13 | LOW | Classic pages gain the stylesheets of three unused designs and six families' `@font-face` rules from P1b; the plan accepts the links but measures nothing. | Plan `:222-225`, `:443`. | Record CSS transfer bytes for `/` at P1.0 and at each phase exit. See LQ-1. |
| R2-388-14 | LOW | "Loading `.env` the way `tools/db/` does" names no loader; several tools there refuse `.env`. A loader that differs from Next's could read a different database than the build prerenders from. | Plan `:81`; `tools/db/afl-api-identity-correction-rehearsal.ts:52`, `:259`. | Use `@next/env` `loadEnvConfig` in the resolver. |
| R2-388-15 | LOW | Under Draft Mode the resolver adds a session read to the root layout; a failure there throws in a layout with no `global-error.tsx`. | `src/app/layout.tsx:85-90`; plan `:185-191`. | The resolver catches and returns the live design. |
| R2-388-16 | LOW | After sign-out or claim expiry a soft navigation can keep the preview shell, because layouts are reused; only Start and Exit do a full load. Visible to that admin only. | `layout.md:152-154`; plan `:203`, `:212-214`. | Spec asserts no preview marker on `/` after sign-out; or sign-out during preview ends with a full load. See LQ-3. |
| R2-388-17 | LOW | `ClubIdentity` era years are nullable; the plan does not say a missing year renders as absent. | `src/db/queries/clubs.ts:17-18`; plan `:264-265`. | One case in the `ClubIdentity` test: null year renders nothing, never 0. |
| R2-388-18 | LOW | The baseline-commit rule omits files that change build output (`tsconfig*.json`, `postcss`/style config, `tools/build/**`). | Plan `:282`. | Pin to `ecebec07` or extend the list. |
| R2-388-19 | INFO | `next.config.ts:10-14` is cited as "the same build-time pattern", but it is a module-level read used by `headers()`, not the `env` key. The mechanism itself is sound: `env` values are defined for every compiler. | `next.config.ts:14`, `:111-113`; `next/dist/build/define-env.js:54`, `:62`; `next/dist/lib/static-env.js:58-70`; `env.md:53`. | None; this is the repository's first use of `env`. |
| R2-388-20 | INFO | "Under the middleware admin door" is not the guard: the plan's own Exit button posts an action from public URLs. `requireCapability` first is the guard, and it is specified. | Plan `:193-195`; `src/middleware.ts:107-115`. | Reword. |
| R2-388-21 | INFO | The Draft Mode header is `private, no-cache, no-store, max-age=0, must-revalidate`; assert "contains", not equality. | `app-page-runtime.js:1002`. | None. |
| R2-388-22 | INFO | `AccessClaim` has no field for a design and `kind` is `'beta' | 'admin'`; the `preview` kind widens a type in the edge-safe module middleware imports. The kind check prevents cross-use. | `src/lib/auth/tokens.ts:25-34`, `:101`. | State the encoding. |
| R2-388-23 | INFO | `IssuesIndex.md:8` still reads "plan PROPOSED ... next, the operator creates its worktree"; P0 covers it. | `IssuesIndex.md:8`. | None. |

## 3. Detail

### 3.1 R2-388-01 (HIGH): the static/ISR property of a non-Classic design is never tested

Failure scenario. In P2 to P5 a design presentation or shell reads something request-bound: `searchParams`
for a per-design table sort on `/players/[slug]`, `cookies()` for a server-rendered compare tray, `headers()`
for a device hint. In a Classic build that branch never runs, so the route table is identical to the baseline
and every phase exit passes. Preview renders it dynamically by design, so captures pass. At P6 the flag flips
and DEV is rebuilt with the design: every affected `revalidate` route is now rendered per request. Nothing
fails, because 5.6 asserts the marker and the build id and merely records `x-nextjs-cache`. The owner approves
the production switch on that evidence; the release smoke passes; production (2 workers, pool of 10) now
queries PostgreSQL for every public page view. This is the regression the owner's "without making every public
page dynamic" requirement and the "hourly and daily cached routes" wording exist to prevent, and R-388-06's
verification ("route table equals baseline") cannot see it.

Plan change:
1. A way to build an unready design that cannot reach a release. For example the resolver accepts
   `AFLDB_SITE_DESIGN=<design>` with `AFLDB_SITE_DESIGN_ALLOW_UNREADY=1` and records `source: "env-unready"`;
   `deploy/release.mjs build` refuses that source, and `sync-dev.ps1` refuses it without a named switch.
   Unit cases in `tests/site-design.test.ts` and `tests/deploy-release.test.ts`.
2. From P1b, each phase exit adds, per design: a production build with that design in a disposable DEV-host
   workspace, and its route table classifies every route exactly as the baseline does (static, ISR with the
   same window, dynamic). A difference is a FAIL.
3. `site-design-check` asserts instead of recording: for `/`, the hourly route, the daily route, `/about` and
   `/privacy`, a repeat request answers `x-nextjs-cache: HIT`; an absent header or a `private`/`no-store`
   response is a FAIL. Add one on-demand ISR path (a player slug not prebuilt): second request is a HIT. The
   route table cannot show this class, because such paths are generated at request time.
4. Readiness (3.3) gains condition (4): items 2 and 3 PASS for that design (also closes R2-388-12).
5. The release smoke for a design-change build includes one ISR path and the same assertion.

## 4. Owner-decision conformance

| Item | State | Plan | Reason |
|---|---|---|---|
| 1. D-388-5 rebuild and restart; saving is not publishing; build input; every worker; restore; hourly, daily, `/about`, `/privacy`, not-found; per-worker decision kept | PARTIAL | 3.1, 3.2, 5.6 | All elements are specified, but cached routes are recorded not asserted (R2-388-01), Classic is proven by absence (R2-388-05), and production is sampled, not per worker (R2-388-11). |
| 2. D-388-6 admin, login, beta keep their UI; wrapper only if it isolates; code evidence | MET | 3.4 | Wrapper chosen with a surface-by-surface table and evidenced rejections; citations verified. Proof scope needs `html`/`body` and the consent banner (R2-388-09). |
| 3. D-388-7 real browser, production build, HTTPS or host localhost; Secure kept; authorisation, CSRF, expiry, ending, cache proof | PARTIAL | 3.5, 5.4, 5.5 | Environment, authorisation, CSRF and expiry are sound. The cache proof is vacuous where scheduled (R2-388-02), the boundary test cannot pass (R2-388-03), the new-build ending is misdescribed (R2-388-10). |
| 4. D-388-8 readiness flag in the save action; Classic selectable; unready only by preview; definition; negative test | MET | 3.3, 5.2 | Enforced in the action and the build; negative direct-save test named. Needs the strict validator (R2-388-04) and the live-path condition (R2-388-12). |
| Every MED finding resolved | PARTIAL | 7 | Dispositions exist for all; verification is inadequate for R-388-06, -07, -09, -10, -14 (section 5). |
| Classic baseline before any edit; per phase named routes and states at 1440, 834, 390, light and dark | PARTIAL | 5.1, 5.3 | Present and before any edit; not durable or reproducible (R2-388-07); route count wrong and consent state missing (R2-388-09). |
| Theme toggle with saved and system preferences; D-388-1 amended in section 6 | MET | 3.8, 6 | Three paths mirror `globals.css:70-122`; amendment recorded; scheme captures declared. |
| Grid Solver navigation without making public pages dynamic | PARTIAL | 3.7 | The rule is right (stored audience, no session read). Its verification cannot detect a violation (R2-388-01). |
| `formatStat` reused, `formatBrownlow` states preserved, stable club ids | MET | 3.9, 5.2 | Matches `format.ts:16-19`, `:44-61` and `clubs.ts:9-33`; null era years are LOW (R2-388-17). |
| Every R-388 finding has a disposition and a concrete verification | PARTIAL | 7 | All 18 have both; 7 verifications are inadequate (section 5). |
| Revision history and updated "Plan state" line | MET | `:4-13` | Both present. |

## 5. Disposition audit (R-388-01..18)

| ID | Disposition | Verification |
|---|---|---|
| R-388-01 | Adequate (build input, no runtime read). | Adequate in shape; the Classic half rests on absence (R2-388-05). |
| R-388-02 | Adequate (frame, staff path test, catch-alls). | Adequate from P1b once the spec is wired (R2-388-08) and `html`/`body` are in scope (R2-388-09). |
| R-388-03 | Adequate. | Adequate; needs the strict validator (R2-388-04). |
| R-388-04 | Adequate. | Adequate; contract defects in R2-388-09. |
| R-388-05 | Adequate (owner changed it). | Adequate. |
| R-388-06 | Adequate. | INADEQUATE: a Classic route table cannot show a design's effect (R2-388-01). |
| R-388-07 | Adequate. | INADEQUATE: the boundary test cannot pass with one file (R2-388-03). |
| R-388-08 | Adequate. | Adequate; stop condition stated. |
| R-388-09 | Adequate. | INADEQUATE: baseline not durable or reproducible (R2-388-07). |
| R-388-10 | Adequate. | INADEQUATE: item 3 vacuous at P1a, never re-run (R2-388-02). |
| R-388-11 | Adequate. | Adequate. |
| R-388-12 | Adequate. | Adequate. |
| R-388-13 | Adequate. | Adequate (LOW R2-388-17). |
| R-388-14 | Adequate. | INADEQUATE: the e2e harness has no admin session (R2-388-08). |
| R-388-15 | Adequate. | Adequate. |
| R-388-16 | Adequate. | Adequate. |
| R-388-17 | Adequate; section 2 corrected. | Text only, adequate. |
| R-388-18 | Adequate in intent. | INADEQUATE: the expected observation is impossible (R2-388-10). |

## 6. LIBRARY QUESTIONS for the orchestrator

- **LQ-1.** In a 16.3.1 webpack build, does CSS imported by a module that the root layout renders only
  conditionally (or loads through `next/dynamic` or `import()`) still emit a `<link rel="stylesheet">` on
  routes where it is not rendered, and does the `@font-face` CSS of a `preload: false` `next/font` family ship
  on every route of that layout? Decides whether Classic's stylesheet set can stay identical (3.6, 5.1) and
  the size of R2-388-13.
- **LQ-2.** What does `usePathname()` return while the static `/_not-found` document is prerendered, and is
  that document ever re-rendered per request? 3.4 relies on "server `/_not-found`, client real URL";
  `create-initial-router-state.js:30-32` shows only the client half.
- **LQ-3.** After a Server Action that mutates cookies and calls `redirect()` (`adminLogout`), does the client
  receive a fresh root layout, or is the layout retained? Decides whether R2-388-16 needs a full load.
- **LQ-4.** Is any request under `/admin/` or `/beta/` still answered by the static `/_not-found` document once
  `[...missing]` catch-alls exist (paths with a file extension, encoded slashes)? Bounds the D-388-6 claim.

## 7. Checked and found sound

- CSRF for Server Actions: Origin host must equal `x-forwarded-host`/`host` (`action-handler.js:438-466`); a
  request with no Origin passes, which carries no victim cookies.
- Draft Mode keeps routes static: `isEnabled` is false in every legacy prerender (`draft-mode.js:52-56`,
  `:121-126`); a Draft request has no cache key and is `private, no-store` (`app-page-runtime.js:373`, `:1002`).
- Cookie attributes of the bypass cookie in a production build (`draft-mode-provider.js:35-41`).
- Authorisation: `site.settings` is super admin only (`capabilities.ts:177`); the resolver re-checks session,
  `mustChangePassword`, capability and a claim bound to the admin id; `verifyClaim` separates kinds
  (`tokens.ts:101`).
- No migration, grant or audit constraint is touched: `auth_audit_log.action` is free text
  (`023_auth_submissions.sql:99`); `saveSiteSettings` writes an explicit key list (`actions.ts:96-112`).
- Release path facts: `npm ci` then `npm run build` with the checkout's `.env` (`release.mjs:1080-1090`);
  source removed at `:1111`; smoke claim at `:779`; DEV builds in place (`sync-dev.ps1:353`); loopback 3100
  (`deploy/Caddyfile:149`).
- Rejection of route groups: pattern-typed `revalidatePath` targets the route file path including groups
  (`implicit-tags.js:15-42`, `:63`; `revalidatePath.md:149-151`); the affected calls exist
  (`admin/brownlow/actions.ts:142-146`, `:301-305`; `player-links/public-link-pages.ts:16-20`).
- Phase coverage: the 50 public `page.tsx` files are each assigned to exactly one of P2 to P6.
- `usePathname()` in a root-layout client component on static pages is existing practice (`SiteNav.tsx:34-36`).
- Data rules: `formatStat` (`format.ts:16-19`), `formatBrownlow` states (`:44-61`), `listClubs` carries id,
  name, abbreviation and era years (`clubs.ts:9-33`, `:61`); no file under `src/search/` changes.

## 8. Files written

Only this file. One `Glob` of `documentation/plans/*` was made to confirm it did not already exist (file names
only; nothing else under `documentation/` was read apart from the launch review named in the brief).

## 9. ORCHESTRATOR ADDENDUM (afldb-orchestrator, 8 Dec 2026): answers to LQ-1 to LQ-4, and disposition

Written by the orchestrator, not the reviewer. Sources read on 8 Dec 2026 from the installed Next 16.3.1
(`node_modules` junction); nothing executed; context7 not needed.

| LQ | Answer | Evidence | Effect |
|---|---|---|---|
| LQ-1 | **Yes, it ships.** For each server entry (layout or page) the webpack flight plugin walks the static import graph and collects every CSS module it reaches, whether or not the importing component renders; only an unused side-effect-free CSS module is skipped. `next/font` emits its `@font-face` as a CSS module of the module that calls it, so the same rule applies. Conditional rendering does not remove a stylesheet link. | `next/dist/build/webpack/plugins/flight-client-entry-plugin.js:464-528` (CSS collection at `:491-497`, recursion at `:505-518`) | Plan rev 3 states that Classic documents carry the design stylesheet links and `@font-face` rules (inert by scoping), measures CSS bytes (R2-388-13), and keeps "no font preload link" as the exit check. |
| LQ-2 | **Settled by construction, not by the exact value.** The static not-found is built and stored for the route `/_not-found` (`next/dist/shared/lib/entry-constants.js:31`); whatever pathname its prerender exposes belongs to that route and is not under `/admin` or `/beta`, so `isStaffPath` is false on the server; once the staff catch-alls exist (LQ-4) every URL that reaches the document is also non-staff on the client. | `entry-constants.js:31`; `create-initial-router-state.js:30-32` | Rev 3 adds an empirical check at the live-path runs: an unmatched public URL loads with no hydration error (browser console has no React #418 and no `RECOVERABLE_HYDRATION_ERROR` health event, `src/lib/health-init-script.ts:4`). |
| LQ-3 | **Not settled from source.** Whether a Server Action that mutates cookies and redirects delivers a fresh root layout is App Router client-cache behaviour I did not trace to a conclusive line. | — | Rev 3 removes the dependency: sign-out while Draft Mode is on ends with a full document load, and the preview spec asserts no preview witness on `/` after sign-out (R2-388-16). |
| LQ-4 | **Bounded.** A `[...missing]` catch-all matches every remaining segment, dots included; files in `public/` are served before routing; non-canonical paths (encoded slashes and similar) are refused by Caddy's path-shape snippet before Next (`deploy/Caddyfile:142-145`, ISSUE-357); signed-out `/admin/*` requests are redirected by middleware. No residual staff-prefixed case is known from source. | `deploy/Caddyfile:142-145`; `src/middleware.ts:107-115` | Rev 3 verifies `/admin/x.txt`, `/admin/a/b/c` (signed in) and `/beta/a/b` return 404 inside the Classic frame. |

**Disposition of this review (orchestrator).** R2-388-01 (HIGH) and every MED and LOW are folded into plan rev 3
(section 7b of the plan lists each with its verification). R2-388-11 is a genuine owner decision (enable request
tracing on production for the design-switch window, or accept unattributed sampling): it is recorded in plan
section 6 as OPEN (D-388-9) and gates only a production design switch, not phases P1 to P6. A fresh r3 review
follows.

**Durable-return note:** the brief limited writes to the plan and new review artifacts under `documentation/plans/`.
The reviewer's return is persisted here (sections 1 to 8 are its content) rather than under `.phaneslight/returns/`.
