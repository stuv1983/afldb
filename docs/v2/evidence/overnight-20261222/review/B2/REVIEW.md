# B2 review: application code in the CAND-M release delta

Reviewer B2, 22 Dec 2026. Read-only. No repository edit, no commit, no production or DEV contact, no sub-agents.

## 1. Revisions and scope

- Base (production): `7d92042f`. Candidate (CAND-M): `3439bb3f3c5ebb369deb05b47315a0f8be7c8310`, read in `D:\dev\afldb-on-candm` (detached, clean).
- Partition: `src/app/**`, `src/lib/**`, `src/db/queries/**`, `src/search/**`, `src/middleware.ts`, `src/components/**` except `src/components/site-design/{footy-record,stats-desk,club-archive,pages,primitives}/**`.
- Size: 183 files changed, 6,258 insertions, 404 deletions.
- `src/proxy.ts` does not exist. `src/middleware.ts` is **unchanged** in the delta, so the beta gate and the admin door are the code production runs today.
- Outside my partition but read because the design proof depends on them: `next.config.ts`, `tools/build/resolve-site-design.ts`, and the design sections of `deploy/release.mjs` (B1 owns their deep review; I cite line numbers below).

## 2. Coverage statement

| Disposition | Files | What |
|---|---|---|
| Deep-read (whole file, or the whole diff of a modified file) | 118 | Every `.ts`/`.tsx` in the partition except the three below |
| Swept | 3 | `src/lib/classic-fonts.ts`, `src/lib/site-design-fonts.ts` (imports, `src`, `preload` only); `src/lib/club-lineage.ts` (types and header; pure, no I/O) |
| Not inspected | 62 | `src/lib/fonts/**`: woff2 binaries, licence texts, two READMEs |

Pattern sweeps over the added lines of the whole partition: `sql.unsafe`, `dangerouslySetInnerHTML`, `console.*`, `process.env`, `redirect(`, cookie writes, `fetch(`, forwarded headers, `localStorage`. Every hit was read in context.

Not done: no build, no test run, no browser. Framework behaviour was checked against `D:\dev\afldb\node_modules\next` (16.3.1) where a judgement turned on it; those points are marked "by source" below.

## 3. Design selection: can a Classic production release activate another design?

**Verdict: PROVEN that it cannot happen by accident, under three stated preconditions.** A non-Classic design reaches production visitors only through two separate deliberate acts.

### How the live design is decided

1. **Build time only.** `npm run build` runs `tools/build/resolve-site-design.ts` first (`package.json:11`). It writes `site-design.build.json`. `next.config.ts:185-212` reads only that record in the production-build phase and throws if it is missing or names an unknown design. The value becomes `env.AFLDB_SITE_DESIGN_BUILT` (`next.config.ts:218-223`).
2. **Compiled in.** Next inlines `config.env` values as compile-time definitions (`next/dist/build/define-env.js:54`, by source). `src/lib/site-design.ts:42-44` reads it with a static `process.env.AFLDB_SITE_DESIGN_BUILT`, so a runtime environment variable of that name changes nothing.
3. **Nothing at runtime reads the stored selection for rendering.** `site.frontend_design` is read in two places only: `/admin/settings` for display, and the build resolver. I searched every call site of `getSiteDesignState`, `getEffectiveSiteDesign` and `builtSiteDesign` (53 files); none takes a query parameter, header or cookie other than the preview path below.

### The runtime override (preview) cannot reach the public

`getSiteDesignState` (`src/lib/site-design.ts:131-160`) returns a non-built design only when all of these hold:

- Draft Mode is on. Its cookie value is a per-build secret (Next docs, `draft-mode.md`), so a visitor cannot forge it.
- A signed-in admin, no pending password change, holding `site.settings`.
- A preview cookie signed with the session secret, `kind: 'preview'`, not expired, whose `sub` names **that same admin id** and a known design.
- Any thrown error falls back to the live design.

`verifyClaim` rejects a claim of another kind (`src/lib/auth/tokens.ts:104`), and all seven call sites pass an explicit kind, so a beta or admin token cannot be replayed as a preview, nor the reverse. Draft Mode is enabled in exactly one place, `startSiteDesignPreview`, after `requireCapability('site.settings')` (`src/app/admin/settings/preview-actions.ts:40,66`). Draft Mode renders are per-request and not written to the shared cache (Next docs, by source; the ISSUE-388 record holds the DEV no-leak evidence).

### The admin save path changes nothing live

`saveSiteDesign` (`src/app/admin/settings/actions.ts:160-198`) requires `site.settings`, refuses an unknown or unready design, writes one row, audits, and calls no `revalidatePath`. `saveSiteSettings` never writes that key.

### The release gate (facts relied on from `deploy/release.mjs`, for B1 to confirm)

