<!-- DOC | Plan review at launch of AFLDB-ISSUE-388 phase P1a: plan rev 3 to rev 6 delta and P1a readiness -->
<!-- DOC-DATE: 2026-12-08 -->
# REVIEW p1a: AFLDB-ISSUE-388 site designs, plan rev 6, phase P1a launch (afldb-reviewer, 8 Dec 2026)

Scope: (a) the delta from plan rev 3 (r3 PASS) to rev 6; (b) whether P1a can be implemented as specified.
The design r3 passed and the owner decisions of section 6 were not reopened. Read: the plan
(`issues/open/AFLDB-ISSUE-388.md`, 621 lines, in full), the r3 review, the rev 5 to rev 6 diff, the baseline
`README.md` and `ADDENDUM-20261208-cleanup.md`, and targeted ranges of the code and of Next 16.3.1 under
`node_modules/next/dist`. Read-only: no command run, no agent spawned, no code or plan edited.

## 1. Verdict

**PASS-WITH-MED.** 0 CRIT, 0 HIGH, 8 MED, 4 LOW, 1 INFO. P1a may start. No finding needs an owner decision
except the one question 5.5 already puts to the operator (R4-388-07). Every MED is resolved by the
orchestrator, and R4-388-01, -02, -03 and -04 are resolved **before the code they bind is written**.

Under this run's constraints (no database write, no deployment) P1a **cannot reach its exit criteria**. It can
be implemented and partly evidenced; it must be reported as "implemented, exit criteria PENDING", never as
done (R4-388-08, section 4).

## 2. Findings

