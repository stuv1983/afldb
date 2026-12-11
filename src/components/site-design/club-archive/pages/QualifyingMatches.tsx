// components | club-archive QualifyingMatches presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { QualifyingMatchesDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/search/qualifying-matches` in Club Archive (AFLDB-ISSUE-388 P5, S1a stub). Classic's empty state has no `h1`, so
 * the stub renders none there (Classic's two lines of text only); the listed state carries the one `h1`. Classic
 * renders no `Breadcrumbs` here, so the root carries `data-ds-shell-trail` (R7-388-11). The designed body is written at S2.
 */
export function ClubArchiveQualifyingMatches({ rows }: QualifyingMatchesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="search-qualifying-matches" data-ds-shell-trail="">
      {rows.length === 0 ? (
        <div className="empty">
          <h2>No qualifying matches</h2>
          <p>No matches match the requested criteria.</p>
        </div>
      ) : (
        <h1>Qualifying Matches</h1>
      )}
    </div>
  );
}
