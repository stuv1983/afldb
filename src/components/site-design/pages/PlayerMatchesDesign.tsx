// components | Player match log design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { ClubArchivePlayerMatches } from '@/components/site-design/club-archive/pages/PlayerMatches';
import { FootyRecordPlayerMatches } from '@/components/site-design/footy-record/pages/PlayerMatches';
import type { PlayerMatchesDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskPlayerMatches } from '@/components/site-design/stats-desk/pages/PlayerMatches';

/** `/players/[slug]/matches` for a non-Classic design (AFLDB-ISSUE-388 P2). Classic is the page's own JSX. */
export function PlayerMatchesDesign(props: PlayerMatchesDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordPlayerMatches {...props} />;
    case 'stats-desk': return <StatsDeskPlayerMatches {...props} />;
    case 'club-archive': return <ClubArchivePlayerMatches {...props} />;
  }
}
