import { createHmac } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import type { FullConfig } from '@playwright/test';
import postgres from 'postgres';

import {
  COUNT_ORACLES,
  COUNTS,
  E2E_SEED_SETTINGS,
  FIXTURES_ENV,
  MATCHES,
  PLAYERS,
  type CountKey,
  type MatchKey,
  type PlayerKey,
  type ResolvedFixtures,
} from './fixtures';
import { parseLane, seededDatabaseName, type E2eLane } from './lane';
import { storageStatePath } from './state';

/**
 * Resolves the run's fixtures once (tests/e2e/support/fixtures.ts) and writes the lane's browser state: analytics
 * consent declined (the banner is a fixed overlay a returning reader has already answered), plus, in the DEV smoke
 * lane, a short-lived beta claim. Fails loudly rather than letting tests run against unresolved fixtures.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const lane = parseLane(String(config.metadata?.lane ?? ''));
  const baseURL = String(config.projects[0]?.use?.baseURL ?? '');
  if (!baseURL) throw new Error('The E2E config has no baseURL.');

  const cookies: { name: string; value: string; url: string }[] = [
    { name: 'afldb_consent', value: 'declined', url: baseURL },
  ];
  if (lane === 'dev-smoke') {
    const beta = betaClaimFromEnvFile(process.env.AFLDB_E2E_BETA_ENV_FILE);
    if (beta) cookies.push({ name: 'afldb_beta', value: beta, url: baseURL });
  }
  writeStorageState(storageStatePath(lane), cookies, baseURL);

  const resolved = lane === 'seeded'
    ? await resolveFromDatabase()
    : await resolveFromApi(lane, baseURL, cookies);
  process.env[FIXTURES_ENV] = JSON.stringify(resolved);
  console.log(`[e2e] lane ${lane} at ${baseURL}: ${describe(resolved)}`);
}

function describe(r: ResolvedFixtures): string {
  const players = Object.entries(r.players).map(([k, v]) => `${k}=${v!.path}`).join(' ');
  return `${players} matches=${JSON.stringify(r.matches)} counts=${JSON.stringify(r.counts)} in-progress=${r.inProgressSeason}`;
}

/* -------------------------------------------------------------------------------------------- seeded lane */

async function resolveFromDatabase(): Promise<ResolvedFixtures> {
  const dsn = process.env.AFLDB_TEST_DATABASE_URL;
  const name = seededDatabaseName(dsn);
  // Read-only session: the resolver can never write the database the server under test reads.
  const sql = postgres(dsn!, { max: 1, onnotice: () => {}, connection: { default_transaction_read_only: true } });
  try {
    const players: ResolvedFixtures['players'] = {};
    for (const key of Object.keys(PLAYERS) as PlayerKey[]) {
      const { name: displayName, debutSeason } = PLAYERS[key];
      const rows = await sql<{ id: number; slug: string }[]>`
        SELECT p.id, p.slug FROM players p JOIN player_career_stats c ON c.player_id = p.id
         WHERE p.display_name = ${displayName} AND c.debut_season = ${debutSeason}`;
      if (rows.length !== 1) {
        throw new Error(`Seeded fixture ${displayName} (debut ${debutSeason}) matched ${rows.length} players in ${name}; expected 1.`);
      }
      players[key] = { id: rows[0].id, slug: rows[0].slug, path: `/players/${rows[0].slug}-${rows[0].id}` };
    }

    const matches: ResolvedFixtures['matches'] = {};
    for (const key of Object.keys(MATCHES) as MatchKey[]) {
      const { date, home, away } = MATCHES[key];
      const rows = await sql<{ id: number }[]>`
        SELECT m.id FROM matches m
          JOIN clubs h ON h.id = m.home_club_id JOIN clubs a ON a.id = m.away_club_id
         WHERE m.match_date = ${date}::date AND h.slug = ${home} AND a.slug = ${away}`;
      if (rows.length !== 1) throw new Error(`Seeded fixture match ${key} matched ${rows.length} rows in ${name}; expected 1.`);
      matches[key] = rows[0].id;
    }

    const counts: ResolvedFixtures['counts'] = {};
    for (const key of Object.keys(COUNTS) as CountKey[]) {
      const [row] = await sql.unsafe<{ n: number }[]>(COUNT_ORACLES[key]);
      counts[key] = row.n;
    }

    const [season] = await sql<{ year: number | null }[]>`
      SELECT max(year)::int AS year FROM seasons WHERE status = 'in_progress' AND league = 'AFL'`;

    const seeded = await sql<{ key: string; value: unknown }[]>`
      SELECT key, value FROM site_settings WHERE key = ANY(${Object.keys(E2E_SEED_SETTINGS)})`;
    for (const [key, want] of Object.entries(E2E_SEED_SETTINGS)) {
      const got = seeded.find((row) => row.key === key)?.value;
      const value = typeof got === 'string' ? safeJson(got) : got;
      if (JSON.stringify(value) !== JSON.stringify(want)) {
        throw new Error(
          `The E2E seed is missing from ${name}: site setting ${key} is ${JSON.stringify(value)}, expected ${JSON.stringify(want)}. `
          + 'Run `npm run e2e:seed` on this copy BEFORE building and starting the server (docs/testing.md section 10).',
        );
      }
    }

    return { lane: 'seeded', players, matches, counts, inProgressSeason: season?.year ?? null };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

function safeJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return text; }
}

