# AFLDB-ISSUE-388 reference: written specification of the three designs

Source: the owner's design canvas "AFLDB UI directions: Footy Record, Stats Desk, Club Archive"
(<https://claude.ai/artifact/FWvXisAJRUc85LaboHttxn>, version `1796715959-1ebc`), exported 8 Dec 2026 into
`boards/` (see `README.md`). This file restates what the boards show, so implementers and reviewers who
cannot open the canvas have a written contract. Where this text and a board disagree, the board source in
`boards/` wins; record the disagreement in the phase evidence.

The boards are **light only**. No board exists for dark mode, the 834 px tablet width, or any route other
than home, player profile and the 1986 National Draft (plan section 5.3 declares how those are covered).
Per-season figures on the boards are marked SAMPLE; they are not AFLDB data.

## 1. Rules common to all three designs (Main board, "How each one handles the test cases")

- **Recorded zero vs not recorded:** a zero prints as `0` in normal ink. A missing figure prints as `n/r`
  (Club Archive: `not rec.`) on a hatched cell, with "not recorded" for screen readers, and a key under each
  table. Clearances and goal assists show n/r for 1989-1995. (Implementation keeps AFLDB's existing
  `formatStat` / `formatBrownlow` semantics; plan section 3.9.)
- **Historical club identity:** a club is always written as it was named then (Brisbane Bears vs Brisbane
  Lions), never by colour alone.
- **Two round numbers:** a round whose source number differs from AFLDB's shows both (e.g. "Round 1, 2026"
  with "AFLDB Round 2").
- **Focus:** every link, input, button and summary has a 3 px `#1f4fd6` outline, offset 2 px; never
  colour-only. (Footy Record's dark nav uses `#ffd24a` for the outline.)
- **Journey shown on every design:** home search -> Martin Leslie profile -> 1986 National Draft.

| Test case | Footy Record | Stats Desk | Club Archive |
|---|---|---|---|
| Season-by-season on a phone | Season column pinned while the table scrolls sideways; grouped headings (Scoring, Ball use, Ruck & votes) | A group switcher swaps the stat columns; Season and Club never move | One card per season, season as the card heading; stats as labelled pairs |
| Bears 1986 vs a Lions pick | Full historical name in every row, plus era years and a lettered club tag | Club column shows the club as it was; filter lists Bears and Lions separately | Lineage strip (Bears 1987-1996 -> Lions 1997-) files each pick under its era |
| Round 1 (AFLDB Round 2), 2026 | "Round 1, 2026" with a numbered note giving the AFLDB round | "R1 2026" with a muted "AFLDB R2" tag in the same cell; full wording on hover/focus | "Round 1, 2026" plus an "AFLDB Round 2" catalogue tag and a "Why two numbers?" disclosure |

## 2. Footy Record (`fr-*`)

- **Character:** a match-day programme. Masthead, round banner and a section bar across the top; editorial
  headings over plain ruled tables; club colour only as a thin band beside the club name.
- **Type:** Barlow Condensed 600/700/800 (headings, nav, labels, uppercase), Barlow 400/500/600 (UI text),
  Source Serif 4 400/600 (editorial body copy). Large display sizes (48-88 px headings).
- **Colour:** paper `#f6f1e7`, input surface `#fffdf8`, ink `#1b1a17`, secondary text `#4a453c` / `#5a544a`,
  accent red `#a3221b` (kickers, link hover), dark section bar and mobile menu in ink with white links,
  rules `#d8cfbd` / `#c9c0ad`, lettered club tag outlined in `#7a1f3d`. Club colour bands use club colours
  (e.g. `#002b5c`, `#cc2031`) as thin strips only.
- **Shape:** square corners (no border radius); 2 px ink borders on inputs and primary buttons.
- **Navigation:** Seasons, Clubs, Players, Draft, Records (desktop section bar); mobile menu adds Coaches,
  Venues, AFLW, then a "Puzzles" group holding Grid Solver last.
- **Search:** in the masthead ("Find a player or ask a question").
- **Footnotes:** numbered superscript notes carry the AFLDB round.

## 3. Stats Desk (`sd-*`) — the canvas's recommendation

- **Character:** a research tool with a footy accent. One search box takes names and questions; filters and a
  compare tray stay on screen; compact sortable tables; monospaced figures; green as the only colour.
- **Type:** IBM Plex Sans 400/500/600/700 (UI), IBM Plex Mono 400/500/600 (all numeric cells, right-aligned,
  and tags such as `AFLDB R2`).
- **Colour:** page `#ffffff`, top bar `#0b3d2a` with white text, primary green `#0d5a3c` (links, primary
  button, focus-adjacent borders), link hover `#083a27`, text `#1c2420`, secondary `#4b5650` / `#2f3833`,
  table rules `#e1e6e3`, table head `#f3f6f4`, rail hover `#e6efe9`, borders `#cfd8d3`; SAMPLE tag
  `#fff4d6` background with `#5c4400` text.
- **Shape:** radius 4 px (rail items, inputs), 6 px (search, buttons, cards), 999 px (filter chips).
- **Tables:** 8x12 px cell padding, 14 px text; head 12 px uppercase 600 with .04em tracking; every column
  heading carries a definition on hover and focus.
- **Navigation:** top tool bar Search, Compare, Grid Solver, plus "How the data works"; left rail with
  BROWSE (Players, Clubs, Seasons, Draft, Records, Coaches, Venues, Awards) and COMPETITION (VFL/AFL, AFLW).
  Mobile: bottom tabs, search under the thumb.
- **Compare tray:** right column "Add up to four players, clubs or seasons" (D-388-4 limits it to players
  via `/players/compare`).

## 4. Club Archive (`ca-*`)

- **Character:** a catalogue of clubs, eras and people. Entry through a club and its eras; every record carries
  a catalogue line linking to its club, season and draft; room for sourced historical photographs (D-388-3:
  hidden until licensed).
- **Type:** Libre Caslon Text 400/700 and italic (headings, body, nav), Libre Franklin 400/500/600 (UI text,
  card details), Courier Prime (catalogue lines, uppercase labels, table heads, `not rec.`).
- **Colour:** paper `#ede6d6`, card `#f7f2e6`, input `#fbf8f1`, ink `#2a2622`, catalogue brown `#5a4526`,
  card border `#cbbd9f` (hover `#6b4f2a`), links `#1f3a5f` (hover `#10233d`), SAMPLE stamp `#8a3a1e`; the
  "Tools" button is ink with paper text.
- **Shape:** square corners; 1 px borders; cards with 14x16 px padding.
- **Navigation:** Clubs, Eras, Seasons, People, Drafts, Records, Grounds; breadcrumbs on every page (Clubs >
  club (years) > People > person); Grid Solver inside the Tools drawer. Search: "Find a club, person or season".
- **Profile:** a plate (photograph slot with source and licence credit), "Filed with this record" cards
  (club with lineage, draft, honours), season-by-season table.

## 5. Comparison recorded on the Main board (owner chose to ship all three)

| Criterion | Footy Record | Stats Desk | Club Archive |
|---|---|---|---|
| First-time visitor | Best | Good | Fair |
| Detailed research | Fair | Best | Good |
| Mobile | Good | Best | Fair |
| Effort to adapt | Medium | Lowest (low-medium) | High |

Canvas recommendation: Stats Desk; trade-off, the least sense of occasion and history. Owner decision
(8 Dec 2026): ship all three behind the admin "Site design" setting (plan section 1).
