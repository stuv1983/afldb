"""Restore (or rebuild) + step + validation per block: python totals.py <out dir> <p|t>. Seconds."""
import json, sys, glob, os, statistics as st
d, exp = sys.argv[1:3]
base, arms = ("PA", ["PB", "PC", "PD"]) if exp == "p" else ("TA", ["TA0", "TC", "TD"])
rows = {}
for f in sorted(glob.glob(os.path.join(d, exp + "-*.jsonl"))):
    ev = [json.loads(l) for l in open(f, encoding="utf-8")]; b = next(e["block"] for e in ev if "block" in e)
    one = lambda **k: next((e for e in ev if all(e.get(x) == y for x, y in k.items())), None)
    r = {}
    for a in [base] + arms:
        s = one(ev="suite", arm=a)
        if not s: continue
        load = one(ev="restore", arm="PD" if a == "PD" else "PX")["restoreMs"] if exp == "p" else one(ev="rebuild")["ms"]
        step = (one(ev="step", arm=a) or {}).get("ms", 0); w = one(ev="settle", arm=a)
        r[a] = dict(load=load / 1000, step=step / 1000, wait=w["sec"] if w else 0, val=s["wallMs"] / 1000)
        r[a]["total"] = sum(r[a].values())
    rows[b] = r
for b, r in sorted(rows.items()):
    print(b, {a: {k: round(x, 1) for k, x in v.items()} for a, v in r.items()})
for a in arms:
    p = [(r[base]["total"], r[a]["total"], r[base], r[a]) for r in rows.values() if a in r and base in r]
    n = sum(y <= 0.9 * x for x, y, *_ in p)
    # same without the load time, which differs between restores only because of the shared disk
    m = [100 * (1 - (q["step"] + q["wait"] + q["val"]) / z["val"]) for _, _, z, q in p] if exp == "p" else []
    print(f"{a}: total >= 10 % shorter than {base} in {n} of {len(p)}; saving % {[round(100 * (1 - y / x), 1) for x, y, *_ in p]}", f"; step+wait+validation only: median {st.median(m):.0f} %" if m else "", sep="")
