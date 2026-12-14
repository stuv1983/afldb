// components | Footy Record players compare comparison body sections
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PlayerPicker } from '@/components/PlayerPicker';
import type {
  CompareBasis,
  CompareLink,
  PlayersCompareComparisonProps,
} from '@/components/site-design/pages/types-p5';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { HeadToHeadMatch, HeadToHeadRelationship } from '@/db/queries/player-compare';
import type { PlayerProfile } from '@/db/queries/players';
import {
  clubPath,
  formatDate,
  formatNumber,
  formatSpan,
  matchPath,
  NOT_RECORDED,
  playerPath,
} from '@/lib/format';

import { FrHook, type FrLedgerColumn } from './fr-p4-parts';
import { FrP5Section, FrP5Table } from './fr-p5-parts';

type Honours = PlayersCompareComparisonProps['honoursA'];
type CareerRow = PlayersCompareComparisonProps['careerRows'][number];
type StatRow = PlayersCompareComparisonProps['statRows'][number];

/**
 * The note both comparison tables carry (V-CA-04, ISSUE-388 P5 visual review FIX-4). The Leader column prints `—` for a tie and for a
 * figure that cannot be compared (`leader()` in `src/app/players/compare/page.tsx`, unchanged), and the site footer says `—` means not
 * collected; this sentence says what the mark means in this column. It is the same in all three designs and never calls the mark a "dash".
 */
const LEADER_NOTE = '— under Leader means neither player leads: the two figures are level, or cannot be compared.';

/** The pickers and the two hidden fields of Classic's form: `a`, `b`, `rel` and `basis`, with Classic's button. */
export function FrCompareForm({
  aPlayer,
  bPlayer,
  rel,
  basis,
}: {
  aPlayer: PlayerProfile | null;
  bPlayer: PlayerProfile | null;
  rel: HeadToHeadRelationship;
  basis: CompareBasis;
}) {
  return (
    <form action="/players/compare" method="get" className="ds-fr-p5-form ds-fr-p5-pickers">
      <div className="ds-fr-p5-pickers-row">
        <PlayerPicker
          name="a"
          label="First player"
          initialSelected={aPlayer ? { id: aPlayer.id, label: aPlayer.displayName } : null}
        />
        <span className="ds-fr-p5-vs" aria-hidden="true">vs</span>
        <PlayerPicker
          name="b"
          label="Second player"
          initialSelected={bPlayer ? { id: bPlayer.id, label: bPlayer.displayName } : null}
        />
      </div>
      <input type="hidden" name="rel" value={rel} />
      <input type="hidden" name="basis" value={basis} />
      <button type="submit" className="btn btn-primary">Compare</button>
    </form>
  );
}

