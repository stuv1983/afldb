# Browser suite in the four site designs (27 Dec 2026)

Linux, Node 22.23.2, Chromium, production standalone builds, a disposable copy of a rebuilt seeded base (91 final checks
passed) in an isolated cluster with `fsync`, `synchronous_commit` and `full_page_writes` off (no timing measured).

## Results (passed / failed / skipped)

| Design | Suite at `b5fcd051` (before) | Suite at `0fbe63f5` (first full run with the fold fix) | Final command run |
|---|---|---|---|
| Classic | 188 / 1 / 3 | 191 / 0 / 3 | 191 / 0 / 3 |
| Footy Record | 131 / 58 / 3 | 187 / 4 / 3 | 191 / 0 / 3 |
| Stats Desk | 133 / 56 / 3 | 187 / 4 / 3 | 191 / 0 / 3 |
| Club Archive | 135 / 54 / 3 | 183 / 8 / 3 | 191 / 0 / 3 |

Final run: `npm run test:e2e:designs -- --with-a11y` at `bd2c5398` (`origin/main` `3aaf9302` merged in), finished 04:15Z, exit 0,
"PASSED in all 4 designs": 194 tests each, 0 flaky, each design rendered as asked. The accessibility config passed 83 of 83 in
each design. Database-free suite at the same commit: 15,272 passed, 0 failed, 25 skipped, exit 0; lint gate passed (ratchet).
Later commits change documentation only.

All 192 earlier tests keep their titles; one journey is new (home search form, 2 projects), so 194. The three skips are the
declared ones (`docs/testing.md` section 10). No test is skipped in a design.

## Every failure of the "before" run

FR Footy Record, SD Stats Desk, CA Club Archive, C Classic; both projects (desktop and mobile) unless (d) or (m).
Classes: **app** genuine application defect, **classic** Classic-specific assumption, **selector** incorrect selector,
**design** intentional design difference, **timing** timing problem. None was missing data; the only infrastructure problem
is under "Other findings".

| Test | Design | Class | Cause | Action |
|---|---|---|---|---|
| season → match | FR | app + design | The fold's `+`/`−` mark was part of the heading's accessible name ("− Ladder"); its rounds also start open | CSS alternative text; the round's initial state asserted per design, then opened only if shut |
| a club page names each era | FR | app + selector | Same mark in "Season history", which is a fold and not a `section` | CSS fix; section or fold located by its heading |
| a match page carries valid SportsEvent data | FR | design | Rounds start open: the click shut the round | Initial state asserted per design |
| Grid Solver Validation | FR SD CA | selector | `.empty` | The design's empty panel, by its heading |
| home → search → player | FR SD CA | design | The home page has a plain search form; the suggesting box is on `/search` | Reached from the design's own navigation; new journey for the home form, in all four |
| player search state is shareable; the old advanced-search URL; a page past the last one; a shared Brownlow names every winner | FR SD CA | selector | `.subtitle` | The design's line under the h1; same text asserted |
| unrecorded statistics render as an em dash | FR SD CA | design | They print "n/r" or "not rec." with hidden words | The exact mark and words asserted in every disposals cell |
| a mid-century career shows Brownlow votes | FR SD CA | selector | `.stat .value` / `.note` | The design's career figure; same values |
| an unfinished season is provisional; a merger is a link; match search describes the search | FR SD CA | selector | `.notice`, `.subtitle` | The design's notice and season line |
| a pending Brownlow reads by season state | FR SD CA | selector | Home search box, then a `td[title]` and a caption only Classic has | Search as above; the titled text in the season's row |
| match search → results; match search shows every club filter | FR SD CA | selector | `.section-note` | The design's result note |
| a merged club is discoverable | FR SD CA | selector | The entry's name starts with a tag (FR) or a label (CA); `.notice` | The exact entry name per design. The "no merger notice" check now also requires the notice that is there |
| venues, clubs, the AFLW landing reachable from navigation; match search not in navigation | FR SD CA, some (d) or (m) | classic | Nav names, labels and the "More" sheet are Classic's | Page-object layer: each design's nav and menu |
| the eight `responsive-nav` journeys | FR SD CA (quick bar: FR CA) | classic | As above | Exact labels in order per design; FR and CA have no quick bar, so its test asserts the menu alone covers every section |
| the Coaches table expands and sorts | FR SD CA | design | No expand or sort control, by the ISSUE-388 P3 decision | Written reason in the spec; name order, no such control, keyboard-focusable region, last row reachable, no page overflow |
| a rivalry renders every section | SD | selector | The compare tray's h2, outside `main`, was counted | Headings counted inside `main` |
| the match filter and the history page | C(d) SD(d) CA(m) | timing | The URL changed more than 5 s after the click | See below |
| players → sort; records → category | SD(d) | timing | As above | See below |

**Timing.** The same failure hit Classic, and moved between tests from run to run. In the two traces read closely, the
server had answered the clicked link in 0.13 s and 0.23 s; the page was also prefetching a dozen or more other links.
Likely, not proven: the busy host delayed the browser. URL checks after a click now wait up to 15 s, the bound this suite
already used for `/clubs/compare`; `toHaveURL` returns as soon as the URL is right. No sleep was added.

## Suggestion outline (first-frame reading)

`tests/a11y/suggestion-outline.spec.ts` reads through `settledOutline`: nothing unfinished in `getAnimations()` and two
identical frames, or it throws at 3 s.

- 40 loads per theme, Stats Desk: 160 passed, 0 failed (both widths). Classic (home and `/search`): 80 passed, 0 failed, in
  four batches of 20 at 1440 px.
- An earlier single Classic batch of 160 had 136 passed, 24 failed: no suggestions were shown. Likely, not proven: the
  autocomplete limit of 60 requests a minute. None of the 24 was an outline reading.
- Controls, in the spec: a low-contrast focus colour is measured below 3:1 (light and dark); an outline that never settles
  is refused.

## The command fails when it should

- Served design differs from the one asked for: refused in global setup, exit 1 ("renders the classic design, not
  stats-desk"), run against the Classic build.
- A failed, flaky, undeclared-skip, missing-skip, not-executed, wrong-design or smaller-test-set result, and a subset run
  (exit 3): unit tests of the verdict in `tests/playwright-timeout-policy.test.ts`. These are simulated reports.

## Other findings

- A build prerenders about 1,500 pages and died once on the application's 5 s statement limit while the host was busy
  (class: test infrastructure). The command gives the build, not the server, 30 s.
- Club Archive's `.ds-ca-disclosure` and Classic's `summary::before` marks have no alternative text either. They are on
  summaries, not headings, and fail no test. Not changed.
