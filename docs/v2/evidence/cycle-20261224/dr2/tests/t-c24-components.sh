#!/usr/bin/env bash
#
# D-R2 (c23b stream B; c24 stream K revision): generic-component tests of the off-host endpoint design on DISPOSABLE infrastructure.
# Synthetic data only. No production, no DEV database, no provider. Runs as an unprivileged user; needs no sudo.
#
#   t-dr2-components.sh <kit-dir> <work-root>
#
#   <kit-dir>    holds the bytes under test: offhost-pull.sh (main, F-B1 fixed), afldb-offhost-pull-daily.sh, offhost-receipt-check.sh
#                (repository copies, hashes printed), endpoint-restore-verify.sh and alarm-email.sh (kit proposals), fake-smtp.py
#   <work-root>  an existing directory owned by the caller; a fresh run-<UTC> directory is made inside it
#
# What it stands up, all inside run-<UTC>, all stopped on exit:
#   * a user-space sshd on 127.0.0.1:${T_SSH_PORT:-2275} with its own ed25519 host key, standing in for PRODUCTION's sshd;
#     its authorized_keys gives the endpoint's pull key exactly the production forced command
#     `restrict,from=...,command="rrsync -ro <published>"` (QUALIFY-OFFHOST §3; OWNER-PROCEDURE Phase 3);
#   * a dummy "published" directory with synthetic custom-format dumps of a synthetic PostgreSQL 16 database
#     (private cluster, socket only, port ${T_PG_SRC:-55875});
#   * the ENDPOINT side: a HOME with the pull key, the ops directory with the reviewed scripts, the copy directory;
#   * a throwaway restore cluster on port ${T_PG_RV:-55876} (socket only) created and deleted by endpoint-restore-verify.sh.
#
# The ssh client is reached through a PATH shim that adds `-F <run>/ssh_config` (port, dedicated known_hosts, BatchMode),
# because the daily wrapper fixes RSYNC_RSH and ssh(1) reads the passwd home, not $HOME. The shim changes no wrapper byte.
#
# Prints one "T<nn> PASS|FAIL <name> (rc=<rc>)" line per case and a final "SUMMARY pass=<p> fail=<f>"; exit 0 only if f=0.
#
set -uo pipefail
KIT="${1:-}"; ROOT="${2:-}"
[[ -d "$KIT" && -d "$ROOT" ]] || { echo "usage: t-dr2-components.sh <kit-dir> <work-root>" >&2; exit 2; }
KIT=$(cd "$KIT" && pwd); ROOT=$(cd "$ROOT" && pwd)
PGBIN="${AFLDB_V2_PG_BIN:-/usr/lib/postgresql/16/bin}"
SSHP="${T_SSH_PORT:-2275}"; PGS="${T_PG_SRC:-55875}"; PGR="${T_PG_RV:-55876}"
for f in offhost-pull.sh afldb-offhost-pull-daily.sh offhost-receipt-check.sh endpoint-restore-verify.sh alarm-email.sh fake-smtp.py; do [[ -f "$KIT/$f" ]] || { echo "missing $KIT/$f" >&2; exit 2; }; done
for b in /usr/sbin/sshd /usr/bin/rrsync /usr/bin/rsync "$PGBIN/initdb" "$PGBIN/pg_dump" "$PGBIN/pg_restore"; do
  [[ -x "$b" ]] || { echo "missing $b" >&2; exit 2; }
done
[[ "$(id -u)" != 0 ]] || { echo "run unprivileged" >&2; exit 2; }

W="$ROOT/run-$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -m 700 "$W" || exit 2
PASS=0; FAIL=0
flip() { python3 -I -c 'import sys; p, o = sys.argv[1], int(sys.argv[2]); f = open(p, "r+b"); f.seek(o); b = f.read(1); f.seek(o); f.write(bytes([b[0] ^ 0xff])); f.close()' "$1" "$2"; }
export -f flip 2> /dev/null
res() { # name rc ok(0/1)
  if [[ "$3" == 0 ]]; then PASS=$((PASS + 1)); printf 'T%02d PASS %s (rc=%s)\n' "$((PASS + FAIL))" "$1" "$2"
  else FAIL=$((FAIL + 1)); printf 'T%02d FAIL %s (rc=%s)\n' "$((PASS + FAIL))" "$1" "$2"; fi
}
# check <name> <expected rc | nz (any non-zero)> <extra condition (shell, $1 = run dir, evaluated after)> -- command...
check() {
  local name="$1" want="$2" cond="$3"; shift 4
  "$@" > "$W/last.out" 2>&1; local rc=$?
  { printf '===== %s (expected rc %s, got %s)\n' "$name" "$want" "$rc"; cat "$W/last.out"; } >> "$W/cases.log"
  if { [[ "$rc" == "$want" ]] || [[ "$want" == nz && "$rc" != 0 ]]; } && bash -c "$cond" _ "$W" > /dev/null 2>&1; then res "$name" "$rc" 0; else res "$name" "$rc" 1; fi
}

SSHD_PID=''; SRC_UP=0; SMTP_PID=''
cleanup() {
  [[ -n "$SSHD_PID" ]] && kill "$SSHD_PID" 2> /dev/null
  [[ -n "$SMTP_PID" ]] && kill "$SMTP_PID" 2> /dev/null
  [[ "$SRC_UP" == 1 ]] && "$PGBIN/pg_ctl" -D "$W/pg/data" -m fast -w stop > /dev/null 2>&1
  # endpoint-restore-verify.sh stops its own cluster; prove nothing of ours is left
  pgrep -u "$(id -u)" -f "$W/" > "$W/leftover-processes.txt" 2>&1 || true
}
trap cleanup EXIT

echo "RUN $W host=$(hostname) user=$(id -un) date=$(date -u +%FT%TZ)"
echo "BYTES UNDER TEST:"; (cd "$KIT" && sha256sum offhost-pull.sh afldb-offhost-pull-daily.sh offhost-receipt-check.sh endpoint-restore-verify.sh alarm-email.sh fake-smtp.py)
echo "TOOLS: $(/usr/bin/ssh -V 2>&1) | $(rsync --version | head -n 1) | $("$PGBIN/postgres" --version)"

