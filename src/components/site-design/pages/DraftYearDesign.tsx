// components | Draft year design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { ClubArchiveDraftYear } from '@/components/site-design/club-archive/pages/DraftYear';
import { FootyRecordDraftYear } from '@/components/site-design/footy-record/pages/DraftYear';
import type { DraftYearDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskDraftYear } from '@/components/site-design/stats-desk/pages/DraftYear';

/** `/draft/[year]` for a non-Classic design (AFLDB-ISSUE-388 P2). Classic is the page's own JSX. */
export function DraftYearDesign(props: DraftYearDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordDraftYear {...props} />;
    case 'stats-desk': return <StatsDeskDraftYear {...props} />;
    case 'club-archive': return <ClubArchiveDraftYear {...props} />;
  }
}
