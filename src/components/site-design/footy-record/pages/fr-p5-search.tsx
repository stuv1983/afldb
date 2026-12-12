// components | Footy Record search page result sections and tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { NlAnswerSection } from '@/components/NlAnswerSection';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { GlobalSearchResults, SearchResult } from '@/db/queries/search';
import { clubPath, formatNumber, formatSpan, playerPath, seasonPath, venuePath } from '@/lib/format';
import { searchResultHref } from '@/search/constants';

import { FrP5Index, FrP5Section, FrP5Table, indexKey, type FrP5IndexItem } from './fr-p5-parts';

type Results = GlobalSearchResults;
type PlayerQuestion = NonNullable<Results['playerQuestion']>;
type ClubQuestion = NonNullable<Results['clubQuestion']>;
type QuestionPlayer = PlayerQuestion['rows'][number];
type QuestionClub = ClubQuestion['rows'][number];

const PLAYER_QUESTION_COLUMNS: DsColumn<QuestionPlayer>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (p) => <Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link>,
  },
  { key: 'span', label: 'Career', kind: 'text', render: (p) => formatSpan(p.debutSeason, p.finalSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (p) => p.games },
  { key: 'goals', label: 'Goals', kind: 'stat', value: (p) => p.goals },
];

const CLUB_QUESTION_COLUMNS: DsColumn<QuestionClub>[] = [
  {
    key: 'club',
    label: 'Club',
    kind: 'text',
    render: (r) => <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link>,
  },
  { key: 'season', label: 'Season', kind: 'text', render: (r) => <Link href={seasonPath(r.season)}>{r.season}</Link> },
  { key: 'played', label: 'Played', abbr: 'P', kind: 'stat', value: (r) => r.played },
  { key: 'wins', label: 'Wins', abbr: 'W', kind: 'stat', value: (r) => r.wins },
  { key: 'draws', label: 'Draws', abbr: 'D', kind: 'stat', value: (r) => r.draws },
  { key: 'losses', label: 'Losses', abbr: 'L', kind: 'stat', value: (r) => r.losses },
  { key: 'ladder', label: 'Ladder', kind: 'text', align: 'end', render: (r) => `${r.ladderRank ?? '—'}` },
];

/** A two-column result table (a player or an AFLW player and the career line), keyed as Classic keys it. */
function ResultTable({
  id,
  ariaLabel,
  careerLabel,
  rows,
  keyOf,
  hrefOf,
}: {
  id: string;
  ariaLabel: string;
  careerLabel: string;
  rows: readonly SearchResult[];
  keyOf: (row: SearchResult) => string;
  hrefOf: (row: SearchResult) => string;
}) {
  const columns: DsColumn<SearchResult>[] = [
    { key: 'player', label: 'Player', kind: 'text', render: (r) => <Link href={hrefOf(r)}>{r.title}</Link> },
    { key: 'career', label: careerLabel, kind: 'text', render: (r) => r.subtitle },
  ];
  return <FrP5Table id={id} ariaLabel={ariaLabel} columns={columns} rows={rows} rowKey={keyOf} />;
}

/** The AFLW players table: keyed by the tail after `/aflw/players/` (the encoded source slug), as Classic's is. */
export function FrAflwPlayers({ rows }: { rows: readonly SearchResult[] }) {
  return (
    <FrP5Section title="AFLW players" count={`${rows.length} found`}>
      <ResultTable
        id="aflw-players"
        ariaLabel="AFLW players found"
        careerLabel="AFLW career"
        rows={rows}
        keyOf={(r) => searchResultHref(r).slice('/aflw/players/'.length)}
        hrefOf={searchResultHref}
      />
    </FrP5Section>
  );
}

/** An index of linked entries under an `h2` (Classic's `ul.ruled-list`), one hooked list. */
function IndexSection({
  id,
  title,
  rows,
  hrefOf,
}: {
  id: string;
  title: string;
  rows: readonly SearchResult[];
  hrefOf: (row: SearchResult) => string;
}) {
  const items: FrP5IndexItem[] = rows.map((r) => {
    const href = hrefOf(r);
    return {
      key: indexKey(href),
      title: <Link href={href}>{r.title}</Link>,
      detail: r.subtitle ?? '',
    };
  });
  return (
    <FrP5Section title={title}>
      <FrP5Index id={id} ariaLabel={title} items={items} />
    </FrP5Section>
  );
}