# ---------------------------------------------------------------- setup
mkdir -p "$W"/{prod/published,sshd,m/home/.ssh,m/ops/state,m/dest,bin,pg/sock,alarm,rv,ret/src,ret/dest,scratch}
chmod 750 "$W/prod/published"   # production: root:afldb-backup-read 0750 (review-fixes-r7 backup/install-backup.sh:121)
chmod 700 "$W/m/dest"           # QUALIFY-OFFHOST §3: arm, 0700
chmod 700 "$W"/m/home "$W"/m/home/.ssh "$W"/pg/sock
echo "outside the forced-command root" > "$W/prod/SENTINEL-OUTSIDE"
cp "$KIT/offhost-pull.sh" "$KIT/afldb-offhost-pull-daily.sh" "$W/m/ops/"
ssh-keygen -q -t ed25519 -N '' -C t-prod-hostkey -f "$W/sshd/host_ed25519"
ssh-keygen -q -t ed25519 -N '' -C t-endpoint-pull -f "$W/m/home/.ssh/afldb_backup_pull"   # generated "on M"
ssh-keygen -q -t ed25519 -N '' -C t-wrong-source -f "$W/scratch/other_key"
ssh-keygen -q -t ed25519 -N '' -C t-unlisted -f "$W/scratch/unlisted_key"
FC="/usr/bin/rrsync -ro $W/prod/published"
{ printf 'restrict,from="127.0.0.1",command="%s" %s\n' "$FC" "$(cat "$W/m/home/.ssh/afldb_backup_pull.pub")"
  printf 'restrict,from="192.0.2.1",command="%s" %s\n' "$FC" "$(cat "$W/scratch/other_key.pub")"; } > "$W/sshd/authorized_keys"
chmod 600 "$W/sshd/authorized_keys"
cat > "$W/sshd/sshd_config" <<EOF
# TEST-ONLY user-space sshd (stands in for production's sshd). StrictModes is off only because the stream directory's parent
# is group-writable; nothing else here relaxes the production design.
Port $SSHP
ListenAddress 127.0.0.1
HostKey $W/sshd/host_ed25519
PidFile $W/sshd/sshd.pid
AuthorizedKeysFile $W/sshd/authorized_keys
AllowUsers $(id -un)
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
UsePAM no
PermitRootLogin no
PermitUserEnvironment no
StrictModes no
LogLevel VERBOSE
EOF
printf '[127.0.0.1]:%s %s\n' "$SSHP" "$(cut -d' ' -f1,2 "$W/sshd/host_ed25519.pub")" > "$W/m/known_hosts"
cat > "$W/ssh_config" <<EOF
Host *
  Port $SSHP
  UserKnownHostsFile $W/m/known_hosts
  GlobalKnownHostsFile /dev/null
  StrictHostKeyChecking yes
  BatchMode yes
  IdentitiesOnly yes
EOF
printf '#!/bin/sh\nexec /usr/bin/ssh -F %s "$@"\n' "$W/ssh_config" > "$W/bin/ssh"; chmod 755 "$W/bin/ssh"
# notification dry-run hooks: the alarm route is AFLDB_ALARM_CMD reading the message on stdin (same contract as alarm-email.sh)
printf '#!/bin/sh\n{ echo "--- alarm $(date -u +%%FT%%TZ)"; cat; } >> %s/alarm/captured.txt\n' "$W" > "$W/bin/alarm-capture.sh"
printf '#!/bin/sh\ncat > /dev/null; exit 1\n' > "$W/bin/alarm-broken.sh"; chmod 755 "$W/bin/alarm-capture.sh" "$W/bin/alarm-broken.sh"
TPATH="$W/bin:$PGBIN:/usr/bin:/bin"
ENVW=(env -i HOME="$W/m/home" LOGNAME="$(id -un)" PATH="$TPATH" AFLDB_OPS="$W/m/ops" AFLDB_OFFHOST_DEST="$W/m/dest" AFLDB_PROD_SSH="$(id -un)@127.0.0.1")
FP=$(ssh-keygen -lf "$W/sshd/host_ed25519.pub" | cut -d' ' -f2); echo "TEST PRODUCTION HOST KEY $FP"

