# ISSUE-435: long club pages froze Firefox (24-25 Dec 2026, c24b)

Production builds on the DEV test host, each on its own disposable database (a populated rehearsal copy without AFLW data, plus
218 synthetic 2026 fixtures); Playwright Firefox 153. No shared database, stored design or service was touched. Production was
not contacted. The study ran on `e79a660d` (before) and `35f4b5b2` (after). Main then gained ISSUE-437 and 438; it was merged and the
key checks were repeated on main `2b943150` against the merged branch `8ee5db27`. Commits after that change only tests, code
comments and documentation; the built CSS stayed byte-identical.

## Cause

The three designs asked every table about its rows, for example
`.ds-table:has(tbody tr > [data-ds-col="date"]:first-child ~ [data-ds-col="home"])`. The measurements below show
that these rules are the cause, and that the time grows faster than the number of rows. How it happens inside Firefox (it re-tests such a
rule for the rows it adds while it parses) is inferred. Classic has no such rule and never froze.

- **Where the time goes** (Firefox profiler, Footy Record, Carlton, 390 px): 86% in the HTML parser's tree operations (about 65 s),
  style computation about 9%, layout 0.8%, script 0.5%, paint 0.2%.
- **Removing only the rules restores speed:** every design `:has()` removed from the old build: 2.0 s (Footy Record), 2.3 s
  (Stats Desk), 3.3 s (Club Archive).
- **One selector brings it back:** the old date/home selector with one harmless declaration, added to the fixed build: 40.5 s;
  the new selector added the same way: 3.7 and 4.9 s.
- **Each group alone** (old Footy Record, all other design `:has()` removed): date and home 53 s; row header position 7.5 s;
  `[data-ds-pin]` 4 to 5 s; row header 3.1 to 3.5 s; every other group 2.0 to 2.7 s.
- **Growth** (date and home rule only; players table cut to 300, 600, 1,200 rows): 3.8, 18.7, 58.8 s. The same question asked of the
  heading: 1.5, 1.6, 1.8 s.
- **A Firefox performance defect:** Mozilla bugs 2083741 (`:has()` far slower than in Chrome, quadratic, mostly invalidation) and
  2086739 (page stuck in `:has()` invalidation) are open. That the parser's row insertion triggers it here is inferred from the
  measurements above, not quoted from either bug. Chromium loaded the old page in 2.5 s.

## Fix

The server writes the answer on the `<table>` (`data-ds-row-header`, `data-ds-date-home`; `dsTableMarks` in
`src/components/site-design/primitives/table-model.ts`) and the stylesheets read that. No row, content or rule was dropped, and there
is no browser check. Each new selector weighs exactly what the old one weighed.

## Load time, Firefox, /clubs/carlton (2,026 rows), seconds

| Design | Width | Before | After |
|---|---|---|---|
| Classic | 390 | 1.5 | 1.4, 1.6, 1.4 |
| Classic | 320 / 768 / 1440 | 1.6 / 1.4 / 1.5 | 1.5 / 1.4 / 1.4 |
| Footy Record | 390 | 73.8, 74.8, 76.0, 77.2 | 4.3, 2.7, 4.7 |
| Footy Record | 320 / 768 / 1440 | 74.1 / 69.3 / 15.2, 12.1 | 2.0 / 3.3 / 3.2 |
| Stats Desk | 390 | 82.7, 87.7, 89.0, 89.1 | 1.9, 4.3, 3.1 |
| Stats Desk | 320 / 768 / 1440 | 93.1 / 87.8 / 88.9 | 2.0 / 2.0 / 4.8 |
| Club Archive | 390 | 65.6, 67.2, 69.8, 72.4 | 4.2, 2.5, 5.1 |
| Club Archive | 320 / 768 / 1440 | 64.8 / 66.6 / 4.9 | 2.7 / 2.9 / 2.6 |

Load average 3 to 11 before and 5 to 8 after, on 24 cores; the "before" times hardly move with it. The date and home rule applies
only below 1,000 px (Stats Desk: 1,600 px), which is why the wide pages of the other two were faster.

Repeated on the merged branch with the host quiet (load 2 to 4):

| Design | 390 px, main | 390 px, branch | Branch at 320 / 768 / 1440 |
|---|---|---|---|
| Classic | 1.4 | 1.5, 1.4, 1.4 | 1.4 / 1.4 / 1.3 |
| Footy Record | 72.6 | 4.7, 5.1, 3.2 | 4.9 / 3.9 / 1.6 |
| Stats Desk | 86.7 | 1.9, 2.6, 1.9 | 1.9 / 4.4 / 1.7 |
| Club Archive | 64.9 | 5.6, 2.7, 2.6 | 2.5 / 2.2 / 2.2 |

## Other long pages (390 px, before / after / after with every design `:has()` removed)

