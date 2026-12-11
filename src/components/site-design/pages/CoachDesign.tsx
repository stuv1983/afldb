// components | coach profile design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveCoach } from '@/components/site-design/club-archive/pages/Coach';
import { FootyRecordCoach } from '@/components/site-design/footy-record/pages/Coach';
import type { CoachDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskCoach } from '@/components/site-design/stats-desk/pages/Coach';

/** `/coaches/[slug]` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function CoachDesign(props: CoachDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordCoach {...props} />;
    case 'stats-desk': return <StatsDeskCoach {...props} />;
    case 'club-archive': return <ClubArchiveCoach {...props} />;
  }
}
