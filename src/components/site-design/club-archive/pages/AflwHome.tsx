// components | club-archive AflwHome presentation: the AFLW catalogue front page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ReactNode } from 'react';

import { SearchBox } from '@/components/SearchBox';
import {
  BrowseSection,
  HomeNotice,
  OverviewStrip,
  RecordSection,
  TryChips,
  VaultSection,
} from '@/components/site-design/club-archive/pages/p6-home-parts';
import { Kicker } from '@/components/site-design/club-archive/pages/parts';
import type { AflwHomeDesignProps } from '@/components/site-design/pages/types-p6';
import { homeSectionRows, type HomeSectionId } from '@/lib/site-settings';

/**
 * `/aflw` in Club Archive (AFLDB-ISSUE-388 P6). Classic renders no `Breadcrumbs` here, so the root carries
 * `data-ds-shell-trail` (R7-388-11). The hero is a catalogue line, Classic's `h1` and tagline, Classic's own `SearchBox`
 * (`scope="aflw"`, the configured placeholders; the design header search stays the shell's, OD-1) and the "Try" chips.
 * Sections follow `visible` in Classic's order and rows (a hidden section was never loaded): the figures strip, "From the
 * vault", "Record of the week" and "Browse the record", then the closing notice. AFLW is a separate competition: every
 * count, link and season label comes from the AFLW props, and the one AFL link is Classic's own "AFL" card.
 */
export function ClubArchiveAflwHome({
  visible,
  leaderCategory,
  overview,
  vault,
  leaders,
  current,
  latest,
  firstYear,
  top,
  searchPlaceholders,
  searchInterval,
  searchAnimation,
}: AflwHomeDesignProps) {
  const sections: Record<HomeSectionId, ReactNode> = {
    stats: <OverviewStrip overview={overview} />,
    vault: <VaultSection vault={vault} latest={latest} overview={overview} />,
    record: <RecordSection leaderCategory={leaderCategory} leaders={leaders} firstYear={firstYear} top={top} />,
    browse: <BrowseSection />,
  };

  return (
    <div className="ds-page" data-ds-page="aflw-home" data-ds-shell-trail="">
      <header className="ds-ca-head ds-ca-hero">
        <Kicker>AFLW · The women’s competition, filed on its own</Kicker>
        <h1>Every player. Every game. Since {firstYear}.</h1>
        <p className="ds-ca-lede">
          The women’s competition, held separately from the AFL record because it is a
          separate competition — its own seasons, its own clubs and its own statistics.
        </p>

        <div className="ds-ca-enquiry ds-p6-search">
          <SearchBox
            scope="aflw"
            placeholders={searchPlaceholders}
            intervalSeconds={searchInterval}
            animation={searchAnimation}
          />
        </div>

        <TryChips latest={latest} />
      </header>

      {homeSectionRows(visible).map((row) => (
        row.length > 1 ? (
          <div className="ds-ca-split" key={row.join()}>
            {row.map((id) => <div key={id}>{sections[id]}</div>)}
          </div>
        ) : (
          <div key={row[0]}>{sections[row[0]]}</div>
        )
      ))}

      <HomeNotice current={current} />
    </div>
  );
}
