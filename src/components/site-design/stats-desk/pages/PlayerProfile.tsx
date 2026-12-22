// components | Stats Desk player profile presentation: head, career strip, season table, sections
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { CollapsiblePanel } from '@/components/CollapsiblePanel';
import { JsonLd } from '@/components/JsonLd';
import { hasFamilyContent, PlayerFamilyCard } from '@/components/PlayerFamilyCard';
import { PlayerAfterSirenEvents } from '@/components/PlayerAfterSirenEvents';
import { PlayerCoachingCareer } from '@/components/PlayerCoachingCareer';
import type { PlayerProfileDesignProps } from '@/components/site-design/pages/types';
import { DsStatTable } from '@/components/site-design/primitives/DsStatTable';
import { StatGroupSwitcher } from '@/components/site-design/primitives/StatGroupSwitcher';
import { AddToCompare } from '@/components/site-design/stats-desk/AddToCompare';
import { PlayerHonoursList } from '@/components/site-design/stats-desk/pages/PlayerHonoursList';
import {
  Biography,
  BrownlowTable,
  CareerStrip,
  ClubStints,
  DraftHistory,
} from '@/components/site-design/stats-desk/pages/PlayerProfileSections';
import { PROFILE_MATCH_COLUMNS, SEASON_COLUMNS } from '@/components/site-design/stats-desk/pages/sd-columns';
import { SdClubLink, SdCrumbs } from '@/components/site-design/stats-desk/pages/sd-parts';
import { formatNumber, playerPath } from '@/lib/format';

/**
 * Stats Desk player profile (AFLDB-ISSUE-388 P2, SPEC section 3): a research-tool page. The head carries the one
 * `h1`, the clubs as they were named, the Classic lede, and the compare control; a six-figure career strip follows;
 * "Season by season" comes next, with the phone stat-group switcher (no client JavaScript: radios and `:has()`).
 * Every Classic section is rendered, in native `<details>` panels (the same `h2`s as Classic). The page runs no
 * query: everything arrives as props.
 */
export function StatsDeskPlayerProfile({
  player,
  clubs,
  seasons,
  brownlow,
  matches,
  matchPageSize,
  honours,
  draftHistory,
  family,
  coachingCareer,
  coachOrganizations,
  afterSirenEvents,
  lede,
  careerStatus,
  partialDisposals,
  captaincyByClub,
  coachingCareerPath,
  playerSchema,
  breadcrumbs,
  draftNotes,
}: PlayerProfileDesignProps) {
  const profilePath = playerPath(player.slug, player.id);

  return (
    <div className="ds-page" data-ds-page="player-profile">
      <SdCrumbs items={breadcrumbs} />
      <JsonLd data={playerSchema} />

      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>{player.displayName}</h1>
          <p className="ds-subline">
            {clubs.map((c, i) => (
              <span key={c.clubId}>
                {i > 0 && ' · '}
                <SdClubLink slug={c.clubSlug} name={c.clubName} />
              </span>
            ))}
            {clubs.length > 0 && ' · '}
            <span data-career-years="">{careerStatus.years}</span>
            {careerStatus.status && (
              <>
                {' · '}
                <span data-career-status={careerStatus.status.kind}>{careerStatus.status.text}</span>
              </>
            )}
          </p>
        </div>
        <div className="ds-actions">
          <AddToCompare playerId={player.id} playerName={player.displayName} />
        </div>
      </header>

      <p className="ds-lede">{lede}</p>
      <p className="ds-links">
        <Link href={`/players/compare?a=${player.id}`}>Compare with another player →</Link>
        {coachingCareerPath && (
          <>
            {' · '}
            <Link href={coachingCareerPath}>View coaching career →</Link>
          </>
        )}
      </p>

      {careerStatus.debutNote && <p className="ds-notice">{careerStatus.debutNote}</p>}

      <CareerStrip player={player} partialDisposals={partialDisposals} />

      {partialDisposals && (
        <p className="ds-notice">
          Detailed statistics such as disposals were not recorded for the whole of this
          player’s career. Totals cover only the games in which each statistic was
          collected; “n/r” means the statistic was not recorded, not zero.
        </p>
      )}

      <div className="ds-sections">
        <section className="ds-section">
          <CollapsiblePanel title="Season by season">
            <div data-ds-table="seasons">
              <StatGroupSwitcher
                id="seasons"
                columns={SEASON_COLUMNS}
                rows={[...seasons].sort((a, b) => b.season - a.season)}
                rowKey={(s) => s.season}
                ariaLabel="Season by season statistics"
                glyph="nr"
              />
            </div>
          </CollapsiblePanel>
        </section>

        {draftHistory.length > 0 && (
          <section className="ds-section">
            <CollapsiblePanel title="Draft & recruitment">
              <DraftHistory rows={draftHistory} notes={draftNotes} />
            </CollapsiblePanel>
          </section>
        )}

        {clubs.length > 1 && (
          <section className="ds-section">
            <CollapsiblePanel title="Clubs">
              <ClubStints clubs={clubs} />
            </CollapsiblePanel>
          </section>
        )}

        {honours.total > 0 && (
          <section className="ds-section">
            <CollapsiblePanel title="Honours">
              <PlayerHonoursList honours={honours} captaincyByClub={captaincyByClub} />
            </CollapsiblePanel>
          </section>
        )}

        <section className="ds-section">
          <CollapsiblePanel title="Career & Biography">
            <Biography player={player} />
          </CollapsiblePanel>
        </section>

        {brownlow.length > 0 && (
          <section className="ds-section">
            <p className="ds-section-note">Season vote totals from the official count, available from 1924.</p>
            <CollapsiblePanel title="Brownlow Medal">
              <BrownlowTable rows={brownlow} />
            </CollapsiblePanel>
          </section>
        )}

        <section className="ds-section">
          <CollapsiblePanel title="Match log">
            <div data-ds-table="matches">
              <DsStatTable
                columns={PROFILE_MATCH_COLUMNS}
                rows={matches.rows}
                rowKey={(m) => m.matchId}
                ariaLabel="Most recent matches"
                glyph="nr"
                caption={
                  matches.total > matchPageSize
                    ? `Most recent ${matchPageSize} of ${formatNumber(matches.total)} matches`
                    : `${formatNumber(matches.total)} matches`
                }
              />
            </div>
            {matches.total > matchPageSize && (
              <p className="ds-links">
                <Link className="ds-link-button" href={`${profilePath}/matches`}>
                  View all {formatNumber(matches.total)} matches →
                </Link>
              </p>
            )}
          </CollapsiblePanel>
        </section>

        {hasFamilyContent(family) && (
          <section className="ds-section ds-context">
            <PlayerFamilyCard playerId={player.id} family={family} />
          </section>
        )}

        {coachingCareer && (
          <section className="ds-section ds-context">
            <PlayerCoachingCareer career={coachingCareer} organizations={coachOrganizations} />
          </section>
        )}

        {afterSirenEvents.length > 0 && (
          <section className="ds-section ds-context">
            <PlayerAfterSirenEvents events={afterSirenEvents} />
          </section>
        )}
      </div>
    </div>
  );
}
