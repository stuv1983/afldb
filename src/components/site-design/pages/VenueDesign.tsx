// components | venue profile design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveVenue } from '@/components/site-design/club-archive/pages/Venue';
import { FootyRecordVenue } from '@/components/site-design/footy-record/pages/Venue';
import type { VenueDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskVenue } from '@/components/site-design/stats-desk/pages/Venue';

/** `/venues/[slug]` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function VenueDesign(props: VenueDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordVenue {...props} />;
    case 'stats-desk': return <StatsDeskVenue {...props} />;
    case 'club-archive': return <ClubArchiveVenue {...props} />;
  }
}
