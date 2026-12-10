import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';

import { JsonLd } from '@/components/JsonLd';
import { HomeRecordPanel } from '@/components/HomeRecordPanel';
import { SearchBox } from '@/components/SearchBox';
import { BROWSE_SECTIONS } from '@/lib/site-nav-model';
import { sql } from '@/db/client';
import { getVaultMeetings } from '@/db/queries/matches';
import { getHomeRecord } from '@/db/queries/home-records';
import { getSiteSettings } from '@/db/queries/site-settings';
import {
  formatDate, formatNumber, formatRoundShort, matchPath, seasonPath,
} from '@/lib/format';
import { pageMetadata } from '@/lib/seo';
import { getHomeRecordDefinition } from '@/lib/home-records';
import {
  homeSection, homeSectionRows, visibleHomeSections, type HomeSectionId,
} from '@/lib/site-settings';
import { websiteSchema } from '@/lib/structured-data';
import { HomeDesign } from '@/components/site-design/pages/HomeDesign';
import { getEffectiveSiteDesign } from '@/lib/site-design';

// Historical data changes only when an import runs. The one exception is
// "From the vault", which is deliberately random: this window is also how
// often it deals a different set of old meetings.
export const revalidate = 3600;

const HOME_DESCRIPTION =
  'Every VFL/AFL player, club, season, match and record since 1897. '
  + 'Career statistics, ladders, finals, Brownlow Medal counts, awards, the draft '
  + 'and venue history — with AFLW covered separately.';

/**
 * The home page had no metadata of its own and fell through to the root
 * layout's defaults, which meant the site's most linked-to URL was the only
 * page with no canonical at all. Everything else here is what the layout
 * already said; the canonical and the og:url are the additions.
 */
export const metadata: Metadata = {
  ...pageMetadata({
    title: 'AFL & VFL Statistics, Records and Match History',
    description: HOME_DESCRIPTION,
    path: '/',
  }),
  // Next applies a layout's `title.template` only to CHILD segments, and this
  // page shares the root segment with the layout that declares it — so the
  // plain title above would render with no "| AFLDB" suffix. Spell the full
  // title out absolutely; og:title already carries its own absolute suffix.
  title: { absolute: 'AFL & VFL Statistics, Records and Match History | AFLDB' },
};

async function getOverview() {
  const [row] = await sql<{
    players: number; matches: number; playerGames: number;
    clubs: number; venues: number; seasons: number;
    firstSeason: number; lastSeason: number;
  }[]>`
    SELECT (SELECT count(*) FROM players)::int             AS players,
           (SELECT count(*) FROM matches)::int             AS matches,
           (SELECT count(*) FROM player_match_stats)::int  AS "playerGames",
           (SELECT count(*) FROM clubs)::int               AS clubs,
           (SELECT count(*) FROM venues)::int              AS venues,
           (SELECT count(*) FROM seasons)::int             AS seasons,
           (SELECT min(year) FROM seasons)::int            AS "firstSeason",
           (SELECT max(year) FROM seasons)::int            AS "lastSeason"
  `;
  return row;
}

