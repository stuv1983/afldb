// deploy | read-only SELECT of stored site settings keys
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run: SELECT key, value, updated_at FROM site_settings for an allowlist of public presentation keys (site.footer, search.placeholders_afl,
// search.placeholders_aflw, search.placeholder_animation, site.frontend_design). Owner role from the workspace .env (never printed); session set read-only;
// asserts afldb_dev. jsonb can arrive as text with postgres.js, so a string value is JSON-decoded when it parses. Absent keys are reported as "no stored row".
// Usage: node settings-read.cjs <workspace-repo>
const path = require('node:path');
const { createRequire } = require('node:module');
const { readEnv } = require('./lib-telemetry.cjs');

const repo = process.argv[2];
const KEYS = ['site.footer', 'search.placeholders_afl', 'search.placeholders_aflw', 'search.placeholder_animation', 'site.frontend_design'];
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`;
    if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const rows = await sql`SELECT key, value, updated_at FROM site_settings WHERE key IN ${sql(KEYS)} ORDER BY key`;
    const byKey = new Map(rows.map((r) => [r.key, r]));
    const out = { at: new Date().toISOString(), db, settings: {} };
    for (const k of KEYS) {
      const r = byKey.get(k);
      if (!r) { out.settings[k] = { stored: false }; continue; }
      let v = r.value;
      if (typeof v === 'string') { try { v = JSON.parse(v); } catch { /* keep the raw string */ } }
      out.settings[k] = { stored: true, updatedAt: r.updated_at, rawType: typeof r.value, value: v };
    }
    console.log(JSON.stringify(out, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
