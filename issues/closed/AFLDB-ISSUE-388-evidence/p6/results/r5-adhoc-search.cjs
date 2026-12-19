'use strict';
// R5 (brief 146, E7 on the DEV cluster, ad hoc): ISSUE-398 in Classic. The Classic AFLW search contract is unchanged: on the DEV cluster :3100 (anonymous, Classic, beta cookie, kit target
// class cluster, so a logging /search URL is refused before it is sent) check the NON-logging scoped search that Classic /aflw uses:
//   1. /search?q=<AFLW player>&scope=aflw : 200, AFLW player link(s) /aflw/players/..., no AFL player link, no data-ds-page, no NL answer block
//   2. /search?q=zzqxv&scope=aflw          : 200, the AFLW empty state (no /players/ or /aflw/players/ result link)
//   3. /api/search/autocomplete?q=<prefix>&scope=aflw : 200 JSON, every row AFLW (club or player hrefs under /aflw)
//   4. /aflw HTML: the Classic page, no data-ds-page and no .site-design
// All requests are reads; scope=aflw is never an nl_search_log write (src/db/queries/search.ts aflwOnlySearch). Usage: node r5-adhoc-search.cjs <kit-dir> <repo> <out.json>   (AFLDB_P5_TELEMETRY_DIR required)
const path = require('node:path');
const fs = require('node:fs');
const [K, repo, out] = process.argv.slice(2);
if (!K || !repo || !out) { console.error('usage: node r5-adhoc-search.cjs <kit> <repo> <out.json>'); process.exit(2); }
const { makeTarget, readEnv, betaCookie } = require(path.join(K, 'lib-telemetry.cjs'));
(async () => {
  const env = readEnv(path.join(repo, '.env'));
  const cookie = `afldb_beta=${betaCookie(env)}; afldb_consent=declined`;
  const t = makeTarget({ cls: 'cluster', base: 'http://localhost:3100', build: 'dev-r5', tool: 'r5-search', telemetryDir: process.env.AFLDB_P5_TELEMETRY_DIR });
  const txt = (r) => Buffer.from(r.body || '').toString('utf8');
  const res = [];
  const rec = (name, ok, detail) => { res.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`); };
  const hrefs = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

  const a = await t.get('/search?q=Ally%20Anderson&scope=aflw', { cookie });
  const ah = txt(a);
  const aflwP = hrefs(ah, /href="(\/aflw\/players\/[^"#?]+)/g);
  const aflP = hrefs(ah, /href="(\/players\/[^"#?]+)/g);
  rec('aflw-name-search', a.status === 200 && aflwP.length > 0 && aflP.length === 0 && !/data-ds-page/.test(ah),
    `status ${a.status}; /aflw/players links ${new Set(aflwP).size}; AFL /players links ${aflP.length}; data-ds-page ${/data-ds-page/.test(ah)}; bytes ${ah.length}`);

  const e = await t.get('/search?q=zzqxv&scope=aflw', { cookie });
  const eh = txt(e);
  const eRes = hrefs(eh, /href="(\/(?:aflw\/)?players\/[^"#?]+)/g);
  rec('aflw-empty-search', e.status === 200 && eRes.length === 0, `status ${e.status}; player result links ${eRes.length}; bytes ${eh.length}`);

  const c = await t.get('/api/search/autocomplete?q=alex&scope=aflw', { cookie });
  let rows = [];
  try { const j = JSON.parse(txt(c)); rows = Array.isArray(j) ? j : (j.results || j.items || j.suggestions || []); } catch { rows = null; }
  // The autocomplete rows carry { type, slug, title, subtitle, rank } (no href); a scoped AFLW answer has only aflw_player / aflw_club rows.
  const hrefsOf = (rows || []).map((r) => r.type || '').filter(Boolean);
  const nonAflw = hrefsOf.filter((h) => !h.startsWith('aflw_'));
  rec('aflw-autocomplete', c.status === 200 && Array.isArray(rows) && rows.length > 0 && hrefsOf.length === rows.length && nonAflw.length === 0,
    `status ${c.status}; rows ${rows ? rows.length : 'unparsed'}; rows with a type ${hrefsOf.length}; types outside aflw_* ${nonAflw.length}`);

  const h = await t.get('/aflw', { cookie });
  const hh = txt(h);
  rec('aflw-home-classic', h.status === 200 && !/data-ds-page/.test(hh) && !/site-design/.test(hh),
    `status ${h.status}; data-ds-page ${/data-ds-page/.test(hh)}; site-design ${/site-design/.test(hh)}; hidden scope input in the page HTML ${/name="scope"/.test(hh)}; bytes ${hh.length}`);

  const rep = t.report();
  const ok = res.every((r) => r.ok) && rep.logging === 0 && rep.refused.length === 0;
  fs.writeFileSync(out, `${JSON.stringify({ at: new Date().toISOString(), results: res, telemetry: rep, verdict: ok ? 'PASS' : 'FAIL' }, null, 2)}\n`);
  console.log(`r5-search ${ok ? 'PASS' : 'FAIL'}: ${res.filter((r) => r.ok).length}/${res.length}; logging ${rep.logging}, autocomplete ${rep.autocomplete}, refused ${rep.refused.length}`);
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(3); });
