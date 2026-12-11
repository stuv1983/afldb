// components | season year design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveSeasonYear } from '@/components/site-design/club-archive/pages/SeasonYear';
import { FootyRecordSeasonYear } from '@/components/site-design/footy-record/pages/SeasonYear';
import type { SeasonYearDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskSeasonYear } from '@/components/site-design/stats-desk/pages/SeasonYear';

/** `/seasons/[year]` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function SeasonYearDesign(props: SeasonYearDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordSeasonYear {...props} />;
    case 'stats-desk': return <StatsDeskSeasonYear {...props} />;
    case 'club-archive': return <ClubArchiveSeasonYear {...props} />;
  }
}
