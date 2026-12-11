// components | Stats Desk P5 search presentation helper parts: result panels, legacy questions, lists
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { NlAnswerSection } from '@/components/NlAnswerSection';
import type { SearchDesignProps } from '@/components/site-design/pages/types-p5';
import { SdEmpty } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  P5Block, P5HookedList, P5Section, P5StatTd, P5Table, P5TextTd, P5Th, type P5ListItem,
} from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import type { SearchResult } from '@/db/queries/search';
import { clubPath, formatNumber, formatSpan, playerPath, seasonPath, venuePath } from '@/lib/format';
import { MIN_QUERY_LENGTH, searchResultHref } from '@/search/constants';

const MIN_TEXT = `Enter at least ${MIN_QUERY_LENGTH} characters to search.`;

type Results = NonNullable<SearchDesignProps['results']>;

const asItems = (rows: readonly SearchResult[], href: (r: SearchResult) => string): P5ListItem[] => rows.map((r) => ({
  href: href(r), title: r.title, detail: r.subtitle,
}));

/** A people table of a search: player (link) and career text, keyed by the player id or the AFLW slug. */
function PeopleTable({
  table, label, rows, aflw,
}: { table: string; label: string; rows: readonly SearchResult[]; aflw: boolean }) {
  return (
    <P5Table
      tableName={table}
      ariaLabel={label}
      stats={false}
      head={<><P5Th>Player</P5Th><P5Th>{aflw ? 'AFLW career' : 'Career'}</P5Th></>}
    >
      {rows.map((r) => {
        const href = aflw ? searchResultHref(r) : playerPath(r.slug, r.id);
        const key = aflw ? href.replace('/aflw/players/', '') : String(r.id);
        return (
          <tr key={key} data-ds-row={key}>
            <P5TextTd col="player" rowHeader><Link href={href}>{r.title}</Link></P5TextTd>
            <P5TextTd col="career">{r.subtitle}</P5TextTd>
          </tr>
        );
      })}
    </P5Table>
  );
}

/** The AFLW players table and AFLW clubs list, each only when it has rows (Classic prints no empty panel). */
function AflwSections({ players, clubs }: { players: readonly SearchResult[]; clubs: readonly SearchResult[] }) {
  return (
    <>
      {players.length > 0 && (
        <P5Section title="AFLW players" note={`${players.length} found`}>
          <PeopleTable table="aflw-players" label="AFLW players" rows={players} aflw />
        </P5Section>
      )}
      {clubs.length > 0 && (
        <P5Block title="AFLW clubs">
          <P5HookedList table="aflw-clubs" items={asItems(clubs, searchResultHref)} />
        </P5Block>
      )}
    </>
  );
}

function PlayerQuestion({ answer }: { answer: NonNullable<Results['playerQuestion']> }) {
  return (
    <P5Section
      title={`Players with ${answer.label}`}
      note={`${formatNumber(answer.total)} ${answer.total === 1 ? 'player' : 'players'}`}
    >
      <P5Table
        tableName="player-question"
        ariaLabel={`Players with ${answer.label}`}
        head={<><P5Th>Player</P5Th><P5Th>Career</P5Th><P5Th end>Games</P5Th><P5Th end>Goals</P5Th></>}
      >
        {answer.rows.map((p) => (
          <tr key={p.id} data-ds-row={String(p.id)}>
            <P5TextTd col="player" rowHeader><Link href={playerPath(p.slug, p.id)}>{p.displayName}</Link></P5TextTd>
            <P5TextTd col="span">{formatSpan(p.debutSeason, p.finalSeason)}</P5TextTd>
            <P5StatTd col="games" value={p.games} />
            <P5StatTd col="goals" value={p.goals} />
          </tr>
        ))}
      </P5Table>
      {answer.total > answer.rows.length && (
        <p className="ds-section-note">
          Showing the {answer.rows.length} with the most games of {formatNumber(answer.total)}.
          {answer.refineHref && (
            <>
              {' '}
              <Link href={answer.refineHref}>Open in the grid solver to refine →</Link>
            </>
          )}
        </p>
      )}
    </P5Section>
  );
}

