// Stream data (c1226, ISSUE-419): owner section 6 through the REAL page of a production build on 127.0.0.1:3810, against one private rebuilt copy.
// Two synthetic super administrators (A, B) in two separate browser sessions, one synthetic plain administrator; real sign-in with TOTP; real Server Actions.
// Run under `isolated-pg.ts run <copy>`.  node d-ui.cjs <outdir> <superuser password file> <dg|none>
// Every line starts EXEC (executed) or INJECT (a fault or change this script causes); PASS/FAIL is this script's own comparison.
'use strict';
const { createHmac, randomBytes, scryptSync } = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const { mkdirSync, readFileSync } = require('node:fs');
const postgres = require('postgres'); const { chromium } = require('@playwright/test');
const [out, pwFile, clubLabel] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const BASE = 'http://127.0.0.1:3810', PAGE = '/admin/player-links/discrepancies', APP_CWD = process.cwd();
const u = new URL(process.env.AFLDB_OWNER_DATABASE_URL); const dbName = u.pathname.slice(1);
if (u.hostname !== '127.0.0.1' || u.port !== '55920' || !/^afldb_v2_c1226d[a-z0-9]*_test$/.test(dbName)) throw new Error('refusing: not a disposable copy of this stream');
const sql = postgres(u.href, { max: 3, onnotice: () => {} });
const sup = postgres({ host: '127.0.0.1', port: 55920, database: dbName, username: 'afldb_v2_super', password: readFileSync(pwFile, 'utf8').trim(), max: 2, onnotice: () => {} });
const A32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32 = (b) => { let bits = 0, v = 0, s = ''; for (const x of b) { v = (v << 8) | x; bits += 8; while (bits >= 5) { s += A32[(v >>> (bits - 5)) & 31]; bits -= 5; } } return s + (bits ? A32[(v << (5 - bits)) & 31] : ''); };
const totp = (raw) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const d = createHmac('sha1', raw).update(c).digest(); const o = d[19] & 15;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
const hash = (p) => { const s = randomBytes(32); return ['scrypt', 2 ** 15, 8, 1, s.toString('base64url'), scryptSync(p, s, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 27 }).toString('base64url')].join('$'); };
const who = {}; let pass = 0, fail = 0;
const check = (label, ok, note = '') => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}${note ? ` | ${note}` : ''}`); };
const head = (t) => console.log(`\n## ${t}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function login(browser, k) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await c.route((x) => new URL(x).hostname !== '127.0.0.1', (r) => r.abort());
  const p = await c.newPage(); await p.goto(`${BASE}/admin/login`); const d = p.getByRole('button', { name: 'Decline' }); if (await d.count()) await d.click();
  await p.locator('input[name="email"]').fill(who[k].email); await p.locator('input[name="password"]').fill(who[k].password); await p.locator('input[name="totp"]').fill(totp(who[k].secret));
  await p.getByRole('button', { name: 'Sign in' }).click(); await p.waitForURL(/\/admin(?!\/login)/, { timeout: 20000 }); return p;
}
const T = { dob: 'dob_conflict', backlog: 'unlinked_player_with_games' };
const BTN = { dob: 'Accept: keep the stored date', backlog: 'Accept discrepancy', reopen: 'Reopen this acceptance' };
const section = (p, kind) => p.locator(`section[aria-labelledby="${kind}-heading"]`);
const formOf = (p, kind, id) => p.locator(`section[aria-labelledby="${kind}-heading"] form:has(input[name="issueId"][value="${id}"])`);
async function show(p, kind, view) { await p.goto(`${BASE}${PAGE}${view === 'accepted' ? `?${kind}=accepted` : ''}`); }
async function submit(p, kind, id, reason, reopen) {
  const f = formOf(p, kind, id); await f.locator('textarea').fill(reason); const n = p.waitForResponse((r) => r.request().method() === 'POST', { timeout: 40000 }).catch(() => null);
  await f.getByRole('button', { name: reopen ? BTN.reopen : BTN[kind] }).click(); return n;
}
async function outcome(p, kind, id) {   // the alert of the form, or 'gone' (accepted/reopened: the status text replaces the form, then the row leaves the list)
  const f = formOf(p, kind, id);
  for (let i = 0; i < 200; i += 1) { if (await f.count() === 0) return 'done'; const a = f.getByRole('alert'); if (await a.count()) return `alert: ${(await a.first().innerText()).trim()}`; await wait(150); }
  return 'no outcome in 30 s';
}
async function st(kind, id) {
  const [r] = await sql`WITH i AS (SELECT * FROM data_issues WHERE id = ${id}::bigint),
     f AS (SELECT d.* FROM data_issues d, i WHERE d.issue_type = i.issue_type AND (d.issue_key = i.issue_key OR (i.issue_key IS NULL AND d.entity_id = i.entity_id)))
    SELECT (SELECT count(*)::int FROM f WHERE resolved_at IS NULL) AS open, (SELECT count(*)::int FROM f WHERE resolution LIKE 'accepted: %') AS accepted,
      (SELECT id::text FROM f WHERE resolved_at IS NULL) AS "openId",
      (SELECT coalesce(jsonb_agg(jsonb_build_array(l.decision, l.admin_user_id) ORDER BY l.id), '[]') FROM data_issue_adjudications l WHERE l.issue_type = ${T[kind]}
         AND l.subject_key IN (SELECT issue_key FROM i UNION SELECT s.key || ':' || e.external_id FROM external_identities e JOIN sources s ON s.id = e.source_id, i WHERE i.issue_key IS NULL AND e.player_id = i.entity_id)) AS ledger,
      (SELECT jsonb_build_array(p.dob, p.dob_disputed) FROM players p, i WHERE i.issue_key IS NULL AND p.id = i.entity_id) AS player,
      (SELECT count(*)::int FROM data_edits e, i WHERE i.issue_key IS NULL AND e.table_name = 'players' AND e.row_id = i.entity_id AND e.field_group LIKE 'dob_conflict_%') AS edits,
      (SELECT coalesce(jsonb_agg(jsonb_build_array(a.action, a.actor_user_id) ORDER BY a.id), '[]') FROM auth_audit_log a WHERE a.action LIKE 'data_issue.%' AND a.detail ->> 'issueId' IN (SELECT id::text FROM f)) AS activity`;
  return r;
}
const S = (x) => JSON.stringify(x);
const openIssue = async (kind, n = 0) => (await sql`SELECT id::text AS id FROM data_issues WHERE issue_type = ${T[kind]} AND resolved_at IS NULL ORDER BY description LIMIT 1 OFFSET ${n}`)[0].id;
async function accept(p, kind, id, reason) { await show(p, kind, 'open'); await submit(p, kind, id, reason); return outcome(p, kind, id); }
async function reopen(p, kind, id, reason) { await show(p, kind, 'accepted'); await submit(p, kind, id, reason, true); return outcome(p, kind, id); }
function importer(args) { const r = spawnSync(process.env.AFLDB_PYTHON, args, { encoding: 'utf8', cwd: APP_CWD }); return { rc: r.status, lines: (r.stdout + r.stderr).split('\n').filter((l) => /filed|backlog issues|rror/.test(l)).map((l) => l.trim().replace(/\s+/g, ' ').slice(0, 120)) }; }
const stage = () => importer(['tools/migration/enrich_birth_dates_afltables.py', '--label', clubLabel]);
/** Hold `table` against writers in a superuser session, let `act` start the decision, wait until a backend is seen waiting for it, run `fault(pid)`, then release. */
async function blocked(table, act, fault) {
  let rel; const gate = new Promise((r) => { rel = r; }); let up; const ready = new Promise((r) => { up = r; });
  const hold = sup.begin(async (t) => { await t.unsafe(`LOCK TABLE ${table} IN SHARE MODE`); up(); await gate; }); await ready;
  const acting = act(); let w = null;
  for (let i = 0; i < 120 && !w; i += 1) { [w] = await sup`SELECT a.pid, a.usename, left(regexp_replace(a.query, '\\s+', ' ', 'g'), 40) AS q FROM pg_locks l JOIN pg_stat_activity a USING (pid) WHERE NOT l.granted AND l.relation = ${table}::regclass`; if (!w) await wait(30); }
  console.log(`  INJECT the decision's ${w?.usename} session is waiting in "${w?.q}"`); const note = await fault(w.pid); rel(); await hold; return { acting, w, note };
}
function killWorker() {   // the app worker that serves the page: the one child of our server-cluster.mjs primary (Next renames the worker's title, so it is found by its parent)
  const pids = execFileSync('ps', ['-eo', 'pid=,ppid=,args=']).toString().split('\n').map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean);
  const primary = pids.filter((m) => /^node deploy\/server-cluster\.mjs$/.test(m[3]) && execFileSync('readlink', [`/proc/${m[1]}/cwd`]).toString().trim() === APP_CWD).map((m) => m[1]);
  const worker = pids.filter((m) => primary.includes(m[2])).map((m) => Number(m[1]));
  if (primary.length !== 1 || worker.length !== 1) throw new Error(`expected one primary and one worker of our app, found ${primary.length} and ${worker.length}`); process.kill(worker[0], 'SIGKILL'); return worker[0];
}
const healthy = async () => { for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(3000) })).ok) return true; } catch { /* restarting */ } await wait(250); } return false; };

