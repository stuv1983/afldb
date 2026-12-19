// deploy | toggleable TCP proxy to PostgreSQL for fault injection
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
'use strict';
// Shared-fixes run, S1 (ISSUE-399 investigation): a loopback TCP proxy between a build server and PostgreSQL that can be switched, at any moment, between
//   forward  every connection is piped to the real PostgreSQL host:port (taken in memory from DATABASE_URL in the workspace .env; never printed, never in argv)
//   refuse   every NEW connection is destroyed on accept AND every open forwarded connection is destroyed at the moment of the switch
// so a server whose three DSNs are rewritten to this proxy fails its database reads exactly like a database outage, and recovers when the mode returns to forward.
// Control: a one-word file (forward | refuse) polled every 50 ms; `echo refuse > <control>` switches. Counters go to <control>.stats.json every 250 ms
// (accepted, refused, forwarded, destroyedOpen, mode, lastChangeAt). Nothing is written to any database; the proxy forwards bytes only.
// The proxy listens on 127.0.0.1:<port> with <port> in 3890-3899, one listener per distinct host:port among DATABASE_URL, AFLDB_AUTH_DATABASE_URL and
// AFLDB_IMPORT_DATABASE_URL (ports <port>, <port>-1, ... in first-seen order; DEV uses two: app+auth share one, import another).
// Usage: node fault-proxy.cjs <workspace-repo> <listen-port> <control-file>      (start the control file as `forward` if it does not exist)
//        node fault-proxy.cjs --self-test                                       (a local echo target; checks forward, refuse, destroy-open, forward again)
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const MODES = new Set(['forward', 'refuse']);

function startProxy({ listeners, control }) {
  const stats = { mode: 'forward', accepted: 0, refused: 0, forwarded: 0, destroyedOpen: 0, lastChangeAt: new Date().toISOString() };
  const open = new Set();
  const readMode = () => { try { const m = fs.readFileSync(control, 'utf8').trim(); return MODES.has(m) ? m : null; } catch { return null; } };
  if (!fs.existsSync(control)) fs.writeFileSync(control, 'forward\n');
  stats.mode = readMode() || 'forward';
  const writeStats = () => { try { fs.writeFileSync(`${control}.stats.json`, JSON.stringify({ ...stats, open: open.size, at: new Date().toISOString() })); } catch { /* ignore */ } };
  const mk = (target) => net.createServer((client) => {
    stats.accepted += 1;
    if (stats.mode === 'refuse') { stats.refused += 1; client.destroy(); return; }
    const upstream = net.connect({ host: target.host, port: target.port });
    const pair = { client, upstream };
    open.add(pair);
    stats.forwarded += 1;
    const drop = () => { open.delete(pair); client.destroy(); upstream.destroy(); };
    client.on('error', drop); upstream.on('error', drop); client.on('close', drop); upstream.on('close', drop);
    client.pipe(upstream); upstream.pipe(client);
  });
  const servers = listeners.map((l) => mk(l.target));
  const timer = setInterval(() => {
    const m = readMode();
    if (m && m !== stats.mode) {
      stats.mode = m; stats.lastChangeAt = new Date().toISOString();
      if (m === 'refuse') for (const p of [...open]) { stats.destroyedOpen += 1; p.client.destroy(); p.upstream.destroy(); open.delete(p); }
    }
  }, 50);
  const statTimer = setInterval(writeStats, 250);
  return Promise.all(servers.map((sv, i) => new Promise((r) => sv.listen(listeners[i].listenPort, '127.0.0.1', r)))).then(() => ({ servers, stats, close: () => { clearInterval(timer); clearInterval(statTimer); for (const p of open) { p.client.destroy(); p.upstream.destroy(); } servers.forEach((sv) => sv.close()); } }));
}

module.exports = { startProxy };

async function selfTest() {
  const assert = require('node:assert/strict');
  const os = require('node:os');
  const echo = net.createServer((s) => s.pipe(s));
  await new Promise((r) => echo.listen(0, '127.0.0.1', r));
  const control = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sf-proxy-')), 'mode');
  const px = await startProxy({ listeners: [{ target: { host: '127.0.0.1', port: echo.address().port }, listenPort: 0 }], control });
  const port = px.servers[0].address().port;
  const roundTrip = () => new Promise((resolve) => {
    const c = net.connect({ host: '127.0.0.1', port });
    let got = ''; c.on('data', (d) => { got += d; if (got === 'ping') { c.destroy(); resolve('ok'); } });
    c.on('error', () => resolve('error')); c.on('close', () => resolve(got === 'ping' ? 'ok' : 'closed'));
    c.on('connect', () => c.write('ping'));
  });
  assert.equal(await roundTrip(), 'ok', 'forward');
  const held = net.connect({ host: '127.0.0.1', port }); await new Promise((r) => held.on('connect', r));
  let heldClosed = false; held.on('close', () => { heldClosed = true; }); held.on('error', () => {});
  fs.writeFileSync(control, 'refuse\n'); await new Promise((r) => setTimeout(r, 200));
  assert.equal(heldClosed, true, 'the open forwarded connection is destroyed on refuse');
  assert.notEqual(await roundTrip(), 'ok', 'a new connection is refused');
  fs.writeFileSync(control, 'forward\n'); await new Promise((r) => setTimeout(r, 200));
  assert.equal(await roundTrip(), 'ok', 'forward again');
  assert.ok(px.stats.destroyedOpen >= 1 && px.stats.refused >= 1);
  px.close(); echo.close();
  console.log('fault-proxy self-test: PASS (forward, destroy-open on refuse, refuse new, forward again)');
}

if (require.main === module) {
  if (process.argv[2] === '--self-test') selfTest().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
  else {
    const [repo, portArg, control] = process.argv.slice(2);
    const port = Number(portArg);
    if (!repo || !(port >= 3890 && port <= 3899) || !control) { console.error('usage: node fault-proxy.cjs <workspace-repo> <listen-port 3890-3899> <control-file>'); process.exit(4); }
    const { readEnv, dsnGroups } = require('./lib-telemetry.cjs');
    const env = readEnv(path.join(repo, '.env'));
    // one listener per distinct host:port among the three DSNs, on <port>, <port>-1 ... (the same mapping fault-server.cjs uses to rewrite the DSNs)
    const groups = dsnGroups(env);
    const listeners = groups.map((g, i) => ({ target: { host: g.host, port: g.port }, listenPort: port - i }));
    if (listeners.some((l) => l.listenPort < 3890)) { console.error('REFUSE: not enough loopback ports'); process.exit(4); }
    startProxy({ listeners, control }).then(() => {
      console.log(`fault-proxy listening on 127.0.0.1 ports ${listeners.map((l) => l.listenPort).join(',')} control=${control} (targets not printed)`);
    });
    process.on('SIGTERM', () => process.exit(0));
  }
}
