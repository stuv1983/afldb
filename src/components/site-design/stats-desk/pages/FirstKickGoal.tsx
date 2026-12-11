// components | Stats Desk first-kick-goal presentation: summary strip with milestones, then three boards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { FirstKickGoalDesignProps } from '@/components/site-design/pages/types-p4';
import { RoundLabel } from '@/components/site-design/primitives/RoundLabel';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import {
  SdAbout,
  SdFigureItem,
  SdFigureStrip,
  SdHead,
  SdPlayerLink,
} from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { KickClubTable, KickDecadeTable, KickPlayersTable } from '@/components/site-design/stats-desk/pages/sd-p4-kick';
import { clubPath, formatNumber, matchPath, seasonPath } from '@/lib/format';

type Highlight = FirstKickGoalDesignProps['highlights']['earliest'];

/**
 * An earliest or most-recent milestone: the season (linked, else the summary's season, else Classic's dash) and, beneath
 * it, the player and the round. The round goes through `RoundLabel` with the match link, so the label and the AFLDB
 * Round aside equal Classic's (E4).
 */
function Milestone({ row, label, highlight, fallback }: { row: string; label: string; highlight: Highlight; fallback: number | null }) {
  return (
    <dl className="ds-stat" data-ds-row={row}>
      <dt>{label}</dt>
      <dd data-ds-col="season" data-ds-kind="text">
        {highlight ? <Link href={seasonPath(highlight.season)}>{highlight.season}</Link> : (fallback ?? '—')}
      </dd>
      {highlight && (
        <dd className="ds-stat-note">
          <SdPlayerLink slug={highlight.playerSlug} id={highlight.playerId} name={highlight.playerName} />
          {' · '}
          <span data-ds-col="round" data-ds-kind="text">
            <RoundLabel
              roundRaw={highlight.roundRaw}
              matchRoundNumber={highlight.matchRoundNumber}
              href={highlight.matchId !== null ? matchPath(highlight.matchId) : null}
            />
          </span>
        </dd>
      )}
    </dl>
  );
}

/**
 * `/records/first-kick-goal` in Stats Desk (AFLDB-ISSUE-388 P4): one strip of five figures (recognised players, the
 * earliest and most recent milestones, multiple kicks, only career goal), then the boards in Classic's order: every
 * recognised player (newest season first, a copy), by club (A to Z) and by decade (newest first), each on its anchor,
 * the first with Classic's own filter panel and errors. The reader's own section order is not offered (plan 12.4).
 */
export function StatsDeskFirstKickGoal({
  title,
  definition,
  summary,
  highlights,
  rows,
  byClub,
  byDecade,
  without,
  provenance,
  fields,
  values,
  errors,
  breadcrumbs,
}: FirstKickGoalDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-first-kick-goal">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead title={title} subline={definition} />

      <SdFigureStrip table="summary" row="summary">
        <SdFigureItem
          label="Recognised players"
          col="total"
          note={summary.unlinked > 0 ? `${formatNumber(summary.linked)} matched to a player` : undefined}
        >
          <StatValue value={summary.total} glyph="nr" />
        </SdFigureItem>
        <div className="ds-p4-tiles" data-ds-table="highlights">
          <Milestone row="earliest" label="Earliest" highlight={highlights.earliest} fallback={summary.earliestSeason} />
          <Milestone row="latest" label="Most recent" highlight={highlights.latest} fallback={summary.latestSeason} />
        </div>
        <SdFigureItem label="Multiple kicks" col="multiKick" note="a goal with each of their first 2+ kicks">
          <Link href="/records/first-kick-goal?feature=multi-kick#players">
            <StatValue value={summary.multiKick} glyph="nr" />
          </Link>
        </SdFigureItem>
        <SdFigureItem label="Only career goal" col="onlyCareerGoal">
          <Link href="/records/first-kick-goal?feature=only-career-goal#players">
            <StatValue value={summary.onlyCareerGoal} glyph="nr" />
          </Link>
        </SdFigureItem>
      </SdFigureStrip>

      <div className="ds-board">
        <SdSection
          id="players"
          title="Every recognised player"
          note={`${formatNumber(rows.length)} shown`}
          filters={
            <>
              <TableFilters action="/records/first-kick-goal" anchor="players" fields={fields} values={values} />
              <FilterErrors errors={errors} />
            </>
          }
        >
          <KickPlayersTable rows={rows} />
        </SdSection>

        <SdSection id="by-club" title="By club" note="Counted by lineage, so Footscray rows count toward the Western Bulldogs">
          <KickClubTable rows={byClub} />
          {without.length > 0 && (
            <p className="ds-muted">
              No recorded instance for{' '}
              {without.map((c, i) => (
                <span key={c.slug}>
                  <Link href={clubPath(c.slug)}>{c.name}</Link>
                  {i < without.length - 1 ? ', ' : ''}
                </span>
              ))}
              .
            </p>
          )}
        </SdSection>

        <SdSection id="by-decade" title="By decade">
          <KickDecadeTable rows={byDecade} />
        </SdSection>

        <SdAbout>
          <p>
            AFLDB stores no play-by-play data, so the claim itself — that a player’s first kick was a goal — cannot be
            recomputed from match statistics. It is recorded here as a cited fact. {formatNumber(summary.linked)} of{' '}
            {formatNumber(summary.total)} rows are matched to an AFLDB player, and {formatNumber(summary.matchesResolved)}{' '}
            are linked to the match itself; the rest are kept with the source’s own spelling rather than guessed at.
          </p>
          {provenance && (
            <p className="ds-muted">
              Source:{' '}
              {provenance.url ? (
                <a href={provenance.url} rel="nofollow noopener noreferrer" target="_blank">{provenance.name}</a>
              ) : (
                provenance.name
              )}
              .
            </p>
          )}
        </SdAbout>
      </div>
    </div>
  );
}
