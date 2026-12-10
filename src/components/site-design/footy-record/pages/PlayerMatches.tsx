// components | Footy Record player match log presentation stub
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { PlayerMatchesDesignProps } from '@/components/site-design/pages/types';

/** STUB (P2 S1): the Classic `h1` and trail only; the S2 worker for this design replaces the body. */
export function FootyRecordPlayerMatches({ player, breadcrumbs }: PlayerMatchesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="player-matches">
      <Breadcrumbs items={breadcrumbs} />
      <h1>{`${player.displayName} — Match Log`}</h1>
    </div>
  );
}
