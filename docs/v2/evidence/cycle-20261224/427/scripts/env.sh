# Stream G environment (source me). Cluster on port 55925, root $G/pg.
G=/mnt/ssd/afldb-cycle-20261224/G
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
export AFLDB_V2_PG_ROOT=$G/pg AFLDB_V2_PG_PORT=55925 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=$G/src/.venv/bin/python AFLDB_REBUILD_CAPTURE_ROOT=$G/capture-root
unset NODE_OPTIONS NODE_PATH
IR() { (cd $G/src && node --import tsx tools/v2/isolated-pg.ts "$@"); }
# Inside an `IR run <db> -- bash -c ...` child: turn the owner DSN into PG* variables (no DSN in argv).
pgenv() {
  local which=${1:-AFLDB_TEST_DATABASE_URL}
  eval "$(node -e '
    const u = new URL(process.env[process.argv[1]]);
    const q = (s) => "\x27" + decodeURIComponent(s).replace(/\x27/g, "\x27\\\x27\x27") + "\x27";
    console.log(`export PGHOST=${q(u.hostname)} PGPORT=${q(u.port)} PGUSER=${q(u.username)} PGPASSWORD=${q(u.password)} PGDATABASE=${q(u.pathname.slice(1))}`);
  ' "$which")"
}
export -f pgenv 2>/dev/null || true
