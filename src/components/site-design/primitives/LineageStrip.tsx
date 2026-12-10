// components | Club lineage trail with a text label for every step
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import {
  CLUB_LINEAGE_KIND_LABEL,
  formatClubEra,
  type ClubLineageStep,
} from '@/lib/club-lineage';

/**
 * The Club Archive lineage strip (AFLDB-ISSUE-388 3.9, plan I-8): the steps from
 * `buildClubLineage()` as an ordered trail, e.g. Fitzroy and Brisbane Bears, then
 * Brisbane Lions. Every step names itself, its era and what it is in words
 * ("merged", "renamed", "relocated", "interim name", "current", "folded"), so the
 * relationship never rests on an arrow alone; design CSS may draw separators.
 * A null year renders nothing (never 0). Fewer than two steps renders nothing: a
 * club with no predecessor or successor has no trail.
 *
 * Markup: `ol.ds-lineage[data-ds-lineage]` of `li.ds-lineage-step`
 * (`data-ds-lineage-kind`, `data-ds-lineage-slug`, `aria-current="true"` on the
 * subject club), each holding `.ds-lineage-name`, `.ds-lineage-era` (omitted when
 * both years are null) and `.ds-lineage-kind`.
 */
export function LineageStrip({
  steps,
  ariaLabel = 'Club lineage',
}: {
  steps: readonly ClubLineageStep[];
  ariaLabel?: string;
}) {
  if (steps.length < 2) return null;
  return (
    <ol className="ds-lineage" aria-label={ariaLabel} data-ds-lineage="">
      {steps.map((step) => {
        const era = formatClubEra(step.firstSeason, step.lastSeason);
        return (
          <li
            key={step.clubId}
            className="ds-lineage-step"
            data-ds-lineage-kind={step.kind}
            data-ds-lineage-slug={step.clubSlug}
            aria-current={step.subject ? 'true' : undefined}
          >
            <span className="ds-lineage-name">{step.name}</span>
            {era === null ? null : <span className="ds-lineage-era">{era}</span>}
            <span className="ds-lineage-kind">{CLUB_LINEAGE_KIND_LABEL[step.kind]}</span>
          </li>
        );
      })}
    </ol>
  );
}
