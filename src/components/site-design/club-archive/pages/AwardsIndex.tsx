// components | club-archive AwardsIndex presentation: the register of awards and honours
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { AwardCards, TeamCards, Under22Leaders, Under22Winners } from '@/components/site-design/club-archive/pages/hof-tables';
import { CaPageHead, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import { CardGroup, CatalogueCard } from '@/components/site-design/club-archive/pages/p4-parts';
import type { AwardsIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { formatNumber } from '@/lib/format';

/**
 * `/awards` in Club Archive (AFLDB-ISSUE-388 P4): the register of awards and honours, Classic's sections in Classic's
 * order: the Brownlow Medal card, one section per award category (representative teams with All-Australian before
 * 22 Under 22, as Classic orders them, on a copy), the Hall of Fame card, the teams of the century, the 22 Under 22
 * selection tables (only with a winner) and the cards for elsewhere in AFLDB. Each card is filed under its kind and
 * keeps Classic's title and meta line. Classic emits no trail and no JSON-LD here, so the frame keeps the shell trail
 * (`data-ds-shell-trail`, R7-388-11). No `ClubIdentity`.
 *
 * Declared differences: card groups are catalogue cards; the 22 Under 22 tables sit side by side from 1100px and
 * stack below; their scroll cap is a scroll region rather than Classic's fixed height.
 */
export function ClubArchiveAwardsIndex({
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
    <div className="ds-page" data-ds-page="awards-index" data-ds-shell-trail="">
      <CaPageHead
        kicker="Awards · Honours register"
        title="Awards and Honours"
        lede={`${awards.length} awards and ${formatNumber(totalWinners)} recorded honours.`}
      />

      <Notice>
        Where a source named a player AFLDB cannot identify with confidence, the name is
        shown as the source spelled it and is not linked. That is common in the earlier
        representative teams and the Hall of Fame, which include players from the state
        leagues who never played VFL/AFL.
      </Notice>

      <CaSection id="brownlow" title="Brownlow Medal">
        <p className="ds-ca-lede-small">Vote counts by season, from 1924.</p>
        <CardGroup id="brownlow-card">
          <CatalogueCard rowKey="brownlow" href="/brownlow" label="Vote count" title="Brownlow Medal" meta="Vote counts by season" />
        </CardGroup>
      </CaSection>

      {categoryOrder.filter((category) => byCategory.has(category)).map((category) => {
        const heading = categoryHeadings[category];
        return (
          <CaSection key={category} id={`category-${category}`} title={heading?.title ?? category}>
            {heading?.note && <p className="ds-ca-lede-small">{heading.note}</p>}
            <AwardCards category={category} awards={byCategory.get(category)!} />
          </CaSection>
        );
      })}

      <CaSection id="hall-of-fame" title="Hall of Fame">
        <p className="ds-ca-lede-small">The Australian Football Hall of Fame, including its Legends.</p>
        <CardGroup id="hall-of-fame-card">
          <CatalogueCard
            rowKey="hall-of-fame"
            href="/hall-of-fame"
            label="Register"
            title="Australian Football Hall of Fame"
            meta="Inductees and Legends, 1996 onwards"
          />
        </CardGroup>
      </CaSection>

      {honourTeams.length > 0 && (
        <CaSection id="teams-of-the-century" title="Teams of the century">
          <p className="ds-ca-lede-small">
            Retrospective sides. Several were selected across leagues, so not every member
            has a VFL/AFL record.
          </p>
          <TeamCards teams={honourTeams} />
        </CaSection>
      )}

      {under22Award && under22Winners.length > 0 && (
        <CaSection id="under-22-selections" title="22 Under 22 Selections">
          <div className="ds-ca-panels">
            <div>
              <h3 className="ds-ca-subhead">Most Selections</h3>
              <Under22Leaders rows={under22Leaders} />
            </div>
            <div>
              <h3 className="ds-ca-subhead">All Selections (Latest First)</h3>
              <Under22Winners rows={under22Winners} />
            </div>
          </div>
        </CaSection>
      )}

      <CaSection id="elsewhere" title="Elsewhere in AFLDB">
        <CardGroup id="elsewhere">
          <CatalogueCard
            rowKey="brownlow"
            href="/brownlow"
            label="Vote count"
            title="Brownlow Medal"
            meta="Full vote history from 1924, held separately"
          />
          <CatalogueCard
            rowKey="clubs"
            href="/clubs"
            label="Clubs"
            title="Clubs"
            meta="Best-and-fairest and captains sit on each club page"
          />
        </CardGroup>
      </CaSection>
    </div>
  );
}
