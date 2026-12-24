/**
 * Stream F (c24, AFLDB-ISSUE-411 D-411-5): controlled fixtures in the DISPOSABLE app database only.
 *
 * Runs the REAL AFL API fixture writer (`settleAflApiFixtureStage`) on the REAL 2027 season feed committed in the
 * repository (tests/fixtures/afl_api/seasons/01-season-matches-2027.raw.json, the first authentic 2027 feed), then on
 * two SYNTHETIC follow-up feeds that change five Richmond fixtures, so the statuses no provider response has carried yet
 * are produced by the production code path, not by hand-written rows:
 *   run 1  the real feed as published (218 rows: 135 confirmed, 83 unconfirmed);
 *   run 2  P  POSTPONED (acknowledged)              -> scheduled, date/time NULL, `postponed:` marker
 *          S  utcStartTime moved +1 day             -> rescheduled (start changed)
 *          L  metadata.prematch_label "Rescheduled Match" -> rescheduled (provider label)
 *          C  CANCELLED (acknowledged)              -> cancelled
 *          D  POSTPONED (acknowledged)              -> postponed (dated again in run 3)
 *   run 3  the same, except D is SCHEDULED again 7 days later -> rescheduled (dated again after postponement);
 *   run 4  run 3 replayed: must change nothing (idempotent).
 * Prints counts and the five rows (provider id, round, teams, date, status, marker class); never a DSN.
 * Usage (from the app checkout): isolated-pg run <db> -- node --import tsx out/f411-stage.ts <expected db name>
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import postgres from 'postgres';

import { parseAcknowledgedUnobservedStatuses, parseSourceFamilyRegistry, stageAflApiFixtureFeed } from '@afldb/acquisition';
import { postgresExecutor } from '@afldb/db';

import { parseAflApiIdentities } from '@/lib/acquisition/afl-api-bundle';
import { settleAflApiFixtureStage } from '@/lib/acquisition/afl-api-fixture-writer';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- raw provider JSON
const expected = process.argv[2];
const root = process.cwd();
const readJson = (...p: string[]): unknown => JSON.parse(readFileSync(join(root, ...p), 'utf8'));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

async function main(): Promise<void> {
  const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {}, transform: { undefined: null } });
  try {
    const [{ db }] = await sql<{ db: string }[]>`SELECT current_database() AS db`;
    if (!expected || db !== expected || !/^afldb_v2_f411c24app_test$/.test(db)) throw new Error(`refusing database ${db}`);
    const ctx = {
      registry: parseSourceFamilyRegistry(readJson('data', 'reference', 'source-families.json')),
      identities: parseAflApiIdentities(readJson('data', 'reference', 'afl-api-identities.json')),
    };
    const feed = (readJson('tests', 'fixtures', 'afl_api', 'seasons', '01-season-matches-2027.raw.json') as { matches: Json[] }).matches;
    const executor = postgresExecutor(sql);
    const provenance = { tool: 'f411-c24-stage', snapshotLabel: 'committed-2027-feed+f411-synthetic', manifestSha256: '0'.repeat(64) };
    const ack = parseAcknowledgedUnobservedStatuses(['POSTPONED', 'CANCELLED']);
    const settle = async (label: string, records: Json[]) => {
      const stage = stageAflApiFixtureFeed(records, ctx, { season: 2027, acknowledgedUnobservedStatuses: ack });
      const outcome = await settleAflApiFixtureStage(executor, { stage, mode: 'apply', provenance });
      const kinds: Record<string, number> = {};
      for (const a of outcome.actions) kinds[a.kind] = (kinds[a.kind] ?? 0) + 1;
      console.log(label, JSON.stringify({ status: outcome.status, refusals: outcome.refusals, kinds, batch: outcome.batchId }));
      if (outcome.status === 'refused') throw new Error(`${label} refused`);
      return outcome;
    };
    await settle('run1-real-feed', feed);

    // Five confirmed Richmond fixtures in distinct early rounds (team providerId of Richmond from the identities).
    const richmondTeam = [...ctx.identities.teams.entries()].find(([, t]) => t.hist === 'Richmond')?.[0];
    if (!richmondTeam) throw new Error('no Richmond team identity');
    const picks = feed
      .filter((m) => m.status === 'SCHEDULED' && (m.home?.team?.providerId === richmondTeam || m.away?.team?.providerId === richmondTeam))
      .sort((a, b) => a.round.roundNumber - b.round.roundNumber)
      .slice(1, 6)
      .map((m) => m.providerId as string);
    if (picks.length !== 5) throw new Error(`expected 5 Richmond picks, got ${picks.length}`);
    const [P, S, L, C, D] = picks;
    console.log('picks', JSON.stringify({ P, S, L, C, D }));
    const shiftDays = (iso: string, days: number) => {
      const t = new Date(iso.replace('+0000', 'Z'));
      t.setUTCDate(t.getUTCDate() + days);
      return t.toISOString().replace('Z', '+0000');
    };
    const variant = (dDated: boolean): Json[] => feed.map((m) => {
      const r = clone(m);
      if (r.providerId === P) r.status = 'POSTPONED';
      if (r.providerId === S) r.utcStartTime = shiftDays(r.utcStartTime, 1);
      if (r.providerId === L) r.metadata = { ...(r.metadata ?? {}), prematch_label: 'Rescheduled Match' };
      if (r.providerId === C) r.status = 'CANCELLED';
      if (r.providerId === D) {
        if (dDated) r.utcStartTime = shiftDays(r.utcStartTime, 7);
        else r.status = 'POSTPONED';
      }
      return r;
    });
    await settle('run2-synthetic', variant(false));
    await settle('run3-synthetic', variant(true));
    const replay = await settle('run4-replay', variant(true));
    if (replay.status !== 'no_changes') throw new Error('replay changed something');

    const rows = await sql`
      SELECT f.source_record_id AS id, f.round_code AS round, hc.slug AS home, ac.slug AS away, f.match_date::text AS date,
             f.match_time AS time, f.status,
             CASE WHEN f.status_reason IS NULL THEN NULL ELSE split_part(f.status_reason, ' ', 1) || ' ' ||
               regexp_replace(f.status_reason, '^\\S+ (.*) \\(provider match .*$', '\\1') END AS marker
        FROM fixtures f JOIN clubs hc ON hc.id = f.home_club_id JOIN clubs ac ON ac.id = f.away_club_id
       WHERE f.season = 2027 AND f.source_record_id = ANY(${picks})
       ORDER BY f.round_number`;
    for (const r of rows) console.log('row', JSON.stringify(r));
    const [counts] = await sql`
      SELECT count(*)::int AS fixtures, count(*) FILTER (WHERE status_reason LIKE 'postponed:%')::int AS postponed,
             count(*) FILTER (WHERE status_reason LIKE 'rescheduled:%')::int AS rescheduled,
             count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
             count(*) FILTER (WHERE confirmation = 'unconfirmed')::int AS unconfirmed
        FROM fixtures WHERE season = 2027`;
    console.log('counts', JSON.stringify(counts));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((e) => { console.error('ERR', e instanceof Error ? e.message : e); process.exit(1); });
