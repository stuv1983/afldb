// components | AflwPlayer design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwPlayer } from '@/components/site-design/club-archive/pages/AflwPlayer';
import { FootyRecordAflwPlayer } from '@/components/site-design/footy-record/pages/AflwPlayer';
import type { AflwPlayerDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwPlayer } from '@/components/site-design/stats-desk/pages/AflwPlayer';

/** `/aflw/players/[slug]` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwPlayerDesign(props: AflwPlayerDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwPlayer {...props} />;
    case 'stats-desk': return <StatsDeskAflwPlayer {...props} />;
    case 'club-archive': return <ClubArchiveAflwPlayer {...props} />;
  }
}
