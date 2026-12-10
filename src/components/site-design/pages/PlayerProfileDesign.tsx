// components | Player profile design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { ClubArchivePlayerProfile } from '@/components/site-design/club-archive/pages/PlayerProfile';
import { FootyRecordPlayerProfile } from '@/components/site-design/footy-record/pages/PlayerProfile';
import type { PlayerProfileDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskPlayerProfile } from '@/components/site-design/stats-desk/pages/PlayerProfile';

/** `/players/[slug]` for a non-Classic design (AFLDB-ISSUE-388 P2). Classic is the page's own JSX. */
export function PlayerProfileDesign(props: PlayerProfileDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordPlayerProfile {...props} />;
    case 'stats-desk': return <StatsDeskPlayerProfile {...props} />;
    case 'club-archive': return <ClubArchivePlayerProfile {...props} />;
  }
}
