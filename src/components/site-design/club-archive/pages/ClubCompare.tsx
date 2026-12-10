// components | Club Archive club comparison page frame around the shared view
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { ClubCompareBusy } from '@/app/clubs/compare/busy';
import { ClubComparisonView } from '@/components/ClubComparisonView';
import type { ClubCompareDesignProps } from '@/components/site-design/pages/types';

/**
 * `/clubs/compare` in the ClubArchive design (AFLDB-ISSUE-388 P3, review 3.5): the page frame around the
 * unchanged `ClubComparisonView` (or `ClubCompareBusy` for the busy state). No heading, eyebrow or
 * trail is added: the view's own `h1` is the one `h1`. It carries `data-ds-shell-trail` because Classic renders no `Breadcrumbs` here (R7-388-11).
 */
export function ClubArchiveClubCompare({ state }: ClubCompareDesignProps) {
  return (
    <div className="ds-page" data-ds-page="club-compare" data-ds-shell-trail="">
      {state.kind === 'busy' ? <ClubCompareBusy state={state} /> : <ClubComparisonView state={state} />}
    </div>
  );
}
