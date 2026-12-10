// components | Not-recorded aware statistic cell primitive for site designs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { formatStat, NOT_RECORDED } from '@/lib/format';

/** The glyph a design may show for a statistic that was not recorded. */
export type StatGlyph = 'dash' | 'nr' | 'not-rec';

const GLYPHS: Record<StatGlyph, string> = {
  dash: NOT_RECORDED,
  nr: 'n/r',
  'not-rec': 'not rec.',
};

/**
 * A statistic cell value for the site designs (AFLDB-ISSUE-388 3.9).
 *
 * "Not recorded" is decided by `value === null || value === undefined` and
 * nothing else: never by falsiness and never by inspecting the formatted text,
 * so a recorded `0` renders `0` in every design. The text comes from
 * `formatStat`; a design may swap the glyph, and the not-recorded branch always
 * carries a visually hidden "not recorded" plus `data-not-recorded`, so the
 * meaning survives the glyph. With no `glyph` the visible text is exactly what
 * `formatStat` returns (the Classic text).
 *
 * BROWNLOW FIGURES MUST NEVER USE THIS COMPONENT. Their absence has several
 * distinct meanings (no medal, not yet verified, not collected) that this
 * component would collapse into one; they stay on `formatBrownlow`.
 */
export function StatValue({
  value,
  glyph,
  className,
}: {
  value: number | null | undefined;
  glyph?: StatGlyph;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return (
      <span className={className} data-not-recorded="">
        <span aria-hidden="true">{glyph ? GLYPHS[glyph] : formatStat(value)}</span>
        <span className="visually-hidden">not recorded</span>
      </span>
    );
  }
  return <span className={className}>{formatStat(value)}</span>;
}
