// components | venues index design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveVenuesIndex } from '@/components/site-design/club-archive/pages/VenuesIndex';
import { FootyRecordVenuesIndex } from '@/components/site-design/footy-record/pages/VenuesIndex';
import type { VenuesIndexDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskVenuesIndex } from '@/components/site-design/stats-desk/pages/VenuesIndex';

/** `/venues` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function VenuesIndexDesign(props: VenuesIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordVenuesIndex {...props} />;
    case 'stats-desk': return <StatsDeskVenuesIndex {...props} />;
    case 'club-archive': return <ClubArchiveVenuesIndex {...props} />;
  }
}
