<!-- DOC | Launch review R0 of execution plan rev 41 section 16 for AFLDB-ISSUE-388 P6 remediation and ISSUE-398 -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
# REVIEW R0: plan rev 41 section 16 (ISSUE-388 P6 remediation, ISSUE-398)

Reviewer: `afldb-reviewer`, 17 Dec 2026, brief 130. Read-only on code; no command run; no agent spawned.
Plan reviewed: `documentation/plans/PLAN-issue388-p6-execution.md` section 16 (lines 445-524) with sections 3, 5 and 8.
Authority checked against: `issues/open/AFLDB-ISSUE-388-evidence/p6/OWNER-DECISIONS-20261217.md`.

**Verdict: PASS-WITH-MED. 0 CRIT, 0 HIGH, 9 MED, 3 LOW, 2 INFO. R1 may start once the nine MED plan changes are applied.**

Not verified here (needs a command, so it is an R1 pre-check): that `53a7bc7d` and `220a5859` have the same `src/`; that the
16 Dec readiness builds still exist; the route table; anything measured in a browser.

## 1. Findings

| ID | Grade | Where | Finding |
|---|---|---|---|
| R23-388-01 | MED | `tests/site-design.test.ts:2941-2970` | An existing test refuses `useSearchParams(` and `searchParams` in every file under `src/components/site-design` (recursive walk, `:2761-2769`). The new `header-search-scope.tsx` fails it. The plan does not name this test |
| R23-388-02 | MED | plan 16.2 (ii), `:482`; `p6/results/e1-early-analysis.txt:39-40`; `issues.md` ISSUE-401 | The plan says the error boundary keeps `/aflw/...` scoped. Recorded evidence says the opposite: under the fault `/aflw/clubs` shows the AFL nav (F-E1e-03). The same pathname drives the scope, so error frames will be unscoped |
| R23-388-03 | MED | plan 16.2 change, `:475-477`; `src/app/layout.tsx:176-179`; `FootyRecordHeader.tsx:58-60` | "AFL routes keep today's markup" has no mechanism. A new wrapper component or `<Suspense>` on every route changes the tree and can change `useId` values (the layout comment records this sensitivity). That breaks the HTML-equality proof of 16.4 on every P1-P5 route |
| R23-388-04 | MED | plan 16.4, `:501-507`; `issues.md:57172`; plan rule 8.3, `:251` | `/search` is a non-AFLW P5 route and its HTML will differ in all three designs (the `<Suspense>` boundary writes comment markers). 16.4 lists only `/search?scope=aflw`. The carry-forward proof also has no control frame and no hydrated-DOM check, which rule 8.3 requires for a retained group |
| R23-388-05 | MED | plan 16.4, `:499-500`; plan section 3, `:123-125`; E1, `:153` | Section 3 and E1 say `app/layout-*.js` is masked-equal "with no exception". 16.4 declares it different and calls that "accepted by the owner's ISSUE-398 approval". The owner text does not say so, and the difference has no bound |
| R23-388-06 | MED | plan 16.4, `:498`; plan section 3, `:128` | The base was built on 16 Dec. Section 3 requires a base "built the same day against the same database". A data change between the two build days shows as an HTML difference on every prerendered route |
| R23-388-07 | MED | plan 16.1 F-S7-01, `:456`; `src/styles/globals.css:784-788`; `TableFilters.tsx:88,165-178` | The filter grid is `repeat(auto-fill, minmax(min(210px, 100%), 1fr))`; no design stylesheet touches it. `grid-column: span 2` in a one-track grid makes an implicit second track. The track count follows the container, not the viewport. No stated measure would catch it |
| R23-388-08 | MED | plan 16.1 F-S7V-S03-1 and S19-1, `:457,460`; `CoachComparisonCareer.tsx:68-109`; `CoachCareerRecord.tsx:68-101`; `hof-tables.tsx:181,232` | The Career, Biggest win and loss, and Venue history tables share one wrapper chain with no hook, and Footy Record has no rule for it today. `/hall-of-fame` has two tables (Legends, All inductees) under one page id. A page-scoped rule reaches the tables that are not in the finding |
| R23-388-09 | MED | plan 16.1 F-S7V-S07-1, `:458`; `footy-record.css:1349-1352`; checkpoint `:151` | The rule that removes the underline is global to every Footy Record table. The finding row itself names `/venues` as the same defect. A fix for `/coaches` alone leaves the class open elsewhere with no row in the packet. `th a` also matches the sort links in `thead` |
| R23-388-10 | LOW | plan 16.1 outcome list, `:464-465`; `club-archive.css:1394-1402,1440-1451` | A CSS-only edge cue that goes at the far end is hard under opaque header and pinned cells. Scroll-driven animation is not in every browser; the evidence is Chromium only |
| R23-388-11 | LOW | `tests/admin-nav/site-design-capture-p5-tables.ts:434-442` | The placeholder probe reads inputs tagged `data-p5-ph`. If the tagging selector can match the new hidden input, the probe records a false FAIL (unreadable text area) |
| R23-388-12 | LOW | plan 16.3, `:492-494` | `footy-record/pages/CoachCompare.tsx` is not in the fallback list, and it is only a frame around a shared view. If CSS fails on S03-1 there is no allowed markup change |
| R23-388-13 | INFO | `src/app/search/page.tsx:21,37`; `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-search-params.md:80-88,186-188` | 16.2 (i) is sound: the hook is called only where the route is dynamic, so no prerendered route bails out and the server HTML carries the scope |
| R23-388-14 | INFO | `src/db/queries/search.ts:804-847`; `src/components/SearchBox.tsx:129-181`; `src/app/aflw/page.tsx:217-223` | The existing contract is as the plan states. No search-engine, database or parser change is needed |

