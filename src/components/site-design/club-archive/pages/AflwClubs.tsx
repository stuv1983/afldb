// components | club-archive AflwClubs presentation: the register of AFLW clubs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import { P6Table, routeKey } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, Dash, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwClubsDesignProps } from '@/components/site-design/pages/types-p6';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { aflwClubPath, formatPercentage } from '@/lib/format';

type ClubRow = AflwClubsDesignProps['clubs'][number];

/**
 * `/aflw/clubs` in Club Archive (AFLDB-ISSUE-388 P6). Classic's trail here is a hand-written `nav`, so the root carries
 * `data-ds-shell-trail`. One section (`#club-records`, where the filter form returns): Classic's `TableFilters`, then the
 * table or the empty block. The club column is the pinned row identity; the first-to-last season label Classic prints under
 * the name is its own column ("Span"). Counts are typed numbers (a recorded zero prints `0`); the win percentage and the
 * premierships are Classic's text, which is a dash where there is nothing to show (an absent value, never a statistic).
 */
export function ClubArchiveAflwClubs({ clubs, seasonLabels, fields, values, described }: AflwClubsDesignProps) {
  const columns: DsColumn<ClubRow>[] = [
    textCol('club', 'Club', (club) => <Link href={aflwClubPath(club.code)}>{club.name}</Link>, { rowHeader: true }),
    textCol('span', 'Span', (club) => (
      <span className="ds-ca-nowrap">
        {seasonLabels.get(club.firstSeasonOrdinal)}
        {club.firstSeasonOrdinal !== club.lastSeasonOrdinal
          && `–${seasonLabels.get(club.lastSeasonOrdinal)}`}
      </span>
    )),
    statCol('seasons', 'Seasons', (club) => club.seasonsContested),
    statCol('played', 'Played', (club) => club.matches),
    textCol('wdl', 'W–D–L', (club) => <span className="ds-ca-nowrap">{club.wins}–{club.draws}–{club.losses}</span>, { align: 'end' }),
    textCol('winPct', 'Win %', (club) => (
      club.matches > 0 ? formatPercentage((club.wins / club.matches) * 100) : <Dash />
    ), { align: 'end' }),
    statCol('finals', 'Finals', (club) => club.finals),
    textCol('prem', 'Premierships', (club) => (club.premierships > 0 ? <strong>{club.premierships}</strong> : <Dash />), { abbr: 'Prem', align: 'end' }),
    statCol('for', 'Points for', (club) => club.pointsFor, { abbr: 'For' }),
    statCol('against', 'Points against', (club) => club.pointsAgainst, { abbr: 'Against' }),
  ];

  return (
    <div className="ds-page" data-ds-page="aflw-clubs" data-ds-shell-trail="">
      <CaPageHead
        kicker="AFLW · Register of clubs"
        title="AFLW Clubs"
        lede={`${clubs.length} clubs${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      <FilterErrors errors={values.errors} />

      <CaSection id="club-records" title="Club records" note={`${clubs.length} matching`}>
        <div className="ds-ca-filters">
          <TableFilters action="/aflw/clubs" anchor="club-records" fields={fields} values={values} />
        </div>
        {clubs.length === 0 ? (
          <EmptyState title="No clubs match those filters">Try widening a range or clearing the name.</EmptyState>
        ) : (
          <P6Table
            id="clubs"
            ariaLabel="AFLW club records"
            columns={columns}
            rows={clubs}
            rowKey={(club) => routeKey(club.code)}
            caption={
              'Club names are the current ones. The source applies them to every '
              + 'season it publishes, so a 2017 match already reads Kuwarna rather '
              + 'than Adelaide; no AFLW rename history exists in this data.'
            }
          />
        )}
      </CaSection>
    </div>
  );
}
