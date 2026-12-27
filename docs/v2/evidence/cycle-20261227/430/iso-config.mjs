// AFLDB-ISSUE-430, cycle c1227: turns an adapted Caddyfile of this repository into an isolated one: loopback listener, no certificates, own
// admin port, upstream and log folder. The production site block then answers for 127.0.0.1. Logging is not touched.
//   node iso-config.mjs <adapted.json> <out.json> <listen port> <admin port> <upstream port> <log folder>
import { readFileSync, writeFileSync } from 'node:fs';
const [a, b, listen, admin, upstream, logs] = process.argv.slice(2);
const text = readFileSync(a, 'utf8').replaceAll('/var/log/caddy/', `${logs}/`).replaceAll('"127.0.0.1:3100"', `"127.0.0.1:${upstream}"`)
  .replaceAll('"beta.afldb.com"', '"127.0.0.1"').replaceAll('"www.afldb.com"', '"www.example.invalid"').replaceAll('"afldb.com"', '"apex.example.invalid"');
const config = JSON.parse(text);
const servers = Object.values(config.apps.http.servers);
if (servers.length !== 1) throw new Error('expected one server');
Object.assign(servers[0], { listen: [`127.0.0.1:${listen}`], automatic_https: { disable: true } });
if (/"(?:[a-z.]*\.)?afldb\.com"/.test(JSON.stringify(config))) throw new Error('a real host name is left');
writeFileSync(b, JSON.stringify({ ...config, admin: { listen: `127.0.0.1:${admin}`, config: { persist: false } } }));
