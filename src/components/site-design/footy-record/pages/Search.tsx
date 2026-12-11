// components | footy-record Search presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { SearchDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/search` in Footy Record (AFLDB-ISSUE-388 P5, S1a stub): the frame and Classic's one `h1`. The designed body
 * (`SearchBox`, `NlAnswerSection` and the result sections, reused unchanged) is written at S2. The stub imports no
 * client component and nothing that reads the database, the rate limiter, headers or the session.
 */
export function FootyRecordSearch({ scope }: SearchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="search">
      <h1>{scope === 'aflw' ? 'Search AFLW' : 'Search'}</h1>
    </div>
  );
}