function ClubQuestion({ answer }: { answer: NonNullable<Results['clubQuestion']> }) {
  return (
    <P5Section
      title={`Teams with ${answer.label}`}
      note={`${formatNumber(answer.total)} ${answer.total === 1 ? 'season' : 'seasons'}`}
    >
      <P5Table
        tableName="club-question"
        ariaLabel={`Teams with ${answer.label}`}
        head={(
          <>
            <P5Th>Club</P5Th><P5Th>Season</P5Th><P5Th end>P</P5Th><P5Th end>W</P5Th><P5Th end>D</P5Th><P5Th end>L</P5Th>
            <P5Th end>Ladder</P5Th>
          </>
        )}
      >
        {answer.rows.map((r) => (
          <tr key={`${r.clubId}-${r.season}`} data-ds-row={`${r.clubSlug}-${r.season}`}>
            <P5TextTd col="club" rowHeader><Link href={clubPath(r.clubSlug)}>{r.clubName}</Link></P5TextTd>
            <P5TextTd col="season"><Link href={seasonPath(r.season)}>{r.season}</Link></P5TextTd>
            <P5StatTd col="played" value={r.played} />
            <P5StatTd col="wins" value={r.wins} />
            <P5StatTd col="draws" value={r.draws} />
            <P5StatTd col="losses" value={r.losses} />
            <P5TextTd col="ladder" end>{r.ladderRank ?? '—'}</P5TextTd>
          </tr>
        ))}
      </P5Table>
      {answer.total > answer.rows.length && (
        <p className="ds-section-note">
          Showing {answer.rows.length} of {formatNumber(answer.total)} seasons.
        </p>
      )}
    </P5Section>
  );
}

/** Every panel of an ordinary result, in Classic's order. */
function ResultPanels({ results }: { results: Results }) {
  const direct = [...results.matches, ...results.rounds, ...results.awards, ...results.records];
  return (
    <>
      {results.nlAnswer && (
        <div className="ds-reused ds-p5-nl">
          <NlAnswerSection answer={results.nlAnswer} />
        </div>
      )}
      {results.playerQuestion && <PlayerQuestion answer={results.playerQuestion} />}
      {results.clubQuestion && <ClubQuestion answer={results.clubQuestion} />}
      {results.intent && (
        <div className="ds-p5-intent" data-ds-table="intent">
          <Link href={results.intent.href} className="search-intent-link ds-p5-intent-link" data-ds-row="link">
            <strong>{results.intent.label}</strong>
            <span className="ds-muted"> — {results.intent.detail}</span>
          </Link>
        </div>
      )}
      {direct.length > 0 && (
        <P5Block title="Go to">
          <P5HookedList table="go-to" items={asItems(direct, searchResultHref)} />
        </P5Block>
      )}
      {results.players.length > 0 && (
        <P5Section title="Players">
          <PeopleTable table="players" label="Players" rows={results.players} aflw={false} />
        </P5Section>
      )}
      {results.coaches.length > 0 && (
        <P5Block title="Coaches">
          <P5HookedList table="coaches" items={asItems(results.coaches, searchResultHref)} />
        </P5Block>
      )}
      {results.clubs.length > 0 && (
        <P5Block title="Clubs">
          <P5HookedList table="clubs" items={asItems(results.clubs, (r) => clubPath(r.slug))} />
        </P5Block>
      )}
      {results.venues.length > 0 && (
        <P5Block title="Venues">
          <P5HookedList table="venues" items={asItems(results.venues, (r) => venuePath(r.slug))} />
        </P5Block>
      )}
      {results.seasons.length > 0 && (
        <P5Block title="Seasons">
          <P5HookedList table="seasons" items={asItems(results.seasons, (r) => seasonPath(r.id))} />
        </P5Block>
      )}
      <AflwSections players={results.aflwPlayers} clubs={results.aflwClubs} />
    </>
  );
}

/**
 * The state under the search box. Classic's conditional chain, in its order: AFLW scope, rate limited, below the minimum,
 * no results, then the panels. The "Too many searches" panel is printed in the rate-limited state only.
 */
export function SearchPanels({
  query, scope, hasQuery, aflwResults, rateLimited, results,
}: Pick<SearchDesignProps, 'query' | 'scope' | 'hasQuery' | 'aflwResults' | 'rateLimited' | 'results'>) {
  if (scope === 'aflw') {
    if (!hasQuery || aflwResults === null) return <p className="ds-section-note">{MIN_TEXT}</p>;
    if (aflwResults.total === 0) {
      return <SdEmpty title={`No AFLW results for “${query}”`}>Check the spelling, or try a surname on its own.</SdEmpty>;
    }
    return <AflwSections players={aflwResults.players} clubs={aflwResults.clubs} />;
  }
  if (rateLimited) return <SdEmpty title="Too many searches">Please try again shortly.</SdEmpty>;
  if (results === null) return <p className="ds-section-note">{MIN_TEXT}</p>;
  if (results.total === 0 && !results.intent) {
    return <SdEmpty title={`No results for “${query}”`}>Check the spelling, or try a surname on its own.</SdEmpty>;
  }
  return <ResultPanels results={results} />;
}