export default async function HomePage() {
  const settings = await getSiteSettings();
  const visible = visibleHomeSections(settings.homeLayout);
  const record = getHomeRecordDefinition(settings.homeRecord);

  // Only the sections actually being rendered are queried: hiding a panel in
  // /admin/settings should cost the front page a round trip, not just a
  // <section>.
  const [overview, vault, homeRecord] = await Promise.all([
    getOverview(),
    visible.includes('vault') ? getVaultMeetings(6) : Promise.resolve([]),
    visible.includes('record')
      ? getHomeRecord(record.value, 5)
      : Promise.resolve({ definition: record, rows: [] }),
  ]);

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <HomeDesign
      design={design}
      visible={visible}
      record={record}
      overview={overview}
      vault={vault}
      homeRecord={homeRecord}
      searchPlaceholders={settings.searchPlaceholdersAfl}
      searchInterval={settings.searchPlaceholderInterval}
      searchAnimation={settings.searchPlaceholderAnimation}
      websiteSchema={websiteSchema(HOME_DESCRIPTION)}
    />
  );

  const sections: Record<HomeSectionId, React.ReactNode> = {
    stats: (
      <div className="stat-strip">
        <div className="stat">
          <div className="value">{formatNumber(overview.players)}</div>
          <div className="label">Players</div>
        </div>
        <div className="stat">
          <div className="value">{formatNumber(overview.matches)}</div>
          <div className="label">Matches</div>
        </div>
        <div className="stat">
          <div className="value">{formatNumber(overview.seasons)}</div>
          <div className="label">Seasons</div>
        </div>
        <div className="stat">
          <div className="value">{formatNumber(overview.playerGames)}</div>
          <div className="label">Player games</div>
        </div>
      </div>
    ),

    vault: (
      <section>
        <div className="split-head">
          <h2>From the vault</h2>
          <Link className="more" href={seasonPath(overview.lastSeason)}>
            All {overview.lastSeason} →
          </Link>
        </div>
        <p className="lede">
          The clubs that met in the most recent round, each shown one earlier
          meeting drawn at random from the {overview.seasons} seasons behind it.
        </p>

        {vault.length === 0 ? (
          <p className="muted">No earlier meetings to draw from.</p>
        ) : vault.map((m) => (
          <div className="ledger-row" key={m.latestId}>
            <span>
              <Link className="fixture" href={matchPath(m.id)}>
                {m.homeName} v {m.awayName}
              </Link>
              <span className="ledger-note">
                {formatNumber(m.meetings)} meetings · last met {m.latestSeason}
              </span>
            </span>
            <span className="figures">
              <span className="score">{m.homeScore}–{m.awayScore}</span>
              <span className="when">
                {formatRoundShort(m.roundType, m.roundNumber)} · {formatDate(m.matchDate)}
              </span>
            </span>
          </div>
        ))}
      </section>
    ),

    record: <HomeRecordPanel result={homeRecord} />,

    browse: (
      <section className="section">
        <h2>Browse the record</h2>
        <nav className="grid" aria-label="Browse">
          {BROWSE_SECTIONS.map((item) => (
            <Link key={item.href} href={item.href} className="card">
              <h3>{item.label}</h3>
              <div className="meta">{item.meta}</div>
            </Link>
          ))}
        </nav>
      </section>
    ),
  };

  return (
    <>
      {/* Site-level identity, declared once on the one page that is
          unambiguously the site rather than a page within it. The
          SearchAction describes /search?q=, which is a real public GET. */}
      <JsonLd data={websiteSchema(HOME_DESCRIPTION)} />

      <div className="almanac-hero">
        <h1>Every player. Every game. Since {overview.firstSeason}.</h1>
        <p className="tagline">
          One line of enquiry for {overview.seasons} seasons of the VFL and AFL.
          Type a name, a club, a ground, a season, a round or an award.
        </p>

        <div className="hero-search">
          <SearchBox
            autoFocus
            placeholders={settings.searchPlaceholdersAfl}
            intervalSeconds={settings.searchPlaceholderInterval}
            animation={settings.searchPlaceholderAnimation}
          />

          <div className="try-chips">
            <span className="try-label">Try</span>
            <Link className="chip" href="/search?q=Michael+Tuck">Michael Tuck</Link>
            <Link className="chip" href={seasonPath(1989)}>The 1989 season</Link>
            <Link className="chip" href="/records/most-goals">Most career goals</Link>
            <Link className="chip" href="/records/most-disposals-in-a-game">
              Most disposals in a match
            </Link>
          </div>
        </div>
      </div>

      {/* Order and visibility are the super admin's (see /admin/settings);
          the two narrow panels share one ruled row when they are adjacent. */}
      {homeSectionRows(visible).map((row) => {
        if (row.length > 1) {
          return (
            <div className="split" key={row.join()}>
              {row.map((id) => <div key={id}>{sections[id]}</div>)}
            </div>
          );
        }
        // A panel on its own has no .split to give it room, so it takes the
        // ordinary section spacing instead; stats and browse bring their own.
        const [id] = row;
        return homeSection(id)?.panel
          ? <div className="section" key={id}>{sections[id]}</div>
          : <Fragment key={id}>{sections[id]}</Fragment>;
      })}
    </>
  );
}
