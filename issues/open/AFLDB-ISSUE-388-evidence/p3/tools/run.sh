#!/usr/bin/env bash
# deploy | ISSUE-388 P3 DEV-host evidence run driver, one phase per invocation
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P3 DEV-host evidence run driver, one phase per invocation, loopback builds only (copied 11 Dec 2026 from p2/tools/run.sh).
# Usage: bash run.sh <kit-dir> <base-stamp> <cand-stamp> <design-stamp> <phase> [arg] [flag]
#   kit-dir       /mnt/ssd/afldb-i388-p3-kit (this tools folder, copied to the host)
#   base-stamp    UTC stamp of the base build workspace      /mnt/ssd/afldb-i388-p3-base-<stamp>   (8ef7c1af, :3892 single process)
#   cand-stamp    UTC stamp of the candidate workspace       /mnt/ssd/afldb-i388-p3-cand-<stamp>   (:3891, 4 traced workers)
#   design-stamp  UTC stamp of the three design workspaces   /mnt/ssd/afldb-i388-p3-{fr,sd,ca}-<stamp> (:3893 / :3894 / :3895, 4 workers each)
#   (build.sh creates every workspace with the label and stamp it is given; ports 3100 and 8090 are never used)
# Phases (S4a: no admin needed; S4b: admin 21 only, after the owner reactivates it and the main session says so):
#   S4a  serve | serve-designs | stop | routes | html | sdcheck | pw-classic | pw-live <fr|sd|ca> [--consent-unanswered]
#        | pw-404 <fr|sd|ca> | body | seo | frfit | overflow <fr|sd|ca|cand> | styles <baseline-computed-style.json> | css-bytes
#        | classic-font-check | search-count
#   S4b  census <label> | reset | isr | pw-preview | pw-signout | after-window | revoke | abort | shred
#        census labels: after-reactivation | after-revoke | after-deactivation | any other label (print only)
# Secrets come from 0600 files and the workspace .env into the environment, never argv, and are never printed.
# Every browser request is loopback-only (black-hole proxy plus route guard). Requests carry x-afldb-run-tag:
# afldb-issue388-p3 (servers run with AFLDB_NL_RUN_TAG=accept); no P3 pass uses /search, so the tagged row count stays 0.
# Evidence lands in <cand workspace>/p3/out (phase outputs and logs); the capture specs write images and JSON there.
# Capture env contract (kept from the P2 spec): AFLDB_E2E_P2=1 gate, AFLDB_E2E_DESIGN, AFLDB_E2E_CONSENT, AFLDB_E2E_CLASSIC_NR_FILE,
# AFLDB_E2E_CAPTURE_ROUTES (JSON from routes.cjs capture). The P3 passes (tests/admin-nav/site-design-capture-p3*.ts, registered
# by the spec) are gated by AFLDB_E2E_P3=1 (exported below with the P2 gate), read the same variables, and are titled
# `[p3:<design>] ...` and `[p3:classic] ...`: the pw-live filter `\[p3:` and the pw-classic filter `\[p[23]:classic` match them
# as they stand. AFLDB_E2E_CONSENT=unanswered runs only the banner test. PW_GREP / PW_GREP_CLASSIC override the title filters.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
[ "$#" -ge 5 ] || { echo "usage: bash run.sh <kit-dir> <base-stamp> <cand-stamp> <design-stamp> <phase> [arg] [flag]"; exit 2; }
K="$1"; BSTAMP="$2"; CSTAMP="$3"; DSTAMP="$4"; PHASE="$5"; ARG="${6:-}"; FLAG="${7:-}"
case "$K" in /mnt/ssd/afldb-i388-p3-*) ;; *) echo "REFUSE kit dir $K"; exit 4 ;; esac
B="/mnt/ssd/afldb-i388-p3-base-$BSTAMP"; C="/mnt/ssd/afldb-i388-p3-cand-$CSTAMP"
declare -A WS=( [fr]="/mnt/ssd/afldb-i388-p3-fr-$DSTAMP" [sd]="/mnt/ssd/afldb-i388-p3-sd-$DSTAMP" [ca]="/mnt/ssd/afldb-i388-p3-ca-$DSTAMP" )
declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
declare -A DESIGN=( [fr]=footy-record [sd]=stats-desk [ca]=club-archive )
# The on-demand (cold) player slugs of `site-design-check`, one per build (never used in P1b, P2 or the DEV deploys; instances.json cold list).
declare -A COLD=( [fr]=tom-de-koning-12518 [sd]=beau-waters-1063 [ca]=arthur-edwards-783 )
CAND_COLD=doug-williams-3974      # the Classic candidate's site-design-check / E8 cold check
# 5.4 item 4 cold PLAYER slug first, then the two spares; isr-proof.cjs takes the first one with no ISR entry yet. Distinct from COLD and CAND_COLD.
ISR_COLD='["dick-abikhair-3726","mark-seaby-9132","mark-hutchings-9091"]'
PC=3891; PB=3892
for p in "$PC" "$PB" "${PORT[@]}"; do case "$p" in 3100|8090) echo "REFUSE port $p"; exit 4 ;; esac; done
TAG=afldb-issue388-p3
AT='@'; DOM=example.invalid   # assembled, so no address is written in the evidence folder
EMAIL="afldb-i388-p1a-20261208t1029z${AT}${DOM}"   # the existing temporary admin, auth_users.id 21 (never created here)
S="$C/p3/secret"
OUT="$C/p3/out"
NRFILE="$OUT/classic-nr.json"   # written by pw-classic (Classic candidate), read by every pw-live (E6)
envval() { node -e 'const fs=require("fs");for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){const t=l.trim();if(!t||t[0]==="#")continue;const i=t.indexOf("=");if(i<0)continue;if(t.slice(0,i).trim()!==process.argv[2])continue;let v=t.slice(i+1).trim();if((v[0]==="\""&&v.endsWith("\""))||(v[0]==="'"'"'"&&v.endsWith("'"'"'")))v=v.slice(1,-1);process.stdout.write(v)}' "$1" "$2"; }
# The route instances live in routes.cjs (plan 3). `capture <group>` is the JSON the capture spec parses (p3 | all | banner).
routes_json() { node "$K/routes.cjs" capture "${1:-p3}"; }
# pw <base-url> <evidence-dir> <build-repo> [env assignments...] -- [playwright args...]     (PW_ROUTES=p3|all|banner, default p3)
pw() {
  local url="$1" ev="$2" bdir="$3"; shift 3
  local extra=(); while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do extra+=("$1"); shift; done; shift || true
  ( cd "$C/repo"
    export AFLDB_E2E_BASE_URL="$url" AFLDB_E2E_LOOPBACK_ONLY=1 AFLDB_E2E_EVIDENCE_DIR="$ev" AFLDB_E2E_RUN_TAG="$TAG"
    export AFLDB_E2E_CAPTURE_ROUTES="$(routes_json "${PW_ROUTES:-p3}" | tr -d '\n')"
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
LEFTOVER=( -name '*.har' -o -name '*.webm' -o -name 'trace*.zip' -o -name 'state.json' -o -name 'admin.*' )
# Overwrite (when `shred` exists) and remove the secret files (password, TOTP, the reset tool's output, the address), the saved
# browser state and every trace, video, HAR or state file of the signed-in run, then prove them absent. Returns 1 when anything is left.
# Used by the `shred` phase and by the `abort` phase (P2 12.6 items 4 and 5).
shred_secrets() {
  local d bad=0 n=0
  if command -v shred > /dev/null; then
    for d in "$S" "$C/repo/tests/admin-nav/.auth" "$C/repo/test-results"; do [ -d "$d" ] && find "$d" -type f -exec shred -u -n 1 {} + || true; done
    [ -d "$OUT" ] && find "$OUT" -type f \( "${LEFTOVER[@]}" \) -exec shred -u -n 1 {} + || true
  fi
  rm -rf "$S" "$C/repo/tests/admin-nav/.auth" "$C/repo/test-results" "$C/repo/playwright-report"
  [ -d "$OUT" ] && find "$OUT" -type f \( "${LEFTOVER[@]}" \) -delete || true
  [ ! -e "$S" ] && echo "secret dir: absent" || { echo "secret dir: PRESENT"; bad=1; }
  [ ! -e "$C/repo/tests/admin-nav/.auth/state.json" ] && echo "browser state: absent" || { echo "browser state: PRESENT"; bad=1; }
  [ ! -e "$C/repo/test-results" ] && echo "test-results: absent" || { echo "test-results: PRESENT"; bad=1; }
  # search only directories that still exist (find on a removed directory exits 1 under pipefail; P2-F12)
  [ -d "$OUT" ] && n="$(find "$OUT" -type f \( "${LEFTOVER[@]}" \) | wc -l)"
  echo "trace, video, HAR, state or admin.* files left under out/: $n"; [ "$n" = 0 ] || bad=1
  return "$bad"
}
isr_cfg() {
  C_="$C" PC_="$PC" OUT_="$OUT" S_="$S" TAG_="$TAG" COLD_="$ISR_COLD" node -e '
    const e = process.env;
    process.stdout.write(JSON.stringify({
      repo: `${e.C_}/repo`, base: `http://localhost:${e.PC_}`, out: `${e.OUT_}/isr`,
      isrRoute: "/seasons/1964", clubPath: "/clubs/fitzroy", witnessRoutes: ["/seasons/1964", "/clubs/fitzroy"],
      afterWindowRoutes: ["/seasons/1964"],
      coldSlugs: JSON.parse(e.COLD_), runTag: e.TAG_, design: "stats-desk",
      admin: { emailFile: `${e.S_}/admin.email`, passwordFile: `${e.S_}/admin.secret`, totpFile: `${e.S_}/admin.totp` },
    }));' > "$C/p3/isr.json"
}
# A candidate-vs-designs config for the HTTP compare tools (seo, body): the Classic candidate and the three design builds.
designs_cfg() { # <config-file> <out-subdir>
  C_="$C" PC_="$PC" OUT_="$OUT/$2" TAG_="$TAG" P3_="${PORT[fr]}" P4_="${PORT[sd]}" P5_="${PORT[ca]}" node -e '
    const e = process.env;
    process.stdout.write(JSON.stringify({
      candidate: { repo: `${e.C_}/repo`, base: `http://127.0.0.1:${e.PC_}` },
      designs: { "footy-record": { base: `http://127.0.0.1:${e.P3_}` }, "stats-desk": { base: `http://127.0.0.1:${e.P4_}` }, "club-archive": { base: `http://127.0.0.1:${e.P5_}` } },
      runTag: e.TAG_, out: e.OUT_, group: "all",
    }));' > "$1"
}
mkdir -p "$OUT"
case "$PHASE" in
  serve) bash "$K/serve.sh" start "$C" "$PC" 4; bash "$K/serve.sh" start "$B" "$PB" ;;
  serve-designs) for d in fr sd ca; do bash "$K/serve.sh" start "${WS[$d]}" "${PORT[$d]}" 4; done ;;
  stop) bash "$K/serve.sh" stop "$C" "$PC"; bash "$K/serve.sh" stop "$B" "$PB"
        for d in fr sd ca; do [ -d "${WS[$d]}" ] && bash "$K/serve.sh" stop "${WS[$d]}" "${PORT[$d]}"; done; true ;;
  routes) # E1 / E7 item 1: the route table of every build equals the same-day base
    for W in "$C" "${WS[fr]}" "${WS[sd]}" "${WS[ca]}"; do
      echo "== $(basename "$W") vs base"; diff "$B/p3/route-table.txt" "$W/p3/route-table.txt" && echo "IDENTICAL"; done | tee "$OUT/route-tables.txt"; true ;;
  html) # E1 and E1-early: Classic candidate vs same-day base, normalised HTML of the ten P3 route instances plus the P2 routes;
        # stylesheet link count, font preloads and script-element count per route (an added script element stops S2)
    C_="$C" B_="$B" PC_="$PC" PB_="$PB" OUT_="$OUT/html-compare" TAG_="$TAG" node -e '
      const e = process.env; const t = "issues/open/AFLDB-ISSUE-388-evidence/baseline/tools";
      process.stdout.write(JSON.stringify({
        builds: { cand: { repo: `${e.C_}/repo`, base: `http://127.0.0.1:${e.PC_}` }, base: { repo: `${e.B_}/repo`, base: `http://127.0.0.1:${e.PB_}` } },
        normaliser: `${e.C_}/repo/${t}/normalise-html.cjs`, redactor: `${e.C_}/repo/${t}/redact-emails.cjs`,
        out: e.OUT_, runTag: e.TAG_, group: "all",
      }));' > "$C/p3/html.json"
    node "$K/html-compare.cjs" "$C/p3/html.json" | tee "$OUT/html-compare.txt" ;;
  sdcheck) # E7 item 2 (site-design-check): on every build, each with its own never-requested on-demand player slug
    for d in fr sd ca; do W="${WS[$d]}"
      ( cd "$W/repo"; node deploy/release.mjs site-design-check --url "http://127.0.0.1:${PORT[$d]}" --expect "${DESIGN[$d]}" \
          --season 1964 --club fitzroy --player "${COLD[$d]}" --workers 4 --expect-build "$(cat .next/BUILD_ID)" --env-file .env ) 2>&1 | tee "$OUT/site-design-check-$d.txt"
    done
    ( cd "$C/repo"; node deploy/release.mjs site-design-check --url "http://127.0.0.1:$PC" --expect classic \
        --season 1964 --club fitzroy --player "$CAND_COLD" --workers 4 --expect-build "$(cat .next/BUILD_ID)" --env-file .env ) 2>&1 | tee "$OUT/site-design-check-cand.txt" ;;
  pw-classic) # E1 Classic captures of cand and base (unchanged Classic mode, P3 instances plus the P2 routes), then the Classic not-recorded file (E6)
    PW_ROUTES=all pw "http://localhost:$PC" "$OUT/pw-classic-cand" "$C/repo" ${CONSENT:+AFLDB_E2E_CONSENT=$CONSENT} -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-classic-cand.log"
    PW_ROUTES=all pw "http://localhost:$PB" "$OUT/pw-classic-base" "$B/repo" ${CONSENT:+AFLDB_E2E_CONSENT=$CONSENT} -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 2>&1 | tee "$OUT/pw-classic-base.log"
    PW_ROUTES=all pw "http://localhost:$PC" "$OUT/pw-classic-cand" "$C/repo" AFLDB_E2E_P2=1 AFLDB_E2E_P3=1 AFLDB_E2E_DESIGN=classic AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE" \
      -- --no-deps --project=capture-1440 --grep "${PW_GREP_CLASSIC:-\\[p[23]:classic}" 2>&1 | tee "$OUT/pw-classic-nr.log" ;;
  pw-live) d="$ARG"; W="${WS[$d]:?pw-live needs fr, sd or ca}"   # E3-E6, E9 and E7 item 3: anonymous, env-unready build, P3 capture routes
    # Consent is DECLINED by default (plan 8.4: a departure from 5.6 item 3, recorded in the issue). The one consent-unanswered
    # pass per design is `pw-live <d> --consent-unanswered`: banner placement only (/seasons/1964 at 1440 and 390), output suffix -unanswered.
    [ -s "$NRFILE" ] || { echo "REFUSE: $NRFILE missing; run pw-classic first (E6 needs the Classic not-recorded file)"; exit 4; }
    CONSENT_MODE=declined; S_=""; GRP=p3
    if [ "$FLAG" = "--consent-unanswered" ]; then CONSENT_MODE=unanswered; S_="-unanswered"; GRP=banner; elif [ -n "$FLAG" ]; then echo "unknown flag $FLAG"; exit 2; fi
    PW_ROUTES="$GRP" pw "http://127.0.0.1:${PORT[$d]}" "$OUT/pw-live-$d$S_" "$W/repo" AFLDB_E2E_P2=1 AFLDB_E2E_P3=1 AFLDB_E2E_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT="$CONSENT_MODE" AFLDB_E2E_CLASSIC_NR_FILE="$NRFILE" \
      -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 --grep "${PW_GREP:-\\[p3:}" 2>&1 | tee "$OUT/pw-live-$d$S_.log" ;;
  pw-404) d="$ARG"; W="${WS[$d]:?pw-404 needs fr, sd or ca}"   # E7 item 4: the unmatched URL carries no hydration error in each design (the p3 group has no such route)
    PW_ROUTES=unmatched pw "http://127.0.0.1:${PORT[$d]}" "$OUT/pw-404-$d" "$W/repo" AFLDB_E2E_P2=1 AFLDB_E2E_DESIGN="${DESIGN[$d]}" AFLDB_E2E_CONSENT=declined \
      -- --no-deps --project=capture-1440 --project=capture-834 --project=capture-390 --grep "\\[p2:${DESIGN[$d]}\\] routes, stored" 2>&1 | tee "$OUT/pw-404-$d.log" ;;
  body) # E7 item 2 body assertion: data-ds-page="<id>" on every P3 instance of each design build, absent on the Classic candidate
    designs_cfg "$C/p3/body.json" body-witness
    node "$K/body-witness.cjs" "$C/p3/body.json" | tee "$OUT/body-witness.txt" ;;
  seo) # E7 item 5: title, canonical, robots, h1 and ordered JSON-LD of every P3 instance (incl. ?opponent= and compare states), each design vs Classic
    designs_cfg "$C/p3/seo.json" seo-compare
    node "$K/seo-compare.cjs" "$C/p3/seo.json" | tee "$OUT/seo-compare.txt" ;;
  frfit) # E5 / P3-I-9: every Footy Record desktop table fits its container at 1440 (scrollWidth <= clientWidth); 834/390 recorded, not gated
    node "$K/fr-fit.cjs" "$C/repo" "${WS[fr]}/repo" "http://127.0.0.1:${PORT[fr]}" "$OUT/fr-fit-1440.json" --design footy-record | tee "$OUT/fr-fit-1440.txt"
    node "$K/fr-fit.cjs" "$C/repo" "${WS[fr]}/repo" "http://127.0.0.1:${PORT[fr]}" "$OUT/fr-fit-all-widths.json" --design footy-record --widths 1440,834,390 | tee "$OUT/fr-fit-all-widths.txt" || true ;;
  overflow) # E3 / E5: documentElement.scrollWidth <= innerWidth at 390, 834 and 1440 on every P3 instance of one build
    o="$ARG"; mkdir -p "$OUT/probe"
    if [ "$o" = cand ]; then oport="$PC"; orepo="$C/repo"; else oport="${PORT[$o]:?overflow needs fr, sd, ca or cand}"; orepo="${WS[$o]}/repo"; fi
    node "$K/probe-overflow.cjs" "$orepo" "http://127.0.0.1:$oport" "$OUT/probe/overflow-$o.json" | tee "$OUT/probe/overflow-$o.txt" ;;
  styles) # E1 computed style: Classic candidate vs same-day base (and vs the P1.0 baseline file given as the argument)
    node "$K/compare-styles.cjs" "${ARG:?baseline computed-style.json}" "$OUT/pw-classic-cand" "$OUT/pw-classic-base" "$OUT/classic-style-cand-vs-base.json" ;;
  css-bytes) node "$K/css-bytes.cjs" "$C/repo" "http://127.0.0.1:$PC" "$B/repo" "http://127.0.0.1:$PB" "$OUT/css-bytes.json" | tee "$OUT/css-bytes.txt" ;;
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
  isr) # 5.4 items 2-4 with SD: witness data-site-design + banner + page-body witness on /seasons/1964 and /clubs/fitzroy; cold player slug
    isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p3/isr.json" | tee "$OUT/isr-proof.txt" ;;
  after-window) # item 3 again after the 3600 s window, /seasons/1964 only (the account stays enabled over an hour; the request to the owner says so)
    isr_cfg; totp_wait; node "$K/isr-proof.cjs" "$C/p3/isr.json" --after-window | tee "$OUT/isr-after-window.txt" ;;
  pw-preview) # 5.5: the preview spec with Stats Desk, 8 tests, through http://localhost (the sign-out test is pw-signout)
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=site-design-preview 2>&1 | tee "$OUT/pw-suite.log" ;;
  pw-signout) # last use of the shared Playwright admin session
    totp_wait; pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=setup 2>&1 | tee "$OUT/pw-signout.log"
    pw "http://localhost:$PC" "$OUT/pw-suite" "$C/repo" AFLDB_E2E_PREVIEW_DESIGN=stats-desk -- --project=site-design-signout --no-deps 2>&1 | tee -a "$OUT/pw-signout.log" ;;
  revoke) # revokes every session of id 21 through the repo's own statement; refuses any other account
    ensure_email
    node "$K/admin-sessions.cjs" "$C/repo" "$S/admin.email" --expect-id 21 --revoke | tee "$OUT/admin-sessions-revoke.json" ;;
  abort) # any failure in S4b: revoke, census, shred; then the owner is asked to deactivate (P2 12.6 item 5)
    ensure_email
    node "$K/admin-sessions.cjs" "$C/repo" "$S/admin.email" --expect-id 21 --revoke | tee "$OUT/admin-sessions-abort.json" || true
    node "$K/admin21-census.cjs" "$C/repo" --expect after-revoke | tee "$OUT/admin21-census-abort-$(date -u +%H%M%S).json" || true
    shred_secrets || echo "ABORT: shred left something behind, see above"
    echo "ABORT DONE: sessions revoked, secrets shredded. ASK THE OWNER TO DEACTIVATE auth_users.id 21 in /admin/admins." ;;
  shred) shred_secrets; exit "$?" ;;
  *) echo "unknown phase $PHASE"; exit 2 ;;
esac
