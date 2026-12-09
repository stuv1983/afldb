// deploy | ISSUE-388 P1b DEV read-only stored design settings and search-log row counts
'use strict';
// ISSUE-388 P1b DEV deploy (9 Dec 2026; adapted from p1a/tools/dev-db-read.cjs): READ-ONLY reads on afldb_dev, each in
// a READ ONLY transaction that asserts current_database() = 'afldb_dev'. Prints JSON only; never a DSN or a secret.
//   node dev-db-read.cjs <repo-with-.env> design
//       site_settings 'site.frontend_design', 'site.frontend_theme', 'site.frontend_layout' (value, updated_at,
//       updated_by), application role (DATABASE_URL). The design row is the one that must stay absent or classic.
//   node dev-db-read.cjs <repo-with-.env> search <run-tag> <since-iso>
//       nl_search_log: rows with run_tag = <run-tag>, and all rows with at >= <since-iso> (owner role, as P1a).
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const [repo, mode, ...rest] = process.argv.slice(2);
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');
const KEYS = ['site.frontend_design', 'site.frontend_theme', 'site.frontend_layout'];

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}

async function readOnly(dsn, fn) {
  const sql = postgres(dsn, { max: 1, onnotice: () => {} });
  try {
    return await sql.begin('read only', async (tx) => {
      const [{ db }] = await tx`SELECT current_database() AS db`;
      if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
      return { db, ...(await fn(tx)) };
    });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  let out;
  if (mode === 'design') {
    out = await readOnly(env.DATABASE_URL, async (tx) => {
      const rows = await tx`SELECT key, value, updated_at, updated_by FROM site_settings WHERE key IN ${tx(KEYS)} ORDER BY key`;
      const byKey = Object.fromEntries(KEYS.map((k) => {
        const r = rows.find((x) => x.key === k);
        return [k, { present: Boolean(r), value: r ? r.value : null, updatedAt: r ? r.updated_at : null, updatedBy: r ? r.updated_by : null }];
      }));
      const d = byKey['site.frontend_design'];
      return { settings: byKey, designAbsentOrClassic: !d.present || d.value === 'classic' };
    });
  } else if (mode === 'search') {
    const [tag, since] = rest;
    if (tag !== 'afldb-issue388-p1b-dev') throw new Error('refuse: unexpected run tag');
    if (!Number.isFinite(Date.parse(since))) throw new Error('refuse: <since-iso> is not a timestamp');
    out = await readOnly(env.AFLDB_OWNER_DATABASE_URL, async (tx) => {
      const [a] = await tx`SELECT count(*)::int AS n FROM nl_search_log WHERE run_tag = ${tag}`;
      const [b] = await tx`SELECT count(*)::int AS n FROM nl_search_log WHERE at >= ${since}::timestamptz`;
      return { tag, tagged: a.n, since, allRowsSince: b.n };
    });
  } else {
    throw new Error('usage: dev-db-read.cjs <repo> design | search <tag> <since-iso>');
  }
  console.log(JSON.stringify({ at: new Date().toISOString(), mode, ...out }, null, 2));
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
