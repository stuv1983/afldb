'use strict';
// ISSUE-388 P1b network trace for `next build`: loaded into every Node process of the build through
// NODE_OPTIONS=--require, it appends one JSON line per outbound HTTP(S) request (host + path), per socket connect
// (host:port) and per DNS lookup to $AFLDB_NET_TRACE. It never changes behaviour and never logs headers or bodies.
const fs = require('node:fs');
const file = process.env.AFLDB_NET_TRACE;
if (file) {
  const log = (rec) => { try { fs.appendFileSync(file, JSON.stringify({ t: new Date().toISOString(), pid: process.pid, ...rec }) + '\n'); } catch { /* never interfere */ } };
  const describe = (args) => {
    try {
      const a = args[0];
      if (typeof a === 'string' || a instanceof URL) { const u = new URL(String(a)); return { host: u.host, path: u.pathname + u.search }; }
      if (a && typeof a === 'object') return { host: a.hostname || a.host || '', path: a.path || '/' };
    } catch { /* fall through */ }
    return { host: '?', path: '?' };
  };
  for (const [name, mod] of [['http', require('node:http')], ['https', require('node:https')]]) {
    for (const fn of ['request', 'get']) {
      const orig = mod[fn];
      mod[fn] = function traced(...args) { log({ kind: `${name}.${fn}`, ...describe(args) }); return orig.apply(this, args); };
    }
  }
  const net = require('node:net');
  const origConnect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function traced(...args) {
    try {
      const o = args[0];
      if (o && typeof o === 'object' && !Array.isArray(o)) log({ kind: 'connect', host: o.host || (o.path ? `unix:${o.path}` : ''), port: o.port });
      else if (Array.isArray(o) && o[0]) log({ kind: 'connect', host: o[0].host || (o[0].path ? `unix:${o[0].path}` : ''), port: o[0].port });
      else log({ kind: 'connect', host: typeof args[1] === 'string' ? args[1] : 'localhost', port: o });
    } catch { /* never interfere */ }
    return origConnect.apply(this, args);
  };
  const dns = require('node:dns');
  const origLookup = dns.lookup;
  dns.lookup = function traced(hostname, ...rest) { log({ kind: 'dns', host: hostname }); return origLookup.call(this, hostname, ...rest); };
  if (typeof globalThis.fetch === 'function') {
    const origFetch = globalThis.fetch;
    globalThis.fetch = function traced(input, init) {
      try { const u = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url); log({ kind: 'fetch', host: u.host, path: u.pathname + u.search }); } catch { /* ignore */ }
      return origFetch.call(this, input, init);
    };
  }
}
