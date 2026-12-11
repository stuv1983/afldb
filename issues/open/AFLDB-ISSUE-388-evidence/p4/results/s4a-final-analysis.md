// deploy | ISSUE-388 P4 S4a final evidence analysis
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.


# ISSUE-388 P4 S4a-final analysis (11 Dec 2026, head 89d5074a)

Builds: base xrtYF7Kmz7BmQZDYJd_Yn (033347cb), cand HMds3T0K7GjruABcuU_oJ (89d5074a), ca Aunc--WDMWg0H9oXFNs9y (89d5074a),
fr JTn_k0RpBF40C1XKha6Ei and sd SL7br1xZaQus90zUJ2x1v (both 34a3a72b; the only src delta to 89d5074a is club-archive nav.ts).
Host capture specs for fr and sd carry sha256 prefixes 2a2780b968ce68a5 (p4-checks), 338cfbd9f4fcfa00 (p4-tables), 0201681653160b58 (p4): confirmed.

## Capture loops (12 phases, rc 0 each)
- pw-live: fr 24 passed / 21 skipped (17.8m); sd 22 / 23 (16.7m); ca 24 / 21 (18.6m).
- banner (consent unanswered): 2 passed per design.
- pw-profile: fr 8 passed / 1 skipped; sd 7 / 2; ca 8 / 1.
- pw-404: 6 passed per design.
- No failed test, so no error-context.md exists in any design repo test-results.
- sd skips three tests at 390 (E4-E6 cells, E4 round asides, profile Brownlow cells) by the spec's own rule (site-design-capture-p4.ts line 555: Stats Desk phone tables do not hold every column); fr and ca run them at 390.

## Capture JSON scan (capture-meta and p4-checks, every design and width)
- 0 hydration failures, 0 hydration console matches, 0 health events, 0 page errors.
- 0 pages scrolling sideways (scrollWidth <= innerWidth on every capture).
- 0 requests missing the run tag; 0 search document or search other requests; 0 aborted hosts; 0 idle timeouts.
- The only console error is the browser's "Failed to load resource ... 404" on the five route-level 404 instances and the unmatched URL (the document 404 itself).
- p4-checks: no failure-shaped field (fits, focusable, named, present, inView false; mismatches > 0; bad, missing, unwrapped non-empty).

## HTTP phases
- body: 80 routes x 4 builds, 15 failing = the five route-level 404 instances x three designs (S4a-F-004, harness: the raw 404 HTML is the framework error shell). No other failure.
- seo: 267 comparisons, 15 different = the same 15; titles, canonical, status and location true on them; only the h1 count (0) and the robots string differ, as for a framework error shell. 252/267 equal.
- overflow ca and cand: 138 page loads each, 0 scroll sideways.
- sdcheck: ca PASS (club-archive, 7 paths, workers 1-4, darrel-baldock-3311); cand PASS (classic, 7 paths, fred-goldsmith-4568). Same slugs as the first run, on fresh builds.
- search-count: 4 tagged rows, unchanged from the first run (S4a-F-003); no new tagged row since the fixed spec ran. 2 rows of any tag since 11:41Z exist (origin not attributable; no P4 capture request carried a search path).

## E1 at the final head (orchestrator-run, copied back)
- Route tables: cand and ca IDENTICAL to base (fr and sd: first run at 34a3a72b, identical).
- HTML: run 1 86/89 equal (3 seasons differ); run 2 85/89 (3 seasons plus coach-dan-minogue-unknown-opponent scripts 9/13, base streaming).
- Seasons 1964, 1911, 1999: chunksOnlyCand = [5819.js]; host files 5819-81eaf6604815ee16.js = 7007 bytes and app/seasons/[year]/page-d03772a913e3ac05.js = 135 bytes. Declared difference 3.6 (8) as reworded by plan rev 28 and accepted by the owner. No other route differs.
- CSS bytes: +1532 transferred, +23313 decoded, identical to the first run. Link counts: 86 routes, 0 different. The css-bytes script/chunk line lists 9 routes with single-request script count differences (cand and base alternately higher); single-request streaming noise, not gated.
- Classic font check: violations [] on cand and base.

## Visual note
VISUAL: UNVERIFIED by the worker. In the CA /brownlow 1440 light image the header wordmark looks crowded against the first nav row (S4a-F-006 from the first run); for the visual review. The /brownlow section trail is present under the header.
