// components | Footy Record match search filter form markup
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { MatchSearchDesignProps } from '@/components/site-design/pages/types-p5';
import {
  MATCH_FIELDS,
  MATCH_OUTCOMES,
  MATCH_SORTS,
  MATCH_TYPES,
  matchFieldValue,
} from '@/search/match-spec';

const GROUPS = ['scoreline', 'when'] as const;
const GROUP_LABELS = { scoreline: 'Scoreline', when: 'Season' } as const;

/**
 * The `/match-search` filter form: page markup in Classic, so a design keeps every field name, id, the hidden
 * `search=1`, the club multi-select with its `defaultValue`s and each other control's default. The controls and their
 * labels are Classic's own; the ruled fieldsets, the squared inputs and the two ink buttons come from the design.
 */
export function FrMatchSearchForm({ query, clubs }: Pick<MatchSearchDesignProps, 'query' | 'clubs'>) {
  return (
    <form method="get" action="/match-search" className="ds-fr-p5-form">
      <input type="hidden" name="search" value="1" />

      {GROUPS.map((group) => (
        <fieldset key={group} className="filter-group">
          <legend>{GROUP_LABELS[group]}</legend>
          <div className="grid grid-fields">
            {Object.values(MATCH_FIELDS)
              .filter((field) => field.group === group)
              .map((field) => (
                <div key={field.key}>
                  <label htmlFor={`${field.key}_min`}>{field.label}</label>
                  <div className="filter-range">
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
                  {field.help && <div className="filter-help">{field.help}</div>}
                </div>
              ))}
          </div>
        </fieldset>
      ))}

      <fieldset className="filter-group">
        <legend>Match details</legend>
        <div className="grid grid-fields">
          <div>
            <label htmlFor="club">Club</label>
            <select
              id="club"
              name="club"
              multiple
              size={6}
              defaultValue={query.clubSlugs}
              aria-describedby="club-help"
            >
              {clubs.map((club) => (
                <option key={club.slug} value={club.slug}>
                  {club.name}{club.isCurrent ? '' : ' (historical)'}
                </option>
              ))}
            </select>
            <div id="club-help" className="ds-fr-p5-help">
              Select up to two. Leave empty for any club; two clubs match games
              involving either, or choose &ldquo;between the two&rdquo; below.
            </div>
            <label htmlFor="club_match">Two clubs</label>
            <select id="club_match" name="club_match" defaultValue={query.clubMode ?? 'any'}>
              <option value="any">Games involving either club</option>
              <option value="both">Games between the two clubs</option>
            </select>
          </div>
          <div>
            <label htmlFor="outcome">Result</label>
            <select id="outcome" name="outcome" defaultValue={query.outcome}>
              {Object.entries(MATCH_OUTCOMES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="match_type">Match type</label>
            <select id="match_type" name="match_type" defaultValue={query.matchType}>
              {Object.entries(MATCH_TYPES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sort">Sort by</label>
            <select id="sort" name="sort" defaultValue={query.sort}>
              {Object.entries(MATCH_SORTS).map(([key, option]) => (
                <option key={key} value={key}>{option.label}</option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <div className="ds-fr-p5-form-actions">
        <button className="btn" type="submit">Search matches</button>
        <Link className="btn btn-secondary" href="/match-search">Reset</Link>
      </div>
    </form>
  );
}
