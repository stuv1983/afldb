// AFLDB-ISSUE-429, cycle 26 Dec 2026: the matcher before and after, over every stored match. Read-only.
// Usage (inside `isolated-pg.ts run <db>`, repository root): node --import tsx <this file> <old played.ts> <new played.ts>
import postgres from 'postgres';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const load = (p: string) => import(pathToFileURL(resolve(p)).href);
const versions = { before: await load(process.argv[2]), after: await load(process.argv[3]) } as Record<string, any>;
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, connection: { default_transaction_read_only: true } });
const matches = await sql.unsafe(`${versions.after.MATCH_IDENTITY_SELECT} ORDER BY m.id`) as any[];
await sql.end();

const pairOf = (m: any) => `${m.season}|${Math.min(m.homeClubId, m.awayClubId)}|${Math.max(m.homeClubId, m.awayClubId)}`;
const seasons = Map.groupBy(matches, (m) => m.season as number);
const pid = (m: any) => `P${m.id}`;

type Tally = Record<string, number>;
const add = (t: Tally, k: string) => { t[k] = (t[k] ?? 0) + 1; };

/** One fixture per match (as recorded, or as `facts` says), with or without provider ids on either side. */
function run(v: any, facts: (season: any[]) => Map<number, any>, fixtureIds: boolean, resultIds: boolean, today = '2099-01-01') {
  const total: Tally = {}; const recent: Tally = {}; const lost: number[] = [];
  for (const [season, list] of seasons) {
    const at = facts(list);
    const fixtures = list.map((m) => ({
      ...m, ...(at.get(m.id) ?? {}), fixtureKey: String(m.id), status: 'scheduled', providerMatchId: fixtureIds ? pid(m) : null, postponed: false, rescheduled: false,
    }));
    const results = list.map((m) => ({ ...m, providerMatchId: resultIds ? pid(m) : null }));
    const evidence = v.fixtureIdentityEvidence(fixtures, results, today);
    const byRound = Map.groupBy(results, (m: any) => `${m.roundCode}|${pairOf(m)}`);
    for (const f of fixtures) {
      const inRound = byRound.get(`${f.roundCode}|${pairOf(f)}`) ?? [];
      const exact = inRound.filter((m: any) => m.homeClubId === f.homeClubId);
      const swapped = inRound.filter((m: any) => m.homeClubId !== f.homeClubId);
      const b = v.resolveBinding({
        status: 'scheduled', exactCount: exact.length, exactMatchId: exact[0]?.id ?? null, swappedCount: swapped.length,
        swappedMatchId: swapped[0]?.id ?? null, identity: evidence.get(f.fixtureKey),
      });
      const k = b.matchId === null ? b.reason ?? b.state : String(b.matchId) === f.fixtureKey ? 'RIGHT' : 'WRONG';
      add(total, k); if (season >= 2000) add(recent, k);
      if (k === 'meetings_not_distinguished') lost.push(season);
    }
  }
  return { total, since2000: recent, lost };
}
const asRecorded = () => new Map<number, any>();
/** Every pair that met exactly twice at home-and-away has its two stored rounds and dates exchanged: both rows are stale. */
const exchanged = (list: any[]) => {
  const out = new Map<number, any>();
  for (const two of Map.groupBy(list.filter((m) => m.roundType === 'home_and_away'), pairOf).values()) {
    if (two.length !== 2) continue;
    const [a, b] = two;
    out.set(a.id, { roundCode: b.roundCode, matchDate: b.matchDate }); out.set(b.id, { roundCode: a.roundCode, matchDate: a.matchDate });
  }
  return out;
};
const report: Record<string, unknown> = { matches: matches.length, seasons: seasons.size, resultsWithProviderId: matches.filter((m) => m.providerMatchId !== null).length };
for (const [name, facts] of [['as recorded', asRecorded], ['two meetings exchanged, fixtures stale', exchanged]] as const) {
  for (const [fi, ri] of [[true, true], [true, false], [false, true], [false, false]] as const) {
    const key = `${name}; fixture ${fi ? 'provider id' : 'no id'}, result ${ri ? 'provider id' : 'no id'}`;
    const out: Record<string, unknown> = {};
    for (const [label, v] of Object.entries(versions)) {
      const { total, since2000, lost } = run(v, facts, fi, ri);
      out[label] = { total, since2000 };
      if (name === 'as recorded' && lost.length > 0) {
        const n = Map.groupBy(lost, (s) => s);
        out[`${label}: newly unlinked by season`] = Object.fromEntries([...n].sort((a, b) => a[0] - b[0]).map(([s, x]) => [s, x.length]));
      }
    }
    report[key] = out;
  }
}
console.log(JSON.stringify(report, null, 1));
