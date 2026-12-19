'use strict';
// Summarise an `strace -f -e trace=connect,sendto,sendmmsg -s 256` log of a build: every DNS name queried (decoded
// from the query packets the resolver library sends) and every non-loopback / non-unix connect target, with counts.
// Usage: node strace-sum.cjs <strace.log>
const fs = require('node:fs');
const lines = fs.readFileSync(process.argv[2], 'utf8').split('\n');
const names = {}; const targets = {}; const pids = new Set(); let connects = 0; let loopbackConnects = 0; let unixConnects = 0;
// strace prints a C-escaped string: decode \NNN octal, \n \t \r \v \f, \xHH and \\ into bytes.
const unescape = (s) => {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\') { out.push(s.charCodeAt(i)); continue; }
    const c = s[++i];
    if (/[0-7]/.test(c)) { let o = c; while (o.length < 3 && /[0-7]/.test(s[i + 1])) o += s[++i]; out.push(parseInt(o, 8)); }
    else if (c === 'x') { out.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else out.push({ n: 10, t: 9, r: 13, v: 11, f: 12, '\\': 92, '"': 34 }[c] ?? c.charCodeAt(0));
  }
  return Buffer.from(out);
};
const qname = (buf) => { // DNS header is 12 bytes, then labels
  const parts = []; let i = 12;
  while (i < buf.length && buf[i] > 0 && buf[i] < 64) { parts.push(buf.slice(i + 1, i + 1 + buf[i]).toString('latin1')); i += buf[i] + 1; }
  return parts.join('.');
};
for (const l of lines) {
  const pid = (/^(\d+)\s/.exec(l) || [])[1]; if (pid) pids.add(pid);
  if (/\bconnect\(/.test(l)) {
    if (/sa_family=AF_UNIX/.test(l)) { unixConnects++; continue; }
    connects++;
    const port = (/sin6?_port=htons\((\d+)\)/.exec(l) || [])[1];
    const addr = (/inet_addr\("([^"]+)"\)/.exec(l) || /inet_pton\(AF_INET6, "([^"]+)"/.exec(l) || [])[1];
    if (!addr) continue;
    if (/^(127\.|::1$|::ffff:127\.)/.test(addr)) { loopbackConnects++; if (port !== '53') { const k = `${addr}:${port}`; targets[`loopback ${k}`] = (targets[`loopback ${k}`] || 0) + 1; } continue; }
    // Port 0: getaddrinfo's UDP connect for RFC 6724 address selection (no packet is sent).
    const k = port === '0' ? `${addr} (address-selection probe, port 0)` : `${addr}:${port}`; targets[k] = (targets[k] || 0) + 1;
  }
  const m = /\bsend(?:to|mmsg)\(\d+, (?:\[\{msg_hdr=\{[^"]*)?"((?:[^"\\]|\\.)*)"/.exec(l);
  if (m && /sin_port=htons\(53\)|msg_hdr|send(?:to|mmsg)\(\d+, "/.test(l)) {
    const buf = unescape(m[1]);
    if (buf.length > 12) { const n = qname(buf); if (n && /\./.test(n)) names[n] = (names[n] || 0) + 1; }
  }
}
console.log(JSON.stringify({ processesOrThreads: pids.size, inetConnects: connects, loopbackConnects, unixConnects, dnsNames: names, nonLoopbackTargets: targets }, null, 1));
