// components | Round label with AFLDB round aside primitive for designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { aflDbRoundAside, NOT_RECORDED } from '@/lib/format';

/**
 * The source's round label verbatim, plus " (AFLDB Round N)" beside it where
 * AFLDB's round differs (AFLDB-ISSUE-384, owner decision 7 Dec 2026). The
 * decision is `aflDbRoundAside`'s alone; this only renders it. Pure: no data
 * loading. A missing label renders the not-recorded dash, never an invented
 * round.
 */
export function RoundLabel({
  roundRaw,
  matchRoundNumber,
}: {
  roundRaw: string | null;
  matchRoundNumber: number | null;
}) {
  if (roundRaw === null) return <>{NOT_RECORDED}</>;
  const aside = aflDbRoundAside(roundRaw, matchRoundNumber);
  return (
    <>
      {roundRaw}
      {aside === null ? null : (
        <>
          {' '}
          <span className="muted">({aside})</span>
        </>
      )}
    </>
  );
}
