// components | Club Archive player profile presentation: catalogue record, filed-with cards, sections
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { hasFamilyContent, PlayerFamilyCard } from '@/components/PlayerFamilyCard';
import { PlayerAfterSirenEvents } from '@/components/PlayerAfterSirenEvents';
import { PlayerCoachingCareer } from '@/components/PlayerCoachingCareer';
import { Absent, CaSection, Kicker } from '@/components/site-design/club-archive/pages/parts';
import { HonoursList } from '@/components/site-design/club-archive/pages/profile-honours';
import {
  BrownlowTable,
  ClubStintsTable,
  DraftHistoryTable,
  ProfileMatchLog,
  SeasonRecord,
} from '@/components/site-design/club-archive/pages/profile-tables';
import { ClubIdentity } from '@/components/site-design/primitives/ClubIdentity';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import type { PlayerProfileDesignProps } from '@/components/site-design/pages/types';
import { draftEventLabel, draftYearViewPath } from '@/lib/draft-categories';
import {
  clubPath,
  formatDate,
  formatNumber,
  formatSpan,
  playerPath,
} from '@/lib/format';

function Figure({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="ds-ca-figure">
      <dt>{label}</dt>
      {children}
      {note === undefined ? null : <dd className="ds-ca-figure-note">{note}</dd>}
    </div>
  );
}

