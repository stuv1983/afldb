// components | footy-record AwardsIndex presentation: the awards and honours contents page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { AwardsIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { awardPath, formatNumber, formatSpan, honourTeamPath, playerPath } from '@/lib/format';
import { honourTeamSlug } from '@/lib/slugs';

import { sortedBy } from './fr-p3-parts';
import { FrContents, FrHook, FrLedger, FrP4Masthead, type FrEntry, type FrLedgerColumn } from './fr-p4-parts';

type Leader = AwardsIndexDesignProps['under22Leaders'][number];
type Winner = AwardsIndexDesignProps['under22Winners'][number];
type Award = AwardsIndexDesignProps['awards'][number];

/** Classic's honour-team ordering: All-Australian ahead of 22 Under 22, otherwise the order the page grouped them in. */
const representativeOrder = (a: Award, b: Award): number => {
  if (a.name === 'All-Australian Team' && b.name === '22 Under 22 Team') return -1;
  if (a.name === '22 Under 22 Team' && b.name === 'All-Australian Team') return 1;
  return 0;
};

const awardMeta = (award: Award, category: string): string =>
  `${award.clubSlug ? `${award.clubName} · ` : ''}${award.competition ? `${award.competition} · ` : ''}`
  + `${formatSpan(award.firstSeason, award.lastSeason)} · ${formatNumber(award.winnerCount)} `
  + `${category === 'honour_team' ? 'selections' : 'winners'}`;

/**
 * The rows of the 22 Under 22 selections carry no id in Classic's markup, so a row is keyed by what identifies it: the
 * season and the name, lower-cased and hyphenated (a player is selected once a season).
 */
const winnerKey = (w: Winner): string =>
  `${w.season}-${w.playerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`;

const LEADER_COLUMNS: FrLedgerColumn<Leader>[] = [
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (l) => (l.slug && l.playerId ? <Link href={playerPath(l.slug, l.playerId)}>{l.displayName}</Link> : l.displayName),
  },
  { key: 'selections', label: 'Selections', kind: 'stat', value: (l) => l.wins },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (l) => l.seasons },
];

const WINNER_COLUMNS: FrLedgerColumn<Winner>[] = [
  { key: 'season', label: 'Season', kind: 'text', render: (w) => w.season },
  {
    kind: 'composite',
    key: 'player',
    label: 'Player',
    render: (w) => (
      <>
        <FrHook col="player" kind="text">
          {w.playerSlug && w.playerId ? <Link href={playerPath(w.playerSlug, w.playerId)}>{w.playerName}</Link> : w.playerName}
        </FrHook>{' '}
        <FrHook col="roles" kind="text" className="ds-fr-muted">
          {w.isCaptain && '(c)'}
          {w.isCaptain && w.isViceCaptain && ' '}
          {w.isViceCaptain && '(vc)'}
        </FrHook>
      </>
    ),
  },
  { key: 'position', label: 'Position', kind: 'text', render: (w) => w.position },
];

/**
 * `/awards` in Footy Record (AFLDB-ISSUE-388 P4): the contents page of the honours board. Each group of awards is a
 * ruled list of linked entries in Classic's group order (Classic's representative-team ordering reproduced on a copy),
 * then the 22 Under 22 tables. Classic emits no breadcrumb here, so none is added. No club identity is imported.
 */
