# ISSUE-406: the three LOW findings of the 26 Dec 2026 review (stream register, c1227)

Source: `rev-406` LOW-1 to LOW-3 of the previous cycle. Classic admin pages only (every design uses the Classic admin shell).

**Visual declaration (CLAUDE.md section 15).** Nothing changes at rest. When a keyboard or pointer opens "Delete match"
(`/admin/data-editor`) or "Clear search telemetry" (`/admin/nl-search`), the existing 2 px focus ring now shows on the panel's text
field. Viewports 390 and 1440, light and dark. Reference: the Resolve dialog (G1).

| Finding | Before | Now |
|---|---|---|
| LOW-1 | The message after a finished telemetry clear had no status role | `role="status"` |
| LOW-2 | Opening either confirmation, and Cancel, dropped focus to the page | Opening moves focus to the text field, never to the destructive button. Closing gives it back to the opening button, unless the administrator has moved it elsewhere. The panel is a named group whose warning is its description |
| LOW-3 | Focus rules were tested by reading source text only | New browser lane `npm run test:admin-components`: the real components, by keyboard, in Chromium and Firefox. No app or database |

One shared hook does it: `src/components/admin/use-confirmation-focus.ts`.

**Results** (Windows workstation, Playwright Chromium and Firefox): 10 passed, 0 failed, 0 skipped, exit 0. Ten single changes
to the code (Tab trap removed; first focus removed; return removed; stale opener kept; `btn-danger` dropped from each button; status
role removed; hook's opening or closing step removed; hook taking focus from another control) each made the lane fail.

**Visual check** (`shots/`, `scripts/shots.ts`; the components on a blank page, not the whole admin page):

| Check | Result |
|---|---|
| Ring on the text field, light and dark, both widths | Seen on all 8 (2 px, `--focus`) |
| No sideways scroll | Measured on all 8 |
| Red button and Cancel unchanged | `btn btn-danger` asserted |

**Not covered.** The lane stubs the server actions. The scroll-region names (G4e) stay a source check. NVDA with Firefox and Safari on a real device still
need a person. The match list's own page was not opened.
