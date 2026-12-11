// components | club-archive HonourTeam presentation: one honour team's selections
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { SelectionsTable } from '@/components/site-design/club-archive/pages/hof-tables';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, Notice } from '@/components/site-design/club-archive/pages/p3-parts';
import type { HonourTeamDesignProps } from '@/components/site-design/pages/types-p4';

/**
 * `/honour-teams/[slug]` in Club Archive (AFLDB-ISSUE-388 P4): Classic's trail, `h1` (the team's name), the count line,
 * the unlinked-names notice (only when there are some) and the selections in the query's order. A name AFLDB has no
 * player for is plain text with no link; the position, club and role columns print Classic's own text, and its dash
 * where a value is absent (text cells: nothing here is a statistic, so there is no glyph key). `UnmatchedPlayer` is
 * reused where Classic shows it. Declared difference: the collapsible header is a catalogue section head.
 */
export function ClubArchiveHonourTeam({ teamName, members, unlinked, breadcrumbs }: HonourTeamDesignProps) {
  return (
    <div className="ds-page" data-ds-page="honour-team">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead kicker="Awards · Team of the century" title={teamName} lede={`${members.length} selected.`} />

      {unlinked > 0 && (
        <Notice>
          {unlinked} of these selections name a player with no VFL/AFL record in AFLDB —
          several of these teams were chosen across leagues. Those names are listed as the
          source spelled them, without a link.
        </Notice>
      )}

      <CaSection id="selections" title="Selections">
        <SelectionsTable members={members} />
      </CaSection>
    </div>
  );
}
