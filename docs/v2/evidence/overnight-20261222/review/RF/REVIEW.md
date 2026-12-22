# RF: independent review of Stream F branches (23 Dec 2026)

Reviewer: read-only. Method: `git diff` of each branch against its merge-base with origin/main (`4c39faa9` for all
three; origin/main is now `84662707`, and `git diff 4c39faa9 origin/main -- src tests` is empty, so none of the three
conflicts with main in `src/` or `tests/`). Code read in full for every changed source file, plus callers, CSS and
reference data named below. **No build, test or browser run by me**: statements about runtime behaviour are from
reading code and the author's evidence; where a finding turns on browser event behaviour it says so.

| Branch | CRIT | HIGH | MED | LOW | INFO | Verdict |
|---|---|---|---|---|---|---|
| A `claude/on-407` | 0 | 0 | 0 | 2 | 3 | **MERGE** |
| B `claude/on-384` | 0 | 0 | 0 | 2 | 3 | **MERGE** |
| C `claude/on-420` | 0 | 0 | 1 | 2 | 3 | **MERGE-WITH-FIXES** |

No undeclared change to CAND-M or production behaviour found. None of the branches touches CAND-M `3439bb3f`. 407
changes Classic's `/`, `/aflw` and `/search` search box (declared in the ledger proposal and CHANGELOG text). 384
changes `match_id` derivation for seasons from 2024 only in incomplete or contradictory load states (declared). 420
touches design-only files; no Classic file imports any of them.

---

## A. `claude/on-407` (`1dfa5c60`, evidence `517777af`) — verdict MERGE

Checked and found correct:
- **ARIA.** `aria-expanded={open}` follows the one `open` state; `aria-activedescendant` is now gated on `open`
  (`SearchBox.tsx:376`), which removes the stale reference the base left after Escape; option ids unchanged;
  `go()` resets `active`. `aria-controls` unchanged.
- **Blur-before-click.** The option's `onMouseDown` still calls `preventDefault()` (`:423-426`), so the field keeps
  focus, no `focusout` fires, and `go()` runs on mousedown before any blur could close the list. Selection is on
  mousedown, as before. Clicking the Search button: focus moves inside the box (or, in Safari, `relatedTarget` is
  null and the list closes), but the list is absolutely positioned, so nothing shifts under the pointer and the submit
  still fires.
- **Keys.** `comboboxKey` (`:109-128`): Tab never handled; Enter with nothing highlighted or a closed list is not
  handled, so the form submits as before; Escape is prevented only when it closes an open list (a second Escape still
  clears a `type=search` field natively); Down/Up wrap and reopen. With zero suggestions every key passes through.
- **Open on load.** `/search` passes `autoFocus={!query}` (`src/app/search/page.tsx:113`, Stats Desk
  `pages/Search.tsx:27`), so a `?q=` page has no focus in the box and the fetch result stays closed
  (`:306-309`). Home (`autoFocus`, empty query) is unchanged: typing opens the list because focus is in the box.
