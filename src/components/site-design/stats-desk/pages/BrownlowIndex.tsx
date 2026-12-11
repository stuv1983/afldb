// components | Stats Desk Brownlow index presentation: career leaders, winners and multiple winners
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { BrownlowIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { LeadersTable, MultipleTable, WinnersTable } from '@/components/site-design/stats-desk/pages/sd-p4-brownlow';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { formatNumber } from '@/lib/format';

/**
 * `/brownlow` in Stats Desk (AFLDB-ISSUE-388 P4): the head (the intro with its line breaks, then the two panels'
 * described filters as `Leaders: ...` and `Winners: ...`), Classic's own errors, and the three sections in Classic's
 * order. Each filter panel is Classic's `TableFilters` unchanged and carries the OTHER panel's applied values as hidden
 * inputs, so applying one never clears the other. Vote totals, medals and winner votes are Brownlow text exactly as
 * Classic prints them (medals 0 prints Classic's dash, with no not-recorded hook); games is a statistic. The six anchors
 * (`leaders`, `winners`, `multiple` and the search links `brownlow-leaders`, `brownlow-winners`, `multiple-winners`)
 * sit on the section each filter form submits to, or on the wrapper Classic puts around it. Classic emits no breadcrumb.
 */
export function StatsDeskBrownlowIndex({
  intro,
  leaders,
  leaderLimit,
  winners,
  multipleWinners,
  seasonCount,
  leaderFields,
  leaderValues,
  leaderCarried,
  leadersDescribed,
  winnerFields,
  winnerValues,
  winnerCarried,
  winnersDescribed,
  errors,
}: BrownlowIndexDesignProps) {
  const described = leadersDescribed.length > 0 || winnersDescribed.length > 0;
  return (
    <div className="ds-page" data-ds-page="brownlow-index">
      <SdHead title="Brownlow Medal" subline={intro || undefined} preline>
        {described && (
          <p className="ds-subline">
            {leadersDescribed.length > 0 && `Leaders: ${leadersDescribed.join(' · ')}`}
            {leadersDescribed.length > 0 && winnersDescribed.length > 0 && ' · '}
            {winnersDescribed.length > 0 && `Winners: ${winnersDescribed.join(' · ')}`}
          </p>
        )}
      </SdHead>

      <FilterErrors errors={errors} />

      <div className="ds-board">
        <div id="brownlow-leaders">
          <SdSection
            id="leaders"
            title="Career vote leaders"
            note={leaders.total > leaderLimit
              ? `Top ${leaderLimit} of ${formatNumber(leaders.total)}`
              : `${formatNumber(leaders.total)} players`}
            filters={(
              <TableFilters
                action="/brownlow"
                anchor="leaders"
                fields={leaderFields}
                values={leaderValues}
                title="Filter career leaders"
                hidden={winnerCarried}
              />
            )}
          >
            {leaders.rows.length === 0 ? (
              <SdEmpty title="No players match those filters">Try widening the vote or games range.</SdEmpty>
            ) : (
              <LeadersTable rows={leaders.rows} />
            )}
          </SdSection>
        </div>

        <div id="brownlow-winners">
          <SdSection
            id="winners"
            title="Winners by season"
            note={`${winners.length} winners`}
            filters={(
              <TableFilters
                action="/brownlow"
                anchor="winners"
                fields={winnerFields}
                values={winnerValues}
                title="Filter winners"
                hidden={leaderCarried}
              />
            )}
          >
            {winners.length === 0 ? (
              <SdEmpty title="No winners match those filters">Try widening the season range or clearing the club.</SdEmpty>
            ) : (
              <WinnersTable rows={winners} seasonCount={seasonCount} />
            )}
          </SdSection>
        </div>

        <div id="multiple-winners">
          <SdSection id="multiple" title="Multiple winners" note={`${multipleWinners.length} players`}>
            {multipleWinners.length === 0 ? (
              <SdEmpty title="No multiple winners found" />
            ) : (
              <MultipleTable rows={multipleWinners} />
            )}
          </SdSection>
        </div>
      </div>
    </div>
  );
}