(async () => {
  for (const [k, role] of [['A', 'super_admin'], ['B', 'super_admin'], ['P', 'admin']]) {
    const secret = randomBytes(20); who[k] = { email: `c1226d-${k.toLowerCase()}@example.invalid`, password: randomBytes(18).toString('base64url'), secret };
    [who[k].row] = await sql`INSERT INTO auth_users (email, role, password_hash, totp_secret) VALUES (${who[k].email}, ${role}, ${hash(who[k].password)}, ${b32(secret)}) RETURNING id`;
  }
  const ia = who.A.row.id, ib = who.B.row.id;
  const browser = await chromium.launch(); const anon = await (await browser.newContext()).request.get(BASE + PAGE, { maxRedirects: 0 });
  head('access'); check('EXEC anonymous is sent to the login', anon.status() === 307 && /admin\/login/.test(anon.headers().location), `${anon.status()}`);
  const plain = await login(browser, 'P'); await plain.goto(BASE + PAGE); check('EXEC a plain administrator is not shown the page', !plain.url().includes('discrepancies'), new URL(plain.url()).pathname);
  const a = await login(browser, 'A'), b = await login(browser, 'B');

  for (const kind of ['dob', 'backlog']) {
    head(`${kind}: acceptance by A, reopen by B, attribution and history`);
    const id = await openIssue(kind); const s0 = await st(kind, id);
    check('EXEC accept', await accept(a, kind, id, `Rehearsal: A accepts this ${kind} discrepancy.`) === 'done'); const s1 = await st(kind, id);
    check('issue resolved, ledger names A, activity names A', s1.open === 0 && S(s1.ledger) === S([['accepted', ia]]) && S(s1.activity) === S([['data_issue.accepted', ia]]), S(s1));
    if (kind === 'dob') check('stored date unchanged, flag cleared, one data edit', s1.player[0] === s0.player[0] && s1.player[1] === false && s1.edits === 1);
    check('EXEC reopen by B', await reopen(b, kind, id, `Rehearsal: B reopens this ${kind} acceptance.`) === 'done'); const s2 = await st(kind, id);
    check('one open row again, ledger accepted by A then reopened by B', s2.open === 1 && s2.openId !== id && S(s2.ledger) === S([['accepted', ia], ['reopened', ib]]) && s2.activity.length === 2, S(s2));
    if (kind === 'dob') check('stored date unchanged, flag set again', s2.player[0] === s0.player[0] && s2.player[1] === true && s2.edits === 2);
    await show(a, kind, 'open'); await a.evaluate(() => document.querySelectorAll('main details').forEach((x) => { x.open = true; })); const text = await section(a, kind).innerText();
    check('EXEC the page shows both decisions with their reasons', text.includes(`A accepts this ${kind}`) && text.includes(`B reopens this ${kind}`));
    await section(a, kind).screenshot({ path: `${out}/${kind}-history.png` }).catch(() => {});
  }

  head('duplicate prevention: one form submitted twice, a stale second page, direct duplicate rows');
  { const id = await openIssue('backlog', 2); await show(a, 'backlog', 'open'); await show(b, 'backlog', 'open'); const f = formOf(a, 'backlog', id); await f.locator('textarea').fill('Rehearsal: the form is submitted twice at once.');
    await f.evaluate((x) => { x.requestSubmit(); x.requestSubmit(); }); const r1 = await outcome(a, 'backlog', id); await wait(1500); const s = await st('backlog', id);
    check('EXEC double submit records one decision', s.ledger.length === 1 && s.accepted === 1 && s.open === 0, `${r1} ${S(s.ledger)}`);
    await submit(b, 'backlog', id, 'Rehearsal: B submits from a page loaded before.'); const r2 = await outcome(b, 'backlog', id); check('EXEC the stale second page is refused', /^alert:/.test(r2) && (await st('backlog', id)).ledger.length === 1, r2);
    for (const [name, q] of [['second root decision', sql`INSERT INTO data_issue_adjudications (issue_type, subject_key, decision, reason, evidence, evidence_fingerprint, admin_user_id, workflow) SELECT issue_type, subject_key, decision, reason, evidence, evidence_fingerprint, admin_user_id, workflow FROM data_issue_adjudications ORDER BY id DESC LIMIT 1`],
      ['second open row for one key', sql`INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, issue_key) SELECT entity_type, entity_id, issue_type, severity, description, details, issue_key FROM data_issues WHERE issue_type = ${T.backlog} AND resolved_at IS NULL ORDER BY id DESC LIMIT 1`],
      ['edit of a ledger row', sql`UPDATE data_issue_adjudications SET reason = 'changed afterwards' WHERE id = (SELECT max(id) FROM data_issue_adjudications)`]]) {
      const e = await q.then(() => null, (x) => x); check(`EXEC the database refuses a ${name}`, e !== null, e ? `${e.code} ${e.constraint_name ?? e.message.slice(0, 70)}` : 'accepted'); } }

  for (const kind of ['dob', 'backlog']) {
    head(`${kind}: two administrators decide at the same moment`); const id = await openIssue(kind, kind === 'backlog' ? 3 : 0); const before = (await st(kind, id)).ledger.length;
    await Promise.all([show(a, kind, 'open'), show(b, kind, 'open')]); await Promise.all([a, b].map((p, i) => submit(p, kind, id, `Rehearsal: concurrent acceptance by ${'AB'[i]}.`)));
    const r = await Promise.all([a, b].map((p) => outcome(p, kind, id))); const s = await st(kind, id);
    check('EXEC accept/accept: one recorded, the other refused', s.ledger.length === before + 1 && s.open === 0 && r.filter((x) => x === 'done').length === 1, r.join(' || '));
    await Promise.all([show(a, kind, 'accepted'), show(b, kind, 'accepted')]); await Promise.all([a, b].map((p, i) => submit(p, kind, id, `Rehearsal: concurrent reopen by ${'AB'[i]}.`, true)));
    const q = await Promise.all([a, b].map((p) => outcome(p, kind, id))); const t = await st(kind, id);
    check('EXEC reopen/reopen: one recorded, the other refused, one open row', t.ledger.length === before + 2 && t.open === 1 && q.filter((x) => x === 'done').length === 1, q.join(' || '));
  }

  head('birth date: the stored date is corrected in the data editor while the page is open');
  { const id = await openIssue('dob'); const [{ pid, next }] = await sql`SELECT p.id AS pid, (p.dob + 40)::text AS next FROM players p JOIN data_issues d ON d.entity_id = p.id WHERE d.id = ${id}::bigint`;
    await show(a, 'dob', 'open'); await b.goto(`${BASE}/admin/data-editor?entity=players&id=${pid}`); const f = b.locator('form:has(input[name="group"][value="dob"])');
    await f.locator('input[name="dob"]').fill(next); await f.locator('[name="note"]').fill('Rehearsal: synthetic correction of the stored date.'); await f.getByRole('button', { name: 'Save' }).click();
    for (let i = 0; i < 60 && (await st('dob', id)).player[0] !== next; i += 1) await wait(250); check('EXEC the data editor saved the new stored date', (await st('dob', id)).player[0] === next, (await f.innerText()).split('\n').pop());
    const n = (await st('dob', id)).ledger.length; await submit(a, 'dob', id, 'Rehearsal: submitted on evidence that has changed.'); const r = await outcome(a, 'dob', id); const s = await st('dob', id);
    check('EXEC the acceptance on the old evidence is refused, nothing changed', /evidence changed/.test(r) && s.ledger.length === n && s.open === 1, r);
    check('EXEC accepted after a reload', await accept(a, 'dob', id, 'Rehearsal: the corrected date is kept.') === 'done'); const g = stage(); const z = await st('dob', id);
    check('EXEC the real birth-date run on the unchanged source files nothing again', g.rc === 0 && z.open === 0 && z.player[0] === next && z.player[1] === false, `${g.lines.join('; ')} ${S(z.player)}`); }

  head('incorrect identity: a second profile for the player, no profile, a person linked after the page was loaded');
  { const kind = 'dob', id = await openIssue(kind, 0); const s0 = S(await st(kind, id)); const [{ pid, eid }] = await sql`SELECT d.entity_id::int AS pid, e.id AS eid FROM data_issues d JOIN external_identities e ON e.player_id = d.entity_id JOIN sources s ON s.id = e.source_id
      WHERE d.id = ${id}::bigint AND s.key = 'afltables' AND e.match_method = 'afltables_profile_url'`;
    const [x] = await sql`INSERT INTO external_identities (source_id, external_id, player_id, status, match_method) VALUES ((SELECT id FROM sources WHERE key = 'afltables'), 'players/C/C1226D_second.html', ${pid}, 'unique', 'afltables_profile_url') RETURNING id`;
    const r1 = await accept(a, kind, id, 'Rehearsal: the player has two profiles.'); await sql`DELETE FROM external_identities WHERE id = ${x.id}`;
    check('INJECT a second profile row: refused, nothing recorded', /^alert:/.test(r1) && S(await st(kind, id)) === s0, r1);
    await show(a, kind, 'open'); await sql`UPDATE external_identities SET player_id = NULL, status = 'unmatched' WHERE id = ${eid}`; await submit(a, kind, id, 'Rehearsal: the profile was unlinked after the page was loaded.'); const r2 = await outcome(a, kind, id);
    await sql`UPDATE external_identities SET player_id = ${pid}, status = 'unique' WHERE id = ${eid}`; check('INJECT the profile row unlinked after the page was loaded: refused, nothing recorded', /^alert:/.test(r2) && S(await st(kind, id)) === s0, r2); }
  { const kind = 'backlog', id = await openIssue(kind, 7); const s0 = S(await st(kind, id)); await show(a, kind, 'open'); const [p] = await sql`SELECT p.id, p.link_status FROM draft_persons p JOIN data_issues d ON d.issue_key = 'draftguru-person:' || p.player_url WHERE d.id = ${id}::bigint`;
    await sql`UPDATE draft_persons SET player_id = (SELECT min(id) FROM players), link_status = 'resolved', is_matching_backlog = false WHERE id = ${p.id}`; await submit(a, kind, id, 'Rehearsal: the person was linked after the page was loaded.'); const r = await outcome(a, kind, id);
    await sql`UPDATE draft_persons SET player_id = NULL, link_status = ${p.link_status}, is_matching_backlog = true WHERE id = ${p.id}`; check('INJECT the person linked after the page was loaded: refused, nothing recorded', /^alert:/.test(r) && S(await st(kind, id)) === s0, r); }

  head('interrupted: the database session is terminated in the middle of the transaction (after the ledger row was inserted)');
  for (const kind of ['dob', 'backlog']) { const id = await openIssue(kind, kind === 'backlog' ? 4 : 0); const s0 = S(await st(kind, id)); await show(a, kind, 'open');
    const x = await blocked(kind === 'dob' ? 'data_edits' : 'data_issues', () => submit(a, kind, id, 'Rehearsal: interrupted by a terminated session.'), async (pid) => (await sup`SELECT pg_terminate_backend(${pid}) AS t`)[0].t);
    await x.acting; const r = await outcome(a, kind, id); check(`INJECT ${kind} pg_terminate_backend=${x.note}: the page reports it and nothing was recorded`, /^alert:/.test(r) && S(await st(kind, id)) === s0, r);
    check(`EXEC ${kind} the same decision then succeeds`, await accept(a, kind, id, 'Rehearsal: retried after the interruption.') === 'done' && (await st(kind, id)).open === 0);
    await reopen(b, kind, id, 'Rehearsal: reopened for the next case.'); }

  head('interrupted: the application worker is killed (SIGKILL) in the middle of the transaction');
  for (const kind of ['dob', 'backlog']) { const id = await openIssue(kind, kind === 'backlog' ? 5 : 0); const s0 = S(await st(kind, id)); await show(a, kind, 'open');
    const x = await blocked(kind === 'dob' ? 'data_edits' : 'data_issues', () => submit(a, kind, id, 'Rehearsal: interrupted by a killed worker.').catch(() => null), async () => killWorker());
    check('EXEC the supervisor replaced the worker', await healthy()); for (let i = 0; i < 60; i += 1) { const [g] = await sup`SELECT count(*)::int AS n FROM pg_stat_activity WHERE pid = ${x.w.pid}`; if (!g.n) break; await wait(250); }
    check(`INJECT ${kind} SIGKILL: nothing was recorded`, S(await st(kind, id)) === s0);
    check(`EXEC ${kind} the same decision then succeeds`, await accept(a, kind, id, 'Rehearsal: retried after the killed worker.') === 'done' && (await st(kind, id)).open === 0); await reopen(b, kind, id, 'Rehearsal: reopened for the next case.'); }

  head('interrupted: the worker is killed after COMMIT, before the activity-log row');
  { const kind = 'backlog', id = await openIssue(kind, 6); const s0 = await st(kind, id); await show(a, kind, 'open');
    await blocked('auth_audit_log', () => submit(a, kind, id, 'Rehearsal: committed, then the worker is killed.').catch(() => null), async () => killWorker()); await healthy(); await wait(1500); const s = await st(kind, id);
    check('INJECT the decision stands and names A; only the activity row is missing', s.open === 0 && S(s.ledger) === S([...s0.ledger, ['accepted', ia]]) && s.activity.length === s0.activity.length, S({ ledger: s.ledger, activity: s.activity }));
    await submit(b, kind, id, 'x').catch(() => null); await show(a, kind, 'accepted'); check('EXEC a second attempt is not offered: the page shows it accepted', await formOf(a, kind, id).getByRole('button', { name: BTN.reopen }).count() === 1); }

  const [d] = await sql`SELECT (SELECT count(*)::int FROM (SELECT 1 FROM data_issues WHERE resolved_at IS NULL AND issue_type IN (${T.dob}, ${T.backlog}) GROUP BY issue_type, coalesce(issue_key, entity_id::text) HAVING count(*) > 1) x) AS dup,
    (SELECT count(*)::int FROM players p WHERE p.dob_disputed <> EXISTS (SELECT 1 FROM data_issues i WHERE i.issue_type IN ('dob_conflict', 'dob_internal_conflict') AND i.entity_id = p.id AND i.resolved_at IS NULL)) AS flags,
    (SELECT count(*)::int FROM data_issue_adjudications WHERE evidence_fingerprint <> md5(evidence::text)) AS fp`;
  head('end state'); check('no duplicate open issue, no wrong flag, every fingerprint correct', d.dup === 0 && d.flags === 0 && d.fp === 0, S(d));
  console.log(`\nD-UI checks passed=${pass} failed=${fail}`); await browser.close(); await sql.end(); await sup.end(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log(`ABORTED ${String(e.stack ?? e).split('\n').slice(0, 4).join(' / ')}`); console.log(`D-UI checks passed=${pass} failed=${fail} ABORTED`); process.exit(2); });
