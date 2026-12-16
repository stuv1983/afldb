<!-- DOC | Binding per-route parity table for the P6 AFLW about and privacy site design pages -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# ISSUE-388 P6 parity table (S1b)

Binding for S2 (the three design presentations of the twelve P6 routes). Source: the Classic pages at base `1d819a91` plus the
S1a design branches (line numbers below are the files as of the S1b run and move if S1a re-flows a page; each entry also names
its JSX symbol). Machine side: `tests/site-design-parity/p6-spec.ts` (what Classic prints, by table, row and column),
`p6-classic.ts` (the reader), `p6-assert.ts` / `p6-cases.ts` (the comparisons), `fixtures-aflw.ts` / `fixtures-static.ts`.
Design cases are `it.todo` until S2 flips a route to `{}` in `footy-record.ts`, `stats-desk.ts` and `club-archive.ts`.

## 1. How this is checked

- The Classic self-tests (`P6 Classic self-test` in `tests/site-design-parity.test.ts`) render each P6 fixture through Classic
  and read it back: the not-recorded and zero cell sets, every declared `absent` / `signed` text, every omitted column, notes,
  anchors, links, season labels and form controls. Classic is then compared with itself through the same comparisons the
  designs will face (`classicAgainstClassic`), and mutations of Classic's own extraction must each fail (flipped scorer,
  glyph swap, dropped minus, extra column, dropped link, reversed rows, AFL path, Brownlow label).
- A design is compared per `(table, row, column)`: `data-ds-table` / `data-ds-row` / `data-ds-col` / `data-ds-kind`
  (`stat` | `text`), `data-not-recorded` only on a not-recorded stat. A `text` cell must never carry `data-not-recorded`.
- The AFLW reader does NOT use the whole-text "dash is not recorded" rule of the AFL routes. `NOT_RECORDED` (`src/lib/format.ts:13`)
  and Classic's literal dash are the same glyph `—`; only an element with class `.not-recorded` marks not-recorded.
- `classification completeness` (a helper self-test) fails if any `| null` or `?` field of an exported type in
  `src/db/queries/aflw.ts` is missing from section 3 (an entry is the backticked `Type.field`). There are no `?` fields today.

## 2. The five kinds

| Kind | Classic prints | Design obligation |
|---|---|---|
| `not-recorded` | `<span class="not-recorded">—</span>` for a statistic: only the 2017-2021 scorer (`matches/[key]/page.tsx:206`) | `stat` cell with `data-not-recorded`; count and positions equal Classic's; `StatValue` allowed |
| `absent` | a literal dash, `––`, empty text, a fallback word or an absence sentence, as plain text | `text` cell; Classic's exact text kept; never `StatValue`, `data-not-recorded`, `n/r` or a glyph swap |
| `aflw-zero` | `0` for a typed `number` statistic (an empty scoring cell is a real 0, `docs/aflw.md:112-117`) | `stat` cell printing `0`; zero stays zero; never marked |
| `signed` | a negative figure with its `-` (metres gained, fantasy points and their per-game averages) | text kept with the minus; no abs, no colour-only sign |
| `omitted` | the element is not there (the scorer column after 2021; the kick-off time when `matchTime` is null; the weather segment when `weatherRaw` is empty) | omitted too; no placeholder; the explaining caption is a note |

Decision F-S1b-01 (premier column, `/aflw/seasons`): `seasons/page.tsx:129-131` wraps the premier cell in `.not-recorded` for BOTH
`—` (Grand Final played, premier null) and `No premiership awarded`. A premier is not a statistic, so the whole column is `absent`
(Classic's text kept, the span is Classic's CSS only). It is one line to flip (`p6-spec.ts`, `aflw-seasons` `premier`) if the owner
reads the span as not-recorded.

## 3. Nullable fields of `src/db/queries/aflw.ts` (38)

Counts: `absent` 30, `omitted` 1, not rendered by any P6 page 7; `not-recorded`, `aflw-zero`, `signed` 0 (those three kinds are carried by
non-null fields and sentinel strings, section 4). Fixture column: the P6 fixture that proves the cell (section 8).

