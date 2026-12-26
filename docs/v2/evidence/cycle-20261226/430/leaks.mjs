// AFLDB-ISSUE-430: searches a Caddy JSON log for the rehearsal's secret values, plain, percent-encoded (any depth) and base64.
//   node leaks.mjs <log> <first line> <journeys.json> <details file>     prints how many lines hold one; field names go to the details file
import { readFileSync, writeFileSync } from 'node:fs';
const [, , LOG, FROM, STATE, DETAILS] = process.argv;
const { secrets } = JSON.parse(readFileSync(STATE, 'utf8'));
const forms = secrets.flatMap((s) => [s, Buffer.from(s).toString('base64').replace(/=+$/, ''), Buffer.from(s).toString('base64url')]);
const views = (v) => {
  const out = [v];
  for (let i = 0; i < 4; i++) { let d; try { d = decodeURIComponent(out.at(-1)); } catch { d = out.at(-1).replace(/%([0-7][0-9a-f])/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); } if (d === out.at(-1)) break; out.push(d); }
  return out;
};
const fields = {}, names = new Set(); let lines = 0, total = 0;
const holds = (v) => views(v).some((t) => forms.some((f) => t.includes(f)));
const walk = (o, p) => {
  let hit = false;
  for (const [k, v] of Object.entries(o)) {
    const q = p ? `${p}>${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) { hit = walk(v, q) || hit; continue; }
    const text = [v].flat().map(String).join('\n');
    if (/headers>/.test(q)) names.add(`${q}${/[/]|%2f/i.test(text) ? '  (holds a /)' : ''}`);
    if (holds(text) || holds(k)) { fields[q] = (fields[q] ?? 0) + 1; hit = true; }
  }
  return hit;
};
for (const line of readFileSync(LOG, 'utf8').split('\n').slice(Number(FROM)).filter(Boolean)) { total++; if (walk(JSON.parse(line), '')) lines++; }
if (DETAILS) writeFileSync(DETAILS, `${JSON.stringify({ total, lines, fields }, null, 1)}\n${[...names].sort().join('\n')}\n`);
console.log(lines);
