// components | Stats Desk player profile sections: career strip, biography, draft, clubs, Brownlow
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { PlayerBrownlowRow, PlayerProfileDesignProps } from '@/components/site-design/pages/types';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { SdClubLink, SdPlainTable } from '@/components/site-design/stats-desk/pages/sd-parts';
import {
  clubPath,
  formatDate,
  formatNumber,
  formatSpan,
} from '@/lib/format';
import { draftEventLabel, draftYearViewPath } from '@/lib/draft-categories';

type Player = PlayerProfileDesignProps['player'];

/**
 * The career strip under the page head. Games, goals, finals and premierships are always recorded counts;
 * career disposals is a statistic (`StatValue`, hook `data-ds-col="disposals"`); the career Brownlow total keeps
 * Classic's `formatNumber` as plain text (hook `data-ds-col="brownlowVotes"`).
 */
export function CareerStrip({ player, partialDisposals }: { player: Player; partialDisposals: boolean }) {
  return (
    <div className="ds-strip" data-ds-table="career">
      <div className="ds-strip-row" data-ds-row="career">
        <dl className="ds-stat">
          <dt>Games</dt>
          <dd>{formatNumber(player.games)}</dd>
        </dl>
        <dl className="ds-stat">
          <dt>Goals</dt>
          <dd>{formatNumber(player.goals)}</dd>
        </dl>
        <dl className="ds-stat">
          <dt>Brownlow votes</dt>
          <dd data-ds-col="brownlowVotes" data-ds-kind="brownlow">{formatNumber(player.brownlowVotes)}</dd>
          {player.brownlowMedals > 0 && <dd className="ds-stat-note">{player.brownlowMedals}× medallist</dd>}
        </dl>
        <dl className="ds-stat">
          <dt>Finals</dt>
          <dd>{formatNumber(player.finals)}</dd>
        </dl>
        <dl className="ds-stat">
          <dt>Premierships</dt>
          <dd>{formatNumber(player.premierships)}</dd>
        </dl>
        <dl className="ds-stat">
          <dt>Disposals</dt>
          <dd data-ds-col="disposals" data-ds-kind="stat">
            <StatValue value={player.disposals} glyph="nr" />
          </dd>
          {partialDisposals && (
            <dd className="ds-stat-note">in {formatNumber(player.disposalsRecordedGames)} recorded games</dd>
          )}
        </dl>
      </div>
    </div>
  );
}

const fact = (label: string, value: React.ReactNode, wide = false) => (
  <div className={wide ? 'ds-fact ds-fact-wide' : 'ds-fact'}>
    <dt>{label}</dt>
    <dd>{value}</dd>
  </div>
);

const notRecordedText = <span className="ds-nr-text">Not recorded</span>;

/** Career & Biography: identity facts first, then the career record. Absences of non-statistics keep Classic's words. */
export function Biography({ player }: { player: Player }) {
  return (
    <div data-ds-table="career">
      <dl className="ds-facts" data-ds-row="career">
        {fact(
          'Date of birth',
          <>
            {player.dob ? <span>{formatDate(player.dob)}</span> : notRecordedText}
            {player.dobDisputed && (
              <>
                {' '}
                <span className="ds-tag ds-tag-warn">Disputed</span>
                <span className="ds-fact-note">
                  Sources disagree on this date. The existing value is shown pending review.
                </span>
              </>
            )}
          </>,
          true,
        )}
        {player.heightCm || player.weightKg ? (
          <>
            {fact('Height', player.heightCm ? `${player.heightCm} cm` : notRecordedText)}
            {fact('Weight', player.weightKg ? `${player.weightKg} kg` : notRecordedText)}
          </>
        ) : null}
        {fact('Debut', formatDate(player.debutDate))}
        {fact('Last match', formatDate(player.lastMatchDate))}
        {fact('Record', `${player.wins}W – ${player.losses}L – ${player.draws}D`)}
        {fact('Seasons', player.seasonsPlayed)}
        {fact('Clubs', player.clubsPlayed)}
        {fact(
          'Best game (goals)',
          <span data-ds-col="bestGoalsGame" data-ds-kind="stat">
            <StatValue value={player.bestGoalsGame} glyph="nr" />
          </span>,
        )}
        {fact(
          'Best game (disposals)',
          <span data-ds-col="bestDisposalsGame" data-ds-kind="stat">
            <StatValue value={player.bestDisposalsGame} glyph="nr" />
          </span>,
        )}
        {player.notes && fact('Notes', player.notes, true)}
      </dl>
      <NotRecordedKey glyph="nr" />
    </div>
  );
}

