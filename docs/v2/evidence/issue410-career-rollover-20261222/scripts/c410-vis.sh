#!/usr/bin/env bash
# AFLDB-ISSUE-410 visual evidence on a disposable copy of the seeded base: 2027 memberships inserted ONLY in that copy,
# one `next dev` per design bound to 127.0.0.1, Playwright screenshots and rendered text. Nothing else is touched.
set -u
W=/mnt/ssd/afldb-c1222-410-20261222T013014Z
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL DATABASE_URL
export AFLDB_V2_PG_ROOT=$W-pg AFLDB_V2_PG_PORT=55510 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
V=$W/visual; mkdir -p "$V"
cd "$W/src"
IR() { node --import tsx tools/v2/isolated-pg.ts "$@"; }
DB=afldb_v2_c410vis_test
IR drop-db $DB --acknowledge-destroy $DB > /dev/null 2>&1 || true
IR create-db $DB --template afldb_v2_c410base_test > "$V/db.log" 2>&1

cat > "$V/prep.sql" <<'SQL'
CREATE TEMP TABLE ref AS SELECT max(season)::int AS r FROM matches;
SELECT 'ref ' || r || ' status ' || (SELECT status FROM seasons WHERE year = r) || ' maxyear ' || (SELECT max(year) FROM seasons) FROM ref;
CREATE TEMP TABLE pick AS
WITH last_club AS (
  SELECT DISTINCT ON (s.player_id) s.player_id, s.club_id FROM player_club_season_stats s ORDER BY s.player_id, s.season DESC
), recent AS (
  SELECT c.player_id, p.slug || '-' || p.id AS slug, c.games, row_number() OVER (ORDER BY c.games DESC, c.player_id) AS n
    FROM player_career_stats c JOIN players p ON p.id = c.player_id, ref
   WHERE c.final_season = ref.r AND c.debut_season < ref.r - 5
)
SELECT 'listed' AS category, slug, player_id FROM recent WHERE n = 1
UNION ALL SELECT 'unknown', slug, player_id FROM recent WHERE n = 2
UNION ALL (SELECT 'missed-season', p.slug || '-' || p.id, p.id FROM player_career_stats c JOIN players p ON p.id = c.player_id, ref
            WHERE c.final_season = ref.r - 1 AND c.debut_season < ref.r - 8 ORDER BY c.games DESC, p.id LIMIT 1)
UNION ALL (SELECT 'historical', p.slug || '-' || p.id, p.id FROM player_career_stats c JOIN players p ON p.id = c.player_id
            WHERE c.final_season BETWEEN 1975 AND 1990 ORDER BY c.games DESC, p.id LIMIT 1)
UNION ALL (SELECT 'zero-game-listed', p.slug || '-' || p.id, p.id FROM players p
            WHERE NOT EXISTS (SELECT 1 FROM player_career_stats c WHERE c.player_id = p.id AND c.games > 0)
              AND p.slug IS NOT NULL ORDER BY p.id DESC LIMIT 1)
UNION ALL (SELECT 'zero-game-unlisted', p.slug || '-' || p.id, p.id FROM players p
            WHERE NOT EXISTS (SELECT 1 FROM player_career_stats c WHERE c.player_id = p.id AND c.games > 0)
              AND p.slug IS NOT NULL ORDER BY p.id DESC OFFSET 1 LIMIT 1);
INSERT INTO season_list_members (season, club_id, player_id, source_id, origin, note)
SELECT ref.r + 1,
       COALESCE((SELECT club_id FROM player_club_season_stats s WHERE s.player_id = pick.player_id ORDER BY season DESC LIMIT 1),
                (SELECT id FROM clubs WHERE slug = 'adelaide')),
       pick.player_id, (SELECT id FROM sources WHERE key = 'manual_admin_edit'), 'added', 'ISSUE-410 visual fixture (disposable copy)'
  FROM pick, ref WHERE pick.category IN ('listed', 'zero-game-listed');
SELECT 'members ' || count(*) FROM season_list_members;
SELECT json_object_agg(category, slug)::text AS slugs FROM pick;
SQL
cat > "$V/prep.mjs" <<'JS'
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync } from 'node:fs';
const postgres = createRequire(process.cwd() + '/')('postgres');
const sql = postgres(process.env.AFLDB_OWNER_DATABASE_URL, { max: 1, onnotice: () => {} });
const res = await sql.unsafe(readFileSync(process.argv[2], 'utf8'));
for (const r of res) if (r && r.length) console.log(JSON.stringify(r));
writeFileSync(process.argv[3], res.at(-1)[0].slugs);
await sql.end();
JS
IR run $DB -- node "$V/prep.mjs" "$V/prep.sql" "$V/slugs.json" > "$V/prep.out" 2>&1
echo "prep exit $?" >> "$V/db.log"


export AFLDB_SESSION_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d '\n')
export AFLDB_BASE_URL=http://127.0.0.1:3410 NEXT_TELEMETRY_DISABLED=1
for d in classic footy-record stats-desk club-archive; do
  export AFLDB_SITE_DESIGN=$d
  setsid bash -c "node --import tsx tools/v2/isolated-pg.ts run $DB -- node node_modules/next/dist/bin/next dev -p 3410 -H 127.0.0.1" > "$V/dev-$d.log" 2>&1 < /dev/null &
  PG=$!
  for i in $(seq 1 120); do curl -s -o /dev/null -m 5 http://127.0.0.1:3410/ && break; sleep 2; done
  node "$W/capture.mjs" $d "$V/slugs.json" "$V/shots" http://127.0.0.1:3410 > "$V/capture-$d.out" 2>&1
  echo "capture $d exit $?" >> "$V/db.log"
  kill -TERM -- -$PG 2>/dev/null; sleep 3; kill -KILL -- -$PG 2>/dev/null
  for i in $(seq 1 20); do ss -ltn | grep -q ':3410 ' || break; sleep 1; done
done
IR drop-db $DB --acknowledge-destroy $DB >> "$V/db.log" 2>&1
echo "VIS DONE $(date -u +%FT%TZ)" >> "$V/db.log"
