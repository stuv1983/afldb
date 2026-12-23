// Read-only DEV probe: mint the beta claim in-process (never printed), find Max Gawn through autocomplete, and print
// the 2026 row of his season table (Brownlow cell title and text). Run from $V/app2 with: node --import tsx <this>
import { betaClaimFromEnvFile } from './tests/e2e/support/global-setup.ts';

const base = 'http://127.0.0.1:3100';
const claim = betaClaimFromEnvFile('/home/arm/projects/afldb/.env');
const headers = { cookie: `afldb_beta=${claim}; afldb_consent=declined` };
const ac = await (await fetch(`${base}/api/search/autocomplete?q=max%20gawn&scope=players`, { headers })).json() as { results: { id: number; slug: string; title: string; subtitle: string }[] };
for (const r of ac.results) console.log('autocomplete', r.id, r.slug, r.title, r.subtitle);
const gawn = ac.results.find((r) => r.title === 'Max Gawn')!;
const html = await (await fetch(`${base}/players/${gawn.slug}-${gawn.id}`, { headers })).text();
const rows = html.match(/<tr[^>]*>(?:(?!<\/tr>).)*?>2026<(?:(?!<\/tr>).)*<\/tr>/gs) ?? [];
for (const row of rows.slice(0, 3)) {
  const cells = [...row.matchAll(/<td([^>]*)>(.*?)<\/td>/gs)].map((m) => `${(m[1].match(/title="([^"]*)"/) ?? [])[1] ?? ''}|${m[2].replace(/<[^>]+>/g, '')}`);
  console.log('row2026', JSON.stringify(cells));
}
const season = await (await fetch(`${base}/seasons/2026`, { headers })).text();
console.log('2026 in progress notice:', /Season in progress/.test(season));
const b = await (await fetch(`${base}/brownlow/2026`, { headers, redirect: 'manual' })).status;
console.log('/brownlow/2026 status', b);
