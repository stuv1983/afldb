// components | AflwSeason design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwSeason } from '@/components/site-design/club-archive/pages/AflwSeason';
import { FootyRecordAflwSeason } from '@/components/site-design/footy-record/pages/AflwSeason';
import type { AflwSeasonDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwSeason } from '@/components/site-design/stats-desk/pages/AflwSeason';

/** `/aflw/seasons/[key]` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwSeasonDesign(props: AflwSeasonDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwSeason {...props} />;
    case 'stats-desk': return <StatsDeskAflwSeason {...props} />;
    case 'club-archive': return <ClubArchiveAflwSeason {...props} />;
  }
}
