# The two owner procedures and the DEV rollback, their own command lines, on a PRIVATE stand-in: own cluster 127.0.0.1:55751 whose superuser is `postgres` over a peer
# socket, a restore of a fresh read-only DEV dump in a database really named afldb_dev, a copy of the release DEV serves as a systemd USER unit on port 3700.
#   HEADSHA=<branch commit> d-standin.sh up | first-use | rollback | p426 | down      (all = up, first-use, rollback, p426)
source "$(dirname "$0")/d-env.sh"; R=$W/st; BIN=/usr/lib/postgresql/16/bin; SHIM=$R/shim; UD=$XDG_RUNTIME_DIR/systemd/user; P=c1227d-; SV=$W/src
EV=$SV/docs/v2/evidence; F=$R/F; REL=ef78be21cfed-269cml85JbJifzk4IrNIR
[ -n "${XDG_RUNTIME_DIR:-}" ] || export XDG_RUNTIME_DIR=/run/user/$(id -u); UD=$XDG_RUNTIME_DIR/systemd/user
SU() { env -i PATH=/usr/bin PGHOST=$R/sock PGPORT=55751 PGUSER=postgres /usr/bin/psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }
devenv() { sed -E 's/@[^/]*\//@127.0.0.1:55751\//' ; }
# run block <n> of a procedure: its own lines, printed, then executed one at a time. Substituted, and nothing else: the paths, the port, <stamp>
sub() { sed -E "s#/home/arm/projects/afldb/docs/v2/evidence#$W/ev#g; s#/home/arm/projects/afldb#$R/dev#g; s#/home/arm/afldb-419-firstuse-27dec#$F#; s#/home/arm/backups#$R/backups#; s#127.0.0.1:3100#127.0.0.1:3700#; s#<stamp>#${STAMP:-}#; s#ID=FILL-IN#ID=$(basename $(readlink -f $R/current))#"; }
block() { python3 -I -c 'import re,sys; print(re.findall(r"```bash\n(.*?)```", open(sys.argv[1],encoding="utf-8").read(), re.S)[int(sys.argv[2])])' "$1" "$2"; }
play() { local l; while IFS= read -r l; do [[ -z $l || $l = \#* ]] && continue; l=$(sed -E 's/ +# .*//; s/ +<- .*//' <<< "$l"); echo "\$ $l"; eval "$(sub <<< "$l")" 2>&1 < /dev/null | grep -viE 'postgres(ql)?://|password=' | sed "s#$W#W#g"; local rc=${PIPESTATUS[0]}; [ $rc = 0 ] || echo "exit=$rc"
    eval "$(grep -oE '^(C|F|D|E|ID)=[^;|]*|export I426_DB=[a-z_]*|; F=[^;]*' <<< "$l" | sed 's/^; //' | sub)" 2>/dev/null; done; }
prep() { export FU_DEV=$R/dev FU_SERVING=$R/current DR_ENV=$R/dev/.env DR_APP=$R/dev PATH=$SHIM:$PATH I426_ENV=$R/dev/.env; mkdir -p $R/backups; }
UI() { ( . $R/dev.env; export AFLDB_OWNER_DATABASE_URL; NODE_PATH=$SV/node_modules node $W/scripts/d419-ui.cjs "$@" ); echo "ui rc=$?"; }
FU419=$W/ev/cycle-20261227/data/419/FIRST-USE-DEV.md FU426=$W/ev/cycle-20261226/data/426/FIRST-USE-DEV.md
case "$1" in
all) R0=0; for x in up first-use rollback p426; do echo "### $x $(date -u +%FT%TZ)"; bash "$0" $x; r=$?; echo "### $x ended rc=$r"; [ $r = 0 ] || { R0=1; [ $x = up ] && break; }; done; exit $R0 ;;
first-use) prep; sed "s/55931/55751/g; s/3816/3700/g; s/afldb_v2_isolated/c1227d_standin/" $W/ev/cycle-20261224b/data/419/scripts/d419-ui.cjs > $W/scripts/d419-ui.cjs
  play < <(block $FU419 0); D=$(cat $F/dir.txt)
  try() { echo "\$ i419-first-use.sh ${*//$W/W}"; bash $F/i419-first-use.sh "$@" 2>&1 | sed "s#$W#W#g"; echo "exit=${PIPESTATUS[0]}"; }
  echo "-- negatives before the first run"; try run $D; echo "(the figures differ from the expected ones: FU_FILL=91)"; FU_FILL=91 try prepare $D-x $ID; echo "(another release id, and none)"; try prepare $D-w ef78be21cfed-269cml85JbJifzk4IrNIR; try prepare $D-w FILL-IN; try prepare $D-w; try run $D-x
  echo "-- the procedure"; play < <(block $FU419 1); try after $D; UI seed $R/ui; UI accept $R/ui http://127.0.0.1:3700 dob; play < <(block $FU419 2)
  echo "-- the optional reopen, then after"; UI reopen $R/ui http://127.0.0.1:3700 dob; try after $D
  echo "-- negatives after it"; try run $D; try prepare $D-y $ID; try prepare $D $ID; try state
  echo "INJECT one wrong flag, as counts that match no state"; SU -d afldb_dev -c "UPDATE players SET dob_disputed = true WHERE id = (SELECT min(id) FROM players WHERE NOT dob_disputed)"; try after $D; SU -d afldb_dev -c "UPDATE players p SET dob_disputed = false WHERE dob_disputed AND NOT EXISTS (SELECT 1 FROM data_issues d WHERE d.entity_id = p.id AND d.issue_type = 'dob_conflict' AND d.resolved_at IS NULL)"
  bash "$0" quiet ;;
