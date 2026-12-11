// components | Club Archive coach comparison page frame around the shared view
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { CoachComparisonView } from '@/components/CoachComparisonView';
import type { CoachCompareDesignProps } from '@/components/site-design/pages/types';

/**
 * `/coaches/compare` in the ClubArchive design (AFLDB-ISSUE-388 P3, review 3.5): the page frame around the
 * unchanged `CoachComparisonView`. No heading, eyebrow or trail is added: the view's own `h1` is
 * the one `h1`. It carries `data-ds-shell-trail` because Classic renders no `Breadcrumbs` here (R7-388-11).
 */
export function ClubArchiveCoachCompare({ state }: CoachCompareDesignProps) {
  return (
    <div className="ds-page" data-ds-page="coach-compare" data-ds-shell-trail="">
      <CoachComparisonView state={state} />
    </div>
  );
}
