// Stream G (c24, ISSUE-427): A/B measurement of tools/rebuild/draftguru/backlog_issues.sql, original (O) vs
// `accepted AS MATERIALIZED` (M). Run as: IR run <db> -- node measure.mjs --old O.sql --new M.sql --out out.json
// [--reps 7] [--states a,b,...]. Every variant runs in its OWN transaction from the SAME state and is rolled back.
// The DSN comes from the environment (never argv). Session/transaction-local planner settings only.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire('/mnt/ssd/afldb-cycle-20261224/G/src/package.json');
const postgres = require('postgres');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const SQL = { O: readFileSync(arg('old'), 'utf8'), M: readFileSync(arg('new'), 'utf8') };
const REPS = Number(arg('reps', '7'));
const STATES = arg('states', 'stale,stale_acc,rerun,forced,committed').split(',');
const OUT = arg('out');
const VARIANTS = arg('variants', 'O,M').split(',');
const EQUIV = arg('equivalence', 'yes') === 'yes';
const DIAG_TIMEOUT = arg('diag-timeout', '120s'); // diagnostic cap for the O worst case only, never a test threshold
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });

class Rollback extends Error {}
// Every rolled-back run leaves its aborted row versions in data_issues and draft_persons, which grows the heaps and so
// the planner's costs and the lookup's scans (the knife-edge itself). VACUUM (never ANALYZE: the committed statistics
// must stay pre-import) before every run so each one starts from the same physical state; record the sizes.
const VACUUM = arg('vacuum', 'yes') === 'yes';
const pages = async () => (await sql`SELECT (pg_relation_size('data_issues') / 8192)::int AS di, (pg_relation_size('draft_persons') / 8192)::int AS dp`)[0];
async function rolledBack(work) {
  if (VACUUM) { await sql.unsafe('VACUUM data_issues'); await sql.unsafe('VACUUM draft_persons'); }
  const before = await pages();
  let out;
  try {
    await sql.begin(async (tx) => { out = await work(tx); throw new Rollback(); });
  } catch (e) { if (!(e instanceof Rollback)) throw e; }
  if (out && typeof out === 'object') out.pagesBefore = before;
  return out;
}

const DG = `(SELECT id FROM sources WHERE key = 'draftguru')`;
// The unbridged import's in-transaction state: reviewed, played, linked persons unlinked and in the backlog; no ANALYZE.
async function unlinkPlayed(tx) {
  const r = await tx.unsafe(`UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true
                              WHERE source_id = ${DG} AND player_id IS NOT NULL AND coalesce(reported_games, 0) > 0`);
  return r.count;
}
// Richer accepted set: for every 7th backlog person a documented acceptance at the current games (stays accepted),
// every 11th one at different games (must reopen), every 13th one also an open row (an acceptance never closes it).
async function addAcceptances(tx) {
  const ins = async (mod, games, open) => (await tx.unsafe(`
    INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, issue_key, resolved_at, resolution)
    SELECT 'draft_person', dp.id, 'unlinked_player_with_games', 'warning', 'c24 G synthetic acceptance',
           jsonb_build_object('version', 1, 'reported_games', ${games}), 'draftguru-person:' || dp.player_url,
           ${open ? 'NULL' : "now() - interval '1 second'"},${open ? 'NULL' : "'accepted: c24 G synthetic reviewed decision'"}
      FROM draft_persons dp WHERE dp.source_id = ${DG} AND dp.is_matching_backlog AND dp.id % ${mod} = 0
       ${open ? `AND NOT EXISTS (SELECT 1 FROM data_issues o WHERE o.issue_type = 'unlinked_player_with_games'
                                  AND o.issue_key = 'draftguru-person:' || dp.player_url AND o.resolved_at IS NULL)` : ''}`)).count;
  return { same: await ins(7, 'dp.reported_games', false), changed: await ins(11, 'dp.reported_games + 1', false),
           open: await ins(13, 'dp.reported_games', true) };
}

