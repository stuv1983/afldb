# cr-real.sh (sourced; C8 r10, review R9-01): CAND's own release.mjs, unchanged, in the rollback cases of cr-run.sh and wg-r9-defects.sh. Needs F (fixture), CO (clone at CAND), RUN, REALNODE.
# The tool gets two arguments more than on production: --root (the fixture's releases) and --skip-host-gate (this is not the production host).
real_release() { # ID MIGRATION-HEAD: gives a fixture release the files, manifest and release.json that release.mjs verifies
  local d=$F/releases/releases/$1; mkdir -p "$d/.next/standalone/.next" "$d/deploy"; echo '//' > "$d/.next/standalone/server.js"; echo '//' > "$d/deploy/server-cluster.mjs"; printf %s "${1:13}" > "$d/.next/standalone/.next/BUILD_ID"
  rm -f -- "$d/MANIFEST.sha256" "$d/release.json"; "$REALNODE" "$RUN/mk.mjs" "$d" "$1" "$2"; }
real_setup() { cat > "$RUN/mk.mjs" <<M
import { createHash } from 'node:crypto'; import fs from 'node:fs';
const [d, id, head] = process.argv.slice(2); const { hashTree } = await import('$CO/deploy/release.mjs');
const list = hashTree(d); const text = list.map((e) => \`\${e.sha256}  \${e.path}\\n\`).join('');
const name = /const MANIFEST = '([^']+)'/.exec(fs.readFileSync('$CO/deploy/release.mjs', 'utf8'))[1]; fs.writeFileSync(\`\${d}/\${name}\`, text);
fs.writeFileSync(\`\${d}/release.json\`, JSON.stringify({ id, revision: id.slice(0, 12).padEnd(40, '0'), buildId: id.slice(13), migrationHead: head, manifest: { sha256: createHash('sha256').update(text).digest('hex'), files: list.length } }, null, 2) + '\n');
M
  printf '#!/usr/bin/env bash\ncase $2 in rollback) set -- "$@" --skip-host-gate fixture;; esac\nexec "%s" "$@" --root "%s"\n' "$REALNODE" "$F/releases" > "$RUN/realnode"; chmod 700 "$RUN/realnode"; }
no_instruction() { # OUT, the whole transcript, holds nothing that tells somebody to restart: every line with the word is a prohibition, and the last line is one
  ! grep -qiE 'systemctl|activation window|status --expect|OWNER NOW|ALREADY RESTARTED' <<< "$OUT" && ! grep -i restart <<< "$OUT" | grep -qvE '[Dd]o NOT restart|(NOTHING|nothing) is restarted|NO restart is owed' && grep -qE '^ROLLBACK EMERGENCY END .*Do NOT restart' <<< "$(tail -n 1 <<< "$OUT")"; }
