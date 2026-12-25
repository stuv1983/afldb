#!/usr/bin/env bash
# AFLDB-ISSUE-419, first use of the birth-date discrepancy workflow on DEV. OWNER-RUN; the procedure is ../FIRST-USE-DEV.md. Each phase ends in one line,
# `<PHASE>-OK …`, or stops with `STOP: …` and exit 2. Only `run` and `again` write to afldb_dev, through the repository's own birth-date stage.
#   pre                 read-only preconditions
#   backup <new dir>    dump of afldb_dev, proven quiet while it was taken, then restored into a throw-away private cluster and compared
#   dry <dir>           the stage with --validate-only and --dry-run; prints what the real run would do. <dir> is the backup directory, for every later phase
#   run <dir>           the stage, once; refuses unless `dry` passed and nothing changed since
#   state               counts, read-only: compare with the table in the procedure
#   again <dir>         the stage again; it must file nothing
# Passwords travel only in the environment. The FU_ variables exist for the rehearsal.
set -u -o pipefail; umask 077
DEV=${FU_DEV:-/home/arm/projects/afldb}; LABEL=${FU_LABEL:-club-lists-20260905}; BIN=/usr/lib/postgresql/16/bin; HERE=$(cd "$(dirname "$0")" && pwd)
SERVING=${FU_SERVING:-/home/arm/afldb-releases/current}; DR=${FU_DR:-$HERE/dev-restore.sh}
stop() { echo "STOP: $*" >&2; exit 2; }
as_backup() { local d re='^postgres(ql)?://([^:/@]+):([^@]*)@([^:/]+):?([0-9]*)/([^?]+)'   # PG* environment of the read-only backup role
  d=$(grep -m1 '^AFLDB_BACKUP_DATABASE_URL=' "$DEV/.env" | cut -d= -f2-); d=${d%\"}; d=${d#\"}; [[ $d =~ $re ]] || stop "AFLDB_BACKUP_DATABASE_URL missing"
  [ "${BASH_REMATCH[6]}" = afldb_dev ] || stop "the backup DSN does not name afldb_dev"
  ( printf -v PGPASSWORD '%b' "${BASH_REMATCH[3]//\%/\\x}"; export PGPASSWORD PGUSER="${BASH_REMATCH[2]}" PGHOST="${BASH_REMATCH[4]}" PGPORT="${BASH_REMATCH[5]:-5432}" PGDATABASE=afldb_dev PGOPTIONS='-c default_transaction_read_only=on'; "$@" ); }
q() { as_backup "$BIN/psql" -X -q -At -v ON_ERROR_STOP=1 -c "$1"; }
quiet() { local s; for s in afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service; do [ "$(systemctl is-active $s)" = inactive ] || stop "$s is running: wait until it has finished"; done; }
stage() { ( unset AFLDB_IMPORT_DATABASE_URL; set -a && . "$DEV/.env" && set +a; cd "$DEV" && PYTHONDONTWRITEBYTECODE=1 .venv/bin/python tools/migration/enrich_birth_dates_afltables.py --label "$LABEL" "$@" ) 2>&1; }
target() { grep -qE '^ *target: afldb_import@[^ ]+/afldb_dev$' "$1" || stop "the stage did not name afldb_dev as its target"; }
figures() { grep -E '^ +(paths resolved|players reached|disagree: |disagreements to record)' "$1"; }
STATE="SELECT 'dob_conflict open='||count(*) FILTER (WHERE resolved_at IS NULL)||' accepted='||count(*) FILTER (WHERE resolution LIKE 'accepted: %') FROM data_issues WHERE issue_type='dob_conflict';
SELECT 'ledger accepted='||count(*) FILTER (WHERE decision='accepted')||' reopened='||count(*) FILTER (WHERE decision='reopened') FROM data_issue_adjudications;
SELECT 'players disputed='||count(*) FILTER (WHERE dob_disputed)||' with birth date='||count(dob) FROM players;
SELECT 'flags that disagree with the open issues='||count(*) FROM players p WHERE dob_disputed <> EXISTS (SELECT 1 FROM data_issues d WHERE d.issue_type IN ('dob_conflict','dob_internal_conflict') AND d.entity_type='player' AND d.entity_id=p.id AND d.resolved_at IS NULL)"
# what the stage reads and writes; equal before `run` and at the backup means the dry run and the backup still describe this database
MARK="SELECT (SELECT md5(string_agg(id||'|'||coalesce(dob::text,'-')||'|'||dob_disputed||'|'||coalesce(dob_evidence_id::text,'-'),',' ORDER BY id)) FROM players)||' '||(SELECT count(*)||'/'||coalesce(max(id),0) FROM player_birth_evidence)||' '||(SELECT count(*)||'/'||coalesce(max(id),0) FROM data_issues)||' '||(SELECT count(*) FROM data_issue_adjudications)"
case "${1:-}" in
pre) [ "$(readlink -f "$SERVING" | xargs basename | cut -c1-12)" = "$(git -C "$DEV" rev-parse --short=12 HEAD)" ] || stop "the DEV checkout is not at the serving release's commit"
  [ -z "$(git -C "$DEV" --no-optional-locks status --porcelain -uno)" ] || stop "the DEV checkout has tracked changes"
  grep -q 'def adjudicated_fingerprints' "$DEV/tools/migration/enrich_birth_dates_afltables.py" || stop "this release does not hold the 26 Dec fixes: deploy them first"
  [ "$(q "SELECT max(name) FROM afldb_meta.schema_migrations")" = 120_data_issue_adjudications.sql ] || stop "the ledger is not at migration 120"
  [ "$(q "SELECT count(*) FROM players WHERE dob IS NOT NULL AND dob_evidence_id IS NULL")" = 0 ] || stop "a player has a birth date with no evidence row: the stage would refuse to commit"
  [ "$(q "SELECT (SELECT count(*) FROM data_issues WHERE issue_type IN ('dob_conflict','dob_internal_conflict'))+(SELECT count(*) FROM data_issue_adjudications)")" = 0 ] || stop "discrepancies or decisions already exist: this is not a first use"
  [ ! -e /var/run/reboot-required ] || stop "a reboot is pending"; quiet; echo "PRE-OK release $(git -C "$DEV" rev-parse --short=12 HEAD), ledger 120, no discrepancy and no decision yet" ;;
