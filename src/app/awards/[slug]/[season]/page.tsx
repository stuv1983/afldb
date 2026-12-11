import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CollapsibleTable } from '@/components/CollapsibleTable';
import { ReorderableSections } from '@/components/ReorderableSections';
import { SortableTable } from '@/components/SortableTable';
import { AwardSeasonDesign } from '@/components/site-design/pages/AwardSeasonDesign';
import { UnmatchedPlayer } from '@/components/UnmatchedPlayer';
import {
  getAward,
  getAwardSeason,
  getAwardSeasons,
  getNominationsBySeason,
} from '@/db/queries/awards';
import {
  awardPath,
  awardSeasonPath,
  clubPath,
  formatStat,
  isLinked,
  playerPath,
  seasonPath,
  shouldShowUnmatched,
} from '@/lib/format';
import { parseSeason as parseSharedSeason } from '@/lib/params';
import { notFoundMetadata, pageMetadata } from '@/lib/seo';
import { getEffectiveSiteDesign } from '@/lib/site-design';

export const revalidate = 86400;

const RISING_STAR = 'rising-star';

/** Statistics shown for a Rising Star nomination, in reading order. */
const STAT_ORDER: { key: string; label: string }[] = [
  { key: 'disposals', label: 'D' },
  { key: 'kicks', label: 'K' },
  { key: 'handballs', label: 'HB' },
  { key: 'marks', label: 'M' },
  { key: 'tackles', label: 'T' },
  { key: 'goals', label: 'G' },
  { key: 'behinds', label: 'B' },
  { key: 'hitouts', label: 'HO' },
];

/** The shared strict season parse (AFLDB-ISSUE-357), kept null-returning for this route. */
function parseSeason(value: string): number | null {
  return parseSharedSeason(value) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; season: string }>;
}): Promise<Metadata> {
  const { slug, season } = await params;
  if (slug === 'brownlow-medal' && parseSeason(season) !== null) permanentRedirect(`/brownlow/${parseSeason(season)}`);
  const award = await getAward(slug);
  const year = parseSeason(season);
  if (!award || year === null) return notFoundMetadata('Award season');

  return pageMetadata({
    title: `${year} ${award.name} — Winner and Full Result`,
    description: `The ${year} ${award.name} in full: winner, club and season statistics.`,
    path: awardSeasonPath(award.slug, year),
  });
}

