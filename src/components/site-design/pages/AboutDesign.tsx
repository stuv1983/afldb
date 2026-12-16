// components | About design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveAbout } from '@/components/site-design/club-archive/pages/About';
import { FootyRecordAbout } from '@/components/site-design/footy-record/pages/About';
import type { AboutDesignProps } from '@/components/site-design/pages/types-p6';
import { StatsDeskAbout } from '@/components/site-design/stats-desk/pages/About';

/** `/about` for a non-Classic design (AFLDB-ISSUE-388 P6). Classic is the page's own JSX. */
export function AboutDesign(props: AboutDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordAbout {...props} />;
    case 'stats-desk': return <StatsDeskAbout {...props} />;
    case 'club-archive': return <ClubArchiveAbout {...props} />;
  }
}
