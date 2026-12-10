// components | Club Archive draft year presentation: lineage panels, category tabs, filed-under table
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { DraftCategoryNav } from '@/components/DraftCategoryNav';
import { FilterErrors } from '@/components/FilterErrors';
import { Pagination } from '@/components/Pagination';
import { RouteSortHeader } from '@/components/RouteSortHeader';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import { CaSection, CaStatTable, Kicker } from '@/components/site-design/club-archive/pages/parts';
import { ClubIdentity } from '@/components/site-design/primitives/ClubIdentity';
import { LineageStrip } from '@/components/site-design/primitives/LineageStrip';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { DraftYearDesignProps } from '@/components/site-design/pages/types';
import { getAllClubsCached, getClubIdBySlugMap } from '@/db/queries/clubs';
import type { DraftPickRow } from '@/db/queries/draft';
import {
  buildClubLineage,
  formatClubEra,
  hasClubLineage,
  type ClubLineageStep,
} from '@/lib/club-lineage';
import { FATHER_SON_LABEL, categoryEventLabel } from '@/lib/draft-categories';
import { clubPath, formatNumber, isLinked, playerPath } from '@/lib/format';

/** The row's club as the Classic page words it: the slug's club, else `clubNameRaw`, else the dash. */
function PickClub({ pick, era }: { pick: DraftPickRow; era: string | null }) {
  if (pick.clubSlug === null && pick.clubNameRaw === null) return <span className="ds-ca-muted">—</span>;
  const name = <ClubIdentity clubSlug={pick.clubSlug} fallback={pick.clubSlug ? pick.clubName : pick.clubNameRaw} />;
  return (
    <>
      {pick.clubSlug ? <Link href={clubPath(pick.clubSlug)}>{name}</Link> : name}
      {era === null ? null : <span className="ds-ca-era">{era}</span>}
    </>
  );
}

function Dash() {
  return <span className="ds-ca-muted">—</span>;
}

/**
 * `/draft/[year]` in the Club Archive design (AFLDB-ISSUE-388 P2). The Classic `h1`, trail and
 * count line, the year navigation, the category tabs (`DraftCategoryNav`), the Father-Son note,
 * the filter errors, the page's own `TableFilters` (the `filters` prop), the section titled by
 * the view with its matching count, the table (or the Classic empty state) and the Classic
 * `Pagination`.
 *
 * Each pick is filed under the club as it was named then, with that club's era beside the name
 * (Bears and Lions are distinct clubs, so distinct slugs and eras). When a club in this view has
 * a lineage, a `LineageStrip` above the table shows it once per lineage: the clubs with picks
 * in this view are marked. The club id comes from the ROW's club slug (`getClubIdBySlugMap`),
 * never from a filter value. Statistics are `StatValue` cells (`draftAge`, `careerGames`).
 *
 * Dropped (declared): the board's catalogue arrival line ("arrived from ...") and its SAMPLE
 * rows; the collapsible section header (the section is always open).
 */
