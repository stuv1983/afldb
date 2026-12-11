<!-- DOC | ISSUE-388 P4 end-gate code review of PR 65 -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->
<!-- DOC-DATE: 2026-12-11 -->

# ISSUE-388 P4: end-gate code review of PR #65

## 1. Verdict

**BLOCKED: 0 CRIT, 1 HIGH, 0 MED, 2 LOW, 3 INFO.**

- Reviewed: branch `claude/issue-388-p4` at `ed782fb6` (code as at `89d5074a`), read from disk in
  `D:\dev\afldb-issue-388`. No command was run; nothing here was measured in a browser.
- The one HIGH (R10-388-01) is a four-line rename plus one static test. Everything else in the review
  focus held up against the source.
- After the fix: closure re-check (S5 again, as plan 15.2 requires after any review fix), then merge.

## 2. R10-388-01 (HIGH): the P4 scale bar reuses the Club Archive header's class

**What the source says.**

- `src/components/site-design/club-archive/Header.tsx:64` renders the shell's top bar as
  `<div className="ds-ca-bar">`. Its rule is `src/styles/designs/club-archive.css:305`
  (`display: flex; justify-content: space-between; ...`), with two media-query additions at `:423` and `:711`.
- P4 adds a decorative scale rule with the same class:
  `src/components/site-design/club-archive/pages/p4-parts.tsx:102` (`<span className="ds-ca-bar">`), styled at
  `club-archive.css:2103` with the **identical selector**
  `.site-design.ds-root.ds-club-archive[data-site-design="club-archive"] .ds-ca-bar`:
  `display: block; min-width: 5rem; height: 5px; background: var(--border);`.
- Same specificity, later in the file, so the P4 declarations win on the header bar.

**Failure scenario.** Any route in the Club Archive design, including `/`, every P2 and P3 route and every
staff-frame page: the header bar computes `display: block` and `height: 5px` with a border-coloured background.
The wordmark and the search/theme/Tools group stop sharing a row and overflow a 5px box, so the nav below is
laid out over them. This is the P3 closure C-001 leak shape, but on the shell instead of a table cell.

**Certainty.** The cascade is read from the file and is certain. The rendered result is inferred, not seen:
no P4 capture is in this worktree. Confirm on any existing S4a or E2 Club Archive frame at 1440.

**Why nothing caught it.** No test names `ds-ca-bar` or the header; the capture spec checks horizontal
overflow, hydration and trails, not shell geometry; the P4-I-15 control frame is Stats Desk only.

**Not affected.** Classic (the rule is under the design wrapper). Footy Record and Stats Desk: their P4
sections use only `ds-fr-rb-*`, `ds-fr-pin-*` and `ds-p4-*` classes, or `data-ds-page` scoping. The other new
Club Archive classes (`ds-ca-rank`, `-winner`, `-prose`, `-occurrence`, `-members`) occur only in P4 files.

### Fix plan (orchestrator applies)

| File | Change |
|---|---|
| `src/components/site-design/club-archive/pages/p4-parts.tsx:102-103` | `ds-ca-bar` to `ds-ca-scale`, `ds-ca-bar-fill` to `ds-ca-scale-fill` |
| `src/styles/designs/club-archive.css:2103`, `:2110` | the same two renames in the selectors; declarations unchanged |
| `tests/site-design.test.ts` (existing suite) | new static case, below |

- **Static case.** For each of the three design stylesheets, split at the P4 banner comment. Every selector
  after the banner must contain `[data-ds-page` or at least one class token that does not occur anywhere
  before the banner. Today this fails on `club-archive.css:2103` only and passes after the rename
  (`.ds-fr-rb-summary .ds-fr-figures` passes on `ds-fr-rb-summary`; `.ds-strip.ds-p4-strip` on `ds-p4-strip`).
- **Risk of the change.** Confined to the Club Archive record-category scale rule: a missed site leaves that
  rule unstyled. No Classic file, no other design.
- **Acceptance.**
  1. `npx vitest run tests/site-design.test.ts` : the new case fails before the rename and passes after.
  2. On the rebuilt Club Archive candidate, one P2 or P3 route and one P4 route at 1440 and 390:
     `getComputedStyle(document.querySelector('[data-ds-header] .ds-ca-bar')).display` is `flex`, and the frame
     matches the accepted P2/P3 header. Optional: add that computed-style line as a soft assertion in
     `frameChecks` (`tests/admin-nav/site-design-capture-p4.ts:184`), so the shell is covered from now on.
  3. `/records/most-goals` in Club Archive at 1440 still shows the scale rule beside each value.

