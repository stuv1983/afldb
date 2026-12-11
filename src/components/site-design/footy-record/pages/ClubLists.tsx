// components | Footy Record club hub plain lists and notices
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import { clubPath, formatNumber, formatSpan, isLinked, playerPath } from '@/lib/format';

import { FrPlain, sortedBy } from './fr-p3-parts';

/**
 * Classic's three lineage and merger notices, in Classic's words, from the page's own `lineage` and `relations`
 * rows (never inferred from a name or a year): the era sentence, one sentence per merger or fold, and the club note.
 */
export function FrClubNotices({
  club,
  hasLineage,
  otherEras,
  isContinuing,
  clubRecordName,
  eraTotals,
  relations,
}: Pick<ClubHubDesignProps, 'club' | 'hasLineage' | 'otherEras' | 'isContinuing' | 'clubRecordName' | 'eraTotals' | 'relations'>) {
  return (
    <>
      {club.notes && <p className="ds-fr-notice">{club.notes}</p>}

      {hasLineage && (
        <p className="ds-fr-notice">
          {club.name} is one era of a club that has also played as{' '}
          {otherEras.map((l, i, arr) => (
            <span key={l.id}>
              <Link href={clubPath(l.slug)}>{l.name}</Link>
              {' '}({formatSpan(l.firstSeason, l.lastSeason, false)})
              {i < arr.length - 1 ? ', ' : ''}
            </span>
          ))}
          . A rename carries the club’s record forward, so the totals below are
          the whole {clubRecordName} record
          {isContinuing ? '' : (
            <>
              {' '}— of which the {club.name} era was{' '}
              {formatNumber(eraTotals.seasons)} seasons,{' '}
              {formatNumber(eraTotals.played)} matches and{' '}
              {formatNumber(eraTotals.premierships)}{' '}
              {eraTotals.premierships === 1 ? 'premiership' : 'premierships'}
            </>
          )}.
        </p>
      )}

      {relations.map((r) => (
        <p className="ds-fr-notice" key={`${r.relation}-${r.direction}-${r.slug ?? 'none'}`}>
          {r.relation === 'folded' ? (
            <>
              {club.name} left the competition after {(r.effectiveSeason ?? 1) - 1}.
            </>
          ) : r.direction === 'from' ? (
            <>
              {club.name} combined with another club to form{' '}
              <Link href={clubPath(r.slug!)}>{r.name}</Link> in {r.effectiveSeason}.
              The two clubs&rsquo; records are kept separate: nothing on this page is
              counted towards {r.name}.
            </>
          ) : (
            <>
              <Link href={clubPath(r.slug!)}>{r.name}</Link> combined into {club.name}{' '}
              in {r.effectiveSeason}. Its earlier seasons are recorded against{' '}
              {r.name}, not here.
            </>
          )}
        </p>
      ))}
    </>
  );
}

type Honour = ClubHubDesignProps['honours'][number];
type BestAndFairest = ClubHubDesignProps['bestAndFairest'][number];
type Captain = ClubHubDesignProps['captains'][number];

/** National honours, newest first (Classic's default sort). A name is linked only for a linked player. */
export function FrHonoursList({
  rows,
  hasLineage,
  clubRecordName,
  caption,
}: {
  rows: Honour[];
  hasLineage: boolean;
  clubRecordName: string;
  caption: string;
}) {
  return (
    <FrPlain ariaLabel="National honours" caption={caption}>
      <thead>
        <tr>
          <th scope="col">Year</th>
          <th scope="col">Player</th>
          <th scope="col">Honour</th>
        </tr>
      </thead>
      <tbody>
        {sortedBy(rows, (h) => h.season ?? 0, 'number', 'desc').map((h) => (
          <tr key={h.id}>
            <td>{h.season ?? '—'}</td>
            <td>
              {h.playerId && h.playerSlug && isLinked(h.linkStatus) ? (
                <Link href={playerPath(h.playerSlug, h.playerId)}>{h.playerName}</Link>
              ) : (
                h.playerName
              )}
              {hasLineage && h.identityName && h.identityName !== clubRecordName && (
                <span className="ds-fr-muted"> · {h.identityName}</span>
              )}
            </td>
            <td>{h.awardName}</td>
          </tr>
        ))}
      </tbody>
    </FrPlain>
  );
}

/** The club's best and fairest winners, newest season first. */
export function FrBestAndFairestList({ rows }: { rows: BestAndFairest[] }) {
  return (
    <FrPlain ariaLabel="Best and fairest winners">
      <thead>
        <tr>
          <th scope="col">Season</th>
          <th scope="col">Player</th>
        </tr>
      </thead>
      <tbody>
        {sortedBy(rows, (b) => b.season ?? 0, 'number', 'desc').map((b) => (
          <tr key={`${b.season}-${b.playerName}`}>
            <td>{b.season ?? '—'}</td>
            <td>
              {b.playerId && isLinked(b.linkStatus) ? (
                <Link href={playerPath(b.playerSlug!, b.playerId)}>{b.playerName}</Link>
              ) : (
                b.playerName
              )}
              {!isLinked(b.linkStatus) && <UnmatchedPlayer targetTable="award_winners" targetId={b.id} />}
            </td>
          </tr>
        ))}
      </tbody>
    </FrPlain>
  );
}

/** Captains, newest season first; a Played-as column only for a club with a lineage. */
export function FrCaptainsList({ rows, hasLineage }: { rows: Captain[]; hasLineage: boolean }) {
  return (
    <FrPlain ariaLabel="Captains">
      <thead>
        <tr>
          <th scope="col">Season</th>
          <th scope="col">Captain</th>
          {hasLineage && <th scope="col">Played as</th>}
        </tr>
      </thead>
      <tbody>
        {sortedBy(rows, (c) => c.season, 'number', 'desc').map((c) => (
          <tr key={c.id}>
            <td>{c.season}</td>
            <td>
              {c.playerId && isLinked(c.linkStatus) ? (
                <Link href={playerPath(c.playerSlug!, c.playerId)}>{c.playerName}</Link>
              ) : (
                c.playerName
              )}
              {!isLinked(c.linkStatus) && <UnmatchedPlayer targetTable="captaincies" targetId={c.id} />}
            </td>
            {hasLineage && <td className="ds-fr-muted">{c.identityName}</td>}
          </tr>
        ))}
      </tbody>
    </FrPlain>
  );
}
