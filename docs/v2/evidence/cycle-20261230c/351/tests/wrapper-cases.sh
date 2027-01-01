# (Copied from cycle-20261227/351-verifier/option-4/wrapper-cases.sh, with O31b to O31d added; the outcome= table is outcomes.txt.) Appended by verifier-test.sh to the set-up part of qbs-wrapper-test.sh (stub ssh, run(), mkq(), shift_to()). Not run on its own.
# The dump is a real file with a real hash; the stub "production" is changed to name that hash. The volume answer is a stub except in R01 to R04.
OP=$T/r/review-fixes-r9-20261128/offhost/OWNER-HELD-COPY; PF=afldb-owner-held-copy-v1; D=2026-12-02; D1=2026-12-03; C=$T/copy; mkdir -p "$C/old" "$C/bad" "$C/txt"
DN=afldb_prod-20261202-022003.dump; DN1=afldb_prod-20261203-022003.dump
printf 'PGDMP simulated dump of 2 December\n' > "$C/$DN"; cp "$C/$DN" "$C/$DN1"; HS=$(sha256sum < "$C/$DN" | cut -c1-64); sed -i "s/$SHA/$HS/g" "$T/stub-ssh"; grep -q "$HS" "$T/stub-ssh" || { echo "STOP stub not adapted"; exit 2; }
AT=$(date -u -d '2026-12-01 16:00:00 UTC' +%s); touch -d "@$AT" "$C/$DN"; touch -d "@$((AT + 86400))" "$C/$DN1"
printf 'PGDMP simulated dump of 1 December\n' > "$C/old/$DN"; cp "$C/$DN" "$C/afldb_prod-20261201-022003.dump"; printf 'GMP' > "$C/txt/$DN"
touch -d "@$AT" "$C/old/$DN" "$C/txt/$DN"
VOL='OHC-VOLUME path=local drive=Fixed bus=NVMe bitlocker=1 reparse=no recall=no'
printf '%s\n' '#!/usr/bin/env bash' 'echo "PS $AFLDB_OHC_PATH" >> "$STUB_LOG"' '[ -z "${STUB_VOL2:-}" ] || [ "$(grep -c "^PS " "$STUB_LOG")" -lt 2 ] || STUB_VOL=$STUB_VOL2' 'printf "%s\r\n" "$STUB_VOL"' > "$T/stub-ps"; chmod 755 "$T/stub-ps"
ON="QBS_SHIFT=$(shift_to 2026-12-02 39600)"; ON1="QBS_SHIFT=$(shift_to 2026-12-03 39600)"; ON2="QBS_SHIFT=$(shift_to 2026-12-04 39600)"
PSV=(AFLDB_VERIFY_POWERSHELL="$T/stub-ps" STUB_VOL="$VOL")
pol() { # key=value overrides; "-key" removes a key
  local k kv; local -A K=([format]=$PF [endpoint]=owner-held-copy [independent-storage]=yes [independent-administration]=no [workstation-inbound]=none [record-file]=@ [record-sha256]=$RSP
    [accepted-on]=2026-12-01 [policy-expires]=2027-06-30 [sitting]=2026-12-02 [prod-restore-on]=2026-11-26)
  for kv in "$@"; do case $kv in -*) unset "K[${kv#-}]";; *) K[${kv%%=*}]=${kv#*=};; esac; done
  [ "${K[record-file]:-}" != @ ] || K[record-file]="records/ohc-sitting-${K[sitting]:-none}.txt"; cp "${OP%/*}/records/q-test.md" "${OP%/*}/records/ohc-sitting-${K[sitting]:-none}.txt" 2> /dev/null
  : > "$OP"; for k in "${!K[@]}"; do echo "$k=${K[$k]}" >> "$OP"; done; }
