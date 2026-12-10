// components | Home page design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { ClubArchiveHome } from '@/components/site-design/club-archive/pages/Home';
import { FootyRecordHome } from '@/components/site-design/footy-record/pages/Home';
import type { HomeDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskHome } from '@/components/site-design/stats-desk/pages/Home';

/** `/` for a non-Classic design (AFLDB-ISSUE-388 P2). Classic is the page's own JSX. */
export function HomeDesign(props: HomeDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordHome {...props} />;
    case 'stats-desk': return <StatsDeskHome {...props} />;
    case 'club-archive': return <ClubArchiveHome {...props} />;
  }
}