async function setupState(tx, state) {
  await tx.unsafe(`SET LOCAL statement_timeout = 0`);
  const [st] = await tx.unsafe(`SELECT array_to_string(most_common_vals::text::text[], ',') AS v FROM pg_stats WHERE tablename = 'draft_persons' AND attname = 'is_matching_backlog'`);
  const info = { state, backlogStats: st?.v ?? null };
  if (state === 'dev') return info;                 // DEV-shaped copy as restored (open backlog, ANALYZEd)
  info.unlinked = await unlinkPlayed(tx);
  if (state === 'stale_acc') info.acceptances = await addAcceptances(tx);
  if (state === 'rerun') info.first = (await tx.unsafe(SQL.M))[0]; // the first writer run; the measured run is the re-run
  if (state === 'forced') { await tx.unsafe(`SET LOCAL enable_hashjoin = off`); await tx.unsafe(`SET LOCAL enable_mergejoin = off`); }
  if (state === 'committed') await tx.unsafe(`ANALYZE draft_persons`);
  if (state.startsWith('scale')) {                   // larger volume: k extra resolved histories per backlog person
    const k = Number(state.slice(5));
    info.extraHistory = (await tx.unsafe(`
      INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, issue_key, resolved_at, resolution)
      SELECT 'draft_person', dp.id, 'unlinked_player_with_games', 'warning', 'c24 G synthetic history',
             jsonb_build_object('version', 1, 'reported_games', dp.reported_games), 'draftguru-person:' || dp.player_url,
             now() - make_interval(days => g + 1), 'linked to player 0 (c24 G synthetic)'
        FROM draft_persons dp CROSS JOIN generate_series(1, ${k}) g
       WHERE dp.source_id = ${DG} AND dp.is_matching_backlog`)).count;
  }
  return info;
}

function walk(node, cte, out) {
  const name = node['Subplan Name'];
  const here = name?.startsWith('CTE ') ? name.slice(4) : cte;
  out.push({ node, cte: here });
  for (const c of node.Plans ?? []) walk(c, here, out);
  return out;
}
function summarise(doc, analyzed) {
  const nodes = walk(doc.Plan, null, []);
  const lookups = nodes.filter((n) => n.node['Relation Name'] === 'data_issues' && n.node.Alias === 'r');
  const acceptedRoot = nodes.find((n) => n.node['Subplan Name'] === 'CTE accepted');
  const desiredRoot = nodes.find((n) => n.node['Subplan Name'] === 'CTE desired');
  const backlogRoot = nodes.find((n) => n.node['Subplan Name'] === 'CTE backlog');
  const joins = nodes.filter((n) => /Join|Nested Loop/.test(n.node['Node Type']))
    .map((n) => `${n.cte ?? 'main'}:${n.node['Node Type']}${n.node['Join Type'] ? `(${n.node['Join Type']})` : ''}`);
  const s = {
    planningMs: doc['Planning Time'], executionMs: doc['Execution Time'],
    desiredShape: desiredRoot ? `${desiredRoot.node['Node Type']}${desiredRoot.node['Join Type'] ? `(${desiredRoot.node['Join Type']})` : ''}` : null,
    acceptedMaterialized: Boolean(acceptedRoot),
    lookupCte: lookups.map((n) => n.cte),
    joins,
    backlogEstimate: backlogRoot?.node['Plan Rows'],
    settings: doc.Settings ?? {},
  };
  if (analyzed) Object.assign(s, {
    backlogActual: backlogRoot?.node['Actual Rows'],
    acceptedLoops: acceptedRoot?.node['Actual Loops'] ?? null,
    acceptedRows: acceptedRoot?.node['Actual Rows'] ?? null,
    lookupLoops: lookups.map((n) => n.node['Actual Loops']),
    sharedHit: doc.Plan['Shared Hit Blocks'], sharedRead: doc.Plan['Shared Read Blocks'],
    sharedDirtied: doc.Plan['Shared Dirtied Blocks'], sharedWritten: doc.Plan['Shared Written Blocks'],
    tempRead: doc.Plan['Temp Read Blocks'], tempWritten: doc.Plan['Temp Written Blocks'],
    planningShared: doc.Planning ? doc.Planning['Shared Hit Blocks'] + doc.Planning['Shared Read Blocks'] : null,
    nodes: nodes.map((n) => [n.cte ?? 'main', n.node['Node Type'], n.node.Alias ?? n.node['CTE Name'] ?? '', n.node['Plan Rows'],
      n.node['Actual Rows'], n.node['Actual Loops'], n.node['Shared Hit Blocks'], Math.round(n.node['Actual Total Time'] ?? 0)]),
  });
  return s;
}