export function FrAflwClubs({ rows }: { rows: readonly SearchResult[] }) {
  return <IndexSection id="aflw-clubs" title="AFLW clubs" rows={rows} hrefOf={searchResultHref} />;
}

/**
 * Everything Classic prints below the box once there is something to show, in Classic's order: the NL answer
 * (`NlAnswerSection`, reused unchanged), the two plain-words answers, the intent link, then the result sections.
 */
export function FrSearchResults({ results }: { results: Results }) {
  const goTo = [...results.matches, ...results.rounds, ...results.awards, ...results.records];
  const playerQuestion = results.playerQuestion;
  const clubQuestion = results.clubQuestion;
  return (
    <>
      {results.nlAnswer && <NlAnswerSection answer={results.nlAnswer} />}

      {playerQuestion && (
        <FrP5Section
          title={`Players with ${playerQuestion.label}`}
          count={`${formatNumber(playerQuestion.total)} ${playerQuestion.total === 1 ? 'player' : 'players'}`}
        >
          <FrP5Table
            id="player-question"
            ariaLabel={`Players with ${playerQuestion.label}`}
            columns={PLAYER_QUESTION_COLUMNS}
            rows={playerQuestion.rows}
            rowKey={(p) => p.id}
            pin={1}
          />
          {playerQuestion.total > playerQuestion.rows.length && (
            <p className="ds-fr-section-note">
              Showing the {playerQuestion.rows.length} with the most games of {formatNumber(playerQuestion.total)}.
              {playerQuestion.refineHref && (
                <>
                  {' '}
                  <Link href={playerQuestion.refineHref}>Open in the grid solver to refine →</Link>
                </>
              )}
            </p>
          )}
        </FrP5Section>
      )}

      {clubQuestion && (
        <FrP5Section
          title={`Teams with ${clubQuestion.label}`}
          count={`${formatNumber(clubQuestion.total)} ${clubQuestion.total === 1 ? 'season' : 'seasons'}`}
        >
          <FrP5Table
            id="club-question"
            ariaLabel={`Teams with ${clubQuestion.label}`}
            columns={CLUB_QUESTION_COLUMNS}
            rows={clubQuestion.rows}
            rowKey={(r) => `${r.clubSlug}-${r.season}`}
            pin={1}
          />
          {clubQuestion.total > clubQuestion.rows.length && (
            <p className="ds-fr-section-note">
              Showing {clubQuestion.rows.length} of {formatNumber(clubQuestion.total)} seasons.
            </p>
          )}
        </FrP5Section>
      )}

      {results.intent && (
        <section className="ds-fr-section ds-fr-p5-intent">
          <div data-ds-table="intent">
            <div data-ds-row="link">
              <Link href={results.intent.href} className="ds-fr-p5-intent-link">
                <strong>{results.intent.label}</strong>
                <span className="ds-fr-p5-intent-detail"> — {results.intent.detail}</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {goTo.length > 0 && <IndexSection id="go-to" title="Go to" rows={goTo} hrefOf={searchResultHref} />}

      {results.players.length > 0 && (
        <FrP5Section title="Players">
          <ResultTable
            id="players"
            ariaLabel="Players found"
            careerLabel="Career"
            rows={results.players}
            keyOf={(r) => String(r.id)}
            hrefOf={(r) => playerPath(r.slug, r.id)}
          />
        </FrP5Section>
      )}

      {results.coaches.length > 0 && (
        <IndexSection id="coaches" title="Coaches" rows={results.coaches} hrefOf={searchResultHref} />
      )}
      {results.clubs.length > 0 && (
        <IndexSection id="clubs" title="Clubs" rows={results.clubs} hrefOf={(r) => clubPath(r.slug)} />
      )}
      {results.venues.length > 0 && (
        <IndexSection id="venues" title="Venues" rows={results.venues} hrefOf={(r) => venuePath(r.slug)} />
      )}
      {results.seasons.length > 0 && (
        <IndexSection id="seasons" title="Seasons" rows={results.seasons} hrefOf={(r) => seasonPath(r.id)} />
      )}

      {results.aflwPlayers.length > 0 && <FrAflwPlayers rows={results.aflwPlayers} />}
      {results.aflwClubs.length > 0 && <FrAflwClubs rows={results.aflwClubs} />}
    </>
  );
}
