# AFLDB-ISSUE-411 screenshots (cycle 23 Dec 2026, Stream X)

Captured with the repository's own Playwright (1.62.1, Chromium) on streamanator from production builds of branch
`claude/c23-411` at `bf9240e7` (final code, after review RX), one build per design. They were first captured at
`47161352`; the recapture at `bf9240e7` came out byte-identical except Club Archive `fx27-r11-edges` at 390 (the
review RX LOW-2 fix, below), the new `fx27-r11-status-scrolled` view, and three images that differ invisibly (Classic
`fx27-top` 360, Stats Desk `club-upcoming` 1440 and `fx27-r12-status-scrolled` 390; Stream X viewed each of these eight
images), served on loopback against the disposable
database described in `../VERIFICATION.md` (real 2027 draw plus labelled synthetic edge rows). Stream X looked at every
image of Footy Record, Stats Desk, Club Archive and the demos; for Classic, at the final phone views and the empty
state, and at the whole baseline set from `8aaf8be0`, whose markup differs from the final build only by the label
wrapper's inline `position: relative` (invisible). File names: `<design>__<view>__<width>__<scheme>.png`. Heights 900 (800 below 768 px). The capture
script clicks the consent banner's "Decline" if it appears within 2.5 s of loading. On the `club-upcoming` images of
the three designs the banner appeared later and is still showing at the foot of the viewport; the panel is fully
visible above it. On some images a row or round chip is highlighted because the pointer rests where the banner's
button was (hover, not a defect).

`before/` holds the baseline Classic capture of `fx27-top` at 360 px from `8aaf8be0` (origin/main) and that run's
`classic__shots.json`. The image looks the same as the final one: a viewport screenshot cannot show 14 px of page
overflow. The evidence is the measurement: `scrollWidth` 374 against `clientWidth` 360 before, 360 after
(`../results/overflow-classic-fx27-top.json`, extracted from both `*__shots.json` files).

## Views

| View | Path | What it shows |
|---|---|---|
| `fx27-top` | `/seasons/2027/fixtures` | Title, count line "223 fixtures · 30 rounds · Fixture as recorded 22 Dec 2026", the note on local times, the round index |
| `fx27-r11-edges` | `#round-11` | Venue TBC; an administrator's cancellation with its reason (synthetic row) |
| `fx27-r11-status-scrolled` | `#round-11`, table scrolled to its end, 390 px | The administrator's long cancellation reason in the status column: wrapped in Stats Desk and Club Archive, on one line within the scrolled table in Footy Record and Classic; nothing over it |
| `fx27-r12-status-scrolled` | `#round-12`, table scrolled to its end | Provider cancellation "Cancelled" and abandonment "Abandoned" (no provider wording), Venue TBC, the status column reachable at 390 px |
| `fx27-r17-floating` | `#round-17` | A floating round: Date TBC, time TBC, clubs and venues present |
| `fx27-finals` | `#round-wf` | Finals: provider labels in italics, Date TBC, Venue TBC, "To be confirmed" |
| `fx26-r3-played` | `/seasons/2026/fixtures#round-3` | Played fixtures, each "Played: Match result" linking its match (round 3 is stored home/away swapped; it still resolves) |
| `fx25-empty` | `/seasons/2025/fixtures` | The empty state (a season with no fixtures) |
| `club-upcoming` | `/clubs/carlton`, scrolled to the panel | "Upcoming fixtures": next 6 of 23, opponent, home/away, time, venue, link to the full fixture |
| `season-link` | `/seasons/2027`, scrolled to the link | The season page's entry point "2027 fixture · 223 fixtures by round …" |
| `zones-*`, `transition-*` | Classic only, `demos/` | Section 4 and 5 demos of VERIFICATION.md |

## Checklist per design (P = pass, F = fail, n/a = not shown in that view)

