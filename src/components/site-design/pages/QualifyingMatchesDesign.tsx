// components | QualifyingMatches design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveQualifyingMatches } from '@/components/site-design/club-archive/pages/QualifyingMatches';
import { FootyRecordQualifyingMatches } from '@/components/site-design/footy-record/pages/QualifyingMatches';
import type { QualifyingMatchesDesignProps } from '@/components/site-design/pages/types-p5';
import { StatsDeskQualifyingMatches } from '@/components/site-design/stats-desk/pages/QualifyingMatches';

/** `/search/qualifying-matches` for a non-Classic design (AFLDB-ISSUE-388 P5), both the empty and the listed state. */
export function QualifyingMatchesDesign(props: QualifyingMatchesDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordQualifyingMatches {...props} />;
    case 'stats-desk': return <StatsDeskQualifyingMatches {...props} />;
    case 'club-archive': return <ClubArchiveQualifyingMatches {...props} />;
  }
}
