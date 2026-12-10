// components | Footy Record club comparison page frame around the shared view
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { ClubCompareBusy } from '@/app/clubs/compare/busy';
import { ClubComparisonView } from '@/components/ClubComparisonView';
import type { ClubCompareDesignProps } from '@/components/site-design/pages/types';

/**
 * `/clubs/compare` in the FootyRecord design (AFLDB-ISSUE-388 P3, review 3.5): the page frame around the
 * unchanged `ClubComparisonView` (or `ClubCompareBusy` for the busy state). No heading, eyebrow or
 * trail is added: the view's own `h1` is the one `h1`.
 */
export function FootyRecordClubCompare({ state }: ClubCompareDesignProps) {
  return (
    <div className="ds-page" data-ds-page="club-compare">
      {state.kind === 'busy' ? <ClubCompareBusy state={state} /> : <ClubComparisonView state={state} />}
    </div>
  );
}