export function FootyRecordAwardsIndex({
  awards,
  byCategory,
  categoryHeadings,
  categoryOrder,
  totalWinners,
  honourTeams,
  under22Award,
  under22Leaders,
  under22Winners,
}: AwardsIndexDesignProps) {
  const groups = categoryOrder
    .filter((category) => byCategory.has(category))
    .map((category) => {
      const list = [...(byCategory.get(category) ?? [])];
      if (category === 'honour_team') list.sort(representativeOrder);
      const entries: FrEntry[] = list.map((award) => ({
        key: award.slug,
        href: awardPath(award.slug),
        title: award.name,
        meta: awardMeta(award, category),
      }));
      return { category, heading: categoryHeadings[category], entries };
    });

  return (
    <div className="ds-page ds-fr-index" data-ds-page="awards-index">
      <FrP4Masthead kicker="The honours board" title="Awards and Honours">
        <p className="ds-fr-lede">
          {awards.length} awards and {formatNumber(totalWinners)} recorded honours.
        </p>
      </FrP4Masthead>

      <p className="ds-fr-notice">
        Where a source named a player AFLDB cannot identify with confidence, the name is shown as the source spelled it and
        is not linked. That is common in the earlier representative teams and the Hall of Fame, which include players from
        the state leagues who never played VFL/AFL.
      </p>

      <section className="ds-fr-section">
        <h2>Brownlow Medal</h2>
        <p className="ds-fr-section-note">Vote counts by season, from 1924.</p>
        <FrContents
          table="brownlow-card"
          ariaLabel="Brownlow Medal"
          entries={[{ key: 'brownlow', href: '/brownlow', title: 'Brownlow Medal', meta: 'Vote counts by season' }]}
        />
      </section>

      {groups.map(({ category, heading, entries }) => (
        <section className="ds-fr-section" key={category}>
          <h2>{heading?.title ?? category}</h2>
          {heading?.note && <p className="ds-fr-section-note">{heading.note}</p>}
          <FrContents table={`awards-${category}`} ariaLabel={heading?.title ?? category} entries={entries} />
        </section>
      ))}

      <section className="ds-fr-section">
        <h2>Hall of Fame</h2>
        <p className="ds-fr-section-note">The Australian Football Hall of Fame, including its Legends.</p>
        <FrContents
          table="hall-of-fame-card"
          ariaLabel="Hall of Fame"
          entries={[
            {
              key: 'hall-of-fame',
              href: '/hall-of-fame',
              title: 'Australian Football Hall of Fame',
              meta: 'Inductees and Legends, 1996 onwards',
            },
          ]}
        />
      </section>

      {honourTeams.length > 0 && (
        <section className="ds-fr-section">
          <h2>Teams of the century</h2>
          <p className="ds-fr-section-note">
            Retrospective sides. Several were selected across leagues, so not every member has a VFL/AFL record.
          </p>
          <FrContents
            table="honour-teams"
            ariaLabel="Teams of the century"
            entries={honourTeams.map((team) => ({
              key: honourTeamSlug(team.teamName),
              href: honourTeamPath(honourTeamSlug(team.teamName)),
              title: team.teamName,
              meta: `${team.members} selected · ${team.linked} with an AFLDB record`,
            }))}
          />
        </section>
      )}

      {under22Award && under22Winners.length > 0 && (
        <section className="ds-fr-section">
          <h2>22 Under 22 Selections</h2>
          <div className="ds-fr-pair">
            <div>
              <h3 className="ds-fr-rb-subhead">Most Selections</h3>
              <FrLedger
                id="under22-leaders"
                columns={LEADER_COLUMNS}
                rows={sortedBy(under22Leaders.slice(0, 20), (l) => l.wins, 'number', 'desc')}
                rowKey={(l) => (l.slug && l.playerId ? String(l.playerId) : l.displayName)}
                ariaLabel="22 Under 22: most selections"
                pin={1}
              />
            </div>
            <div>
              <h3 className="ds-fr-rb-subhead">All Selections (Latest First)</h3>
              <FrLedger
                id="under22-winners"
                columns={WINNER_COLUMNS}
                rows={sortedBy(under22Winners, (w) => w.season, 'number', 'desc')}
                rowKey={winnerKey}
                ariaLabel="22 Under 22: every selection, latest first"
              />
            </div>
          </div>
        </section>
      )}

      <section className="ds-fr-section">
        <h2>Elsewhere in AFLDB</h2>
        <FrContents
          table="elsewhere"
          ariaLabel="Elsewhere in AFLDB"
          entries={[
            { key: 'brownlow', href: '/brownlow', title: 'Brownlow Medal', meta: 'Full vote history from 1924, held separately' },
            { key: 'clubs', href: '/clubs', title: 'Clubs', meta: 'Best-and-fairest and captains sit on each club page' },
          ]}
        />
      </section>
    </div>
  );
}
