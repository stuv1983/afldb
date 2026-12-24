# ISSUE-406 accessibility residuals: cycle 24 Dec 2026 (b) (c24b), stream 406

Owner instruction 24 Dec 2026 (b), section 10: "Resolve reproducible code defects that remain within scope. Attempt actual
Windows Firefox validation at 390 px where the required tooling is available." Base `5ef8bff7`. Isolated production builds on
streamanator only (private PostgreSQL 16 on 55950, loopback app ports 3825-3839). The stored design stays Classic; production,
shared DEV and `afldb_test` were not contacted.

## 0. Visual Evidence declaration (CLAUDE.md section 15; committed before the code it covers)

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **E1** (c24 follow-up F1) `/admin/player-links/afl-api` link and revoke note textareas: the inline `border: 1px solid var(--border, #ccc)` is dropped, so the Classic field rule (C4e/C4f edge) applies | The 1 px edge of the two note boxes is darker in light and lighter in dark. Size, padding and radius unchanged. The other inline borders F1 listed (`admin/content/*`, `admin/data-editor/*`) were read one by one: every one is a panel, card, fieldset or image frame, not a field, so SC 1.4.11 does not apply and they are not changed | 320, 390, 1440 | the adjudication page of one AFL API player, light and dark (synthetic admin, isolated build) | the other Classic fields |

**Amendment (declared before any E2 or E3 code was drafted; measured with `tools/date-default.cjs`).**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **E2** staff `type="date"` fields outside a design root join the C4e rule (Classic fill, text and 1 px C4f edge) | 14 staff date fields were left to the browser's own edge, which in Firefox light measures 2.49, 2.25, 2.73 and 2.10:1 on the four Classic surfaces (Chromium 2.99:1 on `--bg-hover`), against 3:1 for SC 1.4.11. `/admin/audit` already had its own rule (C4g) and does not change | 320, 390, 1440 | `/admin/coaches` create panel, `/admin/data-editor` create forms, `/admin/fixtures/2027/new` (the season the page administers), light and dark (synthetic admin, isolated build) | the other Classic fields |
| **E3** (review RA24-01) the same C4e group gets `min-height: 24px` | The 1 px edge had made these single-line fields 2 px shorter (Chromium 21.3 to 19.3 px). They become 24 px high, so no field is smaller than the browser made it and each meets the 24 px target size of SC 2.5.8 by itself. Text areas are taller already and do not change | 320, 390, 1440 | `/admin/login`, the E2 screens | the fields as they were before C4e |

**Amendment E4 (declared before any E4 code was drafted; owner, 24 December 2026: "fix the Footy Record More button focus ring now").**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **E4** Footy Record section bar (761 px and wider): the "More" button, and the bar's own section links, which take their ring and padding from the same two rules and have the same fault | On keyboard focus only: the top and bottom of the 3 px yellow ring move inside the ink bar, instead of falling on the cream page above and below it. The ring's left and right sides, the text and the bar's layout stay where they are; the clickable area grows by 7 px on each side | 761, 768, 1024, 1440; the bar and the button do not show at 390 or 320, where the Menu button is measured | Header bar, light and dark, "More" closed and open, Firefox and Chromium, forced colours. Footy Record is not live | The ring in `shots/J2.png` |