/** Draft & recruitment: every history row, the Selection cell linking to its draft year view (Classic's text). */
export function DraftHistory({
  rows,
  notes,
}: {
  rows: PlayerProfileDesignProps['draftHistory'];
  notes: PlayerProfileDesignProps['draftNotes'];
}) {
  return (
    <SdPlainTable
      ariaLabel="Draft and recruitment"
      head={
        <>
          <th scope="col">Year</th>
          <th scope="col">Selection</th>
          <th scope="col">Drafted to</th>
          <th scope="col">Recruited from</th>
          <th scope="col" data-ds-align="end">Draft age</th>
          <th scope="col">Notes / Details</th>
        </>
      }
      footer={<NotRecordedKey glyph="nr" />}
    >
      {[...rows].sort((a, b) => b.draftYear - a.draftYear).map((d) => (
        <tr key={d.id}>
          <td data-ds-align="end">{d.draftYear}</td>
          <td>
            <Link href={draftYearViewPath(d.draftYear, d.draftKind)}>{draftEventLabel(d)}</Link>
          </td>
          <td>{d.clubSlug ? <SdClubLink slug={d.clubSlug} name={d.clubName} /> : (d.clubName ?? '—')}</td>
          <td className="ds-muted">{d.originClub ?? '—'}</td>
          <td data-ds-align="end"><StatValue value={d.draftAge} glyph="nr" /></td>
          <td className="ds-muted">{notes[d.id] || '—'}</td>
        </tr>
      ))}
    </SdPlainTable>
  );
}

/** Clubs (shown only when the player has more than one): club, span, games and goals. */
export function ClubStints({ clubs }: { clubs: PlayerProfileDesignProps['clubs'] }) {
  return (
    <SdPlainTable
      ariaLabel="Clubs"
      head={
        <>
          <th scope="col">Club</th>
          <th scope="col" data-ds-align="end">Seasons</th>
          <th scope="col" data-ds-align="end">Games</th>
          <th scope="col" data-ds-align="end">Goals</th>
        </>
      }
    >
      {[...clubs].sort((a, b) => b.firstSeason - a.firstSeason).map((c) => (
        <tr key={c.clubId}>
          <td><Link href={clubPath(c.clubSlug)}>{c.clubName}</Link></td>
          <td data-ds-align="end">{formatSpan(c.firstSeason, c.lastSeason)}</td>
          <td data-ds-align="end">{formatNumber(c.games)}</td>
          <td data-ds-align="end">{formatNumber(c.goals)}</td>
        </tr>
      ))}
    </SdPlainTable>
  );
}

/** Brownlow Medal: season totals from the official count; Classic's cells and words. */
export function BrownlowTable({ rows }: { rows: PlayerBrownlowRow[] }) {
  return (
    <SdPlainTable
      ariaLabel="Brownlow Medal by season"
      head={
        <>
          <th scope="col">Season</th>
          <th scope="col" data-ds-align="end">Votes</th>
          <th scope="col" data-ds-align="end">Rank</th>
          <th scope="col">Result</th>
        </>
      }
    >
      {[...rows].sort((a, b) => b.season - a.season).map((b) => (
        <tr key={b.season}>
          <td><Link href={`/brownlow/${b.season}`}>{b.season}</Link></td>
          <td data-ds-align="end">{b.votes}</td>
          <td data-ds-align="end">{b.voteRank ?? '—'}</td>
          <td>
            {b.isWinner && <strong>Winner</strong>}
            {b.isIneligible && <span className="ds-tag ds-tag-warn">Ineligible</span>}
          </td>
        </tr>
      ))}
    </SdPlainTable>
  );
}
