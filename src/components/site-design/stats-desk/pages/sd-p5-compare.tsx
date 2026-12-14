// components | Stats Desk P5 compare parts: the picker form, strips, tables, honours and shared matches
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { PlayerPicker } from '@/components/PlayerPicker';
import type {
  CompareLink, PlayersCompareComparisonProps, PlayersCompareDesignProps,
} from '@/components/site-design/pages/types-p5';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import {
  P5Block, P5BrownlowTd, P5Fig, P5Section, P5StatTd, P5Table, P5TextStatTd, P5TextTd, P5Th,
} from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import { clubPath, formatDate, formatNumber, formatSpan, NOT_RECORDED, playerPath } from '@/lib/format';

/**
 * The note both comparison tables carry (V-CA-04, ISSUE-388 P5 visual review FIX-4). The Leader column prints `—` for a tie and for a
 * figure that cannot be compared (`leader()` in `src/app/players/compare/page.tsx`, unchanged), and the site footer says `—` means not
 * collected; this sentence says what the mark means in this column. It is the same in all three designs and never calls the mark a "dash".
 */
const LEADER_NOTE = '— under Leader means neither player leads: the two figures are level, or cannot be compared.';

/** The two pickers with their `a` and `b` fields and the `rel` and `basis` carried as hidden inputs (Classic's form). */
export function CompareForm({ aPlayer, bPlayer, rel, basis }: Pick<PlayersCompareDesignProps, 'aPlayer' | 'bPlayer' | 'rel' | 'basis'>) {
  return (
    <form action="/players/compare" method="get" className="ds-p5-form ds-p5-compare-form">
      <div className="ds-p5-pickers ds-reused">
        <PlayerPicker
          name="a"
          label="First player"
          initialSelected={aPlayer ? { id: aPlayer.id, label: aPlayer.displayName } : null}
        />
        <span className="ds-muted" aria-hidden="true">vs</span>
        <PlayerPicker
          name="b"
          label="Second player"
          initialSelected={bPlayer ? { id: bPlayer.id, label: bPlayer.displayName } : null}
        />
      </div>
      <input type="hidden" name="rel" value={rel} />
      <input type="hidden" name="basis" value={basis} />
      <button type="submit" className="ds-primary-button ds-p5-submit">Compare</button>
    </form>
  );
}

