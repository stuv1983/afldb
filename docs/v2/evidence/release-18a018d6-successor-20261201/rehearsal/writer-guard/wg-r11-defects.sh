#!/usr/bin/env bash
# wg-r11-defects.sh WS (ISSUE-351, C8 r12): shows on the unchanged C8 r11 files (3c8d2fd1) the defects of the release scripts that part 5 of the external review names (R11-02, R11-03), before they were corrected.
# WS holds the r11 scripts as "scripts", with a cluster of wg-setup.sh. "SHOWN" = the defect happens. The backup tools (R11-01, R11-04) have their own runs with the r11 tools.
WS=${1:?WS}; H=$(cd "$(dirname "$0")" && pwd); . "$H/wg-lib.sh"; NS_=0; NN=0
[ "$(sha256sum < "$S/SHA256SUMS" | cut -c1-16)" = 6aa47ad4c51c61c0 ] || die "these are not the scripts of C8 r11"
(cd "$S" && sha256sum -c --strict --quiet SHA256SUMS) || die "the scripts differ from their manifest"
d() { local n=$1; shift; if "$@"; then NS_=$((NS_+1)); echo "WGD SHOWN $n"; else NN=$((NN+1)); echo "WGD NOT-SHOWN $n"; printf '%s\n' "$OUT" | tail -n 8 | sed 's/^/   | /'; fi; }
echo "== wg-r11-defects $(date -u +%FT%TZ) scripts $(sha256sum < "$S/SHA256SUMS" | cut -c1-16)"
P0='eval "$(declare -f wg_psql | sed "1s/wg_psql/wg_psql0/")";'
mkdir "$RUN/cwd" && cd "$RUN/cwd"   # an empty one: see the last two cases
clean; g set 118 $HOLD; OUT=$(mig); K=$(tok); serve_old; D=$F/guard/lift-LIFT-1.txt
say() { printf 'I LIFT release=3439bb3f3c5e token=%s ledger=119 serving=%s decision=LIFT-1 until=%s\n' "$K" "$OLD" "$(date -u -d "$1" +%FT%TZ)" > "$D"; }
say '+1 hour'; hook "$P0"' wg_psql() { case "$*" in *marker=afldb*) cat > "$RUN/late.sql"; ( sleep 4; wg_psql0 "$@" < "$RUN/late.sql" ) > "$RUN/late.out" 2>&1 & echo "server closed the connection unexpectedly" >&2; return 2;; *) wg_psql0 "$@";; esac; }' lift "$K" LIFT-1
d "R11-02: the answer to a lift was lost, and the run ends like a refusal: WG STOP, exit 1" is 1 "WG STOP the role is still suspended"
sleep 6; d "R11-02: ... seconds after that WG STOP the change arrives and the role is open" [ "$(login)" = t ]; g set 119; K=$(tok)
say '+5 seconds'; hook 'eval "$(declare -f wg_write | sed "1s/wg_write/wg_write0/; s/^COMMIT;/SELECT pg_sleep(7); COMMIT;/")"; wg_write() { wg_write0 "$@"; kill -9 $$; }' lift "$K" LIFT-1
d "R11-02: the decision ends between the last look and the commit, and the change is made all the same (RECOVERY-DR5.md of r11: \"nothing is changed\")" [ "$(login)" = t ]
# ---- found while preparing r12, not by the review: an unquoted ? in four comparisons
touch q r; g set 119; d "started in a directory that holds the names q and r: set 119 is refused, for no reason of its own" is 1 "the serving release is not a known one"; rm -f r
sed -i 's/^{$/{\n  "migrationHead": "117_x.sql",/' "$F/releases/releases/$OLD/release.json"; g set 119; d "... and only q: the check that the serving release is known does nothing" is 0 "WG RESULT SET"; rm -f q
# ---- the rollback, with its folders and node pointed at the fixture, and CAND's tools replaced by a directory of this test
export RUN F DB PORT; CO=$WS/co; mkdir -p -m 700 "$RUN/home" "$RUN/tt"; printf '#!/bin/bash\nexit 0\n' > "$RUN/node0"; chmod 700 "$RUN/node0"
sed -e "s#^N=/home/arm/[^;]*; export PATH=[^;]*;#N=$RUN/node0;#" -e "s#^CHK=/home/arm/projects/afldb; ROOT=/home/arm/afldb-releases;#CHK=$CO; ROOT=$F/releases;#" "$S/r1-rollback.sh" > "$RUN/rb.sh"; sed -n '/^main() {/,/^}/p' "$RUN/rb.sh" | grep -q '/home/arm' && die "the rollback still names a folder of the host"
rb() { OUT=$(HOME=$RUN/home HOOK2=${RBH:-} timeout 120 bash -c 'export R1_LIB_ONLY=1; . "$RUN/rb.sh"; M_DB=$DB; M_HOST=127.0.0.1; M_PORT=$PORT; rb_dbdown() { :; }; rb_still() { :; }; r1_bind_tools() { R1_TB=$(mktemp -d "$RUN/tt/r1-tools.XXXXXX"); }; hostname() { echo afldb-prod; }; id() { case $1 in -un) echo arm;; *) command id "$@";; esac; }; eval "$HOOK2"; main "$@"' rb "$@" < /dev/null 2>&1); RC=$?; }
nolast() { ! grep -q 'ROLLBACK EMERGENCY END' <<< "$OUT"; }
serve_new; rb links emergency EMG-0001; nolast && die "the control has no last line either"
RBH='r1_bind_tools() { R1_TB=$(mktemp -d "$RUN/tt/r1-tools.XXXXXX"); mkdir "$R1_TB/x"; : > "$R1_TB/x/y"; chmod 500 "$R1_TB/x"; }' rb links emergency EMG-0001; d "R11-03: the directory of the tools cannot be removed: the prohibition is missing" nolast; chmod 700 "$RUN"/tt/r1-tools.*/x
RBH='eval "$(declare -f rb_tool | sed "1s/rb_tool/rt0/")"; rb_tool() { chmod 400 "$EVF"; rt0 "$@"; }' rb links emergency EMG-0001; d "R11-03: the private file could not be written while the tool ran, and nothing says so" eval '! grep -qiE "could not be written|RECORDING" <<< "$OUT"'
hold_off; unguard; echo "WGD RESULT r11 defects: $NS_ shown, $NN not shown"; [ $NN = 0 ]
