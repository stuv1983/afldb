#!/usr/bin/env bash
# deploy | ISSUE-388 P5 DEV-host evidence run driver, one phase per invocation
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P5 DEV-host evidence run driver, one phase per invocation, loopback builds only (adapted 12 Dec 2026 from p4/tools/run.sh;
# every P2-P4 fix kept: shred and abort-shred over EVERY P5 workspace, servers at AFLDB_POOL_MAX=3 (serve.sh slot budget), one build at a time, union of capture keys).
# Usage: bash run.sh <kit-dir> <base-stamp> <cand-stamp> <design-stamp> <phase> [arg] [flag]
#   kit-dir       /mnt/ssd/afldb-i388-p6-kit (this tools folder, copied to the host)
#   base-stamp    UTC stamp of the base build workspace      /mnt/ssd/afldb-i388-p6-base-<stamp>   (:3892 single process)
#   cand-stamp    UTC stamp of the candidate workspace       /mnt/ssd/afldb-i388-p6-cand-<stamp>   (:3891 single process; four traced workers only for `serve-four`)
#   design-stamp  UTC stamp of the three design workspaces   /mnt/ssd/afldb-i388-p6-{fr,sd,ca}-<stamp> (:3893 / :3894 / :3895, single process each)
#   (build.sh creates every workspace with the label and stamp it is given; ports are 3890-3899 only, 3100 and 8090 are never used)
# Phases (S4a: no admin needed; S4b: admin 21 only, after the owner reactivates it and the main session says so):
#   S4a  serve | serve-designs | serve-four [cand|fr|sd|ca] | stop | routes | html [group] [--self | <previous html-compare.json>] | e1mid <label> | sdcheck
#        | pw-classic | pw-live <fr|sd|ca> [--consent-unanswered] | pw-live-p6 <fr|sd|ca> [--consent-unanswered] | fault <base|cand|fr|sd|ca> | fault-compare <fr|sd|ca>
#        | ph <fr|sd|ca> [extra ph-probe flags] | sweep <fr|sd|ca|cand> [--routes=a,b] [--widths=..] [--schemes=..] | pw-profile <fr|sd|ca> | pw-404 <fr|sd|ca> | body | seo | frfit | overflow <fr|sd|ca|cand>
#        | styles <baseline-computed-style.json> | css-bytes | classic-font-check | search-count [--since <iso>] | search-check | search-delete <n> | ledger
#   S4b  census <label> | reset | isr | pw-preview | pw-signout | after-window | revoke | abort | shred
#        census labels: after-reactivation | before-reset | after-reset | after-revoke | after-deactivation | any other label (print only)
# Telemetry controls (R11-388-23/24, plan 15): every tool sends x-afldb-run-tag afldb-issue388-p6; servers run with AFLDB_NL_RUN_TAG=accept so a /search render is
# TAGGED. Loopback only. The shared pacer and ledger live in AFLDB_P5_TELEMETRY_DIR=<cand workspace>/p5/telemetry (at most 25 logging loads per trailing
# 60 s per port, at least 2.5 s apart). Each phase runs under a pass id (AFLDB_P5_PASS_ID, default "<phase>[-<arg>]") and the caller's planned load count
# (AFLDB_P5_PLANNED_LOADS, set per phase from the orchestrator's budget; a phase refuses to exceed +10% of it. 0 or unset = unbudgeted, printed as a warning).
# `ledger` summarises the ledger; `search-count --since` reconciles it against the database (equal | db-below | db-above | ambiguous-unanswered).
# Secrets come from 0600 files and the workspace .env into the environment, never argv, and are never printed. The Super Admin clear-telemetry action is never opened.
# Evidence lands in <cand workspace>/p5/out (phase outputs and logs); the capture specs write images and JSON there.
# Capture env contract (kept): AFLDB_E2E_P2/P3/P4=1 gates, AFLDB_E2E_DESIGN, AFLDB_E2E_CONSENT, AFLDB_E2E_CLASSIC_NR_FILE, AFLDB_E2E_CAPTURE_ROUTES (JSON from routes.cjs capture).
# P6 S3 (15 Dec 2026): the P6 passes are gated by AFLDB_E2E_P6=1 (exported with the earlier gates) and titled `[p6:<design>] ...` and `[p6:classic] ...`. `pw-live-p6` runs them with
# `routes.cjs capture p6all <design>` and the filter `\[p6:` (PW_GREP_P6 overrides it); pw-classic's default filter is now `\[p[2-6]:classic` (a superset of the P5 one; PW_GREP_CLASSIC overrides it) and also
# exports AFLDB_E2E_P6=1, so the Classic file gains its top-level `p6` key; `pw-live` (the E11 P5 replay, filter `\[p[45]:`, group p5all) is UNCHANGED. Planned logging loads of one pw-live-p6 design pass:
# 2 (the NL no-answer control frame /search?q=zzqxv at 1440 and 390, each with one ledgered autocomplete request); the AFLW SearchBox pass adds 4 autocomplete requests per project width of 1440 and 390 (ledgered, not
# logging). `fault` (E6 error boundary, owner OD-2): ONE build per invocation, a single server on :3896 started with `serve.sh --fault`, then tools/fault-pilot.cjs at FAULT_WIDTHS (default 1440,390,360) over
# FAULT_ROUTES (default /aflw/clubs,/aflw/seasons,/aflw/venues), writing <out>/fault/fault-pilot-<label>.json and .txt (labels base, cand, fr, sd, ca); `fault-compare <d>` writes fault-compare-<d>.txt (design vs base).
# `ph <d>` runs ph-probe (--mode served) over `routes.cjs ph-routes p6` for the SearchBox and TableFilters placeholders (E9; no logging load). Nothing here reaches a database but the servers' own reads.
# P6 S6a (16 Dec 2026): `ph` waits for the COMPLETED typewriter string before the `before__` frame and measures it (f.completed), and asserts the filter-field count on the default matrix: --expect-filter 80 (fr), 64 (sd), 64 (ca)
# (exit 5 on a mismatch or a non-PASS filter field; exit 4 on a completed-string FAIL). A fresh per-string measure is `ph-probe.cjs --mode completed --routes <list> --widths <list>` (see its header); it is not a run.sh phase.
# P6 S7 (16 Dec 2026, brief 110): `sweep <fr|sd|ca|cand>` runs tools/sweep-p6.cjs, the whole-site readiness sweep of ONE build (cand = the Classic candidate on :3891): every manifest route (one instance each) x widths 360,390,760,761,834,1440 x
# stored light and dark, probes overflow / placeholder (completed string) / pinned identity / focus / hydration, frames at 360, 390 and 1440. No logging load (the /search?q= states are excluded by the tool). It writes
# $OUT/sweep-<d>/sweep-<d>.json, sweep-<d>.txt and images/, and the console log $OUT/sweep-<d>.log. The ONE optional extra argument narrows a re-run (`--routes=a,b`, `--widths=360,390`, `--schemes=light`; env AFLDB_SWEEP_ROUTES / _WIDTHS / _SCHEMES
# also work); the caller's page-load budget is AFLDB_SWEEP_PLANNED_LOADS (a plan over +10% of it is refused; unset = a printed warning). `node sweep-p6.cjs --list --design <d>` prints the route -> instance table without a browser or a server.
# P5: the P5 passes are gated by AFLDB_E2E_P5=1 (exported with the earlier gates) and titled `[p5:<design>] ...` and `[p5:classic] ...`; the pw-live filter is
# `\[p[45]:` and the pw-classic filter `\[p[2345]:classic`; PW_GREP / PW_GREP_CLASSIC / PW_GREP_PROFILE override them. AFLDB_E2E_TELEMETRY_DIR,
# AFLDB_E2E_PASS_ID and AFLDB_E2E_PLANNED_LOADS carry the telemetry controls to the capture spec. The kit dir is passed as AFLDB_KIT_DIR (probe-overflow's in-page probe).
#
# Cold (never-requested, on-demand) player slugs, p5/instances.json cold_assignment. Assignment:
#   site-design-check  FR bruce-reid-2407 | SD beau-mccreery-1060 | CA esava-ratugolea-4255 | Classic candidate bailey-banfield-938
#   loopback E8 ISR proof (ISR_COLD, first with no ISR entry)  jack-bennett-6136 (cold match id 12906)
#   DEV-cluster E8 (dev-deploy-host.sh)  ben-mckay-1114, spares fred-bamford-4519 and lachlan-keeffe-8368 (cold match id 14154)
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
[ "$#" -ge 5 ] || { echo "usage: bash run.sh <kit-dir> <base-stamp> <cand-stamp> <design-stamp> <phase> [arg] [flag]"; exit 2; }
K="$1"; BSTAMP="$2"; CSTAMP="$3"; DSTAMP="$4"; PHASE="$5"; ARG="${6:-}"; FLAG="${7:-}"
case "$K" in /mnt/ssd/afldb-i388-p6-*) ;; *) echo "REFUSE kit dir $K"; exit 4 ;; esac
B="/mnt/ssd/afldb-i388-p6-base-$BSTAMP"; C="/mnt/ssd/afldb-i388-p6-cand-$CSTAMP"
declare -A WS=( [fr]="/mnt/ssd/afldb-i388-p6-fr-$DSTAMP" [sd]="/mnt/ssd/afldb-i388-p6-sd-$DSTAMP" [ca]="/mnt/ssd/afldb-i388-p6-ca-$DSTAMP" )
declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
declare -A DESIGN=( [fr]=footy-record [sd]=stats-desk [ca]=club-archive )
# The on-demand (cold) player slugs of `site-design-check`, one per build (never used in an earlier phase; instances.json cold_assignment).
declare -A COLD=( [fr]=bruce-reid-2407 [sd]=beau-mccreery-1060 [ca]=esava-ratugolea-4255 )
CAND_COLD=bailey-banfield-938      # the Classic candidate's site-design-check cold check
# E8 loopback: cold PLAYER slug first, then the spares; isr-proof.cjs takes the first one with no ISR entry yet. Cold match id 12906 is reserved for it.
ISR_COLD='["jack-bennett-6136"]'
ISR_COLD_MATCHES='["12906"]'
ISR_DYNAMIC='["/match-search?search=1&season_min=2000&season_max=2005&margin_max=10","/players?name=smith","/players/compare?a=2604&b=10244","/venues/melbourne-cricket-ground/matches","/grid-solver"]'
MATCH_WITNESS=/matches/16726
PC=3891; PB=3892
for p in "$PC" "$PB" "${PORT[@]}"; do
  case "$p" in 3100|8090) echo "REFUSE port $p"; exit 4 ;; esac
  case "$p" in 389[0-9]) ;; *) echo "REFUSE port $p (3890-3899 only)"; exit 4 ;; esac
