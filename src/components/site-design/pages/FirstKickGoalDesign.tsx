// components | FirstKickGoal design dispatcher choosing one of three presentations
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

import { ClubArchiveFirstKickGoal } from '@/components/site-design/club-archive/pages/FirstKickGoal';
import { FootyRecordFirstKickGoal } from '@/components/site-design/footy-record/pages/FirstKickGoal';
import type { FirstKickGoalDesignProps } from '@/components/site-design/pages/types-p4';
import { StatsDeskFirstKickGoal } from '@/components/site-design/stats-desk/pages/FirstKickGoal';

/** `/records/first-kick-goal` for a non-Classic design (AFLDB-ISSUE-388 P4). Classic is the page's own JSX. */
export function FirstKickGoalDesign(props: FirstKickGoalDesignProps) {
  switch (props.design) {
    case 'footy-record': return <FootyRecordFirstKickGoal {...props} />;
    case 'stats-desk': return <StatsDeskFirstKickGoal {...props} />;
    case 'club-archive': return <ClubArchiveFirstKickGoal {...props} />;
  }
}
