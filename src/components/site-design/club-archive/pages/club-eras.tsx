// components | Club Archive club hub eras: season rows grouped by identity, never by year range
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import { SeasonCards } from '@/components/site-design/primitives/SeasonCards';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { ClubLineageRow, ClubSeasonRow } from '@/db/queries/clubs';
import { clubPath, formatDate, formatPercentage, formatSpan, seasonPath } from '@/lib/format';

/** One era of the club: an identity (a club row) with the season rows the page loaded for it, possibly none. */
export type Era = {
  slug: string;
  name: string;
  firstSeason: number | null;
  lastSeason: number | null;
  isSelf: boolean;
  seasons: ClubSeasonRow[];
};

/**
 * The eras of a club page. The page's own `lineage` rows say which identities exist (a rename carries the record
 * forward); each season row belongs to the era named by ITS `identitySlug`, never by where its year falls, so
 * Kangaroos 1999-2007 stays apart from North Melbourne although it lies inside North Melbourne's years. A season
 * row whose identity is not in `lineage` makes an era of its own from the row's own name. Eras are ordered by their
 * newest season (loaded rows first, else the identity's last season; no last season means still going), newest
 * first, so a club whose eras do not overlap lists its seasons newest first across the blocks.
 */
export function buildEras(lineage: ClubLineageRow[], seasons: ClubSeasonRow[]): Era[] {
  const ordered = openingOrder(seasons, (s) => s.season, 'number', 'desc');
  const eras = new Map<string, Era>();
  for (const l of lineage) {
    eras.set(l.slug, { slug: l.slug, name: l.name, firstSeason: l.firstSeason, lastSeason: l.lastSeason, isSelf: l.isSelf, seasons: [] });
  }
  for (const s of ordered) {
    const era = eras.get(s.identitySlug)
      ?? { slug: s.identitySlug, name: s.identityName, firstSeason: null, lastSeason: null, isSelf: false, seasons: [] };
    era.seasons.push(s);
    eras.set(s.identitySlug, era);
  }
  const newest = (e: Era): number => e.seasons[0]?.season ?? e.lastSeason ?? Number.MAX_SAFE_INTEGER;
  return openingOrder([...eras.values()], newest, 'number', 'desc');
}

/** Classic's season history columns. `percentage` is a string or null, tested on the source before formatting. */
const seasonColumns: DsColumn<ClubSeasonRow>[] = [
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    rowHeader: true,
    render: (s) => <Link href={seasonPath(s.season)}>{s.season}</Link>,
  },
  { key: 'played', label: 'Played', abbr: 'P', kind: 'stat', value: (s) => s.played },
  { key: 'wins', label: 'Won', abbr: 'W', kind: 'stat', value: (s) => s.wins },
  { key: 'losses', label: 'Lost', abbr: 'L', kind: 'stat', value: (s) => s.losses },
  { key: 'draws', label: 'Drawn', abbr: 'D', kind: 'stat', value: (s) => s.draws },
  { key: 'pointsFor', label: 'Points for', abbr: 'For', kind: 'stat', value: (s) => s.pointsFor },
  { key: 'pointsAgainst', label: 'Points against', abbr: 'Agst', kind: 'stat', value: (s) => s.pointsAgainst },
  { key: 'percentage', label: 'Percentage', abbr: '%', kind: 'stat', source: (s) => s.percentage, format: formatPercentage },
  { key: 'ladderRank', label: 'Position', abbr: 'Pos', kind: 'stat', value: (s) => s.ladderRank },
  {
    key: 'result',
    label: 'Result',
    kind: 'text',
    render: (s) => (s.seasonStatus === 'in_progress' ? (
      <span className="ds-ca-badge" title={s.dataThroughDate ? `Provisional, as at ${formatDate(s.dataThroughDate)}` : undefined}>
        In progress
      </span>
    ) : (
      <>
        {s.isPremier && <strong>Premiers</strong>}
        {s.woodenSpoon && <span className="ds-ca-badge">Wooden spoon</span>}
      </>
    )),
  },
];

/**
 * One era's season history (V-CA-05): `SeasonCards`, as on `/seasons`: the table at 900px and above, one card per
 * season below (one media query in the design CSS). Both variants carry the parity hooks under one
 * `data-ds-table="season-history"` wrapper, each under its own `data-ds-variant`, so the visible variant at any width
 * holds every season row once (the era check counts each row once per era).
 */
function SeasonHistory({ era }: { era: Era }) {
  return (
    <div data-ds-table="season-history">
      <SeasonCards
        id={`ca-era-${era.slug}-history`}
        columns={seasonColumns}
        rows={era.seasons}
        rowKey={(s) => s.season}
        ariaLabel={`${era.name} season history`}
        glyph="not-rec"
      />
    </div>
  );
}

/**
 * One era block (`data-ds-era="<identitySlug>"`): the identity's name and years, then ITS season rows only. An era
 * with no loaded rows (the other identity on a historical page, a merger predecessor) shows its name, years and a
 * link, and no figure. Only seasons sit in an era; every lineage-wide figure lives in the whole club block.
 */
export function EraBlock({ era }: { era: Era }) {
  const years = formatSpan(era.firstSeason, era.lastSeason, era.lastSeason === null && era.firstSeason !== null);
  return (
    <article className="ds-ca-era-block" data-ds-era={era.slug} aria-labelledby={`ca-era-${era.slug}`}>
      <header className="ds-ca-era-head">
        <h3 id={`ca-era-${era.slug}`}>
          {/* Classic links a season row's "Played as" identity unless it is this page's own (P3-F3). */}
          {era.isSelf ? era.name : <Link href={clubPath(era.slug)} data-ds-era-link="">{era.name}</Link>}
        </h3>
        {era.firstSeason === null ? null : <span className="ds-ca-era-years">{years}</span>}
        {era.isSelf ? <span className="ds-ca-badge">This page</span> : null}
      </header>
      {era.seasons.length > 0 ? (
        <SeasonHistory era={era} />
      ) : era.isSelf ? (
        <p className="ds-ca-muted">No seasons are on record for this era.</p>
      ) : (
        <p className="ds-ca-era-link">
          <Link href={clubPath(era.slug)}>See the {era.name} record →</Link>
        </p>
      )}
    </article>
  );
}
