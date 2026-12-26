#!/usr/bin/env bash
# Stream 406 (c1226): build the given designs one after the other in one heavy slot. usage: build-all.sh <ws> <tag> <design>...
A=/mnt/ssd/afldb-cycle-20261226/406; ws="$1"; tag="$2"; shift 2
exec /mnt/ssd/afldb-cycle-20261226/heavy.sh "406:builds-$ws-$tag" -- env AFLDB_406_IN_SLOT=1 bash -c 'cd '$A'; rc=0; for d in "${@:3}"; do ./build-serve.sh build "$1" "$d" "$2" || rc=1; done; echo ALL-BUILDS-DONE rc=$rc; exit $rc' _ "$ws" "$tag" "$@"
