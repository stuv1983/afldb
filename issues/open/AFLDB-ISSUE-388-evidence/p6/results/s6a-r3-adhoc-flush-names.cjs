// S6a R3 INFO flush class (host scratch, brief 96): names of the routes whose script-element or chunk count differed in a css-bytes run -> comma separated html names
const path = require('node:path'); const fs = require('node:fs');
const [kit, ...jsons] = process.argv.slice(2);
const { pick } = require(path.join(kit, 'routes.cjs'));
const paths = new Set(); for (const f of jsons) for (const p of JSON.parse(fs.readFileSync(f, 'utf8')).routesWithScriptOrChunkDifference) paths.add(typeof p === 'string' ? p : p.path);
const byPath = new Map(pick('all-nolog').map((r) => [r.path, r.name]));
const names = []; const missing = [];
for (const p of paths) { if (byPath.has(p)) names.push(byPath.get(p)); else missing.push(p); }
process.stdout.write(names.join(',')); if (missing.length) process.stderr.write(`UNMAPPED ${missing.join(' ')}\n`);
