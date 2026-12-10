// components | Footy Record draft year presentation: programme selection table
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { DraftCategoryNav } from '@/components/DraftCategoryNav';
import { FilterErrors } from '@/components/FilterErrors';
import { Pagination } from '@/components/Pagination';
import { RouteSortHeader } from '@/components/RouteSortHeader';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import type { DraftYearDesignProps } from '@/components/site-design/pages/types';
import { DsBodyCell } from '@/components/site-design/primitives/DsStatTable';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { DraftPickRow } from '@/db/queries/draft';
import { FATHER_SON_LABEL, categoryEventLabel } from '@/lib/draft-categories';
import { formatNumber, isLinked, playerPath } from '@/lib/format';

import { FR_GLYPH, FrClub, FrClubTag, FrTableFrame } from './fr-parts';

const COLUMN_COUNT = 7;

/**
 * The Footy Record draft year page (AFLDB-ISSUE-388 P2). Classic's selection table: category group
 * rows while rows arrive in category order, the Selection text the page built, the player linked
 * or left as the source wrote it (with Classic's unmatched-player behaviour), and the club as it
 * was named at the selection: tag, full name and era years, resolved by slug. A pick with no club
 * slug prints the source's own club text, as Classic does.
 */
export function FootyRecordDraftYear({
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
  const columns: DsColumn<DraftPickRow>[] = [
    {
      key: 'selection',
      label: 'Selection',
      kind: 'text',
      render: (pick) => selectionTexts[pick.id],
    },
    {
      key: 'player',
      label: 'Player',
      kind: 'text',
      render: (pick) => (
        <>
          {pick.playerId && isLinked(pick.linkStatus) ? (
            <Link href={playerPath(pick.playerSlug!, pick.playerId)}>{pick.playerDisplayName}</Link>
          ) : (
            pick.playerNameRaw
          )}
          {!isLinked(pick.linkStatus) && <UnmatchedPlayer targetTable="draft_picks" targetId={pick.id} />}
        </>
      ),
    },
    {
      key: 'club',
      label: 'Club',
      kind: 'text',
      render: (pick) => (pick.clubSlug ? (
        <span className="ds-fr-club">
          <FrClubTag slug={pick.clubSlug} />
          <FrClub slug={pick.clubSlug} fallback={pick.clubName} variant="name-era" />
        </span>
      ) : (
        pick.clubNameRaw ?? <span className="ds-fr-muted">—</span>
      )),
    },
    {
      key: 'originClub',
      label: 'Drafted from',
      kind: 'text',
      render: (pick) => pick.originClub ?? <span className="not-recorded">—</span>,
    },
    {
      key: 'signing',
      label: 'Signing',
      kind: 'text',
      render: (pick) => pick.signing ?? <span className="not-recorded">—</span>,
    },
    { key: 'draftAge', label: 'Age', kind: 'stat', value: (pick) => pick.draftAge },
    { key: 'careerGames', label: 'Games', kind: 'stat', value: (pick) => pick.careerGames },
  ];
  // The query's sort keys for the sortable headings; Club, Drafted from and Signing do not sort.
  const sortKeys: Record<string, string> = { selection: 'pick', player: 'player', draftAge: 'age', careerGames: 'games' };
  const kindLabel = view.type === 'category' ? view.category.label : FATHER_SON_LABEL;

  return (
    <div className="ds-page ds-fr-draft-year" data-ds-page="draft-year">
      <Breadcrumbs items={breadcrumbs} />

      <header className="ds-fr-masthead ds-fr-masthead-compact ds-fr-draft-head">
        <div>
          <p className="ds-fr-kicker">Draft history</p>
          <h1>{`${year} AFL Draft & Trade Period`}</h1>
          <p className="ds-fr-lede">
            {formatNumber(allCount)} selections and acquisitions in {categoriesPresent}{' '}
            {categoriesPresent === 1 ? 'category' : 'categories'}. Pick numbers count within their
            own draft.
            {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
          </p>
        </div>
        <nav className="ds-fr-years-nav" aria-label="Draft years">
          {prev ? (
            <Link href={`/draft/${prev}`} rel="prev">← {prev}</Link>
          ) : (
            <span aria-disabled="true">Earliest year</span>
          )}
          <Link href="/draft">All years</Link>
          {next ? (
            <Link href={`/draft/${next}`} rel="next">{next} →</Link>
          ) : (
            <span aria-disabled="true">Latest year</span>
          )}
        </nav>
      </header>

      <div className="ds-fr-categories">
        <DraftCategoryNav
          basePath={basePath}
          params={navParams}
          view={view}
          counts={counts}
          fatherSonCount={fatherSonCount}
        />
      </div>

      {view.type === 'father-son' && (
        <p className="ds-fr-section-note">
          Father–Son is how a club acquired the player, not a draft of its own. Each selection
          below keeps its real category and pick, and is counted once, in that category.
        </p>
      )}

      <FilterErrors errors={values.errors} />

      <section className="ds-fr-section" id="draft-picks" aria-labelledby="ds-fr-picks-title">
        <div className="ds-fr-section-head">
          <h2 id="ds-fr-picks-title">{viewTitle}</h2>
          <span className="ds-fr-section-count">{formatNumber(total)} matching</span>
        </div>
        <div className="ds-fr-filters">{filters}</div>

        {rows.length === 0 ? (
          <div className="ds-fr-empty">
            <h2>
              No {view.type === 'all' ? 'selections' : `${kindLabel} selections`}{' '}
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
            <FrTableFrame
              ariaLabel={`${year} draft selections`}
              dataTable="picks"
              caption="Each pick number belongs to its own draft: National pick 1 and Rookie pick 1 are different selections, and trades, free agency, pre-draft and post-draft acquisitions carry no number. Career games count everything the player went on to play; a selection never linked to a player has none to show."
            >
              <thead>
                <tr>
                  {columns.map((column) => {
                    const sortKey = sortKeys[column.key];
                    const end = column.kind === 'stat';
                    return sortKey ? (
                      <RouteSortHeader
                        key={column.key}
                        sortKey={sortKey}
                        defaultSort="type"
                        defaultDir="asc"
                        className={end ? 'ds-th-end' : undefined}
                      >
                        {column.label}
                      </RouteSortHeader>
                    ) : (
                      <th
                        key={column.key}
                        scope="col"
                        className={end ? 'ds-th-end' : undefined}
                        data-ds-head={column.key}
                      >
                        {column.label}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.flatMap((pick, i) => {
                  const out = [];
                  if (grouped && (i === 0 || rows[i - 1].draftKind !== pick.draftKind)) {
                    out.push(
                      <tr key={`group-${pick.draftKind ?? pick.draftType}-${pick.id}`} className="ds-fr-group-row">
                        <th scope="colgroup" colSpan={COLUMN_COUNT}>
                          {categoryEventLabel(pick)}
                          <span className="ds-fr-group-count">{formatNumber(counts.get(pick.draftKind ?? '') ?? 0)}</span>
                        </th>
                      </tr>,
                    );
                  }
                  out.push(
                    <tr key={pick.id} data-ds-row={pick.id}>
                      {columns.map((column) => (
                        <DsBodyCell key={column.key} column={column} row={pick} glyph={FR_GLYPH} />
                      ))}
                    </tr>,
                  );
                  return out;
                })}
              </tbody>
            </FrTableFrame>

            <Pagination basePath={basePath} params={listParams} page={page} pageSize={pageSize} total={total} />
          </>
        )}
      </section>
    </div>
  );
}