# synthetic "production" database and dumps
"$PGBIN/initdb" -D "$W/pg/data" -A peer -E UTF8 --locale=C.UTF-8 > "$W/pg/initdb.log" 2>&1 || { echo "initdb failed"; exit 1; }
"$PGBIN/pg_ctl" -D "$W/pg/data" -l "$W/pg/pg.log" -w -o "-c listen_addresses='' -c unix_socket_directories='$W/pg/sock' -p $PGS" start > /dev/null || { echo "pg start failed"; exit 1; }
SRC_UP=1
SPSQL=("$PGBIN/psql" -X -q -A -t -v ON_ERROR_STOP=1 -h "$W/pg/sock" -p "$PGS" -d afldb_prod)
"$PGBIN/createdb" -h "$W/pg/sock" -p "$PGS" afldb_prod
"${SPSQL[@]}" <<'SQL'
CREATE ROLE afldb_app_synthetic NOLOGIN;
CREATE EXTENSION pg_trgm;
CREATE SCHEMA afldb_meta;
CREATE TABLE afldb_meta.schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now(), duration_ms integer NOT NULL);
INSERT INTO afldb_meta.schema_migrations (name, checksum, duration_ms) VALUES ('001_synthetic.sql', 'x', 1), ('002_synthetic.sql', 'y', 1), ('119_synthetic.sql', 'z', 1);
CREATE TABLE public.players (id int PRIMARY KEY, name text NOT NULL, born date);
INSERT INTO public.players SELECT g, 'Synthetic Player ' || g, CASE WHEN g % 7 = 0 THEN NULL ELSE date '1990-01-01' + g END FROM generate_series(1, 1000) g;
CREATE INDEX players_name_trgm ON public.players USING gin (name gin_trgm_ops);
CREATE TABLE public.auth_users (id int PRIMARY KEY, email text NOT NULL);
INSERT INTO public.auth_users VALUES (1, 'synthetic@example.invalid');
GRANT SELECT ON public.players TO afldb_app_synthetic;
SQL
EXPECTED_ROWS=$("${SPSQL[@]}" -c "SELECT (SELECT count(*) FROM afldb_meta.schema_migrations) + (SELECT count(*) FROM public.players) + (SELECT count(*) FROM public.auth_users)")
echo "SYNTHETIC SOURCE rows=$EXPECTED_ROWS (3 ledger + 1000 players + 1 auth_users)"
# mel_stamp <minutes ago>: a name stamp in the source's local zone, as backup.sh writes it
mel_stamp() { TZ=Australia/Melbourne date -d "@$(( $(date +%s) - $1 * 60 ))" +%Y%m%d-%H%M%S; }
mkdump() { # <dir> <name>: a real custom-format dump plus its one-line sidecar, as scheduled-backup.sh publishes them
  "$PGBIN/pg_dump" -Fc -h "$W/pg/sock" -p "$PGS" -d afldb_prod -f "$1/$2" && (cd "$1" && sha256sum "$2" > "$2.sha256")
}
D1="afldb_prod-$(mel_stamp 30).dump"; mkdump "$W/prod/published" "$D1"
H1=$(cut -d' ' -f1 "$W/prod/published/$D1.sha256")
echo "SOURCE DUMP $D1 sha256=$H1 bytes=$(stat -c %s "$W/prod/published/$D1")"

# ---------------------------------------------------------------- A. user-space sshd
check "sshd config test (sshd -t)" 0 'true' -- /usr/sbin/sshd -t -f "$W/sshd/sshd_config"
/usr/sbin/sshd -f "$W/sshd/sshd_config" -E "$W/sshd/sshd.log"; sleep 1
SSHD_PID=$(cat "$W/sshd/sshd.pid" 2> /dev/null)
check "sshd listening on 127.0.0.1:$SSHP with its own host key" 0 "ss -ltn | grep -q '127.0.0.1:$SSHP '" -- kill -0 "${SSHD_PID:-0}"
check "host key pinned: ssh-keyscan key equals the test host key" 0 "grep -q '$(cut -d' ' -f2 "$W/sshd/host_ed25519.pub")' \"\$1/last.out\"" -- ssh-keyscan -p "$SSHP" -t ed25519 127.0.0.1

# ---------------------------------------------------------------- B. forced-command restricted key: fetch only
K=(-i "$W/m/home/.ssh/afldb_backup_pull")
check "restricted key: a shell command is refused by rrsync (no uid= output)" nz '! grep -q "uid=" "$1/last.out"' -- "$W/bin/ssh" "${K[@]}" "$(id -un)@127.0.0.1" id
check "restricted key: remote port forwarding is refused (restrict)" 255 'grep -qi "forwarding failed\|remote port forwarding failed" "$1/last.out"' -- timeout 20 "$W/bin/ssh" "${K[@]}" -N -o ExitOnForwardFailure=yes -R "127.0.0.1:$((SSHP + 4)):127.0.0.1:$SSHP" "$(id -un)@127.0.0.1"
echo "push attempt" > "$W/scratch/push.txt"
check "restricted key: an rsync PUSH is refused by rrsync -ro, nothing written" nz '[ ! -e "$1/prod/published/push.txt" ]' -- env RSYNC_RSH="$W/bin/ssh ${K[*]}" rsync "$W/scratch/push.txt" "$(id -un)@127.0.0.1:/"
check "restricted key: '..' cannot leave the forced-command root" 0 '! grep -q SENTINEL-OUTSIDE "$1/last.out"' -- bash -c 'RSYNC_RSH="$1" rsync --list-only "$2:../" 2>&1; RSYNC_RSH="$1" rsync --list-only "$2:/../" 2>&1; exit 0' _ "$W/bin/ssh ${K[*]}" "$(id -un)@127.0.0.1"
check "restricted key: listing the published root works (fetch is allowed)" 0 "grep -q '$D1' \"\$1/last.out\"" -- env RSYNC_RSH="$W/bin/ssh ${K[*]}" rsync --list-only "$(id -un)@127.0.0.1:/"
check "from= mismatch: a listed key used from a non-listed source is refused" 255 'true' -- "$W/bin/ssh" -i "$W/scratch/other_key" "$(id -un)@127.0.0.1" true
check "unlisted key is refused" 255 'true' -- "$W/bin/ssh" -i "$W/scratch/unlisted_key" "$(id -un)@127.0.0.1" true
check "sshd log records the from= refusal" 0 'true' -- grep -F "with correct key but not from a permitted host (host=127.0.0.1, ip=127.0.0.1, required=192.0.2.1)" "$W/sshd/sshd.log"
check "wrong host key is refused (known_hosts pinning)" 255 'true' -- /usr/bin/ssh -F "$W/ssh_config" -o UserKnownHostsFile=/dev/null "${K[@]}" "$(id -un)@127.0.0.1" true

# ---------------------------------------------------------------- C. the daily wrapper, end to end, through the restricted key
LOGF="$W/m/ops/state/offhost-pull.log"
check "daily wrapper pulls the new dump: exit 0" 0 'true' -- "${ENVW[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
RUN1=$(sed -n 's/.* BEGIN run=\([^ ]*\) .*/\1/p' "$LOGF" | tail -n 1)
check "log: RECEIVED with the source sha256, then END rc=0, then RECEIPT" 0 'true' -- bash -c '
  l="$1"; r="$2"; d="$3"; h="$4"
  grep -q " RECEIVED run=$r dump=$d sha256=$h " "$l" && grep -q " END run=$r rc=0$" "$l" && grep -q " RECEIPT run=$r dump=$d sha256=$h " "$l" &&
  [ "$(grep -n " RECEIVED run=$r " "$l" | cut -d: -f1)" -lt "$(grep -n " END run=$r " "$l" | cut -d: -f1)" ] &&
  [ "$(grep -n " END run=$r " "$l" | cut -d: -f1)" -lt "$(grep -n " RECEIPT run=$r " "$l" | cut -d: -f1)" ]' _ "$LOGF" "$RUN1" "$D1" "$H1"
