#!/usr/bin/env bash
# stream 351 run 2: rerun the 12 unit files that failed only on a missing psycopg, with a test venv from the pinned runtime requirements
W=/mnt/ssd/afldb-c1222b-351-candm; export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH; cd $W/srcN
python3 -m venv $W/venv-test && $W/venv-test/bin/pip install -q -r tools/rebuild/python-runtime.requirements.txt > $W/logs/venv-test.log 2>&1; echo "venv-test pip exit $?"
AFLDB_PYTHON=$W/venv-test/bin/python npx vitest run tests/after-siren-normalisation.test.ts tests/brownlow-season-artefact.test.ts tests/club-list-sources.test.ts tests/coach-reconciliation.test.ts tests/current-season-import.test.ts tests/draftguru-acquisition.test.ts tests/draftguru-import.test.ts tests/father-son-reconciliation.test.ts tests/fitzroy-core-import.test.ts tests/height-reconciliation.test.ts tests/reference-data.test.ts tests/sibling-reconciliation.test.ts > $W/logs/q-unit-rerun.log 2>&1; echo "rerun exit $?"
