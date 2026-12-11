// components | footy-record HallOfFame presentation stub awaiting its S2 body
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { HallOfFameDesignProps } from '@/components/site-design/pages/types-p4';

/** `/hall-of-fame` in Footy Record (AFLDB-ISSUE-388 P4 S1a stub): Classic's trail and `h1` only. */
export function FootyRecordHallOfFame({ breadcrumbs }: HallOfFameDesignProps) {
  return (
    <div className="ds-page" data-ds-page="hall-of-fame">
      <Breadcrumbs items={breadcrumbs} />
      <h1>Australian Football Hall of Fame</h1>
    </div>
  );
}