check "copy is 0600 and re-hashes to the source sha256" 0 'true' -- bash -c '
  [ "$(stat -c %a "$1/$2")" = 600 ] && [ "$(sha256sum < "$1/$2" | cut -d" " -f1)" = "$3" ]' _ "$W/m/dest" "$D1" "$H1"
# F-B1 (c23b finding, FIXED on main by 398fad96): rsync -a gives <dest> the SOURCE root's mode (production's published directory
# is 0750), so offhost-pull.sh re-asserts 0700 after rsync. c23b's T16 recorded 750 against the pre-fix bytes; with main's bytes
# the copy directory must stay 0700 (QUALIFY-OFFHOST §3).
check "F-B1 fixed: after a pull from a 0750 published root the copy directory is still 0700" 0 '[ "$(stat -c %a "$1/m/dest")" = 700 ]' -- true
sleep 1
check "second run with nothing new: exit 0" 0 'true' -- "${ENVW[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
RUN2=$(sed -n 's/.* BEGIN run=\([^ ]*\) .*/\1/p' "$LOGF" | tail -n 1)
check "second run: HELD only (possession), no RECEIVED and no RECEIPT" 0 'true' -- bash -c '
  ! grep -q " RECEIVED run=$2 " "$1" && ! grep -q " RECEIPT run=$2 " "$1" && grep -q " HELD run=$2 dump=$3 " "$1"' _ "$LOGF" "$RUN2" "$D1"
D2="afldb_prod-$(mel_stamp 20).dump"; mkdump "$W/prod/published" "$D2"; cp -p "$W/prod/published/$D2" "$W/prod/published/$D2.sha256" "$W/m/dest/"
sleep 1
check "pre-placed dump (already in the copy directory before the run): exit 0" 0 'true' -- "${ENVW[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
RUN3=$(sed -n 's/.* BEGIN run=\([^ ]*\) .*/\1/p' "$LOGF" | tail -n 1)
check "pre-placed dump is never a receipt (no RECEIVED/RECEIPT for it)" 0 'true' -- bash -c '
  ! grep -q " RECEIVED run=$2 dump=$3 " "$1" && ! grep -q " RECEIPT run=$2 dump=$3 " "$1"' _ "$LOGF" "$RUN3" "$D2"

# ---------------------------------------------------------------- D. integrity: negative controls (each bad dump removed from the source afterwards)
neg() { # <label> <name> <prep shell> <expected reason substring>
  local label="$1" n="$2" prep="$3" why="$4"
  bash -c "$prep" _ "$W/prod/published" "$n" "$PGBIN" "$W/pg/sock" "$PGS"
  sleep 1
  check "$label: wrapper fails (alarm route called, exit 1)" 1 'true' -- "${ENVW[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
  local r; r=$(sed -n 's/.* BEGIN run=\([^ ]*\) .*/\1/p' "$LOGF" | tail -n 1)
  check "$label: quarantined ($why), never RECEIVED, END rc=1, no RECEIPT" 0 'true' -- bash -c '
    [ -f "$1/quarantine/$3" ] && [ ! -f "$1/$3" ] && grep -q "FAILED verification ($5" "$2" && grep -q " END run=$4 rc=1$" "$2" &&
    ! grep -q " RECEIVED run=$4 " "$2" && ! grep -q " RECEIPT run=$4 " "$2"' _ "$W/m/dest" "$LOGF" "$n" "$r" "$why"
  rm -f "$W/prod/published/$n" "$W/prod/published/$n.sha256"
}
N3="afldb_prod-$(mel_stamp 15).dump"
neg "corrupted dump (one byte flipped after the sidecar was written)" "$N3" \
  '"$3/pg_dump" -Fc -h "$4" -p "$5" -d afldb_prod -f "$1/$2" && (cd "$1" && sha256sum "$2" > "$2.sha256") &&
   flip "$1/$2" 200' "hash or archive check"
N4="afldb_prod-$(mel_stamp 14).dump"
neg "sidecar naming a different file" "$N4" \
  '"$3/pg_dump" -Fc -h "$4" -p "$5" -d afldb_prod -f "$1/$2" && (cd "$1" && sha256sum "$2" | sed "s/  .*/  other.dump/" > "$2.sha256")' "sidecar does not name this dump"
N5="afldb_prod-$(mel_stamp 13).dump"
neg "truncated archive with a matching sidecar" "$N5" \
  '"$3/pg_dump" -Fc -h "$4" -p "$5" -d afldb_prod -f "$1/$2.full" && head -c 2000 "$1/$2.full" > "$1/$2" && rm -f "$1/$2.full" && (cd "$1" && sha256sum "$2" > "$2.sha256")' "hash or archive check"
N6="afldb_prod-$(TZ=Australia/Melbourne date -d '@'$(( $(date +%s) + 7200 )) +%Y%m%d-%H%M%S).dump"
neg "dump stamped two hours in the future" "$N6" \
  '"$3/pg_dump" -Fc -h "$4" -p "$5" -d afldb_prod -f "$1/$2" && (cd "$1" && sha256sum "$2" > "$2.sha256")' "stamped in the future"
check "alarm route received one message per failed run (4)" 0 '[ "$(grep -c "^--- alarm" "$1/alarm/captured.txt")" = 4 ] && grep -q "AFLDB off-host pull failed rc=1" "$1/alarm/captured.txt"' -- true
rm -rf "$W/m/dest/quarantine"   # our own synthetic quarantine; a real one is kept for the operator
sleep 1
check "after the bad dumps leave the source, the next run is clean (exit 0)" 0 'true' -- "${ENVW[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"

