// components | PlayersCompare design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchivePlayersCompare } from '@/components/site-design/club-archive/pages/PlayersCompare';
import { FootyRecordPlayersCompare } from '@/components/site-design/footy-record/pages/PlayersCompare';
import type { PlayersCompareDesignProps } from '@/components/site-design/pages/types-p5';
import { StatsDeskPlayersCompare } from '@/components/site-design/stats-desk/pages/PlayersCompare';

/**
 * `/players/compare` for a non-Classic design (AFLDB-ISSUE-388 P5, plan 15.4 option b). One dispatcher for the three
 * states (`pick`, `same`, `comparison`); each state is reached by its own branch in the page, carrying only that
 * state's inputs. Classic is the page's own JSX.
 */
export function PlayersCompareDesign(props: PlayersCompareDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordPlayersCompare {...props} />;
    case 'stats-desk': return <StatsDeskPlayersCompare {...props} />;
    case 'club-archive': return <ClubArchivePlayersCompare {...props} />;
  }
}
