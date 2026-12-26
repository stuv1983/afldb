# Appended by test-proposal.sh to the set-up part of qbs-wrapper-test.sh (stub ssh, run(), mkq(), shift_to()). Not run on its own.
RP=$T/r/review-fixes-r9-20261128/offhost/SELF-HOSTED-ENDPOINT; PF=afldb-self-hosted-policy-v1; D=2026-12-02
# policy keys: OPT option, EXP expiry, DSK second disk, ROOT arm root-equivalent, RST last full restore (defaults below)
mkr() { # host address hostkey independent sitting accepted-on [format] [extra line]
  printf '%s\n' "format=${7:-$PF}" "host=$1" "address=$2" "hostkey=$3" "independent=$4" "record-file=records/q-test.md" "record-sha256=$RSP" "accepted-on=$6" "sitting=$5" "policy-option=${OPT:-3}" "policy-expires=${EXP:-2027-06-30}" \
    "second-disk=${DSK:-usb-ssd}" "arm-root-equivalent=${ROOT:-yes}" "restore-verified-on=${RST:-2026-11-20}" ${8:+"$8"} > "$RP"; }
ON="QBS_SHIFT=$(shift_to 2026-12-02 39600)"; ON2="QBS_SHIFT=$(shift_to 2026-12-03 39600)"; ON3="QBS_SHIFT=$(shift_to 2026-12-04 39600)"
st() { mkr streamanator 10.0.40.100 "$FPS" no 2026-12-02 2026-12-01; }; N0='!^OWNER VERDICT G0 PASS'; NC='S! g0 '; W=self-hosted-not-independent
run W01-no-file-still-refused 1 '^OWNER VERDICT G0 STOP .*no qualified off-host endpoint.* qualification=none' STUB_OFFHOST=streamanator "$ON" -- g0 $D
st; HR=$(sha256sum < "$RP" | cut -c1-64)
run W02-accepted-sitting-day 0 "^OWNER VERDICT G0 PASS .*offhost=streamanator .* qualification=$W qual-sha256=$HR\$@@NOT INDEPENDENT: streamanator@@Q1-Q5 are NOT met@@independence is not established@@!qualification=pinned@@!qualified off-host endpoint" STUB_OFFHOST=streamanator "$ON" -- g0 $D
run W03-accepted-next-morning 0 "^OWNER VERDICT G0 PASS .* qualification=$W " STUB_OFFHOST=streamanator "$ON2" -- g0 2026-12-03
run W04-expired 1 "^OWNER VERDICT G0 STOP .*expired at 2026-12-03T13:00:00Z@@$NC" STUB_OFFHOST=streamanator "$ON3" -- g0 $D
run W05-evidence-still-required 1 '^OWNER VERDICT G0 STOP .*possession only: .*dispatch-at missing' STUB_OFFHOST=streamanator STUB_EV=nodispatch "$ON" -- g0 $D
run W06-version-labelled 0 "^OWNER VERDICT VERSION PASS .*host=streamanator role=offhost .*qualification=$W " STUB_OFFHOST=streamanator "$ON" -- version
mkr streamanator 10.0.40.100 "$FPS" no 2026-12-01 2026-12-01
run W07-g0-on-the-day-after-the-sitting 0 '^OWNER VERDICT G0 PASS ' STUB_OFFHOST=streamanator "$ON" -- g0 $D
mkr streamanator 10.0.40.100 "$FPS" no 2026-12-03 2026-12-01
run W08-other-date 1 "covers the sitting 2026-12-03 and the next day only, not 2026-12-02@@$NC@@$N0" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mkr offhost-q 203.0.113.20 "$FPQ" no 2026-12-02 2026-12-01
run W09-only-streamanator 1 "is for host=streamanator only@@$NC" STUB_OFFHOST=offhost-q "$ON" -- g0 $D
mkr streamanator 203.0.113.20 "$FPQ" no 2026-12-02 2026-12-01
run W10-only-its-address 1 "is for address=10.0.40.100 only@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mkr streamanator 10.0.40.100 "$FPS" yes 2026-12-02 2026-12-01
run W11-cannot-claim-independence 1 "must say independent=no@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mkr streamanator 10.0.40.100 "$FPS" no 2026-12-02 2026-12-01 afldb-offhost-qualification-v1
run W12-qualification-format 1 "format=afldb-offhost-qualification-v1, need $PF@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mkr streamanator 10.0.40.100 "$FPS" no 2026-12-02 2026-12-01 "$PF" qualified-on=2026-12-01
run W13-qualification-key 1 "unknown key qualified-on@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mkr streamanator 10.0.40.100 "$FPQ" no 2026-12-02 2026-12-01
run W14-host-key-not-enrolled 1 "is not among the owner.s known_hosts keys@@$N0" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mkr streamanator 10.0.40.100 "$FPS" no 2026-12-02 2026-12-03
run W15-accepted-after-sitting 1 "accepted-on= is after sitting=@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
st; sed -i 's/^record-sha256=.*/record-sha256='"$(printf 'a%.0s' {1..64})"'/' "$RP"
run W16-record-digest 1 "does not hash to record-sha256@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
st; mkq "$PIN" afldb-offhost-qualification-v1 offhost-q 203.0.113.20 "$FPQ" "$RSP"
run W17-both-files 1 "exactly one may exist@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mv "$RP" "$T/withdrawn"; mkq "$PIN" afldb-offhost-qualification-v1 streamanator 10.0.40.100 "$FPS" "$RSP"
run W18-streamanator-never-qualified 1 "cannot be qualified@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mv "$PIN" "$T/withdrawn-pin"; st
run W19-rehearsal-refuses-production-file 1 "$NC@@qualification=refused" STUB_OFFHOST=streamanator "$ON" -- --rehearsal "$T/cfg" --key "$T/home/.ssh/afldb_verify" g0 $D
run W20-a2-carries-no-acceptance 1 '^OWNER VERDICT A2 STOP @@!^OWNER VERDICT.*self-hosted-not' STUB_OFFHOST=streamanator "$ON" -- a2 accepted 17822b29e6de-abc r3:yes r4:no 10:00 tue:released inv:0123456789abcdef0123456789abcdef
pol() { mkr streamanator 10.0.40.100 "$FPS" no 2026-12-02 2026-12-01 "$@"; }   # with the policy keys set by the caller
bad() { local id=$1 re=$2; pol; run "$id" 1 "^OWNER VERDICT G0 STOP @@$re@@$NC@@$N0" STUB_OFFHOST=streamanator "$ON" -- g0 $D; }
EXP=2026-12-02; bad W21-policy-expires-before-the-next-morning 'the policy expires on 2026-12-02'
EXP=2026-12-03; pol; run W22-policy-expires-on-the-next-morning 0 '^OWNER VERDICT G0 PASS ' STUB_OFFHOST=streamanator "$ON" -- g0 $D
EXP=2027-12-03; bad W23-policy-longer-than-a-year 'more than a year after accepted-on'
EXP=; RST=2026-10-27; bad W24-restore-too-old 'within 35 days before the sitting'
RST=2026-10-28; pol; run W25-restore-35-days-old 0 '^OWNER VERDICT G0 PASS ' STUB_OFFHOST=streamanator "$ON" -- g0 $D
RST=2026-12-03; bad W26-restore-in-the-future 'within 35 days before the sitting'
RST=2026-11-31; bad W27-restore-not-a-date 'must be dates'
RST=; OPT=1; bad W28-option-1-has-no-file 'policy-option= must be 2, 3 or 4'
OPT=2; bad W29-option-2-with-a-second-disk 'policy option 2 has second-disk=none'
DSK=none; pol; run W30-option-2 0 '^OWNER VERDICT G0 PASS @@policy option 2;@@second disk none, arm root-equivalent yes@@Q1-Q5 are NOT met' STUB_OFFHOST=streamanator "$ON" -- g0 $D
OPT=3; bad W31-option-3-without-a-second-disk 'policy options 3 and 4 need a second physical disk'
OPT=4; DSK=usb-ssd; ROOT=no; pol; run W32-option-4 0 '^OWNER VERDICT G0 PASS @@policy option 4;@@second disk usb-ssd, arm root-equivalent no@@Q1-Q5 are NOT met' STUB_OFFHOST=streamanator "$ON" -- g0 $D
ROOT=maybe; bad W33-root-must-be-stated 'arm-root-equivalent= must be yes or no'
ROOT=; pol; sed -i '/^restore-verified-on=/d' "$RP"
run W34-missing-policy-key 1 "restore-verified-on@@$NC@@$N0" STUB_OFFHOST=streamanator "$ON" -- g0 $D
mv "$RP" "$T/withdrawn-2"; mkq "$PIN" afldb-offhost-qualification-v1 offhost-q 203.0.113.20 "$FPQ" "$RSP"; echo policy-option=4 >> "$PIN"
run W35-policy-key-in-a-qualification 1 "belongs to a self-hosted policy file@@$NC@@$N0" STUB_OFFHOST=offhost-q "$ON" -- g0 $D
# every control that existed before still stops the gate when a valid policy file is present
mv "$PIN" "$T/withdrawn-pin-2"; OPT=4; DSK=usb-ssd; pol
ev() { run "$1" 1 "^OWNER VERDICT G0 STOP .*$3@@$N0" STUB_OFFHOST=streamanator STUB_EV="$2" "$ON" -- g0 $D; }
ev W36-no-completion nocomplete 'complete-at missing'
ev W37-not-received noreceived 'did not itself receive this file'
ev W38-no-fresh-hash norehash 'no check-time root re-hash'
ev W39-received-before-dispatch badorder 'precedes dispatch-at'
ev W40-late-completion late 'complete-at=.* deadline'
ev W41-dispatch-outside-window outwin 'outside the 03:10 window'
ev W42-other-digest wrongsha 'received-sha256=0{64} differs'
ev W43-verifier-says-stop corestop 'the off-host verifier answered STOP'
run W44-other-host-answers 1 "^OWNER VERDICT G0 STOP .*expected streamanator@@$N0" STUB_OFFHOST=offhost-q "$ON" -- g0 $D
echo "NEW WRAPPER CASES: $((N - BAD)) of $N as expected"; [ "$BAD" = 0 ]