| Page | Rows | Footy Record | Stats Desk | Club Archive |
|---|---|---|---|---|
| Club, Richmond | 1,911 | 66.2 / 2.0 / 1.9 | 85.3 / 2.0 / 2.2 | 58.0 / 2.6 / 2.1 |
| Club, Fitzroy | 1,649 | 56.3 / 1.8 / 1.6 | 67.9 / 1.9 / 2.0 | 37.8 / 1.9 / 1.9 |
| First-kick goals | 369 | 11.8 / 3.3 / 3.4 | 11.7 / 2.4 / 2.2 | 9.3 / 1.4 / 1.3 |
| Hall of Fame | 379 | 9.7 / 2.5 / 3.3 | 12.1 / 2.0 / 2.0 | 7.1 / 1.2 / 1.2 |
| Coaches | 387 | 4.9 / 1.7 / 2.2 | 5.1 / 1.0 / 1.0 | 3.1 / 0.9 / 1.0 |
| All-Australian squad | 410 | 8.9 / 4.7 / 2.5 | 5.5 / 1.7 / 1.7 | 3.8 / 1.3 / 1.0 |
| Season 2025 | 1,518 | 3.4 / 1.7 / 1.8 | 3.9 / 3.3 / 3.3 | 4.3 / 2.2 / 2.4 |

The same change covers them: they shared the cause. One cost remains: the All-Australian squad page in Footy Record still takes 2 to
3 s longer than it would with no `:has()` at all (3.6 against 1.5 s on a quiet host; 7.4 s before). It comes from several remaining rules
together, some of them for Classic's shared answer tables; no one of them alone costs anything measurable.

## The look

**One visible difference: tables with a heading and no rows, in Stats Desk and Club Archive.** The marks come from the columns, so an
empty table carries them too; the old rules read the rows, so on an empty table they found no row header. On `/seasons/2027` (no matches
yet) the goal leaders and the ladder are such tables: 2 or 3 heading cells are styled differently at 320, 390 and 1440 px. In the ladder
"Pos" is no longer the pinned heading; "Club" is, as it is once the table has rows. The text is the same, and Footy Record is not affected.
This is kept on purpose. The independent review found it: `/seasons/2027` was not among the pages compared below, and the marks test skips
tables without rows.

- **Computed style and position of every element,** old build against new, in Chromium: 170 pages per design (home, clubs, seasons,
  fixtures, players, matches, records, awards, draft, coaches, venues, search), 390 and 1440 px light, the same with the row-hover rules
  forced on, and 320 and 768 px dark. Large tables were sampled past row 120. Equal, except the home page (it shows random matches) and
  one coach page read before its script had finished (its element count is the same in both builds once settled).
- **Screenshots:** 14 pages, top and with every table scrolled sideways, light and dark, 320, 390, 768 and 1440 px, Chromium and Firefox.
  Every pair was equal except the 2026 fixtures page, which prints the day the synthetic fixtures were loaded (24 against 25 Dec), and seven
  pairs of the match search and draft pages in Chromium, which paints pinned cells in one of two ways at random on the old build and the new
  one alike. All 119 differing pairs were captured again, with that day made equal: both builds gave a common image each time. Chromium
  could not finish some long Classic pages at 768 px (the old build hangs the same way); Classic was compared fully in Firefox.
- **Marks against rows:** on all of the pages above each table's marks equal what the old `:has()` rules matched (912 tables a pass; 918 on the merged branch, which include the club fixture panel).
- **Cascade:** a script compared every changed selector with every other rule that sets the same property, before and after: 0 changes
  of order. A first version without equal weight had loosened one pinned heading on Stats Desk club pages; that is fixed and tested.
- **Classic:** same page HTML apart from asset names; it loads the design stylesheets but none of their rules can match it.

## Accessibility

- axe: 40 of 40 pages for each of the four designs (`test:a11y`, 41 tests with the new Firefox check, exit 0).
- Season pages 2025, 1990 and 2026 with every panel open: no sideways page scroll at 320 or 390 px, both engines, all designs.
- Wide tables: all reached by focus and scrolled with the arrow keys (19 or 20 per design, both engines).
- Sort arrows, lowest contrast: Footy Record 8.51, Stats Desk 4.31, Club Archive 4.83, Classic 3.57; the same before and after.
- Focus rings: 540 Tab stops per design and engine, the same ring at each, none missing.

## Regression checks

- `tests/site-design.test.ts`: no design rule may ask all tables about their rows with `:has()`; each mark keeps its weight.
- `tests/site-design-parity.test.ts`: every table with rows, on every fixture route, carries marks that agree with them (this also covers AFLW,
  the grid solver and the qualifying-matches page, which the measured pages do not).
- `tests/a11y/long-page.spec.ts`: the Carlton page must load in Firefox within 30 s. The whole test takes 3.7 to 5.4 s normally and 25 to 29 s
  with 48 busy loops on the 24-core host (reviewer's figures), so a badly overloaded host could fail it falsely.
- With the old stylesheets the first check fails for all three designs; on the old build the browser check fails at 30 s (it passes on
  the new one).
