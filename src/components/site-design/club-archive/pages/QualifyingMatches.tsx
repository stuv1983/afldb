// components | club-archive QualifyingMatches presentation: the games behind an NL count
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { P4Table } from '@/components/site-design/club-archive/pages/p4-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { Line, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { QualifyingMatchesDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { NlTeamMatchRow } from '@/search/nl/answer-types';
import { clubPath, formatDate, formatNumber, formatRoundShort, matchPath } from '@/lib/format';

const COLUMNS: DsColumn<NlTeamMatchRow>[] = [
  textCol('club', 'Club', (r) => <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link>, { rowHeader: true }),
  textCol('opponent', 'Opponent', (r) => <Link href={clubPath(r.opponentSlug)}>{r.opponentName}</Link>),
  textCol('score', 'Score', (r) => <span className="ds-ca-score">{r.clubScore}–{r.opponentScore}</span>, { align: 'end' }),
  textCol('match', 'Match', (r) => (
    <>
      <Link href={matchPath(r.matchId)}>{r.season} {formatRoundShort(r.roundType, r.roundNumber)}</Link>
      {' '}
      <span className="ds-ca-muted">{formatDate(r.matchDate)}</span>
    </>
  )),
];

/**
 * `/search/qualifying-matches` in Club Archive (AFLDB-ISSUE-388 P5). Classic renders no `Breadcrumbs`, so the root
 * carries `data-ds-shell-trail`. The empty state is Classic's block alone, with NO `h1` (Classic prints none). The
 * table's title, count note and truncation sentence are Classic's. Every cell is text (a score kept as `H–A` text, the
 * match cell the season, round and date), so the table has no statistic cell and no glyph key.
 */
export function ClubArchiveQualifyingMatches({ rows, total, truncated, title }: QualifyingMatchesDesignProps) {
  if (rows.length === 0) {
    return (
      <div className="ds-page" data-ds-page="search-qualifying-matches" data-ds-shell-trail="">
        <EmptyState title="No qualifying matches">No matches match the requested criteria.</EmptyState>
      </div>
    );
  }
  return (
    <div className="ds-page" data-ds-page="search-qualifying-matches" data-ds-shell-trail="">
      <CaPageHead kicker="Enquiry · The games behind a count" title="Qualifying Matches" />

      <CaSection id="qualifying-games" title={title} note={`${formatNumber(total)} total`}>
        <P4Table
          id="matches"
          ariaLabel={title}
          rows={rows}
          rowKey={(r) => `${r.matchId}-${r.clubSlug}`}
          columns={COLUMNS}
        />
        {truncated && (
          <Line>Showing the {formatNumber(rows.length)} most recent of {formatNumber(total)} qualifying games.</Line>
        )}
      </CaSection>
    </div>
  );
}