/** A strip nav (basis or relationship): the marked link is the page's `current`, the label and links as Classic prints them. */
function CompareNav<T extends string>({
  table, label, lead, links,
}: { table: string; label: string; lead: string; links: readonly CompareLink<T>[] }) {
  return (
    <div data-ds-table={table}>
      <nav className="ds-p5-nav" aria-label={label} data-ds-row="links">
        <span className="ds-p5-nav-label">{lead}</span>
        {links.map((link) => (
          <Link key={link.value} href={link.href} className="ds-p5-nav-link" aria-current={link.current ? 'true' : undefined}>
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function HonoursPanel({
  table, player, honours,
}: {
  table: string;
  player: PlayersCompareComparisonProps['aPlayer'];
  honours: PlayersCompareComparisonProps['honoursA'];
}) {
  return (
    <div data-ds-table={table}>
      <div className="ds-p5-honours" data-ds-row="list">
        <h3>{player.displayName}</h3>
        {honours.total === 0 ? (
          <p className="ds-muted">No linked award or selection rows.</p>
        ) : (
          <ul className="ds-p5-list-rows">
            {honours.hallOfFame && (
              <li>Australian Football Hall of Fame{honours.hallOfFame.inductedYear ? ` (${honours.hallOfFame.inductedYear})` : ''}</li>
            )}
            {honours.firstKickGoal && (
              <li>
                {honours.firstKickGoal.consecutiveGoalKicks > 1
                  ? `Goal with each of their first ${honours.firstKickGoal.consecutiveGoalKicks} VFL/AFL kicks`
                  : 'Goal with their first VFL/AFL kick'} — {honours.firstKickGoal.season}
              </li>
            )}
            {honours.awards.map((a) => (
              <li key={a.slug}>{a.name}{a.wins > 1 ? ` ×${a.wins}` : ''} — {a.seasons}</li>
            ))}
            {honours.nominations.length > 0 && (
              <li>
                Rising Star nomination{honours.nominations.length > 1 ? `s ×${honours.nominations.length}` : ''}
                {' — '}
                {[...new Set(honours.nominations.map((n) => n.season))].join(', ')}
              </li>
            )}
            {honours.allAustralian.length > 0 && <li>All-Australian ×{honours.allAustralian.length}</li>}
            {honours.captaincies.length > 0 && (
              <li>Captain: {honours.captaincies.map((c) => c.clubName).filter((v, i, a) => a.indexOf(v) === i).join(', ')}</li>
            )}
            {honours.honourTeams.map((t) => <li key={t.teamName}>{t.teamName}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The comparison state: players strip, career, statistics, era gaps, honours, shared matches. */
export function CompareBody(p: PlayersCompareComparisonProps) {
  const { aPlayer, bPlayer, overlap } = p;
  const figure = (value: number, from: number | null, to: number | null, col: string, label: string) => (
    <P5Fig
      label={label}
      value={<span data-ds-col={col} data-ds-kind="stat"><StatValue value={value} glyph="nr" /></span>}
      note={value > 0 ? formatSpan(from, to) : undefined}
    />
  );
  return (
    <>
      <div data-ds-table="players-strip">
        <div className="ds-p5-strip" data-ds-row="strip">
          {[aPlayer, bPlayer].map((player) => (
            <P5Fig
              key={player.id}
              wide
              label={formatSpan(player.debutSeason, player.finalSeason)}
              value={<Link href={playerPath(player.slug, player.id)}>{player.displayName}</Link>}
              note={`${formatNumber(player.games)} games · ${formatNumber(player.goals)} goals`}
            />
          ))}
        </div>
      </div>

      <P5Block title="Career">
        <P5Table
          tableName="career"
          ariaLabel="Career measures, side by side"
          caption={LEADER_NOTE}
          head={<><P5Th>Measure</P5Th><P5Th end>{aPlayer.displayName}</P5Th><P5Th end>{bPlayer.displayName}</P5Th><P5Th>Leader</P5Th></>}
        >
          {p.careerRows.map((row) => (
            <tr key={row.label} data-ds-row={row.label}>
              <th scope="row">{row.label}</th>
              {row.label === 'Brownlow votes' ? (
                <>
                  <P5BrownlowTd col="a" text={formatNumber(row.x)} />
                  <P5BrownlowTd col="b" text={formatNumber(row.y)} />
                </>
              ) : (
                <>
                  <P5StatTd col="a" value={row.x} />
                  <P5StatTd col="b" value={row.y} />
                </>
              )}
              <P5TextTd col="leader">{row.leader}</P5TextTd>
            </tr>
          ))}
        </P5Table>
      </P5Block>

      {p.statRows.length > 0 && (
        <P5Block title="Statistics">
          <CompareNav table="basis-nav" label="Comparison basis" lead="Compare by" links={p.basisLinks} />
          <P5Table
            tableName="statistics"
            ariaLabel="Statistics, side by side"
            caption={LEADER_NOTE}
            head={<><P5Th>Statistic</P5Th><P5Th end>{aPlayer.displayName}</P5Th><P5Th end>{bPlayer.displayName}</P5Th><P5Th>Leader</P5Th></>}
          >
            {p.statRows.map((row) => (
              <tr key={row.stat} data-ds-row={row.label}>
                <th scope="row">{row.label}</th>
                <P5TextStatTd col="a" text={row.fmtX === NOT_RECORDED ? null : row.fmtX} />
                <P5TextStatTd col="b" text={row.fmtY === NOT_RECORDED ? null : row.fmtY} />
                <P5TextTd col="leader">{row.leader}</P5TextTd>
              </tr>
            ))}
          </P5Table>
        </P5Block>
      )}

      {p.gaps.length > 0 && (
        <div data-ds-table="gaps">
          <details className="ds-p5-gaps" data-ds-row="list">
            <summary>{p.gaps.length} statistic{p.gaps.length === 1 ? '' : 's'} not comparable across these eras</summary>
            <ul className="ds-p5-list-rows">
              {p.gaps.map((g) => {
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

      <P5Block title="Honours">
        <div className="ds-p5-honours-grid">
          <HonoursPanel table="honours-a" player={aPlayer} honours={p.honoursA} />
          <HonoursPanel table="honours-b" player={bPlayer} honours={p.honoursB} />
        </div>
      </P5Block>

      <P5Block title="Shared matches">
        {p.totalShared === 0 ? (
          <p className="ds-section-note">These two never played in the same match.</p>
        ) : (
          <>
            <div data-ds-table="shared-strip">
              <div className="ds-p5-strip-wrap" data-ds-row="strip">
                <div data-ds-table="shared">
                  <div className="ds-p5-strip" data-ds-row="summary">
                    {figure(overlap.together, overlap.togetherFrom, overlap.togetherTo, 'together', 'As teammates')}
                    {figure(overlap.against, overlap.againstFrom, overlap.againstTo, 'against', 'As opponents')}
                  </div>
                </div>
              </div>
            </div>

            <CompareNav table="rel-nav" label="Relationship" lead="Show" links={p.relLinks} />

            <P5Section
              title="Match by match"
              note={p.headToHead.length >= 500 ? 'showing the most recent 500' : `${formatNumber(p.headToHead.length)} matches`}
            >
              <P5Table
                tableName="match-by-match"
                ariaLabel="Match by match, shared matches"
                head={(
                  <>
                    <P5Th>Date</P5Th><P5Th>Season</P5Th><P5Th>Venue</P5Th><P5Th>Relationship</P5Th>
                    <P5Th>{aPlayer.displayName}</P5Th><P5Th end>G</P5Th><P5Th end>D</P5Th>
                    <P5Th>{bPlayer.displayName}</P5Th><P5Th end>G</P5Th><P5Th end>D</P5Th>
                  </>
                )}
              >
                {p.headToHead.map((m) => (
                  <tr key={m.matchId} data-ds-row={String(m.matchId)}>
                    <P5TextTd col="date" rowHeader><Link href={`/matches/${m.matchId}`}>{formatDate(m.matchDate)}</Link></P5TextTd>
                    <P5TextTd col="season">{m.season}</P5TextTd>
                    <P5TextTd col="venue">{m.venueName}</P5TextTd>
                    <P5TextTd col="relationship">{m.relationship === 'teammates' ? 'Teammates' : 'Opponents'}</P5TextTd>
                    <P5TextTd col="aClub"><Link href={clubPath(m.aClubSlug)}>{m.aClubName}</Link></P5TextTd>
                    <P5StatTd col="aGoals" value={m.aGoals} />
                    <P5StatTd col="aDisposals" value={m.aDisposals} />
                    <P5TextTd col="bClub"><Link href={clubPath(m.bClubSlug)}>{m.bClubName}</Link></P5TextTd>
                    <P5StatTd col="bGoals" value={m.bGoals} />
                    <P5StatTd col="bDisposals" value={m.bDisposals} />
                  </tr>
                ))}
              </P5Table>
            </P5Section>
          </>
        )}
      </P5Block>
    </>
  );
}
