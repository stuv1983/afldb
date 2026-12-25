set -eu
. "$(dirname "$0")/env.sh"
cd $W
git clone -q https://github.com/stuv1983/afldb.git src
cd src; git checkout -q --detach "$1"; git log -1 --oneline
npm ci --no-audit --no-fund 2>&1 | tail -2
python3.12 -m venv .venv
.venv/bin/pip install -q --require-hashes -r tools/rebuild/python-runtime.requirements.txt || .venv/bin/pip install -q -r tools/rebuild/python-runtime.requirements.txt
.venv/bin/python -c 'import psycopg; print("psycopg", psycopg.__version__)'
R3=/mnt/ssd/afldb-rem3-rebuild-20261114/cand
for d in afltables/fitzroy_core draftguru; do mkdir -p data/sources/$d; ls $R3/data/sources/$d; done
ls $R3/data/sources $R3/data/sources/*
