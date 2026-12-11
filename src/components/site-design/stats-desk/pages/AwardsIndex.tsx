// components | Stats Desk awards index presentation: every award and honour as a ruled card group
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { AwardsIndexDesignProps } from '@/components/site-design/pages/types-p4';
import {
  SdCardSection,
  SdHead,
  SdNotice,
  type SdCardItem,
} from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { Under22LeadersTable, Under22WinnersTable } from '@/components/site-design/stats-desk/pages/sd-p4-awards';
import type { AwardSummary } from '@/db/queries/awards';
import { awardPath, formatNumber, formatSpan, honourTeamPath } from '@/lib/format';
import { honourTeamSlug } from '@/lib/slugs';

const awardCard = (award: AwardSummary, category: string): SdCardItem => ({
  row: award.slug,
  href: awardPath(award.slug),
  title: award.name,
  meta: `${award.clubSlug ? `${award.clubName} · ` : ''}${award.competition ? `${award.competition} · ` : ''}${formatSpan(award.firstSeason, award.lastSeason)} · ${formatNumber(award.winnerCount)} ${category === 'honour_team' ? 'selections' : 'winners'}`,
});

/**
 * `/awards` in Stats Desk (AFLDB-ISSUE-388 P4): the count line and Classic's unlinked-names notice, then the same
 * sections in Classic's order as ruled card groups (Brownlow, each award category, Hall of Fame, teams of the century),
 * the 22 Under 22 boards as two hooked tables (most selections; every selection, latest first), and Elsewhere. The
 * representative-team list puts All-Australian before 22 Under 22, as Classic orders it, on a copy of the grouped list.
 * No reader reordering, no `ClubIdentity`; Classic emits no breadcrumb here.
 */
export function StatsDeskAwardsIndex({
  awards,
  byCategory,
  categoryHeadings,
  categoryOrder,
  totalWinners,
  honourTeams,
  under22Award,
  under22Leaders,
  under22Winners,
}: AwardsIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="awards-index">
      <SdHead title="Awards and Honours" subline={`${awards.length} awards and ${formatNumber(totalWinners)} recorded honours.`} />

      <SdNotice>
        Where a source named a player AFLDB cannot identify with confidence, the name is shown as the source spelled it
        and is not linked. That is common in the earlier representative teams and the Hall of Fame, which include
        players from the state leagues who never played VFL/AFL.
      </SdNotice>

      <div className="ds-board">
        <SdCardSection
          title="Brownlow Medal"
          note="Vote counts by season, from 1924."
          table="brownlow-card"
          cards={[{ row: 'brownlow', href: '/brownlow', title: 'Brownlow Medal', meta: 'Vote counts by season' }]}
        />

        {categoryOrder.filter((c) => byCategory.has(c)).map((category) => {
          const heading = categoryHeadings[category];
          const grouped = byCategory.get(category)!;
          const list = category === 'honour_team'
            ? [...grouped].sort((a, b) => {
              if (a.name === 'All-Australian Team' && b.name === '22 Under 22 Team') return -1;
              if (a.name === '22 Under 22 Team' && b.name === 'All-Australian Team') return 1;
              return 0;
            })
            : grouped;
          return (
            <SdCardSection
              key={category}
              title={heading?.title ?? category}
              note={heading?.note}
              table={`awards-${category}`}
              cards={list.map((award) => awardCard(award, category))}
            />
          );
        })}

        <SdCardSection
          title="Hall of Fame"
          note="The Australian Football Hall of Fame, including its Legends."
          table="hall-of-fame-card"
          cards={[{
            row: 'hall-of-fame',
            href: '/hall-of-fame',
            title: 'Australian Football Hall of Fame',
            meta: 'Inductees and Legends, 1996 onwards',
          }]}
        />

        {honourTeams.length > 0 && (
          <SdCardSection
            title="Teams of the century"
            note="Retrospective sides. Several were selected across leagues, so not every member has a VFL/AFL record."
            table="honour-teams"
            cards={honourTeams.map((team) => ({
              row: honourTeamSlug(team.teamName),
              href: honourTeamPath(honourTeamSlug(team.teamName)),
              title: team.teamName,
              meta: `${team.members} selected · ${team.linked} with an AFLDB record`,
            }))}
          />
        )}

        {under22Award && under22Winners.length > 0 && (
          <section className="ds-section">
            <h2>22 Under 22 Selections</h2>
            <div className="ds-p4-split">
              <div className="ds-p4-pane">
                <h3>Most Selections</h3>
                <Under22LeadersTable rows={under22Leaders} />
              </div>
              <div className="ds-p4-pane">
                <h3>All Selections (Latest First)</h3>
                <Under22WinnersTable rows={under22Winners} />
              </div>
            </div>
          </section>
        )}

        <SdCardSection
          title="Elsewhere in AFLDB"
          table="elsewhere"
          cards={[
            { row: 'brownlow', href: '/brownlow', title: 'Brownlow Medal', meta: 'Full vote history from 1924, held separately' },
            { row: 'clubs', href: '/clubs', title: 'Clubs', meta: 'Best-and-fairest and captains sit on each club page' },
          ]}
        />
      </div>
    </div>
  );
}
