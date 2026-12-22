# AFLDB-ISSUE-420 (CAND-M review B3-001, B3-002): verification evidence (overnight 22-23 Dec 2026, Stream F)

Branch `claude/on-420` from `origin/main` `4c39faa9`: `0b449118` (trail audience filter; menus close on focus-away and
outside press) and `8c228c2c` (reveal the control focus moved to when a menu closes). Host `streamanator`, Node v22.23.2.
Nothing touched shared DEV or production; no design was saved or activated anywhere.

## How it was measured

Isolated loopback production builds against a private PostgreSQL 16 cluster holding a seeded base
(`tools/db/rebuild-test.ts --target isolated`, 91 checks): **base** = `git archive 4c39faa9`; **cand** = base plus the
`claude/on-407` and `claude/on-420` diffs (407 touches only `SearchBox`). Two cand builds: **cand v1** (`0b449118`) and
**cand2** (`8c228c2c`). Footy Record, Stats Desk and Club Archive were rendered through the product's admin Preview (Draft
Mode) by a synthetic super admin created in the private database with `tools/admin/create-admin.ts`; the probe confirms
the preview banner and the design root. Playwright from the workspace install, Chromium 151.0.7922.34 and Firefox 153.0;
390x800 and 1440x800; consent declined. The Grid Solver audience was left at its default (`super_admin`, so the nav entry
is `omit`).

- **Menus** (`tools/f-probe.cjs.txt --mode menus`, routes `/` and `/players`): open the menu by keyboard, then (a) Tab
  until focus leaves the toggle and panel, (b) reopen and Shift+Tab past the toggle into the page, (c) reopen and click a
  free point outside, (d) reopen and Escape. Recorded: the menu's `aria-expanded` and panel visibility, and where focus
  landed with `elementFromPoint` at the focus-rect centre.
- **Trail** (`--mode trail`): the Club Archive section trail text and any Grid Solver links on `/grid-solver`,
  `/grid-solver/no-such-page-420` (404), `/players/compare`, `/search`.

## Result

B3-001 (`trail-table.txt`), both engines, both widths:

| Page | Base | Cand2 |
|---|---|---|
| `/grid-solver/no-such-page-420` (404) | trail "HOME › GRID SOLVER", a link to `/grid-solver` | no trail item, no Grid Solver link |
| `/grid-solver` (200 for the signed-in super admin) | "HOME › GRID SOLVER" | no trail item (the header nav already omitted Grid Solver at this audience) |
| `/players/compare`, `/search` | "HOME › COMPARE", "HOME › SEARCH" | unchanged |

B3-002 (`menus-table.md`):

| Menu | Base | Cand v1 (`0b449118`) | Cand2 (`8c228c2c`) |
|---|---|---|---|
| Footy Record phone menu (390) | stays OPEN on Tab-out and Shift+Tab-out; OPEN after an outside press | closes on all three | closes on all three, focus centre visible |
| Footy Record "More" (1440; not one of the B3-002 menus) | already closed on Tab-out, Shift+Tab-out and outside press | unchanged | unchanged |
| Stats Desk More panel (390; no panel at 1440) | stays OPEN on Shift+Tab-out (focus on "Seasons" behind the fixed panel); outside press already closed it | closes | closes, focus centre visible |
| Club Archive Tools drawer (390 and 1440) | stays OPEN on Tab-out, Shift+Tab-out and outside press | closes; **but at 390 the next control's centre is off-screen: the in-flow drawer's collapse lifted it 152-200 px above the viewport** | closes; focus centre visible at both widths |
| Escape (all) | closes, focus to the toggle | unchanged | unchanged |

Forward Tab past the Stats Desk panel's last link leaves the document in Chromium (focus moves to browser chrome, so
nothing on the page is focused) and Firefox kept focus in the panel for 12 Tabs; neither puts focus on page content, so
the panel staying open there is not a cover (no `focusin` on the page; by design a null target never closes a menu).

## Files

| Path | What |
|---|---|
| `menus-table.md`, `trail-table.txt` | Every run, width and route. |
| `results/` | Raw probe JSON: base (`base-fr2`, `base-sd2` are the re-runs with the Shift+Tab-out case; `base-ca`), cand v1 Club Archive menus, cand2 all. |
| `shots/` | Tab-out and Shift+Tab-out screenshots for the 390 menus (base, cand2; cand v1 Club Archive showing the off-screen focus) and Club Archive at 1440; the 404 trail at both widths, base and cand2. |
| `logs/unit-before-420.txt` | The B3-001/B3-002 tests on the base source: 4 failed, 489 passed (exit 1). |
| `logs/unit-after-420.txt` | `tests/site-design.test.ts` at `0b449118`: 493/493 (exit 0). |
| `logs/unit-420-reveal-before.txt` | The new reveal test on `0b449118` source: 1 failed, 493 passed (exit 1). |
| `logs/rel-420.txt`, `logs/rel-420b.txt` | site-design, site-design-parity, deploy-release, format, site-settings: 2,130 passed at `0b449118`; 2,131 passed at `8c228c2c` (0 skipped, exit 0). |
| `logs/typecheck-t420.txt`, `logs/lintgate-t420.txt` | At `8c228c2c`: `npm run typecheck` exit 0; `npm run lint:gate` PASSED (ratchet baseline 338 in 43), exit 0. |
| `tools/` | The probe, drivers and summarisers as run. |
