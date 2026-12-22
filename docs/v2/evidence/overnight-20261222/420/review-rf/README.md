# CAND-M review RF, finding C-1 (MED): a click below an open in-flow menu was lost. Fix and browser evidence

Fix commit `df9cca80f46482fecb0137cd565ce48968782416` on `claude/on-420` (after `8c228c2c`). Host `streamanator`, Node
v22.23.2, isolated loopback builds against the private seeded cluster described in `../README.md`. Nothing touched shared
DEV or production; no design was saved or activated; the three non-Classic designs were rendered through the admin
Preview (Draft Mode) by the synthetic super admin.

## The defect and the change

`src/components/site-design/menu-dismiss.ts` `useCloseOnOutsidePress` closed the menu on `pointerdown`. The Club Archive
Tools drawer is in flow, so closing it on the press collapsed the drawer and moved the page up under the pointer before
the click completed: the `click` then landed on whatever was under the pointer (or nothing), and the link the user pressed
never navigated.

- The outside-press close now listens for `click`. By then the press has completed on the link the user aimed at, so the
  click's default action (the navigation) happens first, and the menu closes afterwards.
- A click alone is not enough: pressing a link focuses it at `mousedown`, so the focus-away close (`focusin`) would still
  collapse the drawer mid-press. `useCloseOnFocusAway` therefore ignores `focusin` from the `pointerdown` until the press
  ends (`click` or `pointercancel`, both cleared with `setTimeout(0)` so the click handler runs first). Any key press
  clears the guard, so keyboard focus-away (Tab, Shift+Tab) closes exactly as before.
- Stats Desk's own `useOutsideToClose` (fixed panel, never moves content) and the Footy Record "More" handler at 1440 are
  unchanged.
- Contract test `tests/site-design.test.ts` "the hooks listen on focusin and click (never pointerdown) only while open, and
  remove the listener": run against the `8c228c2c` source it fails (1 failed, 493 passed, exit 1,
  `logs/unit-420-c1-before.txt`); at `df9cca80` the related suites pass (see Tests).

## Measurement (`tools/f-probe.cjs.txt --mode menuclick`, driver `tools/run-c1.sh.txt`)

On `/`, open the menu with a pointer press on its toggle (mouse click, or a touch tap in a `hasTouch` context), find the
first visible same-origin link laid out below the open panel (scrolling so the panel's bottom edge sits 150 px from the
top when the panel fills the viewport), then press it: mouse down, 120 ms, mouse up (a human-length press), or a
touchscreen tap. Recorded: the URL afterwards and whether it is the pressed link's href. Before = `cand-classic-v2`
(`8c228c2c`), after = `cand-classic` (`df9cca80`, which also carries `claude/on-407` `c3a507c3`).

`click-table.md`, summarised:

| Menu | Width | Before (mouse, touch; Chromium, Firefox) | After (mouse, touch; Chromium, Firefox) |
|---|---|---|---|
| Club Archive Tools drawer | 390 | 0 of 4 reached the link (stayed on `/`) | 4 of 4 reached `/search?q=Michael+Tuck` |
| Club Archive Tools drawer | 1440 | 0 of 4 | 4 of 4 |
| Footy Record phone menu | 390 | 4 of 4 | 4 of 4 |

The Footy Record phone menu did not lose the click before the change in this measurement (its press landed on the link in
both engines and with both inputs); it is unchanged after. Touch: the guard holds across a tap (the compatibility
`mousedown` focus arrives after `pointerdown`, the guard clears only at `click`), and the tap navigated in every after
case.

Screenshots (viewed): `shots/c1-chromium.png`, `shots/c1-firefox.png` (contact sheets, before | after, the page after the
press) and the individual `shots/*menuclick*` captures. Before: still on the home page with the drawer collapsed. After:
the Search page for Michael Tuck.

## Dismissal re-measured on the new build (`menus-table-cand3.md`)

`--mode menus` for Footy Record, Stats Desk and Club Archive at 390 and 1440, routes `/` and `/players`, Chromium and
Firefox (`results/cand3-*`). Every row is identical to the `8c228c2c` (cand2) run in `../menus-table.md`: Tab past the
last link and Shift+Tab out past the toggle close the Footy Record and Club Archive menus with the next control's centre
visible; an outside press (now a click) closes all three; Escape closes and returns focus to the toggle. Stats Desk's
forward-Tab row is unchanged from cand2 (focus leaves the document in Chromium, stays in the panel in Firefox; see
`../README.md`).

## Tests (streamanator, Node v22.23.2, source = `df9cca80` tree, file hashes checked against the branch)

| Command | Passed | Failed | Skipped | Exit | Log |
|---|---|---|---|---|---|
| `npx vitest run tests/site-design.test.ts` on the `8c228c2c` source with the new test | 493 | 1 | 0 | 1 | `logs/unit-420-c1-before.txt` |
| `npx vitest run` site-design, site-design-parity, deploy-release, format, site-settings | 2,131 | 0 | 0 | 0 | `logs/rel-420-c1.txt` |
| `npm run typecheck` (under `heavy.sh`) | - | - | - | 0 | `logs/typecheck-t420-r.txt` |
| `npm run lint:gate` (under `heavy.sh`; ratchet 338 in 43, at baseline) | - | - | - | 0 | `logs/lintgate-t420-r.txt` |

## Files

`click-table.md`, `menus-table-cand3.md`, `results/` (raw probe JSON), `shots/`, `logs/`, `tools/` (as run, `.txt`).