/** Classic's `sort-nav` strip: a lead word then the options; the link Classic marks `aria-current` is marked here. */
function FrTabs<T extends string>({ id, label, lead, links }: { id: string; label: string; lead: string; links: CompareLink<T>[] }) {
  return (
    <nav aria-label={label} className="ds-fr-p5-tabs" data-ds-table={id}>
      <div data-ds-row="links">
        <span className="ds-fr-p5-tabs-lead">{lead}</span>
        {links.map((link) => (
          <Link
            key={link.value}
            href={link.href}
            className="ds-fr-p5-tab"
            aria-current={link.current ? 'true' : undefined}
          >
            {link.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** One measure's figure: Brownlow votes through Classic's text, every other measure a statistic. */
function careerCell(row: CareerRow, col: 'a' | 'b', value: number | null): ReactNode {
  if (row.label === 'Brownlow votes') {
    return <FrHook col={col} kind="brownlow">{formatNumber(value)}</FrHook>;
  }
  return (
    <FrHook col={col} kind="stat">
      <StatValue value={value} glyph="nr" />
    </FrHook>
  );
}

/** The list lines of one player's honours: the same lines, in the same order, as Classic's panel. */
function honourLines(honours: Honours): { key: string; text: string }[] {
  const lines: { key: string; text: string }[] = [];
  if (honours.hallOfFame) {
    lines.push({
      key: 'hall-of-fame',
      text: `Australian Football Hall of Fame${honours.hallOfFame.inductedYear ? ` (${honours.hallOfFame.inductedYear})` : ''}`,
    });
  }
  if (honours.firstKickGoal) {
    const lead = honours.firstKickGoal.consecutiveGoalKicks > 1
      ? `Goal with each of their first ${honours.firstKickGoal.consecutiveGoalKicks} VFL/AFL kicks`
      : 'Goal with their first VFL/AFL kick';
    lines.push({ key: 'first-kick-goal', text: `${lead} — ${honours.firstKickGoal.season}` });
  }
  for (const a of honours.awards) {
    lines.push({ key: `award-${a.slug}`, text: `${a.name}${a.wins > 1 ? ` ×${a.wins}` : ''} — ${a.seasons}` });
  }
  if (honours.nominations.length > 0) {
    const seasons = [...new Set(honours.nominations.map((n) => n.season))].join(', ');
    lines.push({
      key: 'nominations',
      text: `Rising Star nomination${honours.nominations.length > 1 ? `s ×${honours.nominations.length}` : ''} — ${seasons}`,
    });
  }
  if (honours.allAustralian.length > 0) {
    lines.push({ key: 'all-australian', text: `All-Australian ×${honours.allAustralian.length}` });
  }
  if (honours.captaincies.length > 0) {
    lines.push({
      key: 'captain',
      text: `Captain: ${honours.captaincies.map((c) => c.clubName).filter((v, i, all) => all.indexOf(v) === i).join(', ')}`,
    });
  }
  for (const t of honours.honourTeams) lines.push({ key: `team-${t.teamName}`, text: t.teamName });
  return lines;
}

function HonoursPanel({ id, name, honours }: { id: string; name: string; honours: Honours }) {
  return (
    <div data-ds-table={id}>
      <div data-ds-row="list" className="ds-fr-p5-honours">
        <h3>{name}</h3>
        {honours.total === 0 ? (
          <p className="ds-fr-muted">No linked award or selection rows.</p>
        ) : (
          <ul>
            {honourLines(honours).map((line) => <li key={line.key}>{line.text}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}

const headToHeadColumns = (aName: string, bName: string): DsColumn<HeadToHeadMatch>[] => [
  { key: 'date', label: 'Date', kind: 'text', render: (m) => <Link href={matchPath(m.matchId)}>{formatDate(m.matchDate)}</Link> },
  { key: 'season', label: 'Season', kind: 'text', render: (m) => String(m.season) },
  { key: 'venue', label: 'Venue', kind: 'text', render: (m) => m.venueName },
  {
    key: 'relationship',
    label: 'Relationship',
    kind: 'text',
    render: (m) => (
      <span className={m.relationship === 'teammates' ? 'ds-fr-p5-mates' : undefined}>
        {m.relationship === 'teammates' ? 'Teammates' : 'Opponents'}
      </span>
    ),
  },
  { key: 'aClub', label: aName, kind: 'text', render: (m) => <Link href={clubPath(m.aClubSlug)}>{m.aClubName}</Link> },
  { key: 'aGoals', label: 'Goals', abbr: 'G', kind: 'stat', value: (m) => m.aGoals },
  { key: 'aDisposals', label: 'Disposals', abbr: 'D', kind: 'stat', value: (m) => m.aDisposals },
  { key: 'bClub', label: bName, kind: 'text', render: (m) => <Link href={clubPath(m.bClubSlug)}>{m.bClubName}</Link> },
  { key: 'bGoals', label: 'Goals', abbr: 'G', kind: 'stat', value: (m) => m.bGoals },
  { key: 'bDisposals', label: 'Disposals', abbr: 'D', kind: 'stat', value: (m) => m.bDisposals },
];

/**
 * The comparison in Footy Record: the two players set across from each other, the career table, the statistics on
 * Classic's chosen basis, the era gaps, the honours, and the shared matches. Every figure is as the page derived it
 * (nothing is recomputed). The Brownlow row is Classic's text, never a statistic; a statistic Classic printed as
 * not recorded is hooked as one.
 */
export function FrCompareBody({
  aPlayer,
  bPlayer,
  careerRows,
  statRows,
  basisLinks,
  relLinks,
  gaps,
  honoursA,
  honoursB,
  overlap,
  totalShared,
  headToHead,
}: PlayersCompareComparisonProps) {
  const careerColumns: FrLedgerColumn<CareerRow>[] = [
    { kind: 'composite', key: 'measure', label: 'Measure', rowHeader: true, render: (r) => r.label },
    { kind: 'composite', key: 'a', label: aPlayer.displayName, align: 'end', stat: true, render: (r) => careerCell(r, 'a', r.x) },
    { kind: 'composite', key: 'b', label: bPlayer.displayName, align: 'end', stat: true, render: (r) => careerCell(r, 'b', r.y) },
    { kind: 'text', key: 'leader', label: 'Leader', render: (r) => r.leader },
  ];
  const statColumns: FrLedgerColumn<StatRow>[] = [
    { kind: 'composite', key: 'statistic', label: 'Statistic', rowHeader: true, render: (r) => r.label },
    {
      kind: 'stat', key: 'a', label: aPlayer.displayName,
      source: (r) => (r.fmtX === NOT_RECORDED ? null : r.fmtX), format: String,
    },
    {
      kind: 'stat', key: 'b', label: bPlayer.displayName,
      source: (r) => (r.fmtY === NOT_RECORDED ? null : r.fmtY), format: String,
    },
    { kind: 'text', key: 'leader', label: 'Leader', render: (r) => r.leader },
  ];

  return (
    <>
      <div data-ds-table="players-strip">
        <div data-ds-row="strip" className="ds-fr-p5-duel">
          {[aPlayer, bPlayer].map((p, i) => (
            <div key={p.id} className="ds-fr-p5-duel-side">
              {i === 1 && <span className="ds-fr-p5-duel-v" aria-hidden="true">v</span>}
              <Link href={playerPath(p.slug, p.id)} className="ds-fr-p5-duel-name">{p.displayName}</Link>
              <span className="ds-fr-p5-duel-span">{formatSpan(p.debutSeason, p.finalSeason)}</span>
              <span className="ds-fr-p5-duel-note">
                {formatNumber(p.games)} games · {formatNumber(p.goals)} goals
              </span>
            </div>
          ))}
        </div>
      </div>

      <FrP5Section title="Career">
        <FrP5Table
          id="career"
          ariaLabel="Career measures, side by side"
          caption={LEADER_NOTE}
          columns={careerColumns}
          rows={careerRows}
          rowKey={(r) => r.label}
          pin={1}
        />
      </FrP5Section>

      {statRows.length > 0 && (
        <FrP5Section title="Statistics">
          <FrTabs id="basis-nav" label="Comparison basis" lead="Compare by" links={basisLinks} />
          <FrP5Table
            id="statistics"
            ariaLabel="Statistics, side by side"
            caption={LEADER_NOTE}
            columns={statColumns}
            rows={statRows}
            rowKey={(r) => r.label}
            pin={1}
          />
        </FrP5Section>
      )}

      {gaps.length > 0 && (
        <div data-ds-table="gaps" className="ds-fr-p5-gaps">
          <details data-ds-row="list">
            <summary>{gaps.length} statistic{gaps.length === 1 ? '' : 's'} not comparable across these eras</summary>
            <ul>
              {gaps.map((g) => {
                const have = g.have === 'a' ? aPlayer : bPlayer;
                const lack = g.have === 'a' ? bPlayer : aPlayer;
                return (
                  <li key={g.stat}>
                    {g.label}: recorded for {have.displayName} but not for {lack.displayName}
                    ({formatSpan(lack.debutSeason, lack.finalSeason)}) — not comparable.
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
      )}

      <FrP5Section title="Honours">
        <div className="ds-fr-p5-honours-pair">
          <HonoursPanel id="honours-a" name={aPlayer.displayName} honours={honoursA} />
          <HonoursPanel id="honours-b" name={bPlayer.displayName} honours={honoursB} />
        </div>
      </FrP5Section>

      <FrP5Section title="Shared matches">
        {totalShared === 0 ? (
          <p className="ds-fr-p5-prompt">These two never played in the same match.</p>
        ) : (
          <>
            <div data-ds-table="shared-strip">
              <div data-ds-row="strip">
                <div data-ds-table="shared">
                  <div data-ds-row="summary" className="ds-fr-p5-tiles">
                    <div className="ds-fr-p5-tile">
                      <span className="ds-fr-p5-tile-value" data-ds-col="together" data-ds-kind="stat">
                        <StatValue value={overlap.together} glyph="nr" />
                      </span>
                      <span className="ds-fr-p5-tile-label">As teammates</span>
                      {overlap.together > 0 && (
                        <span className="ds-fr-p5-tile-note">{formatSpan(overlap.togetherFrom, overlap.togetherTo)}</span>
                      )}
                    </div>
                    <div className="ds-fr-p5-tile">
                      <span className="ds-fr-p5-tile-value" data-ds-col="against" data-ds-kind="stat">
                        <StatValue value={overlap.against} glyph="nr" />
                      </span>
                      <span className="ds-fr-p5-tile-label">As opponents</span>
                      {overlap.against > 0 && (
                        <span className="ds-fr-p5-tile-note">{formatSpan(overlap.againstFrom, overlap.againstTo)}</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <FrTabs id="rel-nav" label="Relationship" lead="Show" links={relLinks} />

            <h2 className="ds-fr-p5-subhead">Match by match</h2>
            <FrP5Table
              id="match-by-match"
              ariaLabel="Matches the two players shared"
              caption={headToHead.length >= 500 ? 'showing the most recent 500' : `${formatNumber(headToHead.length)} matches`}
              columns={headToHeadColumns(aPlayer.displayName, bPlayer.displayName)}
              rows={headToHead}
              rowKey={(m) => m.matchId}
              pin={1}
            />
          </>
        )}
      </FrP5Section>
    </>
  );
}
