# RF round 2: Stream F fixes and the ISSUE-406 admin branch (23 Dec 2026)

Reviewer: read-only, git inspection only. No build, test or browser run by me; runtime statements come from reading
code, the author's evidence and five evidence screenshots I viewed (named in section C). origin/main = `dd1afa11`.

| Branch | Head | CRIT | HIGH | MED | LOW | INFO | Verdict |
|---|---|---|---|---|---|---|---|
| `claude/on-407` | `fc33e8ae` | 0 | 0 | 0 | 1 | 2 | **MERGE** |
| `claude/on-420` | `c5d9239c` | 0 | 0 | 0 | 2 | 2 | **MERGE** |
| `claude/on-406-admin` | `270a898e` | 0 | 0 | 1 | 3 | 3 | **MERGE-WITH-FIXES** |

## Merge check against origin/main `dd1afa11` (`git merge-tree --write-tree`)

| Branch | Result |
|---|---|
| `claude/on-407` | clean |
| `claude/on-420` | clean |
| `claude/on-406-admin` | clean |
| 420, then 406-admin, then 407 stacked on main | clean at each step (420 and 406-admin both edit `tests/site-design.test.ts`, in different places) |
| `claude/on-384` (not re-reviewed, head unchanged `b53a9d86`) | **CONFLICT in `tests/player-link-mutations.test.ts`** (main gained 273 lines there from ISSUE-419, commits `a63d5d58`, `763e2947`). `src/lib/ingest/resolve-names.ts` is untouched on main. Needs a rebase or merge resolution in the test file before it can merge. |

Clean is textual only. main also changed `tests/site-design.test.ts` and the three design stylesheets (fixtures work),
so `tests/site-design.test.ts` must be run on the merged tree for 420 and 406-admin before either is called green.

---

## A. `claude/on-407`, `git diff 517777af fc33e8ae` — verdict MERGE

Change: `onMouseDown={(event) => event.preventDefault()}` on the listbox `<ul>` (`src/components/SearchBox.tsx:409`)
plus one source-text test.

| ID | Grade | Where | Finding | Action |
|---|---|---|---|---|
| A-1 (round 1) | LOW | `SearchBox.tsx:409` | **Closed.** Any press inside the list now keeps focus in the field. The option's own handler runs first (it bubbles to the `<ul>`, a second `preventDefault` is harmless) and still navigates. The author's measurement corrects my round 1 assumption: Chromium did not blur on a real scrollbar press; the blur came from a press landing on the `<ul>` itself, which the fix covers in both engines. | None |
| R2-A1 | LOW | evidence `407/review-rf/` | A real Firefox scrollbar press was not measurable (headless Firefox drew no scrollbar). The change cannot make that case worse than `1dfa5c60`; it is unproven, not failing. | Owner eyeball on desktop Firefox at the DEV smoke: 8 suggestions, drag the list scrollbar |
| R2-A2 | INFO | `SearchBox.tsx:409` | Keyboard and AT side effects: none found. `mousedown` `preventDefault` does not touch key handling, touch scrolling, wheel scrolling or roles. It stops the `<ul>` taking focus by mouse, which is the intent. Tab-out still closes (the `onBlur` on the box is unchanged); an outside press still closes (the document `mousedown` listener is unchanged and the target is outside the box). | None |
| R2-A3 | INFO | `tests/site-settings.test.ts:623-627` | The new case is a source regex, as the others. Discriminates against removal of the handler. | None |

---

## B. `claude/on-420`, `git diff 70a55fb5 c5d9239c` — verdict MERGE

Change: `src/components/site-design/menu-dismiss.ts` only (plus its test). Outside close moved to `click`; the
focus-away close skips `focusin` while a pointer press is in progress.

