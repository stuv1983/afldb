// deploy | starts a loopback build server optionally behind the fault proxy
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S1: start or stop ONE single-process standalone server of a disposable workspace on 127.0.0.1:<3890-3899>.
//   start <workspace> <port> [--proxy-port <p>]   reads <workspace>/repo/.env in node and passes it to the child IN THE ENVIRONMENT (never argv, so no DSN shows in `ps`).
//                                                 With --proxy-port the host:port of DATABASE_URL, AFLDB_AUTH_DATABASE_URL and AFLDB_IMPORT_DATABASE_URL is rewritten to
//                                                 127.0.0.1:<p> (user, password, database and query kept), so fault-proxy.cjs sits between the server and PostgreSQL.
//   stop  <workspace> <port>                      SIGTERM to the recorded process group (only if its cwd is inside the workspace), then straggler check on the port.
// One process: AFLDB_WORKERS=1, AFLDB_POOL_MAX=3 (explicit values win over .env). AFLDB_NL_RUN_TAG is REMOVED from the child environment (no /search row could be tagged)
// and nothing in this kit loads /search?q=. Ports 3100 and 8090 are refused by name; ports outside 3890-3899 are refused.
// Files: <workspace>/sf/server-<port>.pid and server-<port>.txt (the log, kept as .txt).
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn, execFileSync } = require('node:child_process');
const { readEnv, dsnGroups } = require('./lib-telemetry.cjs');

const [cmd, ws, portArg, ...rest] = process.argv.slice(2);
const port = Number(portArg);
if (!['start', 'stop'].includes(cmd) || !ws || !(port >= 3890 && port <= 3899) || !/^\/mnt\/ssd\/afldb-shared-fixes-/.test(ws)) {
  console.error('usage: node fault-server.cjs start|stop <workspace /mnt/ssd/afldb-shared-fixes-*> <port 3890-3899> [--proxy-port <p>]'); process.exit(4);
}
const sfDir = path.join(ws, 'sf');
const pidFile = path.join(sfDir, `server-${port}.pid`);
const listener = () => { try { return execFileSync('ss', ['-ltnpH', `sport = :${port}`], { encoding: 'utf8' }).trim(); } catch { return ''; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (p) => new Promise((resolve) => { const r = http.get({ host: '127.0.0.1', port, path: p, timeout: 3000 }, (res) => { res.resume(); resolve(res.statusCode); }); r.on('error', () => resolve(0)); r.on('timeout', () => { r.destroy(); resolve(0); }); });

async function start() {
  if (listener()) { console.error(`REFUSE: port ${port} in use`); process.exit(4); }
  const standalone = path.join(ws, 'repo', '.next', 'standalone');
  if (!fs.existsSync(path.join(standalone, 'server.js'))) { console.error(`REFUSE: no standalone build in ${ws}`); process.exit(4); }
  const pi = rest.indexOf('--proxy-port');
  const proxyPort = pi >= 0 ? Number(rest[pi + 1]) : null;
  if (proxyPort !== null && !(proxyPort >= 3890 && proxyPort <= 3899 && proxyPort !== port)) { console.error('REFUSE: bad --proxy-port'); process.exit(4); }
  const env = { ...readEnv(path.join(ws, 'repo', '.env')) };
  delete env.AFLDB_NL_RUN_TAG;
  let rewritten = 0;
  if (proxyPort !== null) {
    // the same mapping as fault-proxy.cjs: the first distinct host:port -> <p>, the second -> <p>-1
    dsnGroups(env).forEach((g, i) => {
      for (const k of g.keys) { const u = new URL(env[k]); u.hostname = '127.0.0.1'; u.port = String(proxyPort - i); env[k] = u.toString(); rewritten += 1; }
    });
  }
  const childEnv = { PATH: process.env.PATH, HOME: process.env.HOME, ...env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(port), AFLDB_WORKERS: '1', AFLDB_POOL_MAX: '3', NEXT_TELEMETRY_DISABLED: '1' };
  fs.mkdirSync(sfDir, { recursive: true });
  const out = fs.openSync(path.join(sfDir, `server-${port}.txt`), 'a', 0o600);
  const child = spawn(process.execPath, ['server.js'], { cwd: standalone, env: childEnv, detached: true, stdio: ['ignore', out, out] });
  child.unref();
  fs.writeFileSync(pidFile, `${child.pid}\n`);
  let code = 0;
  for (let i = 0; i < 120 && code !== 200; i += 1) { code = await get('/beta'); if (code !== 200) await sleep(1000); }
  console.log(`server ${child.pid} port ${port} proxied=${proxyPort !== null ? `yes (${rewritten} DSNs rewritten to 127.0.0.1:${proxyPort})` : 'no'} /beta status ${code}`);
  console.log(`listener: ${listener()}`);
  if (code !== 200) process.exit(1);
}

async function stop() {
  if (fs.existsSync(pidFile)) {
    const p = Number(fs.readFileSync(pidFile, 'utf8').trim());
    let cwd = ''; try { cwd = fs.readlinkSync(`/proc/${p}/cwd`); } catch { /* gone */ }
    if (cwd.startsWith(ws)) { try { process.kill(-p, 'SIGTERM'); } catch { try { process.kill(p, 'SIGTERM'); } catch { /* gone */ } } console.log(`stopped group ${p} (${cwd})`); }
    else console.log(`NOT stopping ${p} (cwd ${cwd || 'gone'})`);
  }
  await sleep(2500);
  for (const m of listener().matchAll(/pid=(\d+)/g)) {
    const p = Number(m[1]); let cwd = ''; try { cwd = fs.readlinkSync(`/proc/${p}/cwd`); } catch { /* gone */ }
    if (cwd.startsWith(ws)) { process.kill(p, 'SIGTERM'); console.log(`stopped straggler ${p} (${cwd})`); } else console.log(`NOT stopping ${p} (${cwd})`);
  }
  await sleep(500);
  try { fs.unlinkSync(pidFile); } catch { /* none */ }
  console.log(`listener after: ${listener() || '(none)'}`);
}

(cmd === 'start' ? start() : stop()).catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
