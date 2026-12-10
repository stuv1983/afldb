// components | Stats Desk draft year presentation: category tabs, filters, grouped pick table
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { CollapsibleTable } from '@/components/CollapsibleTable';
import { DraftCategoryNav } from '@/components/DraftCategoryNav';
import { FilterErrors } from '@/components/FilterErrors';
import { Pagination } from '@/components/Pagination';
import { RouteSortHeader } from '@/components/RouteSortHeader';
import type { DraftYearDesignProps } from '@/components/site-design/pages/types';
import { draftColumns } from '@/components/site-design/stats-desk/pages/sd-columns';
import { SdCrumbs, SdDataTable } from '@/components/site-design/stats-desk/pages/sd-parts';
import { categoryEventLabel, FATHER_SON_LABEL } from '@/lib/draft-categories';
import { formatNumber } from '@/lib/format';

/**
 * Stats Desk draft year (AFLDB-ISSUE-388 P2): the year head and neighbours, Classic's category tabs and filters,
 * and the pick table in the design's focusable named scroll region. "Club at selection" is the club column
 * (by slug through `ClubIdentity`, else the raw club name, else Classic's dash); the board's "Club today (lineage)"
 * column and its Lions note are not drawn: this route is handed neither a lineage nor a club id (plan I-3).
 */
export function StatsDeskDraftYear({
  year,
  rows,
  total,
  page,
  pageSize,
  view,
  counts,
  fatherSonCount,
  allCount,
  categoriesPresent,
  viewTitle,
  grouped,
  basePath,
  listParams,
  navParams,
  described,
  prev,
  next,
  values,
  filters,
  selectionTexts,
  breadcrumbs,
}: DraftYearDesignProps) {
  const columns = draftColumns(selectionTexts);

  const head = (
    <>
      <RouteSortHeader sortKey="pick" defaultSort="type" defaultDir="asc">Selection</RouteSortHeader>
      <RouteSortHeader sortKey="player" defaultSort="type" defaultDir="asc">Player</RouteSortHeader>
      <th scope="col">Club</th>
      <th scope="col">Drafted from</th>
      <th scope="col">Signing</th>
      <RouteSortHeader sortKey="age" defaultSort="type" defaultDir="asc" className="ds-th-end">Age</RouteSortHeader>
      <RouteSortHeader sortKey="games" defaultSort="type" defaultDir="asc" className="ds-th-end">Games</RouteSortHeader>
    </>
  );

  return (
    <div className="ds-page" data-ds-page="draft-year">
      <SdCrumbs items={breadcrumbs} />

      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>{year} AFL Draft &amp; Trade Period</h1>
          <p className="ds-subline">
            {formatNumber(allCount)} selections and acquisitions in {categoriesPresent}{' '}
            {categoriesPresent === 1 ? 'category' : 'categories'}. Pick numbers count within their own draft.
            {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
          </p>
        </div>
      </header>

      <nav className="ds-year-nav" aria-label="Draft years">
        {prev ? (
          <Link className="ds-link-button" href={`/draft/${prev}`} rel="prev">← {prev}</Link>
        ) : (
          <span className="ds-link-button" aria-disabled="true">Earliest year</span>
        )}
        <Link className="ds-link-button" href="/draft">All years</Link>
        {next ? (
          <Link className="ds-link-button" href={`/draft/${next}`} rel="next">{next} →</Link>
        ) : (
          <span className="ds-link-button" aria-disabled="true">Latest year</span>
        )}
      </nav>

      <div className="ds-draft-tabs">
        <DraftCategoryNav
          basePath={basePath}
          params={navParams}
          view={view}
          counts={counts}
          fatherSonCount={fatherSonCount}
        />
      </div>

      {view.type === 'father-son' && (
        <p className="ds-section-note">
          Father–Son is how a club acquired the player, not a draft of its own. Each selection
          below keeps its real category and pick, and is counted once, in that category.
        </p>
      )}

      <FilterErrors errors={values.errors} />

      <section className="ds-section">
        <CollapsibleTable
          id="draft-picks"
          title={viewTitle}
          note={`${formatNumber(total)} matching`}
          filters={filters}
        >
          {rows.length === 0 ? (
            <div className="ds-empty">
              <h2>
                No {view.type === 'all' ? 'selections' : `${view.type === 'category' ? view.category.label : FATHER_SON_LABEL} selections`}{' '}
                {described.length > 0 ? 'match those filters' : `recorded for ${year}`}
              </h2>
              <p>
                {described.length > 0 ? 'Try widening the club, name or range filters, or ' : 'Try '}
                {view.type === 'all' ? 'another year.' : <Link href={basePath}>all {year} selections</Link>}
                {view.type === 'all' ? null : '.'}
              </p>
            </div>
          ) : (
            <>
              <SdDataTable
                columns={columns}
                rows={rows}
                rowKey={(pick) => pick.id}
                ariaLabel={`${year} draft selections`}
                tableName="picks"
                head={head}
                caption="Each pick number belongs to its own draft: National pick 1 and Rookie pick 1 are different selections, and trades, free agency, pre-draft and post-draft acquisitions carry no number. Career games count everything the player went on to play; a selection never linked to a player has none to show."
                before={(pick, i) =>
                  grouped && (i === 0 || rows[i - 1].draftKind !== pick.draftKind) ? (
                    <tr className="ds-group-row">
                      <th scope="colgroup" colSpan={7}>
                        {categoryEventLabel(pick)}
                        <span className="ds-count">{formatNumber(counts.get(pick.draftKind ?? '') ?? 0)}</span>
                      </th>
                    </tr>
                  ) : null}
              />
              <div className="ds-pagination">
                <Pagination
                  basePath={basePath}
                  params={listParams}
                  page={page}
                  pageSize={pageSize}
                  total={total}
                />
              </div>
            </>
          )}
        </CollapsibleTable>
      </section>
    </div>
  );
}
