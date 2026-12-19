<!-- deploy | Approved Classic difference routes and masks for the shared-fixes run -->
# Approved Classic differences, shared-fixes run (19 Dec 2026), written before S5 (plan amendment A-5, review R-06)

Base: loopback build of `40a24823` (`/mnt/ssd/afldb-shared-fixes-base-20261219T103938Z`, BUILD_ID `sK-ffgRthi1u2fZbnxEqM`).
Candidate: loopback Classic build of the branch head under test. Method: the ISSUE-388 kit `html-compare.cjs` (normalised HTML,
same anonymous kit context and beta cookie) and `compare-styles.cjs` (computed styles), first base-vs-base (noise), then
base-vs-candidate. **Any difference not listed here is a finding, never a new mask.**

## Masks applied on every route (approved by the owner's ISSUE-395 decision or inherent in any build)

| Mask | Why |
|---|---|
| Footer third line: old `Statistics not collected in a given era are shown as “—”, never as zero.` -> new ISSUE-395 sentence | ISSUE-395 (owner wording) |
| Build-hashed asset references (`/_next/static/...` chunk and CSS file names, BUILD_ID, Flight chunk ids/references, `$ACTION`-free) | inherent in a new build; the kit already normalises these where it can; anything it does not normalise is listed in the result |
| A Flight/manifest reference to the new `global-error` client module, if present | ISSUE-399/401 (new `src/app/global-error.tsx`) |

## Routes whose rendered output is approved to differ (compared, differences recorded and judged against the change)

| Route(s) | Approved difference | Issue |
|---|---|---|
| `/players` | wrapper class `table-wrap players-pin`; at <=1023 px the first column pinned (sticky, 9rem, opaque, edge cue) | 396 |
| `/`, `/search` (no `q`), `/aflw` | server HTML: the SearchBox form's class becomes `search-form search-box-form` (V-03 b); search form stacked at 381-430 px; Chromium's hidden clear-button reserve removed while the placeholder shows (V-01, Classic only); `text-overflow: ellipsis` on the SearchBox field; placeholder cycle limited to strings that fit (after hydration only); reduced-motion static placeholder (after hydration only) | 396, 403-5 |
| `/hall-of-fame?q=<no match>` | empty-state message + "Clear all filters" link instead of two heading-only tables (the unfiltered page must be EQUAL) | 403-1 |
| `/grid-solver` (and its form when rendered) | `class="grid-solver-field"` on every label; label stacked above its control with a gap | 403-2 |
| `/aflw/seasons` | premier cell of an in-progress season without a premier reads "Not yet decided" | 403-4 |
| `/aflw/matches/<key>` | none expected with both club names present (helper returns the same text); differences only for the null-name fixture (tests only) | 400 |
| error frames (fault), route-level `notFound()`, unmatched URLs | `data-theme` re-applied after client render; `/aflw/*` not-found gets an "AFLW home" link after hydration (server HTML equal); Try again re-fetches | 399, 401 |

## Routes that must be EQUAL (masks above only)

Every other route in the kit's anonymous Classic route set (home-adjacent landing pages, player profile and match log,
`/seasons`, `/seasons/<year>`, `/clubs`, `/clubs/<slug>`, `/venues`, `/coaches`, `/draft`, `/records`, `/brownlow`, `/about`,
`/privacy`, AFLW pages other than those listed, unfiltered `/hall-of-fame`), and computed styles of every Classic table other
than `/players` at 360/390/834/1440.

## Design builds (Footy Record, Stats Desk, Club Archive; loopback only, never the DEV cluster)

Approved design differences: footer sentence (395); compare tray absent on `/aflw` and `/aflw/*` with the main column widened at
>=1024 px (Stats Desk, 403-3); Hall of Fame empty state (403-1); Grid Solver label gap (403-2); "Not yet decided" (403-4);
AFLW match labels for missing names (400, fixture only); placeholder fit filter (generic; no change where all strings fit);
error/not-found theme and AFLW link (399/401); the SearchBox form class `search-box-form` and `text-overflow: ellipsis` on the
SearchBox field (V-03; visible only where text overflows). Design search forms at 381-430 px must be otherwise UNCHANGED (not
stacked, same boxes). The admin and beta `.search-form`s are unchanged everywhere.

Amended 19 Dec 2026 after the focused diff review (return 08, V-01, V-03), before S5.

## Findings judged after S5a (19 Dec 2026, orchestrator 2; recorded as findings, NOT added as masks)

Result of the base-vs-candidate run (return 11, `results/s5a-equal-residual.txt`): body HTML differs on 22 routes, every one on an
approved row above; the base self-compare shows 2 noise routes (`/coaches/dan-minogue-20`, `/coaches/josh-carr-243`, streaming
order); computed styles of 112 of 112 unaffected (route, width, scheme) combinations are equal and the `/players` control differs.

| Finding | Grade | Judgement |
|---|---|---|
| F-301: 178 routes carry extra async chunk references (`app/global-error.js`, approved; `app/not-found.js`, not named above) and the layout/error chunks grew | LOW | `app/not-found.js` is the client chunk of `NotFoundAflwLink` (ISSUE-401, the `/aflw` not-found link); the layout chunk growth is `ThemeToggle`'s layout effect (401) and the error chunk growth is `retry()` plus focus (399). Covered in substance by mask row 2 (build-hashed chunk references) and the 399/401 row; no body HTML change on any unlisted route. Accepted. |
| F-302: `/hall-of-fame?q=<no match>` also drops the "… 0 inductees are coaches, umpires …" notice | LOW | Part of the 403-1 empty state (`src/app/hall-of-fame/page.tsx`, rendered only when not empty); the unfiltered page is equal. Accepted. |
