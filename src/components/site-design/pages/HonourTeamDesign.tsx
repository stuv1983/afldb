// components | HonourTeam design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveHonourTeam } from '@/components/site-design/club-archive/pages/HonourTeam';
import { FootyRecordHonourTeam } from '@/components/site-design/footy-record/pages/HonourTeam';
import type { HonourTeamDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskHonourTeam } from '@/components/site-design/stats-desk/pages/HonourTeam';

/** `/honour-teams/[slug]` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function HonourTeamDesign(props: HonourTeamDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordHonourTeam {...props} />;
    case 'stats-desk': return <StatsDeskHonourTeam {...props} />;
    case 'club-archive': return <ClubArchiveHonourTeam {...props} />;
  }
}
