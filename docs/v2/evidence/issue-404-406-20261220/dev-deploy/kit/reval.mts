// ISSUE-404 S8: attended cross-worker ISR refresh through the existing loopback fan-out (AFLDB-ISSUE-134/376), as
// tools/maintenance/revalidate-season.ts does, plus up to 6 canonical /players/<slug>-<id> paths per call (the route's own limit).
// The URL and secret come from the live .env (names AFLDB_REVALIDATE_URL / AFLDB_REVALIDATE_SECRET only), never argv; nothing is printed but counts.
// usage (from the workspace clone): node --import tsx <kit>/reval.ts <live .env> <season> <path> [<path> ...]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const cwd = process.cwd();
const lib = await import(join(cwd, 'src/lib/acquisition/season-revalidation.ts'));
const [envFile, seasonRaw, ...paths] = process.argv.slice(2);
const names = new Set([lib.REVALIDATE_URL_ENV, lib.REVALIDATE_SECRET_ENV]);
const env: Record<string, string> = {};
for (const line of readFileSync(envFile, 'utf8').split('\n')) {
  const t = line.trim(); if (!t || t.startsWith('#') || !t.includes('=')) continue;
  const i = t.indexOf('='); const k = t.slice(0, i).trim(); let v = t.slice(i + 1).trim();
  if (/^["'].*["']$/.test(v)) v = v.slice(1, -1);
  if (names.has(k)) env[k] = v;
}
const config = lib.readRevalidateConfig(env);
if (!config) { console.log('NOT CONFIGURED: AFLDB_REVALIDATE_URL / AFLDB_REVALIDATE_SECRET absent; nothing posted'); process.exit(2); }
const season = Number(seasonRaw);
if (!lib.isPlausibleSeason(season) || paths.length > lib.MAX_REVALIDATE_PLAYER_PATHS || !paths.every(lib.isRevalidatablePlayerPath)) { console.log('usage error'); process.exit(2); }
const outcome = await lib.revalidateSeason(config, season, lib.postRevalidate, paths);
console.log(`${outcome.ok ? 'REVALIDATED' : 'INCOMPLETE'} season ${season} + ${paths.length} player path(s): workers reached ${outcome.workersReached.join(',')} of ${outcome.workerCount} in ${outcome.attempts} request(s)${outcome.failures.length ? '; failures ' + outcome.failures.slice(0, 3).join('; ') : ''}`);
process.exit(outcome.ok ? 0 : 1);
