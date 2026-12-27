#!/usr/bin/env bash
# Read-only query on shared DEV as the application role. The DSN stays in the environment.
set -eu
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
cd /home/arm/projects/afldb
export DATABASE_URL="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"')"
Q="$1" node -e '
const s=require("postgres")(process.env.DATABASE_URL,{max:1,connection:{default_transaction_read_only:"on"}});
const q=require("fs").readFileSync(process.env.Q,"utf8").replace(/BEGIN READ ONLY;|ROLLBACK;/g,"");
s.unsafe(q).then(r=>{console.log(new Date().toISOString());console.table([...r]);return s.end()}).catch(e=>{console.error(e.message);process.exit(1)})'
