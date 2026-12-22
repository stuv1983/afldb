set -euo pipefail
W="$1"; CO="$W/co"; PGB=/usr/lib/postgresql/16/bin
eval "$(node -e '
const fs=require("fs");const t=fs.readFileSync(process.argv[1],"utf8");const m=t.match(/^AFLDB_OWNER_DATABASE_URL=(.*)$/m);
const u=new URL(m[1].trim().replace(/^["\x27]|["\x27]$/g,""));const q=s=>"\x27"+s.replace(/\x27/g,"\x27\\\x27\x27")+"\x27";
console.log("export PGHOST="+q(u.hostname)+" PGPORT="+q(u.port||"5432")+" PGUSER="+q(decodeURIComponent(u.username))+" PGPASSWORD="+q(decodeURIComponent(u.password))+" PGDATABASE="+q(u.pathname.slice(1)));' "$CO/.env")"
[ "$PGDATABASE" = afldb_dev ] || exit 4
PGOPTIONS='-c default_transaction_read_only=on' "$PGB/psql" -X <<'SQL'
\pset pager off
SELECT key, updated_at, updated_by FROM site_settings WHERE updated_at >= '2026-12-20T20:00Z' ORDER BY updated_at, key;
SELECT id, at, action, actor_user_id, actor_label IS NOT NULL has_label, left(coalesce(detail::text,''),200) detail FROM auth_audit_log WHERE at >= '2026-12-20T20:00Z' ORDER BY at;
SQL
