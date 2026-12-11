// components | Club Archive match search filter form markup and fields
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { getClubOptions } from '@/db/queries/advanced-search';
import {
  MATCH_FIELDS,
  MATCH_OUTCOMES,
  MATCH_SORTS,
  MATCH_TYPES,
  matchFieldValue,
  type MatchSearchQuery,
} from '@/search/match-spec';

type ClubOption = Awaited<ReturnType<typeof getClubOptions>>[number];

const GROUP_LABELS = { scoreline: 'Scoreline', when: 'Season' } as const;
const GROUPS = ['scoreline', 'when'] as const;

/**
 * The `/match-search` filter form, field for field as Classic prints it: the hidden `search=1`, every range input
 * (`<key>_min`, `<key>_max`, with their ids, placeholders, bounds, aria labels and defaults), the multi-select `club`
 * with its `club_match`, `outcome`, `match_type` and `sort`. Only the frame is the design's: ruled fieldsets and a
 * catalogue legend. The form is page markup, never a second search form (it is not `role="search"`).
 */
export function MatchSearchForm({ query, clubs }: { query: MatchSearchQuery; clubs: readonly ClubOption[] }) {
  return (
    <form className="ds-ca-ms-form" method="get" action="/match-search">
      <input type="hidden" name="search" value="1" />

      {GROUPS.map((group) => (
        <fieldset key={group} className="ds-ca-fieldset">
          <legend>{GROUP_LABELS[group]}</legend>
          <div className="ds-ca-fields">
            {Object.values(MATCH_FIELDS)
              .filter((field) => field.group === group)
              .map((field) => (
                <div key={field.key} className="ds-ca-field">
                  <label htmlFor={`${field.key}_min`}>{field.label}</label>
                  <div className="ds-ca-range">
                    <input
                      id={`${field.key}_min`}
                      name={`${field.key}_min`}
                      type="number"
                      inputMode="numeric"
                      step="1"
                      placeholder="min"
                      min={field.min}
                      max={field.max}
                      defaultValue={matchFieldValue(query, field.key, 'min')}
                      aria-label={`${field.label} minimum`}
                    />
                    <input
                      id={`${field.key}_max`}
                      name={`${field.key}_max`}
                      type="number"
                      inputMode="numeric"
                      step="1"
                      placeholder="max"
                      min={field.min}
                      max={field.max}
                      defaultValue={matchFieldValue(query, field.key, 'max')}
                      aria-label={`${field.label} maximum`}
                    />
                  </div>
                  {field.help && <div className="ds-ca-field-help">{field.help}</div>}
                </div>
              ))}
          </div>
        </fieldset>
      ))}

      <fieldset className="ds-ca-fieldset">
        <legend>Match details</legend>
        <div className="ds-ca-fields">
          <div className="ds-ca-field">
            <label htmlFor="club">Club</label>
            {/* Two clubs can be combined, and the parser has always accepted both (a single select dropped the second). */}
            <select id="club" name="club" multiple size={6} defaultValue={query.clubSlugs} aria-describedby="club-help">
              {clubs.map((club) => (
                <option key={club.slug} value={club.slug}>
                  {club.name}{club.isCurrent ? '' : ' (historical)'}
                </option>
              ))}
            </select>
            <div id="club-help" className="ds-ca-field-help">
              Select up to two. Leave empty for any club; two clubs match games
              involving either, or choose &ldquo;between the two&rdquo; below.
            </div>
            <label htmlFor="club_match">Two clubs</label>
            <select id="club_match" name="club_match" defaultValue={query.clubMode ?? 'any'}>
              <option value="any">Games involving either club</option>
              <option value="both">Games between the two clubs</option>
            </select>
          </div>
          <div className="ds-ca-field">
            <label htmlFor="outcome">Result</label>
            <select id="outcome" name="outcome" defaultValue={query.outcome}>
              {Object.entries(MATCH_OUTCOMES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="ds-ca-field">
            <label htmlFor="match_type">Match type</label>
            <select id="match_type" name="match_type" defaultValue={query.matchType}>
              {Object.entries(MATCH_TYPES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="ds-ca-field">
            <label htmlFor="sort">Sort by</label>
            <select id="sort" name="sort" defaultValue={query.sort}>
              {Object.entries(MATCH_SORTS).map(([key, option]) => (
                <option key={key} value={key}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <div className="ds-ca-form-actions">
        <button className="ds-ca-button" type="submit">Search matches</button>
        <Link className="ds-ca-button ds-ca-button-quiet" href="/match-search">Reset</Link>
      </div>
    </form>
  );
}
