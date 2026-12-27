"""How long one real import makes an administrator wait. Usage: measure.py LABEL -- <importer argv>. Isolated copy only.
held = from the first person lock (old code: from the first write) to the commit: the longest possible wait.
admin = a real second session taking the page's row lock (one DraftGuru person, FOR UPDATE), sent as that lock is held."""
import os, sys, threading, time
from pathlib import Path
R = Path.cwd(); sys.path[:0] = [str(R/"tools/rebuild/draftguru"), str(R/"tools/migration")]
import psycopg, common, import_draftguru as imp
t = {}; admin = {}
adm = psycopg.connect(os.environ["AFLDB_TEST_DATABASE_URL"])
pid = adm.execute("SELECT max(p.id) FROM draft_persons p JOIN sources s ON s.id = p.source_id WHERE s.key = 'draftguru'").fetchone()[0]
adm.rollback()
def click():
    s = time.monotonic(); adm.execute("SELECT 1 FROM draft_persons WHERE id = %s FOR UPDATE", (pid,)); adm.rollback()
    admin["s"] = time.monotonic() - s
th = threading.Thread(target=click)
def before(name, key, mod=imp):
    f = getattr(mod, name, None)
    if f is None: return
    def g(*a, **k):
        t.setdefault(key, time.monotonic()); r = f(*a, **k)
        if key == "lock": th.start()
        return r
    setattr(mod, name, g)
before("lock_draft_persons", "lock"); before("write_link_columns", "write"); before("reload_keyed", "write", common); before("analyze", "end", common)
s = time.monotonic(); rc = imp.main(sys.argv[3:]); total = time.monotonic() - s
if th.ident: th.join()
print(f"MEASURE {sys.argv[1]} rc={rc} total={total:.2f}s held={t['end']-t.get('lock', t['write']):.2f}s "
      f"admin={'%.2fs' % admin['s'] if admin else 'not taken'}")
