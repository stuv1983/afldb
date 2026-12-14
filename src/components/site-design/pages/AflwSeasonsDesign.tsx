// components | AflwSeasons design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwSeasons } from '@/components/site-design/club-archive/pages/AflwSeasons';
import { FootyRecordAflwSeasons } from '@/components/site-design/footy-record/pages/AflwSeasons';
import type { AflwSeasonsDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwSeasons } from '@/components/site-design/stats-desk/pages/AflwSeasons';

/** `/aflw/seasons` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwSeasonsDesign(props: AflwSeasonsDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwSeasons {...props} />;
    case 'stats-desk': return <StatsDeskAflwSeasons {...props} />;
    case 'club-archive': return <ClubArchiveAflwSeasons {...props} />;
  }
}