| ID | Grade | Evidence | Statement | Recommended disposition |
|---|---|---|---|---|
| R4-388-01 | MED | Plan `:100-103`; `node_modules/next/dist/cli/next-typegen.js:81`; `package.json:12` | The plan lists `next typegen` among the "other phases". It is not: `next typegen` loads the config with `PHASE_PRODUCTION_BUILD`. With rev 4's fold of R3-388-07 (the config throws when `site-design.build.json` is absent) `npm run typecheck` (`next typegen && tsc --noEmit`) throws on every checkout where the resolver has not run. | Detail 3.1. Resolve before `next.config.ts` is edited. |
| R4-388-02 | MED | Plan `:323` against `:173-180`, `:231-232`, `:80`, `:324` | "`SiteFrame` with Classic only" does not say what the public frame renders for a non-Classic effective design. The design shells arrive at P1b, yet P1a ships `startSiteDesignPreview`, which accepts any known design, and the Preview buttons. | Detail 3.2. Decide and record before `SiteFrame` is written. |
| R4-388-03 | MED | Plan `:323`, `:385-396` | The P1a exit says "tests (5.2) pass", but the 5.2 table is not tagged by phase (only parity says "from P2"). Coverage manifest, CSS scope, `TOOL_NAV`, `getGridAudienceForNav`, tray and `format.test.ts` cases have no P1a subject. Nobody can tell a deferred case from a missing one. | Detail 3.3. Write the P1a subset into the phase record before coding. |
| R4-388-04 | MED | Plan `:120-122` against r3 review `:63-64` | r3 asked: service unreachable or ambiguous, "refuse unless `-AcceptSiteDesign` is given". Rev 4 reads as an unconditional refusal (the "without `-AcceptSiteDesign`" clause can attach to "a difference" only). Then a DEV service that is down or crash-looping cannot be redeployed: the gate cannot read the serving design, so the fix build is refused. | Implement r3's wording: unreachable or ambiguous refuses unless `-AcceptSiteDesign <resolved design>` is given. One more case in `tests/sync-dev-static.test.ps1`. State it in the `docs/deployment.md` section. |
| R4-388-05 | MED | Plan `:379-381`; `ADDENDUM-20261208-cleanup.md:21-26`; `src/app/admin/layout.tsx:36`; `src/app/admin/page.tsx:33`; baseline `README.md:133`, `:137` | Rev 6 says later phases compare fresh staff captures against the 8 recorded hashes. They cannot match. The hashed `/admin` HTML carries the signed-in account's address (a throwaway account whose local part holds a timestamp, since deleted) and the dashboard's recent audit rows (also deleted). A mismatch is a bare hash with no source file left to diff. | Detail 3.4. |
| R4-388-06 | MED | Plan `:358-360` against `:377-378` | 5.1 requires the DOM and route-table base to be the merge-base "built the same day against the same database as the candidate". Rev 6 adds "later phases reuse this verified baseline and do not rebuild it". For P1b onward the two contradict (the merge-base will contain P1a). For P1a they agree only while the candidate is built on 8 Dec against unchanged data. | Detail 3.5. |
| R4-388-07 | MED | Plan `:446-447` | 5.5 requires, **before P1a code is written**, the operator's statement whether DEV has an HTTPS origin serving the production build. Rev 6 records no answer. | The orchestrator puts the one-line question to the owner through the main session at launch and records the answer. The code does not differ between the two environments (`secure: secureCookies()`, Draft cookie as Next sets it), so only the 5.5 run waits on it. |
| R4-388-08 | MED | Plan `:323`, `:432-442`, `:444-452`, `:398-405`; `tests/admin-nav/auth.setup.ts:23-46` | In this run five of the P1a exit items are necessarily unmet (section 4). The plan has no "implemented, not exited" state, so a report of "P1a complete" would drop them silently. | The phase report carries the table of section 4, criterion by criterion, RUN or PENDING with the reason. The plan state line and trackers say "P1a implemented; exit criteria PENDING (deploy and admin session)". Pending captures are `VISUAL: UNVERIFIED`, never prose (CLAUDE.md §15). |
| R4-388-09 | LOW | Plan `:225-226`, `:218-219`; `src/lib/auth/tokens.ts:25-34`, `:101-103` | `AccessClaim` requires `epoch`; the preview claim's value is unstated (no `minEpoch` is passed, so any constant works). The resolver's return when `AFLDB_SITE_DESIGN_BUILT` is undefined or not `isSiteDesign` (vitest, a foreign runtime) is unstated. | Fixed `epoch` constant, documented. Not a strict design: return `classic`. One resolver case each. |
| R4-388-10 | LOW | Plan `:240-241`, `:246-248`, `:251-252`; `src/app/admin/logout-action.ts:13` | "Finishes with a full document load" has no mechanism: a Server Action `redirect()` is a client-router navigation, and sign-out today ends in `redirect('/admin/login')`. The banner's position in the root layout and the home of its CSS are unstated. | Any mechanism that passes the preview spec and 5.4 item 5 is acceptable. Keep the skip link first; record changed CSS bytes of `/` (3.6 item 1 speaks only of added links). |
| R4-388-11 | LOW | Plan `:125-127`, `:138-140`, `:79`; `src/app/api/health-event/route.ts:61-70` | `site-design-check`: no rule for `--workers N` when no `x-afldb-worker` header arrives, and no defaults or stop rule for N and R. "Live in this release: X (build <BUILD_ID>)" names no source for the id; the only reader in `src/` is private to the health-event route. | `--workers` given and no header seen: FAIL naming `AFLDB_TRACE_REQUESTS`. Omitted: witness and caching only, output says "workers: unattributed". Share the existing `BUILD_ID` reader. |
| R4-388-12 | LOW | Plan `:88`, `:117-122`; `deploy/sync-dev.ps1:334-353`; `package.json:66` | The gate step needs the new revision and its `node_modules`, so it sits after the fast-forward, `npm ci` and migrations. "Refuse ... writing nothing" is true of the gate and the build only. `@next/env` is imported by the resolver but is not a declared dependency (present only through `next`). | Say so in `docs/deployment.md`. The static test asserts "after install and migration, before build". Declare `@next/env` at next's exact version or note the reliance. |
| R4-388-13 | INFO | Plan `:565`, `:51-52`; baseline `README.md:6` | 7b row R2-388-06 still says "DEV pre-read from the previous record" (superseded by 7c R3-388-01). Preview started from the DEV LAN URL does nothing: the `Secure` Draft cookie is dropped over HTTP (5.5 already routes the proof to localhost). The baseline `tools/` are hashed in `SHA256SUMS`: copy them for P1a, do not edit them. | Text only. |