**Amendment E5 to E7 (declared before any of their code was drafted; review rev-406 MED-1, LOW-1 and LOW-2).**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **E5** (MED-1) the items of `.grid-panels` may shrink (`min-width: 0`) | On a phone, with a season panel open, the panel stays as wide as the screen and its table scrolls inside its own frame; before, the whole page scrolled sideways. Nothing changes where the panel already fitted | 320, 390; 768, 1024, 1440 for "unchanged" | `/seasons/*`, all panels closed and open, every design, Firefox and Chromium; the other users of the class: `/grid-solver`, `/players/compare` | `.grid-shrink` (ISSUE-144), the same rule |
| **E6** (LOW-1) a disabled look for the Classic text, search, number, email, password, date and untyped inputs, text areas and drop-down lists | Disabled fields get muted text on a greyer fill with a dashed edge and a "not allowed" pointer. Before, they looked the same as enabled ones. Enabled fields do not change; fields inside the other three designs do not change | 390, 1440 | The Classic field group, enabled beside disabled, light and dark; `/admin/content` (an empty image slot's text box is disabled at rest) | The enabled Classic fields |
| **E7** (LOW-2) `/admin/content` image slots and button rows | The slot, its caption box and its file picker stay inside the screen; at 320 the picture moves above its fields; buttons wrap. Wider screens keep their layout, except where Chromium also ran past the edge (768 and 1024) | 320, 390, 768, 1024, 1440 | `/admin/content`, light (synthetic admin) | The page as it is at 1440 |

**Amendment E8 (declared before its code was drafted; owner, 24 December 2026: "Darken the sort arrows where improved contrast is required.").**

| Change | What renders differently | Target viewports | Screens and states | Reference |
|---|---|---|---|---|
| **E8** (J1) the up-down arrow of a sortable heading that is not the active sort | The arrow is darker in light and lighter in dark, so it reaches 3:1. Its shape, size and place do not change. The active arrow (up or down) and headings that do not sort (no arrow, no control) do not change | 320, 390, 1440 | Every sortable table heading, all four designs, light and dark; at rest, hovered, focused; pinned headings; Firefox and Chromium | `shots/J1.png` |

RA24-03 and RA24-04 change no rendering (documentation notes, two test assertions).

## 1. What was tested, exactly

- **Browser:** Mozilla Firefox **153.0**, Playwright's own build `firefox-1538`, running **natively on Windows 11** (user agent
  `Windows NT 10.0; Win64; x64 ... Firefox/153.0`), headless. It is a patched Firefox, not Mozilla's retail installer. No
  installed Firefox release exists on the workstation (program folders, store apps and registry checked), so none was tested.
  Last cycle this build could not start (missing `msvcp140_1.dll`); that library is now in System32.
- **Target:** `next build` production builds on streamanator, reached through an SSH tunnel: `b0` = base `5ef8bff7`, `o0` =
  `4930000b` (before c24's C3), `f1` = `bee08c55` (this branch's code), one per site design. Data: a private seeded rebuild.
- **390 px** means a 390x800 CSS px viewport. **Zoom is emulated** as Firefox lays it out: a 1280-wide window at 200 % is 640x400
  CSS px and at 400 % is 320x256, with a matching device pixel ratio. The browser's zoom control was not driven.
- **Not tested:** Safari, Apple hardware, a phone, a screen reader. No WebKit run was made this cycle.

## 2. Review findings RA24-01 to 04, and what else reproduced

