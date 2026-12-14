// components | club-archive Privacy presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { PrivacyDesignProps } from '@/components/site-design/pages/types-p6';

/**
 * `/privacy` in Club Archive (AFLDB-ISSUE-388 P6, S1a stub): the frame and Classic's one `h1`. Classic renders no
 * `Breadcrumbs` here, so the root carries `data-ds-shell-trail` (R7-388-11), although the shell renders no trail on
 * this route (declared exception, P6-I-6). The text and cookie table are written at S2.
 */
export const ClubArchivePrivacy: (props: PrivacyDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="privacy" data-ds-shell-trail="">
    <h1>Privacy</h1>
  </div>
);
