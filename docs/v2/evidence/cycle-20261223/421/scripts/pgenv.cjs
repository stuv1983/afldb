// Print `export PG...=...` lines for the owner DSN of the current isolated database, so pg_dump / pg_restore / psql
// take their connection from the environment and no password ever rides in argv. Usage: eval "$(node pgenv.cjs)".
const u = new URL(process.env.AFLDB_OWNER_DATABASE_URL);
const q = (v) => `'${String(v).replace(/'/g, `'\\''`)}'`;
console.log([
  `export PGHOST=${q(decodeURIComponent(u.hostname))}`,
  `export PGPORT=${q(u.port || '5432')}`,
  `export PGUSER=${q(decodeURIComponent(u.username))}`,
  `export PGPASSWORD=${q(decodeURIComponent(u.password))}`,
  `export PGDATABASE=${q(u.pathname.slice(1))}`,
].join('\n'));
