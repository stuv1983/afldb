#!/usr/bin/env python3
"""Stream C, ISSUE-418: deliberate corruption of COPIES of the witness bytes and the tracked contract.

    python corrupt418.py <pristine-template-dir> <scratch-root> <python-for-contract>

The template is a plain extract of the branch (tests/python, tools/migration, tools/rebuild/fitzroy,
data/reference, docs/rebuild-manifests/afltables_fitzroy_core) plus a COPY of the staged witness bytes.
Every case copies the template to <scratch-root>/<case>, mutates the copy, runs the fixed
tests/python/ladder_identity_contract.py there, and records its exit code and FAIL lines. The real staged
bytes and the real checkout are never touched.

Byte cases are "consistent tampering": after editing a CSV the copy's manifest entry (sha256, row_count)
is re-computed and the copy's contract re-binds manifest_sha256, so the validator's hash binding passes
and the contract's OWN checks have to catch the corruption (the validator may also fail on structure).
"""
import csv
import hashlib
import io
import json
import shutil
import subprocess
import sys
from pathlib import Path

template, scratch_root, py = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
WIT = "data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1"
MAN = "docs/rebuild-manifests/afltables_fitzroy_core/c2-2026-final-ladder-v1.json"
CON = "tools/rebuild/fitzroy/fitzroy-contract.json"
LAB = "tools/rebuild/fitzroy/ladder-source-labels.json"
CLUBS = "data/reference/clubs.json"
SEASONS = "data/reference/seasons.json"


def jload(root, rel):
    return json.loads((root / rel).read_text(encoding="utf-8"))


def jsave(root, rel, doc):
    (root / rel).write_text(json.dumps(doc, indent=1) + "\n", encoding="utf-8")


def rebind(root):
    """Re-hash every witness file into the copy's manifest and re-bind the copy's contract to it."""
    man = jload(root, MAN)
    files = []
    present = {p.name for p in (root / WIT).glob("ladder_*.csv")}
    for entry in man["files"]:
        if entry["filename"] not in present:
            continue
        p = root / WIT / entry["filename"]
        with p.open(newline="", encoding="utf-8") as fh:
            entry["row_count"] = sum(1 for _ in csv.DictReader(fh))
        entry["sha256"] = hashlib.sha256(p.read_bytes()).hexdigest()
        files.append(entry)
    for name in sorted(present - {e["filename"] for e in files}):
        p = root / WIT / name
        with p.open(newline="", encoding="utf-8") as fh:
            n = sum(1 for _ in csv.DictReader(fh))
        files.append({**man["files"][0], "filename": name, "row_count": n,
                      "sha256": hashlib.sha256(p.read_bytes()).hexdigest()})
    man["files"] = files
    (root / MAN).write_text(json.dumps(man, indent=2) + "\n", encoding="utf-8")
    con = jload(root, CON)
    con["datasets"]["ladder"]["accepted_witness"]["manifest_sha256"] = hashlib.sha256((root / MAN).read_bytes()).hexdigest()
    jsave(root, CON, con)


def edit_csv(root, season, fn):
    p = root / WIT / f"ladder_{season}.csv"
    with p.open(newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        cols, rows = reader.fieldnames, list(reader)
    rows = fn(rows)
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=cols, quoting=csv.QUOTE_NONNUMERIC, lineterminator="\n")
    w.writeheader()
    for r in rows:
        w.writerow(r)
    p.write_text(buf.getvalue(), encoding="utf-8")


def rename(team_from, team_to):
    def fn(rows):
        for r in rows:
            if r["Team"] == team_from:
                r["Team"] = team_to
        return rows
    return fn


def drop(team):
    return lambda rows: [r for r in rows if r["Team"] != team]


def dup(team):
    return lambda rows: rows + [dict(next(r for r in rows if r["Team"] == team))]


def byte_case(season, fn):
    def apply(root):
        edit_csv(root, season, fn)
        rebind(root)
    return apply


def remove_season(season):
    def apply(root):
        (root / WIT / f"ladder_{season}.csv").unlink()
        rebind(root)
    return apply


def add_2027(root):
    src = (root / WIT / "ladder_2026.csv").read_text(encoding="utf-8")
    (root / WIT / "ladder_2027.csv").write_text(src.replace("\n2026,", "\n2027,"), encoding="utf-8")
    rebind(root)


def json_case(rel, mutate):
    def apply(root):
        doc = jload(root, rel)
        mutate(doc)
        jsave(root, rel, doc)
    return apply


def label_row(doc, label):
    return next(r for r in doc["labels"] if r["label"] == label)


def identity(doc, hist):
    return next(c for c in doc["identities"] if c["hist"] == hist)


def coverage_rows(doc):
    doc["datasets"]["ladder"]["coverage"]["club_season_rows"] = 1641
    doc["datasets"]["ladder"]["accepted_witness"]["rows"] = 1641


def add_identity(doc):
    doc["identities"].append({**identity(doc, "Gold Coast"), "hist": "Tasmania", "name": "Tasmania",
                              "short_name": "Tasmania", "abbreviation": "TAS", "afltables_slug": "tasmania",
                              "wikipedia_url": None, "slug": "tasmania", "first_season": 2026, "last_season": None})


