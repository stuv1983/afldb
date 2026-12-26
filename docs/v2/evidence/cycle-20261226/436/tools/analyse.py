"""AFLDB-ISSUE-436: apply the pre-registered metrics and decision thresholds. usage: analyse.py <out dir> <p|t>"""
import glob, json, sys
from collections import defaultdict
from statistics import median

out, exp = sys.argv[1], sys.argv[2]
ev = [json.loads(l) for f in sorted(glob.glob(f"{out}/{exp}-*.jsonl")) for l in open(f)]
arms = {"p": ["PA", "PB", "PC", "PD"], "t": ["TA0", "TA", "TC", "TD"], "w": ["TA0", "TA", "TC"], "r": ["PB", "PC", "PD"]}[exp]
f = lambda v: f"{v:,.0f}" if abs(v) >= 100 else f"{v:.1f}"
rng = lambda v: f"{f(median(v))} ({f(min(v))}-{f(max(v))})" if v else "-"

val = defaultdict(dict)      # (kind, item, arm) -> block -> ms
tmo = defaultdict(lambda: defaultdict(int))
errs, loads = defaultdict(set), []
raw = defaultdict(list)
for e in ev:
    if e["ev"] != "pass": continue
    for i in e["items"]:
        ms = i["ms"]; loads.append(i["load"])
        if i["error"] == "57014":
            ms = 5000.0; tmo[("cold" if e["pass"] == "cold" else "warm", i["id"], e["arm"])][e["block"]] += 1
        elif i["error"]: errs[(i["id"], e["arm"])].add(i["error"])
        raw[("cold" if e["pass"] == "cold" else "warm", i["id"], e["arm"], e["block"])].append(ms)
for (k, i, a, b), v in raw.items(): val[(k, i, a)][b] = median(v)
items = sorted({i for (_, i, _) in val})
blocks = sorted({e["block"] for e in ev if e["ev"] == "pass"})
N = len(blocks)
print(f"# {exp.upper()}: N = {N} blocks {blocks}; load per item: median {median(loads):.1f}, max {max(loads):.1f}\n")
if errs: print("Errors other than timeouts:", {f"{k[0]}/{k[1]}": sorted(v) for k, v in errs.items()}, "\n")

def material(kind, item, a, s):
    va, vs = val[(kind, item, a)], val[(kind, item, s)]
    bs = [b for b in blocks if b in va and b in vs]
    if not bs: return False
    if sum(va[b] / max(vs[b], 0.1) >= 2 for b in bs) >= len(bs) - 1 and median([va[b] - vs[b] for b in bs]) >= 100: return True
    return len(tmo[(kind, item, a)]) >= 2 and not tmo[(kind, item, s)]

blocks_touched = defaultdict(list)
for e in ev:
    if e["ev"] == "explain":
        for i in e["items"]: blocks_touched[(i["id"], e["arm"])].append(sum((s.get("hit") or 0) + (s.get("read") or 0) for s in i["statements"]))
def corroborated(item, a, s):
    return bool(blocks_touched[(item, a)] and blocks_touched[(item, s)]) and median(blocks_touched[(item, a)]) >= 2 * median(blocks_touched[(item, s)])

for kind in ("warm", "cold"):
    print(f"\n## {kind}: median (min-max) of per-block values, ms\n")
    print("| item | " + " | ".join(arms) + " |\n|---|" + "---|" * len(arms))
    for i in items + ["TOTAL"]:
        row = []
        for a in arms:
            v = [sum(val[(kind, j, a)].get(b, 0) for j in items) for b in blocks if (kind, items[0], a) in val and b in val[(kind, items[0], a)]] if i == "TOTAL" else list(val[(kind, i, a)].values())
            t = sum(tmo[(kind, i, a)].values())
            row.append(rng(v) + (f" **{t} timeouts in {len(tmo[(kind, i, a)])} blocks**" if t else ""))
        print(f"| {i} | " + " | ".join(row) + " |")
