// components | Club Archive coaches index presentation stub carrying the Classic heading
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { CoachesIndexDesignProps } from '@/components/site-design/pages/types';

/**
 * `/coaches`: the Classic `h1` ("Coaches"). Classic emits no breadcrumb and no JSON-LD here.
 * S1 stub (AFLDB-ISSUE-388 P3): S2 replaces the body with the ClubArchive design and keeps the `h1` text,
 * the JSON-LD blocks and their order.
 */
export const ClubArchiveCoachesIndex: (props: CoachesIndexDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="coaches-index" data-ds-shell-trail="">
    <h1>Coaches</h1>
  </div>
);
