// components | AflwPlayers design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwPlayers } from '@/components/site-design/club-archive/pages/AflwPlayers';
import { FootyRecordAflwPlayers } from '@/components/site-design/footy-record/pages/AflwPlayers';
import type { AflwPlayersDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwPlayers } from '@/components/site-design/stats-desk/pages/AflwPlayers';

/** `/aflw/players` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwPlayersDesign(props: AflwPlayersDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwPlayers {...props} />;
    case 'stats-desk': return <StatsDeskAflwPlayers {...props} />;
    case 'club-archive': return <ClubArchiveAflwPlayers {...props} />;
  }
}