# ---------------------------------------------------------------- E. retention (offhost-pull.sh directly, local source, --keep 3)
RS="$W/ret/src"; RD="$W/ret/dest"; P=(env -i PATH="$TPATH" bash "$KIT/offhost-pull.sh" "$RS/" "$RD")
for i in 50 49 48 47 46; do n="afldb_prod-$(mel_stamp $i).dump"; cp "$W/prod/published/$D1" "$RS/$n"; (cd "$RS" && sha256sum "$n" > "$n.sha256"); done
check "retention: seeding pull of 5 dumps with --keep 3 prunes to 3 (exit 0)" 0 '[ "$(ls -1 "$1/ret/dest"/*.dump | wc -l)" = 3 ] && [ "$(ls -1a "$1/ret/dest" | grep -c "^\.verified-")" = 3 ]' -- "${P[@]}" --keep 3
rm -f "$RS"/*   # production's own retention is shorter than the endpoint's: pruned copies are not re-offered
i=3; for m in $(ls -1a "$RD" | grep '^\.verified-' | sort); do touch -d "$i days ago" "$RD/$m"; i=$((i - 1)); done
OLDEST=$(ls -1a "$RD" | grep '^\.verified-' | sort | head -n 1); OLDEST=${OLDEST#.verified-}
n="afldb_prod-$(mel_stamp 40).dump"; cp "$W/prod/published/$D1" "$RS/$n"; (cd "$RS" && sha256sum "$n" > "$n.sha256")
check "retention: one new dump verified, the dump verified longest ago is removed (exit 0)" 0 "[ ! -e \"\$1/ret/dest/$OLDEST\" ] && [ -e \"\$1/ret/dest/$n\" ] && [ \"\$(ls -1 \"\$1/ret/dest\"/*.dump | wc -l)\" = 3 ]" -- "${P[@]}" --keep 3
rm -f "$RS"/*
# offhost-pull.sh lists the flood batch as markers newer than this run's start SECOND (find -newermt "@<epoch>"): a marker the
# previous run wrote within that same wall-clock second would be listed too (INFO I-B2; runs are a day apart in production).
sleep 1
for i in 39 38 37 36; do n="afldb_prod-$(mel_stamp $i).dump"; cp "$W/prod/published/$D1" "$RS/$n"; (cd "$RS" && sha256sum "$n" > "$n.sha256"); done
check "retention: a flood of 4 new dumps (limit 3) sets .retention-hold, deletes nothing, exit 1" 1 '[ -f "$1/ret/dest/.retention-hold" ] && [ "$(ls -1 "$1/ret/dest"/*.dump | wc -l)" = 7 ] && [ "$(grep -c "^afldb_prod-" "$1/ret/dest/.retention-hold")" = 4 ]' -- "${P[@]}" --keep 3
check "retention: the hold persists on the next unchanged run (exit 1, nothing deleted)" 1 '[ "$(ls -1 "$1/ret/dest"/*.dump | wc -l)" = 7 ] && grep -q "retention hold in force" "$1/last.out"' -- "${P[@]}" --keep 3
cp "$RD/.retention-hold" "$W/scratch/retention-hold.copy"; { echo "----- .retention-hold as the operator finds it"; cat "$RD/.retention-hold"; } >> "$W/cases.log"
rm -f "$RD/.retention-hold"
check "retention: after the operator removes the hold, normal retention resumes (3 kept, exit 0)" 0 '[ "$(ls -1 "$1/ret/dest"/*.dump | wc -l)" = 3 ]' -- "${P[@]}" --keep 3

# The F-B1 fix is on main (c23b proposal T36-T37 retired): the bytes under test must be main's fixed script, and a failed pull
# (unreadable source file, rsync exit 23) must also leave the copy directory 0700.
check "offhost-pull.sh under test carries the F-B1 fix (chmod 700 after rsync, before any exit)" 0 'true' -- grep -q '^chmod 700 "$DEST"$' "$KIT/offhost-pull.sh"
mkdir -m 750 "$W/scratch/fb1-src"; mkdir -m 700 "$W/scratch/fb1-dest"; n="afldb_prod-$(mel_stamp 35).dump"
cp "$W/prod/published/$D1" "$W/scratch/fb1-src/$n"; (cd "$W/scratch/fb1-src" && sha256sum "$n" > "$n.sha256")
n2="afldb_prod-$(mel_stamp 34).dump"; cp "$W/prod/published/$D1" "$W/scratch/fb1-src/$n2"; (cd "$W/scratch/fb1-src" && sha256sum "$n2" > "$n2.sha256"); chmod 000 "$W/scratch/fb1-src/$n2"
check "F-B1: a FAILED pull (unreadable source file) exits 1 and still leaves the copy directory 0700" 1 '[ "$(stat -c %a "$1/scratch/fb1-dest")" = 700 ] && grep -q "rsync failed (exit 23)" "$1/last.out"' -- env -i PATH="$TPATH" bash "$KIT/offhost-pull.sh" "$W/scratch/fb1-src/" "$W/scratch/fb1-dest"
chmod 600 "$W/scratch/fb1-src/$n2"

# ---------------------------------------------------------------- F. restore verification on the endpoint (throwaway cluster)
RV=(env -i PATH="$TPATH" HOME="$W/m/home" AFLDB_RV_SELF=1 AFLDB_RV_PGBIN="$PGBIN" AFLDB_RV_WORK="$W/rv" AFLDB_RV_PORT="$PGR" AFLDB_RV_LOG="$W/rv/restore-verify.log")
check "restore-verify: newest verified copy restores; ledger, tables and exact rows match the source" 0 "grep -q 'RESTORE-VERIFY PASS dump=afldb_prod-.* ledger_rows=3 ledger_head=119_synthetic.sql tables=3 rows=$EXPECTED_ROWS ' \"\$1/last.out\"" -- "${RV[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" bash "$KIT/endpoint-restore-verify.sh" "$W/m/dest"
check "restore-verify: the named dump $D1 restores (sha256 printed is the source's)" 0 "grep -q 'RESTORE-VERIFY PASS dump=$D1 sha256=$H1 ' \"\$1/last.out\"" -- "${RV[@]}" bash "$KIT/endpoint-restore-verify.sh" "$W/m/dest" "$D1"
mkdir -p "$W/scratch/bad1" "$W/scratch/bad2"
cp -p "$W/m/dest/$D1" "$W/m/dest/$D1.sha256" "$W/scratch/bad1/"; flip "$W/scratch/bad1/$D1" 300
check "restore-verify negative: a corrupted copy FAILs on sha256 before any restore (exit 1, alarm)" 1 'grep -q "RESTORE-VERIFY FAIL .*reason=sha256 of the copy" "$1/last.out" && grep -q "endpoint restore verification FAILED" "$1/alarm/captured.txt"' -- "${RV[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" bash "$KIT/endpoint-restore-verify.sh" "$W/scratch/bad1" "$D1"
head -c 3000 "$W/m/dest/$D1" > "$W/scratch/bad2/$D1"; (cd "$W/scratch/bad2" && sha256sum "$D1" > "$D1.sha256")
check "restore-verify negative: a truncated archive with a matching sidecar FAILs in pg_restore (exit 1)" 1 'grep -q "RESTORE-VERIFY FAIL .*reason=pg_restore failed" "$1/last.out"' -- "${RV[@]}" bash "$KIT/endpoint-restore-verify.sh" "$W/scratch/bad2" "$D1"
mkdir -p "$W/scratch/bad3"; ln -s "$W/m/dest/$D1" "$W/scratch/bad3/$D1"; cp -p "$W/m/dest/$D1.sha256" "$W/scratch/bad3/"
check "restore-verify negative: a dump that is a symlink is refused, never followed (exit 1)" 1 'grep -q "RESTORE-VERIFY FAIL .*reason=dump or sidecar is not a regular file" "$1/last.out"' -- "${RV[@]}" bash "$KIT/endpoint-restore-verify.sh" "$W/scratch/bad3" "$D1"
check "restore-verify: refuses to run as a non-root user outside test mode (exit 2)" 2 'grep -q "run as root" "$1/last.out"' -- env -i PATH="$TPATH" bash "$KIT/endpoint-restore-verify.sh" "$W/m/dest"
check "restore-verify: every work directory removed and no throwaway cluster left running" 0 '[ -z "$(ls -A "$1/rv" | grep -v "^restore-verify.log$")" ] && ! pgrep -u "$(id -u)" -f "$1/rv/" > /dev/null' -- true

# ---------------------------------------------------------------- G. notification dry-run: hook failure and no hook
"$PGBIN/pg_dump" -Fc -h "$W/pg/sock" -p "$PGS" -d afldb_prod -f "$W/prod/published/afldb_prod-$(mel_stamp 12).dump"   # no sidecar -> pending, not a failure
N7="afldb_prod-$(mel_stamp 11).dump"; mkdump "$W/prod/published" "$N7"; flip "$W/prod/published/$N7" 250
sleep 1
check "alarm hook that itself fails: wrapper exits 4 (alarm delivery failure is visible)" 4 'true' -- "${ENVW[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-broken.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
rm -rf "$W/m/dest/quarantine"; sleep 1
check "no alarm route configured: wrapper exits 3 and still writes state/alarms.log (6th entry)" 3 '[ "$(grep -c "^AFLDB off-host pull failed rc=1" "$1/m/ops/state/alarms.log")" = 6 ]' -- "${ENVW[@]}" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
check "restore-verify alarm hook that fails: exit 4" 4 'true' -- "${RV[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-broken.sh" bash "$KIT/endpoint-restore-verify.sh" "$W/scratch/bad1" "$D1"

# ---------------------------------------------------------------- H. the proposed alarm sender (kit/alarm-email.sh), against a fake relay
# relay_bodies <capture>: the DECODED text of every captured message (long alarm lines are sent quoted-printable)
relay_bodies() { python3 -I -c 'import sys, email
from email import policy
for chunk in open(sys.argv[1], encoding="utf-8").read().split("=====END\n"):
    lines = [l for l in chunk.splitlines() if not l.startswith("AUTH user=")]
    if lines: print(email.message_from_string("\n".join(lines) + "\n", policy=policy.default).get_content())' "$1"; }
export -f relay_bodies
SMP=$((SSHP + 1)); python3 -I "$KIT/fake-smtp.py" "$SMP" "$W/alarm/relay-captured.txt" > "$W/alarm/fake-smtp.log" 2>&1 & SMTP_PID=$!
sleep 1
mkdir -m 700 "$W/m/alarmcfg"; cp "$KIT/alarm-email.sh" "$W/m/ops/alarm-email.sh"; chmod 755 "$W/m/ops/alarm-email.sh"
AE="$W/m/ops/alarm-smtp.env"
printf 'AFLDB_SMTP_HOST=127.0.0.1
AFLDB_SMTP_PORT=%s
AFLDB_SMTP_USER=t-endpoint-relay-user
AFLDB_SMTP_PASS=t-not-a-real-secret-7Q
AFLDB_ALARM_FROM=alarm@example.invalid
AFLDB_ALARM_TO=owner@example.invalid
' "$SMP" > "$AE"
chmod 644 "$AE"
check "alarm sender: an env file that is not 0600 is refused, nothing sent (exit 1)" 1 'grep -q "must be a regular file owned by uid" "$1/last.out" && [ ! -e "$1/alarm/relay-captured.txt" ]' -- bash -c 'echo test | "$1"' _ "$W/m/ops/alarm-email.sh"
chmod 600 "$AE"
check "alarm sender: dry run composes the message, sends nothing, never prints the password (exit 0)" 0 'grep -q "^Subject: AFLDB alarm from " "$1/last.out" && grep -q "dry-run body" "$1/last.out" && ! grep -q "t-not-a-real-secret" "$1/last.out" && [ ! -e "$1/alarm/relay-captured.txt" ]' -- bash -c 'echo "dry-run body" | AFLDB_ALARM_DRYRUN=1 "$1"' _ "$W/m/ops/alarm-email.sh"
check "alarm sender: TLS is required by default (the relay offers no STARTTLS: not sent, exit 1)" 1 'grep -q "NOT sent: SMTPNotSupportedError" "$1/last.out" && [ ! -e "$1/alarm/relay-captured.txt" ]' -- bash -c 'echo "tls body" | "$1"' _ "$W/m/ops/alarm-email.sh"
check "alarm sender: the plaintext test switch is refused for any host but 127.0.0.1 (exit 2)" 2 'grep -q "allowed only for 127.0.0.1" "$1/last.out"' -- bash -c 'sed "s/^AFLDB_SMTP_HOST=.*/AFLDB_SMTP_HOST=relay.example.invalid/" "$2" > "$2.other"; chmod 600 "$2.other"; echo x | AFLDB_ALARM_ENV="$2.other" AFLDB_ALARM_TEST_PLAINTEXT=1 "$1"' _ "$W/m/ops/alarm-email.sh" "$AE"
check "alarm sender: delivers to the relay (test plaintext, 127.0.0.1), logs in, exit 0" 0 'grep -q "^AUTH user=t-endpoint-relay-user$" "$1/alarm/relay-captured.txt" && relay_bodies "$1/alarm/relay-captured.txt" | grep -q "relay body" && ! grep -q "t-not-a-real-secret" "$1/alarm/relay-captured.txt"' -- bash -c 'echo "relay body" | AFLDB_ALARM_TEST_PLAINTEXT=1 "$1"' _ "$W/m/ops/alarm-email.sh"
check "alarm sender: relay unreachable, not sent (exit 1)" 1 'grep -q "NOT sent: ConnectionRefusedError" "$1/last.out"' -- bash -c 'sed "s/^AFLDB_SMTP_PORT=.*/AFLDB_SMTP_PORT=$3/" "$2" > "$2.down"; chmod 600 "$2.down"; echo x | AFLDB_ALARM_ENV="$2.down" AFLDB_ALARM_TEST_PLAINTEXT=1 "$1"' _ "$W/m/ops/alarm-email.sh" "$AE" "$((SSHP + 2))"
rm -rf "$W/m/dest/quarantine"; sleep 1
check "end to end: a failed pull (corrupt dump) reaches the relay through AFLDB_ALARM_CMD=<ops>/alarm-email.sh (wrapper exit 1)" 1 'relay_bodies "$1/alarm/relay-captured.txt" | grep -q "AFLDB off-host pull failed rc=1"' -- "${ENVW[@]}" AFLDB_ALARM_TEST_PLAINTEXT=1 AFLDB_ALARM_CMD="$W/m/ops/alarm-email.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
check "end to end: a failed restore verification reaches the relay (exit 1)" 1 'relay_bodies "$1/alarm/relay-captured.txt" | grep -q "endpoint restore verification FAILED"' -- "${RV[@]}" AFLDB_ALARM_TEST_PLAINTEXT=1 AFLDB_ALARM_ENV="$AE" AFLDB_ALARM_CMD="$W/m/ops/alarm-email.sh" bash "$KIT/endpoint-restore-verify.sh" "$W/scratch/bad1" "$D1"

