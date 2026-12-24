// Stream G (c24, ISSUE-427): the knife-edge. Grow data_issues physically with aborted row versions (what earlier test
// transactions leave behind), never ANALYZE, and record which plan the planner picks for O and M in the unbridged
// in-transaction state (plain EXPLAIN, nothing executed). Then, at the first bloat level where O flips to the nested
// loop, execute M (EXPLAIN ANALYZE) and O under a capped diagnostic statement_timeout. Rolled back throughout.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire('/mnt/ssd/afldb-cycle-20261224/G/src/package.json');
const postgres = require('postgres');
const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : f; };
const SQL = { O: readFileSync(arg('old'), 'utf8'), M: readFileSync(arg('new'), 'utf8') };
const OUT = arg('out');
const STEP = Number(arg('step', '1000'));
const MAXK = Number(arg('max-steps', '40'));
const CAP = arg('diag-timeout', '300s');
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
class Rollback extends Error {}
const rolledBack = async (work) => { let o; try { await sql.begin(async (tx) => { o = await work(tx); throw new Rollback(); }); } catch (e) { if (!(e instanceof Rollback)) throw e; } return o; };
const DG = `(SELECT id FROM sources WHERE key = 'draftguru')`;
const unlink = (tx) => tx.unsafe(`UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true
                                   WHERE source_id = ${DG} AND player_id IS NOT NULL AND coalesce(reported_games, 0) > 0`);
const walk = (node, cte, out) => { const nm = node['Subplan Name']; const h = nm?.startsWith('CTE ') ? nm.slice(4) : cte; out.push({ node, cte: h }); for (const c of node.Plans ?? []) walk(c, h, out); return out; };
const explain = async (tx, text, opts) => { const [row] = await tx.unsafe(`EXPLAIN (${opts}) ${text}`); const d = typeof row['QUERY PLAN'] === 'string' ? JSON.parse(row['QUERY PLAN']) : row['QUERY PLAN']; return d[0]; };
const shape = (doc) => {
  const nodes = walk(doc.Plan, null, []);
  const d = nodes.find((n) => n.node['Subplan Name'] === 'CTE desired').node;
  const r = nodes.filter((n) => n.node['Relation Name'] === 'data_issues' && n.node.Alias === 'r');
  return { desired: `${d['Node Type']}(${d['Join Type'] ?? ''})`, totalCost: doc.Plan['Total Cost'], lookupCost: r[0]?.node['Total Cost'],
           lookupCte: r.map((n) => n.cte), materialize: nodes.some((n) => n.node['Node Type'] === 'Materialize') };
};
await sql.unsafe('ALTER TABLE data_issues SET (autovacuum_enabled = false)');
await sql.unsafe('ALTER TABLE draft_persons SET (autovacuum_enabled = false)');
await sql.unsafe('VACUUM draft_persons');
const levels = [];
let flipped = null;
for (let k = 0; k <= MAXK; k++) {
  if (k > 0) await rolledBack((tx) => tx.unsafe(`
    INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
    SELECT 'c24g', g, 'c24g_bloat', 'warning', repeat('x', 200), '{}'::jsonb FROM generate_series(1, ${STEP}) g`));
  await sql.unsafe('VACUUM draft_persons'); // only data_issues grows; the aborted unlink of each probe is cleared
  const lvl = await rolledBack(async (tx) => {
    await unlink(tx);
    const [p] = await tx.unsafe(`SELECT (pg_relation_size('data_issues') / 8192)::int AS pages, reltuples::int AS reltuples, relpages FROM pg_class WHERE relname = 'data_issues'`);
    return { k, ...p, O: shape(await explain(tx, SQL.O, 'FORMAT JSON')), M: shape(await explain(tx, SQL.M, 'FORMAT JSON')) };
  });
  levels.push(lvl);
  console.log(JSON.stringify(lvl));
  if (!lvl.O.desired.startsWith('Hash')) { flipped = lvl; break; }
}
const result = { step: STEP, levels, flipped };
if (flipped) {
  await sql.unsafe('VACUUM draft_persons');
  result.executedM = await rolledBack(async (tx) => {
    await unlink(tx); await tx.unsafe('SET LOCAL statement_timeout = 0');
    const d = await explain(tx, SQL.M, 'ANALYZE, BUFFERS, FORMAT JSON');
    const nodes = walk(d.Plan, null, []);
    return { executionMs: d['Execution Time'], planningMs: d['Planning Time'], ...shape(d),
             acceptedLoops: nodes.find((n) => n.node['Subplan Name'] === 'CTE accepted')?.node['Actual Loops'],
             lookupLoops: nodes.filter((n) => n.node.Alias === 'r' && n.node['Relation Name'] === 'data_issues').map((n) => n.node['Actual Loops']) };
  });
  console.log('M executed', JSON.stringify(result.executedM));
  await sql.unsafe('VACUUM draft_persons');
  result.executedO = await rolledBack(async (tx) => {
    await unlink(tx); await tx.unsafe(`SET LOCAL statement_timeout = '${CAP}'`);
    const t0 = Date.now();
    try { const d = await explain(tx, SQL.O, 'ANALYZE, BUFFERS, FORMAT JSON'); return { completed: true, executionMs: d['Execution Time'], ...shape(d) }; }
    catch (e) { return { completed: false, error: e.message, afterMs: Date.now() - t0 }; }
  });
  console.log('O executed (diagnostic cap)', JSON.stringify(result.executedO));
}
writeFileSync(OUT, JSON.stringify(result, null, 1));
await sql.end();
