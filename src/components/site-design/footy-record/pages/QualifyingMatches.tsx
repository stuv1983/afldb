// components | footy-record QualifyingMatches presentation stub for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { QualifyingMatchesDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/search/qualifying-matches` in Footy Record (AFLDB-ISSUE-388 P5, S1a stub). Classic's empty state has no `h1`, so
 * the stub renders none there (Classic's two lines of text only); the listed state carries the one `h1`. The designed
 * body is written at S2.
 */
export function FootyRecordQualifyingMatches({ rows }: QualifyingMatchesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="search-qualifying-matches">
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
