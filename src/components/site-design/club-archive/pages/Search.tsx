// components | club-archive Search presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { SearchDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/search` in Club Archive (AFLDB-ISSUE-388 P5, S1a stub): the frame and Classic's one `h1`. Classic renders no
 * `Breadcrumbs` here, so the root carries `data-ds-shell-trail` (R7-388-11). The designed body is written at S2. The
 * stub imports no client component and nothing that reads the database, the rate limiter, headers or the session.
 */
export function ClubArchiveSearch({ scope }: SearchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="search" data-ds-shell-trail="">
      <h1>{scope === 'aflw' ? 'Search AFLW' : 'Search'}</h1>
    </div>
  );
}
