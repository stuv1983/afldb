// components | VenueMatches design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveVenueMatches } from '@/components/site-design/club-archive/pages/VenueMatches';
import { FootyRecordVenueMatches } from '@/components/site-design/footy-record/pages/VenueMatches';
import type { VenueMatchesDesignProps } from '@/components/site-design/pages/types-p5';
import { StatsDeskVenueMatches } from '@/components/site-design/stats-desk/pages/VenueMatches';

/** `/venues/[slug]/matches` for a non-Classic design (AFLDB-ISSUE-388 P5). Classic is the page's own JSX. */
export function VenueMatchesDesign(props: VenueMatchesDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordVenueMatches {...props} />;
    case 'stats-desk': return <StatsDeskVenueMatches {...props} />;
    case 'club-archive': return <ClubArchiveVenueMatches {...props} />;
  }
}
