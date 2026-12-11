// components | BrownlowIndex design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveBrownlowIndex } from '@/components/site-design/club-archive/pages/BrownlowIndex';
import { FootyRecordBrownlowIndex } from '@/components/site-design/footy-record/pages/BrownlowIndex';
import type { BrownlowIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskBrownlowIndex } from '@/components/site-design/stats-desk/pages/BrownlowIndex';

/** `/brownlow` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function BrownlowIndexDesign(props: BrownlowIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordBrownlowIndex {...props} />;
    case 'stats-desk': return <StatsDeskBrownlowIndex {...props} />;
    case 'club-archive': return <ClubArchiveBrownlowIndex {...props} />;
  }
}