backup) D=${2:?backup <new dir>}; [[ $D = /* ]] && [ ! -e "$D" ] || stop "give a new absolute directory"; quiet; install -d -m 700 "$D" || stop mkdir
  DR_ENV=$DEV/.env bash "$DR" facts afldb_dev "$D/facts-before.txt" || stop facts; as_backup "$BIN/pg_dump" -Fc -f "$D/afldb_dev.dump" || stop "pg_dump failed"
  DR_ENV=$DEV/.env bash "$DR" facts afldb_dev "$D/facts-after.txt" || stop facts; cmp "$D/facts-before.txt" "$D/facts-after.txt" || stop "afldb_dev was written to during the dump: start again with a new directory"
  q "$MARK" > "$D/mark.txt"; (cd "$D" && sha256sum afldb_dev.dump > SHA256SUMS)
  V=$(mktemp -d) || stop mktemp; trap '"$BIN/pg_ctl" -D "$V/d" -m immediate stop >/dev/null 2>&1; rm -rf "${V:?}"' EXIT
  { "$BIN/initdb" -D "$V/d" -U verify -A peer --locale=C -E UTF8 && printf 'local all verify peer map=v\n' > "$V/d/pg_hba.conf" && echo "v $(id -un) verify" > "$V/d/pg_ident.conf" \
    && "$BIN/pg_ctl" -D "$V/d" -w -l "$V/log" -o "-c listen_addresses='' -k $V -c fsync=off" start; } > /dev/null || stop "the private verification cluster did not start"
  V_() { "$BIN/psql" -X -q -At -F ' ' -v ON_ERROR_STOP=1 -h "$V" -U verify "$@"; }
  V_ -d postgres -c 'CREATE DATABASE r' && "$BIN/pg_restore" -h "$V" -U verify -d r --no-owner --no-privileges --jobs=4 --exit-on-error "$D/afldb_dev.dump" || stop "the dump does not restore"
  V_ -d r -c "SELECT 'rows', n.nspname||'.'||c.relname, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', n.nspname, c.relname), false, true, '')))[1]::text FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND c.relkind IN ('r','m') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"" > "$D/restored-rows.txt" || stop "row counts"
  diff <(grep '^rows ' "$D/facts-before.txt") "$D/restored-rows.txt" || stop "the restored row counts differ"
  echo "BACKUP-OK $D sha256 $(cut -d' ' -f1 "$D/SHA256SUMS"), restored and compared: $(wc -l < "$D/restored-rows.txt") tables equal" ;;
dry) D=${2:?dry <dir>}; [ -s "$D/SHA256SUMS" ] || stop "no backup in $D"; quiet; stage --validate-only > "$D/1-validate.txt"; rc=$?; [ $rc = 0 ] || { tail -5 "$D/1-validate.txt"; stop "validate-only exit $rc"; }
  stage --dry-run > "$D/2-dry.txt"; rc=$?; [ $rc = 0 ] || { tail -5 "$D/2-dry.txt"; stop "dry run exit $rc"; }; target "$D/2-dry.txt"; figures "$D/2-dry.txt" | tee "$D/figures.txt"
  [ "$(q "$MARK")" = "$(cat "$D/mark.txt")" ] || stop "afldb_dev changed since the backup: take a new one"; echo "DRY-OK nothing written; compare the figures with the procedure" ;;
run) D=${2:?run <dir>}; [ -s "$D/figures.txt" ] || stop "run \`dry\` first"; [ ! -e "$D/3-run.txt" ] || stop "$D/3-run.txt exists: the stage was already started once. Read \`state\`; do not start it again here"; quiet
  [ "$(q "$MARK")" = "$(cat "$D/mark.txt")" ] || stop "afldb_dev changed since the backup and the dry run: start again at \`backup\`"
  stage > "$D/3-run.txt"; rc=$?; grep -E 'dob_conflict \(|batch ' "$D/3-run.txt"; [ $rc = 0 ] || { tail -5 "$D/3-run.txt"; stop "the stage ended with exit $rc: read \`state\`, do not run it again"; }
  target "$D/3-run.txt"; diff "$D/figures.txt" <(figures "$D/3-run.txt") || stop "the real run's figures differ from the dry run's"; echo "RUN-OK" ;;
state) q "$STATE" && echo "STATE-OK read at $(date -u +%FT%TZ)" || stop "state could not be read" ;;
again) D=${2:?again <dir>}; [ -s "$D/3-run.txt" ] || stop "run \`run\` first"; quiet; F=$D/again-$(date -u +%Y%m%dT%H%M%SZ).txt; stage > "$F"; rc=$?; [ $rc = 0 ] || { tail -5 "$F"; stop "exit $rc"; }
  target "$F"; grep -E 'dob_conflict \(' "$F"; grep -q 'fill 0 ' "$F" && grep -qE 'filed 0, updated 0, removed 0' "$F" || stop "the stage changed something on an unchanged source"; echo "AGAIN-OK nothing filed again" ;;
*) sed -n '4,11p' "$0"; exit 2 ;;
esac
