// components | SeasonFixtures design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveSeasonFixtures } from '@/components/site-design/club-archive/pages/SeasonFixtures';
import { FootyRecordSeasonFixtures } from '@/components/site-design/footy-record/pages/SeasonFixtures';
import type { SeasonFixturesDesignProps } from '@/components/site-design/pages/types-fixtures';
import { StatsDeskSeasonFixtures } from '@/components/site-design/stats-desk/pages/SeasonFixtures';

/** `/seasons/[year]/fixtures` for a non-Classic design (AFLDB-ISSUE-411). Classic is the page's own JSX. */
export function SeasonFixturesDesign(props: SeasonFixturesDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordSeasonFixtures {...props} />;
    case 'stats-desk': return <StatsDeskSeasonFixtures {...props} />;
    case 'club-archive': return <ClubArchiveSeasonFixtures {...props} />;
  }
}
