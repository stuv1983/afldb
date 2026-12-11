// components | footy-record AwardSeason presentation: one season of an award
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AwardSeasonDesignProps } from '@/components/site-design/pages/types-p4';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import { awardPath, awardSeasonPath, clubPath, isLinked, playerPath, seasonPath, shouldShowUnmatched } from '@/lib/format';

import { FrBlank, FrFold, sortedBy } from './fr-p3-parts';
import { FrHook, FrLedger, FrName, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Member = AwardSeasonDesignProps['members'][number];
type Nomination = AwardSeasonDesignProps['nominations'][number];

/** A club cell: linked when AFLDB resolved the club, else the source's raw club or the plain mark. */
const clubCell = (slug: string | null, name: string | null, raw?: string | null) =>
  slug ? <Link href={clubPath(slug)}>{name}</Link> : raw === undefined ? <FrBlank /> : <span className="ds-fr-muted">{raw ?? '—'}</span>;

/** The nominations table's columns: the statistic columns are exactly the page's `shownStats`, never recomputed. */
function nominationColumns(shownStats: AwardSeasonDesignProps['shownStats']): FrLedgerColumn<Nomination>[] {
  return [
    { key: 'round', label: 'Round', abbr: 'Rd', kind: 'text', align: 'end', render: (n) => n.roundNumber ?? '—' },
    {
      kind: 'composite',
      key: 'player',
      label: 'Player',
      render: (n) => (
        <>
          <FrHook col="player" kind="text">
            {n.playerId && isLinked(n.linkStatus) ? <Link href={playerPath(n.playerSlug!, n.playerId)}>{n.playerName}</Link> : n.playerName}
          </FrHook>
          {shouldShowUnmatched({ linkStatus: n.linkStatus, clubName: n.clubName }) && (
            <UnmatchedPlayer targetTable="award_nominations" targetId={n.id} />
          )}{' '}
          <FrHook col="status" kind="text">
            {n.isWinner && <span className="ds-fr-flag">Winner</span>}
            {n.isIneligible && (
              <span className="ds-fr-flag ds-fr-flag-warn" title={n.ineligibleReason ?? undefined}>
                Ineligible
              </span>
            )}
          </FrHook>
        </>
      ),
    },
    { key: 'club', label: 'Club', kind: 'text', render: (n) => clubCell(n.clubSlug, n.clubName) },
    { key: 'opponent', label: 'Opponent', kind: 'text', render: (n) => clubCell(n.opponentSlug, n.opponentName) },
    ...shownStats.map(
      (s): FrLedgerColumn<Nomination> => ({
        key: s.key,
        label: s.key.charAt(0).toUpperCase() + s.key.slice(1),
        abbr: s.label,
        kind: 'stat',
        // A null stat line, or a statistic the nomination never recorded, is not recorded (never 0).
        value: (n) => n.statLine?.[s.key] ?? null,
      }),
    ),
  ];
}

function memberColumns(members: Member[]): FrLedgerColumn<Member>[] {
  const columns: FrLedgerColumn<Member>[] = [];
  if (members.some((m) => m.position)) {
    columns.push({ key: 'position', label: 'Position', kind: 'text', render: (m) => m.position ?? <FrBlank /> });
  }
  columns.push(
    {
      kind: 'composite',
      key: 'player',
      label: 'Player',
      render: (m) => (
        <>
          <FrHook col="player" kind="text">
            <FrName
              name={m.playerName}
              slug={m.playerId && isLinked(m.linkStatus) ? m.playerSlug : null}
              playerId={m.playerId && isLinked(m.linkStatus) ? m.playerId : null}
            />
          </FrHook>{' '}
          <FrHook col="roles" kind="text" className="ds-fr-muted">
            {m.isCaptain && '(c)'}
            {m.isCaptain && m.isViceCaptain && ' '}
            {m.isViceCaptain && '(vc)'}
          </FrHook>
          {shouldShowUnmatched({ linkStatus: m.linkStatus, clubName: m.clubNameRaw ?? m.clubName, clubId: m.clubId }) && (
            <UnmatchedPlayer targetTable="award_winners" targetId={m.id} />
          )}
        </>
      ),
    },
    { key: 'club', label: 'Club', kind: 'text', render: (m) => clubCell(m.clubSlug, m.clubName, m.clubNameRaw) },
  );
  if (members.some((m) => m.note)) {
    columns.push({ key: 'note', label: 'Note', kind: 'text', render: (m) => m.note ?? '' });
  }
  return columns;
}

/**
 * `/awards/[slug]/[season]` in Footy Record (AFLDB-ISSUE-388 P4): one season of an award. The winner (or the team) is a
 * ruled table in the query's order; a Rising Star season adds the round-by-round nominations with only the statistic
 * columns the page chose to show, a statistic never recorded printing `n/r` and a recorded 0 printing 0. The older and
 * newer season links keep Classic's order and their absent ends. The nominations note names the glyph, never "dash".
 */
export function FootyRecordAwardSeason({
  award,
  year,
  members,
  nominations,
  shownStats,
  older,
  newer,
  breadcrumbs,
}: AwardSeasonDesignProps) {
  const memberLabel = award.category === 'honour_team' ? 'The team' : 'Winner';
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="award-season">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker={award.name} title={`${year} ${award.name}`}>
        <p className="ds-fr-lede">
          <Link href={seasonPath(year)}>The {year} season</Link>
        </p>
      </FrP4Masthead>

      <div className="ds-fr-rb-pager-block" data-ds-table="pager">
        <nav className="ds-fr-rb-pager" aria-label="Seasons" data-ds-row="seasons">
          {older ? <Link href={awardSeasonPath(award.slug, older)}>← {older}</Link> : <span className="ds-fr-muted">←</span>}
          <Link href={awardPath(award.slug)}>All seasons</Link>
          {newer ? <Link href={awardSeasonPath(award.slug, newer)}>{newer} →</Link> : <span className="ds-fr-muted">→</span>}
        </nav>
      </div>

      {members.length > 0 && (
        <section className="ds-fr-section">
          <FrFold title={memberLabel}>
            <FrLedger
              id="members"
              columns={memberColumns(members)}
              rows={members}
              rowKey={(m) => m.id}
              ariaLabel={`${year} ${award.name}: ${memberLabel.toLowerCase()}`}
            />
          </FrFold>
        </section>
      )}

      {nominations.length > 0 && (
        <section className="ds-fr-section">
          <p className="ds-fr-section-note">
            The nominee’s figures are from the match that earned the nomination. The n/r mark means the statistic was not
            collected that season, not that none was recorded.
          </p>
          <FrFold title="Round-by-round nominations">
            <FrLedger
              id="nominations"
              columns={nominationColumns(shownStats)}
              rows={sortedBy(nominations, (n) => n.roundNumber ?? 999, 'number', 'asc')}
              rowKey={(n) => n.id}
              ariaLabel={`${year} ${award.name}: round-by-round nominations`}
              pin={2}
            />
          </FrFold>
        </section>
      )}
    </div>
  );
}