print("\n## Pre-registered thresholds\n")
for a in arms:
    for s in arms:
        if a == s: continue
        hit = [f"{k}:{i}" for k in ("warm", "cold") for i in items if material(k, i, a, s)]
        if hit: print(f"- {s} materially better than {a}: {', '.join(hit)}")
        ok = [h for h in hit if h.startswith("warm") or corroborated(h.split(":")[1], a, s)]
        if hit: print(f"  - after A6 (warm, or cold and corroborated by blocks touched): {', '.join(ok) or 'none'}")
print("\n## Blocks touched (hit + read) per item, EXPLAIN, median (min-max)\n")
print("| item | " + " | ".join(arms) + " |\n|---|" + "---|" * len(arms))
for i in items:
    m = [median(blocks_touched[(i, a)]) for a in arms if blocks_touched[(i, a)]]
    if m and max(m) >= 1.5 * max(min(m), 1): print(f"| {i} | " + " | ".join(rng(blocks_touched[(i, a)]) for a in arms) + " |")
print("\n## Restore, step, settle, validation\n")
for a in sorted({e["arm"] for e in ev if e["ev"] == "restore"}):
    r = [e for e in ev if e["ev"] == "restore" and e["arm"] == a]
    print(f"- restore {a}: {rng([e['restoreMs'] for e in r])} ms, privileges {rng([e['privilegesMs'] for e in r])} ms, rc {sorted({e['rc'] for e in r})}")
r = [e["ms"] for e in ev if e["ev"] == "rebuild"]
if r: print(f"- rebuild: {rng(r)} ms")
for a in arms + ["TE"]:
    r = [e for e in ev if e["ev"] == "step" and e["arm"] == a]
    if r: print(f"- step {a} {r[0]['command']}: {rng([e['ms'] for e in r])} ms, leader CPU {rng([e['leaderCpuSec'] for e in r])} s, WAL {rng([e['walBytes']/1e6 for e in r])} MB, "
                f"size change {rng([(e['bytesAfter']-e['bytesBefore'])/1e6 for e in r])} MB, reads {rng([e['readOps'] for e in r])}, writes {rng([e['writeOps'] for e in r])}")
for e in ev:
    if e["ev"] == "settle": print(f"- settle block {e['block']}: settled={e['settled']} {e['sec']} s, first table {e['firstSec']} s, tables touched {e['touched']}")
suites = {(e["arm"], e["block"]): e for e in ev if e["ev"] == "suite"}
for a in arms:
    r = [v for (x, _), v in suites.items() if x == a]
    if not r: continue
    print(f"- validation {a}: {rng([e['wallMs'] for e in r])} ms; passed/failed/skipped per block {[(e['passed'], e['failed'], e['skipped']) for e in r]}")
    for name in sorted({x["file"] for e in r for x in e["files"]}):
        print(f"  - {name}: {rng([x['ms'] for e in r for x in e['files'] if x['file'] == name])} ms")
    fails = defaultdict(list)
    for e in r:
        for x in e["files"]:
            for t in x["failed"]: fails[(x["file"], t["title"], t["timeout"])].append(t["ms"])
    for k, v in sorted(fails.items()): print(f"  - FAILED in {len(v)} of {len(r)}: {k[0]} | {k[1]} | statement timeout={k[2]} | {rng(v)} ms")
print("\n## State\n")
for a in ["template-at-end", *arms, "TE", "raw-after-wait"]:
    r = [e for e in ev if e["ev"] == "state" and e["arm"] == a]
    if not r: continue
    g = lambda k: rng([e[k] for e in r])
    print(f"- {a}: size {rng([e['bytes']/1e6 for e in r])} MB; non-empty tables with statistics {g('nonempty_with_stats')} of {g('nonempty')}; reltuples unknown {g('reltuples_unknown')}; "
          f"relallvisible/relpages {rng([100*e['relallvisible']/max(e['relpages'], 1) for e in r])} %; last_analyze {g('last_analyze')}, last_autoanalyze {g('last_autoanalyze')}, last_vacuum {g('last_vacuum')}, last_autovacuum {g('last_autovacuum')}; "
          f"GIN pending {sorted({(x['relname'], x['pending_pages']) for e in r for x in e['ginPending']})}")
