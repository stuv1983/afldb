// components | AflwHome design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwHome } from '@/components/site-design/club-archive/pages/AflwHome';
import { FootyRecordAflwHome } from '@/components/site-design/footy-record/pages/AflwHome';
import type { AflwHomeDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwHome } from '@/components/site-design/stats-desk/pages/AflwHome';

/** `/aflw` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwHomeDesign(props: AflwHomeDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwHome {...props} />;
    case 'stats-desk': return <StatsDeskAflwHome {...props} />;
    case 'club-archive': return <ClubArchiveAflwHome {...props} />;
  }
}