async function explain(tx, text, analyze) {
  const opts = analyze ? 'ANALYZE, BUFFERS, SETTINGS, FORMAT JSON' : 'SETTINGS, FORMAT JSON';
  const [row] = await tx.unsafe(`EXPLAIN (${opts}) ${text}`);
  const doc = typeof row['QUERY PLAN'] === 'string' ? JSON.parse(row['QUERY PLAN']) : row['QUERY PLAN'];
  return doc[0];
}

// Output equivalence: the writer's result row and the resulting unlinked_player_with_games rows (pre-existing rows by
// id; new rows by issue_key, since identity values differ between transactions). Digest of non-auth, public-source
// derived rows only.
async function outcome(tx, text, premax) {
  const [result] = await tx.unsafe(text);
  const [fp] = await tx.unsafe(`
    SELECT count(*)::int AS rows,
           count(*) FILTER (WHERE resolved_at IS NULL)::int AS open,
           count(*) FILTER (WHERE resolved_at = now())::int AS resolved_now,
           md5(string_agg(CASE WHEN id <= ${premax} THEN 'old|' || id::text ELSE 'new|' || coalesce(issue_key, '') END
                          || '|' || entity_type || '|' || coalesce(entity_id::text, '') || '|' || description || '|'
                          || coalesce(details::text, '') || '|' || (resolved_at IS NULL)::text || '|'
                          || coalesce(resolution, '') || '|' || (resolved_at = now())::text,
                          E'\\n' ORDER BY (id > ${premax}), issue_key, id)) AS digest
      FROM data_issues WHERE issue_type = 'unlinked_player_with_games'`);
  return { result, ...fp };
}

const report = { started: new Date().toISOString(), reps: REPS, vacuum: VACUUM, states: {} };
// Autovacuum off on the two tables of this disposable copy only (a table storage parameter, not configuration), so no
// background ANALYZE can refresh the pre-import statistics between runs.
await sql.unsafe('ALTER TABLE data_issues SET (autovacuum_enabled = false)');
await sql.unsafe('ALTER TABLE draft_persons SET (autovacuum_enabled = false)');
const [{ v }] = await sql`SELECT version() AS v`;
report.server = v;
const [{ premax }] = await sql`SELECT coalesce(max(id), 0)::text AS premax FROM data_issues`;
const [base] = await sql`
  SELECT (SELECT count(*)::int FROM data_issues) AS data_issues,
         (SELECT count(*)::int FROM data_issues WHERE issue_type = 'unlinked_player_with_games') AS unlinked_issues,
         (SELECT count(*)::int FROM draft_persons) AS persons,
         (SELECT count(*)::int FROM draft_persons WHERE is_matching_backlog) AS backlog,
         (SELECT array_to_string(most_common_vals::text::text[], ',') || ' ' || array_to_string(most_common_freqs, ',')
            FROM pg_stats WHERE tablename = 'draft_persons' AND attname = 'is_matching_backlog') AS backlog_stats`;
report.base = base;
console.log('base', JSON.stringify(base));

