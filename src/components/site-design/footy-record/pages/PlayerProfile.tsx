// components | Footy Record player profile presentation: programme player page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { PlayerAfterSirenEvents } from '@/components/PlayerAfterSirenEvents';
import { PlayerCoachingCareer } from '@/components/PlayerCoachingCareer';
import { hasFamilyContent, PlayerFamilyCard } from '@/components/PlayerFamilyCard';
import type { PlayerProfileDesignProps } from '@/components/site-design/pages/types';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { formatDate, formatNumber, playerPath } from '@/lib/format';

import { FR_GLYPH, FrClub } from './fr-parts';
import { FrHonours } from './ProfileHonours';
import {
  FrBrownlowTable,
  FrClubsTable,
  FrDraftHistory,
  FrProfileMatchLog,
  FrSeasonTable,
} from './ProfileTables';

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="ds-fr-section" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}

function NotRecorded() {
  return <span className="not-recorded">Not recorded</span>;
}

/** One figure of the career strip; `cell` marks it as a hooked statistic or Brownlow cell. */
function Figure({
  label,
  cell,
  kind,
  note,
  children,
}: {
  label: string;
  cell?: string;
  kind?: 'stat' | 'brownlow';
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd data-ds-col={cell} data-ds-kind={kind} data-ds-align={cell ? 'end' : undefined}>
        {children}
      </dd>
      {note && <dd className="ds-fr-figure-note">{note}</dd>}
    </div>
  );
}

/**
 * The Footy Record player page (AFLDB-ISSUE-388 P2). Every Classic section appears, in the board's
 * order (header, career figures, season by season first); the reader's section re-ordering is
 * not offered (declared dropped). Statistics are `StatValue` cells with the `n/r` glyph; Brownlow
 * text is Classic's, verbatim. Best games moved into the career figures, where the career hooks
 * live; the biography keeps the facts that are not statistics.
 */
