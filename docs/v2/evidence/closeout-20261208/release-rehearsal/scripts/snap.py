#!/usr/bin/env python3
"""Read-only snapshot of an isolated rehearsal database (closeout 2026-12-08).

Usage (inside `isolated-pg run <db> --`): python snap.py <label> <out.json>
Reads AFLDB_OWNER_DATABASE_URL (never printed). One READ ONLY transaction.
- every base table in public, staging, afldb_meta: row count and md5 over each row's jsonb
  minus the reload stamps `updated_at` and `import_batch_id` (so a reload that only re-stamps is equal);
- detail rows: the Brisbane club B&F awards and winners, every player_achievements row,
  import_batches max id, schema_migrations ledger, app_readable_tables registry.
"""
import json, os, re, sys
import psycopg

label, out = sys.argv[1], sys.argv[2]
dsn = os.environ["AFLDB_OWNER_DATABASE_URL"]
db = re.sub(r"\?.*$", "", dsn.rsplit("/", 1)[1])
if not re.fullmatch(r"afldb_v2_.+_test", db):
    sys.exit("refusing: not an isolated _test database")

STAMPS = "- 'updated_at' - 'import_batch_id'"
res = {"label": label, "database": db, "tables": {}, "detail": {}}
with psycopg.connect(dsn) as conn:
    conn.read_only = True
    with conn.cursor() as cur:
        cur.execute("SELECT now()::text, current_user")
        res["readAt"], res["user"] = cur.fetchone()
        cur.execute("""SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                       WHERE c.relkind IN ('r','p') AND n.nspname IN ('public','staging','afldb_meta')
                       ORDER BY 1, 2""")
        for schema, table in cur.fetchall():
            q = (f'SELECT count(*)::bigint, md5(coalesce(string_agg(x, E\'\\n\' ORDER BY x), \'\')) '
                 f'FROM (SELECT (to_jsonb(t) {STAMPS})::text AS x FROM "{schema}"."{table}" t) s')
            cur.execute(q)
            n, h = cur.fetchone()
            res["tables"][f"{schema}.{table}"] = [n, h]
        cur.execute("""SELECT to_jsonb(a) FROM awards a WHERE slug LIKE 'bf-brisbane%' ORDER BY id""")
        res["detail"]["awards"] = [r[0] for r in cur.fetchall()]
        cur.execute(f"""SELECT (to_jsonb(w) {STAMPS}) || jsonb_build_object('slug', a.slug)
                       FROM award_winners w JOIN awards a ON a.id = w.award_id
                       WHERE a.slug LIKE 'bf-brisbane%' ORDER BY w.id""")
        res["detail"]["award_winners_brisbane"] = [r[0] for r in cur.fetchall()]
        cur.execute(f"SELECT to_jsonb(p) {STAMPS} FROM player_achievements p ORDER BY id")
        res["detail"]["player_achievements"] = [r[0] for r in cur.fetchall()]
        cur.execute("SELECT max(id) FROM import_batches")
        res["detail"]["import_batches_max"] = cur.fetchone()[0]
        cur.execute("SELECT count(*), max(name) FROM afldb_meta.schema_migrations")
        res["detail"]["ledger"] = list(cur.fetchone())
        cur.execute("""SELECT count(*) FROM player_link_resolutions""")
        res["detail"]["player_link_resolutions"] = cur.fetchone()[0]
        cur.execute("""SELECT table_name, has_table_privilege('afldb_app', 'public.' || table_name, 'SELECT')
                       FROM unnest(ARRAY['player_link_resolutions','data_overrides','draft_picks','players']) AS table_name""")
        res["detail"]["app_select"] = dict(cur.fetchall())
    conn.rollback()
with open(out, "w") as f:
    json.dump(res, f, indent=1, sort_keys=True, default=str)
print(f"snap {label}: {len(res['tables'])} tables, ledger {res['detail']['ledger']}, batches max {res['detail']['import_batches_max']}")
