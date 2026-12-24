// Stream G (c24, ISSUE-427): which physical/statistical change flips the original plan? Plain EXPLAIN only (nothing
// executed) in the unbridged in-transaction state, before and after VACUUM (never ANALYZE) of each table.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('/mnt/ssd/afldb-cycle-20261224/G/src/package.json');
const postgres = require('postgres');
const arg = (n, f) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : f; };
const SQL = { O: readFileSync(arg('old'), 'utf8'), M: readFileSync(arg('new'), 'utf8') };
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
class Rollback extends Error {}
const rolledBack = async (w) => { let o; try { await sql.begin(async (tx) => { o = await w(tx); throw new Rollback(); }); } catch (e) { if (!(e instanceof Rollback)) throw e; } return o; };
const DG = `(SELECT id FROM sources WHERE key = 'draftguru')`;
const walk = (node, cte, out) => { const nm = node['Subplan Name']; const h = nm?.startsWith('CTE ') ? nm.slice(4) : cte; out.push({ node, cte: h }); for (const c of node.Plans ?? []) walk(c, h, out); return out; };
const steps = (arg('steps', 'none,vacuum_data_issues,vacuum_draft_persons')).split(',');
const out = [];
for (const step of steps) {
  if (step.startsWith('vacuum_')) await sql.unsafe(`VACUUM ${step.slice(7)}`);
  if (step.startsWith('analyze_')) await sql.unsafe(`ANALYZE ${step.slice(8)}`);
  if (step === 'writer') {  // one aborted writer run in the unbridged state (what a rolled-back measurement leaves)
    await rolledBack(async (tx) => {
      await tx.unsafe(`UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true
                        WHERE source_id = ${DG} AND player_id IS NOT NULL AND coalesce(reported_games, 0) > 0`);
      await tx.unsafe('SET LOCAL statement_timeout = 0');
      await tx.unsafe(SQL.M);
    });
  }
  const r = await rolledBack(async (tx) => {
    const cls = await tx.unsafe(`SELECT relname, relpages, reltuples::int AS reltuples, (pg_relation_size(oid) / 8192)::int AS pages
                                   FROM pg_class WHERE relname IN ('data_issues', 'draft_persons', 'ix_draft_persons_backlog', 'uq_data_issues_open_by_key', 'ix_data_issues_open') ORDER BY relname`);
    await tx.unsafe(`UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched', is_matching_backlog = true
                      WHERE source_id = ${DG} AND player_id IS NOT NULL AND coalesce(reported_games, 0) > 0`);
    const res = { step, cls };
    for (const v of ['O', 'M']) {
      const [row] = await tx.unsafe(`EXPLAIN (FORMAT JSON) ${SQL[v]}`);
      const doc = (typeof row['QUERY PLAN'] === 'string' ? JSON.parse(row['QUERY PLAN']) : row['QUERY PLAN'])[0];
      const nodes = walk(doc.Plan, null, []);
      const d = nodes.find((n) => n.node['Subplan Name'] === 'CTE desired').node;
      const b = nodes.find((n) => n.node['Subplan Name'] === 'CTE backlog').node;
      const lk = nodes.find((n) => n.node.Alias === 'r' && n.node['Relation Name'] === 'data_issues')?.node;
      res[v] = { desired: `${d['Node Type']}(${d['Join Type'] ?? ''})`, desiredCost: d['Total Cost'], backlogRows: b['Plan Rows'],
                 backlogScan: b['Node Type'], lookupCost: lk?.['Total Cost'], materialize: nodes.some((n) => n.node['Node Type'] === 'Materialize'),
                 inner: (d.Plans ?? []).map((p) => `${p['Parent Relationship']}:${p['Node Type']}${p.Alias ? ' ' + p.Alias : ''}`) };
    }
    return res;
  });
  out.push(r);
  console.log(JSON.stringify(r));
}
writeFileSync(arg('out'), JSON.stringify(out, null, 1));
await sql.end();