## 2. Exact plan change for each MED

**R23-388-01.** Add to 16.5 R1 and to section 4: "`tests/site-design.test.ts:2941` changes in one way only: the file
`src/components/site-design/header-search-scope.tsx` is exempt from the `useSearchParams(` and `searchParams` tokens, and from
no other token. New cases in the same test: (a) that file is the only one under `src/components/site-design` with either
token; (b) it has exactly one `useSearchParams(` call, in a component that the module renders only inside `<Suspense>` and only
when `pathname === '/search'`; (c) it imports nothing from `@/db/`, `@/search/` or `next/headers`." The module stays in
`src/components/site-design/`; moving it outside the walk to avoid the test is not allowed.

**R23-388-02.** Replace 16.2 (ii) with: "Scope follows the same pathname as the AFLW nav swap. Route-level `notFound()` under
`/aflw`: measured at R1 on the existing builds (nav list, then scope). Error frames under `/aflw` show the AFL nav today
(F-E1e-03, ISSUE-401), so the header there is the AFL search with AFL wording: a stated limit, recorded in ISSUE-398 and
ISSUE-401, not fixed here. `/aflw/<unmatched>`: scoped after hydration, AFL without JavaScript. **Invariant checked on every
captured frame and in a static test: the hidden `scope=aflw` field, the AFLW label and placeholder, and the AFLW nav list are
all present or all absent.** A frame with AFLW wording and no scope field is a FAIL." Add each limit as its own exception row
in the three packets.

**R23-388-03.** Add to 16.2: "On every route other than `/search` the three headers render the same element tree as at
`220a5859`: the AFLW branch is inline JSX in the existing form (the hidden input and two strings from a pure function of the
new module), with no new component and no `<Suspense>`. The hook component and its `<Suspense>` mount only when
`pathname === '/search'`." New test in `tests/site-design.test.ts`: `renderToStaticMarkup` of each header with `usePathname`
mocked to `/`, `/players/x` and `/search` (no query): the form markup at `/` and `/players/x` is byte-equal to a pinned string
taken from the base; at `/aflw` and `/aflw/players/x` it differs only by the hidden input, the label text and the placeholder.

**R23-388-04.** In the 16.4 table add a row: "`/search` in all states (empty, results, no result, rate-limited where
captured), all designs: header strip invalidated; top-of-page frame at six widths, light and dark; body retained by the masked
comparison." Change the carry-forward proof to three parts, all required: "(1) normalised HTML of every non-AFLW instance other
than `/search` equal between the old and new build of each design; (2) on one instance per P1-P5 route at 390 and 1440: the
`outerHTML` of `[data-ds-header]` after hydration equal, hydration errors 0, and one control frame pixel-equal to the retained
frame (rule 8.3); (3) the CSS scope test of R23-388-08. Any failure invalidates that design's P1-P5 evidence in full." State
in 16.4 that this replaces the whole-design invalidation of rule 8.3 for this change, and list it at R7 for the owner by name.

