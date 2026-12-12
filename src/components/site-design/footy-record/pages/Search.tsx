// components | footy-record Search presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { SearchBox } from '@/components/SearchBox';
import type { SearchDesignProps } from '@/components/site-design/pages/types-p5';
import { MIN_QUERY_LENGTH } from '@/search/constants';

import { FrEmpty, FrP4Masthead } from './fr-p4-parts';
import { FrP5Prompt } from './fr-p5-parts';
import { FrAflwClubs, FrAflwPlayers, FrSearchResults } from './fr-p5-search';

const SPELLING_HINT = 'Check the spelling, or try a surname on its own.';

/**
 * `/search` in Footy Record (AFLDB-ISSUE-388 P5): the enquiry desk. A masthead, `SearchBox` (reused unchanged, the
 * page's one search form) set on a ruled slip, then exactly one of Classic's states in Classic's order: the prompt,
 * the rate-limited panel, the empty blocks, the AFLW results, or the result sections with the NL answer
 * (`NlAnswerSection`, reused unchanged and byte-equal) first. The states and their words are Classic's; this file
 * runs no search, and no client component other than the two Classic ones is imported.
 */
export function FootyRecordSearch({
  query,
  scope,
  hasQuery,
  placeholders,
  intervalSeconds,
  animation,
  aflwResults,
  rateLimited,
  results,
  otherScopeHref,
}: SearchDesignProps) {
  const aflw = scope === 'aflw';
  const prompt = <FrP5Prompt>Enter at least {MIN_QUERY_LENGTH} characters to search.</FrP5Prompt>;

  let body;
  if (aflw) {
    if (!hasQuery) body = prompt;
    else if (aflwResults === null || aflwResults.total === 0) {
      body = <FrEmpty title={`No AFLW results for “${query}”`}>{SPELLING_HINT}</FrEmpty>;
    } else {
      body = (
        <>
          {aflwResults.players.length > 0 && <FrAflwPlayers rows={aflwResults.players} />}
          {aflwResults.clubs.length > 0 && <FrAflwClubs rows={aflwResults.clubs} />}
        </>
      );
    }
  } else if (rateLimited) {
    body = <FrEmpty title="Too many searches">Please try again shortly.</FrEmpty>;
  } else if (results === null) {
    body = prompt;
  } else if (results.total === 0 && !results.intent) {
    body = <FrEmpty title={`No results for “${query}”`}>{SPELLING_HINT}</FrEmpty>;
  } else {
    body = <FrSearchResults results={results} />;
  }

  return (
    <div className="ds-page ds-fr-p5-page" data-ds-page="search">
      <FrP4Masthead kicker={aflw ? 'Search the AFLW record' : 'Search the record'} title={aflw ? 'Search AFLW' : 'Search'}>
        <p className="ds-fr-lede">Type a name, or ask a question in plain words.</p>
      </FrP4Masthead>

      <div className="ds-fr-p5-enquiry">
        <SearchBox
          initialQuery={query}
          autoFocus={!query}
          scope={scope}
          placeholders={placeholders}
          intervalSeconds={intervalSeconds}
          animation={animation}
        />
      </div>

      {hasQuery && (
        <p className="ds-fr-links ds-fr-p5-scope">
          {aflw ? (
            <Link href={otherScopeHref}>Search all AFL history instead →</Link>
          ) : (
            <Link href={otherScopeHref}>Search AFLW only →</Link>
          )}
        </p>
      )}

      {body}
    </div>
  );
}