done
TAG=afldb-issue388-p6
AT='@'; DOM=example.invalid   # assembled, so no address is written in the evidence folder
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"   # the existing temporary admin, auth_users.id 21 (never created here)
S="$C/p6/secret"
OUT="$C/p6/out"
NRFILE="$OUT/classic-nr.json"   # written by pw-classic (Classic candidate), read by every pw-live (E6)
TELE="$C/p6/telemetry"
export AFLDB_P5_TELEMETRY_DIR="$TELE" AFLDB_KIT_DIR="$K"
export AFLDB_P5_PASS_ID="${AFLDB_P5_PASS_ID:-$PHASE${ARG:+-${ARG##*/}}}"
PLANNED="${AFLDB_P5_PLANNED_LOADS:-0}"; export AFLDB_P5_PLANNED_LOADS="$PLANNED"
case "$PHASE" in html|e1mid|body|seo|frfit|overflow|css-bytes|classic-font-check|pw-classic|pw-live|pw-live-p6|pw-profile|pw-404|isr|after-window|pw-preview|pw-signout)
  [ "$PLANNED" != 0 ] || echo "WARNING: AFLDB_P5_PLANNED_LOADS is unset or 0: this pass is unbudgeted (paced and ledgered, but no +10% refusal)" ;;
esac
envval() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const t=l.trim();if(!t||t[0]==="#")continue;const i=t.indexOf("=");if(i<0)continue;if(t.slice(0,i).trim()!==process.argv[2])continue;let v=t.slice(i+1).trim();if((v[0]==="\""&&v.endsWith("\""))||(v[0]==="'"'"'"&&v.endsWith("'"'"'")))v=v.slice(1,-1);process.stdout.write(v)}' "$1" "$2"; }
# The route instances live in routes.cjs. `capture <group> [design]` is the JSON the capture spec parses
# (p5 | p5-nl | p5all | p4 | p4-profile | p4all | p3 | p2 | all | all-nolog | banner | unmatched; the optional design drops another design's recapture).
routes_json() { node "$K/routes.cjs" capture "${1:-p5}" "${2:-}"; }
# pw <base-url> <evidence-dir> <build-repo> [env assignments...] -- [playwright args...]     (PW_ROUTES=p5|p5-nl|p5all|p4|p4-profile|all|banner, default p5; PW_DESIGN=<design>)
pw() {
  local url="$1" ev="$2" bdir="$3"; shift 3
  local extra=(); while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do extra+=("$1"); shift; done; shift || true
  ( cd "$C/repo"
    export AFLDB_E2E_BASE_URL="$url" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$ev" AFLDB_E2E_RUN_TAG="$TAG" AFLDB_E2E_TARGET_CLASS=loopback
    export AFLDB_E2E_TELEMETRY_DIR="$TELE" AFLDB_E2E_PASS_ID="$AFLDB_P5_PASS_ID" AFLDB_E2E_PLANNED_LOADS="$PLANNED"
    export AFLDB_E2E_CAPTURE_ROUTES="$(routes_json "${PW_ROUTES:-p5}" "${PW_DESIGN:-}" | tr -d '\n')"
    export AFLDB_E2E_BUILD_ID="$(cat "$bdir/.next/BUILD_ID")" AFLDB_E2E_AFLDB_ENV="$(envval "$bdir/.env" AFLDB_ENV)"
    export AFLDB_E2E_BETA_EPOCH="$(envval "$bdir/.env" AFLDB_BETA_EPOCH)"; [ -n "$AFLDB_E2E_BETA_EPOCH" ] || export AFLDB_E2E_BETA_EPOCH=1
    export AFLDB_E2E_SESSION_SECRET="$(envval "$bdir/.env" AFLDB_SESSION_SECRET)"
    if [ -f "$S/admin.secret" ]; then
      export AFLDB_E2E_ADMIN_EMAIL="$(cat "$S/admin.email")" AFLDB_E2E_ADMIN_PASSWORD="$(cat "$S/admin.secret")" AFLDB_E2E_ADMIN_TOTP_SECRET="$(cat "$S/admin.totp")"
    fi
    for a in "${extra[@]}"; do export "$a"; done
    mkdir -p "$ev"
    npx playwright test -c playwright.admin-nav.config.ts "$@" )
}
totp_wait() { sleep $(( 30 - $(date +%s) % 30 + 3 )); }  # a fresh TOTP step for each sign-in
# The throwaway address is assembled at runtime into a 0600 file; nothing is written to the evidence folder.
ensure_email() { install -d -m 700 "$S"; ( umask 077; [ -s "$S/admin.email" ] || printf '%s\n' "$EMAIL" > "$S/admin.email" ); }
LEFTOVER=( -name '*.har' -o -name '*.webm' -o -name 'trace*.zip' -o -name 'state.json' -o -name 'admin.*' -o -name 'census-before.json' )
# Overwrite (when `shred` exists) and remove the secret files (password, TOTP, the reset tool's output, the address, the census before the reset), the saved
# browser state and every trace, video, HAR or state file of the signed-in run, then prove them absent. P5 (amendment 15.9): over EVERY P5 workspace that
# held a state file or trace (cand, base and the three design workspaces), not the candidate alone. Returns 1 when anything is left.
# Used by the `shred` phase and by the `abort` phase (P2 12.6 items 4 and 5).
shred_one() { # <workspace> -> prints the proof lines, returns 1 when anything is left
  local W="$1" d bad=0 n=0
  [ -d "$W" ] || { echo "$(basename "$W"): not present"; return 0; }
  local ws="$W/p6/secret" auth="$W/repo/tests/admin-nav/.auth" tr="$W/repo/test-results" o="$W/p6/out"
  if command -v shred > /dev/null; then
    for d in "$ws" "$auth" "$tr"; do [ -d "$d" ] && find "$d" -type f -exec shred -u -n 1 {} + || true; done
    [ -d "$o" ] && find "$o" -type f \( "${LEFTOVER[@]}" \) -exec shred -u -n 1 {} + || true
  fi
  rm -rf "$ws" "$auth" "$tr" "$W/repo/playwright-report"
  [ -d "$o" ] && find "$o" -type f \( "${LEFTOVER[@]}" \) -delete || true
  [ ! -e "$ws" ] && echo "$(basename "$W") secret dir: absent" || { echo "$(basename "$W") secret dir: PRESENT"; bad=1; }
  [ ! -e "$auth/state.json" ] && echo "$(basename "$W") browser state: absent" || { echo "$(basename "$W") browser state: PRESENT"; bad=1; }
  [ ! -e "$tr" ] && echo "$(basename "$W") test-results: absent" || { echo "$(basename "$W") test-results: PRESENT"; bad=1; }
  # search only directories that still exist (find on a removed directory exits 1 under pipefail; P2-F12)
  [ -d "$o" ] && n="$(find "$o" -type f \( "${LEFTOVER[@]}" \) | wc -l)"
  echo "$(basename "$W") trace, video, HAR, state or admin.* files left under out/: $n"; [ "$n" = 0 ] || bad=1
  return "$bad"
}
shred_secrets() {
  local W bad=0
  for W in "$C" "$B" "${WS[fr]}" "${WS[sd]}" "${WS[ca]}"; do shred_one "$W" || bad=1; done
  return "$bad"
}
isr_cfg() {
  C_="$C" PC_="$PC" OUT_="$OUT" S_="$S" TAG_="$TAG" COLD_="$ISR_COLD" COLDM_="$ISR_COLD_MATCHES" DYN_="$ISR_DYNAMIC" MW_="$MATCH_WITNESS" TELE_="$TELE" node -e '
    const e = process.env;
    process.stdout.write(JSON.stringify({
      repo: `${e.C_}/repo`, base: `http://localhost:${e.PC_}`, out: `${e.OUT_}/isr`, cls: "loopback", telemetryDir: e.TELE_,
      isrRoute: "/seasons/1964", clubPath: "/clubs/fitzroy", witnessRoutes: ["/seasons/1964", "/clubs/fitzroy", "/brownlow/2003", e.MW_],
      afterWindowRoutes: ["/seasons/1964", "/brownlow/2003", e.MW_],
      coldSlugs: JSON.parse(e.COLD_), coldMatchIds: JSON.parse(e.COLDM_), dynamicRoutes: JSON.parse(e.DYN_), runTag: e.TAG_, design: "stats-desk",
      admin: { emailFile: `${e.S_}/admin.email`, passwordFile: `${e.S_}/admin.secret`, totpFile: `${e.S_}/admin.totp` },
    }));' > "$C/p6/isr.json"
}
# A candidate-vs-designs config for the HTTP compare tools (seo, body): the Classic candidate, the same-day base and the three design builds. body and seo
# share one pass id and one cache directory, so each instance is fetched once per build per pass (R11-388-17).
designs_cfg() { # <config-file> <out-subdir> [fr|sd|ca: only that design, S4a: at most three servers at once = cand + base + one design]
  ONLY_="${3:+${DESIGN[$3]:?body and seo take fr, sd or ca}}" C_="$C" PC_="$PC" PB_="$PB" OUT_="$OUT/$2${3:+-$3}" TAG_="$TAG" P3_="${PORT[fr]}" P4_="${PORT[sd]}" P5_="${PORT[ca]}" TELE_="$TELE" PASS_="e7-$CSTAMP" PLAN_="$PLANNED" CACHE_="$OUT/fetch-cache" node -e '
    const e = process.env;
    process.stdout.write(JSON.stringify({
      candidate: { repo: `${e.C_}/repo`, base: `http://127.0.0.1:${e.PC_}` }, base: { base: `http://127.0.0.1:${e.PB_}` },
      designs: Object.fromEntries(Object.entries({ "footy-record": { base: `http://127.0.0.1:${e.P3_}` }, "stats-desk": { base: `http://127.0.0.1:${e.P4_}` }, "club-archive": { base: `http://127.0.0.1:${e.P5_}` } }).filter(([d]) => !e.ONLY_ || d === e.ONLY_)),
      runTag: e.TAG_, out: e.OUT_, group: "p5all", cls: "loopback", telemetryDir: e.TELE_, passId: e.PASS_, planned: Number(e.PLAN_), cacheDir: e.CACHE_,
    }));' > "$1"
}
# The Classic candidate-vs-base HTML compare config (html and e1mid): <group> <out-dir> <config-file>.
html_cfg() {
  C_="$C" B_="$B" PC_="$PC" PB_="$PB" OUT_="$2" TAG_="$TAG" GRP_="$1" TELE_="$TELE" PASS_="$AFLDB_P5_PASS_ID" PLAN_="$PLANNED" node -e '
    const e = process.env; const t = "issues/open/AFLDB-ISSUE-388-evidence/baseline/tools";
    process.stdout.write(JSON.stringify({
      builds: { cand: { repo: `${e.C_}/repo`, base: `http://127.0.0.1:${e.PC_}` }, base: { repo: `${e.B_}/repo`, base: `http://127.0.0.1:${e.PB_}` } },
      normaliser: `${e.C_}/repo/${t}/normalise-html.cjs`, redactor: `${e.C_}/repo/${t}/redact-emails.cjs`,
      out: e.OUT_, runTag: e.TAG_, group: e.GRP_, telemetryDir: e.TELE_, passId: e.PASS_, planned: Number(e.PLAN_),
    }));' > "$3"
}
mkdir -p "$OUT" "$TELE"
case "$PHASE" in
  serve) bash "$K/serve.sh" start "$C" "$PC"; bash "$K/serve.sh" start "$B" "$PB" ;;
  serve-designs) for d in fr sd ca; do bash "$K/serve.sh" start "${WS[$d]}" "${PORT[$d]}"; done ;;
  serve-four) # a four-worker traced server, ALONE (serve.sh refuses it while any other P5 server or a build runs): E8 and site-design-check only
    t="${ARG:-cand}"
    if [ "$t" = cand ]; then bash "$K/serve.sh" start "$C" "$PC" --four-workers
    else bash "$K/serve.sh" start "${WS[$t]:?serve-four takes cand, fr, sd or ca}" "${PORT[$t]}" --four-workers; fi ;;
  stop) bash "$K/serve.sh" stop "$C" "$PC"; bash "$K/serve.sh" stop "$B" "$PB"
        for d in fr sd ca; do [ -d "${WS[$d]}" ] && bash "$K/serve.sh" stop "${WS[$d]}" "${PORT[$d]}"; done; true ;;
  routes) # E1 / E7 item 1: the route table of every build equals the same-day base
    for W in "$C" "${WS[fr]}" "${WS[sd]}" "${WS[ca]}"; do
      echo "== $(basename "$W") vs base"; diff "$B/p6/route-table.txt" "$W/p6/route-table.txt" && echo "IDENTICAL"; done | tee "$OUT/route-tables.txt"; true ;;
  html) # E1 and E1-early: Classic candidate vs same-day base, normalised HTML of every route instance, with the clientRef pre-step on the NL answer states
        # (15.8), the layout/error chunk bytes (P4-E1-LAYOUT) and the search-state gate; recorded AFLDB_BUILD_WORKERS must be equal.
        # ARG: a routes.cjs group (default p5all). FLAG: --self (base against base: the pre-step proof) or the previous html-compare.json (rerun ONLY the instances
        # that differed, R11-388-17; HTML_ONLY=a,b adds --only)
        # E1-early F-005: --self writes html-compare-self/, --rerun-from writes html-compare-rerun/, a plain run html-compare/ (three distinct directories)
    SUF=""; EXTRA=(); case "$FLAG" in "") ;; --self) SUF=-self; EXTRA=(--self) ;; *) SUF=-rerun; EXTRA=(--rerun-from "$FLAG") ;; esac
    html_cfg "${ARG:-p5all}" "$OUT/html-compare$SUF" "$C/p6/html.json"
    [ -z "${HTML_ONLY:-}" ] || EXTRA+=(--only "$HTML_ONLY")
    node "$K/html-compare.cjs" "$C/p6/html.json" "${EXTRA[@]}" | tee "$OUT/html-compare$SUF.txt" ;;
  e1mid) # E1-mid (R9-388-05): the Classic candidate rebuilt at a later sha (build.sh cand, new stamp) vs the same base, the P5 instances only:
         # script-element and chunk counts per route, link counts and CSS bytes. A difference goes to the owner; S2 continues. ARG: a label (e.g. short sha)
    L="${ARG:?e1mid needs a label, e.g. the candidate short sha}"; EM="$OUT/e1mid-$L"; mkdir -p "$EM"
    html_cfg p5all "$EM/html-compare" "$C/p6/html-e1mid-$L.json"
    node "$K/html-compare.cjs" "$C/p6/html-e1mid-$L.json" | tee "$EM/html-compare.txt" || echo "E1-MID html-compare reported a difference (see $EM/html-compare.txt)"
    node "$K/css-bytes.cjs" "$C/repo" "http://127.0.0.1:$PC" "$B/repo" "http://127.0.0.1:$PB" "$EM/css-bytes.json" all-nolog | tee "$EM/css-bytes.txt" || true
    node -e '
      const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const rs = j.results;
      const d = rs.filter((r) => r.cand.scriptTags !== r.base.scriptTags || r.cand.chunkCount !== r.base.chunkCount);
      console.log(`E1-MID ${process.argv[2]}: ${rs.length} P5 Classic instances; script elements or chunks differ cand vs base on ${d.length}`
        + (d.length ? `: ${d.map((r) => `${r.name} scripts ${r.cand.scriptTags}/${r.base.scriptTags} chunks ${r.cand.chunkCount}/${r.base.chunkCount}`).join("; ")}` : ""));
    ' "$EM/html-compare/html-compare.json" "$L" | tee "$EM/e1mid-summary.txt" ;;
  sdcheck) # E7 item 2 (site-design-check): on every build, each with its own never-requested on-demand player slug. It uses four workers: run `serve-four` for the
           # target alone, then this phase with ARG = fr | sd | ca | cand (one build per invocation)
    t="${ARG:?sdcheck takes fr, sd, ca or cand}"
    if [ "$t" = cand ]; then W="$C"; p="$PC"; exp=classic; pl="$CAND_COLD"; else W="${WS[$t]:?}"; p="${PORT[$t]}"; exp="${DESIGN[$t]}"; pl="${COLD[$t]}"; fi
    ( cd "$W/repo"; node deploy/release.mjs site-design-check --url "http://127.0.0.1:$p" --expect "$exp" \
        --season 1964 --club fitzroy --player "$pl" --workers 4 --expect-build "$(cat .next/BUILD_ID)" --env-file .env ) 2>&1 | tee "$OUT/site-design-check-$t.txt" ;;
  pw-classic) # E1 Classic captures of cand and base (unchanged Classic mode, every route instance), then the Classic not-recorded file (E6)
    PW_ROUTES=all-no-route-404-nolog pw "http://localhost:$PC" "$OUT/pw-classic-cand" "$C/repo" ${CONSENT:+AFLDB_E2E_CONSENT=$CONSENT} -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-classic-cand.log"
    PW_ROUTES=all-no-route-404-nolog pw "http://localhost:$PB" "$OUT/pw-classic-base" "$B/repo" ${CONSENT:+AFLDB_E2E_CONSENT=$CONSENT} -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-classic-base.log"
    PW_ROUTES=all pw "http://localhost:$PC" "$OUT/pw-classic-cand" "$C/repo" AFLDB_E2E_P2=1 AFLDB_E2E_P3=1 AFLDB_E2E_P4=1 AFLDB_E2E_P5=1 AFLDB_E2E_P6=1 AFLDB_E2E_DESIGN=classic AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE" \
      -- --no-deps --project=capture-1440 --grep "${PW_GREP_CLASSIC:-\\[p[2-6]:classic}" 2>&1 | tee "$OUT/pw-classic-nr.log" ;;
  pw-live) d="$ARG"; W="${WS[$d]:?pw-live needs fr, sd or ca}"   # E3-E6, E9 and E7 item 3: anonymous, env-unready build, P5 capture routes (and P4 for the earlier gates)
    # Consent is DECLINED by default (plan 6). The one consent-unanswered pass per design is `pw-live <d> --consent-unanswered`: banner placement only
    # (/search at 1440 and 390 for the P5 banner pass, /brownlow/2003 kept), output suffix -unanswered.
    [ -s "$NRFILE" ] || { echo "REFUSE: $NRFILE missing; run pw-classic first (E6 needs the Classic not-recorded file)"; exit 4; }
    CONSENT_MODE=declined; S_=""; GRP="${PW_LIVE_GROUP:-p5all}"   # S4a: p5all (the spec header: `routes.cjs capture p5all`); group p5 holds no logging NL instance, so E4 live would be unproven
    if [ "$FLAG" = "--consent-unanswered" ]; then CONSENT_MODE=unanswered; S_="-unanswered"; GRP=banner; elif [ -n "$FLAG" ]; then echo "unknown flag $FLAG"; exit 2; fi
    PW_ROUTES="$GRP" PW_DESIGN="${DESIGN[$d]}" pw "http://127.0.0.1:${PORT[$d]}" "$OUT/pw-live-$d$S_" "$W/repo" AFLDB_E2E_P2=1 AFLDB_E2E_P3=1 AFLDB_E2E_P4=1 AFLDB_E2E_P5=1 AFLDB_E2E_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT="$CONSENT_MODE" AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE" \
      -- --no-deps ${PW_PROJECTS:---project=capture-1440 --project=capture-834 --project=capture-390} --grep "${PW_GREP:-\\[p[45]:}" 2>&1 | tee "$OUT/pw-live-$d$S_.log" ;;   # PW_PROJECTS (S4a): a subset of the capture projects, to keep a pass inside the 60 min globalTimeout (F-S3b-04)
  pw-live-p6) d="$ARG"; W="${WS[$d]:?pw-live-p6 needs fr, sd or ca}"   # P6 E3, E5, E6 (not found), E9, E10 and the R22-388-01 control frames: anonymous, env-unready build, group p6all
    [ -s "$NRFILE" ] || { echo "REFUSE: $NRFILE missing; run pw-classic first (E5 and E6 need the Classic p6 key)"; exit 4; }
    CONSENT_MODE=declined; S_=""
    if [ "$FLAG" = "--consent-unanswered" ]; then CONSENT_MODE=unanswered; S_="-unanswered"; elif [ -n "$FLAG" ]; then echo "unknown flag $FLAG"; exit 2; fi
    PW_ROUTES=p6all PW_DESIGN="${DESIGN[$d]}" pw "http://127.0.0.1:${PORT[$d]}" "$OUT/pw-live-p6-$d$S_" "$W/repo" AFLDB_E2E_P2=1 AFLDB_E2E_P3=1 AFLDB_E2E_P4=1 AFLDB_E2E_P5=1 AFLDB_E2E_P6=1 AFLDB_E2E_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT="$CONSENT_MODE" AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE" \
      -- --no-deps ${PW_PROJECTS:---project=capture-1440 --project=capture-834 --project=capture-390} --grep "${PW_GREP_P6:-\\[p6:}" 2>&1 | tee "$OUT/pw-live-p6-$d$S_.log" ;;
  fault) # E6 error boundary under a fault-injected server (owner OD-2): ONE build per invocation; the server is started with --fault on :3896 and stopped afterwards
    t="${ARG:?fault takes base, cand, fr, sd or ca}"; PF=3896; FO="$OUT/fault"; mkdir -p "$FO"
    case "$t" in base) W="$B" ;; cand) W="$C" ;; fr|sd|ca) W="${WS[$t]}" ;; *) echo "fault takes base, cand, fr, sd or ca"; exit 2 ;; esac
    bash "$K/serve.sh" start "$W" "$PF" --fault
    rc=0; node "$K/fault-pilot.cjs" "$W/repo" "http://127.0.0.1:$PF" "$t" "$FO" --routes "${FAULT_ROUTES:-/aflw/clubs,/aflw/seasons,/aflw/venues}" --widths "${FAULT_WIDTHS:-1440,390,360}" || rc=$?
    bash "$K/serve.sh" stop "$W" "$PF"; exit "$rc" ;;
  fault-compare) d="${ARG:?fault-compare takes fr, sd or ca}"   # every behavioural measure of the design against the base under the same fault; a design-only difference is a FINDING
    node "$K/fault-pilot.cjs" --compare "$OUT/fault/fault-pilot-base.json" "$OUT/fault/fault-pilot-$d.json" "$OUT/fault/fault-compare-$d.txt" ;;
  ph) d="${ARG:?ph takes fr, sd or ca}"; W="${WS[$d]:?}"   # E9 placeholders on the P6 routes (SearchBox and TableFilters text fields): F-M7-01 rendered text-area measure, reference-extent pixel check, fail closed
    mkdir -p "$OUT/ph-$d"
    # P6 S6a (16 Dec 2026): the default served matrix asserts its expected filter-field count (fr 80, sd 64, ca 64; S6a review item 7). A narrowed run (an extra flag, or AFLDB_PH_WIDTHS / AFLDB_PH_ROUTES / AFLDB_PH_MODE) measures a different set, so it asserts nothing.
    declare -A PHX=( [fr]=80 [sd]=64 [ca]=64 ); PHE="${PHX[$d]:?}"; { [ -z "$FLAG" ] && [ -z "${AFLDB_PH_WIDTHS:-}${AFLDB_PH_ROUTES:-}${AFLDB_PH_MODE:-}" ]; } || PHE=""
    node "$K/ph-probe.cjs" "$W/repo" "http://127.0.0.1:${PORT[$d]}" "$OUT/ph-$d" --mode served --design "${DESIGN[$d]}" --build "$d" --shots "$OUT/ph-$d/shots" --routes "$(node "$K/routes.cjs" ph-routes p6)" ${PHE:+--expect-filter="$PHE"} ${FLAG:+"$FLAG"} 2>&1 | tee "$OUT/ph-$d.txt" ;;
  sweep) d="${ARG:?sweep takes fr, sd, ca or cand}"   # S7 whole-site readiness sweep (one build per invocation; P6-I-9, E3, E9); measures and reports, fixes nothing
    if [ "$d" = cand ]; then swport="$PC"; swrepo="$C/repo"; swdesign=cand; else swport="${PORT[$d]:?sweep takes fr, sd, ca or cand}"; swrepo="${WS[$d]}/repo"; swdesign="$d"; fi
    mkdir -p "$OUT/sweep-$d"
    node "$K/sweep-p6.cjs" "$swrepo" "http://127.0.0.1:$swport" "$OUT/sweep-$d" --design "$swdesign" --label "$d" ${FLAG:+"$FLAG"} 2>&1 | tee "$OUT/sweep-$d.log" ;;
  pw-profile) d="$ARG"; W="${WS[$d]:?pw-profile needs fr, sd or ca}"   # the P4 profile states and recaptures kept for the P5 re-run: the P4 profile tests (frames, stored light and dark, and the Brownlow-cell assertion)
    [ -s "$NRFILE" ] || { echo "REFUSE: $NRFILE missing; run pw-classic first (the profile Brownlow assertion needs the Classic p4 section)"; exit 4; }
    PW_ROUTES=p4-profile PW_DESIGN="${DESIGN[$d]}" pw "http://127.0.0.1:${PORT[$d]}" "$OUT/pw-profile-$d" "$W/repo" AFLDB_E2E_P4=1 AFLDB_E2E_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT=declined AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE" \
      -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 --grep "${PW_GREP_PROFILE:-\\[p4:${DESIGN[$d]}\\] profile}" 2>&1 | tee "$OUT/pw-profile-$d.log" ;;
  pw-404) d="$ARG"; W="${WS[$d]:?pw-404 needs fr, sd or ca}"   # E7 item 4: the unmatched URL carries no hydration error in each design
    PW_ROUTES=unmatched pw "http://127.0.0.1:${PORT[$d]}" "$OUT/pw-404-$d" "$W/repo" AFLDB_E2E_P2=1 AFLDB_E2E_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT=declined \
      -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 --grep "\\[p2:${DESIGN[$d]}\\] routes, stored" 2>&1 | tee "$OUT/pw-404-$d.log" ;;
  body) # E7 item 2 body assertion: data-ds-page="<id>" on every instance of each design build, absent on the Classic candidate; the 404 instances carry no body id (E5 (c));
        # the search-state gate applies (Classic strict, designs text); shared fetch with `seo` (same pass id and cache directory)
    # ARG (optional) fr | sd | ca: only that design with the candidate (S4a: three servers at most; the fetch cache is shared by pass id, so cand is fetched once)
    designs_cfg "$C/p6/body${ARG:+-$ARG}.json" body-witness "$ARG"
    node "$K/body-witness.cjs" "$C/p6/body${ARG:+-$ARG}.json" | tee "$OUT/body-witness${ARG:+-$ARG}.txt" ;;
  seo) # E7 item 5: title, canonical, robots, h1 and ordered JSON-LD of every instance, each design vs Classic; Classic candidate vs base on status, Location and every SEO
       # field (/advanced-search bare and parameterised 308s, the past-the-end redirects)
    designs_cfg "$C/p6/seo${ARG:+-$ARG}.json" seo-compare "$ARG"
    node "$K/seo-compare.cjs" "$C/p6/seo${ARG:+-$ARG}.json" | tee "$OUT/seo-compare${ARG:+-$ARG}.txt" ;;
  frfit) # E9 / E5: every Footy Record desktop table fits its container at 1440 (scrollWidth <= clientWidth); 834/390 recorded, not gated
    node "$K/fr-fit.cjs" "$C/repo" "${WS[fr]}/repo" "http://127.0.0.1:${PORT[fr]}" "$OUT/fr-fit-1440.json" --design footy-record | tee "$OUT/fr-fit-1440.txt"
    node "$K/fr-fit.cjs" "$C/repo" "${WS[fr]}/repo" "http://127.0.0.1:${PORT[fr]}" "$OUT/fr-fit-all-widths.json" --design footy-record --widths 1440,834,390 | tee "$OUT/fr-fit-all-widths.txt" || true ;;
  overflow) # E3 / E9: documentElement.scrollWidth <= innerWidth at 390, 834 and 1440 on every non-logging P5 instance of one build; the logging instances are measured inside the capture
    o="$ARG"; mkdir -p "$OUT/probe"
    if [ "$o" = cand ]; then oport="$PC"; orepo="$C/repo"; else oport="${PORT[$o]:?overflow needs fr, sd, ca or cand}"; orepo="${WS[$o]}/repo"; fi
    node "$K/probe-overflow.cjs" "$orepo" "http://127.0.0.1:$oport" "$OUT/probe/overflow-$o.json" --build "$o" | tee "$OUT/probe/overflow-$o.txt" ;;
  styles) # E1 computed style: Classic candidate vs same-day base (and vs the P1.0 baseline file given as the argument)
    node "$K/compare-styles.cjs" "${ARG:?baseline computed-style.json}" "$OUT/pw-classic-cand" "$OUT/pw-classic-base" "$OUT/classic-style-cand-vs-base.json" ;;
  css-bytes) node "$K/css-bytes.cjs" "$C/repo" "http://127.0.0.1:$PC" "$B/repo" "http://127.0.0.1:$PB" "$OUT/css-bytes.json" "${ARG:-all-nolog}" | tee "$OUT/css-bytes.txt" ;;
  classic-font-check) # F-001: no Classic page requests a design font (the candidate's committed font files identify them)
    FF="$C/repo/src/lib/fonts/site-design"
    FONT_DIR="$FF" node "$K/classic-font-check.cjs" "$C/repo" "http://127.0.0.1:$PC" "$C/repo" "$OUT/classic-font-check-cand.json" | tee "$OUT/classic-font-check-cand.txt"
    FONT_DIR="$FF" node "$K/classic-font-check.cjs" "$C/repo" "http://127.0.0.1:$PB" "$B/repo" "$OUT/classic-font-check-base.json" | tee "$OUT/classic-font-check-base.txt" ;;
  search-count) # read-only counts: tagged, windowed untagged census (null tag / other tag), windowed health events, totals, stored Grid Solver audience;
                # ARG --since <iso> adds the window and the reconciliation against this run's ledger
    if [ "$ARG" = --since ]; then node "$K/search-log-count.cjs" "$C/repo" --since "${FLAG:?--since needs an ISO time}" --ledger "$TELE" | tee "$OUT/search-count-$(date -u +%H%M%S).json"
    else node "$K/search-log-count.cjs" "$C/repo" | tee "$OUT/search-count-$(date -u +%H%M%S).json"; fi ;;
  search-check) node "$K/search-log-cleanup.cjs" "$C/repo" "$TAG" --check | tee "$OUT/search-log-check-$(date -u +%H%M%S).json" ;;
  search-delete) # exactly the expected number of afldb-issue388-p6 rows, one verified transaction; an untagged row is never touched
    node "$K/search-log-cleanup.cjs" "$C/repo" "$TAG" --delete "${ARG:?expected count}" | tee "$OUT/search-log-delete.json" ;;
  ledger) node "$K/lib-telemetry.cjs" --ledger-summary "$TELE" ${ARG:+--pass "$ARG"} | tee "$OUT/ledger-summary-$(date -u +%H%M%S).json" ;;

  # ---- S4b: admin 21 only. Never before the owner's reactivation, never after the deactivation, never during S4a. ----
  census) # read-only, by id 21 (no address needed): after-reactivation, before-reset (all the reset guards), after-revoke, after-deactivation (disabled)
    L="${ARG:-unlabelled}"
    node "$K/admin21-census.cjs" "$C/repo" ${ARG:+--expect "$ARG"} | tee "$OUT/admin21-census-$L-$(date -u +%H%M%S).json" ;;
  reset) bash "$K/admin21-reset.sh" "$C" "$K" ;;
  isr) # 5.4 items 2-4 with SD: witness data-site-design + banner + page-body witness on /seasons/1964, /clubs/fitzroy, /brownlow/2003 and the match witness; cold player slug and cold match id;
       # the dynamic P5 routes (no ISR instance)
    isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p6/isr.json" | tee "$OUT/isr-proof.txt" ;;
  after-window) # item 3 again after the 3600 s window: /seasons/1964, /brownlow/2003 and the match witness (the account stays enabled over an hour; the request to the owner says so)
    isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p6/isr.json" --after-window | tee "$OUT/isr-after-window.txt" ;;
  pw-preview) # 5.5: the preview spec with Stats Desk through http://localhost (the sign-out test is pw-signout)
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=site-design-preview 2>&1 | tee "$OUT/pw-suite.log" ;;
  pw-signout) # last use of the shared Playwright admin session
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=setup 2>&1 | tee "$OUT/pw-signout.log"
    pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=site-design-signout --no-deps 2>&1 | tee -a "$OUT/pw-signout.log" ;;
  revoke) # revokes every session of id 21 through the repo's own statement; refuses any other account
    ensure_email
    node "$K/admin-sessions.cjs" "$C/repo" "$S/admin.email" --expect-id 21 --revoke | tee "$OUT/admin-sessions-revoke.json" ;;
  abort) # any failure in S4b: revoke, census, shred over every P5 workspace; then the owner is asked to deactivate (P2 12.6 item 5)
    ensure_email
    node "$K/admin-sessions.cjs" "$C/repo" "$S/admin.email" --expect-id 21 --revoke | tee "$OUT/admin-sessions-abort.json" || true
    node "$K/admin21-census.cjs" "$C/repo" --expect after-revoke | tee "$OUT/admin21-census-abort-$(date -u +%H%M%S).json" || true
    shred_secrets || echo "ABORT: shred left something behind, see above"
    echo "ABORT DONE: sessions revoked, secrets shredded. ASK THE OWNER TO DEACTIVATE auth_users.id 21 in /admin/admins." ;;
  shred) shred_secrets; exit "$?" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
