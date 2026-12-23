#!/usr/bin/env bash
#
# ISSUE-352 L-7 (c24, stream K): rehearse the endpoint restore check on a DEV-SHAPED dump, not only on c23b's three-table
# synthetic one. DISPOSABLE infrastructure only: private socket-only PostgreSQL 16 clusters under <work>, nothing shared.
#
#   t-c24-l7-restore.sh <kit-dir> <work> <dev-dump-copy>
#
#   <kit-dir>        offhost-pull.sh and backup.sh (repository copies), endpoint-restore-verify.sh (kit proposal)
#   <work>           an existing empty directory owned by the caller (mode 0700)
#   <dev-dump-copy>  a COPY of a verified DEV backup (custom format; owners and ACLs included). It holds DEV authentication
#                    data, so every hash this script computes stays in <work>/host-only (0600) and is never printed: the
#                    printed lines carry counts, names and EQUAL/DIFFER only.
#
# Phase A, the dump as DEV wrote it: endpoint-restore-verify.sh (AFLDB_RV_SELF=1) restores it with --exit-on-error --no-owner
#   --no-acl into its own throwaway cluster. Control: the same restore WITHOUT --no-owner --no-acl on a bare cluster must fail
#   (the dump's roles do not exist there), which is why the flags are needed.
# Phase B, production's chain: the DEV dump is restored WITH owners and ACLs into a source cluster that has the application
#   roles, so it is production-shaped; the REPOSITORY backup.sh (production's dump tool: --format=custom --compress=6
#   --no-owner) dumps it as a read-only backup role under production's name afldb_prod-<Melbourne stamp>.dump; the dump is
#   published with its one-line sidecar in a 0750 directory; offhost-pull.sh (main, F-B1 fixed) pulls and verifies it; then
#   endpoint-restore-verify.sh restores M's copy. Its table count, exact row total and ledger must equal the source's.
#
# Phase C (T_L7_CONSTRAIN=1): the endpoint check again inside a systemd --user scope capped at one CPU and 700 MiB with no
#   swap (a 1 GB VPS), and the disk a restored copy needs.
#
# Prints "L7 PASS|FAIL <case>" lines and "L7-SUMMARY pass=<p> fail=<f>"; exit 0 only if f=0. Ports: T_PG_SRC (55912),
# T_PG_RV (55913), T_PG_CTL (55914); no TCP listener is opened by any cluster.
#
set -uo pipefail
KIT="${1:-}"; W="${2:-}"; DEV="${3:-}"
[[ -d "$KIT" && -d "$W" && -f "$DEV" ]] || { echo "usage: t-c24-l7-restore.sh <kit-dir> <work> <dev-dump-copy>" >&2; exit 2; }
KIT=$(cd "$KIT" && pwd); W=$(cd "$W" && pwd)
[[ -z "$(ls -A "$W")" ]] || { echo "<work> must be empty" >&2; exit 2; }
[[ "$(id -u)" != 0 ]] || { echo "run unprivileged" >&2; exit 2; }
PGBIN="${AFLDB_V2_PG_BIN:-/usr/lib/postgresql/16/bin}"
PS="${T_PG_SRC:-55912}"; PR="${T_PG_RV:-55913}"; PC="${T_PG_CTL:-55914}"
for f in offhost-pull.sh backup.sh endpoint-restore-verify.sh; do [[ -f "$KIT/$f" ]] || { echo "missing $KIT/$f" >&2; exit 2; }; done
umask 077
mkdir -p "$W"/{host-only,src/sock,ctl/sock,c/sock,a/dest,a/rv,b/repo/tools/maintenance,b/published,b/dest,b/rv,log}
chmod 750 "$W/b/published"; chmod 700 "$W/b/dest"
PASS=0; FAIL=0
res() { if [[ "$2" == 0 ]]; then PASS=$((PASS + 1)); echo "L7 PASS $1"; else FAIL=$((FAIL + 1)); echo "L7 FAIL $1"; fi; }
UP=()
cleanup() { for d in "${UP[@]}"; do "$PGBIN/pg_ctl" -D "$d" -m fast -w stop > /dev/null 2>&1; done; }
trap cleanup EXIT
redact() { sed -E 's/sha256=[0-9a-f]{64}/sha256=<host-only>/g; s/\b[0-9a-f]{64}\b/<host-only>/g'; }
pgup() { # <datadir> <sockdir> <port>: socket-only, trust inside a 0700 socket dir (disposable)
  "$PGBIN/initdb" -D "$1" -A trust -E UTF8 --locale=C.UTF-8 > "$1.initdb.log" 2>&1 || return 1
  "$PGBIN/pg_ctl" -D "$1" -l "$1.log" -w -t 60 -o "-c listen_addresses='' -c unix_socket_directories='$2' -p $3 -c fsync=off" start > /dev/null 2>&1 || return 1
  UP+=("$1")
}
count_sql="CREATE FUNCTION pg_temp.c(s text, t text) RETURNS bigint LANGUAGE plpgsql AS \$f\$ DECLARE n bigint; BEGIN EXECUTE format('SELECT count(*) FROM %I.%I', s, t) INTO n; RETURN n; END \$f\$;
SELECT (SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')) || ' ' ||
       (SELECT coalesce(sum(pg_temp.c(schemaname, tablename)), 0) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')) || ' ' ||
       (SELECT count(*) FROM afldb_meta.schema_migrations) || ' ' || (SELECT max(name) FROM afldb_meta.schema_migrations)"

echo "L7-RUN host=$(hostname) user=$(id -un) date=$(date -u +%FT%TZ) $("$PGBIN/postgres" --version)"
echo "L7-BYTES offhost-pull.sh=$(sha256sum < "$KIT/offhost-pull.sh" | cut -c1-16) backup.sh=$(sha256sum < "$KIT/backup.sh" | cut -c1-16) endpoint-restore-verify.sh=$(sha256sum < "$KIT/endpoint-restore-verify.sh" | cut -c1-16)"
echo "L7-INPUT bytes=$(stat -c %s "$DEV") toc_entries=$("$PGBIN/pg_restore" --list "$DEV" | grep -c '^[0-9]') acl=$("$PGBIN/pg_restore" --list "$DEV" | grep -c ' ACL ') extensions=$("$PGBIN/pg_restore" --list "$DEV" | awk '$4 == "EXTENSION" {printf "%s%s", s, $6; s=","}')"
for e in pg_trgm unaccent; do [[ -f "/usr/share/postgresql/16/extension/$e.control" ]]; res "extension $e is shipped by the postgresql-16 package (no contrib install needed)" $?; done

# ---------------------------------------------------------------- A. the DEV dump as written
NA="afldb_dev-$(TZ=Australia/Melbourne date -d '@'$(( $(date +%s) - 3600 )) +%Y%m%d-%H%M%S).dump"   # the name form the check accepts
cp -p "$DEV" "$W/a/dest/$NA"; (cd "$W/a/dest" && sha256sum "$NA" > "$NA.sha256"); : > "$W/a/dest/.verified-$NA"
RV=(env -i PATH="$PGBIN:/usr/bin:/bin" HOME="$W" AFLDB_RV_SELF=1 AFLDB_RV_PGBIN="$PGBIN" AFLDB_RV_PORT="$PR")
t0=$(date +%s)
"${RV[@]}" AFLDB_RV_WORK="$W/a/rv" AFLDB_RV_LOG="$W/host-only/a-restore-verify.log" bash "$KIT/endpoint-restore-verify.sh" "$W/a/dest" > "$W/host-only/a.out" 2>&1; rc=$?
echo "L7-A restore-verify rc=$rc wall_s=$(( $(date +%s) - t0 )): $(redact < "$W/host-only/a.out" | tail -n 1)"
res "A: the DEV-shaped dump (owners, $("$PGBIN/pg_restore" --list "$DEV" | grep -c ' ACL ') ACLs, pg_trgm, unaccent) restores through --exit-on-error --no-owner --no-acl (exit 0, PASS line)" \
  "$([[ $rc == 0 ]] && grep -q 'RESTORE-VERIFY PASS ' "$W/host-only/a.out"; echo $?)"
A_LINE=$(grep 'RESTORE-VERIFY PASS ' "$W/host-only/a.out" | tail -n 1)
res "A: work directory removed and no throwaway cluster left" "$([[ -z "$(ls -A "$W/a/rv")" ]] && ! pgrep -u "$(id -u)" -f "$W/a/rv/" > /dev/null; echo $?)"
pgup "$W/ctl/data" "$W/ctl/sock" "$PC" || { echo "control cluster failed"; exit 1; }
"$PGBIN/createdb" -h "$W/ctl/sock" -p "$PC" ctl
"$PGBIN/pg_restore" --exit-on-error -h "$W/ctl/sock" -p "$PC" -d ctl "$DEV" > "$W/log/ctl-restore.log" 2>&1; crc=$?
echo "L7-A-CONTROL plain pg_restore --exit-on-error (owners and ACLs kept) on a bare cluster rc=$crc: $(grep -m1 -o 'ERROR: .*' "$W/log/ctl-restore.log" | cut -c1-160)"
res "A control: WITHOUT --no-owner --no-acl the same restore fails on the missing roles (so the flags are required)" "$([[ $crc != 0 ]] && grep -q 'role "afldb_[a-z_]*" does not exist' "$W/log/ctl-restore.log"; echo $?)"
"$PGBIN/pg_ctl" -D "$W/ctl/data" -m fast -w stop > /dev/null 2>&1; UP=()

# ---------------------------------------------------------------- B. production's chain: backup.sh -> published -> offhost-pull.sh -> restore-verify
pgup "$W/src/data" "$W/src/sock" "$PS" || { echo "source cluster failed"; exit 1; }
SQ=("$PGBIN/psql" -X -q -A -t -v ON_ERROR_STOP=1 -h "$W/src/sock" -p "$PS")
"${SQ[@]}" -d postgres -c "CREATE ROLE afldb_owner NOLOGIN; CREATE ROLE afldb_import NOLOGIN; CREATE ROLE afldb_app NOLOGIN; CREATE ROLE afldb_auth NOLOGIN;
  CREATE ROLE afldb_backup LOGIN; GRANT pg_read_all_data TO afldb_backup;" && "$PGBIN/createdb" -h "$W/src/sock" -p "$PS" -O afldb_owner afldb_prod
"$PGBIN/pg_restore" --exit-on-error -h "$W/src/sock" -p "$PS" -d afldb_prod "$DEV" > "$W/log/src-restore.log" 2>&1; src=$?
res "B: the DEV dump restores WITH owners and ACLs into a source that has the application roles (production-shaped source)" "$src"
SRC_FACTS=$("${SQ[@]}" -d afldb_prod -c "$count_sql" | tail -n 1)
read -r S_TABLES S_ROWS S_LROWS S_LHEAD <<< "$SRC_FACTS"
echo "L7-B-SOURCE tables=$S_TABLES rows=$S_ROWS ledger_rows=$S_LROWS ledger_head=$S_LHEAD acl_grants=$("${SQ[@]}" -d afldb_prod -c "SELECT count(*) FROM information_schema.role_table_grants WHERE grantee IN ('afldb_app','afldb_import','afldb_auth')")"
cp "$KIT/backup.sh" "$W/b/repo/tools/maintenance/backup.sh"; chmod 755 "$W/b/repo/tools/maintenance/backup.sh"   # no .env in this layout
env -i PATH="$PGBIN:/usr/bin:/bin" HOME="$W" TZ=Australia/Melbourne \
  AFLDB_BACKUP_DATABASE_URL="postgresql://afldb_backup@/afldb_prod?host=$W/src/sock&port=$PS" \
  bash "$W/b/repo/tools/maintenance/backup.sh" --dir "$W/b/published" --keep 14 > "$W/log/backup.log" 2>&1; brc=$?
PD=$(cd "$W/b/published" && ls -1 afldb_prod-*.dump 2> /dev/null | tail -n 1)
res "B: the repository backup.sh dumps the source as the read-only role under production's name (exit 0, $PD)" "$([[ $brc == 0 && "$PD" =~ ^afldb_prod-[0-9]{8}-[0-9]{6}\.dump$ ]]; echo $?)"
# Run 1 finding K-1: pg_dump IGNORES --no-owner for archive formats (PostgreSQL 16 pg_dump -O: "This option is ignored when
# emitting an archive (non-text) output file. For the archive formats, you can specify the option when you call pg_restore."),
# so production's custom-format dumps DO carry ownership and ACLs. Restorability on a bare cluster therefore comes only from
# pg_restore --no-owner --no-acl, which this check and every repository restore path pass. (Run 1 asserted the opposite,
# taken from backup.sh's comment, and also lost the result to `grep -q` under pipefail; both are corrected here.)
"$PGBIN/pg_restore" --list "$W/b/published/$PD" > "$W/log/b-toc.txt" 2>&1
"$PGBIN/pg_restore" -f "$W/log/b-schema.sql" --schema-only "$W/b/published/$PD" 2>> "$W/log/b-toc.txt"
B_OWN=$(grep -c 'OWNER TO' "$W/log/b-schema.sql"); B_ACL=$(grep -c ' ACL ' "$W/log/b-toc.txt")
res "B: production's dump format is custom, and ownership ($B_OWN OWNER TO) and ACLs ($B_ACL) stay in it despite --no-owner (K-1)" \
  "$(grep -c 'Format: CUSTOM' "$W/log/b-toc.txt" > /dev/null && [[ "$B_OWN" -gt 0 && "$B_ACL" -gt 0 ]]; echo $?)"
echo "L7-B-DUMP name=$PD bytes=$(stat -c %s "$W/b/published/$PD") acl=$B_ACL owner_to=$B_OWN"
(cd "$W/b/published" && sha256sum "$PD" > "$PD.sha256" && chmod 640 "$PD" "$PD.sha256")
env -i PATH="$PGBIN:/usr/bin:/bin" HOME="$W" bash "$KIT/offhost-pull.sh" "$W/b/published/" "$W/b/dest" 3> "$W/host-only/b-receipt.txt" > "$W/host-only/b-pull.out" 2>&1; prc=$?
res "B: offhost-pull.sh receives and verifies it (exit 0, one RECEIVED on fd 3, copy 0600, copy directory 0700)" \
  "$([[ $prc == 0 && "$(grep -c "^RECEIVED $PD sha256=" "$W/host-only/b-receipt.txt")" == 1 && "$(stat -c %a "$W/b/dest/$PD")" == 600 && "$(stat -c %a "$W/b/dest")" == 700 ]]; echo $?)"
"$PGBIN/pg_ctl" -D "$W/src/data" -m fast -w stop > /dev/null 2>&1; UP=()   # the source is not needed for the endpoint check
t0=$(date +%s)
"${RV[@]}" AFLDB_RV_WORK="$W/b/rv" AFLDB_RV_LOG="$W/host-only/b-restore-verify.log" bash "$KIT/endpoint-restore-verify.sh" "$W/b/dest" > "$W/host-only/b.out" 2>&1; rc=$?
B_LINE=$(grep 'RESTORE-VERIFY PASS ' "$W/host-only/b.out" | tail -n 1)
echo "L7-B restore-verify rc=$rc wall_s=$(( $(date +%s) - t0 )): $(redact <<< "${B_LINE:-$(tail -n 1 "$W/host-only/b.out")}")"
res "B: restore-verify PASSes on M's copy of the production-format dump (exit 0)" "$([[ $rc == 0 && -n "$B_LINE" ]]; echo $?)"
res "B: restored tables, exact rows and ledger equal the source (tables=$S_TABLES rows=$S_ROWS ledger_rows=$S_LROWS ledger_head=$S_LHEAD)" \
  "$(grep -q " ledger_rows=$S_LROWS ledger_head=$S_LHEAD tables=$S_TABLES rows=$S_ROWS " <<< "$B_LINE"; echo $?)"
res "B: the sha256 restore-verify proved equals the sidecar production published (compared host-only)" \
  "$([[ "$(sed -nE 's/.* sha256=([0-9a-f]{64}) .*/\1/p' <<< "$B_LINE")" == "$(cut -d' ' -f1 "$W/b/published/$PD.sha256")" ]]; echo $?)"
res "A/B: the DEV dump as written and production's re-dump restore to the same tables and exact row total" \
  "$(grep -q " tables=$S_TABLES rows=$S_ROWS " <<< "$A_LINE"; echo $?)"
res "B: work directory removed and no throwaway cluster left" "$([[ -z "$(ls -A "$W/b/rv")" ]] && ! pgrep -u "$(id -u)" -f "$W/" > /dev/null; echo $?)"
# ---------------------------------------------------------------- C. does the check fit a 1 vCPU / 1 GB endpoint? (T_L7_CONSTRAIN=1)
if [[ "${T_L7_CONSTRAIN:-0}" == 1 ]]; then
  mkdir -p "$W/c/rv"
  # 700 MiB, no swap, one CPU: a 1 GB VPS less the kernel, sshd, cron and journald. memory.peak is read inside the same scope.
  systemd-run --user --scope -q -p MemoryMax=700M -p MemorySwapMax=0 -p CPUQuota=100% bash -c '
    "$@"; rc=$?; echo "SCOPE-PEAK-BYTES $(cat /sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)/memory.peak 2> /dev/null || echo unknown)"; exit $rc' _ \
    "${RV[@]}" AFLDB_RV_WORK="$W/c/rv" AFLDB_RV_LOG="$W/host-only/c-restore-verify.log" bash "$KIT/endpoint-restore-verify.sh" "$W/b/dest" > "$W/host-only/c.out" 2>&1; rc=$?
  C_LINE=$(grep 'RESTORE-VERIFY PASS ' "$W/host-only/c.out" | tail -n 1)
  echo "L7-C constrained restore-verify rc=$rc $(grep -o 'SCOPE-PEAK-BYTES .*' "$W/host-only/c.out"): $(redact <<< "${C_LINE:-$(grep -v SCOPE-PEAK "$W/host-only/c.out" | tail -n 1)}")"
  res "C: under 1 CPU / 700 MiB / no swap the restore check still PASSes with the same totals" "$([[ $rc == 0 ]] && grep -q " tables=$S_TABLES rows=$S_ROWS " <<< "$C_LINE"; echo $?)"
  # Disk the check needs while it runs: restore the same copy into a cluster of our own and measure it.
  pgup "$W/c/data" "$W/c/sock" "$PC" || { echo "measure cluster failed"; exit 1; }
  mkdir -p "$W/c/sock"
  "$PGBIN/createdb" -h "$W/c/sock" -p "$PC" m && "$PGBIN/pg_restore" --exit-on-error --no-owner --no-acl -h "$W/c/sock" -p "$PC" -d m "$W/b/dest/$PD" > "$W/log/c-restore.log" 2>&1
  echo "L7-C-DISK restored_db_bytes=$("$PGBIN/psql" -X -A -t -h "$W/c/sock" -p "$PC" -d m -c "SELECT pg_database_size('m')") cluster_dir_bytes=$(du -sb "$W/c/data" | cut -f1) dump_bytes=$(stat -c %s "$W/b/dest/$PD")"
  "$PGBIN/pg_ctl" -D "$W/c/data" -m fast -w stop > /dev/null 2>&1; UP=()
fi
chmod 600 "$W"/host-only/* 2> /dev/null
echo "L7-SUMMARY pass=$PASS fail=$FAIL work=$W"
[[ "$FAIL" == 0 ]]