| ID | Grade | Where | Finding | Action |
|---|---|---|---|---|
| C-1 (round 1) | MED | `menu-dismiss.ts:101-105` | **Closed.** The close is on `click`, dispatched after the activation reached its target, so a link below an open in-flow menu still activates. The `pressing` guard stops the focus-away path closing the menu between press and release. Author's browser result: Club Archive 0 of 8 before, 8 of 8 after; Footy Record 4 of 4 both. | None |
| R2-C1 | LOW | `menu-dismiss.ts:53-56` | **The `pressing` flag can stick, but it cannot block the keyboard path.** It is set on every `pointerdown` and cleared only by `click`, `pointercancel` or `keydown`. No `click` follows a right-click (contextmenu), a middle-click (`auxclick`), a press released outside the window, or a press on a disabled control, so the flag stays true after those. Touch scrolling ends in `pointercancel` and clears it. While stuck, a `focusin` outside the menu is ignored. Tab and Shift+Tab are not affected: `keydown` (capture) fires before the focus move and clears the flag, so the next `focusin` closes the menu. Escape is unaffected (its own listener; `onKey` only clears the flag). What a stuck flag does skip is a focus move with neither a key nor a click before it (script focus, some assistive-technology focus moves) after one of those presses, until the next key or click. The flag is local to one open: it resets each time the menu opens. | Optional hardening: also clear on `pointerup` with the same zero-delay timer (`click` follows `pointerup`, so the guard still covers the click), which removes every stuck case above except release outside the window |
| R2-C2 | LOW | `menu-dismiss.ts:101-105` | A press on a non-link control below an open in-flow menu (the header search field) now closes the menu on `click` with no reveal (the reveal is only set on the focus-away path). If the page is scrolled so the menu is partly above the viewport, the control that just took focus can be lifted above the viewport by the collapse. Narrow; not measured. | Optional: set `revealRef` to `document.activeElement` in the outside-click close too |
| R2-C3 | INFO | diff scope | Classic still untouched: the round 2 diff is `menu-dismiss.ts` and `tests/site-design.test.ts` only; the file is imported by the three design headers alone. | None |
| R2-C4 | INFO | `tests/site-design.test.ts:3648-3661` | Source-text pins for `click`, the single `pointerdown` use and the guard. Behaviour rests on the browser evidence in `420/review-rf/`. | None |

---

## C. `claude/on-406-admin` (`84662707..270a898e`) — verdict MERGE-WITH-FIXES

Change: one rule, `src/styles/globals.css:1575-1577`,
`@media (min-width: 901px) { .admin-nav { max-height: calc(100vh - var(--header-h)); overflow-y: auto; overscroll-behavior: contain; scroll-padding-block: 3rem; } }`,
a new contract test and an edit to the existing ISSUE-406 guard (`tests/site-design.test.ts:4288-4296`).

Screenshots viewed (branch `docs/v2/evidence/overnight-20261222/406/shots/`):
`b406-admin-chromium-_admin_settings-1024-fwd-Dashboard.png` (before),
`a406b-admin-chromium-_admin_settings-1024-rev-Dashboard.png`,
`a406b-admin-chromium-_admin_settings-1440-fwd-Database_health.png`,
`a406b-admin-firefox-_admin_settings-1440-fwd-Sign_out.png` (after v2). Contact sheets extracted but not opened.

