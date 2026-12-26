"""Shrink a raw block file for the repository: python compact.py <in.jsonl> <out.jsonl>. Only EXPLAIN events change: plan nodes are kept for the
two matching items, and the statement text (placeholders, never values) is cut to 60 characters. Everything analyse.py reads stays."""
import json, sys
with open(sys.argv[2], "w", encoding="utf-8", newline="\n") as out:
    for l in open(sys.argv[1], encoding="utf-8"):
        e = json.loads(l)
        if e["ev"] == "explain":
            for i in e["items"]:
                for s in i["statements"]:
                    s["q"] = s["q"][:60]
                    if i["id"] not in ("match.batch24", "match.one"): s.pop("nodes", None)
        out.write(json.dumps(e, separators=(",", ":"), ensure_ascii=False) + "\n")