Items: **E** entry point from the season page; **R** round navigation (index, anchors land on the round);
**C** club view (panel, next 6, full-fixture link); **U** confirmed vs unconfirmed ("Scheduled" vs "To be confirmed");
**T** dates and times correct and labelled ("local time"; zone labels in the zone demo); **M** missing venue, time, date
handled ("Venue TBC", "TBC", "Date TBC"; never "12:00 am"); **F** floating rounds meaningful; **P** played fixtures link
their match; **S** status wording (cancellation reason only for an administrator's row); **L** layout: no page-level
horizontal scroll, every column reachable, legible at the width.

| Design | E | R | C | U | T | M | F | P | S | L |
|---|---|---|---|---|---|---|---|---|---|---|
| Classic | P | P | P | P | P | P | P | P | P | P (note 1) |
| Footy Record | P | P | P | P | P | P | P | P | P | P |
| Stats Desk | P | P | P | P | P | P | P | P | P | P (note 2) |
| Club Archive | P | P | P | P | P | P | P | P | P | P (note 2) |

Which images show each item: **E** `season-link` (1440, 390); **R** `fx27-top` (index) and every `#round-*` view
(the anchor lands on its round); **C** `club-upcoming` (1440, 768, 390, 360); **U** `fx27-r11-edges` ("Scheduled"),
`fx27-r17-floating` and `fx27-finals` ("To be confirmed"); **T** every fixture view ("7:30 pm local time"), zone labels
in `demos/classic__zones-*`; **M** `fx27-r11-edges` and `fx27-r12-status-scrolled` ("Venue TBC"), `fx27-r17-floating`
and `fx27-finals` ("Date TBC", "TBC"); **F** `fx27-r17-floating`; **P** `fx26-r3-played`,
`demos/classic__transition-r1__1440__light.png`; **S** `fx27-r11-edges` (administrator's reason shown), `fx27-r11-status-scrolled` (the reason in its cell at 390),
`fx27-r12-status-scrolled` (provider rows "Cancelled", "Abandoned"); **L** all, plus `hscroll: []` in each
`*__shots.json`.

Notes:

1. Classic at 390 and 360 shows Date, Time and Home; Away, Venue and Status are reached by scrolling the table
   (`classic__fx27-r12-status-scrolled__390__light.png`). That is Classic's table pattern everywhere (LIVE design); it
   passes "reachable" and is reported as an improvement, not changed.
2. A long administrator's cancellation reason now wraps in the status cell, so that row is taller at 390 px
   (`*__fx27-r11-edges__390__light.png`, the "Sun 30 May 3:20 pm" row; the synthetic reason is long on purpose). The
   wrapped cell itself is in `*__fx27-r11-status-scrolled__390__light.png`. Footy Record's status column is wide
   enough at 390 px once scrolled, so the same reason stays on one line there (reachable, not clipped).

Not a checklist failure, recorded for the owner: there is no per-club view of a whole season's fixture (the club panel
shows the next 6). See `../DECISION-TABLE.md`, "Requirement without a decision".

## Defects found in these images and fixed on this branch

- Classic `fx27-top` at 360 px at `8aaf8be0`: the page scrolls sideways by 14 px (the visually hidden "(not yet
  decided)" of a finals label), measured, not visible in the viewport image (`before/classic__shots.json`: `scrollWidth`
  374, `clientWidth` 360). Fixed; no view in the final set scrolls (`hscroll: []` in every `*__shots.json`).
- Stats Desk at `f4c7166d` (intermediate): every fixture date wrapped up to 1599 px ("Thu 19 / Mar") and the club panel
  date stood on four lines at 390 px; Club Archive's panel date the same. Fixed in `c1fc7689` and `47161352`; the final
  images show one-line dates.
- Club Archive `fx27-r11-edges` at 390 px at `47161352` (review RX LOW-2): the hovered "Sun 30 May 6:10 pm" row was
  shaded on every cell but Home ("Carlton"), which kept the unpinned cell's opaque pin background. Fixed in `ba18ef28`;
  the recaptured image shades the whole row.
