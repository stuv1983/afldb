// components | club-archive HonourTeam presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { HonourTeamDesignProps } from '@/components/site-design/pages/types-p4';

/** `/honour-teams/[slug]` in Club Archive (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function ClubArchiveHonourTeam({ teamName, breadcrumbs }: HonourTeamDesignProps) {
  return (
    <div className="ds-page" data-ds-page="honour-team">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <h1>{teamName}</h1>
    </div>
  );
}
