/**
 * AFLDB-ISSUE-332: who each AFL API player of a snapshot is, from the statistics alone, never from a name. A provider's
 * match rows are compared with AFLDB's rows (another source) of the same match and club; the player who agrees in the most
 * matches is the answer. Read-only. Prints counts, and how many identities DEV holds agree; writes the map to a file.
 *   node --env-file=<env with DATABASE_URL> --import tsx <this file> <snapshot dir> <output json>
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import postgres from 'postgres';

const [dir, out] = process.argv.slice(2);
const teams = JSON.parse(readFileSync('data/reference/afl-api-identities.json', 'utf8')).teams as unknown;
const hist = new Map<string, string>();
const collect = (v: unknown): void => {
  if (v === null || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    const o = x as { hist?: string; provider_id?: string; providerId?: string; id?: string } | null;
    if (o && typeof o === 'object' && typeof o.hist === 'string') hist.set(o.provider_id ?? o.providerId ?? (/^CD_T/.test(k) ? k : String(o.id)), o.hist);
    collect(x);
  }
};
collect(teams);
const db = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {}, connection: { default_transaction_read_only: true } });
const season = Number(/afl-api-(\d{4})/.exec(dir)![1]);
const rows = await db`
  SELECT m.id AS match, m.match_date::text AS day, h.legacy_club_hist AS home, a.legacy_club_hist AS away, c.legacy_club_hist AS club, s.player_id AS player,
         s.jumper_number AS jumper, s.kicks, s.handballs, s.marks, s.tackles, s.goals, s.behinds, s.contested, s.inside_50s, s.clangers
    FROM player_match_stats s JOIN matches m ON m.id = s.match_id JOIN clubs c ON c.id = s.club_id
    JOIN clubs h ON h.id = m.home_club_id JOIN clubs a ON a.id = m.away_club_id WHERE m.season = ${season}`;
const held = new Map((await db`
  SELECT external_id AS id, player_id AS player FROM external_identities WHERE source_id = (SELECT id FROM sources WHERE key = 'afl_api')`)
  .map((r) => [r.id as string, r.player as number]));
await db.end();
const byPair = Map.groupBy(rows, (r) => `${r.home}|${r.away}`);

const votes = new Map<string, { games: number; for: Map<number, number>; jumper: Map<number, number> }>();
let matches = 0; let unmatched = 0;
for (const e of readdirSync(dir, { withFileTypes: true })) {
  if (!e.isDirectory()) continue;
  const f = JSON.parse(readFileSync(join(dir, e.name, 'fixture.json'), 'utf8'));
  const at = Date.parse(f.utcStartTime.replace('+0000', 'Z'));
  const pair = byPair.get(`${hist.get(f.home.team.providerId)}|${hist.get(f.away.team.providerId)}`) ?? [];
  const mine = pair.filter((r) => Math.abs(Date.parse(`${r.day}T08:00:00Z`) - at) < 36 * 3600_000);
  if (new Set(mine.map((r) => r.match)).size !== 1) { unmatched += 1; continue; }
  matches += 1;
  const stats = JSON.parse(readFileSync(join(dir, e.name, 'player-stats.json'), 'utf8'));
  for (const row of [...stats.homeTeamPlayerStats, ...stats.awayTeamPlayerStats]) {
    const s = row.playerStats.stats;
    const id = row.player.player.player.playerId as string;
    const v = votes.get(id) ?? votes.set(id, { games: 0, for: new Map(), jumper: new Map() }).get(id)!;
    v.games += 1;
    for (const r of mine) {
      if (r.club !== hist.get(row.teamId)) continue;
      const pairs: [number | null, number | null][] = [[r.kicks, s.kicks], [r.handballs, s.handballs], [r.marks, s.marks], [r.tackles, s.tackles], [r.goals, s.goals],
        [r.behinds, s.behinds], [r.contested, s.contestedPossessions], [r.inside_50s, s.inside50s], [r.clangers, s.clangers]];
      if (pairs.every(([a, b]) => (a ?? 0) === (b ?? 0))) {
        v.for.set(r.player, (v.for.get(r.player) ?? 0) + 1);
        if (Number(r.jumper) === Number(row.player.jumperNumber)) v.jumper.set(r.player, (v.jumper.get(r.player) ?? 0) + 1);
      }
    }
  }
}
const map: { providerId: string; playerId: number }[] = [];
let undecided = 0; let agree = 0; let differ = 0; let onlyHere = 0; let jumperNeverAgreed = 0;
for (const [providerId, v] of votes) {
  const ranked = [...v.for].sort((a, b) => b[1] - a[1]);
  // Most rows agree, and nobody else agrees as often.
  if (ranked.length === 0 || ranked[0][1] * 2 <= v.games || ranked[1]?.[1] === ranked[0][1]) { undecided += 1; continue; }
  const [playerId] = ranked[0];
  if (!v.jumper.has(playerId)) jumperNeverAgreed += 1;
  map.push({ providerId, playerId });
  if (!held.has(providerId)) onlyHere += 1; else if (held.get(providerId) === playerId) agree += 1; else differ += 1;
}
writeFileSync(out, JSON.stringify(map), { mode: 0o600 });
console.log(JSON.stringify({ season, matches, unmatched, providers: votes.size, decidedByStatistics: map.length, undecided,
  heldOnDevAndAgree: agree, heldOnDevAndDiffer: differ, notHeldOnDev: onlyHere, jumperNeverAgreed, twoProvidersOnePlayer: map.length - new Set(map.map((m) => m.playerId)).size }));