| Field | Kind | Classic rendering (`file:line`) | Fixture |
|---|---|---|---|
| `AflwSeasonSummary.firstFixtureDate` | absent | `seasons/page.tsx:121` `formatDate(first) – formatDate(last)` prints `— – —`; `seasons/[key]/page.tsx:342` subtitle segment | seasons full (2027) |
| `AflwSeasonSummary.lastFixtureDate` | absent | as above | seasons full (2027) |
| `AflwSeasonSummary.premierCode` | absent | `seasons/page.tsx:124-131` link, else `—` / `No premiership awarded` (F-S1b-01); `seasons/[key]/page.tsx:188` `· Premier` only on a match | seasons full (2019, 2020, 2026) |
| `AflwSeasonSummary.premierName` | absent | link text `seasons/page.tsx:126`; null with a non-null code prints empty (never reached) | seasons full |
| `AflwLadderRow.clubName` | absent | `seasons/[key]/page.tsx:187` link text empty | season 2020 |
| `AflwLadderRow.percentage` | absent | `seasons/[key]/page.tsx:196` `formatPercentage(null)` prints `—` | season 2020 |
| `AflwClubSeasonRow.ladderRank` | absent | `clubs/[code]/page.tsx:149` `?? '—'` | club full (2026) |
| `AflwClubSeasonRow.played` | absent | `clubs/[code]/page.tsx:150` `?? '—'` | club full (2026) |
| `AflwClubSeasonRow.wins` | absent | `clubs/[code]/page.tsx:152` W-D-L cell `{wins}–{draws}–{losses}` prints `––` when all three are null (column `wdl`) | club full (2026) |
| `AflwClubSeasonRow.draws` | absent | as `wins` | club full (2026) |
| `AflwClubSeasonRow.losses` | absent | as `wins` | club full (2026) |
| `AflwClubSeasonRow.percentage` | absent | `clubs/[code]/page.tsx:154` `formatPercentage(null)` prints `—` | club full (2026) |
| `AflwPlayerListRow.clubNames` | absent | `players/page.tsx:201`, `clubs/[code]/page.tsx:219`, `seasons/[key]/page.tsx:318`: `?? '—'` | players full, club full |
| `AflwPlayerListRow.debutSeasonLabel` | absent | `players/page.tsx:203` `formatSpanLabel(debut, final)`: both null `—`; one null prints the other (`format.ts:198-202`) | players full |
| `AflwPlayerListRow.finalSeasonLabel` | absent | as `debutSeasonLabel` | players full |
| `AflwPlayerProfile.currentClubName` | not rendered | no P6 page prints it (`players/[slug]/page.tsx`) | none |
| `AflwPlayerProfile.currentTeamCode` | not rendered | as above | none |
| `AflwPlayerProfile.clubNames` | absent | `players/[slug]/page.tsx:403` subtitle `?? 'AFLW'` (the fallback word is Classic's text; `:65` is metadata) | player sparse |
| `AflwPlayerProfile.debutSeasonLabel` | absent | `players/[slug]/page.tsx:405` `formatSpanLabel` | player sparse |
| `AflwPlayerProfile.finalSeasonLabel` | absent | as above | player sparse |
| `AflwPlayerProfile.debutDate` | absent | `players/[slug]/page.tsx:213` `formatDate(null)` prints `—` (row `Debut`, column `value`) | player sparse |
| `AflwPlayerProfile.lastMatchDate` | absent | `players/[slug]/page.tsx:216` (row `Most recent match`) | player sparse |
| `AflwPlayerSeasonRow.clubName` | absent | `players/[slug]/page.tsx:273` link text empty | player full (Season Seven) |
| `AflwPlayerMatchRow.roundNumber` | absent | `players/[slug]/page.tsx:350` `formatRoundShort(type, null, roundCode)` prints the round code (`GF`; `format.ts:128-137`) | player full (final) |
| `AflwPlayerMatchRow.clubName` | not rendered | the match log shows the opponent only | none |
| `AflwPlayerMatchRow.opponentName` | absent | `players/[slug]/page.tsx:353-354` link text empty | player full (final) |
| `AflwMatchRow.roundNumber` | absent | `match-search/page.tsx:205`, `seasons/[key]/page.tsx:257` `formatRoundShort`; `matches/[key]/page.tsx:237` `formatRound` (round code / name) | match search, match 2017 |
| `AflwMatchRow.matchTime` | omitted | `matches/[key]/page.tsx:235` the ` · 15:05` subtitle segment is absent | match post-2021 |
| `AflwMatchRow.homeClubName` | absent | JSX sites print empty (`match-search/page.tsx:209`, `seasons/[key]/page.tsx:261`, `matches/[key]/page.tsx:232,249`); template-literal sites (`matches/[key]/page.tsx:93,103,107,228`) print the string `null` (F-S1b-02, section 9) | match search results |
| `AflwMatchRow.awayClubName` | absent | as `homeClubName` (`match-search/page.tsx:218`, `seasons/[key]/page.tsx:270`, `matches/[key]/page.tsx:257`) | match search results |
| `AflwMatchRow.winnerTeamCode` | not rendered | Classic reads `result` (`matches/[key]/page.tsx:262`); a draw is `result = 'draw'`, never `winnerTeamCode` | none |
| `AflwLeaderRow.clubNames` | not rendered | the home meter shows name and value only (`page.tsx:169-173`) | none |
| `AflwScoringEventRow.clubName` | absent | `matches/[key]/page.tsx:201` link text empty | match 2017 |
| `AflwVenueRow.firstSeasonLabel` | absent | `venues/page.tsx:108` `formatSpanLabel` prints `—` when both null | venues full |
| `AflwVenueRow.lastSeasonLabel` | absent | as above | venues full |
| `AflwOverview.firstDate` | absent | `page.tsx:76` `firstDate?.getFullYear() ?? 2017` feeds the h1 `Since {firstYear}` and the meter lede (Classic's fallback year kept) | home |
| `AflwOverview.lastDate` | not rendered | no P6 page prints it | none |
| `AflwSearchRow.subtitle` | not rendered | used by the P5 search page only | none |

## 4. Non-null values that carry a kind

| Value | Kind | Classic (`file:line`) |
|---|---|---|
| `AflwScoringEventRow.playerName` `''` (2017-2021 blank scorer) | not-recorded | `matches/[key]/page.tsx:206` `.not-recorded` `—`; a named scorer is a stat cell value |
| `AflwScoringEventRow.playerName` `''` for every event (post-2021) | omitted | `matches/[key]/page.tsx:77` `namesScorers`, header `:189`, cell `:204-208`; the caption `:176-182` explains it |
| `AflwClubSeasonRow.conference` `''` outside 2020 | absent | `clubs/[code]/page.tsx:148` `<span class="muted">—</span>` |
| `AflwMatchRow.weatherRaw` `''` | omitted | `matches/[key]/page.tsx:239` segment dropped |
| every typed `number` count (goals, behinds, kicks, handballs, disposals, contested, marks, tackles, hitouts, games, finals, wins, draws, losses, points, ordinal, clubs, players, matches, venue matches) | aflw-zero | printed `0`, never `—` (`docs/aflw.md:112-117`); e.g. team sheet `matches/[key]/page.tsx:142-150`, ladder `seasons/[key]/page.tsx:188-195`, players `players/page.tsx:205-209` |
| `metresGained` | signed | `formatNumber` `matches/[key]/page.tsx:151`, `players/[slug]/page.tsx:172,349`: `-12` stays `-12` |
| `fantasyPoints` | signed | raw `matches/[key]/page.tsx:152`; career `players/[slug]/page.tsx:179` |
| career and per-game totals of both | signed | `players/[slug]/page.tsx:145-163`, `formatAverage` `:184` (`-22.5`; `—` when games is 0) |
| `premierships = 0` on the lists | absent | `players/page.tsx:211`, `clubs/page.tsx:129-131` print `—` |
| `premierships = 0` on the strips and playing record | aflw-zero | `clubs/[code]/page.tsx:273`, `players/[slug]/page.tsx:227,429` print `0` |
| Win % with no matches | absent | `clubs/page.tsx:124-127`, `clubs/[code]/page.tsx:264` print `—` |
| Per-game average with no games | absent | `formatAverage(total, 0)` prints `—` (`players/[slug]/page.tsx:184,425`) |
| Unplayed or cancelled fixtures | not a row | `aflw.matches` holds played matches only; Season Six prints `88 / 90` (`seasons/page.tsx:135-138`) and the in-progress notice |
| `Draw` result tile | text | `matches/[key]/page.tsx:262` `Draw` / label `Result`; a draw never reads as a missing winner |
| Attendance, umpires, awards | none | not in the data; the notice (section 6) says so; a design must not invent a cell |

## 5. Tables, columns and kinds (read by `p6-spec.ts`)

`n` = stat cell (`aflw-zero` when `0`), `nr` = may be not-recorded, `t` = exact text (`absent` when a dash or empty), `s` = signed text.

| Route | Table id (row key) | Columns (kind) |
|---|---|---|
| `aflw-home` | strip `overview` | players, matches, seasons, playerGames `n` |
| | `vault` (match key) | fixture, note, score, when `t` |
| | `leaders` (player slug) | player `t`, value `n` |
| | `browse` (href), `chips` (href) | segments: title and meta; chip text |
| `aflw-clubs` | `clubs` (club code) | club `t`, span `t`, seasons `n`, played `n`, wdl `t`, winPct `t`, finals `n`, prem `t`, for `n`, against `n` |
| `aflw-club` | strip `club-summary` | matches, wins, finals, premierships `n`; winPct `t` |
| | `season-by-season` (`<seasonKey>[-<conference>]`) | season, conference, ladder, played, wdl, pct, premier `t` |
| | `players` (slug) | player, clubs `t`; games, goals, disposals, marks, tackles `n` |
| `aflw-match-search` | `results` (match key) | date, season, round, home, score, away, margin, venue `t` |
| | `examples` list (href); `pager` | title; summary text |
| `aflw-match` | strip `scoreboard` | home, away, margin `t` (labels `homeLabel`, `awayLabel`, `marginLabel`) |
| | `team-sheet-<teamCode>` (slug) | jumper, player, pos `t`; goals..hitouts `n`; metres, fantasy `s` |
| | `scoring-progression` (1-based = `eventSeq`) | quarter, clock, club, event, progressive `t`; scorer `nr` (omittable) |
| `aflw-players` | `players` (slug) | player, clubs, span, prem `t`; games, goals, disposals, marks, tackles `n` |
| | `sort` (nav `Sort players`), `pager` | link text; summary text |
| `aflw-player` | strip `player-summary` | games, goals, disposals, premierships `n`; perGame `t` |
| | `career-totals` (label) | total `s`, perGame `s` |
| | `playing-record` (label) | value `t` |
| | `season-by-season` (season key) | season, club, wdl `t`; games, goals, disposals, marks, tackles, finals `n` |
| | `match-log` (match key) | date, season, round, opponent, result `t`; goals..tackles `n`; metres `s` |
| `aflw-seasons` | `seasons` (season key) | season, played, premier, matches, status `t`; ordinal, clubs, players `n` |
| `aflw-season` | `ladder` / `ladder-<conference>` (team code) | rank, played, wins, draws, losses, for, against, pts `n`; club, pct `t` |
| | `results` (match key) | date, round, home, score, away, margin, venue `t` |
| | `leaders` (slug) | player, clubs `t`; games, goals `n` |
| `aflw-venues` | `venues` (venue slug) | venue, seasons `t`; matches `n` |
| `privacy` | `cookies` (cookie name) | purpose, lasts, consent `t` |
| `about` | none | text equality (section 7) |

## 6. Notes, caveats and empty states (verbatim; every one must appear in the design `main#main`)

`/aflw` (`page.tsx`): subtitle-free hero `Every player. Every game. Since {firstYear}.` (`:211`); tagline `The women’s competition, held separately from the AFL record because it is a separate competition — its own seasons, its own clubs and its own statistics.`; vault empty `No earlier meetings to draw from.` (`:137`); lede `The clubs that met in the most recent round, each shown one earlier meeting drawn at random from the {seasons} seasons behind it.`; meter lede `{label}, every AFLW season from {firstYear}.` (`:166`); notice (`:253-258`) `Two seasons were played in calendar 2022 — Season Six from January to April and Season Seven from August to November — so a season here is identified by name rather than by year. Disposals, tackles, contested possessions and metres gained are recorded for every AFLW season, which is not true of the AFL record before the 1960s.` plus, only while a season is in progress, `The {label} season is still being played: {played} of {fixtures} fixtures have been completed.`; browse cards (`:191-196`, `/` AFL card `The men’s record, from 1897`).

`/aflw/clubs`: subtitle `{n} clubs[ · filters]`; caption `Club names are the current ones. The source applies them to every season it publishes, so a 2017 match already reads Kuwarna rather than Adelaide; no AFLW rename history exists in this data.` (`:89-93`); empty `No clubs match those filters` / `Try widening a range or clearing the name.` (`:82-85`).

`/aflw/clubs/[code]`: subtitle `AFLW · {seasons} seasons · {matches} matches` (`:246`); caption `Ladder positions are the home-and-away finish. 2020 was played as two conferences, so a rank that season is a rank within its conference.` (`:127-130`); players caption `Career totals span the player’s whole AFLW career, including any games for another club.` (`:198-201`); players note `Top {n} by games of {total}` or `{total} players`; empty `No players match those filters` / `Try clearing the season or widening a range.` (`:191-194`).

`/aflw/match-search`: subtitle `Find AFLW games by scoreline, club, season and venue. Every result set is a shareable URL. Looking for career statistics? Search players.` (`:153-157`); section note = the described filters joined by ` · ` (`:168`); empty `No matches meet those criteria` / `Try increasing a maximum or removing a filter.` (`:171-174`); the `Example searches` list (`:243-`).

`/aflw/matches/[key]`: subtitle `{date} [· {time}] · {round} · {venue} [· {weather}]` (`:233-240`); notice `Attendance and umpires are not published by this source, so they are absent rather than recorded as zero.` (`:270-273`); scoring caption `Every score in order, as published.` (named scorers) or `Every score in order. This source stops naming its scorers after 2021 and names only the club, so the scorer column is empty by omission rather than unrecorded.` (`:176-182`); team-sheet note `{n} players`, scoring note `{n} scores`; scoring panel `defaultOpen={false}` (`:172`).

`/aflw/players`: subtitle `{total} players[ · filters]` (`:140`); caption `Career totals across every AFLW season. A player who did not score in a match is recorded as nought, which is what the source means by an empty scoring cell.` (`:177-181`); empty `No players match those filters` / `Try widening a range or clearing the club and season.` (`:169-172`).

`/aflw/players/[slug]`: subtitle `{clubNames ?? AFLW} · {span} · {games} games` (`:402-407`); career caption `Every AFLW season records the same statistics, so nothing in this table is missing for reasons of era. Metres gained is signed: a single match can finish below zero.` (`:154-158`); season-by-season and playing-record notes `{n} seasons`, `{seasons} seasons · {clubs} clubs`; empty match log `No matches in that season` / `Choose another season, or clear the filter.` (`:315-318`); notice `The AFLW source identifies a player by a name-derived slug rather than a durable id, so two players who share a name and were never distinguished by the source would share this page. AFLW records are kept separate from the AFL side of the database and are not combined with it.` (`:436-441`).

`/aflw/seasons`: subtitle `{n} seasons from 2017[ · filters]` (`:72`); caption `Season Six and Season Seven were both played in 2022, so the calendar year does not identify a season. 2020 was abandoned at the semi-finals and awarded no premiership.` (`:94-98`); empty `No seasons match those filters` / `Try widening the year range or clearing the premier.` (`:87-90`); status `Complete` / `In progress`.

`/aflw/seasons/[key]`: h1 `{label} AFLW season` (`:340`); subtitle `{first} – {last} · {n} matches · {n} clubs` (`:341-345`); ladder caption `Home-and-away ladder at the end of the season.` (`:165`); results note `{shown} of {all} matches` (`:217`); empty `No matches match those filters` / `Try clearing the club or widening the margin.` (`:230-233`); leaders caption `Players who appeared this season, ranked by career goals. Season-only totals are on each player’s own page.` (`:300-303`); notice when no Grand Final: in progress `This season is still being played: {played} of {fixtures} fixtures have been completed and no premiership has been awarded.`, otherwise `This season was abandoned before a Grand Final was played and awarded no premiership. A ladder leader is not a premier.` (`:351-357`).

`/aflw/venues`: subtitle `{n} grounds have hosted AFLW matches[ · filters]` (`:56`); caption `Venue names are the free-text strings the AFLW source publishes. They have not been reconciled with the AFL venue records, so a ground that hosts both competitions appears in each under its own name.` (`:85-89`); empty `No venues match those filters` / `Try widening the name or the match count.` (`:78-81`).

## 7. `/about` and `/privacy` (text equality, P6-I-5)

The normalised visible text of the design page equals Classic's, and the outline (tag, link target, `target`, `rel`, text, in document
order) is unchanged (`expectStaticText`, `outlineOf`). `/about` (`about/page.tsx`): `Breadcrumbs` `[About]` (`:25`, one JSON-LD
object), h1 `About AFLDB`, three `section.section` blocks (`What this is`, `Where the data comes from`, `Get in touch`), external links
`rel="noopener noreferrer" target="_blank"`, the `ruled-list`, and the admin `mailto:` (`about/page.tsx:84`). `/privacy` (`privacy/page.tsx`): no
`Breadcrumbs`; h1 `Privacy`; cookie table `Cookie | Purpose | Lasts | Needs consent` (rows `nl_sid`, `afldb_consent`,
`Session and access cookies`) whose `td.wide` prose cells wrap inside a horizontally scrollable `.table-wrap`; the `Back to AFLDB`
link `/` (`privacy/page.tsx:118`). Cells and links unchanged. Under Club Archive `/privacy` carries `data-ds-shell-trail` (no Classic `Breadcrumbs`) although the
shell draws no trail on it (declared exception, P6-I-6; S1a stub `club-archive/pages/Privacy.tsx:13`).

## 8. Anchors, identity links, season labels, components

**Anchors (Classic DOM ids; the fixture `anchors`).** `club-records` (clubs, `clubs/page.tsx:76`), `players` (club `:172`, players `:163`), `matches`
(match search `:163`), `match-log` (player `:300`), `seasons` (seasons `:81`), `results` (season `:215`), `venues` (venues `:65`). The
`ladder-<conference>` and `leading-goalkickers` panels carry no DOM id in Classic.

**Design anchors (P6-I-7).** `ReorderableSections` ids are storage keys, not DOM ids; a design keeps Classic's default order (no reader
reordering) and adds them as anchors (`fixture.p6.designAnchors`): club `season-by-season`, `players`; match `team-sheet-<teamCode>`,
`scoring-progression`; player `career-totals`, `playing-record`, `season-by-season`, `match-log`; season `ladder` (or `ladder-<conference>`),
`results`, `leading-goalkickers`.

