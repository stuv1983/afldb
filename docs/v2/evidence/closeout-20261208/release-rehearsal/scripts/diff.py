#!/usr/bin/env python3
"""Compare two snap.py outputs: changed tables, and row-level diffs of the detail sets."""
import json, sys

a, b = (json.load(open(p)) for p in sys.argv[1:3])
print(f"== {a['label']} -> {b['label']}")
changed = [t for t in sorted(set(a["tables"]) | set(b["tables"])) if a["tables"].get(t) != b["tables"].get(t)]
for t in changed:
    print(f"table {t}: {a['tables'].get(t, ['-'])[0]} -> {b['tables'].get(t, ['-'])[0]} rows (content differs)")
if not changed:
    print("tables: none changed (stamps excluded)")
for k in ("ledger", "import_batches_max", "player_link_resolutions", "app_select"):
    if a["detail"][k] != b["detail"][k]:
        print(f"{k}: {a['detail'][k]} -> {b['detail'][k]}")
for k in ("awards", "award_winners_brisbane", "player_achievements"):
    da = {r["id"]: r for r in a["detail"][k]}
    db = {r["id"]: r for r in b["detail"][k]}
    for i in sorted(set(da) | set(db)):
        ra, rb = da.get(i), db.get(i)
        if ra == rb:
            continue
        if ra is None or rb is None:
            print(f"{k} id {i}: {'added' if ra is None else 'removed'} {json.dumps(rb or ra, sort_keys=True)[:300]}")
            continue
        cols = sorted(c for c in set(ra) | set(rb) if ra.get(c) != rb.get(c))
        print(f"{k} id {i}: " + "; ".join(f"{c} {ra.get(c)!r} -> {rb.get(c)!r}" for c in cols))
