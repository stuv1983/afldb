// ISSUE-446 restart rehearsal. node rehearse.mjs  (cwd = the source clone). Two real production builds behind `current`, a systemd
// USER unit with the installed unit's Restart/KillMode/start-limit values, polled every 50 ms, a write every 100 ms.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, openSync, readFileSync, readlinkSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';

const W = '/mnt/ssd/afldb-cycle-20261228/cluster'; const SRC = `${W}/src`; const ROOT = `${W}/rel`; const UNIT = 'c1228-cluster.service';
const A = '8a308a86a2b8-CWSkWhmZHvARdtmLf9OC9'; const B = 'ef78be21cfed-269cml85JbJifzk4IrNIR'; const LOG = `${W}/app.log`;
const buildOf = (id) => id.slice(13); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = Object.fromEntries(readFileSync(`${W}/app.env`, 'utf8').split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const sql = createRequire(`${SRC}/package.json`)('postgres')(env.AFLDB_OWNER_DATABASE_URL, { max: 1 });
const sys = (...a) => spawnSync('systemctl', ['--user', ...a], { encoding: 'utf8' });
const mainPid = () => Number(sys('show', '-p', 'MainPID', '--value', UNIT).stdout.trim());
const sha = (b) => createHash('sha256').update(b).digest('hex');

// Put one supervisor revision into a release copy and re-record its manifest, so the release tool still verifies it.
function supervisor(id, which) {
  const dir = `${ROOT}/releases/${id}`; copyFileSync(`${W}/sup-${which}.mjs`, `${dir}/deploy/server-cluster.mjs`);
  const hash = sha(readFileSync(`${dir}/deploy/server-cluster.mjs`));
  const text = readFileSync(`${dir}/MANIFEST.sha256`, 'utf8').replace(/^[0-9a-f]{64}(  deploy\/server-cluster\.mjs)$/m, `${hash}$1`);
  writeFileSync(`${dir}/MANIFEST.sha256`, text);
  const info = JSON.parse(readFileSync(`${dir}/release.json`, 'utf8')); info.manifest.sha256 = sha(text);
  writeFileSync(`${dir}/release.json`, `${JSON.stringify(info, null, 2)}\n`);
}
const tool = (...a) => new Promise((done) => {
  const p = spawn(process.execPath, [`${SRC}/deploy/release.mjs`, ...a, '--root', ROOT, '--url', 'http://127.0.0.1:3960', '--unit', UNIT], { cwd: SRC });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => done({ code, out }));
});
// sync-dev's own restart function (SIGTERM to MainPID, wait for the new one)
const bash = (script) => new Promise((done) => {
  const p = spawn('bash', ['-c', script], { env: { ...process.env, AFLDB_RR_ROOT: ROOT, AFLDB_PF_SERVICE: UNIT, AFLDB_RR_SYSTEMCTL: `${W}/sc.sh`, AFLDB_RR_PID_MODE: '1', AFLDB_RR_RESTART_METHOD: 'respawn' } });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => done({ code, out }));
});

