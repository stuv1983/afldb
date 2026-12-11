// components | AwardsIndex design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAwardsIndex } from '@/components/site-design/club-archive/pages/AwardsIndex';
import { FootyRecordAwardsIndex } from '@/components/site-design/footy-record/pages/AwardsIndex';
import type { AwardsIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskAwardsIndex } from '@/components/site-design/stats-desk/pages/AwardsIndex';

/** `/awards` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function AwardsIndexDesign(props: AwardsIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAwardsIndex {...props} />;
    case 'stats-desk': return <StatsDeskAwardsIndex {...props} />;
    case 'club-archive': return <ClubArchiveAwardsIndex {...props} />;
  }
}
