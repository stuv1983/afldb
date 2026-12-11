// components | club-archive Award presentation: one award's register of winners
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FilterErrors } from '@/components/FilterErrors';
import {
  MultipleWinnersTable,
  NominationClubsTable,
  NominationSeasonsTable,
  TeamSeasonsTable,
  WinnersTable,
} from '@/components/site-design/club-archive/pages/award-tables';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import { Figure, Strip } from '@/components/site-design/club-archive/pages/p4-parts';
import type { AwardDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { TableFilters } from '@/components/TableFilters';
import { awardPath, clubPath, formatNumber, formatSpan } from '@/lib/format';

const KICKER: Record<string, string> = {
  honour_team: 'Representative team',
  award: 'Competition award',
  club_best_and_fairest: 'Club best-and-fairest',
  draft_pick: 'Draft',
};

/**
 * `/awards/[slug]` in Club Archive (AFLDB-ISSUE-388 P4): the award filed in the catalogue (kicker by category), then
 * Classic's trail, `h1`, club, competition and span; the description and unlinked notices verbatim; the summary
 * strip; then Classic's sections in Classic's default order (nominations by season, teams by season, multiple
 * winners, nominations by club, every winner). The winners section carries the anchor `winners` that the page's own
 * `TableFilters` submits to; a representative team has no winners list or filter. The winner's vote count is the
 * source's text under the page's own `showVotes`; an unlinked winner is plain text and no row invents a link.
 *
 * Declared differences: reorderable sections are fixed in Classic's default order; collapsible headers are catalogue
 * section heads.
 */
export function ClubArchiveAward({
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
  // The span AFLDB actually holds, from the winner rows themselves (a state-league award loaded from 1980 must not
  // imply its 1920s winners were counted).
  const winnerSeasons = winners.map((w) => w.season).filter((s): s is number => s !== null);
  const coverage = winnerSeasons.length > 0 ? `${Math.min(...winnerSeasons)}–${Math.max(...winnerSeasons)}` : null;
  const nominationTotal = nominationSeasons.reduce((n, s) => n + s.nominations, 0);

  return (
    <div className="ds-page" data-ds-page="award">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead
        kicker={`Awards · ${KICKER[award.category] ?? 'Award'}`}
        title={award.name}
        lede={(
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

      {award.description && <Notice>{award.description}</Notice>}

      <Strip id="award-summary" label="Award totals">
        <Figure label="Seasons" col="seasons"><StatValue value={award.seasonCount} glyph="not-rec" /></Figure>
        <Figure label={isTeam ? 'Selections' : 'Winners'} col="winners"><StatValue value={award.winnerCount} glyph="not-rec" /></Figure>
        {isRisingStar && (
          <Figure label="Nominations" col="nominations"><StatValue value={nominationTotal} glyph="not-rec" /></Figure>
        )}
        {unlinked > 0 && <Figure label="Unlinked names" col="unlinked"><StatValue value={unlinked} glyph="not-rec" /></Figure>}
      </Strip>

      {unlinked > 0 && (
        <Notice>
          {formatNumber(unlinked)} of these {formatNumber(award.winnerCount)} entries name
          a player AFLDB could not identify with confidence — most often a state-league
          footballer with no VFL/AFL record. They are listed as the source spelled them,
          without a link.
        </Notice>
      )}

      {isRisingStar && (
        <CaSection id="nominations-by-season" title="Nominations by season">
          <p className="ds-ca-lede-small">
            One player is nominated each round. Every nomination since 1993 is recorded,
            with the match statistics that earned it.
          </p>
          <NominationSeasonsTable award={award.slug} rows={nominationSeasons} />
        </CaSection>
      )}

      {isTeam && (
        <CaSection id="teams-by-season" title="Teams by season">
          <TeamSeasonsTable award={award.slug} winners={winners} seasons={seasonsOfTeam} />
        </CaSection>
      )}

      {leaders.length > 0 && (
        <CaSection id="multiple-winners" title="Multiple winners">
          {coverage && (
            <p className="ds-ca-lede-small">Counted across the seasons AFLDB holds for this award ({coverage}).</p>
          )}
          <MultipleWinnersTable rows={leaders} />
        </CaSection>
      )}

      {isRisingStar && nominationClubs.length > 0 && (
        <CaSection id="nominations-by-club" title="Nominations by club">
          <p className="ds-ca-lede-small">
            Counted by club as a continuing entity, so Footscray and Western Bulldogs
            nominations are one club’s.
          </p>
          <NominationClubsTable rows={nominationClubs} />
        </CaSection>
      )}

      {!isTeam && (
        <CaSection
          id="winners"
          title="Every winner"
          note={
            filteredWinners.length === winners.length
              ? `${winners.length} winners`
              : `${filteredWinners.length} of ${winners.length} winners`
          }
        >
          <div className="ds-ca-filters">
            <TableFilters
              action={awardPath(award.slug)}
              anchor="winners"
              fields={winnerFields}
              values={winnerValues}
              title="Filter winners"
              submitLabel="Apply"
            />
          </div>
          <FilterErrors errors={errors} />
          {filteredWinners.length === 0 ? (
            <EmptyState title="No winners match those filters">Try clearing the club or widening the season range.</EmptyState>
          ) : (
            <WinnersTable rows={filteredWinners} showVotes={showVotes} />
          )}
        </CaSection>
      )}
    </div>
  );
}