let samples = []; let polling = true; const LOAD = Number(process.env.CADDY_LOAD ?? 1); let n = 0; let seq = 0;
function hit(port, path, kind, body) {
  const s = { t: Date.now(), kind, status: 0 }; samples.push(s);
  n += 1; const headers = { 'x-forwarded-for': `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}` };
  if (body) { headers['content-type'] = 'application/json'; s.email = body.email; }
  const req = http.request({ host: '127.0.0.1', port, path, method: body ? 'POST' : 'GET', agent: false, headers, timeout: 15000 }, (res) => {
    s.status = res.statusCode; s.build = res.headers['x-afldb-build']; s.pid = res.headers['x-afldb-pid']; s.worker = res.headers['x-afldb-worker'];
    res.resume(); res.on('end', () => { s.done = Date.now(); }); res.on('error', () => { s.cut = true; });
  });
  req.on('error', (e) => { s.err = e.code; s.done = Date.now(); }); req.on('timeout', () => req.destroy()); req.end(body ? JSON.stringify(body) : undefined);
}
async function pollLoop() {
  for (let i = 0; polling; i += 1) {
    hit(3960, '/api/health', 'direct'); for (let k = 0; k < LOAD; k += 1) hit(3961, '/api/health', 'caddy');
    if (i % 2 === 0) { seq += 1; hit(3960, '/api/early-access', 'write', { email: `w${process.pid}-${seq}@example.test`, answers: {} }); }
    await sleep(50);
  }
}
const ok = (s) => s.status === 200 && !s.cut;
// outages = runs of failed samples, from the first failure to the next success
function outages(list) {
  const runs = []; let from = null;
  for (const s of list) { if (!ok(s)) from ??= s.t; else if (from !== null) { runs.push([from, s.t]); from = null; } }
  if (from !== null) runs.push([from, list.at(-1).t]);
  return runs;
}
const rows = []; let lastRestart = 0;
async function restart(phase, how, link) {
  await sleep(Math.max(3000, lastRestart + 33_000 - Date.now())); // the unit's start limit (5 in 120 s) counts these restarts
  const from = readlinkSync(`${ROOT}/current`).slice(9); const to = from === A ? B : A;
  const old = mainPid(); let r;
  if (link === 'promote') r = await tool('promote', to, '--attended', '--host-state', `${W}/host-state.json`, '--pid', String(old));
  else r = await tool('rollback', '--to', to, '--attended', '--host-state', `${W}/host-state.json`, '--pid', String(old));
  if (r.code !== 0) throw new Error(`${link}: ${r.out}`);
  await sleep(1000); samples = samples.filter((s) => s.t > Date.now() - 1000);
  const logAt = readFileSync(LOG, 'utf8').length; const t0 = Date.now(); lastRestart = t0;
  if (how === 'kill') { r = await bash(`source ${SRC}/deploy/sync-dev-release.sh; source ${W}/state-fn.sh; afldb_rr_restart`); if (r.code !== 0) throw new Error(`restart: ${r.code} ${r.out}`); }
  else { r = sysAsync(); r = await r; if (r !== 0) throw new Error(`systemctl restart ${r}`); }
  const pidAt = Date.now();
  for (;;) { const last = samples.filter((s) => s.kind === 'direct' && s.done).at(-1); if (last && ok(last) && last.build === buildOf(to)) break; if (Date.now() - t0 > 60_000) throw new Error('not ready'); await sleep(100); }
  const st = await tool('status', '--expect', to, '--pid', String(mainPid())); const accepted = Date.now();
  await sleep(10_000);
  // Caddy may hold the upstream for down until its next health check (every 30 s): wait for its recovery so that it is measured
  for (let i = 0; i < 400; i += 1) { const c = samples.filter((s) => s.kind === 'caddy' && s.done).at(-1); if (c && ok(c)) break; await sleep(100); }
  const take = samples.filter((s) => s.t >= t0 - 500 && s.done); const direct = take.filter((s) => s.kind === 'direct');
  const runs = outages(direct); const gapAt = runs[0]?.[0] ?? Infinity; const oldB = buildOf(from); const newB = buildOf(to);
  const firstNew = direct.find((s) => s.build === newB)?.t; const oldAfterGap = direct.filter((s) => ok(s) && s.build === oldB && s.t > gapAt);
  const writes = take.filter((s) => s.kind === 'write'); const w200 = writes.filter(ok);
  const inDb = new Set((await sql`SELECT email FROM beta_join_requests WHERE email = ANY(${writes.map((s) => s.email)})`).map((x) => x.email));
  const caddy = take.filter((s) => s.kind === 'caddy'); const cr = outages(caddy); const log = readFileSync(LOG, 'utf8').slice(logAt);
  const workers = new Map(direct.concat(writes).filter((s) => s.build === newB && ok(s)).map((s) => [s.worker, s.pid]));
  const row = {
    n: rows.length + 1, phase, how, link, from: from.slice(0, 8), to: to.slice(0, 8), status: st.code === 0 && /STATUS PASS/.test(st.out) ? 'PASS' : 'FAIL',
    downMs: runs.reduce((a, [x, y]) => a + y - x, 0), windowMs: runs.length ? runs.at(-1)[1] - runs[0][0] : 0, gaps: runs.length, firstNewMs: firstNew - t0, newPidSeenMs: pidAt - t0,
    oldAnswersAfterGap: oldAfterGap.length, oldCaddyLastMs: Math.max(0, ...take.filter((s) => s.kind === 'caddy' && s.build === oldB && ok(s)).map((s) => s.t - t0)), oldReturnMs: oldAfterGap.length ? oldAfterGap.at(-1).t - oldAfterGap[0].t : 0,
    oldAfterFirstNew: take.filter((s) => s.build === oldB && s.t > firstNew).length, oldAfterAccepted: take.filter((s) => s.build === oldB && s.t > accepted).length,
    oldWrites200AfterGap: w200.filter((s) => s.build === oldB && s.t > gapAt).length, writes200: w200.length, writes200NotInDb: w200.filter((s) => !inDb.has(s.email)).length,
    writesInDbWithout200: writes.filter((s) => !ok(s) && inDb.has(s.email)).length, workersNew: workers.size, workerPids: new Set(workers.values()).size,
    reforksAnnounced: log.split('restarting in').length - 1, starts: log.split('primary ').length - 1,
    caddyWindowMs: cr.length ? cr.at(-1)[1] - cr[0][0] : 0, caddyCodes: [...new Set(caddy.filter((s) => !ok(s)).map((s) => s.status || s.err))].join('/'),
  };
  if (row.status !== 'PASS') console.log(st.out);
  rows.push(row); console.log(JSON.stringify(row));
}
const sysAsync = () => new Promise((done) => spawn('systemctl', ['--user', 'restart', UNIT], { stdio: 'inherit' }).on('close', done));
const ready = async () => { for (let i = 0; i < 300; i += 1) { const c = await new Promise((d) => http.get({ host: '127.0.0.1', port: 3960, path: '/api/health', agent: false }, (r) => { r.resume(); d(r.statusCode); }).on('error', () => d(0))); if (c === 200) return; await sleep(200); } throw new Error('unit not ready'); };
async function start(a, b) {
  sys('stop', UNIT); sys('reset-failed', UNIT); supervisor(A, a); supervisor(B, b);
  const r = spawnSync('systemd-run', ['--user', `--unit=${UNIT}`, '-p', 'Restart=always', '-p', 'RestartSec=5', '-p', 'KillMode=mixed', '-p', 'StartLimitIntervalSec=120', '-p', 'StartLimitBurst=5',
    '-p', `WorkingDirectory=${ROOT}/current`, '-p', `EnvironmentFile=${W}/app.env`, '-p', 'UnsetEnvironment=AFLDB_OWNER_DATABASE_URL', '-p', `StandardOutput=append:${LOG}`, '-p', `StandardError=append:${LOG}`,
    process.execPath, 'deploy/server-cluster.mjs'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr); lastRestart = Date.now(); await ready();
  console.log(`# ${a}/${b} started; ${sys('show', UNIT, '-p', 'Restart', '-p', 'KillMode', '-p', 'RestartUSec', '-p', 'StartLimitBurst').stdout.trim().replace(/\n/g, ' ')}`);
}
let rc = 0; let caddy;
try {
  await sql`INSERT INTO site_settings (key, value) VALUES ('early_access.open', 'true'::jsonb) ON CONFLICT (key) DO UPDATE SET value = 'true'::jsonb`;
  writeFileSync(`${W}/host-state.json`, JSON.stringify({ aptActive: [], aptProcesses: [], nextAptUpgradeMs: Date.now() + 20 * 3_600_000, rebootRequired: { present: false, pkgs: [] }, needrestartHold: { afldb: true, postgresql: true }, units: {} }));
  if (!existsSync(`${ROOT}/current`)) symlinkSync(`releases/${A}`, `${ROOT}/current`);
  const fd = openSync(`${W}/caddy.log`, 'a'); caddy = spawn('caddy', ['run', '--config', `${W}/Caddyfile`, '--adapter', 'caddyfile'], { stdio: ['ignore', fd, fd], env: { ...process.env, XDG_DATA_HOME: `${W}/caddy`, XDG_CONFIG_HOME: `${W}/caddy` } });
  const quick = process.argv[2] === 'quick';
  const plan = process.argv[2] === 'final' ? [['old', 'old', 2, 2], ['mid', 'mid', 2, 2], ['old', 'new', 4, 0], ['new', 'new', 12, 4]] : quick ? [['old', 'old', 1, 0], ['new', 'new', 1, 1]] : [['old', 'old', 5, 3], ['old', 'new', 6, 0], ['new', 'new', 12, 4]];
  for (const [a, b, kills, sc] of plan) {
    polling = false; await start(a, b); await sleep(200); polling = true; samples = []; void pollLoop();
    for (let i = 0; i < kills + sc; i += 1) {
      const back = readlinkSync(`${ROOT}/current`).slice(9) === B; // B -> A runs through `rollback`, A -> B through `promote`
      await restart(`${a}/${b}`, i < kills ? 'kill' : 'systemctl', back ? 'rollback' : 'promote');
    }
    polling = false; await sleep(300);
  }
} catch (e) { rc = 1; console.error('REHEARSAL FAILED', e); }
polling = false; sys('stop', UNIT); caddy?.kill('SIGTERM'); await sql.end();
writeFileSync(`${W}/rows-${process.argv[2] ?? 'full'}.json`, rows.map((r) => JSON.stringify(r)).join('\n') + '\n'); console.log(`REHEARSAL rc=${rc} restarts=${rows.length}`); process.exit(rc);
