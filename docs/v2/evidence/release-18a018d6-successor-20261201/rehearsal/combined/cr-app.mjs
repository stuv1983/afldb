// cr-app.mjs (ISSUE-351, C8 r8): the "application" of the combined rehearsal. A stand-in for two releases, not AFLDB itself: it answers /api/health after a real query as
// afldb_app, serves its own build manifest and one read-only page. CR_NEEDS=119 reads the two tables that migration 119 opens, as CAND's draft gate does; 7d92042f does not.
import http from 'node:http';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const postgres = createRequire(process.env.CR_MODULES + '/')('postgres');
if (process.env.CR_FAIL === 'start') { console.log('<3>synthetic start failure'); process.exit(1); }
if (process.env.CR_FAIL === 'journal') console.log('<3>synthetic error entry after the start');
const sql = postgres(process.env.DATABASE_URL, { max: 2, onnotice: () => {} });
const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(body); };
http.createServer(async (req, res) => {
  try {
    if (req.url === '/api/health') {
      await sql`SELECT 1`;
      if (process.env.CR_NEEDS === '119') await sql`SELECT (SELECT count(*) FROM player_link_resolutions) + (SELECT count(*) FROM data_overrides)`;
      return send(res, 200, '{"status":"ok","database":"ok"}');
    }
    // C8 r10 (R9-03): an error that the service writes while it answers the last look's requests
    if (req.url.startsWith('/_next/') && process.env.CR_LATE && existsSync(process.env.CR_LATE)) console.log('<3>synthetic error entry during a request');
    if (req.url === `/_next/static/${process.env.CR_BUILD}/_buildManifest.js`) return send(res, 200, 'self.__BUILD_MANIFEST={}');
    if (req.url === '/players') { const [r] = await sql`SELECT count(*)::int AS n FROM clubs`; return send(res, 200, JSON.stringify(r)); }
    return send(res, 404, '{}');
  } catch { return send(res, 503, '{"status":"degraded","database":"down"}'); }
}).listen(Number(process.env.PORT), '127.0.0.1');