## 3. Detail

### 3.1 R4-388-01: `next typegen` runs in the build phase

Failure: a fresh clone, a new worktree, the closure agent's typecheck, `merge:ready`, or the off-host typecheck
that `release.mjs build --typecheck off-host` relies on runs `npm run typecheck` with no
`site-design.build.json`. The config throws and the typecheck fails before `tsc` starts. A checkout that has
been built once hides the defect behind its leftover record.

Also verified: `next build` itself loads the config under `PHASE_PRODUCTION_BUILD` in the parent
(`build/index.js:498`) and in the webpack worker (`build/webpack-build/impl.js:376`). Both run after the
resolver in `npm run build`, so the record exists. `next dev` and `next start` use other phases
(`server/lib/router-server.js:115`).

Plan change (3.2.2), smallest form that keeps R3-388-07 (a direct `next build` cannot skip readiness): in
`PHASE_PRODUCTION_BUILD` with the record absent the config throws **unless the CLI command is `typegen`**,
where it resolves `AFLDB_SITE_DESIGN` or `classic`. How the config recognises typegen (for example the
command in `process.argv`) is a library question for the orchestrator, which holds `context7`: see LQ4-1.

Acceptance: in the fresh disposable workspace run `npm run typecheck` **before the first build** (exit 0);
then a direct `next build --webpack` with no record refuses; then `npm run build` succeeds. One config unit
case for each of the three. The order matters: run after a build, the first check passes on a stale record.

### 3.2 R4-388-02: what `SiteFrame` renders at P1a

