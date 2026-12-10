// components | Stats Desk seasons index presentation stub carrying the Classic heading
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { SeasonsIndexDesignProps } from '@/components/site-design/pages/types';

/**
 * `/seasons`: the Classic `h1` ("Seasons"). Classic emits no breadcrumb and no JSON-LD here.
 * S1 stub (AFLDB-ISSUE-388 P3): S2 replaces the body with the StatsDesk design and keeps the `h1` text,
 * the JSON-LD blocks and their order.
 */
export const StatsDeskSeasonsIndex: (props: SeasonsIndexDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="seasons-index">
    <h1>Seasons</h1>
  </div>
);