**Identity links (only the AFLW helpers; no AFL helper).** `aflwPlayerPath`, `aflwClubPath`, `aflwSeasonPath`, `aflwMatchPath`
(`src/lib/format.ts:289-303`, `encodeURIComponent`) on every row Classic links; the venue link is `/aflw/match-search?venue=<slug>`
(`venues/page.tsx:102`); the home sort link `/aflw/players?sort=<category>` (`page.tsx:163`); the `/` AFL card is Classic's own
(`page.tsx:196`). Compared per row (`expectP4Links`). The rendered check `expectNoAflLeak` fails on any design href under `/players`,
`/clubs`, `/seasons`, `/matches`, `/venues`, `/coaches`, `/records`, `/awards`, `/brownlow`, `/draft` that Classic's same instance lacks,
and on any men's token (Brownlow, Coleman, Draft, VFL, Hall of Fame, Rising Star) Classic lacks. `/about` mentions Brownlow, so it is allowed there.

**Season labels (`season_key`).** The label is the season's own `displayLabel` / `seasonLabel` (`2017`, `Season Six`, `Season Seven`, `2026`),
never the calendar year; two seasons share 2022. Fixtures: `1`=2017, `3`=2019, `4`=2020, `6`=Season Six, `7`=Season Seven, `11`=2026
(in progress), `12`=2027 (no fixtures). Every label Classic prints, and each declared `p6.seasonLabels`, must be in the design's text.

| Component | Reused by Classic on |
|---|---|
| `SearchBox` (`scope="aflw"`) | `/aflw` (`page.tsx:218`) |
| `TableFilters` + `FilterErrors` | clubs, club players, match search, players, player match log, seasons, season results, venues |
| `Pagination` | match search, players, player match log |
| `CollapsibleTable` | every table panel (`id` only where listed in the anchors paragraph) |
| `Breadcrumbs` (+ JSON-LD, first crumb `AFLDB`) | club, match, player, season, `/about`; the six index pages use a hand-written `nav.breadcrumbs`, no JSON-LD |

## 9. Findings and open points

- F-S1b-01 (LOW, decision): premier column kind, section 2.
- F-S1b-02 (LOW): a null `homeClubName` / `awayClubName` prints the string `null` where Classic uses a template literal
  (`matches/[key]/page.tsx:93,228`, team-sheet panel label and title `:103,107`) and empty text in JSX. The match fixtures keep home and away names
  non-null for that reason; the null name is proved on the ladder, scoring event, search result and player season rows. A design that
  mirrors the template literal reproduces the defect; flag it to the owner rather than fix it in a design.
- The P6 stub contract (one `h1`, page id, JSON-LD) in `design stub contract` depends on S1a's page branches, which are in place.
