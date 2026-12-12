// components | Search design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveSearch } from '@/components/site-design/club-archive/pages/Search';
import { FootyRecordSearch } from '@/components/site-design/footy-record/pages/Search';
import type { SearchDesignProps } from '@/components/site-design/pages/types-p5';
import { StatsDeskSearch } from '@/components/site-design/stats-desk/pages/Search';

/** `/search` for a non-Classic design (AFLDB-ISSUE-388 P5). Classic is the page's own JSX. */
export function SearchDesign(props: SearchDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordSearch {...props} />;
    case 'stats-desk': return <StatsDeskSearch {...props} />;
    case 'club-archive': return <ClubArchiveSearch {...props} />;
  }
}
