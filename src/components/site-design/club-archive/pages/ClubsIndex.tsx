// components | Club Archive clubs index presentation stub carrying the Classic heading
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { ClubsIndexDesignProps } from '@/components/site-design/pages/types';

/**
 * `/clubs`: the Classic `h1` ("Clubs"). Classic emits no breadcrumb and no JSON-LD here.
 * S1 stub (AFLDB-ISSUE-388 P3): S2 replaces the body with the ClubArchive design and keeps the `h1` text,
 * the JSON-LD blocks and their order.
 */
export const ClubArchiveClubsIndex: (props: ClubsIndexDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="clubs-index" data-ds-shell-trail="">
    <h1>Clubs</h1>
  </div>
);