quiet) prep; D=$(cat $F/dir.txt)
  SV1=${P}afldb-settle-afl-api.service; echo "-- a settle service that does not end in time: refused before the step starts"; /usr/bin/systemctl --user start --no-block $SV1; sleep 1; FU_WAIT=5 bash $F/i419-first-use.sh after $D; echo "exit=$?"
  echo "-- the same service ends while the script waits"; bash $F/i419-first-use.sh after $D; echo "exit=$?"
  echo "-- its last run failed"; /usr/bin/systemctl --user start --no-block $SV1; sleep 1; /usr/bin/systemctl --user kill $SV1; sleep 1; bash $F/i419-first-use.sh after $D; echo "exit=$?"; /usr/bin/systemctl --user reset-failed $SV1 ;;
rollback) prep; D=$(cat $F/dir.txt); A="SELECT 'state: birth dates '||count(dob)||', dob_conflict rows '||(SELECT count(*) FROM data_issues WHERE issue_type='dob_conflict')||', ledger rows '||(SELECT count(*) FROM data_issue_adjudications) FROM players"
  SU -d afldb_dev -c "$A"; : > $R/shim.log; mapfile -t L4 < <(block $FU419 3 | grep .)
  play < <(printf '%s\n' "${L4[@]:0:3}") | tee $R/rb.log; STAMP=$(grep -oP 'CANDIDATE-OK \K\S+' $R/rb.log); echo "stamp=$STAMP"; play < <(printf '%s\n' "${L4[@]:3:3}")
  play < <(printf '%s\n' "${L4[@]:6}"); SU -d afldb_dev -c "$A"; echo "the app's own sessions on the restored database: $(SU -d postgres -c "SELECT count(*)>0 FROM pg_stat_activity WHERE datname='afldb_dev' AND usename='afldb_app'")"
  for p in / /players /admin/login /clubs; do echo "GET $p $(curl -s -m 20 -o /dev/null -w '%{http_code}' http://127.0.0.1:3700$p)"; done; bash $F/dev-restore.sh facts afldb_dev $R/facts-restored.txt; cmp $R/facts-restored.txt $D/facts-before.txt && echo "FINGERPRINT EQUAL to the backup's"
  echo "-- and back again (unswap), then the start block"; sudo systemctl stop afldb.service; bash $F/dev-restore.sh unswap $STAMP; play < <(block $FU419 4); SU -d afldb_dev -c "$A"; echo "-- privileged calls made through the shims"; sort $R/shim.log | uniq -c ;;
