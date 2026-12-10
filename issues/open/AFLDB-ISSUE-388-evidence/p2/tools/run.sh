#!/usr/bin/env bash
# deploy | ISSUE-388 P2 DEV-host evidence run driver, one phase per invocation, loopback builds only
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# Usage: bash run.sh <kit-dir> <base-stamp> <cand-stamp> <design-stamp> <phase> [arg]
#   kit-dir       /mnt/ssd/afldb-i388-p2-kit (this tools folder, copied to the host)
#   base-stamp    UTC stamp of the base build workspace      /mnt/ssd/afldb-i388-p2-base-<stamp>   (0fcf7e91, :3892 single process)
#   cand-stamp    UTC stamp of the candidate workspace       /mnt/ssd/afldb-i388-p2-cand-<stamp>   (:3891, 4 traced workers)
#   design-stamp  UTC stamp of the three design workspaces   /mnt/ssd/afldb-i388-p2-{fr,sd,ca}-<stamp> (:3893 / :3894 / :3895, 4 workers each)
#   (build.sh creates every workspace with the label and stamp it is given; ports 3100 and 8090 are never used)
# Phases (S4a: no admin needed; S4b: admin 21 only, after the owner reactivates it):
#   S4a  serve | serve-designs | stop | routes | sdcheck | pw-classic | pw-live <fr|sd|ca> | seo | css-bytes
#        | classic-font-check | search-count
#   S4b  census <label> | reset | isr | pw-preview | pw-signout | after-window | revoke | abort | shred
#        census labels: after-reactivation | after-revoke | after-deactivation | any other label (print only)
# Secrets come from 0600 files and the workspace .env into the environment, never argv, and are never printed.
# Every browser request is loopback-only (black-hole proxy plus route guard). Requests carry x-afldb-run-tag:
# afldb-issue388-p2 (servers run with AFLDB_NL_RUN_TAG=accept); the tagged nl_search_log rows are counted, NOT deleted.
# Evidence lands in <cand workspace>/p2/out (phase outputs and logs); the capture specs write images and JSON there.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
[ "$#" -ge 5 ] || { echo "usage: bash run.sh <kit-dir> <base-stamp> <cand-stamp> <design-stamp> <phase> [arg]"; exit 2; }
K="$1"; BSTAMP="$2"; CSTAMP="$3"; DSTAMP="$4"; PHASE="$5"; ARG="${6:-}"
case "$K" in /mnt/ssd/afldb-i388-p2-*) ;; *) echo "REFUSE kit dir $K"; exit 4 ;; esac
B="/mnt/ssd/afldb-i388-p2-base-$BSTAMP"; C="/mnt/ssd/afldb-i388-p2-cand-$CSTAMP"
declare -A WS=( [fr]="/mnt/ssd/afldb-i388-p2-fr-$DSTAMP" [sd]="/mnt/ssd/afldb-i388-p2-sd-$DSTAMP" [ca]="/mnt/ssd/afldb-i388-p2-ca-$DSTAMP" )
declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
declare -A DESIGN=( [fr]=footy-record [sd]=stats-desk [ca]=club-archive )
# The on-demand (cold) player slugs of `site-design-check`, one per build (plan 12.5; never used in P1b or the DEV deploy).
declare -A COLD=( [fr]=chris-dawes-2756 [sd]=percy-scown-10426 [ca]=ryan-schoenmakers-11592 )
CAND_COLD=tom-morrow-12622
# 5.4 item 4 cold slug first, then the two spares (plan 12.5); isr-proof.cjs takes the first one with no ISR entry yet.
ISR_COLD='["maurie-sheahan-9360","george-bell-4869","jim-thoms-7199"]'
PC=3891; PB=3892
for p in "$PC" "$PB" "${PORT[@]}"; do case "$p" in 3100|8090) echo "REFUSE port $p"; exit 4 ;; esac; done
TAG=afldb-issue388-p2
AT='@'; DOM=example.invalid   # assembled, so no address is written in the evidence folder (plan 5.1)
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"   # the existing temporary admin, auth_users.id 21 (never created here)
S="$C/p2/secret"
OUT="$C/p2/out"
NRFILE="$OUT/classic-nr.json"   # written by pw-classic (Classic candidate), read by every pw-live (E6)
envval() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const t=l.trim();if(!t||t[0]==="#")continue;const i=t.indexOf("=");if(i<0)continue;if(t.slice(0,i).trim()!==process.argv[2])continue;let v=t.slice(i+1).trim();if((v[0]==="\""&&v.endsWith("\""))||(v[0]==="'"'"'"&&v.endsWith("'"'"'")))v=v.slice(1,-1);process.stdout.write(v)}' "$1" "$2"; }
# The P2 instances (plan 12.5). `widths` is read by the P2 capture passes; the Classic mode and html-compare ignore it.
routes_json() {
  cat <<'JSON'
[{"name":"home","path":"/","audience":"public","expect":200},
 {"name":"player-martin-leslie","path":"/players/martin-leslie-9175","audience":"public","expect":200},
 {"name":"player-jack-dyer","path":"/players/jack-dyer-6244","audience":"public","expect":200},
 {"name":"matches-martin-leslie","path":"/players/martin-leslie-9175/matches","audience":"public","expect":200},
 {"name":"matches-jack-dyer","path":"/players/jack-dyer-6244/matches","audience":"public","expect":200},
 {"name":"draft","path":"/draft","audience":"public","expect":200},
 {"name":"draft-1986","path":"/draft/1986","audience":"public","expect":200},
 {"name":"draft-1996","path":"/draft/1996","audience":"public","expect":200,"widths":[1440,390]},
 {"name":"unmatched","path":"/afldb-design-check-404","audience":"public","expect":404}]
JSON
}
# pw <base-url> <evidence-dir> <build-repo> [env assignments...] -- [playwright args...]
pw() {
  local url="$1" ev="$2" bdir="$3"; shift 3
  local extra=(); while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do extra+=("$1"); shift; done; shift || true
  ( cd "$C/repo"
    export AFLDB_E2E_BASE_URL="$url" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$ev" AFLDB_E2E_RUN_TAG="$TAG"
    export AFLDB_E2E_CAPTURE_ROUTES="$(routes_json | tr -d '\n')"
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
isr_cfg() {
  C_="$C" PC_="$PC" OUT_="$OUT" S_="$S" TAG_="$TAG" COLD_="$ISR_COLD" node -e '
    const e = process.env;
    process.stdout.write(JSON.stringify({
      repo: `${e.C_}/repo`, base: `http://localhost:${e.PC_}`, out: `${e.OUT_}/isr`,
      isrRoute: "/seasons/1964", clubPath: "/clubs/fitzroy", witnessRoutes: ["/", "/players/martin-leslie-9175"],
      coldSlugs: JSON.parse(e.COLD_), runTag: e.TAG_, design: "stats-desk",
      admin: { emailFile: `${e.S_}/admin.email`, passwordFile: `${e.S_}/admin.secret`, totpFile: `${e.S_}/admin.totp` },
    }));' > "$C/p2/isr.json"
}
mkdir -p "$OUT"
case "$PHASE" in
  serve) bash "$K/serve.sh" start "$C" "$PC" 4; bash "$K/serve.sh" start "$B" "$PB" ;;
  serve-designs) for d in fr sd ca; do bash "$K/serve.sh" start "${WS[$d]}" "${PORT[$d]}" 4; done ;;
  stop) bash "$K/serve.sh" stop "$C" "$PC"; bash "$K/serve.sh" stop "$B" "$PB"
        for d in fr sd ca; do [ -d "${WS[$d]}" ] && bash "$K/serve.sh" stop "${WS[$d]}" "${PORT[$d]}"; done; true ;;
  routes) # 5.6 item 1 / E1: the route table of every build equals the same-day base
    for W in "$C" "${WS[fr]}" "${WS[sd]}" "${WS[ca]}"; do
      echo "== $(basename "$W") vs base"; diff "$B/p2/route-table.txt" "$W/p2/route-table.txt" && echo "IDENTICAL"; done | tee "$OUT/route-tables.txt"; true ;;
  sdcheck) # 5.6 item 2: site-design-check on every build, each with its own never-requested on-demand player slug
    for d in fr sd ca; do W="${WS[$d]}"
      ( cd "$W/repo"; node deploy/release.mjs site-design-check --url "http://127.0.0.1:${PORT[$d]}" --expect "${DESIGN[$d]}" \
          --season 1964 --club fitzroy --player "${COLD[$d]}" --workers 4 --expect-build "$(cat .next/BUILD_ID)" --env-file .env ) 2>&1 | tee "$OUT/site-design-check-$d.txt"
    done
    ( cd "$C/repo"; node deploy/release.mjs site-design-check --url "http://127.0.0.1:$PC" --expect classic \
        --season 1964 --club fitzroy --player "$CAND_COLD" --workers 4 --expect-build "$(cat .next/BUILD_ID)" --env-file .env ) 2>&1 | tee "$OUT/site-design-check-cand.txt" ;;
  pw-classic) # E1 Classic captures of cand and base (unchanged Classic mode, P2 routes), then the Classic not-recorded file (E6)
    pw "http://localhost:$PC" "$OUT/pw-classic-cand" "$C/repo" ${CONSENT:+AFLDB_E2E_CONSENT=$CONSENT} -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-classic-cand.log"
    pw "http://localhost:$PB" "$OUT/pw-classic-base" "$B/repo" ${CONSENT:+AFLDB_E2E_CONSENT=$CONSENT} -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-classic-base.log"
    pw "http://localhost:$PC" "$OUT/pw-classic-cand" "$C/repo" AFLDB_E2E_P2=1 AFLDB_E2E_DESIGN=classic AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE" \
      -- --no-deps --project=capture-1440 --grep '\[p2:classic' 2>&1 | tee "$OUT/pw-classic-nr.log" ;;
  pw-live) d="$ARG"; W="${WS[$d]:?pw-live needs fr, sd or ca}"   # E3-E6, E9 and 5.6 item 3: anonymous, consent unanswered (PW_CONSENT=declined + PW_TAG: review pass with no banner), env-unready build
    [ -s "$NRFILE" ] || { echo "REFUSE: $NRFILE missing; run pw-classic first (E6 needs the Classic not-recorded file)"; exit 4; }
    S_="${PW_TAG:+-$PW_TAG}"
    pw "http://127.0.0.1:${PORT[$d]}" "$OUT/pw-live-$d$S_" "$W/repo" AFLDB_E2E_P2=1 AFLDB_E2E_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT="${PW_CONSENT:-unanswered}" AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE" \
      -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 --grep '\[p2:' 2>&1 | tee "$OUT/pw-live-$d$S_.log" ;;
  seo) # 5.6 item 5: title, canonical, robots, h1 and JSON-LD of every P2 route, each design vs the Classic candidate
    C_="$C" PC_="$PC" OUT_="$OUT" TAG_="$TAG" P3_="${PORT[fr]}" P4_="${PORT[sd]}" P5_="${PORT[ca]}" ROUTES_="$(routes_json | tr -d '\n')" node -e '
      const e = process.env;
      process.stdout.write(JSON.stringify({
        candidate: { repo: `${e.C_}/repo`, base: `http://127.0.0.1:${e.PC_}` },
        designs: { "footy-record": { base: `http://127.0.0.1:${e.P3_}` }, "stats-desk": { base: `http://127.0.0.1:${e.P4_}` }, "club-archive": { base: `http://127.0.0.1:${e.P5_}` } },
        runTag: e.TAG_, out: `${e.OUT_}/seo-compare`, routes: JSON.parse(e.ROUTES_),
      }));' > "$C/p2/seo.json"
    node "$K/seo-compare.cjs" "$C/p2/seo.json" | tee "$OUT/seo-compare.txt" ;;
  css-bytes) node "$K/css-bytes.cjs" "$C/repo" "http://127.0.0.1:$PC" "$B/repo" "http://127.0.0.1:$PB" "$OUT/css-bytes.json" ;;
  classic-font-check) # F-001: no Classic page requests a design font (the candidate's committed font files identify them)
    FF="$C/repo/src/lib/fonts/site-design"
    FONT_DIR="$FF" node "$K/classic-font-check.cjs" "$C/repo" "http://127.0.0.1:$PC" "$C/repo" "$OUT/classic-font-check-cand.json" | tee "$OUT/classic-font-check-cand.txt"
    FONT_DIR="$FF" node "$K/classic-font-check.cjs" "$C/repo" "http://127.0.0.1:$PB" "$B/repo" "$OUT/classic-font-check-base.json" | tee "$OUT/classic-font-check-base.txt" ;;
  search-count) node "$K/search-log-count.cjs" "$C/repo" | tee "$OUT/search-count-$(date -u +%H%M%S).json" ;;

  # ---- S4b: admin 21 only. Never before the owner's reactivation, never after the deactivation, never during S4a. ----
  census) # read-only, by id 21 (no address needed): after-reactivation (enabled, 0 active), after-revoke (0 active, 0 not revoked), after-deactivation (disabled)
    L="${ARG:-unlabelled}"
    node "$K/admin21-census.cjs" "$C/repo" ${ARG:+--expect "$ARG"} | tee "$OUT/admin21-census-$L-$(date -u +%H%M%S).json" ;;
  reset) bash "$K/admin21-reset.sh" "$C" "$K" ;;
  isr) # 5.4 items 2-4 with SD: witness data-site-design + banner + page-body witness on / and the Martin Leslie profile; cold slug
    isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p2/isr.json" | tee "$OUT/isr-proof.txt" ;;
  after-window) # item 3 again after the 3600 s window (the account stays enabled over an hour; the request to the owner says so)
    isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p2/isr.json" --after-window | tee "$OUT/isr-after-window.txt" ;;
  pw-preview) # 5.5: the preview spec with Stats Desk, 8 tests, through http://localhost (the sign-out test is pw-signout)
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=site-design-preview 2>&1 | tee "$OUT/pw-suite.log" ;;
  pw-signout) # last use of the shared Playwright admin session
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=setup 2>&1 | tee "$OUT/pw-signout.log"
    pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=site-design-signout --no-deps 2>&1 | tee -a "$OUT/pw-signout.log" ;;
  revoke) # revokes every session of id 21 through the repo's own statement; refuses any other account
    ensure_email
    node "$K/admin-sessions.cjs" "$C/repo" "$S/admin.email" --expect-id 21 --revoke | tee "$OUT/admin-sessions-revoke.json" ;;
  abort) # any failure in S4b: revoke, census, then the owner is asked to deactivate (12.6 item 5)
    ensure_email
    node "$K/admin-sessions.cjs" "$C/repo" "$S/admin.email" --expect-id 21 --revoke | tee "$OUT/admin-sessions-abort.json" || true
    node "$K/admin21-census.cjs" "$C/repo" --expect after-revoke | tee "$OUT/admin21-census-abort-$(date -u +%H%M%S).json" || true
    echo "ABORT DONE: sessions revoked. ASK THE OWNER TO DEACTIVATE auth_users.id 21 in /admin/admins." ;;
  shred) # 12.6 item 4: secret files, saved browser state and any trace/video/HAR of the signed-in run: remove, then prove absent
    rm -rf "$S" "$C/repo/tests/admin-nav/.auth" "$C/repo/test-results" "$C/repo/playwright-report"
    bad=0
    [ ! -e "$S" ] && echo "secret dir: absent" || { echo "secret dir: PRESENT"; bad=1; }
    [ ! -e "$C/repo/tests/admin-nav/.auth/state.json" ] && echo "browser state: absent" || { echo "browser state: PRESENT"; bad=1; }
    # P2-F12: search only directories that still exist (test-results was just removed; find on it exits 1 under pipefail)
    dirs=(); for d in "$OUT" "$C/repo/test-results"; do [ -d "$d" ] && dirs+=("$d"); done
    leftovers=0
    if [ "${#dirs[@]}" -gt 0 ]; then
      leftovers="$(find "${dirs[@]}" -type f \( -name '*.har' -o -name '*.webm' -o -name 'trace*.zip' -o -name 'state.json' -o -name 'admin.*' \) | wc -l)"
    fi
    echo "trace, video, HAR, state or admin.* files left under out/: $leftovers"; [ "$leftovers" = 0 ] || bad=1
    exit "$bad" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
