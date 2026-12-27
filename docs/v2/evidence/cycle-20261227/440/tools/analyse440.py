"""AFLDB-ISSUE-440: tables from the bench440 event files. analyse440.py <dir with *.jsonl>"""
import glob
import json
import statistics as st
import sys
from collections import defaultdict

root = sys.argv[1]
def events(exp):
    for path in sorted(glob.glob(f"{root}/{exp}-*.jsonl")):
        block = path.rsplit("-", 1)[1][:-6]
        for line in open(path, encoding="utf-8"):
            yield block, json.loads(line)

def workload(exp, a, b):
    """Median of the warm passes per item, block and arm; a timeout counts 5,000 ms."""
    ms, shapes, blocks = defaultdict(list), {}, {}
    for block, e in events(exp):
        if e["ev"] == "pass":
            for i in e["items"]:
                ms[i["id"], block, e["arm"]].append(5000 if i["error"] == "57014" else i["ms"])
                if i["error"] not in (None, "57014"):
                    print("ITEM ERROR", exp, block, e["arm"], i["id"], i["error"])
        if e["ev"] == "explain":
            for i in e["items"]:
                shapes[i["id"], block, e["arm"]] = i["shapes"]
                blocks[i["id"], block, e["arm"]] = i["blocks"]
    ids = sorted({k[0] for k in ms}); bl = sorted({k[1] for k in ms if (k[0], k[1], b) in ms and (k[0], k[1], a) in ms})
    med = {k: st.median(v) for k, v in ms.items()}
    total = {arm: [sum(med[i, x, arm] for i in ids) for x in bl] for arm in (a, b)}
    print(f"\n### {exp.upper()} workload, {len(ids)} items, {len(bl)} blocks: warm total ms {a} {[round(t) for t in total[a]]}, {b} {[round(t) for t in total[b]]}\n")
    print(f"| Item | {a} ms | {b} ms | blocks with {a}/{b} >= 2 | <= 0.5 | plan differs | pages {a} | pages {b} | material |\n|---|---|---|---|---|---|---|---|---|")
    for i in ids:
        x, y = [med[i, k, a] for k in bl], [med[i, k, b] for k in bl]
        up = sum(p / q >= 2 for p, q in zip(x, y)); down = sum(q / p >= 2 for p, q in zip(x, y))
        save = st.median(p - q for p, q in zip(x, y)); diff = sum(shapes.get((i, k, a)) != shapes.get((i, k, b)) for k in bl)
        need = max(1, len(bl) - 1)
        mat = "better" if up >= need and save >= 100 else "worse" if down >= need and save <= -100 else ""
        if diff or up or down or mat:
            print(f"| `{i}` | {st.median(x):.0f} | {st.median(y):.0f} | {up} | {down} | {diff} | {st.median(blocks.get((i, k, a), 0) for k in bl):.0f} | {st.median(blocks.get((i, k, b), 0) for k in bl):.0f} | {mat} |")
    print(f"\nItems not listed: same plan in every block and no factor of 2.")

print("### X1 rebuilds")
for block, e in events("x1"):
    if e["ev"] in ("rebuild", "state"):
        print(block, json.dumps({k: (len(v) if k == "manuallyAnalyzed" else v) for k, v in e.items() if k not in ("ev", "at")}))
workload("x1", "N", "E")
print("\n### X0 callers")
for _, e in events("x0"):
    if e["ev"] == "caller":
        print(e["arm"], e["caller"], "ms", e["ms"], "refusals", e["refusals"], "output mentions it:", e["saysAnything"],
              "| analyzed", sum(t["analyzed"] for t in e["tables"]), "of", len(e["tables"]), "| changed rows not analyzed", {t["t"].replace("public.", ""): t["mod"] for t in e["tables"] if t["mod"]})
workload("x2", "N", "O")
print()
for block, e in events("x2"):
    if e["ev"] in ("import", "step", "settle"):
        print("X2", block, {k: v for k, v in e.items() if k not in ("ev", "at", "load")})
for block, e in events("x3"):
    if e["ev"] == "import":
        print("X3", block, e["arm"], "import", e["n"], "bridged" if e["bridged"] else "unbridged", e["ms"])
for block, e in events("x4"):
    if e["ev"] == "plan":
        print("X4", block, {k: v for k, v in e.items() if k not in ("ev", "at", "load")})
for exp in ("base", "x0", "x1", "x2", "x3", "x4"):
    for block, e in events(exp):
        if e["ev"] == "error":
            print("ERROR", exp, block, e["error"][:500])
