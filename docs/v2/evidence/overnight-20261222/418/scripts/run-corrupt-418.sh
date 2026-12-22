#!/usr/bin/env bash
# Stream C, ISSUE-418: corruption demonstrations on scratch COPIES (never the staged bytes or the checkout).
set -uo pipefail
W=/mnt/ssd/afldb-overnight-20261222/C/418
S=$W/corrupt
cd "$W/src"
rm -rf "$S"; mkdir -p "$S/cases"
git archive HEAD tests/python tools/migration tools/rebuild/fitzroy data/reference docs/rebuild-manifests/afltables_fitzroy_core | tar -x -C "$S" --one-top-level=template
mkdir -p "$S/template/data/sources/afltables/fitzroy_core"
cp -r data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1 "$S/template/data/sources/afltables/fitzroy_core/"
chmod -R u+w "$S/template"
echo "template rev=$(git rev-parse HEAD) files=$(ls $S/template/data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1 | wc -l)"
$W/src/.venv/bin/python $W/../scripts/corrupt418.py "$S/template" "$S/cases" $W/src/.venv/bin/python > "$W/logs/corruption-418.txt" 2>&1; echo "corruption driver exit=$?"
# the real staged bytes are unchanged: re-run the validator on them
$W/src/.venv/bin/python tools/rebuild/fitzroy/validate_ladder_witness.py --label c2-2026-final-ladder-v1 | tail -1
git status --porcelain | head