function Fact({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'ds-ca-fact ds-ca-fact-wide' : 'ds-ca-fact'}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * `/players/[slug]` in the Club Archive design (AFLDB-ISSUE-388 P2): a catalogue record. Every
 * Classic section appears in Classic's order and under its Classic heading: Career & Biography,
 * Draft & recruitment, Honours, Clubs (more than one), Season by season, Brownlow Medal, Match
 * log, then Family, Coaching Career and After-the-siren (the Classic cards, reused).
 *
 * Statistics go through `StatValue` (glyph `not rec.`, key under each table); Brownlow figures
 * print Classic's text. The season record is `SeasonCards`: the table at 900px and above, one
 * card per season below. The career figures and the biography's best games share one
 * `data-ds-table="career"` row.
 *
 * Dropped (declared): the photograph plate (I-10, D-388-3), the reader's section order
 * (`ReorderableSections`, plan 12.4), the sort controls on the draft/clubs/Brownlow tables and
 * the collapsible section headers (sections are always open), the board's SAMPLE tags and
 * figures.
 */
export function ClubArchivePlayerProfile({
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
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={playerSchema} />

      <header className="ds-ca-head">
        <Kicker>Person · Player · {careerStatus.years}</Kicker>
        <h1>{player.displayName}</h1>
        <p className="ds-ca-clubline">
          {clubs.map((c, i) => (
            <span key={c.clubId}>
              {i > 0 && ' · '}
              <Link href={clubPath(c.clubSlug)}>
                <ClubIdentity clubSlug={c.clubSlug} fallback={c.clubName} />
              </Link>
            </span>
          ))}
          {' · '}
          <span data-career-years="">{careerStatus.years}</span>
          {careerStatus.status && (
            <>
              {' · '}
              <span data-career-status={careerStatus.status.kind}>{careerStatus.status.text}</span>
            </>
          )}
        </p>
        <p className="ds-ca-lede">{lede}</p>
        <p className="ds-ca-links">
          <Link href={`/players/compare?a=${player.id}`}>Compare with another player →</Link>
          {coachingCareerPath && (
            <>
              {' · '}
              <Link href={coachingCareerPath}>View coaching career →</Link>
            </>
          )}
        </p>
      </header>

      {(clubs.length > 0 || draftHistory.length > 0 || honours.total > 0) && (
        <section className="ds-ca-filed" aria-labelledby="ca-filed-title">
          <p className="ds-ca-kicker" id="ca-filed-title">Filed with this record</p>
          <ul className="ds-ca-cards">
            {clubs.map((c) => (
              <li key={`club-${c.clubId}`}>
                <Link className="ds-ca-card" href={clubPath(c.clubSlug)}>
                  <span className="ds-ca-card-label">Club</span>
                  <span className="ds-ca-card-title">
                    <ClubIdentity clubSlug={c.clubSlug} fallback={c.clubName} />
                  </span>
                  <span className="ds-ca-card-meta">
                    {formatSpan(c.firstSeason, c.lastSeason)} · {formatNumber(c.games)} games
                  </span>
                </Link>
              </li>
            ))}
            {draftHistory.map((d) => (
              <li key={`draft-${d.id}`}>
                <Link className="ds-ca-card" href={draftYearViewPath(d.draftYear, d.draftKind)}>
                  <span className="ds-ca-card-label">Draft</span>
                  <span className="ds-ca-card-title">{draftEventLabel(d)}</span>
                  {d.clubSlug || d.clubName ? (
                    <span className="ds-ca-card-meta">
                      <ClubIdentity clubSlug={d.clubSlug} fallback={d.clubName} />
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
            {honours.total > 0 && (
              <li>
                <a className="ds-ca-card" href="#ca-honours">
                  <span className="ds-ca-card-label">Honours</span>
                  <span className="ds-ca-card-title">{formatNumber(honours.total)} recorded</span>
                </a>
              </li>
            )}
          </ul>
        </section>
      )}

      <div className="ds-ca-career" data-ds-table="career" data-ds-row="career">
        <dl className="ds-ca-figures" aria-label="Career totals">
          <Figure label="Games"><dd>{formatNumber(player.games)}</dd></Figure>
          <Figure label="Goals"><dd>{formatNumber(player.goals)}</dd></Figure>
          <Figure
            label="Brownlow votes"
            note={player.brownlowMedals > 0 ? `${player.brownlowMedals}× medallist` : undefined}
          >
            <dd data-ds-col="brownlowVotes" data-ds-kind="brownlow">{formatNumber(player.brownlowVotes)}</dd>
          </Figure>
          <Figure label="Finals"><dd>{formatNumber(player.finals)}</dd></Figure>
          <Figure label="Premierships"><dd>{formatNumber(player.premierships)}</dd></Figure>
          <Figure
            label="Disposals"
            note={partialDisposals ? `in ${formatNumber(player.disposalsRecordedGames)} recorded games` : undefined}
          >
            <dd data-ds-col="disposals" data-ds-kind="stat">
              <StatValue value={player.disposals} glyph="not-rec" />
            </dd>
          </Figure>
        </dl>

        {partialDisposals && (
          <p className="ds-ca-notice">
            Detailed statistics such as disposals were not recorded for the whole of this
            player’s career. Totals cover only the games in which each statistic was
            collected; “not rec.” means the statistic was not recorded, not zero.
          </p>
        )}

        <CaSection id="ca-career" title="Career & Biography">
          {careerStatus.debutNote && <p className="ds-ca-notice">{careerStatus.debutNote}</p>}
          <dl className="ds-ca-facts">
            <Fact label="Date of birth" wide>
              {player.dob ? <span>{formatDate(player.dob)}</span> : <Absent />}
              {player.dobDisputed && (
                <>
                  {' '}
                  <span className="ds-ca-badge">Disputed</span>
                  <span className="ds-ca-fact-note">
                    Sources disagree on this date. The existing value is shown pending review.
                  </span>
                </>
              )}
            </Fact>
            {(player.heightCm || player.weightKg) && (
              <>
                <Fact label="Height">{player.heightCm ? `${player.heightCm} cm` : <Absent />}</Fact>
                <Fact label="Weight">{player.weightKg ? `${player.weightKg} kg` : <Absent />}</Fact>
              </>
            )}
            <Fact label="Debut">{formatDate(player.debutDate)}</Fact>
            <Fact label="Last match">{formatDate(player.lastMatchDate)}</Fact>
            <Fact label="Record">{player.wins}W – {player.losses}L – {player.draws}D</Fact>
            <Fact label="Seasons">{player.seasonsPlayed}</Fact>
            <Fact label="Clubs">{player.clubsPlayed}</Fact>
            <Fact label="Best game (goals)">
              <span data-ds-col="bestGoalsGame" data-ds-kind="stat">
                <StatValue value={player.bestGoalsGame} glyph="not-rec" />
              </span>
            </Fact>
            <Fact label="Best game (disposals)">
              <span data-ds-col="bestDisposalsGame" data-ds-kind="stat">
                <StatValue value={player.bestDisposalsGame} glyph="not-rec" />
              </span>
            </Fact>
            {player.notes && <Fact label="Notes" wide>{player.notes}</Fact>}
          </dl>
        </CaSection>
      </div>

      {draftHistory.length > 0 && (
        <CaSection id="ca-draft" title="Draft & recruitment">
          <DraftHistoryTable rows={draftHistory} notes={draftNotes} />
        </CaSection>
      )}

      {honours.total > 0 && (
        <CaSection id="ca-honours" title="Honours">
          <HonoursList honours={honours} captaincyByClub={captaincyByClub} />
        </CaSection>
      )}

      {clubs.length > 1 && (
        <CaSection id="ca-clubs" title="Clubs">
          <ClubStintsTable clubs={clubs} />
        </CaSection>
      )}

      <CaSection id="ca-seasons-section" title="Season by season">
        <SeasonRecord seasons={seasons} />
      </CaSection>

      {brownlow.length > 0 && (
        <CaSection id="ca-brownlow" title="Brownlow Medal">
          <p className="ds-ca-lede-small">
            Season vote totals from the official count, available from 1924.
          </p>
          <BrownlowTable rows={brownlow} />
        </CaSection>
      )}

      <CaSection id="ca-matches" title="Match log">
        <ProfileMatchLog rows={matches.rows} total={matches.total} pageSize={matchPageSize} />
        {matches.total > matchPageSize && (
          <div className="ds-ca-more">
            <Link className="ds-ca-button ds-ca-button-quiet" href={`${profilePath}/matches`}>
              View all {formatNumber(matches.total)} matches →
            </Link>
          </div>
        )}
      </CaSection>

      {hasFamilyContent(family) && (
        <div className="ds-ca-classic">
          <PlayerFamilyCard playerId={player.id} family={family} />
        </div>
      )}

      {coachingCareer && (
        <div className="ds-ca-classic">
          <PlayerCoachingCareer career={coachingCareer} organizations={coachOrganizations} />
        </div>
      )}

      {afterSirenEvents.length > 0 && (
        <div className="ds-ca-classic">
          <PlayerAfterSirenEvents events={afterSirenEvents} />
        </div>
      )}
    </div>
  );
}
