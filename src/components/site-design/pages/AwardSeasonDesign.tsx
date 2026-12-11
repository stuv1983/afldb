// components | AwardSeason design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAwardSeason } from '@/components/site-design/club-archive/pages/AwardSeason';
import { FootyRecordAwardSeason } from '@/components/site-design/footy-record/pages/AwardSeason';
import type { AwardSeasonDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskAwardSeason } from '@/components/site-design/stats-desk/pages/AwardSeason';

/** `/awards/[slug]/[season]` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function AwardSeasonDesign(props: AwardSeasonDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAwardSeason {...props} />;
    case 'stats-desk': return <StatsDeskAwardSeason {...props} />;
    case 'club-archive': return <ClubArchiveAwardSeason {...props} />;
  }
}