extra) prep; STAMP=$(grep -oP 'CANDIDATE-OK \K\S+' $R/rb.log); H="curl -s --retry 30 --retry-delay 1 --retry-connrefused http://127.0.0.1:3700/api/health"   # after rollback, which leaves the restored candidate in place
  echo "-- a swap is refused while the site is up"; sudo systemctl start afldb.service; $H; echo; bash $F/dev-restore.sh swap $STAMP; echo "exit=$?"
  echo "-- the 24 Dec form of the health line (no retry), straight after a start"; for n in 1 2 3; do sudo systemctl stop afldb.service; sudo systemctl start afldb.service && curl -s http://127.0.0.1:3700/api/health; echo "curl exit=$?"; $H; echo; done; sudo systemctl stop afldb.service ;;
p426) prep; play < <(block $FU426 0); E=$R/backups/afldb-426-x; echo "-- the block for a count above zero, on this database without rows"; play < <(block $FU426 1)
  echo "INJECT one synthetic open and one synthetic resolved row"; SU -d afldb_dev -c "INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, resolved_at, resolution) SELECT 'player', id, 'dob_internal_conflict', 'warning', 'synthetic', '{\"version\": 2}', CASE WHEN rn = 2 THEN now() END, CASE WHEN rn = 2 THEN 'synthetic decision' END FROM (SELECT id, row_number() OVER (ORDER BY id) rn FROM players) p WHERE rn <= 2"
  sleep 61; play < <(block $FU426 1) ;;
