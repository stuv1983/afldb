#!/usr/bin/env bash
# serve.sh start|stop : the current .next standalone build on 127.0.0.1:3650 against the disposable app DB
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
PORT=3650
if [ "$1" = start ]; then
  cd $W/src
  AFLDB_SESSION_SECRET=$(head -c 32 /dev/urandom | base64) AFLDB_REVALIDATE_SECRET=$(cat $W/revalidate.secret) \
    setsid nohup bash -c "source $W/env.sh; cd $W/src; node --import tsx tools/v2/isolated-pg.ts run afldb_v2_x411app_test -- env PORT=$PORT HOSTNAME=127.0.0.1 NODE_ENV=production ${SERVER_ENV:-} node .next/standalone/server.js" > $W/build-logs/serve-$(date +%H%M%S).log 2>&1 < /dev/null &
  for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:$PORT/api/health && break; sleep 1; done
  echo "up: $(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORT/api/health)"
else
  for pid in $(ss -ltnpH "sport = :$PORT" | grep -o "pid=[0-9]*" | cut -d= -f2 | sort -u); do kill $pid; done
  sleep 2; ss -ltn | grep -c ":$PORT " || true
fi
