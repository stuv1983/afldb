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
import { parseDesign, witnessDesign, type SiteDesign } from './design';
import { parseLane, type E2eLane } from './lane';
import { storageStatePath } from './state';
import { seededTargetName, verifySeededServer } from './target';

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

  // Which design the server renders, before anything else: a run asked for one design must not test another.
  const design = await renderedDesign(baseURL, cookies, parseDesign(process.env.AFLDB_E2E_DESIGN));

  const resolved: ResolvedFixtures = {
    ...(lane === 'seeded' ? await resolveFromDatabase() : await resolveFromApi(lane, baseURL, cookies)),
    design,
  };
  if (lane === 'seeded') {
    // The server under test must read the database the fixtures came from: resolve the players again through the
    // server's own API and refuse on any difference (a server on another copy, or DEV on the same loopback port).
    const served = await resolveFromApi(lane, baseURL, cookies);
    for (const key of Object.keys(PLAYERS) as PlayerKey[]) {
      if (served.players[key]?.id !== resolved.players[key]?.id) {
        throw new Error(
          `The server at ${baseURL} does not read the database the fixtures came from: ${PLAYERS[key].name} is `
          + `${served.players[key]?.id} there and ${resolved.players[key]?.id} in AFLDB_TEST_DATABASE_URL. `
          + 'Serve the build from the same disposable copy (docs/testing.md section 10).',
        );
      }
    }
  }
  process.env[FIXTURES_ENV] = JSON.stringify(resolved);
  console.log(`[e2e] lane ${lane} at ${baseURL}: ${describe(resolved)}`);
}

/** The design `/` is rendered in; refuses an ambiguous page, and any design other than `expected` when one is given. */
async function renderedDesign(
  baseURL: string,
  cookies: { name: string; value: string }[],
  expected: SiteDesign | null,
): Promise<SiteDesign> {
  const response = await fetch(new URL('/', baseURL), {
    headers: { cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') }, redirect: 'manual',
  });
  if (response.status !== 200) {
    throw new Error(`Reading the site design: / answered ${response.status} (a beta gate without a claim redirects).`);
  }
  return witnessDesign(await response.text(), expected, `${baseURL}/`);
}

function describe(r: ResolvedFixtures): string {
  const players = Object.entries(r.players).map(([k, v]) => `${k}=${v!.path}`).join(' ');
  return `design=${r.design} ${players} matches=${JSON.stringify(r.matches)} counts=${JSON.stringify(r.counts)} in-progress=${r.inProgressSeason} complete=${r.completeSeason ?? null}`;
}

/* -------------------------------------------------------------------------------------------- seeded lane */

async function resolveFromDatabase(): Promise<Omit<ResolvedFixtures, 'design'>> {
  // The isolated-target proof, both halves: the server under test writes this database (search logs), so it must
  // be a disposable isolated copy, exactly as for the E2E seed.
  const purpose = 'The seeded E2E lane';
  const name = seededTargetName(process.env, purpose);
  // Read-only session: the resolver can never write the database the server under test reads.
  const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, {
    max: 1, onnotice: () => {}, connection: { default_transaction_read_only: true },
  });
  try {
    await verifySeededServer(sql, name, purpose);
    const players: ResolvedFixtures['players'] = {};
    for (const key of Object.keys(PLAYERS) as PlayerKey[]) {
      const { name: displayName, debutSeason } = PLAYERS[key];
      const rows = await sql<{ id: number; slug: string }[]>`
        SELECT p.id, p.slug FROM players p JOIN player_career_stats c ON c.player_id = p.id
         WHERE p.display_name = ${displayName} AND c.debut_season = ${debutSeason}`;
      if (rows.length !== 1) {
        throw new Error(`Seeded fixture ${displayName} (debut ${debutSeason}) matched ${rows.length} players in ${name}; expected 1.`);
      }
      players[key] = resolvedPlayer(key, rows[0]);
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
      // A floor: an empty or half-built base would give 0 on both sides and pass.
      if (!(row?.n > 0)) throw new Error(`Seeded oracle ${key} (${COUNTS[key].describe}) is ${row?.n} in ${name}; expected > 0.`);
      counts[key] = row.n;
    }

    const [season] = await sql<{ year: number | null }[]>`
      SELECT max(year)::int AS year FROM seasons WHERE status = 'in_progress' AND league = 'AFL'`;
    const [complete] = await sql<{ year: number | null }[]>`
      SELECT max(year)::int AS year FROM seasons WHERE status = 'complete' AND league = 'AFL'`;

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

    return {
      lane: 'seeded', players, matches, counts,
      inProgressSeason: season?.year ?? null, completeSeason: complete?.year ?? null,
    };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/** A resolved player, refused unless its slug is the literal canonical slug in fixtures.ts. */
function resolvedPlayer(key: PlayerKey, row: { id: number; slug: string }) {
  if (row.slug !== PLAYERS[key].slug) {
    throw new Error(`Fixture ${PLAYERS[key].name} resolved to slug "${row.slug}" (id ${row.id}); expected "${PLAYERS[key].slug}".`);
  }
  return { id: row.id, slug: row.slug, path: `/players/${row.slug}-${row.id}` };
}

function safeJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return text; }
}

/* -------------------------------------------------------------------------- dev-smoke and prod-parity lanes */

async function resolveFromApi(
  lane: E2eLane,
  baseURL: string,
  cookies: { name: string; value: string }[],
): Promise<Omit<ResolvedFixtures, 'design'>> {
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
    players[key] = resolvedPlayer(key, hits[0]);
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
