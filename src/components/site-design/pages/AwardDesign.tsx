// components | Award design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAward } from '@/components/site-design/club-archive/pages/Award';
import { FootyRecordAward } from '@/components/site-design/footy-record/pages/Award';
import type { AwardDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskAward } from '@/components/site-design/stats-desk/pages/Award';

/** `/awards/[slug]` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function AwardDesign(props: AwardDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAward {...props} />;
    case 'stats-desk': return <StatsDeskAward {...props} />;
    case 'club-archive': return <ClubArchiveAward {...props} />;
  }
}