Two readings are both consistent with 5.3 ("P1a: those 13, Classic, plus banner on") and 5.4 ("witness:
`data-preview-banner`, design Classic"):

- **A.** The public frame is built now: with no shell registered for the design it wraps the Classic chrome
  in `<div class="site-design" data-site-design="x">`. P1a then exercises the client boundary,
  `isStaffPath` and the staff-frame exclusion, and the preview spec's "staff screens contain no
  `.site-design`" is not vacuous.
- **B.** A design with no shell renders today's JSX with no wrapper; `SiteFrame` ships unreachable until P1b
  and the non-Classic Preview buttons do nothing visible.

Either is safe: only a `site.settings` holder in preview can reach it. A proves the D-388-6 isolation
mechanism one phase earlier, which is the proof whose failure stops P1 for an owner choice (plan `:212-214`).
The orchestrator chooses, records the choice in the phase record before coding, and under B states that the
"no `.site-design` on staff screens" case is deferred to P1b.

### 3.3 R4-388-03: the P1a test subset

Proposed P1a subset, to be confirmed by the orchestrator: `tests/site-settings.test.ts` (all three cases);
`tests/admin-settings-actions.test.ts` (all); `tests/site-design.test.ts` resolver cases, claim round-trip
and kind isolation, `isStaffPath`, build-resolver cases, plus the config cases of 3.1; `tests/auth.test.ts`
entries; `tests/deploy-release.test.ts` (all); both `sync-dev` tests; the preview spec; the capture spec for
the 13 Classic routes and the banner. Deferred with a named phase: CSS scope, `TOOL_NAV`,
`getGridAudienceForNav`, tray href, `format.test.ts` (P1b); parity (P2 onward); coverage manifest (the
orchestrator names the phase; it must exist before any readiness flip, plan `:159-161`).

Checked: no existing suite enumerates `src/app/**/page.tsx` in a way the two catch-all pages would break,
other than the admin boundary policy the plan already amends (`tests/auth.test.ts:1856-1867`, `:1914-1921`,
`:2002`, `:2037-2044`).

### 3.4 R4-388-05: staff DOM comparison

Plan change (5.1, cleanup paragraph): the 8 recorded staff hashes are a record of P1.0, not a comparison
target. `/admin` is compared as a pair: the comparison base and the candidate are built the same day, served
on loopback, fetched within one signed-in session of one account, normalised with the frozen normaliser and
diffed on the host. Only the verdict and both hashes are recorded; staff HTML is still never committed.
`/admin/settings` needs no DOM comparison from P1a on (3.6 item 3: computed style, whose baseline JSON is
committed). This costs one extra base build at the moment a temporary admin is approved, and nothing in this
run, where `/admin` is PENDING anyway.

### 3.5 R4-388-06: comparison base

Plan change (5.1): read "do not rebuild it" as "the P1.0 anchor is not rebuilt". The per-phase base rule of
`:358-360` stands. Working rule, valid for every phase: compare the candidate with the available base first;
**an empty normalised diff is conclusive on any day** (equal is equal); a non-empty diff on a data-bearing
route is attributed only by a same-day paired build of the merge-base, never by judgment. For P1a the base is
`ecebec07` while `main` has not moved; the orchestrator records the merge-base it found.

## 4. P1a exit criteria under this run's constraints (question 2)

Constraints: build and loopback serving in a disposable DEV-host workspace are allowed; no database write (so
no temporary admin, no sign-in, no `/search?q=` render); no deployment (no `sync-dev.ps1`).

| Exit item (plan `:323`) | State in this run | Why |
|---|---|---|
| Route table equals baseline plus the two declared rows | RUN | Build only. |
| Classic DOM equals baseline, 13 routes | RUN for 10: `/`, player, club, season, `/about`, `/privacy`, unmatched, `/aflw`, `/beta`, `/admin/login`. PENDING for 3: `/search?q=zzqxv` (writes `nl_search_log`), `/admin` (session; R4-388-05), `/admin/settings` (session; computed style only) | |
| Computed styles, captures, no new font link, CSS bytes of `/` | RUN for the same 10 with a session-free capture (a copy of the baseline `tools/capture.cjs`, same contexts). PENDING for the 3 above and every banner-on frame: `VISUAL: UNVERIFIED` | Banner needs preview. |
| Declared difference 3.6 item 4, captured once | `/beta/a/b` RUN (`/beta/**` is public in middleware, `src/middleware.ts:28`, `:45`). `/admin/x.txt` and `/admin/a/b/c` signed in: PENDING | A signed-out `/admin/x.txt` still redirecting to the login page is a useful RUN check. |
| Tests (5.2) pass | Vitest suites, both `sync-dev` tests, typecheck, build: RUN. Playwright wiring acceptance: RUN by listing only (project names and counts). Playwright execution: PENDING for every new project, since each depends on `setup`, which signs in (`auth.setup.ts:23-46`) | |
| Preview proven in a browser (5.5) | PENDING, whole item | Sign-in, an audit write, the deployed DEV service, and R4-388-07. Its stop condition (Secure cookie not stored: P1a stops, owner decides) therefore stays open. |
| 5.4 with the banner witness | Item 1 RUN. Item 2 RUN only as a loopback rehearsal. Items 3, 4, 5 PENDING | Need an admin in preview. |
| `site-design-check --expect classic` PASS on 4 DEV workers | PENDING | "DEV workers" is the deployed service. A loopback cluster with tracing on is a rehearsal, labelled as one. |
| `sync-dev.ps1` gate, first live run | PENDING | Deployment. Its two test files RUN. |
| Records (5.8), `docs/deployment.md` | RUN | |

The split is coherent if, and only if, the phase report carries this table and P1a is not marked exited.

**`/admin/login` and `/beta` against P1.0 directly: legitimate.** Plan `:361-362` names both. Conditions:
the branch's merge-base is still `ecebec07`; the candidate is served with the same `.env` shape (beta gate
on) and fetched as at P1.0 (no beta cookie, consent declined, baseline `README.md:47-63`); the candidate is
passed through the normaliser and then the redaction (plan `:373-375`) and compared with
`html/normalised-redacted/`. Both pages are free of football data but not of settings: they render the root
chrome (footer, theme, layout from `site_settings`) and `/beta` is `force-dynamic`. A non-empty diff
therefore goes to a paired base build (3.5) before it is called a FAIL.

