#!/usr/bin/env python3
"""Stream C, ISSUE-418: read-only evidence about the ladder label contract and the two witnesses.

Run from the claude/on-418 checkout root: .venv/bin/python <this> <predecessor-ladder-20260828-dir>
Reads only; writes nothing. Prints facts for the RETURN.
"""
import csv
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path.cwd()
pred_dir = Path(sys.argv[1])
succ_dir = ROOT / "data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1"
labels = json.loads((ROOT / "tools/rebuild/fitzroy/ladder-source-labels.json").read_text())
man_pred = json.loads((ROOT / "docs/rebuild-manifests/afltables_fitzroy_core/ladder-20260828.json").read_text())
man_succ = json.loads((ROOT / "docs/rebuild-manifests/afltables_fitzroy_core/c2-2026-final-ladder-v1.json").read_text())


def tracked_pairs():
    out = set()
    for row in labels["labels"]:
        for s in range(row["first"], row["last"] + 1):
            if s not in row["missing"]:
                out.add((row["label"], s))
    return out


def read_dir(d: Path):
    rows = {}
    raw = {}
    for p in sorted(d.glob("ladder_*.csv")):
        season = int(p.stem.removeprefix("ladder_"))
        raw[season] = p.read_bytes()
        with p.open(newline="", encoding="utf-8") as fh:
            for r in csv.DictReader(fh):
                rows[(r["Team"].strip(), season)] = r
    return rows, raw


def verify(d: Path, manifest):
    bad = [f["filename"] for f in manifest["files"]
           if hashlib.sha256((d / f["filename"]).read_bytes()).hexdigest() != f["sha256"]]
    return len(manifest["files"]), bad


print("== manifests")
for name, d, m in (("predecessor ladder-20260828", pred_dir, man_pred), ("successor c2-2026-final-ladder-v1", succ_dir, man_succ)):
    n, bad = verify(d, m)
    print(f"{name}: {n} files listed, {len(bad)} sha256 mismatches; extraction {m.get('extraction_date')}; "
          f"requested {m.get('requested_range')}; rows {sum(f['row_count'] for f in m['files'])}")

tracked = tracked_pairs()
pred_rows, pred_raw = read_dir(pred_dir)
succ_rows, succ_raw = read_dir(succ_dir)
pred, succ = set(pred_rows), set(succ_rows)
print("\n== (label, season) universes")
print(f"label contract: {len(tracked)} pairs, seasons {min(s for _, s in tracked)}-{max(s for _, s in tracked)}, "
      f"{len({l for l, _ in tracked})} labels")
print(f"predecessor bytes: {len(pred)} pairs; == label contract: {pred == tracked}")
print(f"successor bytes: {len(succ)} pairs; only-successor vs contract: {len(succ - tracked)}; only-contract: {len(tracked - succ)}")
only = sorted(succ - tracked, key=lambda p: (p[1], p[0]))
print(f"only-successor seasons: {sorted({s for _, s in only})}; labels: {[l for l, _ in only]}")
print(f"successor restricted to 1897-2025 == label contract: {({p for p in succ if p[1] <= 2025}) == tracked}")
labels_2025 = sorted(l for l, s in tracked if s == 2025)
labels_2026 = sorted(l for l, s in succ if s == 2026)
print(f"2026 label set == 2025 label set: {labels_2026 == labels_2025} ({len(labels_2026)} labels)")

print("\n== 1897-2025 content, predecessor vs successor")
same_bytes = sum(1 for s in pred_raw if succ_raw.get(s) == pred_raw[s])
print(f"files byte-identical: {same_bytes} of {len(pred_raw)}")
crlf_pred = sum(1 for b in pred_raw.values() if b"\r\n" in b)
crlf_succ = sum(1 for s, b in succ_raw.items() if b"\r\n" in b)
print(f"files with CRLF: predecessor {crlf_pred}, successor {crlf_succ}")
norm_same = sum(1 for s in pred_raw if succ_raw.get(s, b"").replace(b"\r\n", b"\n") == pred_raw[s].replace(b"\r\n", b"\n"))
print(f"files identical after line-ending normalisation: {norm_same} of {len(pred_raw)}")
fields = ["Season", "Team", "Round.Number", "Season.Points", "Score.For", "Score.Against", "Percentage", "Ladder.Position"]
field_diffs = Counter()
value_diffs = Counter()
examples = []
for key, r in pred_rows.items():
    s = succ_rows.get(key)
    if s is None:
        continue
    for f in fields:
        if r[f] != s[f]:
            field_diffs[f] += 1
            try:
                if abs(float(r[f]) - float(s[f])) > 1e-9:
                    value_diffs[f] += 1
                    if len(examples) < 5:
                        examples.append((key, f, r[f], s[f]))
            except ValueError:
                value_diffs[f] += 1
print(f"textual field differences: {dict(field_diffs)}")
print(f"numeric value differences (|a-b|>1e-9): {dict(value_diffs)}; examples {examples}")
print(f"first 120 bytes 1897 predecessor: {pred_raw[1897][:120]!r}")
print(f"first 120 bytes 1897 successor:   {succ_raw[1897][:120]!r}")

print("\n== per-season row counts, successor manifest vs label contract (1897-2025)")
per_season_contract = Counter(s for _, s in tracked)
mm = [(int(f['filename'][7:11]), f['row_count']) for f in man_succ['files']]
bad = [(s, n, per_season_contract.get(s)) for s, n in mm if s <= 2025 and n != per_season_contract.get(s)]
print(f"mismatching seasons: {bad}; 2026 manifest rows: {dict(mm).get(2026)}")