# ---------------------------------------------------------------- I. failure paths not covered in c23b (c24 stream K)
check "offhost-pull: a relative <dest-dir> is refused (exit 2)" 2 'true' -- env -i PATH="$TPATH" bash "$KIT/offhost-pull.sh" "$W/prod/published/" relative-dest
check "offhost-pull: a missing <dest-dir> (unmounted disk) fails and is NOT created (exit 1)" 1 '[ ! -e "$1/scratch/not-mounted" ]' -- env -i PATH="$TPATH" bash "$KIT/offhost-pull.sh" "$W/prod/published/" "$W/scratch/not-mounted"
check "offhost-pull: --keep 0 is refused (exit 2)" 2 'true' -- env -i PATH="$TPATH" bash "$KIT/offhost-pull.sh" "$W/prod/published/" "$W/m/dest" --keep 0
rm -rf "$W/m/dest/quarantine"; sleep 1
NA=$(grep -c '^AFLDB off-host pull failed' "$W/m/ops/state/alarms.log")
check "wrapper: production unreachable (connection refused) fails, alarms, no RECEIPT (exit 1)" 1 'true' -- "${ENVW[@]}" AFLDB_PROD_SSH="$(id -un)@127.0.0.2" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
RUNU=$(sed -n 's/.* BEGIN run=\([^ ]*\) .*/\1/p' "$LOGF" | tail -n 1)
check "wrapper: the unreachable run logged END rc=1 and no RECEIPT, and the alarm log grew by one" 0 'true' -- bash -c '
  grep -q " END run=$2 rc=1$" "$1" && ! grep -q " RECEIPT run=$2 " "$1" && [ "$(grep -c "^AFLDB off-host pull failed" "$3")" = "$4" ]' _ "$LOGF" "$RUNU" "$W/m/ops/state/alarms.log" "$((NA + 1))"