export default async function AwardSeasonPage({
  params,
}: {
  params: Promise<{ slug: string; season: string }>;
}) {
  const { slug, season } = await params;
  const year = parseSeason(season);
  if (year === null) notFound();
  if (slug === 'brownlow-medal') permanentRedirect(`/brownlow/${year}`);

  const award = await getAward(slug);
  if (!award) notFound();

  const isRisingStar = award.slug === RISING_STAR;

  const [members, nominations, allSeasons] = await Promise.all([
    getAwardSeason(award.id, year),
    isRisingStar ? getNominationsBySeason(award.id, year) : Promise.resolve([]),
    getAwardSeasons(award.id),
  ]);

  if (members.length === 0 && nominations.length === 0) notFound();

  const seasonIndex = allSeasons.indexOf(year);
  const newer = seasonIndex > 0 ? allSeasons[seasonIndex - 1] : null;
  const older = seasonIndex >= 0 && seasonIndex < allSeasons.length - 1
    ? allSeasons[seasonIndex + 1]
    : null;

  // Only show a statistic column when at least one nomination recorded it:
  // tackles were not collected in 1993, and an empty column would read as
  // a row of zeroes.
  const shownStats = STAT_ORDER.filter((s) =>
    nominations.some((n) => n.statLine?.[s.key] !== undefined));

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <AwardSeasonDesign
      design={design}
      award={award}
      year={year}
      members={members}
      nominations={nominations}
      shownStats={shownStats}
      older={older}
      newer={newer}
      breadcrumbs={[
        { label: 'Awards', href: '/awards' },
        { label: award.name, href: awardPath(award.slug) },
        { label: String(year) },
      ]}
    />
  );

  const sections: { id: string; label: string; node: React.ReactNode }[] = [];

  if (members.length > 0) {
    const memberLabel = award.category === 'honour_team' ? 'The team' : 'Winner';
    sections.push({
      id: 'members',
      label: memberLabel,
      node: (
        <section className="section">
          <CollapsibleTable title={memberLabel}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {members.some((m) => m.position) && <th scope="col">Position</th>}
                  <th scope="col">Player</th>
                  <th scope="col">Club</th>
                  {members.some((m) => m.note) && <th scope="col">Note</th>}
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id}>
                    {members.some((x) => x.position) && (
                      <td className="nowrap">{m.position ?? <span className="muted">—</span>}</td>
                    )}
                    <td className="wide">
                      {m.playerId && isLinked(m.linkStatus) ? (
                        <Link href={playerPath(m.playerSlug!, m.playerId)}>{m.playerName}</Link>
                      ) : (
                        <span title="Not linked to an AFLDB player">{m.playerName}</span>
                      )}
                      {m.isCaptain && <strong> (c)</strong>}
                      {m.isViceCaptain && <span> (vc)</span>}
                      {shouldShowUnmatched({
                        linkStatus: m.linkStatus,
                        clubName: m.clubNameRaw ?? m.clubName,
                        clubId: m.clubId,
                      }) && <UnmatchedPlayer targetTable="award_winners" targetId={m.id} />}
                    </td>
                    <td>
                      {m.clubSlug
                        ? <Link href={clubPath(m.clubSlug)}>{m.clubName}</Link>
                        : <span className="muted">{m.clubNameRaw ?? '—'}</span>}
                    </td>
                    {members.some((x) => x.note) && (
                      <td className="wide muted">{m.note ?? ''}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </CollapsibleTable>
        </section>
      ),
    });
  }

  if (nominations.length > 0) {
    sections.push({
      id: 'round-by-round-nominations',
      label: 'Round-by-round nominations',
      node: (
        <section className="section">
          <p className="section-note">
            The nominee’s figures are from the match that earned the nomination. A dash
            means the statistic was not collected that season, not that none was recorded.
          </p>
          <CollapsibleTable title="Round-by-round nominations">
          <div className="table-wrap">
            <SortableTable
              defaultSort="rd"
              defaultDir="asc"
              columns={[
                { key: 'rd', label: 'Rd', sortType: 'number', className: 'num' },
                { key: 'player', label: 'Player', sortType: 'text' },
                { key: 'club', label: 'Club', sortType: 'text' },
                { key: 'opponent', label: 'Opponent', sortType: 'text' },
                ...shownStats.map((s) => ({
                  key: s.key,
                  label: s.label,
                  sortType: 'number' as const,
                  className: 'num',
                })),
              ]}
              items={nominations.map((n) => ({
                id: String(n.id),
                values: {
                  rd: n.roundNumber ?? 999,
                  player: n.playerName,
                  club: n.clubName ?? '',
                  opponent: n.opponentName ?? '',
                  ...Object.fromEntries(
                    shownStats.map((s) => [s.key, n.statLine?.[s.key] ?? -1])
                  ),
                },
                element: (
                  <tr key={n.id}>
                    <td className="num">{n.roundNumber ?? '—'}</td>
                    <td className="wide">
                      {n.playerId && isLinked(n.linkStatus) ? (
                        <Link href={playerPath(n.playerSlug!, n.playerId)}>{n.playerName}</Link>
                      ) : (
                        n.playerName
                      )}
                      {shouldShowUnmatched({
                        linkStatus: n.linkStatus,
                        clubName: n.clubName,
                      }) && <UnmatchedPlayer targetTable="award_nominations" targetId={n.id} />}
                      {n.isWinner && <strong> — winner</strong>}
                      {n.isIneligible && (
                        <span
                          className="badge badge-warn"
                          title={n.ineligibleReason ?? undefined}
                        >
                          Ineligible
                        </span>
                      )}
                    </td>
                    <td>
                      {n.clubSlug
                        ? <Link href={clubPath(n.clubSlug)}>{n.clubName}</Link>
                        : <span className="muted">—</span>}
                    </td>
                    <td>
                      {n.opponentSlug
                        ? <Link href={clubPath(n.opponentSlug)}>{n.opponentName}</Link>
                        : <span className="muted">—</span>}
                    </td>
                    {shownStats.map((s) => (
                      <td className="num" key={s.key}>
                        {formatStat(n.statLine?.[s.key] ?? null)}
                      </td>
                    ))}
                  </tr>
                ),
              }))}
            />
          </div>
          </CollapsibleTable>
        </section>
      ),
    });
  }

  return (
    <>
      <Breadcrumbs items={[
        { label: 'Awards', href: '/awards' },
        { label: award.name, href: awardPath(award.slug) },
        { label: String(year) },
      ]} />

      <div className="page-header">
        <h1>{year} {award.name}</h1>
        <p className="subtitle">
          <Link href={seasonPath(year)}>The {year} season</Link>
        </p>
      </div>

      <nav className="pagination" aria-label="Seasons">
        {older
          ? <Link href={awardSeasonPath(award.slug, older)}>← {older}</Link>
          : <span className="muted">←</span>}
        <Link href={awardPath(award.slug)}>All seasons</Link>
        {newer
          ? <Link href={awardSeasonPath(award.slug, newer)}>{newer} →</Link>
          : <span className="muted">→</span>}
      </nav>

      <ReorderableSections
        storageKey={awardSeasonPath(award.slug, year)}
        sections={sections}
      />
    </>
  );
}