## 3. LOW (no work)

- **R10-388-02, `tests/admin-nav/site-design-capture-p4.ts:273-277`.** The stored-theme assertion is skipped on
  a route-level 404 and the value is recorded instead. The comment says Classic base behaves the same. That
  makes the skip sound for P4, but the claim rests on Next.js 16 not-found rendering, which I cannot confirm
  from the repository. Question for the orchestrator: is "stored theme not applied on a `notFound()` page" a
  tracked or trackable Classic defect under CLAUDE.md section 5? It is not P4 work either way.
- **R10-388-03, `club-archive/nav.ts:50-57`.** `FILED_UNDER` gives every `/brownlow*` path, a 404 year included,
  the trail "Home > Awards" with Awards as a link. That matches how `/awards/<unknown>` already behaves.
  `tests/site-design.test.ts:1874-1884` pins `/brownlow`, `/brownlow/2003` and `/brownlowx`. The 404 case is
  covered only by the capture spec's "at most one" trail check, which is enough.

## 4. INFO

- **R10-388-04.** Multiple-winner `medals` on `/brownlow` is a `stat` cell in Stats Desk and Club Archive
  (`sd-p4-brownlow.tsx:87`, `brownlow-tables.tsx:70`). The count is never null (two or more), so no glyph can
  appear. Leaders' medals, votes and vote rank are `brownlow` text as ruled.
- **R10-388-05.** After-the-siren `noRounds` (`site-design-capture-p4-checks.ts:43`, `:169`) does not drop
  coverage: the round text is still compared inside the `occurrences` text cell
  (`tests/site-design-parity/p4-spec.ts:118`, `:122`), and the no-"AFLDB Round" check still runs both ways.
- **R10-388-06.** The filter-form locator limited to `[action*="#"]` excludes only the header site search.
  `/hall-of-fame` has no fragment action and is not in the plan 15.1 filter list, so nothing is lost.

## 5. What was checked and held

| Focus | Result |
|---|---|
| Page branches | Read in full for `/records/[category]`, `/brownlow`, `/brownlow/[year]`, `/records/{coaches,after-the-siren,father-son}`, `/awards/[slug]/[season]`: branch after the last guard, before the `sections` array, props passed. The other seven were checked by resolver position only |
| R9-388-06 | `itemList` is built by the page; all three designs apply `described.length === 0 && careerRows.length > 0`; `/brownlow/[year]` emits it unconditionally, as Classic |
| NULL versus zero | No `?? 0`, `\|\| 0` or `Number(` on a displayed value in any P4 design file. `legendYear ?? 0` and `combinedGames ?? -1` are Classic's own sort keys. Nomination stats use `statLine?.[key] ?? null` into a `stat` cell |
| Brownlow text | Votes, medals (`0` prints the dash) and vote rank are `brownlow` cells with Classic's expressions in Stats Desk and Club Archive (read in full); Footy Record by grep of the same expressions |
| P4-O-01 | Father-son games are `text` in all three designs, with no `StatValue` |
| Identity | Links go through `playerPath(slug, id)`, `clubPath(slug)`, `coachProfilePath`; unlinked names stay plain text |
| P4-I-3 | Each `/brownlow` form carries the other's values (`hidden={winnerCarried}` / `leaderCarried`) and all six ids are present, in all three designs |
| Client boundary | Design bodies import only `UnmatchedPlayer` among client components on P4 routes; `types-p4.ts` imports are type-only |
| R9-388-14 | The `/records`, family and father-son chains reach no `@/db` value import and no `ClubIdentity` in any design |
| Single trail | Club Archive index pages carry `data-ds-shell-trail`; pages with `Breadcrumbs` hide the shell trail through the `:has()` rule at `club-archive.css:877` |
| Tests | `compareP4` row-as-link reading adds the row element and removes nothing; the invariant counts are 29 pages and 14 P4 pages |

**Not re-checked (closure first pass, return 23):** the out-of-scope guard, zero deleted lines in the fourteen
pages, typecheck, lint and the focused suite. **Not read:** the Footy Record and Club Archive bodies beyond the
files named above, `p4-spec.ts` beyond the after-siren rows, `site-design-capture-p4-checks.ts` beyond E4, and
the `tests/format.test.ts` cases.
