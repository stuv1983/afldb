// components | FatherSon design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveFatherSon } from '@/components/site-design/club-archive/pages/FatherSon';
import { FootyRecordFatherSon } from '@/components/site-design/footy-record/pages/FatherSon';
import type { FatherSonDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskFatherSon } from '@/components/site-design/stats-desk/pages/FatherSon';

/** `/records/father-son` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function FatherSonDesign(props: FatherSonDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordFatherSon {...props} />;
    case 'stats-desk': return <StatsDeskFatherSon {...props} />;
    case 'club-archive': return <ClubArchiveFatherSon {...props} />;
  }
}
