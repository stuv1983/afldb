// crawl367.mjs <base> <urls.json> <outdir> <prerender-manifest>: fetches each URL once, always regenerated, one body file each.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const [base, urls, out, manifest] = process.argv.slice(2);
const id = JSON.parse(readFileSync(manifest, 'utf8')).preview.previewModeId;
const list = JSON.parse(readFileSync(urls, 'utf8')); mkdirSync(out, { recursive: true });
const index = {}; let n = 0; const count = {};
async function one(u) {
  let r, body, tries = 0;
  do { if (tries) await new Promise((f) => setTimeout(f, 1500 * tries));
    r = await fetch(base + u, { redirect: 'manual', headers: { 'x-prerender-revalidate': id, 'user-agent': 'issue-367-look' }, signal: AbortSignal.timeout(90000) }); body = await r.text();
  } while ((r.status >= 500 || r.status === 429) && ++tries < 4);
  const h = createHash('md5').update(u).digest('hex').slice(0, 12); writeFileSync(`${out}/${h}`, body);
  if (r.status === 200 && body.includes('Too many searches')) count.limited = (count.limited ?? 0) + 1; // a refused search proves nothing
  index[u] = { h, status: r.status, loc: r.headers.get('location'), cache: r.headers.get('x-nextjs-cache'), len: body.length }; count[r.status] = (count[r.status] ?? 0) + 1; n++;
}
// PACE_MS: one request at a time with this pause, to stay below the application's search limit (30 a minute)
const pace = Number(process.env.PACE_MS ?? 0);
const it = list[Symbol.iterator](); await Promise.all(Array.from({ length: pace ? 1 : 4 }, async () => { for (const u of it) { if (pace) await new Promise((f) => setTimeout(f, pace)); await one(u).catch((e) => { index[u] = { error: String(e) }; count.error = (count.error ?? 0) + 1; }); } }));
writeFileSync(`${out}/index.json`, JSON.stringify(index)); console.log(out, 'done', n, 'of', list.length, JSON.stringify(count));