/* -------------------------------------------------------------------------- dev-smoke and prod-parity lanes */

async function resolveFromApi(
  lane: E2eLane,
  baseURL: string,
  cookies: { name: string; value: string }[],
): Promise<ResolvedFixtures> {
  const cookie = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const players: ResolvedFixtures['players'] = {};
  for (const key of Object.keys(PLAYERS) as PlayerKey[]) {
    const { name, debutSeason } = PLAYERS[key];
    const url = new URL('/api/search/autocomplete', baseURL);
    url.searchParams.set('q', name);
    url.searchParams.set('scope', 'players');
    const response = await fetch(url, { headers: { cookie }, redirect: 'manual' });
    if (response.status !== 200) {
      throw new Error(`Resolving ${name} through ${url.pathname} answered ${response.status} (a beta gate without a claim redirects).`);
    }
    const body = await response.json() as { results: { id: number; slug: string; title: string; subtitle: string | null }[] };
    const hits = body.results.filter((r) => r.title === name && (r.subtitle ?? '').includes(` · ${debutSeason}–`));
    if (hits.length !== 1) throw new Error(`${name} (debut ${debutSeason}) matched ${hits.length} autocomplete results; expected 1.`);
    players[key] = { id: hits[0].id, slug: hits[0].slug, path: `/players/${hits[0].slug}-${hits[0].id}` };
  }
  // Matches, counts and the in-progress season need the database; tests that use them are @seeded-only, and
  // the parity lane asserts the pinned production values directly (production-parity.spec.ts).
  return { lane, players, matches: {}, counts: {}, inProgressSeason: null };
}

/* ---------------------------------------------------------------------------------------- browser state */

function writeStorageState(path: string, cookies: { name: string; value: string; url: string }[], baseURL: string) {
  const host = new URL(baseURL);
  const state = {
    cookies: cookies.map((c) => ({
      name: c.name,
      value: c.value,
      domain: host.hostname,
      path: '/',
      expires: Math.floor(Date.now() / 1000) + 4 * 3600,
      httpOnly: c.name !== 'afldb_consent',
      secure: host.protocol === 'https:',
      sameSite: 'Lax' as const,
    })),
    origins: [],
  };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(state), { mode: 0o600 });
  chmodSync(path, 0o600);
}

/**
 * A beta claim in the format src/lib/auth/tokens.ts signs and the middleware verifies (the same construction as
 * deploy/release.mjs smokeClaimCookie), valid for 4 hours. The secret is read in-process from the named env file
 * (for DEV, the service's own), never printed, never passed in argv. No file: no claim (a gate-off DEV).
 */
export function betaClaimFromEnvFile(path: string | undefined, nowSeconds = Math.floor(Date.now() / 1000)): string | null {
  if (!path) return null;
  const env: Record<string, string> = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  const secret = env.AFLDB_SESSION_SECRET;
  if (!secret) throw new Error(`${path} has no AFLDB_SESSION_SECRET; cannot mint the DEV smoke beta claim.`);
  const epoch = env.AFLDB_BETA_EPOCH ? Number(env.AFLDB_BETA_EPOCH) : 1;
  if (!Number.isInteger(epoch)) throw new Error(`${path} has a non-integer AFLDB_BETA_EPOCH.`);
  const payload = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'e2e-dev-smoke', exp: nowSeconds + 4 * 3600, epoch }));
  const mac = createHmac('sha256', secret).update(payload).digest();
  return `${payload.toString('base64url')}.${mac.toString('base64url')}`;
}
