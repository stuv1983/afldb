// components | Stats Desk honour team presentation: every selection of a team of the century
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { HonourTeamDesignProps } from '@/components/site-design/pages/types-p4';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SelectionsTable } from '@/components/site-design/stats-desk/pages/sd-p4-awards';
import { SdHead, SdNotice } from '@/components/site-design/stats-desk/pages/sd-p4-parts';

/**
 * `/honour-teams/[slug]` in Stats Desk (AFLDB-ISSUE-388 P4): the head with the selection count, Classic's unlinked-count
 * notice, and the selections in the order the query gives (a plain table, no client sort). Position and Role columns
 * show only where some member has one; a member with no AFLDB record is plain text with no link.
 */
export function StatsDeskHonourTeam({ teamName, members, unlinked, breadcrumbs }: HonourTeamDesignProps) {
  return (
    <div className="ds-page" data-ds-page="honour-team">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead title={teamName} subline={`${members.length} selected.`} />

      {unlinked > 0 && (
        <SdNotice>
          {unlinked} of these selections name a player with no VFL/AFL record in AFLDB — several of these teams were
          chosen across leagues. Those names are listed as the source spelled them, without a link.
        </SdNotice>
      )}

      <div className="ds-board">
        <SdSection title="Selections">
          <SelectionsTable rows={members} />
        </SdSection>
      </div>
    </div>
  );
}
