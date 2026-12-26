# Appended by test-proposal.sh to the set-up part of qbs-wrapper-test.sh (stub ssh, run(), mkq(), shift_to()). Not run on its own.
RP=$T/r/review-fixes-r9-20261128/offhost/RISK-ACCEPTED-ENDPOINT; PF=afldb-offhost-risk-acceptance-v1; D=2026-12-02
mkr() { # host address hostkey independent sitting accepted-on [format] [extra line]
  printf '%s\n' "format=${7:-$PF}" "host=$1" "address=$2" "hostkey=$3" "independent=$4" "record-file=records/q-test.md" "record-sha256=$RSP" "accepted-on=$6" "sitting=$5" ${8:+"$8"} > "$RP"; }
ON="QBS_SHIFT=$(shift_to 2026-12-02 39600)"; ON2="QBS_SHIFT=$(shift_to 2026-12-03 39600)"; ON3="QBS_SHIFT=$(shift_to 2026-12-04 39600)"
st() { mkr streamanator 10.0.40.100 "$FPS" no 2026-12-02 2026-12-01; }; N0='!^OWNER VERDICT G0 PASS'; NC='S! g0 '; W=risk-accepted-not-independent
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
run W20-a2-carries-no-acceptance 1 '^OWNER VERDICT A2 STOP @@!^OWNER VERDICT.*risk-accepted' STUB_OFFHOST=streamanator "$ON" -- a2 accepted 17822b29e6de-abc r3:yes r4:no 10:00 tue:released inv:0123456789abcdef0123456789abcdef
mkr streamanator 10.0.40.100 "$FPS" no 2027-01-31 2026-12-01
run W21-after-the-last-day 1 "must not be later than 2027-01-31@@$NC" STUB_OFFHOST=streamanator "$ON" -- g0 $D
echo "RISK WRAPPER CASES: $((N - BAD)) of $N as expected"; [ "$BAD" = 0 ]
