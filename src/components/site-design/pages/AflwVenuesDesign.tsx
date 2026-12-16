// components | AflwVenues design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAflwVenues } from '@/components/site-design/club-archive/pages/AflwVenues';
import { FootyRecordAflwVenues } from '@/components/site-design/footy-record/pages/AflwVenues';
import type { AflwVenuesDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAflwVenues } from '@/components/site-design/stats-desk/pages/AflwVenues';

/** `/aflw/venues` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AflwVenuesDesign(props: AflwVenuesDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAflwVenues {...props} />;
    case 'stats-desk': return <StatsDeskAflwVenues {...props} />;
    case 'club-archive': return <ClubArchiveAflwVenues {...props} />;
  }
}
