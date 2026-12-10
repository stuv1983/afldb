// components | Club Archive seasons index presentation stub carrying the Classic heading
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { SeasonsIndexDesignProps } from '@/components/site-design/pages/types';

/**
 * `/seasons`: the Classic `h1` ("Seasons"). Classic emits no breadcrumb and no JSON-LD here.
 * S1 stub (AFLDB-ISSUE-388 P3): S2 replaces the body with the ClubArchive design and keeps the `h1` text,
 * the JSON-LD blocks and their order.
 */
export const ClubArchiveSeasonsIndex: (props: SeasonsIndexDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="seasons-index" data-ds-shell-trail="">
    <h1>Seasons</h1>
  </div>
);
