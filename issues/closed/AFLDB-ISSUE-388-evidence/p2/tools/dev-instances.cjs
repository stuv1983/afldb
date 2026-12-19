// deploy | ISSUE-388 P2 DEV read-only lookup of named route instances for captures
'use strict';
// ISSUE-388 P2 (10 Dec 2026; R6-388-14, I-15): READ-ONLY lookup on afldb_dev in a READ ONLY transaction that asserts
// current_database() = 'afldb_dev'. Prints JSON only; never a DSN or a secret.
//   node dev-instances.cjs <repo-with-.env>
// Reports: Martin Leslie (board subject) slug and 1986 pick; jack-dyer-6244; /draft/1986 unlinked selections; the first
// Brisbane Lions draft year; the clubs rows of the five lineage cases (R6-388-07); cold player slugs outside the
// prebuilt 500 (players.ts listMostViewedPlayers ordering), excluding the P1b/DEV-deploy slugs.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const [repo] = process.argv.slice(2);
const postgres = createRequire(path.join(repo, 'package.json'))('postgres');

function readEnv(file) {
  const env = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    let v = t.slice(i + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    env[t.slice(0, i).trim()] = v;
  }
  return env;
}

const LINEAGE_SLUGS = [
  'brisbane-bears', 'brisbane-lions', 'brisbane', 'fitzroy', 'footscray', 'western-bulldogs',
  'south-melbourne', 'sydney', 'sydney-swans', 'north-melbourne', 'kangaroos', 'university',
];
const USED = ['alan-ruthven-174', 'david-mcmahon-3538'];

async function main() {
  const env = readEnv(path.join(repo, '.env'));
  const sql = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const out = await sql.begin('read only', async (tx) => {
      const [{ db }] = await tx`SELECT current_database() AS db`;
      if (db !== 'afldb_dev') throw new Error(`refuse: database is ${db}`);
      const leslie = await tx`
        SELECT p.id, p.slug, p.slug || '-' || p.id AS route_slug, dp.draft_year, dp.draft_type, dp.pick_number, c.slug AS club_slug
          FROM players p LEFT JOIN draft_picks dp ON dp.player_id = p.id LEFT JOIN clubs c ON c.id = dp.club_id
         WHERE p.display_name ILIKE 'Martin Leslie' ORDER BY p.id`;
      const dyer = await tx`SELECT p.id, p.slug FROM players p WHERE p.id = 6244`;
      const d1986 = await tx`
        SELECT count(*)::int AS picks, count(*) FILTER (WHERE dp.player_id IS NULL)::int AS unlinked,
               count(*) FILTER (WHERE dp.club_id IS NULL)::int AS no_club
          FROM draft_picks dp WHERE dp.draft_year = 1986`;
      const clubs = await tx`
        SELECT c.id, c.slug, c.name, c.first_season, c.last_season, c.current_identity_id, ci.slug AS current_slug,
               c.succession::text AS succession
          FROM clubs c JOIN clubs ci ON ci.id = c.current_identity_id
         WHERE c.slug IN ${tx(LINEAGE_SLUGS)} OR c.name ILIKE ANY (ARRAY['%Brisbane%','%Kangaroo%','%Footscray%','%Bulldog%','%Sydney%','%South Melbourne%','%North Melbourne%','%University%','%Fitzroy%'])
         ORDER BY c.id`;
      const rel = await tx`
        SELECT fo.slug AS from_org, r.relation::text AS relation, t.slug AS to_org, r.effective_season
          FROM club_organization_relations r
          JOIN club_organizations fo ON fo.id = r.from_organization_id
          LEFT JOIN club_organizations t ON t.id = r.to_organization_id
         ORDER BY r.effective_season, fo.slug`;
      const lions = await tx`
        SELECT min(dp.draft_year) AS first_year FROM draft_picks dp JOIN clubs c ON c.id = dp.club_id
         WHERE c.name ILIKE 'Brisbane Lions'`;
      const cold = await tx`
        WITH ranked AS (
          SELECT p.id, p.slug, row_number() OVER (ORDER BY c.games DESC, c.brownlow_votes DESC) AS rn
            FROM players p JOIN player_career_stats c ON c.player_id = p.id)
        SELECT slug || '-' || id AS route_slug, rn FROM ranked
         WHERE rn > 2000 AND (slug || '-' || id) NOT IN ${tx(USED)}
         ORDER BY rn LIMIT 12`;
      return { db, leslie, dyer, d1986, clubs, relations: rel, lionsFirstDraftYear: lions, cold };
    });
    console.log(JSON.stringify({ at: new Date().toISOString(), ...out }, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
