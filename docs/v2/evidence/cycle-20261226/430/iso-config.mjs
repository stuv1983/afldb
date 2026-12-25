// AFLDB-ISSUE-430: turns the adapted JSON of a DEV Caddyfile into an isolated one: loopback listener, own admin port, own
// upstream, own log file. Nothing else changes; every replacement must match exactly once.
//   node iso-config.mjs <adapted.json> <out.json> <listen port> <admin port> <upstream port> <log file>
// With only <a.json> <b.json>: prints what differs outside `logging` (nothing = the change touches logging only).
import { readFileSync, writeFileSync } from 'node:fs';
const [a, b, listen, admin, upstream, log] = process.argv.slice(2);
const load = (p) => JSON.parse(readFileSync(p, 'utf8'));
if (!listen) {
  const strip = (c) => { const { logging, ...rest } = c; return JSON.stringify(rest); };
  console.log(strip(load(a)) === strip(load(b)) ? 'identical outside logging' : 'DIFFERENT outside logging');
  process.exit(0);
}
let text = readFileSync(a, 'utf8');
for (const [from, to] of [['":8090"', `"127.0.0.1:${listen}"`], ['"127.0.0.1:3100"', `"127.0.0.1:${upstream}"`], ['"/var/log/caddy/afldb-access.log"', JSON.stringify(log)]]) {
  if (text.split(from).length !== 2) throw new Error(`expected exactly one ${from}`);
  text = text.replace(from, to);
}
writeFileSync(b, JSON.stringify({ admin: { listen: `127.0.0.1:${admin}`, config: { persist: false } }, ...JSON.parse(text) }));
