. /mnt/ssd/afldb-cycle-20261227/439/bin/env.sh
cd $W/new; cat > cmp439.mjs <<'J'
import postgres from 'postgres';
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL);
const q = async (l, s) => console.log(l, JSON.stringify((await sql.unsafe(s))[0]));
await q('persons', "SELECT count(*)::int n, count(player_id)::int linked, md5(string_agg(md5((to_jsonb(p) - 'import_batch_id' - 'created_at' - 'updated_at' - 'imported_at')::text), '' ORDER BY id)) d FROM draft_persons p");
await q('picks', "SELECT count(*)::int n, count(player_id)::int linked, md5(string_agg(md5((to_jsonb(p) - 'import_batch_id' - 'created_at' - 'updated_at' - 'imported_at')::text), '' ORDER BY id)) d FROM draft_picks p");
await q('issues', "SELECT count(*)::int n, count(*) FILTER (WHERE resolved_at IS NULL)::int open FROM data_issues");
await q('batches', "SELECT count(*)::int n, count(*) FILTER (WHERE status='completed')::int completed FROM import_batches WHERE tool='import_draftguru.py'");
await sql.end();
J
for l in old new; do echo "== rebuilt with $l importer"; IR run afldb_v2_${l}base_test -- node cmp439.mjs 2>&1 | grep -v isolated-pg; done; rm cmp439.mjs