export function FootyRecordPlayerProfile({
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
  const showFamily = hasFamilyContent(family);
  const jump = [
    { id: 'season-by-season', label: 'Season by season', show: true },
    { id: 'career', label: 'Career & Biography', show: true },
    { id: 'honours', label: 'Honours', show: honours.total > 0 },
    { id: 'draft', label: 'Draft & recruitment', show: draftHistory.length > 0 },
    { id: 'clubs', label: 'Clubs', show: clubs.length > 1 },
    { id: 'brownlow-medal', label: 'Brownlow Medal', show: brownlow.length > 0 },
    { id: 'match-log', label: 'Match log', show: true },
    { id: 'family', label: 'Family', show: showFamily },
    { id: 'coaching-career', label: 'Coaching Career', show: coachingCareer !== null },
    { id: 'after-siren', label: 'After-the-siren', show: afterSirenEvents.length > 0 },
  ].filter((entry) => entry.show);

  return (
    <div className="ds-page ds-fr-profile" data-ds-page="player-profile">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={playerSchema} />

      <header className="ds-fr-masthead">
        <p className="ds-fr-kicker">
          {clubs.map((c, i) => (
            <span key={c.clubId}>
              {i > 0 && ' · '}
              <FrClub slug={c.clubSlug} fallback={c.clubName} />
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
        <h1>{player.displayName}</h1>
        <p className="ds-fr-lede">{lede}</p>
        <p className="ds-fr-links">
          <Link href={`/players/compare?a=${player.id}`}>Compare with another player →</Link>
          {coachingCareerPath && (
            <>
              {' · '}
              <Link href={coachingCareerPath}>View coaching career →</Link>
            </>
          )}
        </p>
      </header>

      <div className="ds-fr-career" data-ds-table="career">
        <dl className="ds-fr-figures" data-ds-row="career" aria-label="Career totals">
          <Figure label="Games">{formatNumber(player.games)}</Figure>
          <Figure label="Goals">{formatNumber(player.goals)}</Figure>
          <Figure
            label="Brownlow votes"
            cell="brownlowVotes"
            kind="brownlow"
            note={player.brownlowMedals > 0 ? `${player.brownlowMedals}× medallist` : undefined}
          >
            {formatNumber(player.brownlowVotes)}
          </Figure>
          <Figure label="Finals">{formatNumber(player.finals)}</Figure>
          <Figure label="Premierships">{formatNumber(player.premierships)}</Figure>
          <Figure
            label="Disposals"
            cell="disposals"
            kind="stat"
            note={partialDisposals ? `in ${formatNumber(player.disposalsRecordedGames)} recorded games` : undefined}
          >
            <StatValue value={player.disposals} glyph={FR_GLYPH} />
          </Figure>
          <Figure label="Best game (goals)" cell="bestGoalsGame" kind="stat">
            <StatValue value={player.bestGoalsGame} glyph={FR_GLYPH} />
          </Figure>
          <Figure label="Best game (disposals)" cell="bestDisposalsGame" kind="stat">
            <StatValue value={player.bestDisposalsGame} glyph={FR_GLYPH} />
          </Figure>
        </dl>
      </div>

      {partialDisposals && (
        <p className="ds-fr-notice">
          Detailed statistics such as disposals were not recorded for the whole of this
          player’s career. Totals cover only the games in which each statistic was
          collected; “n/r” means the statistic was not recorded, not zero.
        </p>
      )}

      <nav className="ds-fr-jump" aria-label="On this page">
        <span className="ds-fr-jump-label">On this page</span>
        <ul>
          {jump.map((entry) => (
            <li key={entry.id}><a href={`#${entry.id}`}>{entry.label}</a></li>
          ))}
        </ul>
      </nav>

      <Section id="season-by-season" title="Season by season">
        <FrSeasonTable seasons={seasons} />
      </Section>

      <div className="ds-fr-pair">
        <Section id="career" title="Career & Biography">
          {careerStatus.debutNote && <p className="ds-fr-notice">{careerStatus.debutNote}</p>}
          <dl className="ds-fr-facts">
            <div>
              <dt>Date of birth</dt>
              <dd>
                {player.dob ? <span>{formatDate(player.dob)}</span> : <NotRecorded />}
                {player.dobDisputed && (
                  <>
                    {' '}
                    <span className="ds-fr-flag ds-fr-flag-warn">Disputed</span>
                    <span className="ds-fr-fact-note">
                      Sources disagree on this date. The existing value is shown pending review.
                    </span>
                  </>
                )}
              </dd>
            </div>
            {Boolean(player.heightCm || player.weightKg) && (
              <>
                <div>
                  <dt>Height</dt>
                  <dd>{player.heightCm ? `${player.heightCm} cm` : <NotRecorded />}</dd>
                </div>
                <div>
                  <dt>Weight</dt>
                  <dd>{player.weightKg ? `${player.weightKg} kg` : <NotRecorded />}</dd>
                </div>
              </>
            )}
            <div>
              <dt>Debut</dt>
              <dd>{formatDate(player.debutDate)}</dd>
            </div>
            <div>
              <dt>Last match</dt>
              <dd>{formatDate(player.lastMatchDate)}</dd>
            </div>
            <div>
              <dt>Record</dt>
              <dd>{player.wins}W – {player.losses}L – {player.draws}D</dd>
            </div>
            <div>
              <dt>Seasons</dt>
              <dd>{player.seasonsPlayed}</dd>
            </div>
            <div>
              <dt>Clubs</dt>
              <dd>{player.clubsPlayed}</dd>
            </div>
            {player.notes && (
              <div className="ds-fr-fact-wide">
                <dt>Notes</dt>
                <dd>{player.notes}</dd>
              </div>
            )}
          </dl>
        </Section>

        {honours.total > 0 && (
          <Section id="honours" title="Honours">
            <FrHonours honours={honours} captaincyByClub={captaincyByClub} />
          </Section>
        )}
      </div>

      {draftHistory.length > 0 && (
        <Section id="draft" title="Draft & recruitment">
          <FrDraftHistory draftHistory={draftHistory} draftNotes={draftNotes} />
        </Section>
      )}

      {clubs.length > 1 && (
        <Section id="clubs" title="Clubs">
          <FrClubsTable clubs={clubs} />
        </Section>
      )}

      {brownlow.length > 0 && (
        <Section id="brownlow-medal" title="Brownlow Medal">
          <p className="ds-fr-section-note">
            Season vote totals from the official count, available from 1924.
          </p>
          <FrBrownlowTable brownlow={brownlow} />
        </Section>
      )}

      <Section id="match-log" title="Match log">
        <FrProfileMatchLog rows={matches.rows} total={matches.total} pageSize={matchPageSize} />
        {matches.total > matchPageSize && (
          <p className="ds-fr-more">
            <Link className="btn btn-secondary" href={`${profilePath}/matches`}>
              View all {formatNumber(matches.total)} matches →
            </Link>
          </p>
        )}
      </Section>

      {showFamily && (
        <div className="ds-fr-embed" id="family">
          <PlayerFamilyCard playerId={player.id} family={family} />
        </div>
      )}

      {coachingCareer !== null && (
        <div className="ds-fr-embed" id="coaching-career">
          <PlayerCoachingCareer career={coachingCareer} organizations={coachOrganizations} />
        </div>
      )}

      {afterSirenEvents.length > 0 && (
        <div className="ds-fr-embed" id="after-siren">
          <PlayerAfterSirenEvents events={afterSirenEvents} />
        </div>
      )}
    </div>
  );
}
