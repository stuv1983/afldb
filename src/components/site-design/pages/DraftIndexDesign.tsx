// components | Draft index design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { ClubArchiveDraftIndex } from '@/components/site-design/club-archive/pages/DraftIndex';
import { FootyRecordDraftIndex } from '@/components/site-design/footy-record/pages/DraftIndex';
import type { DraftIndexDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskDraftIndex } from '@/components/site-design/stats-desk/pages/DraftIndex';

/** `/draft` for a non-Classic design (AFLDB-ISSUE-388 P2). Classic is the page's own JSX. */
export function DraftIndexDesign(props: DraftIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordDraftIndex {...props} />;
    case 'stats-desk': return <StatsDeskDraftIndex {...props} />;
    case 'club-archive': return <ClubArchiveDraftIndex {...props} />;
  }
}