up) set -e; install -d -m 700 $R $R/sock $SHIM $F $UD
  ( d=$(grep -m1 '^AFLDB_BACKUP_DATABASE_URL=' /home/arm/projects/afldb/.env | cut -d= -f2- | tr -d '"'); [[ $d =~ ^postgres(ql)?://([^:]+):([^@]*)@([^:/]+):?([0-9]*)/afldb_dev ]]
    printf -v PGPASSWORD '%b' "${BASH_REMATCH[3]//\%/\\x}"; export PGPASSWORD PGUSER=${BASH_REMATCH[2]} PGHOST=${BASH_REMATCH[4]} PGPORT=${BASH_REMATCH[5]:-5432} PGDATABASE=afldb_dev PGOPTIONS='-c default_transaction_read_only=on'
    $BIN/pg_dump -Fc -f $R/dev.dump ); echo "read-only DEV dump $(stat -c %s $R/dev.dump) bytes"
  bash $EV/cycle-20261224b/data/dev-restore/scripts/dev-restore.sh facts afldb_dev $R/facts-shared-dev.txt
  $BIN/initdb -D $R/pg -U postgres --locale=en_US.UTF-8 -E UTF8 -A scram-sha-256 --pwfile=<(head -c 24 /dev/urandom | base64) > $R/initdb.log
  printf 'local all postgres peer map=op\nhost all all 127.0.0.1/32 scram-sha-256\n' > $R/pg/pg_hba.conf; echo "op $(id -un) postgres" > $R/pg/pg_ident.conf
  printf "listen_addresses='127.0.0.1'\nport=55751\nunix_socket_directories='$R/sock'\ncluster_name='c1227d_standin'\nshared_buffers=512MB\nfsync=off\nsynchronous_commit=off\nfull_page_writes=off\n" >> $R/pg/postgresql.conf
  $BIN/pg_ctl -D $R/pg -w -l $R/pg.log start > /dev/null; : > $R/dev.env
  for x in owner:AFLDB_OWNER_DATABASE_URL app:DATABASE_URL import:AFLDB_IMPORT_DATABASE_URL backup:AFLDB_BACKUP_DATABASE_URL auth:AFLDB_AUTH_DATABASE_URL; do p=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
    : # OMITTED HERE: one line that created role afldb_${x%%:*} with the random password $p and wrote its connection URL to $R/dev.env. The evidence check refuses text of that shape; no value was in it.
  done; SU -d postgres -c 'GRANT pg_read_all_data TO afldb_backup'
  # the stand-in "DEV checkout": this branch's code, with the stand-in's .env
  git clone -q https://github.com/stuv1983/afldb.git $R/dev; git -C $R/dev checkout -q --detach $HEADSHA; cp $R/dev.env $R/dev/.env; ln -s $SV/.venv $R/dev/.venv; ln -s $SV/node_modules $R/dev/node_modules; mkdir -p $R/dev/data/sources/afltables; ln -s $SV/data/sources/afltables/club_lists $R/dev/data/sources/afltables/club_lists
  mkdir -p $R/rel/$(echo $HEADSHA | cut -c1-12)-standin; ln -s $R/rel/$(echo $HEADSHA | cut -c1-12)-standin $R/current
  cp -a /home/arm/afldb-releases/releases/$REL $R/release; find $R/release -name '.env*' -not -path '*/node_modules/*' -delete; echo "app build $(cat $R/release/.next/standalone/.next/BUILD_ID)"
  { cat $R/dev.env; echo "AFLDB_SESSION_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d '\n=+/')"; printf 'NODE_ENV=production\nHOSTNAME=127.0.0.1\nPORT=3700\nAFLDB_ENV=production\nAFLDB_BETA_GATE=off\nAFLDB_WORKERS=2\nAFLDB_POOL_MAX=4\nAFLDB_BASE_URL=http://127.0.0.1:3700\n'; } > $R/app.env
  # shims: `sudo -u postgres psql …` = clean environment, the stand-in's postgres over its peer socket; `[sudo] systemctl …` = the USER manager, units renamed. Anything else is refused.
  printf '#!/bin/bash\nif [ "$1 $2 $3" = "-u postgres psql" ]; then shift 3; echo "sudo -u postgres psql" >> %s/shim.log; exec env -i PATH=/usr/bin:/bin PGHOST=%s/sock PGPORT=55751 PGUSER=postgres /usr/bin/psql "$@"; fi\nif [ "$1" = systemctl ]; then shift; exec %s/systemctl "$@"; fi\necho "shim: sudo refused: $*" >&2; exit 1\n' $R $R $SHIM > $SHIM/sudo
  printf '#!/bin/bash\nv=$1; shift; echo "systemctl $v $*" >> %s/shim.log; exec /usr/bin/systemctl --user "$v" "${@/#/%s}"\n' $R $P > $SHIM/systemctl; chmod 700 $SHIM/*
  printf "[Service]\nType=simple\nWorkingDirectory=$R/release\nEnvironmentFile=$R/app.env\nUnsetEnvironment=AFLDB_OWNER_DATABASE_URL AFLDB_BACKUP_DATABASE_URL\nExecStart=$HOME/.nvm/versions/node/v22.23.2/bin/node deploy/server-cluster.mjs\nKillMode=mixed\nRestart=always\nRestartSec=5\n" > $UD/${P}afldb.service
  for u in afldb-settle-afl-api afldb-settle-afl-api-brownlow; do printf "[Service]\nType=oneshot\nExecStart=/bin/sleep 20\n" > $UD/$P$u.service; printf "[Timer]\nOnCalendar=daily\n" > $UD/$P$u.timer; done; systemctl --user daemon-reload
  DR_ENV=$R/dev/.env DR_APP=$SV PATH=$SHIM:$PATH bash $EV/cycle-20261224b/data/dev-restore/scripts/dev-restore.sh candidate $R/dev.dump $(sha256sum $R/dev.dump | cut -d' ' -f1) $R/facts-shared-dev.txt 2>&1 | tail -4 || true
  C=$(SU -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'afldb_dev_restore_%'"); SU -d postgres -c "ALTER DATABASE $C RENAME TO afldb_dev"
  systemctl --user start ${P}afldb.service ${P}afldb-settle-afl-api.timer ${P}afldb-settle-afl-api-brownlow.timer
  for i in $(seq 60); do curl -s http://127.0.0.1:3700/api/health | grep -q ok && break; sleep 1; done; curl -s http://127.0.0.1:3700/api/health; echo; echo STANDIN-UP ;;
down) systemctl --user stop ${P}afldb.service ${P}afldb-settle-afl-api{,-brownlow}.timer ${P}afldb-settle-afl-api{,-brownlow}.service; rm -f /run/user/1000/systemd/user/c1227d-afldb.service /run/user/1000/systemd/user/c1227d-afldb-settle-afl-api.service /run/user/1000/systemd/user/c1227d-afldb-settle-afl-api.timer /run/user/1000/systemd/user/c1227d-afldb-settle-afl-api-brownlow.service /run/user/1000/systemd/user/c1227d-afldb-settle-afl-api-brownlow.timer; systemctl --user daemon-reload; systemctl --user reset-failed "$P*" 2>/dev/null; $BIN/pg_ctl -D $R/pg -m fast stop; systemctl --user list-units --all "$P*" --no-legend | wc -l ;;
esac
