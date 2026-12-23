// Cycle 23 Dec 2026 DEV deploy (copy of 22 Dec): the ISSUE-410 career years/status check on the DEV service (loopback 3100, beta claim as dev-render.cjs mints it).
// Read-only: one owner-role session set default_transaction_read_only, asserts afldb_dev. HTTP GETs of public profile pages only (no /search page,
// so no nl_search_log rows). The expected phrase is derived HERE from the rule as the owner stated it (independently of src/lib/player-career-status.ts):
//   R = max(matches.season); O = R+1 if seasons.status(R)='complete' else R. Years: formatSpan(debut, final) ("a–b", "a" when equal, "—" with none).
//   Status, first match wins: (1) membership for a season >= O -> "Listed with {club} for {season}" (earliest); (2) R in progress and final = R ->
//   "Played in {R} (season in progress)"; (3) final = O-1 -> "{O} status not recorded"; (4) else none. Zero games: listed -> "This player is listed
//   with {club} for {season} and has yet to make their senior VFL/AFL match debut."; else "No senior VFL/AFL match is recorded for this player."
// usage: node career.cjs <repo-with-node_modules> <env-file> 3100 <out.json> <prerendered-players.txt> [--no-fetch] [--no-extra]
'use strict';
const fs = require('node:fs'); const path = require('node:path'); const crypto = require('node:crypto'); const { createRequire } = require('node:module');
const [repo, envFile, port, outFile, prerenderedFile] = process.argv.slice(2);
const NO_FETCH = process.argv.includes('--no-fetch'); const NO_EXTRA = process.argv.includes('--no-extra');
if (String(port) !== '3100') { console.error('REFUSE port'); process.exit(4); }
const env = {}; for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) { const t = line.trim(); if (!t || t[0] === '#' || !t.includes('=')) continue; const i = t.indexOf('='); let v = t.slice(i + 1).trim(); if (/^["'].*["']$/.test(v)) v = v.slice(1, -1); env[t.slice(0, i).trim()] = v; }
const beta = (() => { const p = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'c1223-dev-career', exp: Math.floor(Date.now() / 1000) + 3600, epoch: Number(env.AFLDB_BETA_EPOCH || 1) })); return `${p.toString('base64url')}.${crypto.createHmac('sha256', env.AFLDB_SESSION_SECRET).update(p).digest('base64url')}`; })();
const base = `http://127.0.0.1:${port}`;
const cookie = `afldb_consent=declined; afldb_beta=${beta}`;
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');
const SLUGS = [
  ['listed-if-2027-lists', 'jordan-dawson-7826'], ['listed-if-2027-lists', 'rory-laird-11386'], ['listed-if-2027-lists', 'izak-rankine-6113'], ['listed-if-2027-lists', 'jake-soligo-6693'],
  ['2027-not-recorded-if-unlisted', 'scott-pendlebury-11724'], ['2027-not-recorded-if-unlisted', 'steele-sidebottom-11982'], ['2027-not-recorded-if-unlisted', 'patrick-dangerfield-10244'], ['2027-not-recorded-if-unlisted', 'jack-darling-6219'],
  ['gaps', 'corey-wagner-3064'], ['gaps', 'lincoln-mccarthy-8817'], ['gaps', 'flynn-perez-4284'],
  ['debut-2026', 'jagga-smith-13290'], ['debut-2026', 'michael-sellwood-13354'],
  ['last-2025', 'travis-boak-12808'], ['last-2025', 'todd-goldstein-12457'],
  ['historical', 'kevin-bartlett-8193'],
  ['zero-games', 'fred-rodriguez-13364'], ['zero-games', 'riley-onley-13365'],
];
const span = (a, b) => (a === null ? '—' : (b === null || a === b ? String(a) : `${a}–${b}`));
const decode = (s) => s.replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const FORBIDDEN = /\bretired\b|\bdelisted\b|currently listed or drafted/gi;

function expected(p, ref) {
  const R = ref.R; const O = R === null ? null : (ref.Rcomplete ? R + 1 : R);
  const cur = O === null ? [] : p.memberships.filter((m) => m.season >= O).sort((a, b) => a.season - b.season);
  const listed = cur[0] || null;
  let status = null;
  if (listed) status = `Listed with ${listed.club} for ${listed.season}`;
  else if (O !== null && p.final !== null) {
    if (!ref.Rcomplete && p.final === R) status = `Played in ${R} (season in progress)`;
    else if (p.final === O - 1) status = `${O} status not recorded`;
  }
  const debutNote = p.games > 0 ? null : (listed ? `This player is listed with ${listed.club} for ${listed.season} and has yet to make their senior VFL/AFL match debut.` : 'No senior VFL/AFL match is recorded for this player.');
  return { years: span(p.debut, p.final), status, debutNote };
}

