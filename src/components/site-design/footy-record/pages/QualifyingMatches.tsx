// components | footy-record QualifyingMatches presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { QualifyingMatchesDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { NlTeamMatchRow } from '@/search/nl/answer-types';
import { clubPath, formatDate, formatNumber, formatRoundShort, matchPath } from '@/lib/format';

import { FrEmpty, FrP4Masthead } from './fr-p4-parts';
import { FrP5Section, FrP5Table } from './fr-p5-parts';

const COLUMNS: DsColumn<NlTeamMatchRow>[] = [
  { key: 'club', label: 'Club', kind: 'text', render: (r) => <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link> },
  {
    key: 'opponent',
    label: 'Opponent',
    kind: 'text',
    render: (r) => <Link href={clubPath(r.opponentSlug)}>{r.opponentName}</Link>,
  },
  { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (r) => `${r.clubScore}–${r.opponentScore}` },
  {
    key: 'match',
    label: 'Match',
    kind: 'text',
    render: (r) => (
      <>
        <Link href={matchPath(r.matchId)}>
          {r.season} {formatRoundShort(r.roundType, r.roundNumber)}
        </Link>{' '}
        <span className="ds-fr-p5-date">{formatDate(r.matchDate)}</span>
      </>
    ),
  },
];

/**
 * `/search/qualifying-matches` in Footy Record (AFLDB-ISSUE-388 P5): the list of games behind a count the search
 * answered with, set as a plain ruled table. Every cell is text (Classic prints the score as it is, a `0–0` kept, and
 * a missing date through `formatDate`), so the table carries no statistic hook and no `n/r` key. The empty state has no
 * `h1`, as Classic's has none: the frame and the one empty block.
 */
export function FootyRecordQualifyingMatches({ rows, total, truncated, title }: QualifyingMatchesDesignProps) {
  if (rows.length === 0) {
    return (
      <div className="ds-page ds-fr-p5-page" data-ds-page="search-qualifying-matches">
        <FrEmpty title="No qualifying matches">No matches match the requested criteria.</FrEmpty>
      </div>
    );
  }

  return (
    <div className="ds-page ds-fr-p5-page" data-ds-page="search-qualifying-matches">
      <FrP4Masthead kicker="Behind the count" title="Qualifying Matches">
        <p className="ds-fr-lede">The games that make up the answer you were given.</p>
      </FrP4Masthead>

      <FrP5Section title={title} count={`${formatNumber(total)} total`}>
        <FrP5Table
          id="matches"
          ariaLabel={title}
          columns={COLUMNS}
          rows={rows}
          rowKey={(r) => `${r.matchId}-${r.clubSlug}`}
          pin={1}
        />
        {truncated && (
          <p className="ds-fr-section-note">
            Showing the {formatNumber(rows.length)} most recent of {formatNumber(total)} qualifying games.
          </p>
        )}
      </FrP5Section>
    </div>
  );
}