( flock -n 8 && sleep 6 ) 8> "$W/m/ops/state/offhost-pull.lock" & LOCKP=$!; sleep 1
NA=$(grep -c '^AFLDB off-host pull failed' "$W/m/ops/state/alarms.log"); NB=$(grep -c ' BEGIN run=' "$LOGF")
check "wrapper: a second run while one holds the lock exits 1 WITHOUT any alarm or log line (silent: only L-6 catches it)" 1 'true' -- "${ENVW[@]}" AFLDB_ALARM_CMD="$W/bin/alarm-capture.sh" /bin/sh "$W/m/ops/afldb-offhost-pull-daily.sh"
check "wrapper: the lock-refused run wrote no BEGIN and no alarm" 0 'true' -- bash -c '[ "$(grep -c " BEGIN run=" "$1")" = "$2" ] && [ "$(grep -c "^AFLDB off-host pull failed" "$3")" = "$4" ]' _ "$LOGF" "$NB" "$W/m/ops/state/alarms.log" "$NA"
wait "$LOCKP" 2> /dev/null
mkdir -p "$W/scratch/nomark" "$W/scratch/badside"; cp -p "$W/m/dest/$D1" "$W/scratch/nomark/"
check "restore-verify negative: no .verified- marker in the directory FAILs (exit 1)" 1 'grep -q "RESTORE-VERIFY FAIL .*reason=no .verified-<dump> marker" "$1/last.out"' -- "${RV[@]}" bash "$KIT/endpoint-restore-verify.sh" "$W/scratch/nomark"
cp -p "$W/m/dest/$D1" "$W/scratch/badside/"; sed "s/  .*/  other.dump/" "$W/m/dest/$D1.sha256" > "$W/scratch/badside/$D1.sha256"
check "restore-verify negative: a sidecar naming another file FAILs before any restore (exit 1)" 1 'grep -q "RESTORE-VERIFY FAIL .*reason=sidecar does not name this dump" "$1/last.out"' -- "${RV[@]}" bash "$KIT/endpoint-restore-verify.sh" "$W/scratch/badside" "$D1"
check "restore-verify negative: an unexpected dump name is refused and never printed (exit 1)" 1 'grep -q "RESTORE-VERIFY FAIL dump=invalid-name reason=unexpected dump name" "$1/last.out" && ! grep -q "evil" "$1/last.out"' -- "${RV[@]}" bash "$KIT/endpoint-restore-verify.sh" "$W/m/dest" 'evil;name.dump'

