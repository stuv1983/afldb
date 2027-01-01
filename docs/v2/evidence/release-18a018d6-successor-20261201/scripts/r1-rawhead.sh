#!/usr/bin/env bash
# D4 SUCCESSOR FORM (1 Dec 2026; owner decision D4: CAND 18a018d6 replaces 17822b29; PREPARED, NOT RUN, NOT APPROVED): predecessor docs/v2/evidence/release-17822b29-20261124/scripts/r1-rawhead.sh at 18a018d6, sha256 29cb4dfa4e85b1d48b3288675ef0eb2175e2b019fdebb7baff595153bc757576.
# Executable change: the baseline file is /home/arm/r1-rawhead-baseline-18a018d6.json (the 24 Nov sitting already wrote /home/arm/r1-rawhead-baseline.json, and baseline mode refuses to overwrite). Nothing else changed.
# D4 AMENDED FORM (2 Dec 2026; the owner amended D4: CAND a21eeb05, PR #8 = 18a018d6 plus the test typings fix, replaces 18a018d6; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 f83c19cc. Amended changes: the SITTING_DATE literal (baseline mode STOPs on PENDING before reading or writing anything); the baseline file is /home/arm/r1-rawhead-baseline-a21eeb05-<SITTING_DATE>.json; the shared D4 amended checks block.
# ASTRA R1 FORM (2 Dec 2026, LOW R2-012b; PREPARED, NOT RUN, NOT APPROVED): baseline mode writes the baseline file only from a PASSING sample (never over an existing file); a FAILED sample goes to <baseline minus .json>.FAILED-<UTC time>.json as diagnostic evidence, leaving any existing baseline unchanged and the baseline path free for a same-day retry; check mode STOPs unless the baseline it reads has pass=true.
# CAND5 RE-PIN FORM (8 Dec 2026; owner decision D-R1: CAND 24a21815 replaces a21eeb05; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 3ba4f3ea. Changes: the dated baseline name r1-rawhead-baseline-24a21815-<SITTING_DATE>.json; SITTING_DATE back to 'PENDING'; the checks-block comment.
# CAND-M RE-PIN FORM (22 Dec 2026; owner decision D-R1b: CAND 3439bb3f replaces 24a21815; UNDATED; PREPARED, NOT RUN, NOT APPROVED): predecessor this file at SREV4 0da4fe66. Changes: the dated baseline name r1-rawhead-baseline-3439bb3f-<SITTING_DATE>.json.
# Release 3439bb3f (D4 amended), raw-head checks, READ-ONLY loopback GETs. PRODUCTION, as arm.
#   baseline  (after P1, before any change; old build 7d92042f): writes /home/arm/r1-rawhead-baseline-3439bb3f-<SITTING_DATE>.json (refuses to
#             overwrite; D4 amended: named for the sitting date, so a deferred sitting's file never blocks the next one; reviewer F-006).
#   check     (after the restart and the season refresh; and after a rollback): compares with that baseline.
# Pages /brownlow/2026 and /seasons/2026, 8 samples each, EVERY request on a NEW connection (agent:false; the cluster primary
# distributes connections round-robin across AFLDB_WORKERS=2): 200; exactly one document <title> (outside <script> and <svg>)
# equal to the expected text below; robots meta exactly
# "noindex, nofollow" (the beta host's site-wide setting); in check mode both equal to the baseline; /brownlow/2026 shows
# "Won by Nick Daicos with 47 votes" and exactly 14 rendered "Recorded ineligible" badge spans (published revision 3, unchanged).
# Controls: /brownlow/2099 is a GENUINE 404 (4 samples: 404, title "Page not found | AFLDB", no "Won by" text); /brownlow/02026 404.
# ISSUE-367 live controls: each UNACCEPTED_YEARS season from P1 (votes stored, not accepted) is recorded in baseline (the old build
# answers 200 for it) and in check must answer 404 with the not-found title and no "Won by" text. "none" = no live example.
# Sitemap: /sitemap.xml and /sitemap/1.xml are withheld under the beta gate (indexingEnabled() is false while AFLDB_BETA_GATE=on):
# both must answer 404 in baseline and check; /robots.txt must answer 200 with a body equal to the baseline. The accepted-only
# sitemap CONTENT is proven by tests (brownlow-pending-projection 17/17, Astra's matched 17/17), not live.
# Check mode also compares titles/robots with Sunday's /home/arm/a1-rawhead-baseline.json when present (R6's post-reboot raw-head
# check reuses that file): a difference prints R6-NOTE, which is not a release failure but must be resolved before R6 (NO-GO).
# Admission: production runs the beta gate, so the probe mints a 15-minute beta claim from .env IN MEMORY (as signClaim does);
# the claim, cookie and secret are never printed or written. x-afldb-worker is recorded when present (tracing is off on production,
# so per-response worker identity is normally absent; the per-worker guarantee is P5 check 4 plus every sample passing).
# Run: tr -d '\r' < "$SUCC4/r1-rawhead.sh" | C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb bash -s -- baseline|check <UNACCEPTED_YEARS>
# Test seam: R1_LIB_ONLY=1 when sourced; rawhead_run <env-file> <port> <mode> <baseline-file> <unaccepted> <sunday-file>.
rawhead_run() {
local envf=$1 port=$2 mode=$3 bl=$4 unacc=$5 sunday=$6 js rc=0
js=$(mktemp --suffix=.mjs); chmod 600 "$js"
cat > "$js" <<'NODE'
import { createHmac } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import http from 'node:http';
const [port, mode, blFile, unaccArg, sundayFile] = process.argv.slice(2);
const env = process.env;
const b64 = (b) => Buffer.from(b).toString('base64url');
const payload = Buffer.from(JSON.stringify({ v: 1, kind: 'beta', sub: 'r1-rawhead', exp: Math.floor(Date.now() / 1000) + 900, epoch: Number(env.AFLDB_BETA_EPOCH ?? 1) }));
const cookie = `afldb_beta=${b64(payload)}.${b64(createHmac('sha256', env.AFLDB_SESSION_SECRET).update(payload).digest())}`;
const get = (path) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port: Number(port), path, method: 'GET', agent: false, headers: { cookie } }, (res) => {
    let body = ''; res.setEncoding('utf8'); res.on('data', (c) => { body += c; });
    res.on('end', () => resolve({ code: res.statusCode, cache: res.headers['x-nextjs-cache'] ?? null, worker: res.headers['x-afldb-worker'] ?? null, body }));
  });
  req.setTimeout(60000, () => req.destroy(new Error('timeout'))); req.on('error', reject); req.end();
});
const dec = (s) => s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;|&#160;/g, ' ');
// The document <title>: anywhere in the HTML (Next may stream metadata into <body>), but never inside <script> (the RSC payload)
// or <svg> (icon titles). Exactly one is required.
const doc = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '');
const titles = (h) => [...doc(h).matchAll(/<title[^>]*>([\s\S]*?)<\/title>/g)].map((m) => dec(m[1]));
const robots = (h) => (doc(h).match(/<meta name="robots" content="([^"]*)"/) || [, null])[1];
const text = (h) => dec(h.replace(/<!-- -->/g, '').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const sha = async (s) => (await import('node:crypto')).createHash('sha256').update(s).digest('hex');
const EXPECT = {
  '/brownlow/2026': '2026 Brownlow Medal — Winner, Votes & Leaderboard | AFLDB',
  '/seasons/2026': '2026 AFL Season — Ladder, Results & Finals | AFLDB',
};
const NOT_FOUND = 'Page not found | AFLDB', ROBOTS = 'noindex, nofollow';
const unaccepted = unaccArg === 'none' ? [] : unaccArg.split(',');
const out = { mode, at: new Date().toISOString(), pages: {}, controls: {}, unaccepted: {}, sitemap: {}, r6note: [] }; let bad = 0;
let bl = null;   // review A1-006: a missing or unreadable baseline is a STOP line, not a stack trace
if (mode === 'check') { try { bl = JSON.parse(readFileSync(blFile, 'utf8')); } catch (e) { console.log(`STOP baseline file ${blFile} cannot be read as JSON (${e.code ?? e.name}): row 4 never wrote a passing baseline there; check compares only with a PASSING baseline`); process.exit(1); } }
if (bl && bl.pass !== true) { console.log(`STOP baseline file ${blFile} is not a passing baseline (pass=${JSON.stringify(bl.pass ?? null)}): check compares only with a PASSING baseline`); process.exit(1); }
const fail = (where, why) => { bad += 1; (out.fails ??= []).push(`${where}: ${why}`); };
for (const p of Object.keys(EXPECT)) {
  const samples = [];
  for (let i = 0; i < 8; i += 1) {
    const r = await get(p); const t = titles(r.body), rb = robots(r.body);
    const s = { code: r.code, cache: r.cache, worker: r.worker, title: t.join(' || '), robots: rb };
    if (r.code !== 200) fail(p, `sample ${i} code ${r.code}`);
    if (t.length !== 1 || t[0] !== EXPECT[p]) fail(p, `sample ${i} title '${s.title}'`);
    if (rb !== ROBOTS) fail(p, `sample ${i} robots ${rb}`);
    if (bl && (s.title !== bl.pages[p].title || rb !== bl.pages[p].robots)) fail(p, `sample ${i} differs from the baseline`);
    if (p === '/brownlow/2026') {
      s.badges = (r.body.match(/badge badge-warn">Recorded ineligible</g) || []).length;
      s.winner = /Won by Nick Daicos with 47 votes/.test(text(r.body));
      if (!s.winner) fail(p, `sample ${i} winner sentence missing`);
      if (s.badges !== 14) fail(p, `sample ${i} ineligible badges ${s.badges}`);
    }
    samples.push(s);
  }
  out.pages[p] = { title: samples[0].title, robots: samples[0].robots, samples };
}
const notFoundCheck = async (p, n, record) => {
  const seen = [];
  for (let i = 0; i < n; i += 1) {
    const r = await get(p); const t = titles(r.body).join(' || ');
    seen.push({ code: r.code, title: t, won: /Won by /.test(text(r.body)) });
  }
  record[p] = seen; return seen;
};
for (const s of await notFoundCheck('/brownlow/2099', 4, out.controls)) {
  if (s.code !== 404 || s.title !== NOT_FOUND || s.won) fail('/brownlow/2099', `genuine 404 control ${JSON.stringify(s)}`);
}
for (const s of await notFoundCheck('/brownlow/02026', 2, out.controls)) if (s.code !== 404) fail('/brownlow/02026', `code ${s.code}`);
for (const y of unaccepted) {
  const seen = await notFoundCheck(`/brownlow/${y}`, 2, out.unaccepted);
  if (bl) for (const s of seen) if (s.code !== 404 || s.title !== NOT_FOUND || s.won) fail(`/brownlow/${y}`, `ISSUE-367 live control ${JSON.stringify(s)}`);
}
for (const p of ['/sitemap.xml', '/sitemap/1.xml', '/robots.txt']) {
  const r = await get(p); out.sitemap[p] = { code: r.code, sha256: await sha(r.body) };
  if (p === '/robots.txt') { if (r.code !== 200 || (bl && out.sitemap[p].sha256 !== bl.sitemap[p].sha256)) fail(p, `code ${r.code} or body differs from the baseline`); }
  else if (r.code !== 404) fail(p, `code ${r.code} (withheld under the beta gate: expect 404)`);
}
if (bl && sundayFile && existsSync(sundayFile)) {
  const sun = JSON.parse(readFileSync(sundayFile, 'utf8'));
  for (const p of Object.keys(EXPECT)) {
    if (sun.pages?.[p]?.title !== out.pages[p].title || sun.pages?.[p]?.robots !== out.pages[p].robots) out.r6note.push(`${p} title/robots differ from Sunday's a1 baseline`);
  }
}
out.bad = bad; out.pass = bad === 0;
// Astra r1 (R2-012b): only a PASSING sample is published at the baseline path, and never over an existing file; a FAILED sample is kept
// for diagnosis under its own new name (<baseline minus .json>.FAILED-<UTC time>.json), so an existing baseline is never touched and a
// failed run never blocks a same-day retry.
const wnew = (f, what) => { try { writeFileSync(f, JSON.stringify(out, null, 1), { flag: 'wx' }); return true; } catch (e) { console.log(`STOP cannot create ${what} ${f} (${e.code ?? e.message}); nothing was overwritten`); return false; } };
if (!bl && out.pass) {
  if (existsSync(blFile)) { console.log(`STOP baseline file ${blFile} already exists (kept unchanged; never overwritten)`); process.exit(1); }
  if (!wnew(blFile, 'the baseline file')) process.exit(1);
  console.log(`RAWHEAD BASELINE WRITTEN ${blFile} (a passing sample)`);
}
if (!bl && !out.pass) {
  const diag = `${blFile.replace(/\.json$/, '')}.FAILED-${out.at.replace(/[-:.]/g, '')}.json`;
  if (!wnew(diag, 'the diagnostic file')) process.exit(1);
  console.log(`RAWHEAD DIAGNOSTIC ${diag} (the FAILED sample, kept for diagnosis; never a baseline); ${existsSync(blFile) ? `the existing baseline ${blFile} is unchanged` : `no baseline file was written`}`);
}
console.log(JSON.stringify({ mode, pages: Object.fromEntries(Object.entries(out.pages).map(([k, v]) => [k, { title: v.title, robots: v.robots, codes: v.samples.map((s) => s.code), cache: v.samples.map((s) => s.cache), workers: v.samples.map((s) => s.worker), badges: v.samples.map((s) => s.badges ?? null) }])), controls: out.controls, unaccepted: out.unaccepted, sitemap: out.sitemap, fails: out.fails ?? [], bad }, null, 1));
for (const n of out.r6note) console.log(`R6-NOTE ${n}`);
if (bl && sundayFile && existsSync(sundayFile) && out.r6note.length === 0) console.log("R6-NOTE none: titles and robots equal Sunday's a1-rawhead baseline (R6's raw-head check stays valid)");
console.log(out.pass ? `RAWHEAD RESULT ${mode} PASS` : `RAWHEAD RESULT ${mode} FAIL (${bad})`);
process.exit(out.pass ? 0 : 1);
NODE
( set -a; . "$envf"; set +a; node "$js" "$port" "$mode" "$bl" "$unacc" "$sunday" ) || rc=$?
rm -f "$js"; return $rc
}
# --- D4 amended checks (2 Dec 2026): byte-identical in r1-p1-precheck.sh, r1-p2-ff.sh, r1-p3-build.sh, r1-p3b-build-check.sh,
# r1-p4-gate-promote.sh, r1-p5-accept.sh, r1-rawhead.sh, r1-rollback.sh and r1-m119-migrate.sh. Each check prints PASS only on its own success path and
# returns 1 after a STOP line otherwise; a caller uses `check ... || exit 1` (or `|| return 1`), never a bare test whose failure
# set -e can miss (inside an && list, or as a command substitution inside [ ], a failing command does not stop the script).
r1_clean() { # CHECKOUT: 0 only when `git status` itself exits 0 AND its porcelain output (untracked files included) is empty
  local out rc
  out=$(git -C "$1" status --porcelain --untracked-files=all 2> /dev/null) && rc=0 || rc=$?
  [ "$rc" = 0 ] || { echo "STOP git status failed in $1 (exit $rc), so the checkout's state is unknown; nothing was changed"; return 1; }
  [ -z "$out" ] || { echo "STOP checkout $1 is not clean (git status --porcelain --untracked-files=all); nothing was changed:"; printf '%s\n' "$out" | head -n 20 | sed 's/^/  /'; return 1; }
  return 0
}
r1_at_cand() { # CHECKOUT CAND: 0 only when HEAD is exactly CAND and r1_clean passes
  local h
  h=$(git -C "$1" rev-parse --verify --quiet HEAD) || { echo "STOP cannot read HEAD in $1; nothing was changed"; return 1; }
  [ "$h" = "$2" ] || { echo "STOP checkout HEAD $h is not CAND $2; nothing was changed"; return 1; }
  r1_clean "$1" || return 1
  echo "PASS checkout HEAD = CAND $2, git status exit 0, porcelain empty"
}
r1_start_checkout() { # CHECKOUT SERVE OLD CAND: the start state of P1 and P2: HEAD in {SERVE, OLD, CAND}, branch main, r1_clean
  local h b
  h=$(git -C "$1" rev-parse --verify --quiet HEAD) || { echo "STOP cannot read HEAD in $1; nothing was changed"; return 1; }
  [ "$h" = "$2" ] || [ "$h" = "$3" ] || [ "$h" = "$4" ] || { echo "STOP checkout HEAD $h is none of SERVE ${2:0:8}, OLD ${3:0:8}, CAND ${4:0:8}; nothing was changed"; return 1; }
  b=$(git -C "$1" rev-parse --abbrev-ref HEAD) || { echo "STOP cannot read the branch in $1; nothing was changed"; return 1; }
  [ "$b" = main ] || { echo "STOP checkout $1 is on '$b', not main; nothing was changed"; return 1; }
  r1_clean "$1" || return 1
  echo "PASS start checkout $h on main, git status exit 0, porcelain empty"
}
r1_service_state() { # UNIT: 0 only when ActiveState=active and NRestarts=0; otherwise a STOP line, never a PASS line
  local as nr
  as=$(${SC:-systemctl} show "$1" -p ActiveState --value 2> /dev/null) || as=unreadable
  nr=$(${SC:-systemctl} show "$1" -p NRestarts --value 2> /dev/null) || nr=unreadable
  if [ "$as" = active ] && [ "$nr" = 0 ]; then echo "PASS $1 ActiveState active, NRestarts 0"; return 0; fi
  echo "STOP $1 ActiveState=${as:-empty} NRestarts=${nr:-empty}: need active and 0 (a stopped or failed service, or an automatic restart nobody recorded): owner"
  return 1
}
r1_sitting_date() { # LITERAL: 0 only when the packet's SITTING_DATE literal is today's Australia/Melbourne date (real zone data)
  local lit=$1 today z re='^20[0-9]{2}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
  [ "$lit" != PENDING ] || { echo "STOP sitting date PENDING: no sitting date or window is approved (owner input); nothing was read or changed"; return 1; }
  [[ $lit =~ $re ]] || { echo "STOP sitting date '$lit' is not YYYY-MM-DD; nothing was read or changed"; return 1; }
  today=$(TZ=Australia/Melbourne date +%F) && z=$(TZ=Australia/Melbourne date +%Z) || { echo "STOP cannot read the date; nothing was read or changed"; return 1; }
  [ "$z" = AEDT ] || [ "$z" = AEST ] || { echo "STOP this host has no Australia/Melbourne zone data (zone reads '$z'); nothing was read or changed"; return 1; }
  [ "$today" = "$lit" ] || { echo "STOP today is $today (Australia/Melbourne), not the approved sitting date $lit; nothing was read or changed"; return 1; }
  echo "PASS sitting date $lit = today (Australia/Melbourne, $z)"
}
# --- end of the D4 amended checks

# The sitting date. PENDING until the owner (Stu) approves a sitting date and window; baseline mode then STOPs before it reads or
# writes anything, and check mode STOPs too (it names the baseline file). A value is new bytes: a new tested commit, a new manifest pin
# and a new review. Never an argument or an environment variable.
SITTING_DATE='PENDING'      # the approved sitting date, Australia/Melbourne, YYYY-MM-DD; PENDING until Stu approves a sitting date and window (owner input)

rh_serving() { # LABEL (C8 r8, for the evidence of row 15c): which release and which start of the service the samples were taken from; read-only
  local l i; l=$(readlink /home/arm/afldb-releases/current 2> /dev/null) || l=releases/unreadable; i=$(systemctl show afldb -p InvocationID --value 2> /dev/null) || i=unreadable
  echo "$1 release=${l#releases/} invocation=${i:-unreadable}"
}
main() {
set -euo pipefail; export LC_ALL=C
trap 'echo "STOP line $LINENO: $BASH_COMMAND"' ERR
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
C=/home/arm/projects/afldb
MODE=${1:?mode}; [[ $MODE =~ ^(baseline|check)$ ]]
UNACC=${2:?UNACCEPTED_YEARS from P1 (none or a comma list)}; [[ $UNACC =~ ^(none|[0-9]{4}(,[0-9]{4})*)$ ]]
{ [ "$(hostname)" = afldb-prod ] && [ "$(id -un)" = arm ]; } || { echo "STOP not afldb-prod as arm: refused"; exit 2; }
if [ "$MODE" = baseline ]; then r1_sitting_date "$SITTING_DATE" || exit 1
else [[ $SITTING_DATE =~ ^20[0-9]{2}-[01][0-9]-[0-3][0-9]$ ]] || { echo "STOP sitting date $SITTING_DATE: check mode needs the dated baseline file"; exit 1; }; fi
echo "== R1 rawhead $MODE $(date -u +%FT%TZ) unaccepted=$UNACC"
P=$(sed -n 's/^PORT=//p' "$C/.env" | tail -1 | tr -d '"'); P=${P:-3100}; [[ $P =~ ^[0-9]+$ ]]
rh_serving "RAWHEAD SERVING-BEFORE"
rawhead_run "$C/.env" "$P" "$MODE" "/home/arm/r1-rawhead-baseline-3439bb3f-$SITTING_DATE.json" "$UNACC" /home/arm/a1-rawhead-baseline.json
rh_serving "RAWHEAD SERVING-AFTER"
}
if [ "${R1_LIB_ONLY:-0}" = 1 ]; then return 0 2>/dev/null || exit 0; fi
main "$@" < /dev/null
