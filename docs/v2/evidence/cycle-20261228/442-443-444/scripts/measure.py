"""How long real imports make an administrator wait. Usage: measure.py LABEL {awards|draftguru|records} [importer argv].
Isolated copy only. One session per table asks again and again for the page's row lock (FOR UPDATE, highest id) while
the importer process runs; the longest single wait is reported, with the importer's own wall time. Then a digest of
every table the importer writes, without import_batch_id and updated_at, to compare two importers on the same input."""
import os
import subprocess
import sys
import threading
import time

import psycopg

DSN = os.environ["AFLDB_TEST_DATABASE_URL"]
NODE = ["node", "node_modules/tsx/dist/cli.mjs", "--conditions=react-server"]
JOBS = {
    "awards": ([sys.executable, "tools/migration/import_awards.py", "--groups", "all_australian", "under_22", "rising_star", "club_bf",
                "named_medals", "hall_of_fame", "honour_teams", "captaincies"],
               ["award_winners", "award_nominations", "hall_of_fame", "honour_team_members", "captaincies"], ["awards"]),
    "draftguru": ([sys.executable, "tools/rebuild/draftguru/import_draftguru.py", "--quiet"], ["draft_persons", "draft_picks"], ["external_identities"]),
    "records": ([*NODE, "tools/records/import-first-kick-goal.ts", "--apply"], ["player_achievements"], []),
}
label, job, *extra = sys.argv[1:]
command, probed, others = JOBS[job]
stop = threading.Event()
waits: dict[str, float] = {}


def probe(table: str) -> None:
    with psycopg.connect(DSN) as conn:
        target = conn.execute(f"SELECT max(id) FROM {table}").fetchone()[0]
        conn.rollback()
        while not stop.is_set():
            began = time.monotonic()
            conn.execute(f"SELECT 1 FROM {table} WHERE id = %s FOR UPDATE", (target,))
            conn.rollback()
            waits[table] = max(waits.get(table, 0.0), time.monotonic() - began)
            time.sleep(0.01)


threads = [threading.Thread(target=probe, args=(t,)) for t in probed]
for t in threads:
    t.start()
began = time.monotonic()
run = subprocess.run(command + extra, env={**os.environ, "AFLDB_IMPORT_DATABASE_URL": os.environ["AFLDB_TEST_IMPORT_DATABASE_URL"]},
                     capture_output=True, text=True)
total = time.monotonic() - began
stop.set()
for t in threads:
    t.join()
print(f"MEASURE {label} {job} exit={run.returncode} total={total:.2f}s " + " ".join(f"{t}={waits[t]:.2f}s" for t in probed))
if run.returncode:
    print(run.stdout[-1500:], run.stderr[-1500:])
with psycopg.connect(DSN) as conn:
    for table in probed + others:
        n, digest = conn.execute(f"""SELECT count(*), md5(string_agg((to_jsonb(t) - 'import_batch_id' - 'updated_at' - 'imported_at')::text, ''
                                     ORDER BY t.id)) FROM {table} t""").fetchone()
        print(f"DIGEST {label} {table} {n} {digest}")
