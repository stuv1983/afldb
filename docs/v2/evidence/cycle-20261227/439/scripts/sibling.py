"""ISSUE-439 sibling check: does common.reload_keyed() (awards, nominations, hall of fame, honour teams, captaincies)
undo an administrator's link committed between its decision read and its UPDATE? Disposable isolated copy only.
The real function, real award_winners rows, afldb_import role; the administrator's two statements are those of
player-links.ts applyLockedLink / recordLinkedResolution. Deterministic: the link commits just before the UPDATE is sent."""
import os, sys
from pathlib import Path
sys.path.insert(0, str(Path.cwd() / "tools" / "migration"))
import psycopg, common
owner = psycopg.connect(os.environ["AFLDB_TEST_DATABASE_URL"], autocommit=True)
assert owner.execute("select current_database()").fetchone()[0].endswith("_test")
dsn = os.environ["AFLDB_TEST_IMPORT_DATABASE_URL"]
award, row_id = owner.execute("""SELECT award_id, min(id) FILTER (WHERE player_id IS NULL AND status <> 'void')
                                   FROM award_winners GROUP BY award_id
                                  HAVING count(*) = count(DISTINCT source_record_id) AND bool_or(player_id IS NULL AND status <> 'void')
                                  ORDER BY award_id LIMIT 1""").fetchone()
player = owner.execute("SELECT min(id) FROM players").fetchone()[0]
admin = owner.execute("INSERT INTO auth_users (email, role) VALUES ('i439-sibling@example.invalid','super_admin') RETURNING id").fetchone()[0]
rows = owner.execute("SELECT source_record_id, player_name_raw, player_id, link_status_value::text FROM award_winners WHERE award_id=%s", (award,)).fetchall()
done = []
class C(psycopg.Cursor):
    def execute(self, q, p=None, **k):
        if "UPDATE public.award_winners" in str(q) and not done:
            done.append(1)
            with psycopg.connect(dsn) as a:
                a.execute("SELECT 1 FROM award_winners WHERE id=%s FOR UPDATE", (row_id,))
                a.execute("UPDATE award_winners SET player_id=%s, link_status_value='resolved' WHERE id=%s", (player, row_id))
                a.execute("""INSERT INTO player_link_resolutions (target_table,target_id,action,player_id,previous_status,admin_user_id)
                             VALUES ('award_winners',%s,'linked',%s,'unmatched',%s)""", (row_id, player, admin))
        return super().execute(q, p, **k)
def reload():
    c = psycopg.connect(dsn, cursor_factory=C)
    common.reload_keyed(c, "award_winners", ("source_record_id",), ("source_record_id", "player_name_raw", "player_id", "link_status_value"), rows,
                        target_table="award_winners", scope_column="award_id", scope_values=[award], delete_missing=False)
    c.commit(); c.close()
def show(what):
    r = owner.execute("SELECT player_id, link_status_value::text FROM award_winners WHERE id=%s", (row_id,)).fetchone()
    n = owner.execute("SELECT count(*) FROM player_link_resolutions WHERE admin_user_id=%s", (admin,)).fetchone()[0]
    print(f"{what}: linked={r[0] is not None} status={r[1]} decision rows={n}")
show("before"); reload(); show("after the reload the link was made during"); reload(); show("after the next reload")
