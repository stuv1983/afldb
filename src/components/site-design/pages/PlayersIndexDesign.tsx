// components | PlayersIndex design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchivePlayersIndex } from '@/components/site-design/club-archive/pages/PlayersIndex';
import { FootyRecordPlayersIndex } from '@/components/site-design/footy-record/pages/PlayersIndex';
import type { PlayersIndexDesignProps } from '@/components/site-design/pages/types-p5';
import { StatsDeskPlayersIndex } from '@/components/site-design/stats-desk/pages/PlayersIndex';

/** `/players` for a non-Classic design (AFLDB-ISSUE-388 P5). Classic is the page's own JSX. */
export function PlayersIndexDesign(props: PlayersIndexDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordPlayersIndex {...props} />;
    case 'stats-desk': return <StatsDeskPlayersIndex {...props} />;
    case 'club-archive': return <ClubArchivePlayersIndex {...props} />;
  }
}
