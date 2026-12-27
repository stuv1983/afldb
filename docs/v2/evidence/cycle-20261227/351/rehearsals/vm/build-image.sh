#!/usr/bin/env bash
# DEV host, as arm: builds c1227-351-qemu:1 (vm/Dockerfile) from the pinned base already present. The build is the only step with network (Ubuntu's archive).
set -uo pipefail; cd "$(dirname "$0")" || exit 2; [ "$(hostname)" = streamanator ] || { echo "REFUSED"; exit 2; }
B=sha256:d71c0b286c54a7cc48645aa8d4d9d0c57e4260128cb91a6fb18c29d7589205ba; docker image inspect "$B" > /dev/null || exit 1
docker build --build-arg "BASE=$B" --label cycle=20261227 --label stream=351 -t c1227-351-qemu:1 . > build.out 2>&1 || { tail -30 build.out; exit 1; }
docker image inspect -f 'IMAGE {{.Id}} {{.Size}}' c1227-351-qemu:1; docker run --rm --network none --name c1227-351-ver --entrypoint /bin/bash c1227-351-qemu:1 -c 'qemu-system-x86_64 --version | head -1; cat /k/name'
