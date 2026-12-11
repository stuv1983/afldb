// components | Round label with AFLDB round aside primitive for designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { aflDbRoundAside, NOT_RECORDED } from '@/lib/format';

/**
 * The source's round label verbatim, plus " (AFLDB Round N)" beside it where
 * AFLDB's round differs (AFLDB-ISSUE-384, owner decision 7 Dec 2026). The
 * decision is `aflDbRoundAside`'s alone; this only renders it. Pure: no data
 * loading. A missing label renders the not-recorded dash, never an invented
 * round.
 *
 * An optional, nullable `href` (AFLDB-ISSUE-388 P4) links ONLY the source
 * label, as Classic's first-kick-goal round cell does: the aside stays
 * outside the link. A null `href` prints the label unlinked, and a null label
 * prints the dash with no link whatever `href` is.
 */
export function RoundLabel({
  roundRaw,
  matchRoundNumber,
  href,
}: {
  roundRaw: string | null;
  matchRoundNumber: number | null;
  href?: string | null;
}) {
  if (roundRaw === null) return <>{NOT_RECORDED}</>;
  const aside = aflDbRoundAside(roundRaw, matchRoundNumber);
  return (
    <>
      {href ? <Link href={href}>{roundRaw}</Link> : roundRaw}
      {aside === null ? null : (
        <>
          {' '}
          <span className="muted">({aside})</span>
        </>
      )}
    </>
  );
}