for (const state of STATES) {
  const rec = { runs: [], equivalence: null };
  report.states[state] = rec;
  // equivalence (plain writer, once per variant)
  if (state !== 'forced' && EQUIV) {
    const eq = {};
    for (const variant of ['O', 'M']) {
      eq[variant] = await rolledBack(async (tx) => {
        try { return await equivalenceRun(tx, variant); } catch (e) { return { failed: e.message }; }
      });
    }
    async function equivalenceRun(tx, variant) {
      {
        const info = await setupState(tx, state);
        const planned = summarise(await explain(tx, SQL[variant], false), false).desiredShape;
        await tx.unsafe(`SET LOCAL statement_timeout = '${DIAG_TIMEOUT}'`);
        const o = await outcome(tx, SQL[variant], premax);
        return { info, planned, ...o };
      }
    }
    const core = (x) => JSON.stringify({ result: x.result, rows: x.rows, open: x.open, resolved_now: x.resolved_now, digest: x.digest });
    rec.equivalence = { O: eq.O, M: eq.M, equal: core(eq.O) === core(eq.M) };
    console.log(state, 'equivalence', rec.equivalence.equal, JSON.stringify(eq.M.result), eq.M.rows, eq.M.open);
  }
  for (let r = 0; r < REPS; r++) {
    const order = (r % 2 === 0 ? ['O', 'M'] : ['M', 'O']).filter((x) => VARIANTS.includes(x));
    for (const variant of order) {
      const run = await rolledBack(async (tx) => {
        const info = await setupState(tx, state);
        if (state === 'forced' && variant === 'O') {
          // Worst case for the original: plan only; then one capped diagnostic execution on rep 0.
          const shape = summarise(await explain(tx, SQL.O, false), false);
          if (r !== 0) return { info, ...shape, executed: false };
          await tx.unsafe(`SAVEPOINT diag`);
          await tx.unsafe(`SET LOCAL statement_timeout = '${DIAG_TIMEOUT}'`);
          const t0 = Date.now();
          try {
            const s = summarise(await explain(tx, SQL.O, true), true);
            return { info, ...s, executed: true };
          } catch (e) {
            await tx.unsafe(`ROLLBACK TO SAVEPOINT diag`);
            return { info, ...shape, executed: false, diagnostic: `${e.message} after ${Date.now() - t0} ms` };
          }
        }
        // The plan the planner picks in this exact state (nothing executed), then the capped execution: a run whose
        // statement hits the diagnostic cap is recorded as not completed (its shape is the plain plan), never as a time.
        const planned = summarise(await explain(tx, SQL[variant], false), false);
        await tx.unsafe(`SAVEPOINT run`);
        await tx.unsafe(`SET LOCAL statement_timeout = '${DIAG_TIMEOUT}'`);
        const t0 = Date.now();
        try {
          return { info, plannedShape: planned.desiredShape, ...summarise(await explain(tx, SQL[variant], true), true), executed: true };
        } catch (e) {
          await tx.unsafe(`ROLLBACK TO SAVEPOINT run`);
          return { info, plannedShape: planned.desiredShape, ...planned, executed: false, diagnostic: `${e.message} after ${Date.now() - t0} ms` };
        }
      });
      run.variant = variant; run.rep = r; run.load = readFileSync('/proc/loadavg', 'utf8').split(' ').slice(0, 3).map(Number);
      rec.runs.push(run);
      console.log(state, r, variant, run.desiredShape, run.executionMs?.toFixed?.(1), run.lookupLoops ?? '', run.diagnostic ?? '');
    }
  }
  const stat = (variant, key) => {
    const xs = rec.runs.filter((x) => x.variant === variant && x.executed && typeof x[key] === 'number').map((x) => x[key]).sort((a, b) => a - b);
    if (!xs.length) return null;
    const q = (p) => xs[Math.min(xs.length - 1, Math.floor(p * (xs.length - 1) + 0.5))];
    return { n: xs.length, min: xs[0], median: xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2, max: xs[xs.length - 1], p25: q(0.25), p75: q(0.75) };
  };
  rec.summary = {};
  for (const variant of ['O', 'M']) {
    rec.summary[variant] = {
      executionMs: stat(variant, 'executionMs'), planningMs: stat(variant, 'planningMs'), sharedHit: stat(variant, 'sharedHit'),
      sharedRead: stat(variant, 'sharedRead'),
      shapes: [...new Set(rec.runs.filter((x) => x.variant === variant).map((x) => `${x.desiredShape} | ${x.joins.join(', ')}`))],
      notCompleted: rec.runs.filter((x) => x.variant === variant && !x.executed).length,
      runs: rec.runs.filter((x) => x.variant === variant).length,
      lookupLoops: [...new Set(rec.runs.filter((x) => x.variant === variant && x.lookupLoops).map((x) => x.lookupLoops.join('+')))],
    };
  }
  console.log(state, 'summary', JSON.stringify(rec.summary));
  writeFileSync(OUT, JSON.stringify(report, null, 1));
}
report.finished = new Date().toISOString();
writeFileSync(OUT, JSON.stringify(report, null, 1));
await sql.end();