- `:1692-1693` the build reads back what was baked and logs `site design baked: <design> (source <s>)`; an `env-unready` record is refused (`:1003-1010`).
- `:1719-1728` if the baked design differs from the serving release's, the boot smoke must render `/` and witness the new design.
- `:2160-2170` **promote refuses a design change unless `--accept-site-design <design>` names the candidate's design.** A serving release with no `siteDesign` key (production's `7d92042f`) reads as `classic` (`:976-978`).
- The build tree is a fresh `git archive` extract and `site-design.build.json` is gitignored and untracked, so no stale record can be carried in.

### Preconditions

- **P1.** Production's `current` link names a release. With no `current`, the promote design gate is skipped (finding B2-002). Production serves release `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, so this holds.
- **P2.** The operator does not pass `--accept-site-design` at promote.
- **P3.** B1 confirms the cited `release.mjs` lines behave as read.

### What can go wrong, and what it costs

The build is not pinned to Classic by code: it bakes whatever `site.frontend_design` holds in the database the build reads, or `AFLDB_SITE_DESIGN` from the operator's shell or `.env` (finding B2-001). If either is non-Classic the build succeeds with a non-Classic candidate, and promote then refuses. The cost is a wasted build and a delayed sitting, not an activation.

All three designs are `true` in `SITE_DESIGN_READINESS` (`src/lib/site-design-names.ts:36-41`), so readiness no longer blocks a non-Classic bake. The promote gate is the only remaining barrier, which is why P2 matters.

## 4. Other priorities: what I checked and found

| Area | Result |
|---|---|
| Authentication, beta gate | `src/middleware.ts` unchanged. `tokens.ts` adds the `'preview'` kind only. |
| Server actions | Five `'use server'` files changed. `saveSiteDesign`, `startSiteDesignPreview`: capability checked first. `exitSiteDesignPreview`, `adminLogoutWithoutRedirect`: unguarded by design, each affects only the caller's own cookies; both are listed in `PRE_AUTH_BOUNDARIES` (`tests/auth.test.ts:1914-1923`). `season-lists/actions.ts`: comment only. |
| New routes | `/admin/[...missing]` and `/beta/[...missing]` call `notFound()` and read nothing. Specific routes still win over the catch-all. |
| SQL parameterisation | All new SQL uses tagged templates. Two new `sql.unsafe` calls wrap `acceptedBrownlowRowsSql()`, which takes no argument and returns a constant. `isDraftSelection` and `looseNameKey` interpolate literals or bound arrays only. `searchAflwClubs` no longer sends search text to SQL at all. |
| Public vs restricted | `/grid-solver` branches to the design page after the existing `requireAudience` and data loads. `getGridAudienceForNav` never reads a session and fails to `'omit'`. Every public page passes the design component the same data the Classic branch uses; no page adds a query for a design. |
| Cache / ISR | `revalidate-season` accepts at most six paths, each matching `^/players/<slug>-<id>$`, and refuses the whole request on one bad entry. An anonymous reply no longer counts as a cluster acknowledgement. `saveSiteDesign` revalidates nothing, correctly. |
| Data integrity, NULL vs zero | `listCoaches` returns `NULL`, not 0, for a coach with no assignment; the Classic table prints "not recorded" and nulls sort last (`src/lib/sorting.ts:14-17`). |
| Player identity | `/players/compare` tray uses numeric ids. Link writes keep the existing lock and seal checks; see B2-006 for the one new write. |
| Search, Grid Solver | "Drafted" clues changed from excluding two kinds to a positive list of five (ISSUE-379 owner decisions). `draft_kind` is `text`, so `= ANY(text[])` is type-safe. Rows with no kind recorded are now excluded, as the owner decided. |
| Logging, sensitive data | No new log line carries a secret, DSN, cookie or email. The revalidate log prints paths only. The build resolver redacts the DSN from errors. |
| Error boundaries | `retry` is a stable prop in Next 16.3.0 (`error.md:331`, by source); the installed version is 16.3.1. |

## 5. Findings

No CRIT, HIGH or MED.

### B2-001 (LOW) The production build is not pinned to Classic

- **Where:** `tools/build/resolve-site-design.ts:97-135`; `deploy/release.mjs:1651,1679-1687`.
- **Defect:** the release build bakes the stored `site.frontend_design`, or `AFLDB_SITE_DESIGN` if the operator's shell or `.env` sets it. The shell value passes through because `.env` does not define that name.
- **Scenario:** a leftover `export AFLDB_SITE_DESIGN=stats-desk` in the operator's shell, or a stored non-Classic row. The build bakes Stats Desk, the smoke witnesses it, and the release is reported READY. Promote refuses it. The sitting loses a build cycle.
- **On production today:** no; introduced by the delta.
- **Blocks CAND-M:** no. **Replacement candidate needed:** no.
- **Fix (runbook, not code):** before the build, run `tsx tools/build/resolve-site-design.ts --check` and require `{"design":"classic",...}`. After the build, require the log line `site design baked: classic`. Do not pass `--accept-site-design`. Building with `AFLDB_SITE_DESIGN=classic` is the stronger option: the database is then not read at all.

### B2-002 (LOW) The promote design gate is skipped when no release is current