| ID | Grade | Where | Finding | Action |
|---|---|---|---|---|
| R2-D1 | **MED** | `globals.css:1576` with `:1621-1636` | **The new overflow clips the rail's left overhang: the focus ring loses its left side and the current-page marker disappears.** Rail links have `margin-left: -0.5rem`, so each link, its focus outline (2 px + 2 px offset) and the current page's `box-shadow: inset 2px 0 0 var(--accent)` sit up to 12 px left of the rail's box. `overflow-y: auto` makes `overflow-x` compute to `auto` as well, so that strip is now clipped. Visible in the author's own captures: before, "Dashboard" has a four-sided ring and "Settings" has its accent bar and a highlight reaching left of the text column; after, the ring on "Dashboard" and "Database health" has no left side and "Settings" has no accent bar (highlight starts at the text column). Both engines, 1024 and 1440, every admin page. The evidence README records "focused rail link with its full focus ring: PASS in Chromium"; the captures do not support that. Focus is still identifiable (three sides), so this is a visual regression, not a loss of focus indication. | In the same rule add inline room for the overhang, e.g. `padding-left: 0.75rem; margin-left: -0.75rem;` (0.5rem overhang plus the 4 px ring); update the pinned declaration list in the new contract test; re-capture Dashboard, Settings (current page) and Database health at 1024 and 1440 in both engines and compare the left edge with the `b406-*` captures. Then merge. |
| R2-D2 | LOW | `globals.css:1576` | Overhang at page scroll 0 (author's recorded residual: rail 18-23 px below the viewport; "Sign out" clipped 5 px in Firefox 1440). The cause is geometric, not Firefox-specific: before the rail sticks, its top is the header height plus the page's top padding, and the cap subtracts only the header. Firefox shows it because its walk stops on the rail itself. The page always scrolls far enough to reveal it. Acceptable as shipped. | Optional: subtract the top gap in the cap |
| R2-D3 | LOW | `globals.css:1576` | Firefox makes the capped rail a Tab stop of its own (author's recorded residual). This is the browser's standard way of giving keyboard scrolling to a scroll container and costs one extra Tab per page; the rail is a `nav` landmark, so the stop is named. Chromium does not add it (the rail has focusable children). Acceptable. | None |
| R2-D4 | LOW | evidence | No capture shows a desktop scrollbar on the rail (the headless engines drew none), so its look beside the rail's right border on Windows, and the 15 px it takes from the link column, are unverified. Also `overscroll-behavior: contain` means a wheel over the rail does not scroll the page at the rail's end, which is the only way to reveal the R2-D2 overhang with the pointer there. | Owner eyeball on Windows Chrome and Firefox at about 1440x800 during the DEV smoke; consider dropping `overscroll-behavior` if it annoys |
| R2-D5 | INFO | `tests/site-design.test.ts:4288-4296` (`9f06194b`) | **The guard edit is a legitimate, exact contract change; I would not reject it.** The old assertion required every `scroll-padding` rule in `globals.css` to be on the root. Its stated reason is the pinned-column case (`globals.css:528-530`: a container's padding re-scrolls on every Tab inside a pinned column). The rail has no pinned or sticky child, so that reason does not apply. The new assertion lists the non-root rules with `toEqual` against exactly `['.admin-nav', '(min-width: 901px)', ['scroll-padding-block']]`: a second container, a different band or a second property fails. The root assertions (top selector and value, bottom selectors and values, root property set) and the "no `scroll-padding` in any design stylesheet" loop are unchanged, and the value `3rem` is pinned by the new test. The change was declared (`05ff44ca`) before the rule was applied, and the failing run before the edit is kept (`unit-406b-after-guard-fail.txt`). Nothing the original assertion protected is weakened. | None. Keep `6a36a3f8` + `9f06194b`. |
| R2-D6 | INFO | `globals.css:1575`, new test | Admin-scoped: the selector is `.admin-nav` only; the class is rendered only by `src/app/admin/AdminNav.tsx`; the band is exactly the complement of the existing `(max-width: 900px)` static band (`:1746-1760`), so the phone and tablet disclosure is not capped. The new test pins all of that and that no design, theme or layout stylesheet names the class. No public page or design can match. The author's byte-identical `/players` result is consistent with this; I did not recompute hashes. | None |
| R2-D7 | INFO | evidence README | Process was sound: declaration before the change, the 641 to 901 correction caught by the test before any capture, the v1 Firefox failure recorded as a failure and amended. Counts (rail focus off-screen 54/53/53/50 to 0; under the header 6/5 to 0) read from the README, not re-derived from the JSON. | None |

Accessibility of the scrollable rail, summary: keyboard users reach every link by Tab (focus scrolling inside the
rail, helped by the block scroll padding) and can scroll it directly in Firefox; focus stays visible apart from the
clipped left edge in R2-D1; nothing is trapped; the collapse toggle and the static band are unchanged.

Fallback named by the coordinator (drop `6a36a3f8` + `9f06194b`): not recommended. It would reintroduce the Firefox
1024 header-covered step and does nothing for R2-D1, which comes from `overflow-y: auto` in `f608128c`.