## 5. Answers to the launch questions

1. **Rev 4 to 6 delta.** Rev 5 adds nothing that binds P1a. Rev 4: all 19 dispositions of 7c are present at
   the lines they cite, with two defects in the fold: R3-388-07 (R4-388-01) and R3-388-01 (R4-388-04). Rev 6:
   the record arithmetic is consistent (39 + 78 + 8 = 125; 117 verifiable), with two defects in the cleanup
   paragraph: R4-388-05 and R4-388-06. Nothing is unimplementable.
2. **Exit criteria.** Section 4.
3. **Not precise enough to implement without a decision:** `SiteFrame` at P1a (`:323`, `:173-180`); the
   config's typegen behaviour (`:100-103`); the P1a test subset (`:385-396`); the gate when the service is
   unreachable (`:120-122`); and the LOW items of R4-388-09 to -12 (`:79`, `:125-127`, `:138-140`,
   `:218-219`, `:225-226`, `:240-241`, `:246-248`, `:251-252`).
4. **Next 16 assumptions to verify before coding:** section 6.

## 6. LIBRARY QUESTIONS for the orchestrator (no `context7` here; flagged, not guessed)

- **LQ4-1.** How can a phase-function config tell `next typegen` from `next build`, both
  `PHASE_PRODUCTION_BUILD` (`next-typegen.js:81`, `build/index.js:498`)? Is `process.argv` stable in the build
  parent and its workers? Depends on it: R4-388-01.
- **LQ4-2.** Does `next.config.ts` (TypeScript) accept a function default export with `phase`? The reference
  shows it in JavaScript only (`01-next-config-js/index.md:49`, `:67`, `:85-88`).
- **LQ4-3.** `env` in the config: is inlining limited to the literal member expression
  `process.env.AFLDB_SITE_DESIGN_BUILT` (no destructuring, no computed key), and does the persistent webpack
  cache in `.next/cache` invalidate when only that value changes? The second matters for DEV's in-place
  builds at 5.7, not for fresh workspaces.
- **LQ4-4.** How does a Server Action end in a full document load (R4-388-10)? Confirm against the
  `redirect` and Server Action docs before choosing between a client `location` assignment and anything else.
- **LQ4-5.** The resolver's catch-all `catch` (plan `:223-224`) must not swallow Next's control-flow errors;
  check the `unstable_rethrow` guidance. It runs only when Draft Mode is on, so prerendering is not affected.

Verified from source, no question left: reading `(await draftMode()).isEnabled` in the root layout does not
make a route dynamic (`server/request/draft-mode.js:52-56`, `:121-126`; only `enable` and `disable` track
dynamic use, `:127-140`); Draft Mode may be toggled from a Server Action (`02-guides/draft-mode.md:308`);
`env` reaches every compiler (`build/define-env.js:54`, `:62`).

## 7. Checked and found sound

- Plan citations for P1a: `src/app/layout.tsx:116-122`, `:137` (the Classic witness markers exist today);
  `src/app/admin/settings/actions.ts:41-141`, `:92-93`, `:138`, `:143-151`; `tokens.ts:25-34`, `:101`;
  `release.mjs:779-787`, `:864-875`, `:1047-1053`, `:1111`; `sync-dev.ps1:353`; `tests/auth.test.ts:1914-1921`;
  `server-cluster.mjs:147`, `:203-206`; `cookie-security.ts:25-27`; `playwright.admin-nav.config.ts:16`, `:35-49`.
- `tests/admin-settings-actions.test.ts` mocks the database client and the session, so its new cases need no
  database. The five existing test homes of 5.2 and both `sync-dev` test files exist.
- Middleware matches every path, dotted ones included (`src/middleware.ts:168`), so `/admin/x.txt` is not a
  middleware bypass; the catch-all pages add no unauthenticated write surface.
- No migration, grant or query change in P1a; no file under `src/search/`.

## 8. Files written

Only this file.