**R23-388-05.** Amend section 3 (line 125) and E1 for this change: "For the section 16 head only, `app/layout-*.js` and any
chunk that holds the three header modules or the new module may differ from the base. Bound: the kit lists the differing
modules of those chunks; the list may hold only the three headers and the new module; every other chunk, `app/error-*.js`
included, is masked-equal. Classic at the final head: hydrated DOM equal to base on the 13 baseline routes, hydration errors
0, request list equal." Replace "accepted by the owner's ISSUE-398 approval" with "declared; listed at R7 as a named Classic
difference for the owner's acceptance". A differing module outside that list is a stop.

**R23-388-06.** Add to 16.5 R1, before any comparison: "(a) record that `53a7bc7d` and `220a5859` have no difference under
`src tools deploy next.config.ts package.json package-lock.json`; (b) confirm the four 16 Dec builds exist and their build
records match; (c) rebuild the four bases on the same day as the final-head builds against the same database, or record
proof that the data did not change (import ledger and batch ids equal at both build times). Without (c) the old builds are not
a base for prerendered routes."

**R23-388-07.** Change the F-S7-01 fix to: "the cell is selected by its own field (`.filter-grid > div:has(> input#origin)`,
under `[data-ds-page="draft-year"]`); it takes `grid-column: 1 / -1`, or `span 2` only inside a query that is proven to hold
two explicit tracks in that design." Add to the closing measure: "at every width, the computed `grid-template-columns` track
count of each `.filter-grid` equals the base count (no implicit track); no other field narrower than at base; the panel's
`scrollWidth <= clientWidth`; tab order equal."

**R23-388-08.** Add to 16.1: "S03-1 selects the totals table by structure, under `[data-ds-page="coach-compare"]`:
`.table-wrap > table:has(tr > th[scope="row"] ~ th[scope="row"])`. S19-1 selects the region by `[aria-label="All inductees"]`;
S17-1 uses the existing `[data-ds-table="venue-records"]`." New scope test: every added or changed selector, compared with
`220a5859`, names one of the 16.1 page ids of that design and sits before the P6 banner (the P6 test at `:3391-3397` refuses a
non-P6 id after it). Closing measure added per item: computed styles and box sizes of every other table on the same page
equal to base at 390 and 1440 (Biggest win and loss, Venue history; Legends).

**R23-388-09.** Change the S07-1 fix to name the selector: `[data-ds-page="coaches-index"] .ds-table tbody th a`, and add the
measure "sort links in `thead` keep `text-decoration-line: none`". Add to R1: "list every Footy Record page whose table row
header holds a link (static search of the presentation modules); each one not fixed is its own exception row in the Footy
Record packet (class S07-1, with `/venues` S02-1 first). No widening without an owner ruling."

## 3. Rulings on the seven questions

1. **16.2 (i): safe**, with R23-388-03. `/search` is `force-dynamic` (`search/page.tsx:21`), so the hook has the query on the
   server and `/search?scope=aflw` works without JavaScript. No prerendered route calls the hook, so none bails out and the
   route table does not change. Keep the `<Suspense>`. No better way exists that also changes the placeholder: a layout gets
   no `searchParams`. Classic never renders a shell, so its HTML is unchanged by construction. The remount is acceptable: the
   header form is a plain GET (full load), so only unsubmitted text on a soft navigation to or from `/search` is lost.
2. **16.2 (ii): not right as written** (R23-388-02). The limit is sufficient once restated, because wording, nav and scope
   move together: an unscoped frame says it is the AFL search. That is not silent.
3. **16.2 (iii), (iv): agreed.** Add the invariant of R23-388-02 to the AFL -> AFLW -> AFL navigation test.
4. **16.4:** carry-forward is allowed only with the stronger proof (R23-388-04). Missing: `/search` in all states. The masked
   AFLW comparison is right; add a check that the header box is the same size with both wordings. Layout chunk: R23-388-05.
   Base: R23-388-06. Not needed: nothing listed is surplus.
5. **16.1:** the measures match the owner's list. Three fixes can reach too far: R23-388-07, -08, -09.
6. **Tests.** Must change: `tests/site-design.test.ts:2941` (R23-388-01). Unchanged: `site-design-capture-p5.ts:927` (it runs
   from `/`); `tests/site-design-parity*` (headers are not rendered there); the E5 men's-label check (it reads `main#main`).
   No test pins the three header strings today. New: the cases of R23-388-01, -03, -08; the invariant of -02; per design a
   submit from each AFLW route kind, with and without JavaScript; a name held in both competitions; the header at `/search`.
7. **16.3:** complete for the plan as amended; minimal. Section 3 item 1 ("shells not edited") needs the same one-line
   exception. R23-388-12: if CSS fails on S03-1, stop and report; do not add the shared component.
