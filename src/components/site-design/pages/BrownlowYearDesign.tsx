// components | BrownlowYear design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveBrownlowYear } from '@/components/site-design/club-archive/pages/BrownlowYear';
import { FootyRecordBrownlowYear } from '@/components/site-design/footy-record/pages/BrownlowYear';
import type { BrownlowYearDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskBrownlowYear } from '@/components/site-design/stats-desk/pages/BrownlowYear';

/** `/brownlow/[year]` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function BrownlowYearDesign(props: BrownlowYearDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordBrownlowYear {...props} />;
    case 'stats-desk': return <StatsDeskBrownlowYear {...props} />;
    case 'club-archive': return <ClubArchiveBrownlowYear {...props} />;
  }
}
