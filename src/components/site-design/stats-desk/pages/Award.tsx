// components | Stats Desk award presentation: summary strip, season boards and every winner
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { AwardDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import {
  MultipleWinnersTable,
  NominationClubsTable,
  NominationSeasonsTable,
  TeamSeasonsTable,
  WinnersTable,
} from '@/components/site-design/stats-desk/pages/sd-p4-awards';
import {
  SdEmpty,
  SdFigureItem,
  SdFigureStrip,
  SdHead,
  SdNotice,
} from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { awardPath, clubPath, formatNumber, formatSpan } from '@/lib/format';

/**
 * `/awards/[slug]` in Stats Desk (AFLDB-ISSUE-388 P4): the head with the club, competition and span, the description
 * notice, one strip (seasons, winners or selections, nominations on the Rising Star, unlinked names), the unlinked-names
 * notice, then Classic's sections in Classic's order: nominations by season (Rising Star), teams by season (a team),
 * multiple winners, nominations by club (Rising Star) and every winner (not a team), the last on the `winners` anchor
 * with Classic's own filter panel and errors. Winners list newest first, a winner with no season last (a copy). The
 * votes column is Classic's text and only appears when some winner has a count; an unlinked name is plain text.
 */
export function StatsDeskAward({
  award,
  winners,
  leaders,
  nominationSeasons,
  nominationClubs,
  seasonsOfTeam,
  unlinked,
  isRisingStar,
  isTeam,
  showVotes,
  winnerFields,
  winnerValues,
  errors,
  filteredWinners,
  breadcrumbs,
}: AwardDesignProps) {
  const winnerSeasons = winners.map((w) => w.season).filter((s): s is number => s !== null);
  const coverage = winnerSeasons.length > 0 ? `${Math.min(...winnerSeasons)}–${Math.max(...winnerSeasons)}` : null;

  return (
    <div className="ds-page" data-ds-page="award">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead
        title={award.name}
        subline={(
          <>
            {award.clubSlug && (
              <>
                <Link href={clubPath(award.clubSlug)}>{award.clubName}</Link>
                {' · '}
              </>
            )}
            {award.competition ? `${award.competition} · ` : ''}
            {formatSpan(award.firstSeason, award.lastSeason)}
          </>
        )}
      />

      {award.description ? <SdNotice>{award.description}</SdNotice> : null}

      <SdFigureStrip table="award-summary" row="summary">
        <SdFigureItem label="Seasons" col="seasons">
          <StatValue value={award.seasonCount} glyph="nr" />
        </SdFigureItem>
        <SdFigureItem label={isTeam ? 'Selections' : 'Winners'} col="winners">
          <StatValue value={award.winnerCount} glyph="nr" />
        </SdFigureItem>
        {isRisingStar && (
          <SdFigureItem label="Nominations" col="nominations">
            <StatValue value={nominationSeasons.reduce((n, s) => n + s.nominations, 0)} glyph="nr" />
          </SdFigureItem>
        )}
        {unlinked > 0 && (
          <SdFigureItem label="Unlinked names" col="unlinked">
            <StatValue value={unlinked} glyph="nr" />
          </SdFigureItem>
        )}
      </SdFigureStrip>

      {unlinked > 0 && (
        <SdNotice>
          {formatNumber(unlinked)} of these {formatNumber(award.winnerCount)} entries name a player AFLDB could not
          identify with confidence — most often a state-league footballer with no VFL/AFL record. They are listed as
          the source spelled them, without a link.
        </SdNotice>
      )}

      <div className="ds-board">
        {isRisingStar && (
          <SdSection
            title="Nominations by season"
            intro="One player is nominated each round. Every nomination since 1993 is recorded, with the match statistics that earned it."
          >
            <NominationSeasonsTable award={award} rows={nominationSeasons} />
          </SdSection>
        )}

        {isTeam && (
          <SdSection title="Teams by season">
            <TeamSeasonsTable award={award} seasons={seasonsOfTeam} winners={winners} />
          </SdSection>
        )}

        {leaders.length > 0 && (
          <SdSection
            title="Multiple winners"
            intro={coverage ? `Counted across the seasons AFLDB holds for this award (${coverage}).` : undefined}
          >
            <MultipleWinnersTable rows={leaders} />
          </SdSection>
        )}

        {isRisingStar && nominationClubs.length > 0 && (
          <SdSection
            title="Nominations by club"
            intro="Counted by club as a continuing entity, so Footscray and Western Bulldogs nominations are one club’s."
          >
            <NominationClubsTable rows={nominationClubs} />
          </SdSection>
        )}

        {!isTeam && (
          <SdSection
            id="winners"
            title="Every winner"
            note={filteredWinners.length === winners.length ? `${winners.length} winners` : `${filteredWinners.length} of ${winners.length} winners`}
            filters={(
              <TableFilters
                action={awardPath(award.slug)}
                anchor="winners"
                fields={winnerFields}
                values={winnerValues}
                title="Filter winners"
                submitLabel="Apply"
              />
            )}
          >
            <FilterErrors errors={errors} />
            {filteredWinners.length === 0 ? (
              <SdEmpty title="No winners match those filters">Try clearing the club or widening the season range.</SdEmpty>
            ) : (
              <WinnersTable rows={filteredWinners} showVotes={showVotes} />
            )}
          </SdSection>
        )}
      </div>
    </div>
  );
}
