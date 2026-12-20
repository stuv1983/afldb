// lib | Coach index summary sentence for not-recorded games
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { formatNumber } from '@/lib/format';

/**
 * The sentence under the `/coaches` heading, shared by Classic and the three designs (AFLDB-ISSUE-404, owner
 * decision 20 Dec 2026: "approved, show "not recorded" instead of 0").
 *
 * `listCoaches` reports `games: null` for a coach with no `match_coaches` row: AFLDB records no match for that person,
 * which is not the same as having coached none, so the list shows "not recorded" (the dash) and never 0. The sentence
 * "N people have coached a VFL/AFL match" is therefore true only for the coaches WITH a recorded match, so N counts
 * exactly those. Coaches with no recorded match are still listed (and still counted in the "found" note, which counts
 * table rows) and are named once, in the same paragraph, only when there is at least one. The wording names no glyph: each
 * design's own key explains its not-recorded mark, and the design parity suite forbids dash wording. When none is unrecorded the
 * text is byte-for-byte the sentence this page always had.
 */
export function coachIndexSummary(coaches: readonly { games: number | null }[]): string {
  const recorded = coaches.filter((c) => c.games !== null).length;
  const notRecorded = coaches.length - recorded;
  const base = `${formatNumber(recorded)} people have coached a VFL/AFL match.`;
  if (notRecorded === 0) return base;
  const are = notRecorded === 1 ? 'is' : 'are';
  return `${base} ${formatNumber(notRecorded)} more ${are} listed with no match recorded.`;
}