# ---------------------------------------------------------------- J. L-6: missed-night detection (tools/maintenance/offhost-receipt-check.sh) on the REAL wrapper log
RC=(env -i PATH="$TPATH" HOME="$W/m/home")
check "receipt check: the wrapper log of this run holds a fresh RECEIPT: OK (exit 0)" 0 'grep -q "RECEIPT-CHECK OK newest RECEIPT end=" "$1/last.out"' -- "${RC[@]}" bash "$KIT/offhost-receipt-check.sh" "$LOGF"
LATER=$(( $(date -u +%s) + 27 * 3600 ))
check "receipt check: 27 h later with no new RECEIPT (the lock-refused and unreachable nights above): STALE, no route configured (exit 3)" 3 'grep -q "RECEIPT-CHECK STALE newest RECEIPT end=.* limit_s=93600 dump=afldb_prod-" "$1/last.out" && grep -q "alarm NOT delivered" "$1/last.out"' -- "${RC[@]}" AFLDB_RECEIPT_CHECK_NOW="$LATER" bash "$KIT/offhost-receipt-check.sh" "$LOGF"
check "receipt check: STALE reaches the relay through the sender with a distinct subject (exit 1)" 1 'grep -q "^Subject: AFLDB off-host copy STALE on " "$1/alarm/relay-captured.txt" && relay_bodies "$1/alarm/relay-captured.txt" | grep -q "no recent RECEIPT (STALE)"' -- "${RC[@]}" AFLDB_RECEIPT_CHECK_NOW="$LATER" AFLDB_ALARM_TEST_PLAINTEXT=1 AFLDB_ALARM_ENV="$AE" AFLDB_ALARM_CMD="$W/m/ops/alarm-email.sh" bash "$KIT/offhost-receipt-check.sh" "$LOGF"
check "receipt check: the sender failing (relay down) shows only in the exit code (exit 4; nobody is told: shared-relay limit, review RK M-2)" 4 'true' -- "${RC[@]}" AFLDB_RECEIPT_CHECK_NOW="$LATER" AFLDB_ALARM_TEST_PLAINTEXT=1 AFLDB_ALARM_ENV="$AE.down" AFLDB_ALARM_CMD="$W/m/ops/alarm-email.sh" bash "$KIT/offhost-receipt-check.sh" "$LOGF"
ln -s "$LOGF" "$W/scratch/pull-log-link"
check "receipt check: a symlinked log is refused (UNREADABLE alarm, exit 3 without a route)" 3 'grep -q "RECEIPT-CHECK UNREADABLE" "$1/last.out"' -- "${RC[@]}" bash "$KIT/offhost-receipt-check.sh" "$W/scratch/pull-log-link"
check "heartbeat: AFLDB_ALARM_SUBJECT gives the weekly heartbeat its own subject (exit 0)" 0 'grep -q "^Subject: AFLDB endpoint heartbeat (weekly, not an alarm) " "$1/alarm/relay-captured.txt"' -- bash -c 'echo "heartbeat body" | AFLDB_ALARM_TEST_PLAINTEXT=1 AFLDB_ALARM_SUBJECT="AFLDB endpoint heartbeat (weekly, not an alarm) $(hostname)" "$1"' _ "$W/m/ops/alarm-email.sh"
check "heartbeat: CR/LF in AFLDB_ALARM_SUBJECT cannot inject a header (no Bcc line reaches the relay)" 0 '! grep -qi "^Bcc:" "$1/alarm/relay-captured.txt" && grep -q "^Subject: injectedBcc: x@example.invalid$" "$1/alarm/relay-captured.txt"' -- bash -c 'echo "inject body" | AFLDB_ALARM_TEST_PLAINTEXT=1 AFLDB_ALARM_SUBJECT="$(printf "injected\r\nBcc: x@example.invalid")" "$1"' _ "$W/m/ops/alarm-email.sh"
check "default subject is unchanged when AFLDB_ALARM_SUBJECT is unset (c23b contract)" 0 'grep -q "^Subject: AFLDB alarm from " "$1/alarm/relay-captured.txt"' -- true

echo "SUMMARY pass=$PASS fail=$FAIL run=$W"
[[ "$FAIL" == 0 ]]