def manifest_2026_17(root):
    man = jload(root, MAN)
    next(f for f in man["files"] if f["filename"] == "ladder_2026.csv")["row_count"] = 17
    (root / MAN).write_text(json.dumps(man, indent=2) + "\n", encoding="utf-8")
    con = jload(root, CON)
    con["datasets"]["ladder"]["accepted_witness"]["manifest_sha256"] = hashlib.sha256((root / MAN).read_bytes()).hexdigest()
    jsave(root, CON, con)


CASES = [
    # witness bytes (consistent tampering)
    ("B01 missing club in 2026 (Gold Coast row removed)", byte_case(2026, drop("Gold Coast"))),
    ("B02 duplicated club in 2026 (Carlton twice)", byte_case(2026, dup("Carlton"))),
    ("B03 missing later season (ladder_2026.csv removed)", remove_season(2026)),
    ("B04 unexpected season gap (ladder_1950.csv removed)", remove_season(1950)),
    ("B05 new club label in 2026 (Gold Coast -> Tasmania)", byte_case(2026, rename("Gold Coast", "Tasmania"))),
    ("B06 invalid relationship in 2026 (Brisbane Lions -> Fitzroy)", byte_case(2026, rename("Brisbane Lions", "Fitzroy"))),
    ("B07 silent rename in 2026 (Footscray -> Western Bulldogs label)", byte_case(2026, rename("Footscray", "Western Bulldogs"))),
    ("B08 nested-era label in 2026 (North Melbourne -> Kangaroos)", byte_case(2026, rename("North Melbourne", "Kangaroos"))),
    ("B09 season beyond the accepted boundary (ladder_2027.csv added)", add_2027),
    ("B10 measured-span row missing (Carlton 1950 removed)", byte_case(1950, drop("Carlton"))),
    ("B11 measured-span duplicate (Essendon 1950 twice)", byte_case(1950, dup("Essendon"))),
    ("B12 measured-span wrong mapping (Sydney 1950 -> Kangaroos)", byte_case(1950, rename("Sydney", "Kangaroos"))),
    # tracked documents (bytes intact)
    ("C01 label contract: bogus absence (Carlton missing 1950)", json_case(LAB, lambda d: label_row(d, "Carlton")["missing"].append(1950))),
    ("C02 label contract: span stretched (Gold Coast last 2026)", json_case(LAB, lambda d: label_row(d, "Gold Coast").update(last=2026))),
    ("C03 label contract: University last 1915 (outside lineage)", json_case(LAB, lambda d: label_row(d, "University").update(last=1915))),
    ("C04 label contract: label dropped (GWS removed)", json_case(LAB, lambda d: d.update(labels=[r for r in d["labels"] if r["label"] != "GWS"]))),
    ("C05 clubs.json: Gold Coast ends 2025", json_case(CLUBS, lambda d: identity(d, "Gold Coast").update(last_season=2025))),
    ("C06 clubs.json: new identity Tasmania from 2026", json_case(CLUBS, add_identity)),
    ("C07 contract: coverage and accepted rows 1641", json_case(CON, coverage_rows)),
    ("C08 seasons.json: no in-progress season (boundary 2027)", json_case(SEASONS, lambda d: d.update(in_progress_seasons=[]))),
    ("C09 manifest: 2026 row_count 17 (re-bound)", manifest_2026_17),
    ("C10 clubs.json: Kangaroos era removed (nested era lost)", json_case(CLUBS, lambda d: d.update(identities=[c for c in d["identities"] if c["hist"] != "Kangaroos"]))),
]

results = []
for name, apply in [("P00 pristine copy (control)", lambda root: None)] + CASES:
    case_dir = scratch_root / name.split()[0]
    if case_dir.exists():
        shutil.rmtree(case_dir)
    shutil.copytree(template, case_dir)
    apply(case_dir)
    proc = subprocess.run([py, "tests/python/ladder_identity_contract.py"], cwd=case_dir,
                          capture_output=True, text=True)
    out = proc.stdout + proc.stderr
    fails = [line.strip()[6:] for line in out.splitlines() if line.startswith("  FAIL  ")]
    crashed = "Traceback" in out
    results.append((name, proc.returncode, fails, crashed))
    (scratch_root / f"{name.split()[0]}.out.txt").write_text(out, encoding="utf-8")

for name, code, fails, crashed in results:
    print(f"\n{name}: exit={code}{' (TRACEBACK)' if crashed else ''}, {len(fails)} FAIL")
    for f in fails:
        print(f"    FAIL  {f[:220]}")
ok = results[0][1] == 0 and all(code != 0 for _, code, _, _ in results[1:])
print(f"\nSUMMARY control exit={results[0][1]}; corrupted cases {len(results) - 1}, "
      f"all exit non-zero: {all(code != 0 for _, code, _, _ in results[1:])}; "
      f"any traceback: {any(c for *_, c in results)}")
sys.exit(0 if ok else 1)
