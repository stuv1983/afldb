// components | AfterSiren design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAfterSiren } from '@/components/site-design/club-archive/pages/AfterSiren';
import { FootyRecordAfterSiren } from '@/components/site-design/footy-record/pages/AfterSiren';
import type { AfterSirenDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskAfterSiren } from '@/components/site-design/stats-desk/pages/AfterSiren';

/** `/records/after-the-siren` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function AfterSirenDesign(props: AfterSirenDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAfterSiren {...props} />;
    case 'stats-desk': return <StatsDeskAfterSiren {...props} />;
    case 'club-archive': return <ClubArchiveAfterSiren {...props} />;
  }
}
