// components | Key under a design table naming its not-recorded glyph
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { NOT_RECORDED } from '@/lib/format';

import type { StatGlyph } from './StatValue';

/**
 * The visible text of each glyph. It mirrors `StatValue`'s own table; a test renders
 * `StatValue` for every glyph and compares, so the two cannot drift apart.
 */
const KEY_GLYPH_TEXT: Record<StatGlyph, string> = {
  dash: NOT_RECORDED,
  nr: 'n/r',
  'not-rec': 'not rec.',
};

/**
 * The key under a design table (AFLDB-ISSUE-388 3.9): names the glyph the design
 * uses for a statistic that was never recorded, and says a recorded zero is a
 * real zero. Plain text only: it carries no `data-not-recorded`, so it is never
 * counted as a not-recorded cell. Hook: `[data-ds-nr-key]`; classes `ds-nr-key`,
 * `ds-nr-key-glyph`.
 */
export function NotRecordedKey({ glyph }: { glyph: StatGlyph }) {
  return (
    <p className="ds-nr-key" data-ds-nr-key="">
      <span className="ds-nr-key-glyph">{KEY_GLYPH_TEXT[glyph]}</span> means not recorded. A recorded
      zero is shown as 0.
    </p>
  );
}
