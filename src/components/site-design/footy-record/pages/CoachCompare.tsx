// components | Footy Record coach comparison page frame around the shared view
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { CoachComparisonView } from '@/components/CoachComparisonView';
import type { CoachCompareDesignProps } from '@/components/site-design/pages/types';

/**
 * `/coaches/compare` in the FootyRecord design (AFLDB-ISSUE-388 P3, review 3.5): the page frame around the
 * unchanged `CoachComparisonView`. No heading, eyebrow or trail is added: the view's own `h1` is
 * the one `h1`.
 */
export function FootyRecordCoachCompare({ state }: CoachCompareDesignProps) {
  return (
    <div className="ds-page" data-ds-page="coach-compare">
      <CoachComparisonView state={state} />
    </div>
  );
}
