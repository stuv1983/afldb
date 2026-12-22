// Stream X (ISSUE-411): statistics-invariance digest. Run from the checkout root under
// `isolated-pg run <db> --` with `node --conditions=react-server --import tsx <this> <out.json>`.
// (1) a content hash of every public base table, (2) the app's own statistics readers' outputs
// (ladders, season leaders, club totals/seasons/leaders/records, player seasons) as JSON hashes.
// Read-only: SELECT only.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

import { sql } from '@/db/client';
import {
  getClubEraTotals, getClubGoalkickers, getClubLeaders, getClubMatchRecords, getClubSeasons, getClubTotals,
} from '@/db/queries/clubs';
import { getPlayerSeasons } from '@/db/queries/players';
import { getSeasonRoundLadder } from '@/db/queries/rounds';
import {
  getSeasonBrownlow, getSeasonGoalkickers, getSeasonLadder, getSeasonTopStats,
} from '@/db/queries/seasons';

const out = process.argv[2];
const h = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);

const [{ db }] = await sql<{ db: string }[]>`SELECT current_database() AS db`;
if (!db.endsWith('_test')) throw new Error(`refusing ${db}`);

const tables = await sql<{ t: string }[]>`
  SELECT quote_ident(table_name) AS t FROM information_schema.tables
   WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`;
const tableDigest: Record<string, string> = {};
for (const { t } of tables) {
  try {
    const [r] = await sql.unsafe(
      `SELECT count(*)::bigint::text AS n, md5(coalesce(string_agg(md5(x::text), '' ORDER BY md5(x::text)), '')) AS d FROM ${t} x`,
    );
    tableDigest[t] = `${r.n}:${r.d}`;
  } catch (e) {
    tableDigest[t] = `unreadable:${(e as Error).message.slice(0, 60)}`;
  }
}

const app: Record<string, string> = {};
for (const year of [2024, 2025, 2026]) {
  app[`ladder:${year}`] = h(await getSeasonLadder(year));
  app[`roundLadder:${year}`] = h(await getSeasonRoundLadder(year));
  app[`goalkickers:${year}`] = h(await getSeasonGoalkickers(year, 50));
  for (const s of ['marks', 'kicks', 'handballs', 'disposals', 'tackles'] as const) {
    app[`top:${s}:${year}`] = h(await getSeasonTopStats(year, s));
  }
  app[`brownlow:${year}`] = h(await getSeasonBrownlow(year, 50));
}
const clubs = await sql<{ id: number; slug: string }[]>`SELECT id, slug FROM clubs ORDER BY id`;
for (const c of clubs) {
  app[`club:${c.slug}`] = h([
    await getClubTotals(c.id), await getClubEraTotals(c.id), await getClubSeasons(c.id, 'era'),
    await getClubSeasons(c.id, 'lineage'), await getClubLeaders(c.id), await getClubGoalkickers(c.id),
    await getClubMatchRecords(c.id),
  ]);
}
const players = await sql<{ id: number }[]>`
  SELECT pms.player_id AS id FROM player_match_stats pms JOIN matches m ON m.id = pms.match_id
   WHERE m.season = 2026 GROUP BY pms.player_id ORDER BY count(*) DESC, pms.player_id LIMIT 60`;
for (const p of players) app[`player:${p.id}`] = h(await getPlayerSeasons(p.id));

writeFileSync(out, JSON.stringify({ db, at: new Date().toISOString(), tableDigest, app }, null, 1));
console.log(`digest ${db}: ${Object.keys(tableDigest).length} tables, ${Object.keys(app).length} app readers -> ${out}`);
await sql.end();