async function fetchPage(p) {
  const res = await fetch(base + p, { headers: { cookie, accept: 'text/html', connection: 'close' }, redirect: 'manual' });
  const h = (n) => res.headers.get(n) || '';
  const out = { path: p, status: res.status, build: h('x-afldb-build'), worker: h('x-afldb-worker'), cache: h('x-nextjs-cache'), location: h('location') };
  const html = await res.text(); out.bytes = html.length;
  const y = html.match(/data-career-years="">([^<]*)</); out.years = y ? decode(y[1]) : null;
  const s = [...html.matchAll(/data-career-status="([a-z-]+)">([^<]*)</g)]; out.statusKind = s[0] ? s[0][1] : null; out.statusText = s[0] ? decode(s[0][2]) : null; out.statusCount = s.length;
  const d = decode(html).match(/This player is listed with [^<]*? debut\.|No senior VFL\/AFL match is recorded for this player\./); out.debutNote = d ? d[0] : null;
  const text = decode(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  out.forbidden = [...text.matchAll(FORBIDDEN)].map((m) => text.slice(Math.max(0, m.index - 50), m.index + 50));
  out.inSeasonPhrase = /\(season in progress\)/.test(text);
  out.designAttr = (html.match(/data-site-design="([a-z-]+)"/) || [null, null])[1];
  out.h1 = decode(((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [null, ''])[1] || '').replace(/<[^>]+>/g, '')).trim().slice(0, 80);
  return out;
}

(async () => {
  const sql = postgres(env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
  const out = { at: new Date().toISOString(), base, reference: null, lists: null, players: [], aflw: null, r005: null };
  try {
    await sql`SET default_transaction_read_only = on`;
    const [{ db }] = await sql`SELECT current_database() AS db`; if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
    const [r] = await sql`SELECT max(season)::int AS r FROM matches`;
    const st = await sql`SELECT year::int AS year, status FROM seasons WHERE year BETWEEN ${r.r - 1} AND ${r.r + 1} ORDER BY year`;
    const ref = { R: r.r, Rcomplete: st.some((x) => x.year === r.r && x.status === 'complete'), seasons: st };
    ref.O = ref.R === null ? null : (ref.Rcomplete ? ref.R + 1 : ref.R); out.reference = ref;
    const lists = await sql`SELECT season::int AS season, count(*)::int AS n, count(DISTINCT club_id)::int AS clubs FROM season_list_members GROUP BY 1 ORDER BY 1 DESC LIMIT 4`;
    const l27 = await sql`SELECT cl.name, count(*)::int AS n FROM season_list_members m JOIN clubs cl ON cl.id = m.club_id WHERE m.season = ${ref.R + 1} GROUP BY 1 ORDER BY 1`;
    out.lists = { bySeason: lists, nextSeasonByClub: l27 };
    console.log(`REFERENCE R=${ref.R} status(R)=${(st.find((x) => x.year === ref.R) || {}).status} O=${ref.O}; seasons ${JSON.stringify(st)}`);
    console.log(`LISTS by season ${JSON.stringify(lists)}; ${ref.R + 1} by club ${JSON.stringify(l27)}`);
    const load = async (slugId) => {
      const m = slugId.match(/^(.*)-(\d+)$/); const id = Number(m[2]);
      const [p] = await sql`SELECT p.id, p.slug, p.display_name, c.games::int AS games, c.debut_season::int AS debut, c.final_season::int AS final
                              FROM players p LEFT JOIN player_career_stats c ON c.player_id = p.id WHERE p.id = ${id}`;
      if (!p) return { slugId, exists: false };
      const mem = await sql`SELECT m.season::int AS season, cl.name AS club FROM season_list_members m JOIN clubs cl ON cl.id = m.club_id WHERE m.player_id = ${id} AND m.season >= ${ref.R} ORDER BY m.season`;
      return { slugId, exists: p.slug === m[1], dbSlug: p.slug, name: p.display_name, games: p.games ?? 0, debut: p.debut ?? null, final: p.final ?? null, memberships: mem.map((x) => ({ season: x.season, club: x.club })) };
    };
    const pre = fs.existsSync(prerenderedFile) ? new Set(fs.readFileSync(prerenderedFile, 'utf8').split('\n').filter(Boolean)) : new Set();
    for (const [group, slugId] of SLUGS) {
      const p = await load(slugId); p.group = group; p.prerendered = pre.has(slugId);
      if (p.exists) p.expected = expected(p, ref);
      out.players.push(p);
    }
    if (!NO_EXTRA) {
      const [a] = await sql`SELECT p.slug, p.display_name AS name, c.games::int AS games FROM aflw.players p JOIN aflw.player_careers c ON c.player_slug = p.slug ORDER BY c.games DESC, p.slug LIMIT 1`;
      out.aflw = a ? { slug: a.slug, name: a.name, games: a.games } : null;
      const cands = await sql`SELECT p.id, p.slug, p.display_name AS name FROM players p JOIN player_career_stats c ON c.player_id = p.id
                                WHERE c.final_season = 2026 AND c.games BETWEEN 1 AND 15 ORDER BY c.games, p.id LIMIT 200`;
      const chosen = cands.map((c) => `${c.slug}-${c.id}`).find((s) => !pre.has(s) && !SLUGS.some(([, x]) => x === s));
      if (chosen) { const p = await load(chosen); p.group = 'R-005 cold'; p.prerendered = pre.has(chosen); p.expected = expected(p, ref); out.r005 = p; }
    }
  } finally { await sql.end({ timeout: 5 }); }

  if (!NO_FETCH) {
    for (const p of [...out.players, ...(out.r005 ? [out.r005] : [])]) {
      if (!p.exists) { p.verdict = 'N/A (absent on DEV)'; continue; }
      let o = await fetchPage(`/players/${p.slugId}`);
      if ([307, 308].includes(o.status) && o.location) { p.redirect = `${o.status} -> ${o.location}`; o = await fetchPage(new URL(o.location, base).pathname); }
      p.observed = o;
      const e = p.expected;
      const okYears = o.years === e.years; const okStatus = (o.statusText || null) === e.status; const okDebut = (o.debutNote || null) === e.debutNote;
      p.verdict = o.status === 200 && okYears && okStatus && okDebut && o.forbidden.length === 0 && o.statusCount <= 1 ? 'PASS' : 'FAIL';
      p.checks = { okYears, okStatus, okDebut, forbidden: o.forbidden.length };
      console.log(`${p.verdict} ${p.group} ${p.slugId}: http ${o.status} worker ${o.worker} build ${o.build} cache ${o.cache} | years exp "${e.years}" obs "${o.years}" | status exp "${e.status}" obs "${o.statusText}" (${o.statusKind}) | debut exp "${e.debutNote}" obs "${o.debutNote}" | forbidden ${o.forbidden.length}${p.prerendered ? ' | prerendered' : ''}`);
    }
    if (out.aflw) {
      const o = await fetchPage(`/aflw/players/${encodeURIComponent(out.aflw.slug)}`); out.aflw.observed = o;
      out.aflw.verdict = o.status === 200 && o.statusCount === 0 && o.years === null && !o.inSeasonPhrase && o.forbidden.length === 0 && o.h1.length > 0 ? 'PASS' : 'FAIL';
      console.log(`${out.aflw.verdict} AFLW /aflw/players/${out.aflw.slug}: http ${o.status} worker ${o.worker} build ${o.build} h1 "${o.h1}" career-status markers ${o.statusCount} career-years marker ${o.years === null ? 'none' : o.years} forbidden ${o.forbidden.length} bytes ${o.bytes}`);
    }
  }
  const all = [...out.players, ...(out.r005 ? [out.r005] : [])].filter((p) => p.verdict);
  out.counts = { pass: all.filter((p) => p.verdict === 'PASS').length, fail: all.filter((p) => p.verdict === 'FAIL').length, na: all.filter((p) => /^N\/A/.test(p.verdict)).length, aflw: out.aflw && out.aflw.verdict };
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  console.log(`RESULT ${JSON.stringify(out.counts)}`);
  if (out.counts.fail || (out.aflw && out.aflw.verdict === 'FAIL')) process.exitCode = 1;
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
