// components | Club Archive search page result sections lists and tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { NlAnswerSection } from '@/components/NlAnswerSection';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { P4Table } from '@/components/site-design/club-archive/pages/p4-parts';
import {
  EntryList,
  Line,
  statCol,
  tailAfter,
  textCol,
  withoutFragment,
  type EntryRow,
} from '@/components/site-design/club-archive/pages/p5-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { AflwSearchResults, GlobalSearchResults, SearchResult } from '@/db/queries/search';
import { clubPath, formatNumber, formatSpan, playerPath, seasonPath, venuePath } from '@/lib/format';
import { MIN_QUERY_LENGTH, searchResultHref } from '@/search/constants';

type PlayerQuestion = NonNullable<GlobalSearchResults['playerQuestion']>;
type ClubQuestion = NonNullable<GlobalSearchResults['clubQuestion']>;

const entry = (r: SearchResult, href: string): EntryRow => ({
  key: withoutFragment(href),
  title: <Link href={href}>{r.title}</Link>,
  detail: r.subtitle,
});

function EntrySection({ id, title, rows }: { id: string; title: string; rows: readonly EntryRow[] }) {
  return (
    <CaSection id={id} title={title}>
      <EntryList id={id} rows={rows} />
    </CaSection>
  );
}

/** The two-column name and career table (`players`, `aflw-players`): Classic's order, the name cell the name only. */
function NameTable({ id, title, note, label, rows, href, rowKey }: {
  id: string;
  title: string;
  note?: string;
  label: string;
  rows: readonly SearchResult[];
  href: (row: SearchResult) => string;
  rowKey: (row: SearchResult) => string;
}) {
  const columns: DsColumn<SearchResult>[] = [
    textCol('player', 'Player', (row) => <Link href={href(row)}>{row.title}</Link>, { rowHeader: true }),
    textCol('career', label, (row) => row.subtitle ?? ''),
  ];
  return (
    <CaSection id={id} title={title} note={note}>
      <P4Table id={id} ariaLabel={title} rows={rows} rowKey={rowKey} columns={columns} />
    </CaSection>
  );
}

function PlayerQuestionSection({ answer }: { answer: PlayerQuestion }) {
  const { rows, total } = answer;
  const columns: DsColumn<PlayerQuestion['rows'][number]>[] = [
    textCol('player', 'Player', (row) => <Link href={playerPath(row.slug, row.id)}>{row.displayName}</Link>, { rowHeader: true }),
    textCol('span', 'Career', (row) => formatSpan(row.debutSeason, row.finalSeason)),
    statCol('games', 'Games', (row) => row.games),
    statCol('goals', 'Goals', (row) => row.goals),
  ];
  return (
    <CaSection
      id="player-question"
      title={`Players with ${answer.label}`}
      note={`${formatNumber(total)} ${total === 1 ? 'player' : 'players'}`}
    >
      <P4Table
        id="player-question"
        ariaLabel={`Players with ${answer.label}`}
        rows={rows}
        rowKey={(row) => row.id}
        columns={columns}
      />
      {total > rows.length && (
        <Line>
          Showing the {rows.length} with the most games of {formatNumber(total)}.
          {answer.refineHref && (
            <>
              {' '}
              <Link href={answer.refineHref}>Open in the grid solver to refine →</Link>
            </>
          )}
        </Line>
      )}
    </CaSection>
  );
}

function ClubQuestionSection({ answer }: { answer: ClubQuestion }) {
  const { rows, total } = answer;
  const columns: DsColumn<ClubQuestion['rows'][number]>[] = [
    textCol('club', 'Club', (row) => <Link href={clubPath(row.clubSlug)}>{row.clubName}</Link>, { rowHeader: true }),
    textCol('season', 'Season', (row) => <Link href={seasonPath(row.season)}>{row.season}</Link>),
    statCol('played', 'P', (row) => row.played),
    statCol('wins', 'W', (row) => row.wins),
    statCol('draws', 'D', (row) => row.draws),
    statCol('losses', 'L', (row) => row.losses),
    textCol('ladder', 'Ladder', (row) => row.ladderRank ?? '—', { align: 'end' }),
  ];
  return (
    <CaSection
      id="club-question"
      title={`Teams with ${answer.label}`}
      note={`${formatNumber(total)} ${total === 1 ? 'season' : 'seasons'}`}
    >
      <P4Table
        id="club-question"
        ariaLabel={`Teams with ${answer.label}`}
        rows={rows}
        rowKey={(row) => `${row.clubSlug}-${row.season}`}
        columns={columns}
      />
      {total > rows.length && (
        <Line>Showing {rows.length} of {formatNumber(total)} seasons.</Line>
      )}
    </CaSection>
  );
}

