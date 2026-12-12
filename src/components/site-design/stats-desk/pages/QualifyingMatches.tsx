// components | stats-desk QualifyingMatches presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { QualifyingMatchesDesignProps } from '@/components/site-design/pages/types-p5';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { P5Section, P5Table, P5TextTd, P5Th } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import { clubPath, formatDate, formatNumber, formatRoundShort, matchPath } from '@/lib/format';

/**
 * `/search/qualifying-matches` in Stats Desk (AFLDB-ISSUE-388 P5). The empty state prints Classic's block and no `h1`
 * (Classic has none there). Otherwise: the `h1`, then the games as one hooked table (club, opponent, score, match),
 * Classic's rows in Classic's order, every cell text (the score is a 0 or more integer pair kept as written, so it is
 * text, never a statistic), and Classic's truncation note under it.
 */
export function StatsDeskQualifyingMatches({ rows, total, truncated, title }: QualifyingMatchesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="search-qualifying-matches">
      {rows.length === 0 ? (
        <SdEmpty title="No qualifying matches">No matches match the requested criteria.</SdEmpty>
      ) : (
        <>
          <SdHead title="Qualifying Matches" />
          <div className="ds-board">
            <P5Section title={title} note={`${formatNumber(total)} total`}>
              <P5Table
                tableName="matches"
                ariaLabel={title}
                stats={false}
                head={<><P5Th>Club</P5Th><P5Th>Opponent</P5Th><P5Th end>Score</P5Th><P5Th>Match</P5Th></>}
              >
                {rows.map((r) => (
                  <tr key={`${r.matchId}-${r.clubSlug}`} data-ds-row={`${r.matchId}-${r.clubSlug}`}>
                    <P5TextTd col="club" rowHeader><Link href={clubPath(r.clubSlug)}>{r.clubName}</Link></P5TextTd>
                    <P5TextTd col="opponent"><Link href={clubPath(r.opponentSlug)}>{r.opponentName}</Link></P5TextTd>
                    <P5TextTd col="score" end>{r.clubScore}–{r.opponentScore}</P5TextTd>
                    <P5TextTd col="match">
                      <Link href={matchPath(r.matchId)}>
                        {r.season} {formatRoundShort(r.roundType, r.roundNumber)}
                      </Link>
                      {' '}
                      <span className="ds-muted">{formatDate(r.matchDate)}</span>
                    </P5TextTd>
                  </tr>
                ))}
              </P5Table>
              {truncated && (
                <p className="ds-section-note">
                  Showing the {formatNumber(rows.length)} most recent of {formatNumber(total)} qualifying games.
                </p>
              )}
            </P5Section>
          </div>
        </>
      )}
    </div>
  );
}
