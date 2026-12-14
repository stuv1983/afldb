// components | footy-record Privacy presentation stub for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactElement } from 'react';

import type { PrivacyDesignProps } from '@/components/site-design/pages/types-p6';

/** `/privacy` in Footy Record (AFLDB-ISSUE-388 P6, S1a stub): the frame and Classic's one `h1`. The text and cookie table are written at S2. */
export const FootyRecordPrivacy: (props: PrivacyDesignProps) => ReactElement = () => (
  <div className="ds-page" data-ds-page="privacy">
    <h1>Privacy</h1>
  </div>
);
