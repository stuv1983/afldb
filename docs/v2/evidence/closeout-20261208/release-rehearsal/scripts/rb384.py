#!/usr/bin/env python3
"""ISSUE-384 rollback rehearsal: restore player_achievements.match_id for the rows the first-kick-goal
reload changed, from a before-snapshot. Usage (inside isolated-pg run): python rb384.py <before.json> <after.json>
One transaction as afldb_import; every UPDATE must hit exactly one row holding the after-value; otherwise ROLLBACK.
Only match_id is restored: the rehearsal first proves the reload changed no other column."""
import json, os, re, sys
import psycopg

before, after = (json.load(open(p)) for p in sys.argv[1:3])
b = {r["id"]: r for r in before["detail"]["player_achievements"]}
a = {r["id"]: r for r in after["detail"]["player_achievements"]}
if set(a) != set(b):
    sys.exit("row sets differ; refusing")
moves = []
for i in sorted(a):
    cols = {c for c in set(a[i]) | set(b[i]) if a[i].get(c) != b[i].get(c)}
    if not cols:
        continue
    if cols != {"match_id"}:
        sys.exit(f"id {i}: columns other than match_id changed: {sorted(cols)}; refusing")
    moves.append((i, a[i]["match_id"], b[i]["match_id"]))
dsn = os.environ["AFLDB_IMPORT_DATABASE_URL"]
if not re.fullmatch(r"afldb_v2_.+_test", re.sub(r"\?.*$", "", dsn.rsplit("/", 1)[1])):
    sys.exit("refusing: not an isolated _test database")
with psycopg.connect(dsn) as conn:
    with conn.cursor() as cur:
        for i, cur_val, old_val in moves:
            cur.execute("UPDATE player_achievements SET match_id = %s WHERE id = %s AND match_id IS NOT DISTINCT FROM %s",
                        (old_val, i, cur_val))
            if cur.rowcount != 1:
                conn.rollback()
                sys.exit(f"id {i}: expected match_id {cur_val}, row not updated; rolled back")
            print(f"id {i}: match_id {cur_val} -> {old_val}")
    conn.commit()
print(f"COMMITTED {len(moves)} row(s)")