export async function ClubArchiveDraftYear({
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
  const [clubs, idBySlug] = await Promise.all([getAllClubsCached(), getClubIdBySlugMap()]);

  const inView = new Set<string>();
  for (const pick of rows) if (pick.clubSlug) inView.add(pick.clubSlug);

  const eraBySlug = new Map<string, string>();
  const lineages = new Map<string, ClubLineageStep[]>();
  for (const slug of inView) {
    const id = idBySlug.get(slug);
    if (id === undefined) continue;
    const club = clubs.find((c) => c.id === id);
    const era = club === undefined ? null : formatClubEra(club.firstSeason, club.lastSeason);
    if (era !== null) eraBySlug.set(slug, era);
    const steps = buildClubLineage(clubs, id);
    if (!hasClubLineage(steps)) continue;
    const key = steps.map((s) => s.clubId).join('-');
    if (!lineages.has(key)) lineages.set(key, steps.map((s) => ({ ...s, subject: inView.has(s.clubSlug) })));
  }

  const columns: DsColumn<DraftPickRow>[] = [
    { key: 'selection', label: 'Selection', kind: 'text', render: (pick) => selectionTexts[pick.id] },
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
      label: 'Filed under (club at selection)',
      kind: 'text',
      render: (pick) => <PickClub pick={pick} era={pick.clubSlug ? (eraBySlug.get(pick.clubSlug) ?? null) : null} />,
    },
    { key: 'origin', label: 'Drafted from', kind: 'text', render: (pick) => pick.originClub ?? <Dash /> },
    { key: 'signing', label: 'Signing', kind: 'text', render: (pick) => pick.signing ?? <Dash /> },
    { key: 'draftAge', label: 'Age', kind: 'stat', value: (pick) => pick.draftAge },
    { key: 'careerGames', label: 'Games', kind: 'stat', value: (pick) => pick.careerGames },
  ];

  const emptyKind = view.type === 'all'
    ? 'selections'
    : `${view.type === 'category' ? view.category.label : FATHER_SON_LABEL} selections`;

  return (
    <div className="ds-page" data-ds-page="draft-year">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <header className="ds-ca-head">
        <Kicker>Draft · {year}</Kicker>
        <h1>{`${year} AFL Draft & Trade Period`}</h1>
        <p className="ds-ca-lede">
          {formatNumber(allCount)} selections and acquisitions in {categoriesPresent}{' '}
          {categoriesPresent === 1 ? 'category' : 'categories'}. Pick numbers count within their own draft.
          {described.length > 0 ? ` · ${described.join(' · ')}` : ''}
        </p>
      </header>

      <nav className="ds-ca-year-nav" aria-label="Draft years">
        {prev ? (
          <Link className="ds-ca-button ds-ca-button-quiet" href={`/draft/${prev}`} rel="prev">← {prev}</Link>
        ) : (
          <span className="ds-ca-button ds-ca-button-quiet" aria-disabled="true">Earliest year</span>
        )}
        <Link className="ds-ca-button ds-ca-button-quiet" href="/draft">All years</Link>
        {next ? (
          <Link className="ds-ca-button ds-ca-button-quiet" href={`/draft/${next}`} rel="next">{next} →</Link>
        ) : (
          <span className="ds-ca-button ds-ca-button-quiet" aria-disabled="true">Latest year</span>
        )}
      </nav>

      <div className="ds-ca-tabs">
        <DraftCategoryNav
          basePath={basePath}
          params={navParams}
          view={view}
          counts={counts}
          fatherSonCount={fatherSonCount}
        />
      </div>

      {view.type === 'father-son' && (
        <p className="ds-ca-lede-small">
          Father–Son is how a club acquired the player, not a draft of its own. Each selection
          below keeps its real category and pick, and is counted once, in that category.
        </p>
      )}

      <FilterErrors errors={values.errors} />

      {lineages.size > 0 && (
        <section className="ds-ca-lineage-panel" aria-labelledby="ca-lineage-title">
          <p className="ds-ca-kicker" id="ca-lineage-title">Lineage · where these picks are filed</p>
          {[...lineages.entries()].map(([key, steps]) => (
            <LineageStrip key={key} steps={steps} ariaLabel="Club lineage" />
          ))}
          <p className="ds-ca-lede-small">
            A merger or a rename is a link between records; it never renames a club’s history.
            Each pick is filed under the club as it was named at selection.
          </p>
        </section>
      )}

      <CaSection id="draft-picks" title={viewTitle} note={`${formatNumber(total)} matching`}>
        <div className="ds-ca-filters">{filters}</div>
        {rows.length === 0 ? (
          <div className="ds-ca-empty">
            <h2>
              No {emptyKind}{' '}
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
            <div data-ds-table="picks">
              <CaStatTable
                columns={columns}
                rows={rows}
                rowKey={(pick) => pick.id}
                ariaLabel="Draft selections"
                caption={
                  'Each pick number belongs to its own draft: National pick 1 and Rookie pick 1 '
                  + 'are different selections, and trades, free agency, pre-draft and post-draft '
                  + 'acquisitions carry no number. Career games count everything the player went '
                  + 'on to play; a selection never linked to a player has none to show.'
                }
                head={(
                  <tr>
                    <RouteSortHeader sortKey="pick" defaultSort="type" defaultDir="asc">Selection</RouteSortHeader>
                    <RouteSortHeader sortKey="player" defaultSort="type" defaultDir="asc">Player</RouteSortHeader>
                    <th scope="col">Filed under (club at selection)</th>
                    <th scope="col">Drafted from</th>
                    <th scope="col">Signing</th>
                    <RouteSortHeader sortKey="age" defaultSort="type" defaultDir="asc" className="ds-ca-num">Age</RouteSortHeader>
                    <RouteSortHeader sortKey="games" defaultSort="type" defaultDir="asc" className="ds-ca-num">Games</RouteSortHeader>
                  </tr>
                )}
                groupRow={(pick, i, all) =>
                  grouped && (i === 0 || all[i - 1].draftKind !== pick.draftKind) ? (
                    <tr key={`group-${pick.draftKind ?? pick.draftType}-${pick.id}`} className="ds-ca-group">
                      <th scope="colgroup" colSpan={7}>
                        {categoryEventLabel(pick)}
                        <span className="ds-ca-count">{formatNumber(counts.get(pick.draftKind ?? '') ?? 0)}</span>
                      </th>
                    </tr>
                  ) : null}
              />
            </div>
            <div className="ds-ca-pager">
              <Pagination basePath={basePath} params={listParams} page={page} pageSize={pageSize} total={total} />
            </div>
          </>
        )}
      </CaSection>
    </div>
  );
}