| Item | Reproduced? | Result |
|---|---|---|
| RA24-01 (C4e made one-line browser fields 2 px shorter) | Yes: 190 of 592 staff field measurements under 24 px (login 20 px) | **Fixed (E3):** 0 under 24 px. The c24 record's sentence is corrected |
| RA24-02 (no image pair for C3) | Yes | **Closed:** [pair](shots/C3-draft-1440-before-after-winfirefox.png), `/draft` at 1440, Tab 25. Before, the 2013 card ran to 840.6 px in an 800 px window; after, it ends at 795.6 px |
| RA24-03 (wording: two field-edge rows are the Classic login page) | Yes | **Fixed:** note under the c24 table |
| RA24-04 (nothing pinned the hook's default scopes) | Yes | **Fixed:** two assertions; a default changed to `true` made the test fail |
| F1 (inline field borders on unmeasured admin routes) | Yes, for 2 fields: 1.35:1 light, 1.43:1 dark | **Fixed (E1).** The other inline borders are on panels, not fields |
| J1 (resting sort arrow; owner: first keep, then change) | Yes: 1.26 to 1.73:1 | **Fixed (E8)**, section 4.3 |
| J2 (Footy Record section bar ring; owner: fix now) | Yes: 1.28:1 top and bottom in light, on "More" and the five links | **Fixed (E4)**, section 4.1 |
| rev-406 MED-1 (season panels), LOW-1 (disabled fields), LOW-2 (`/admin/content`) | Yes, all three | **Fixed (E5, E6, E7)**, section 3.1 |
| New: staff date fields | Yes: 2.25 to 2.49:1 in light on the 4 fields measured (three screens); the rule covers all 14 | **Fixed (E2)** |

Staff fields in Windows Firefox, 44 page loads (390 and 1440, light and dark), 592 field measurements before and after
(`fields-live.cjs`): edge and fill both under 3:1 **12 before, 0 after**; under 24 px high **190 before, 0 after**.
Images (before, after; light then dark): [E1](shots/E1-adjudication-note-390-winfirefox.png),
[E2](shots/E2-date-fields-390-winfirefox.png), [E3](shots/E3-login-390-winfirefox.png).

## 3. Windows Firefox at 390 px, fix builds

12 pages in light and dark (24 loads) and two keyboard walks per design (8 pages, Tab and Shift+Tab; consent answered and not).

| Check | Classic | Footy Record | Stats Desk | Club Archive |
|---|---|---|---|---|
| Text groups under the required contrast, other than disabled buttons and the J1 arrow, since fixed | 0 of 544 | 0 of 556 | 0 of 565 | 0 of 560 |
| Fields with edge and fill under 3:1 (lowest) | 0 of 80 (3.35) | 0 of 102 (3.72) | 0 of 102 (3.40) | 0 of 102 (3.72) |
| Focus rings missing or under 3:1 (lowest) | 0 of 120 (5.44) | 0 of 182 (5.44) | 0 of 166 (5.44) | 0 of 190 (5.37) |
| Focused controls wholly hidden, in how many steps (a tall table with no visible sample point was measured with `tall-strip.py`; each has a visible strip) | 0 of 1,737 | 0 of 1,808 | 0 of 1,832 | 0 of 1,800 |
| Smallest visible strip of a tall table (R1) | 24 px | 157 px | 481 px | 177 px |
| Sideways page scroll at 200 % and 400 % / 320 px, 24 loads, panels as they open by default (opened panels: section 3.1) | 0 | 0 | 0 | 0 |
| Wide tables reached and scrolled by keyboard | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 |
| Consent banner: Decline, Accept and link reached and visible; declined by keyboard; stays away after reload | 4 of 4 | 4 of 4 | 4 of 4 | 4 of 4 |
| Banner height at 390 / 320x568 | 201 / 222 px | 209 / 230 px | 201 / 222 px | 210 / 231 px |

- **Sticky headers.** At 390 Classic keeps its header (55 px) and tab bar (53 px); Stats Desk its tab bar only; Footy
  Record and Club Archive nothing. Text passing under the Classic bars is faintly visible (94 to 96 % opaque) and does not affect reading.
- **Mobile admin menu** (Classic, synthetic admin): at 390 light and dark and 320 light the menu starts closed, opens and closes
  from the keyboard with `aria-expanded` correct, all 24 links take a visible ring, nothing falls outside the screen, and a link
  followed by Enter opens. Every admin page renders Classic, so the other designs have no separate admin menu.
- **Zoom.** At 400 % the Classic header and tab bar together take 108 of 256 px. The page still scrolls and no focused control is
  lost. The breadcrumb is a one-line strip that scrolls sideways at phone widths, so its last label can be cut; the page
  heading repeats it.
- A first run reported the season page's tables as unreachable and the banner as unreached. Both were probe faults: those tables
  sit in closed round panels, and the walk had left the page. The probe was corrected and re-run; the table holds the re-run.

Images: [Classic sticky bars and tables](shots/classic-sticky-tables-390-winfirefox.png), [consent](shots/classic-consent-winfirefox.png),
[admin menu](shots/classic-admin-nav-winfirefox.png), [400 %](shots/classic-zoom400-320css-winfirefox.png),
[Footy Record](shots/footy-record-390-winfirefox.png), [Stats Desk](shots/stats-desk-390-winfirefox.png),
[Club Archive](shots/club-archive-390-winfirefox.png). Magenta blocks cover the synthetic admin's address.

### 3.1 Defects found by the independent review (rev-406), fixed at `80236b1cfc36acae621629fa1676176274fedb71`

**MED-1 (E5): season panels on a phone.** On the live Classic design, opening a panel on a season page made the whole page scroll
sideways. The items of `.grid-panels` grew to the width of their table; `.grid-panels > * { min-width: 0; }` stops that, and the
table scrolls in its own frame. The fault is older than this branch. Every panel open, Firefox 153 (Windows) and Chromium 151,
`tools/panels.cjs`; the two engines gave the same figures:

| Classic, sideways page scroll at 390 / 320 px | 2026 | 2025 | 2012 | 1990 | 1950 | 1897 |
|---|---|---|---|---|---|---|
| Before | 97 / 167 | 197 / 267 | 136 / 206 | 92 / 162 | 33 / 103 | 33 / 103 |
| After | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |

In the other three designs it was 0 before and stays 0. Six seasons plus `/grid-solver`, `/players/compare` (two players) and
`/clubs/compare`, at 390 and 320 px in both engines, 36 loads per design:

| After, every panel open | Classic | Footy Record | Stats Desk | Club Archive |
|---|---|---|---|---|
| Loads with sideways page scroll (before) | 0 (24) | 0 (0) | 0 (0) | 0 (0) |
| Wide tables inside the screen | 1,580 of 1,580 | 1,420 of 1,420 | 1,122 of 1,122 | 1,418 of 1,418 |
| Reached by keyboard | 1,580 | 1,420 | 1,122 | 1,418 |
| Scrolled by keyboard | 1,580 | 1,420 | 1,121 (see below) | 1,418 |
| Desktop (768, 1024, 1440 px): position of every element and screenshots same as before | 54 of 54 loads | 54 of 54 | 54 of 54 | 54 of 54 |

Stats Desk's one miss (Chromium, 320 px, `/seasons/2025`; another single frame on the "before" build) was the probe's 150 ms wait
on a loaded host: the same page repeated with 400 ms gave 87 of 87. These loads were made on builds of `80236b1c`; the only page
code that changed after it is the sort arrow's opacity. The `/admin/content` table below was repeated on the final code, all 0.

"Reached by keyboard" means real Tab presses from the top of the page, then the right arrow key, with the frame seen to move.
Firefox focuses the frame itself; Chromium does so only when nothing inside takes focus, and otherwise the links inside do.
[Before and after at 320 px](shots/MED1-season-panel-320-before-after.png), `/seasons/2025`.

**LOW-1 (E6): disabled fields.** The whole Classic field group (text, search, number, email, password, date and untyped inputs,
text areas, drop-down lists) now shows muted text on a greyer fill with a dashed edge when disabled. Before, all ten samples had
the colours and edge of an enabled field. Lowest text contrast on a disabled field: 4.54:1 light, 4.57:1 dark (the hint text;
entered text is 4.63 and 6.74:1), both engines. Sizes and enabled fields are unchanged. The rule does not reach inside the other
designs. Measured with one sample of each field added to a built page in the browser (`tools/disabled.cjs`), not by catching a
save in progress. [Before light, after light, after dark](shots/LOW1-disabled-fields-before-after.png).

**LOW-2 (E7): `/admin/content`.** Sideways page scroll, every section open:

| Width | 320 | 390 | 641 | 768 | 1024 | 1440 |
|---|---|---|---|---|---|---|
| Firefox, before / after | 77 / 0 | 7 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Chromium, before / after | 109 / 0 | 39 / 0 | 0 / 0 | 23 / 0 | 31 / 0 | 0 / 0 |

Chromium also ran past the edge at 768 and 1024 px, which the review had not listed. At 320 px the picture now sits above its
fields. Screenshots at 1440 px (both engines) and 641 px (Firefox) are byte-identical before and after.
[Before and after at 320 px, Chromium](shots/LOW2-admin-content-320-before-after.png).

**Tests.** Three cases in `tests/site-design.test.ts` ("rev-406 MED-1", "LOW-1", "LOW-2"); each fails when its fix is taken out.

## 4. Owner decisions, 24 December 2026

The owner's answers, typed in the coordinator session on 24 December 2026:

- J2: "fix the Footy Record More button focus ring now".
- All other rows: "keep the other accessibility items as recommended".
- J1, later the same day: "ACCESSIBILITY SORT ARROWS - APPROVED. Darken the sort arrows where improved contrast is required."

The keeps rest on the statement that none of these rows is a measured WCAG 2.2 A or AA failure. The independent review's first
round (rev-406, at `dc3fc825`) agrees with it for every row, but noted that for J1 it rested on a judgement (SC 1.4.11 is arguable), which is why J1 went back to the owner; a row that later turns out to be a failure goes back to the owner.

| # | What you would see | Decision | Image |
|---|---|---|---|
| R1 | Firefox: Tab to a table taller than the screen shows only its top edge; worst case 24 px on a match page. The next arrow key or Tab brings it up | **Keep as it is** | [R1](shots/R1.png) |
| R3 | The unanswered consent banner takes 39 to 41 % of a 320x568 screen (25 to 26 % at 390x800). It goes for good once answered, and hides no focused control | **Keep as it is** | [R3](shots/R3.png) |
| R8 | Footy Record season page at 320: "Western Bulldogs" is cut by the table edge when focused. Most of it shows, and the table scrolls | **Keep as it is** | [R8](shots/R8.png) |
| J1 | The faint up-down arrow on sortable headings (1.3:1 in Classic). It had been judged not required to identify the control (the heading is the control and the active arrow is full strength), but it is the only resting sign that a heading sorts, so SC 1.4.11 is arguable (review LOW-3) | **First kept** ("keep the other accessibility items as recommended"), before that judgement was stated to the owner. **Then approved for change** once it was explained: "Darken the sort arrows where improved contrast is required." **Fixed** (E8, section 4.3) | [before and after](shots/J1-sort-arrows-before-after.png); [as first shown](shots/J1.png) |
| J2 | Footy Record "More" button: the ring's top and bottom fell on cream (1.28:1), and the open panel covered the bottom | **Fix now: fixed** (E4, section 4.1) | [before and after](shots/J2-before-after.png) |
| J4 | Club Archive at 390: the header search box has no hint text; the label beside it says the same | **Keep as it is** | [J4](shots/J4.png) |
| J7 | Classic light: "faint" and "muted" grey look the same (5.38 and 5.50:1). Both are readable | **Keep as it is** | [J7](shots/J7.png) |
| C5 | Admin activity tables take a focus ring so they can be scrolled by keyboard | **Accepted as merged** in c24 | [C5](shots/C5.png) |
| Retail Firefox | Only Playwright's Firefox 153 was available | **Keep the current evidence** | section 3 |
| Safari | Not tested. Playwright WebKit is not Safari | **Agreed, NOT DONE:** one look on a real iPhone or Mac, by a person (section 4.2) | none |
| Assistive technology | No screen reader was run; names and roles were checked by axe only | **Agreed, NOT DONE:** one short NVDA + Firefox pass, by a person (section 4.2) | none |

### 4.1 J2 fix (E4)

**Cause.** The bar's controls are as tall as the bar. The shared ring (3 px, offset 2 px) therefore put its top and bottom outside
the bar: on the cream page in light, and under the open panel when "More" is open. The five section links beside it (Seasons,
Clubs, Players, Draft, Records) take their ring and padding from the same two rules and had the same fault, so one rule fixes all
six. The panel's links and the phone Menu button and links did not have it and are unchanged.

**Change** (`src/styles/designs/footy-record.css`, code commit `969175ea5caeadbbaba5c818001c9f04afa72e96`): `outline-offset: -5px`,
with `padding-inline: 7px` and `margin-inline: -7px`. The one line this record first proposed, `outline-offset: -2px`, was
measured and rejected: with no side padding the ring cuts through the "M" and the arrow, and its sides fall to 2.60 and 1.02:1.

**Measured** (`tools/ring-sides.cjs`: screenshot pixels, 15 points a side, against what the ring covers and what lies just outside
it; Windows Firefox 153.0 and Chromium 151, same figures; 761, 768, 1024 and 1440 px):

| Lowest of the four sides | Before | After |
|---|---|---|
| "More" closed, light | 1.28:1 (top, bottom) | 12.07:1 |
| "More" open, light | 1.28:1 (top); bottom not visible | 12.07:1 |
| "More" closed, dark | 10.44:1; the ring lay across the bar's cream edge (1.19:1 on its inner side) | 10.44:1, clear of the edge |
| "More" open, dark | bottom not visible | 10.44:1 |
| Five section links, light / dark | 1.28:1 / 10.44:1 | 12.07:1 / 10.44:1 |
| Forced colours, all six (Firefox / Chromium) | "More" open: bottom not visible | 9.4 / 14.37:1; the system still picks the colour |

- At 390 and 320 px the bar and "More" are not shown. The Menu button there measures 5.93:1 light and 12.97:1 dark, its links
  12.07 and 10.44:1, before and after.
- With nothing focused, header screenshots before and after are byte-identical in every case (both engines, light and dark, six
  widths, normal and forced colours: 48 pairs).
- The arrow's tip sits against the inside of the ring's right side, as it did before.
- Noted, not changed: in dark, the ring of the last link in the open panel touches the panel's cream edge on its outer side
  (1.19:1); against what it is drawn on it is 10.44:1.

**Test.** `tests/site-design.test.ts` "ISSUE-406 J2" requires the ring to lie wholly inside each control, clear of the text, at 3:1
or more. It fails on the old rule, on `-2px`, and without the padding. Footy Record is still not live and no design setting changed.

### 4.2 The two checks a person still has to do

Neither has been done. Use the DEV site, signed in through its beta gate, or production once this code is released there. On
production, sign-in and the admin steps need your own account; look only, change nothing. Allow about 15 minutes each.

**Check A: Safari, on a real iPhone (or a Mac with the window made as narrow as it goes).** Use a private tab, so the cookie
banner shows.

| Step | Do this | It passes if |
|---|---|---|
| A1 | Open the home page | The cookie banner shows, its text is readable, and Accept and Decline are both fully visible above the bottom bar |
| A2 | Tap Decline, then reload | The banner goes and does not come back |
| A3 | Search for "Marcus Bontempelli" from the home page and open the player | Tapping the box does not leave the page stuck zoomed in; the player page opens |
| A4 | Open any 2026 match from Seasons. Scroll down, then drag a player table sideways | The table slides inside its own frame and the page itself does not; the top and bottom bars stay in place and cover nothing you cannot scroll clear |
| A5 | Turn on dark mode with the button at the top right, then look at the match page again | All text is readable; no white boxes or invisible text |
| A6 | Open `/admin/login`. You need not sign in | Email, password and code boxes have a visible outline, and each can be tapped and typed in |
| A7 | On a Mac only: press Tab (Option+Tab if Tab skips links) through the home page | A coloured ring shows where you are at every step |

**Check B: screen reader, NVDA (free, nvaccess.org) with Firefox on Windows.** Start NVDA, then Firefox. Insert+Q quits NVDA.

| Step | Do this | It passes if you hear |
|---|---|---|
| B1 | Open the home page. The search box is already focused: press Escape, then Ctrl+Home, then H a few times | Sensible headings, in page order |
| B2 | Press C to reach the search box, press Enter, type "Marcus Bontempelli", press Enter | "Search AFL history", combo box; then the results page title |
| B3 | Open Players. Press T to reach the table, then Ctrl+Alt+Down and Ctrl+Alt+Right | "Table" with rows and columns; the column heading read as you move across |
| B4 | Go back to a heading in that table (Ctrl+Alt+Up) and press Enter on "Goals" | The heading's name and that it is a link; after the page loads, the Goals heading says it is sorted |
| B5 | In a private window, find the cookie banner (press D to move by region) | A region called "Cookies", its text, and Accept and Decline as buttons |
| B6 | Sign in as an administrator, press B to reach the admin menu button at a narrow window width, then Enter twice | "Expand the admin menu", "collapsed"; then "expanded"; then "collapsed" again |

**Recording the result.** Note the date, device, browser version and each step as pass or fail. A check passes only when every
step that applies passes. Any fail stays with ISSUE-406 (or a new issue) with the step number and a photo or the words heard.

### 4.3 J1 fix (E8)

**Change.** `src/components/SortableHeader.tsx`, the one component behind every sortable heading in all four designs: the resting
arrow is drawn at 0.8 of its heading's colour instead of 0.2. Nothing else in the component or any stylesheet changed.

**Measured** (`tools/sort-arrows.cjs`: painted colour against the painted background behind it; Firefox 153 on Windows and
Chromium 151; 1440, 390 and 320 px; 14 pages with data):

| Lowest resting arrow, before / after | Classic | Footy Record | Stats Desk | Club Archive |
|---|---|---|---|---|
| Light: at rest, hovered and focused alike | 1.31 / 3.57 | 1.51 / 8.51 | 1.35 / 4.31 | 1.38 / 4.83 |
| Dark: at rest, hovered and focused alike | 1.26 / 3.89 | 1.73 / 10.09 | 1.55 / 6.41 | 1.54 / 5.76 |
| Active arrow (unchanged), light / dark | 5.38 / 5.53 | 15.46 / 15.45 | 7.03 / 9.32 | 8.12 / 8.19 |
| Resting arrows measured, pinned headings included | 1,668 | 288 | 288 | 288 |

- Every focused heading shows its ring; no page scrolls sideways at any width.
- Heading size and place, 2,964 headings before and after: the same, except 15 in one Firefox load of `/seasons/2025` with every
  panel open, 1 px lower at more than 55,000 px down the page. The other eleven loads of that page do not show it.
- Not counted: the soft shadow at the edge of a table that scrolls, which can pass behind a heading at the very edge.

Worked out from the colour tokens for every surface a table can sit on, row-hover colour included, the lowest is 3.17:1
(Classic light, `--bg-hover`). Headings never take the striped or hovered row colour today; the test covers it all the same.

**States.** Told apart by shape, not by colour alone: up-down arrow, sortable; up arrow, sorted ascending; down arrow, sorted
descending; no arrow and no control, a column that does not sort (the only "disabled" state the tables have). `aria-sort` is
unchanged. [Before and after](shots/J1-sort-arrows-before-after.png).

**Test.** "ISSUE-406 J1" in `tests/site-design.test.ts` checks the four states and the ratio on every surface of every design; it
fails on the old value (1.31:1).

## 5. axe-core and tests

axe-core lane (`playwright.a11y.config.ts`, Linux Chromium, 40 pages per design; desktop and mobile, light and dark):

| Design | Passed | WCAG A/AA violations | Best practice (not WCAG) | Incomplete (needs review) | Exit |
|---|---|---|---|---|---|
| Classic | 40/40 | 0 | none | 30 | 0 |
| Footy Record | 40/40 | 0 | `landmark-unique` 8 | 28 | 0 |
| Stats Desk | 40/40 | 0 | `landmark-unique` 8 | 32 | 0 |
| Club Archive | 40/40 | 0 | `landmark-unique` 28 | 28 | 0 |

The same counts as c24. The four sign-in results in each design render Classic.

| Check at `bee08c553df17ab37d81e35e0006a1eb8fb01662` | Host | Result | Exit |
|---|---|---|---|
| `npm run test:unit` | streamanator, Node 22.23.2 | 14,966 passed, 0 failed, 24 skipped; 220 files passed, 1 skipped | 0 |
| `npm run typecheck` | same | clean | 0 |
| `npm run lint:gate` | same | 338 errors in 43 files = the baseline | 0 |
| `tests/site-design.test.ts`, `tests/auth.test.ts` | Windows | 744 passed, 0 failed | 0 |

Integration tests were not run: no query, schema or server code changed.

J2 fix, all at `969175ea5caeadbbaba5c818001c9f04afa72e96` (later commits change only this evidence); totals from each suite's own log:

| Check | Host | Result | Exit |
|---|---|---|---|
| `npm run test:unit` | streamanator, Node 22.23.2 | 14,965 passed, **2 failed**, 24 skipped: both were timeouts (30 s and 60 s limits; host load likely, not proven), in `db-test-rebuild` and `v2-module-boundaries` | 1 |
| those two files alone | same | 1,275 passed, 0 failed, 1 skipped | 0 |
| `npm run typecheck` | same | clean | 0 |
| `npm run lint:gate` | same | 338 errors in 43 files = the baseline | 0 |
| axe-core lane, Footy Record | same | 40/40, 0 WCAG A/AA violations, `landmark-unique` 8, incomplete 28: as before | 0 |
| `tests/site-design.test.ts` | Windows | 521 passed, 0 failed | 0 |

Final code (E5 to E8), all at `3061f2922f76db0904658ae52942f8096bf66f9a`, which includes `origin/main` `3a40d882`; totals from
each suite's own log:

| Check | Host | Result | Exit |
|---|---|---|---|
| `npm run test:unit`, first run | streamanator, Node 22.23.2 | 15,121 passed, **6 failed**, 25 skipped: all six in `db-test-rebuild`, a random fault in the test itself (its temporary folder name contained "RC", which the test replaces in its own code) | 1 |
| `tests/db-test-rebuild.test.ts` alone | same | 1,221 passed, 0 failed, 1 skipped | 0 |
| `npm run test:unit`, second full run | same | 15,127 passed, 0 failed, 25 skipped; 220 files passed, 1 skipped | 0 |
| `npm run typecheck` | same | clean | 0 |
| `npm run lint:gate` | same | 338 errors in 43 files = the baseline | 0 |
| axe-core lane, each of the four designs | same | 40/40 each, 0 WCAG A/AA violations; best practice and incomplete counts as in the first table | 0 each |
| `tests/site-design.test.ts` | Windows | 525 passed, 0 failed | 0 |

An earlier full run, at `80236b1c` (before J1), had 15 failures in `deploy-release`, all following from one port already in use on
the shared host; that file alone passed 133 of 133.

## 6. Tools

`tools/`: `fields-live.cjs` (staff fields), `ff-design.sh` (one design's pass: `c-probe.cjs`, `a-probe.cjs`, `wf-probe.cjs`,
`residual-shots.cjs`), `ff-summ.py` and `tall-strip.py` (the section 3 counts), `c3-pair.cjs`, `date-default.cjs`, `run-win.sh` (server and tunnel),
`run-axe.sh`, `axe-summ.cjs`; for J2, `ring-sides.cjs` and `ring-summ.py`; for the review
fixes, `panels.cjs`, `panels-compare.cjs`, `disabled.cjs`, `admin-content.cjs`; for J1, `sort-arrows.cjs`. Raw JSON stays in the cycle return directory.
