// components | club hub design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveClubHub } from '@/components/site-design/club-archive/pages/ClubHub';
import { FootyRecordClubHub } from '@/components/site-design/footy-record/pages/ClubHub';
import type { ClubHubDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskClubHub } from '@/components/site-design/stats-desk/pages/ClubHub';

/** `/clubs/[slug]` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function ClubHubDesign(props: ClubHubDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordClubHub {...props} />;
    case 'stats-desk': return <StatsDeskClubHub {...props} />;
    case 'club-archive': return <ClubArchiveClubHub {...props} />;
  }
}
