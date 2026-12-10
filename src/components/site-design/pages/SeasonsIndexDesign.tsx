// components | Seasons index design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveSeasonsIndex } from '@/components/site-design/club-archive/pages/SeasonsIndex';
import { FootyRecordSeasonsIndex } from '@/components/site-design/footy-record/pages/SeasonsIndex';
import type { SeasonsIndexDesignProps } from '@/components/site-design/pages/types';
import { StatsDeskSeasonsIndex } from '@/components/site-design/stats-desk/pages/SeasonsIndex';

/** `/seasons` for a non-Classic design (AFLDB-ISSUE-388 P3). Classic is the page's own JSX. */
export function SeasonsIndexDesign(props: SeasonsIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordSeasonsIndex {...props} />;
    case 'stats-desk': return <StatsDeskSeasonsIndex {...props} />;
    case 'club-archive': return <ClubArchiveSeasonsIndex {...props} />;
  }
}