- **Other users.** All eight call sites (`/`, `/aflw`, `/search`, and the three designs' Search and AflwHome pages)
  use the one component with unchanged props. No prop or export was removed.
- **Tests.** Six new cases; pure-function cases discriminate (author: 6 fail on base). The wiring case is a
  source-text regex, in line with this suite's existing convention.

### Findings

**A-1 (LOW) `src/components/SearchBox.tsx:386-406` with `:350-355`: pressing the list's own scrollbar may now close the list.**
The `<ul role="listbox">` scrolls (`maxHeight: 20rem`, `overflowY: auto`), and `AUTOCOMPLETE_LIMIT` is 8
(`src/search/constants.ts:12`); eight rows at about 2.7rem are taller than 20rem, more so at 390 px where rows wrap.
Only `<li>` has the `mousedown` `preventDefault`. A mouse press on the scrollbar targets the `<ul>`, is not prevented,
and (in Chromium, as I understand its focus handling: an element scrollbar press clears focus; not verified in a
browser) blurs the field with `relatedTarget` null, so the new `onBlur` closes the list mid-drag. On the base the list
stayed open because the press was inside the box. Wheel and touch scrolling are unaffected.
Fix: add `onMouseDown={(e) => e.preventDefault()}` to the `<ul>` (the `<li>` handler already runs first and
navigates), so any press inside the list keeps focus in the field. Verify in Chromium and Firefox at 1440 with eight
suggestions. Not a merge blocker.

**A-2 (LOW) `tests/site-settings.test.ts` (new describe): no rendered-component case.** The blur-before-click and
focus-out behaviours are proven only by the author's browser measurement (evidence README), not by the unit suite; the
regex case pins source text, so an equivalent refactor fails it and a behavioural regression inside `go()` or the
`<ul>` would pass it. Acceptable under this suite's convention; note it for the DEV smoke: click an option, Tab out,
Escape, on Classic `/search?q=`.

**A-3 (INFO) `:306-309`.** A fetch that lands after focus has left keeps the suggestions but closed; returning to the
field does not reopen until a keystroke or Down. Consistent with the APG list-autocomplete pattern.

**A-4 (INFO) `:350-355`.** Switching window or tab (`relatedTarget` null) now closes the list; Down reopens it.
Intentional per `focusLeaves`.

**A-5 (INFO).** Where the list overflows, Firefox (and Chromium's keyboard-focusable scrollers) makes the `<ul>` a tab
stop after the Search button. It is inside the box, so the list stays open and nothing is covered; pre-existing.

---

## B. `claude/on-384` (`94a16c48`, evidence `b53a9d86`) — verdict MERGE

Data-integrity reasoning (independent of the author's 334-row run):
- The new verdict differs from the base only where (declared **true** and loaded is not `opening-round`) or
  (declared **false** and loaded is not `no-opening-round`), and only for `season >= 2024`
  (`resolve-names.ts:256`, gate unchanged; 2022 and 2023 are declared but never consulted).
- 2024, 2025 and 2026 are declared with API round 0 mapped to canonical 1 and round 1 to 2 (read from
  `data/reference/source-families.json`), so `declaredOpeningRound` is `true`. A completed season with a short round 1
  loads as `opening-round` (`round1 > 0 && round1 < round2`), which agrees, so the result is the base's. **A completed
  season's `match_id` can change only if its loaded round 1 is not shorter than its round 2, and then it becomes NULL,
  never another match.** The author's 0-of-334 result is consistent with that; it was measured on a private seeded
  base, not on production data (correctly: production contact is prohibited), so for production it rests on this
  argument plus the completed 2024-2026 shapes being the same there.
- **Disagreement fails closed**: `seasonOpeningRound` returns `undecided` (`:194-201`), the caller returns null
  (`:268`), `player-links.ts:492-496` writes `match_id = NULL`. No path picks a match by either rule.
- **2027** is declared with no round 0 (rounds 1-24, feed evidence in the JSON). I counted the tracked 2027 fixture
  (`tests/fixtures/afl_api/seasons/01-season-matches-2027.raw.json`): round 1 has 9 games and round 2 has 9, so a
  normally played 2027 never loads as `opening-round` and the declaration and the data agree throughout.
- **Undeclared seasons** (2028 onward until declared) keep the A-01 rule exactly (`declared === null`).
- **Round-numbering contract**: unchanged. With an Opening Round a numeric source round N is AFLDB N+1 only; without
  one it is N exactly; non-numeric rounds never reach this branch.
- **Writes**: the change adds none. `findMatchForRound` is read-only; its two callers (admin link, importer) are
  unchanged. No DEV or production write path is added. The static JSON import has a precedent in
  `src/lib/external-afl/current-season-import.ts:3`.
- **Tests** discriminate (author: 8 fail on base). The three A-01 cases moved from 2027 to 2099 keep their inputs and
  expected values; 2099 is pinned as undeclared by its own case.

### Findings

**B-1 (LOW) `src/lib/ingest/resolve-names.ts:194-201`: a legitimate short round 1 in a declared no-Opening-Round season derives NULL for the whole season.**
Scenario: one 2027 round-1 game is postponed or cancelled (8 loaded) and round 2 has 9. The loaded verdict is
`opening-round` permanently, it contradicts the declaration, and every 2027 first-kick-goal row linked in
`/admin/player-links` or by the importer gets `match_id` NULL for as long as the shape holds; the admin sees no
reason. This is fail-closed and strictly better than the base (which would shift to round N+1 and could link the
wrong game), so it does not block. It is the B2-006 symptom surviving on a narrower path.
Fix (follow-up, owner's call): either let a `declared` table decide outright (it is the table settle numbers
`round_code` by, so it is the stronger evidence), or keep NULL and surface the contradiction (importer issue type;
a note on the admin link result). Add a resolver case for 2027 with `{ round1: 8, round2: 9, later: 9 }` expecting the
chosen behaviour; today only the pure `seasonOpeningRound(false, 'opening-round')` case covers it.

**B-2 (LOW) `:177-185` with `:263-266`: while the loaded shape is undecided, the result now rests entirely on the bundled declaration.**
If a season's declaration were wrong (declared no Opening Round, played with one) and rounds reached `matches` by a
route that does not go through that table, a row linked before round 3 loads would take the exact round, which can be
the player's Opening Round game (the fkg-320 class of error), silently. For 2027 the declaration has retained feed
evidence and the tracked fixture agrees, so I rate this theoretical. Recommendation: record in the ISSUE-384 entry that
`round_vocabularies.afl_api_<season>` is now also an input to first-kick-goal match derivation, so a future edit to a
season's table is known to affect it.

**B-3 (INFO).** The comparison and integration runs used a private cluster; `384-compare` ran with
`default_transaction_read_only`. Nothing in the branch or its evidence shows contact with `afldb_dev` or production.

**B-4 (INFO).** No `next build` was run for this branch (the author's builds were base and base+407+420). Typecheck and
the vitest suites passed per the author, and the same JSON import pattern already builds on main; low risk, covered by
the normal merge gate.

**B-5 (INFO) `:204-209`.** The registry is parsed lazily and fail-closed: an invalid `source-families.json` would make
every 2024+ first-kick-goal link throw (the transaction rolls back) rather than derive. Appropriate; the reference-data
suite guards the file.

---

## C. `claude/on-420` (`0b449118`, `8c228c2c`, evidence `70a55fb5`) — verdict MERGE-WITH-FIXES

Checked and found correct:
- **B3-001.** `ClubArchiveShell` builds `toolNavFor(input.gridAudience)` once and gives it to header and trail
  (`Shell.tsx:24-31`); `sectionTrail` no longer imports `TOOL_NAV` (`nav.ts`). `toolNavFor` is the same rule Footy
  Record and Stats Desk use, and `gridAudience` is `public` or `omit` from `getGridAudienceForNav` (`layout.tsx:95`),
  never a session read. With `omit`, `/grid-solver` and anything under it yield no trail; other trails are unchanged.
  No broken nav: an authorised staff user on `/grid-solver` with a non-public audience loses the trail item, which
  matches the header (already omitted there).
- **Classic unaffected.** All eight changed files are under `src/components/site-design/{club-archive,footy-record,
  stats-desk}/` or the new `menu-dismiss.ts`, imported only by those three designs. `layout.tsx` is unchanged
  (Classic still passes `omit` and renders none of these). No CSS changed.
- **Focus-away.** `focusin` on `document` only while open; target inside the toggle or panel keeps the menu open, so
  moving within the menu and Shift+Tab back to the toggle do not close it. In Club Archive and Footy Record the panel
  is the next element after its toggle in DOM order, so Tab from the toggle enters the panel (no case where the menu
  closes before its links can be reached). Stats Desk focuses the panel's first link on open; the listener effect is
  declared before that effect, and the target is inside. Escape paths are unchanged. No focus is moved by a
  focus-away close, so there is no trap.
- **Reveal.** `revealRef` is set only by a focus-away close and consumed once in the `useLayoutEffect` on `open`
  (`menu-dismiss.ts:57-64`); it does not run on other closes or on every focus, `block: 'nearest'` is a no-op when the
  element is visible, and no `scroll-behavior` is set anywhere (`globals.css:741`), so it does not animate or fight
  scrolling.
- **Tests** discriminate (author: 4 fail on base, the reveal case fails on `0b449118`).

### Findings

**C-1 (MED) `src/components/site-design/menu-dismiss.ts:78` (used at `club-archive/Header.tsx:50`, `footy-record/FootyRecordHeader.tsx:69`): closing an in-flow menu on `pointerdown` moves the page under the pointer before the click completes.**
The Club Archive drawer (`.ds-ca-panel`, no positioning, all widths) and the Footy Record phone menu (`.ds-fr-menu`,
a grid row) are in the page flow. `useCloseOnOutsidePress` closes on `pointerdown`; the state update from a discrete
native event is flushed before the next event, so the panel is hidden and everything below it moves up by its height
(the author measured 152-200 px for Club Archive at 390) before `mouseup`.
Failure scenario: Club Archive at 1440, Tools drawer open, the reader clicks "Clubs" in the archive nav directly below
the drawer. The press closes the drawer, the nav row moves up, `mouseup` lands on a different element, and `click`
goes to their common ancestor: no navigation, the reader must click again. On touch the tap can be delivered to
whatever moved under the finger (a different link). Same for the Footy Record phone menu and the header search field
below it. On the base these clicks worked (the menu stayed open and the navigation closed it). The reveal scroll does
not apply here (it is set only on the `focusin` path, whose listener is already removed).
Basis: event ordering and React's flush timing, read from code; **not verified in a browser**. The author's
measurement records that an outside press closes the menus, not that a press on a link below an open in-flow menu
still activates that link.
Fix: in `useCloseOnOutsidePress` listen for `click` instead of `pointerdown` (the close then happens after the
activation has been dispatched; the toggle's own click is inside the set and is unaffected); update the regex at
`tests/site-design.test.ts:3651` and the test title at `:3648`. Re-measure in Chromium and Firefox: Club Archive 1440
and 390, and Footy Record 390, press a link below the open menu and assert the navigation happens. Stats Desk keeps
its existing `useOutsideToClose` (fixed panel, no shift) and needs no change. Design-only (the three designs are
READY, not live), so this does not touch Classic or CAND-M, but it is a regression in the designs' pointer behaviour
introduced by this branch and should be fixed before merge.

**C-2 (LOW) `src/components/site-design/menu-dismiss.ts` (new file): created outside PhanesLight `new-file`.** Disclosed
by the author. `CLAUDE.md` section 15 names `new-file` as the only sanctioned file creation; `afldb-closure` will
report it as unregistered. Fix: the coordinator registers it (or records the deviation) at integration.

**C-3 (LOW) `tests/site-design.test.ts:3632-3652`: wiring is pinned by source text only.** As in A-2, the behaviour
(closes on Tab-out, stays open inside, reveal) rests on the author's browser evidence. No change needed for merge; the
C-1 re-measurement should be kept with the evidence.

**C-4 (INFO) Stats Desk.** A forward Tab past the More panel's last link leaves the document, so the panel stays open
until focus re-enters the page (then it closes). As the author states; by design (`focusMovedAway` null target).

**C-5 (INFO) `club-archive/nav.ts`.** With a non-public audience an authorised staff user viewing `/grid-solver` in
Club Archive sees no trail on that page. Consistent with the header; no leak.

**C-6 (INFO).** `useLayoutEffect` in a module without its own `'use client'`: fine, it is imported only by client
components, and React 19 no longer warns for `useLayoutEffect` during server render (assumption from React 19
behaviour, not checked against `node_modules/next/dist/docs/`).