N0='!^OWNER VERDICT G0 PASS'; NS='S!10\.0\.40\.100'; NP='S! g0 '; LAB='endpoint=owner-held-copy independent-storage=yes independent-administration=no'
stop() { local id=$1 re=$2; shift 2; run "$id" 1 "^OWNER VERDICT G0 STOP .*$re@@$N0@@$NS" "$@"; }         # STOP, never PASS, streamanator never contacted
refp() { local id=$1 re=$2; shift 2; pol "$@"; run "$id" 1 "^OWNER VERDICT G0 STOP .*$re@@$N0@@$NP@@$NS" "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D; }   # refused before any call

run O01-no-policy-file-nothing-changes 1 '^OWNER VERDICT G0 STOP .*no qualified off-host endpoint.* qualification=none' STUB_OFFHOST=streamanator "$ON" -- g0 $D
run O02-local-copy-without-a-policy 2 '^STOP --local-copy is for g0 under a committed owner-held-copy policy only@@!^OWNER VERDICT' "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D
pol; HP=$(sha256sum < "$OP" | cut -c1-64)
run O03-pass-sitting-day 0 "^OWNER VERDICT G0 PASS transport=production-stub .* sha256=$HS .*offhost=none copy-sha256=$HS copy-bytes=35 .*$LAB qualification=owner-held-copy qual-sha256=$HP\$@@^G0 SCOPE: .*NOT ESTABLISHED: a separate administrator@@!qualification=pinned@@!qualified off-host endpoint@@$NS@@S!g0b" "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D
run O04-pass-next-morning-with-its-own-file 0 "^OWNER VERDICT G0 PASS .*date=2026-12-03 " "$ON1" "${PSV[@]}" -- --local-copy "$C/$DN1" g0 $D1
stop O05-next-morning-with-yesterdays-file "is not named $DN1" "$ON1" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D1
stop O06-no-file-given 'no --local-copy' "$ON" "${PSV[@]}" -- g0 $D
stop O07-other-bytes-right-name "hashes to [0-9a-f]{64}, not to G0a.s sha256" "$ON" "${PSV[@]}" -- --local-copy "$C/old/$DN" g0 $D
stop O08-right-bytes-other-name "is not named $DN" "$ON" "${PSV[@]}" -- --local-copy "$C/afldb_prod-20261201-022003.dump" g0 $D
stop O09-missing-file 'not a readable regular file' "$ON" "${PSV[@]}" -- --local-copy "$C/none/$DN" g0 $D
stop O10-directory 'not a readable regular file' "$ON" "${PSV[@]}" -- --local-copy "$C" g0 $D
mkdir -p "$C/empty"; : > "$C/empty/$DN"; stop O11-empty-file 'not to G0a' "$ON" "${PSV[@]}" -- --local-copy "$C/empty/$DN" g0 $D
mkdir -p "$C/cut"; head -c 20 "$C/$DN" > "$C/cut/$DN"; stop O12-truncated-file 'not to G0a' "$ON" "${PSV[@]}" -- --local-copy "$C/cut/$DN" g0 $D
v() { local id=$1; stop "$id" 'not on this workstation.s own encrypted fixed disk' "$ON" AFLDB_VERIFY_POWERSHELL="$T/stub-ps" STUB_VOL="$2" -- --local-copy "$C/$DN" g0 $D; }
v O13-network-drive "${VOL/Fixed/Network}"; v O14-removable-drive "${VOL/Fixed/Removable}"; v O15-usb-disk "${VOL/NVMe/USB}"; v O16-mounted-image "${VOL/NVMe/File Backed Virtual}"; v O17-iscsi "${VOL/NVMe/iSCSI}"
v O18-not-encrypted "${VOL/bitlocker=1/bitlocker=2}"; v O19-encryption-unknown "${VOL/bitlocker=1/bitlocker=}"; v O20-junction-or-link "${VOL/reparse=no/reparse=yes}"; v O21-cloud-placeholder "${VOL/recall=no/recall=yes}"
v O22-share 'OHC-VOLUME path=not-local'; v O23-no-answer ''; v O24-extra-text "$VOL x"
stop O25-no-powershell 'no answer from Windows' "$ON" AFLDB_VERIFY_POWERSHELL="$T/none" -- --local-copy "$C/$DN" g0 $D
touch -d '@1764000000' "$C/$DN"; stop O26-file-time-before-the-dump 'is before the dump was made' "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D
touch -d '@1900000000' "$C/$DN"; stop O27-file-time-in-the-future 'or in the future' "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D; touch -d "@$AT" "$C/$DN"
H2=$(sha256sum < "$C/txt/$DN" | cut -c1-64); sed -i "s/$HS/$H2/g" "$T/stub-ssh"; stop O28-hash-matches-but-not-a-dump 'not a PostgreSQL custom-format dump' "$ON" "${PSV[@]}" -- --local-copy "$C/txt/$DN" g0 $D; sed -i "s/$H2/$HS/g" "$T/stub-ssh"
# production's half is unchanged: whatever makes G0a fail stops the gate before the file is looked at
cp "$T/stub-ssh" "$T/stub-ssh.ok"; ga() { sed -i "$2" "$T/stub-ssh"; stop "$1" "step=G0a .*$3" "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D; grep -q '^PS ' "$T/stub.log" && { echo "FAIL $1 looked at the file"; BAD=$((BAD + 1)); }; cp "$T/stub-ssh.ok" "$T/stub-ssh"; }
ga O29-replayed-answer 's/RESULT G0 PASS nonce=\$n /RESULT G0 PASS nonce=0123456789abcdef0123456789abcdef /' 'is not this call.s'
ga O30-old-answer 's/^now=.*Z);/now=2026-12-01T00:00:00Z;/' 'stale: at='
ga O31-production-says-stop 's/RESULT G0 PASS \(.*\) exit=0 \(.*\); exit 0;;/RESULT G0 STOP \1 exit=10 \2; exit 10;;/' 'the production verifier answered STOP'
ga O31b-production-says-stop-exit-1 's/RESULT G0 PASS \(.*\) exit=0 \(.*\); exit 0;;/RESULT G0 STOP \1 exit=1 \2; exit 1;;/' 'the production verifier answered STOP'
ga O31c-production-refuses-the-date-exit-2 's/RESULT G0 PASS \(.*\) exit=0 \(.*\); exit 0;;/RESULT G0 STOP \1 exit=2 \2; exit 2;;/' 'the production verifier answered STOP'
ga O31e-production-found-itself-changed-exit-3 's/RESULT G0 PASS \(.*\) exit=0 \(.*\); exit 0;;/RESULT G0 STOP \1 exit=3 \2; exit 3;;/' 'the production verifier answered STOP'
ga O31d-production-core-killed-exit-124 's/RESULT G0 PASS \(.*\) exit=0 \(.*\); exit 0;;/RESULT G0 STOP \1 exit=124 \2; exit 124;;/' 'the production verifier answered STOP'
ga O32-other-host-answers 's/\(RESULT G0 PASS nonce=\$n host=\)afldb-prod/\1streamanator/' 'expected afldb-prod'
ga O33-answer-for-another-day 's/exit=0 date=\\\?\$D/exit=0 date=2026-12-01/' 'differs from the request'
ga O34-other-verifier-bundle 's/\(RESULT G0 PASS .*bundle=\)[0-9a-f]\{64\}/\1'"$HS"'/' 'is not the pinned'
# the policy file
refp O35-not-the-class-label "must say exactly.*$LAB qualification=refused" independent-administration=yes
refp O36-claims-another-endpoint 'must say exactly' endpoint=streamanator
refp O37-inbound-route 'workstation-inbound= must be none' workstation-inbound=smb
refp O38-host-key-belongs-to-an-endpoint 'unknown key hostkey' hostkey="$FPS"
refp O39-key-missing 'key workstation-inbound is missing' -workstation-inbound
refp O40-qualification-format "need $PF" format=afldb-offhost-qualification-v1
refp O41-fixture-format "need $PF" format=afldb-owner-held-copy-fixture-v1
refp O42-class-ends-30-june 'is after 2027-06-30' policy-expires=2027-07-01
refp O43-expires-before-next-morning 'before the day after the sitting' policy-expires=2026-12-02
refp O44-signed-after-the-sitting 'accepted-on= is after' accepted-on=2026-12-03
refp O45-weekly-restore-too-old 'within 9 days before' prod-restore-on=2026-11-22
refp O46-restore-in-the-future 'within 9 days before' prod-restore-on=2026-12-03
refp O47-not-a-date 'sitting= is not a date' sitting=2026-11-31
refp O68-another-record-than-the-sittings 'must be the owner.s statement for this sitting' record-file=records/q-test.md
pol; for k in CLAUDECODE CI; do run O65-automated-session-$k 1 "^OWNER VERDICT G0 STOP .*step=owner .*personally@@$N0@@$NP@@$NS" "$ON" "$k=1" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D; done
refp O48-unsigned-record 'does not hash to record-sha256' record-sha256="$HS"
refp O49-other-date 'covers the sitting 2026-12-03 and the next day only' sitting=2026-12-03
pol; echo sitting=2026-12-02 >> "$OP"; run O50-key-twice 1 "key sitting appears twice@@$N0@@$NP" "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D
pol; run O51-expired-by-the-clock 1 "expired at 2026-12-03T13:00:00Z@@$N0@@$NP" "$ON2" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D
pol prod-restore-on=2026-11-23; run O52-restore-nine-days-old 0 '^OWNER VERDICT G0 PASS ' "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D
pol sitting=2026-12-01; run O53-day-after-the-sitting 0 '^OWNER VERDICT G0 PASS ' "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D
pol; mkq "$PIN" afldb-offhost-qualification-v1 offhost-q 203.0.113.20 "$FPQ" "$RSP"
run O54-qualified-endpoint-ends-the-class 1 "exactly one may exist@@$N0@@$NP" STUB_OFFHOST=offhost-q "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" g0 $D
mkq "$PIN" afldb-offhost-qualification-v1 streamanator 10.0.40.100 "$FPS" "$RSP"; mv "$OP" "$T/withdrawn"
run O55-streamanator-still-never-qualified 1 "cannot be qualified@@$N0@@$NP" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mv "$PIN" "$T/withdrawn-pin"; pol
run O56-version 0 "^OWNER VERDICT VERSION PASS .*host=afldb-prod role=prod @@^OWNER VERDICT VERSION PASS transport=production-stub host=none role=owner-held-copy $LAB qualification=owner-held-copy qual-sha256=[0-9a-f]{64}\$@@$NS" "$ON" -- version
run O57-a2-has-no-part-in-it 2 '^STOP --local-copy is for g0' "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" a2 accepted 17822b29e6de-abc r3:yes r4:no 10:00 tue:released inv:0123456789abcdef0123456789abcdef
: > "$T/empty-key"   # the wrapper wants a key file that exists; this case is refused before it is used
run O58-rehearsal-refuses-the-production-file 1 "need afldb-owner-held-copy-fixture-v1|unknown key|is missing@@$N0" "$ON" "${PSV[@]}" -- --rehearsal "$T/cfg" --key "$T/empty-key" --local-copy "$C/$DN" g0 $D
run O59-no-way-to-give-a-hash 2 '^STOP --local-copy is for g0@@!^OWNER VERDICT' "$ON" "${PSV[@]}" -- --local-copy "$C/$DN" --copy-sha256 "$HS" g0 $D
# the file is changed while it is hashed: a sha256sum stand-in that gives the right hash of the copy and then adds a byte to the file
mkdir -p "$C/chg"; cp -p "$C/$DN" "$C/chg/$DN"; RS=$(command -v sha256sum)
printf '%s\n' '#!/usr/bin/env bash' 'h=$('"$RS"' "$@"); rc=$?; printf "%s\n" "$h"' '[ -z "${CHG:-}" ] || [ "${h%% *}" != "'"$HS"'" ] || printf x >> "$CHG"; exit $rc' > "$T/bin/sha256sum"; chmod 755 "$T/bin/sha256sum"
stop O60-file-changed-while-it-was-read 'the file changed while it was read' "$ON" "${PSV[@]}" CHG="$C/chg/$DN" -- --local-copy "$C/chg/$DN" g0 $D; rm -f "$T/bin/sha256sum"
# a link as the file itself: refused by the wrapper before Windows is asked (the stand-in would answer "reparse=no")
mkdir -p "$C/link"; MSYS=winsymlinks:sys ln -s "$C/$DN" "$C/link/$DN" 2> /dev/null
if [ -L "$C/link/$DN" ]; then stop O61-symbolic-link 'not a readable regular file' "$ON" "${PSV[@]}" -- --local-copy "$C/link/$DN" g0 $D; else echo "SKIPPED O61: no symbolic link can be made here"; fi
stop O64-folder-exchanged-after-the-hash 'asked again after the hash: .*reparse=yes' "$ON" "${PSV[@]}" STUB_VOL2="${VOL/reparse=no/reparse=yes}" -- --local-copy "$C/$DN" g0 $D
# O62, O63: the PowerShell stand-in ALONE must take the label transport=production away. run() always sets the ssh stand-in too, which gives the same label, so
# these two calls use a second scratch packet whose built-in ssh client is the stub. The real client can never be started: the test stops if that edit did not take.
V2=$T/r2/review-fixes-r7-20261128/verify; mkdir -p "$T/r2"; cp -r "$T/r/." "$T/r2/"; W2=$V2/afldb-verify-call.sh
sed -i "s#^SSHBIN=.*#SSHBIN=$T/stub-ssh#" "$W2"; sed -i "s#^[0-9a-f]\{64\}  afldb-verify-call.sh\$#$(sha256sum < "$W2" | cut -c1-64)  afldb-verify-call.sh#" "$V2/SHA256SUMS"
[ "$(grep -c '^SSHBIN=' "$W2")" = 1 ] && grep -qxF "SSHBIN=$T/stub-ssh" "$W2" || { echo "STOP the second packet could still start a real ssh client"; exit 2; }
alone() { # id mode-args...
  local id=$1 out rc ok=0; shift; : > "$T/stub.log"
  out=$(env -u AFLDB_VERIFY_SSH PATH="$T/bin:$PATH" TMPDIR="$T/tmpd" HOME="$T/home" STUB_LOG="$T/stub.log" "$ON" "${PSV[@]}" bash "$W2" "$@" 2>&1); rc=$?
  { echo "== TEST $id"; printf '%s\n' "$out"; } >> "$LOG"
  [ $rc = 0 ] && grep -q '^OWNER VERDICT .* PASS transport=production-stub ' <<< "$out" && ! grep -qE 'transport=production( |$)' <<< "$out" \
    && head -n 1 <<< "$out" | grep -q '^STUB WARNING: AFLDB_VERIFY_POWERSHELL' && ! grep -q 'AFLDB_VERIFY_SSH=' <<< "$out" && ok=1
  N=$((N + 1)); if [ $ok = 1 ]; then say "TEST $id PASS exit=$rc | $(grep '^OWNER VERDICT' <<< "$out" | tail -n 1 | cut -c1-200)"; else BAD=$((BAD + 1)); say "TEST $id FAIL exit=$rc | $(tail -n 1 <<< "$out" | cut -c1-260)"; fi; }
pol; alone O62-powershell-stand-in-alone-g0 --local-copy "$C/$DN" g0 $D; alone O63-powershell-stand-in-alone-version version
if command -v cygpath > /dev/null 2>&1; then   # the real Windows volume check, on this workstation's own temporary folder
  OUTV=$(env AFLDB_OHC_PATH="$(cygpath -aw "$C/$DN")" bash -c 'eval "$(sed -n "/^OHC_PS=/,/^} catch/p" "$1")"; C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe -NoProfile -NonInteractive -Command "$OHC_PS" < /dev/null | tr -d "\r"' _ "$TW"); say "volume check answered: $OUTV"
  run R01-real-disk 0 '^OWNER VERDICT G0 PASS ' "$ON" -- --local-copy "$(cygpath -aw "$C/$DN")" g0 $D
  cmd //c mklink //J "$(cygpath -aw "$C/junction")" "$(cygpath -aw "$C/old")" > /dev/null; cp -p "$C/$DN" "$C/old/$DN"
  stop R02-real-junction 'reparse=yes' "$ON" -- --local-copy "$C/junction/$DN" g0 $D; cmd //c rmdir "$(cygpath -aw "$C/junction")"
  stop R03-real-unc-path 'not a readable regular file|path=not-local' "$ON" -- --local-copy "//localhost/none/$DN" g0 $D
  run R04-long-spelling-of-the-same-local-path 0 '^OWNER VERDICT G0 PASS ' "$ON" -- --local-copy "//?/$(cygpath -am "$C/$DN")" g0 $D
else echo "SKIPPED R01 to R04: the real volume check needs Windows"; fi
echo "OPTION 4 WRAPPER CASES: $((N - BAD)) of $N as expected"; [ "$BAD" = 0 ]
