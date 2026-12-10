// components | Footy Record player profile presentation stub
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { PlayerProfileDesignProps } from '@/components/site-design/pages/types';

/** STUB (P2 S1): the Classic `h1`, trail and JSON-LD only; the S2 worker for this design replaces the body. */
export function FootyRecordPlayerProfile({ player, breadcrumbs, playerSchema }: PlayerProfileDesignProps) {
  return (
    <div className="ds-page" data-ds-page="player-profile">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={playerSchema} />
      <h1>{player.displayName}</h1>
    </div>
  );
}
