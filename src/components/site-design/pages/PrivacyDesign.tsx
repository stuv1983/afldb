// components | Privacy design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchivePrivacy } from '@/components/site-design/club-archive/pages/Privacy';
import { FootyRecordPrivacy } from '@/components/site-design/footy-record/pages/Privacy';
import type { PrivacyDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskPrivacy } from '@/components/site-design/stats-desk/pages/Privacy';

/** `/privacy` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function PrivacyDesign(props: PrivacyDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordPrivacy {...props} />;
    case 'stats-desk': return <StatsDeskPrivacy {...props} />;
    case 'club-archive': return <ClubArchivePrivacy {...props} />;
  }
}
