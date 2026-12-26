"""Experiment R10 (amendment A7): python analyse-r.py <r-10.jsonl>. Errors count as 5,000 ms timeouts."""
import json, statistics as st, sys
ev = [json.loads(l) for l in open(sys.argv[1], encoding="utf-8")]
v, to, io = {}, {}, {}
for e in ev:
    if e["ev"] != "pass": continue
    io.setdefault(e["arm"], []).append(max(e["ioBefore"], e["ioAfter"]))
    for i in e["items"]:
        k = (i["id"], e["arm"])
        v.setdefault(k, {})[e["block"]] = 5000 if i["error"] else i["ms"]
        to[k] = to.get(k, 0) + bool(i["error"])
arms = ["PB", "PC", "PD"]
print("disk pressure (some avg10, %), median (min-max):", "; ".join(f"{a} {st.median(io[a]):.0f} ({min(io[a]):.0f}-{max(io[a]):.0f})" for a in arms))
print("\n| item | " + " | ".join(arms) + " | rounds PD/PB >= 2 | rounds PB/PD >= 2 |\n|" + "---|" * 6)
for item in sorted({k[0] for k in v}):
    c = []
    for a in arms:
        x = list(v[item, a].values()); c.append(f"{st.median(x):.1f} ({min(x):.1f}-{max(x):.1f})" + (f" **{to[item, a]} timeouts**" if to[item, a] else ""))
    b, d = v[item, "PB"], v[item, "PD"]
    print(f"| {item} | " + " | ".join(c) + f" | {sum(d[r] >= 2 * b[r] for r in b)} | {sum(b[r] >= 2 * d[r] for r in b)} |")
b, d = v["compare.averages", "PB"], v["compare.averages", "PD"]
ok = (to["compare.averages", "PD"] >= 2 and to["compare.averages", "PB"] == 0) or (sum(d[r] >= 2 * b[r] for r in b) >= 9 and st.median(d.values()) - st.median(b.values()) >= 100)
print("\nA7 criterion, compare.averages PD worse than PB:", "CONFIRMED" if ok else "NOT CONFIRMED", "| rounds:", len(b))