- **Where:** `deploy/release.mjs:2163-2170` (B1's partition; reported because the proof rests on it).
- **Defect:** `designVerdict` is `null` when `current` is absent, so any baked design is promoted without `--accept-site-design`.
- **Scenario:** a host with a releases root but no `current` link, such as a rebuilt host or a first promotion.
- **On production today:** not reachable; production has a current release.
- **Blocks CAND-M:** no. **Replacement candidate needed:** no.
- **Fix:** with no current release, require `--accept-site-design` for any non-Classic candidate. Separate branch.

### B2-006 (LOW) Linking a first-kick-goal row can clear its `match_id`

- **Where:** `src/db/queries/player-links.ts:469-485`; `src/lib/ingest/resolve-names.ts:198-210`.
- **Defect:** after a link, `match_id` is set to whatever `findMatchForRound` returns, including `NULL`. For a season from 2024 it returns `NULL` while only rounds 1 and 2 are loaded ("undecided"). Nothing re-derives the value later except the offline importer.
- **Scenario:** in March 2027 an admin links a 2027 first-kick-goal row during round 1 or 2. The row keeps `match_id` NULL, and its public record shows no match link, until the importer next runs.
- **On production today:** no; before the delta a link left `match_id` untouched, which could point at another player's game. The new behaviour is the safer of the two.
- **Blocks CAND-M:** no. **Replacement candidate needed:** no.
- **Fix:** either re-derive NULL first-kick-goal `match_id` values in the settle once a later round loads, or tell the admin on the link result that the match could not be derived yet.

### INFO

- **B2-003** `exitSiteDesignPreview` is posted to whatever page the banner is on. With the beta gate on and an expired session, middleware redirects that POST, so the cookies are not cleared from a gated page. The visitor lands on `/beta`, a public prefix, where the banner's Exit works. Recoverable; no work.
- **B2-004** `/brownlow/[year]`, its static params and the sitemap now list accepted seasons only (ISSUE-367). A season with votes that is not accepted answers 404 where it rendered before. Intended. Release-day check: compare the count of `/brownlow/<year>` sitemap entries before and after.
- **B2-005** `listUnresolvedLinks` now reads `draft_persons` and `player_name_aliases` on the public client. Both predate migration 039, which seeded the app-read registry, and ISSUE-382 was verified on DEV. I did not verify the grant on production. If it were missing, only `/admin/player-links` would fail, not a public page.
- **B2-007** Career status takes its reference season from `max(matches.season)` and assumes `matches` holds completed matches only. I traced both cases for production's state (2026 complete, 2027 opened and empty): a 2026 player with no 2027 list row reads "2027 status not recorded" either way. `season_list_members` has been app-readable since migration 096.
- **B2-008** The default Classic footer now names the designs' not-recorded marks ("n/r", "not rec.") although only Classic is live. Visible only where the footer is not overridden in the database. Owner-noted as O-3 in the ISSUE-388 record; changed under ISSUE-395.
- **B2-009** The three design stylesheets (about 494 KB of source) and the shell client code are in the root layout's import graph and ship inert to every Classic visitor. My sweep found no selector outside a `ds-` or `.site-design` scope. Declared and owner-accepted (ISSUE-388 plan 3.6 (1); P4-E1-LAYOUT, 12 Dec 2026).

## 6. Previously known findings confirmed addressed

- R10-388-01 (HIGH, shell class reuse): renamed classes present; not re-tested by me.
- ISSUE-393 double-encoded settings rows: the build resolver decodes through the same `fromStore` as the app (`resolve-site-design.ts:204-206`).
- ISSUE-399: a settings read failure in the design resolver falls back to the live design and rethrows Next control-flow errors (`site-design.ts:152-159`).
- ISSUE-410: no wall-clock read remains in the player profile's career rule.
- PR #41 review (insecure-origin preview): the start action refuses with no claim, no Draft Mode and no audit row.

## 7. Accepted limitations (owner references)

- Inert design CSS and JS on Classic: ISSUE-388 plan 3.6 (1); owner, 12 Dec 2026.
- Preview revocation by expiry, exit, sign-out or loss of capability, not by the beta epoch: R4-388-09.
- Season-list changes reach the profile on its 3600 s ISR window, not by per-player revalidation: ISSUE-410.
- A design activation is tracked separately by ISSUE-405 and is not part of this release.

## 8. Release blockers

None in this partition.

## 9. Verdict

**READY-WITH-CONDITIONS.**

Conditions, all operational and none requiring a replacement candidate:

1. Before the production build, the resolver check prints design `classic`.
2. The build log reads `site design baked: classic`, and promote logs `site design unchanged: classic`.
3. `--accept-site-design` is not passed.
4. B1 confirms the `release.mjs` lines cited in section 3.

Reasons: no CRIT, HIGH or MED finding; authentication and the beta gate are unchanged; every new write path checks its capability first; all new SQL is parameterised; and a design change needs a stored or environment selection **and** an explicit promote flag.