/** The AFLW pair as Classic orders it: the players table, then the clubs list. */
function AflwSections({ players, clubs }: { players: readonly SearchResult[]; clubs: readonly SearchResult[] }) {
  return (
    <>
      {players.length > 0 && (
        <NameTable
          id="aflw-players"
          title="AFLW players"
          note={`${players.length} found`}
          label="AFLW career"
          rows={players}
          href={searchResultHref}
          rowKey={(r) => tailAfter(searchResultHref(r), '/aflw/players/')}
        />
      )}
      {clubs.length > 0 && (
        <EntrySection
          id="aflw-clubs"
          title="AFLW clubs"
          rows={clubs.map((r) => entry(r, searchResultHref(r)))}
        />
      )}
    </>
  );
}

function AllSections({ results }: { results: GlobalSearchResults }) {
  const goTo = [...results.matches, ...results.rounds, ...results.awards, ...results.records];
  return (
    <>
      {/* The deterministic NL engine's answer is Classic's own component, unchanged (P5-I-1). */}
      {results.nlAnswer && (
        <div className="ds-ca-answer">
          <NlAnswerSection answer={results.nlAnswer} />
        </div>
      )}
      {results.playerQuestion && <PlayerQuestionSection answer={results.playerQuestion} />}
      {results.clubQuestion && <ClubQuestionSection answer={results.clubQuestion} />}
      {results.intent && (
        <div className="ds-ca-intent-wrap" data-ds-table="intent">
          <Link className="ds-ca-intent" href={results.intent.href} data-ds-row="link">
            <strong>{results.intent.label}</strong>
            <span className="ds-ca-muted"> — {results.intent.detail}</span>
          </Link>
        </div>
      )}
      {goTo.length > 0 && (
        <EntrySection id="go-to" title="Go to" rows={goTo.map((r) => entry(r, searchResultHref(r)))} />
      )}
      {results.players.length > 0 && (
        <NameTable
          id="players"
          title="Players"
          label="Career"
          rows={results.players}
          href={(r) => playerPath(r.slug, r.id)}
          rowKey={(r) => String(r.id)}
        />
      )}
      {results.coaches.length > 0 && (
        <EntrySection id="coaches" title="Coaches" rows={results.coaches.map((r) => entry(r, searchResultHref(r)))} />
      )}
      {results.clubs.length > 0 && (
        <EntrySection id="clubs" title="Clubs" rows={results.clubs.map((r) => entry(r, clubPath(r.slug)))} />
      )}
      {results.venues.length > 0 && (
        <EntrySection id="venues" title="Venues" rows={results.venues.map((r) => entry(r, venuePath(r.slug)))} />
      )}
      {results.seasons.length > 0 && (
        <EntrySection id="seasons" title="Seasons" rows={results.seasons.map((r) => entry(r, seasonPath(r.id)))} />
      )}
      <AflwSections players={results.aflwPlayers} clubs={results.aflwClubs} />
    </>
  );
}

/**
 * The body under the search box, in Classic's exclusive order: AFLW scope, then rate limited, then below the
 * minimum length, then no results, then every section. The "Too many searches" panel exists only when `rateLimited`.
 */
export function SearchBody({ scope, query, hasQuery, aflwResults, rateLimited, results }: {
  scope: 'aflw' | undefined;
  query: string;
  hasQuery: boolean;
  aflwResults: AflwSearchResults | null;
  rateLimited: boolean;
  results: GlobalSearchResults | null;
}) {
  const minimum = <Line>Enter at least {MIN_QUERY_LENGTH} characters to search.</Line>;

  if (scope === 'aflw') {
    if (!hasQuery || aflwResults === null) return minimum;
    if (aflwResults.total === 0) {
      return (
        <EmptyState title={`No AFLW results for “${query}”`}>Check the spelling, or try a surname on its own.</EmptyState>
      );
    }
    return <AflwSections players={aflwResults.players} clubs={aflwResults.clubs} />;
  }
  if (rateLimited) return <EmptyState title="Too many searches">Please try again shortly.</EmptyState>;
  if (results === null) return minimum;
  if (results.total === 0 && !results.intent) {
    return <EmptyState title={`No results for “${query}”`}>Check the spelling, or try a surname on its own.</EmptyState>;
  }
  return <AllSections results={results} />;
}
