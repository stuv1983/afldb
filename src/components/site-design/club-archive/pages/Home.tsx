// components | Club Archive home page presentation stub
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { JsonLd } from '@/components/JsonLd';
import type { HomeDesignProps } from '@/components/site-design/pages/types';

/** STUB (P2 S1): the Classic `h1` and JSON-LD only; the S2 worker for this design replaces the body. */
export function ClubArchiveHome({ overview, websiteSchema }: HomeDesignProps) {
  return (
    <div className="ds-page" data-ds-page="home">
      <JsonLd data={websiteSchema} />
      <h1>{`Every player. Every game. Since ${overview.firstSeason}.`}</h1>
    </div>
  );
}
