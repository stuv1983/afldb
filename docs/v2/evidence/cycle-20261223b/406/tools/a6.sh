#!/usr/bin/env bash
# Stream A, amendments A4+A5 on the merged tree bdffd0f4 (build tag f6).
#   a5.sh build   four builds (classic first), then the DB-free gates, one heavy slot at a time
#   a5.sh base    base 79c755ae walks with the A4 probe: Classic declined + unanswered banner, admin 390, designs (port 3751)
#   a5.sh fix     the same on f6 as each build appears, plus axe on all four designs (port 3752)
set -u
A=/mnt/ssd/afldb-cycle-20261223b/A; L=$A/logs/a6-build.log
ADM=/admin/settings,/admin,/admin/nl-search
case "${1:?}" in
  build)
    for d in classic stats-desk footy-record club-archive; do
      [ -d $A/out/fix-$d-f6 ] && { echo "have fix-$d-f6"; continue; }
      $A/build-serve.sh build fix "$d" f6 2>&1 | grep -E "^build |BUILD-DONE|rc=" | tail -2
    done
    echo CHAIN-F6-DONE
    $A/gates.sh
    rm -rf $A/gates-f6 && cp -r $A/gates $A/gates-f6
    echo A6-BUILD-DONE ;;
  base)
    P=3751; B=base-classic-b0
    $A/run-pass.sh $B $P b5 390,1440 noaxe
    $A/run-pass.sh $B $P b5w 320,1024 noaxe
    $A/run-pass.sh $B $P b5n 390,1440 noaxe --consent none
    $A/run-pass.sh $B $P b5nw 320,1024 noaxe --consent none
    $A/run-pass.sh $B $P b5n6 390 noaxe --consent none --height 600
    ROUTES=$ADM $A/run-pass.sh $B $P adm-b5 390 noaxe --admin-dir $A/admin-cred
    for d in stats-desk footy-record club-archive; do $A/run-pass.sh base-$d-b0 $P b5-$d 390,1440 noaxe; done
    echo A6-BASE-DONE ;;
  fix)
    P=3752
    wait_for() { while ! grep -qE "build fix $1 f6 end|CHAIN-F6-DONE" $L 2>/dev/null; do sleep 30; done; [ -d $A/out/fix-$1-f6 ] || { echo "MISSING fix-$1-f6"; return 1; }; }
    wait_for classic && {
      B=fix-classic-f6
      $A/run-pass.sh $B $P f6 390,1440 axe
      $A/run-pass.sh $B $P f6w 320,1024 noaxe
      $A/run-pass.sh $B $P f6n 390,1440 noaxe --consent none
      $A/run-pass.sh $B $P f6nw 320,1024 noaxe --consent none
      $A/run-pass.sh $B $P f6n6 390 noaxe --consent none --height 600
      ROUTES=$ADM $A/run-pass.sh $B $P adm-f6 390 noaxe --admin-dir $A/admin-cred
    }
    for d in stats-desk footy-record club-archive; do wait_for $d && $A/run-pass.sh fix-$d-f6 $P f6-$d 390,1440 axe; done
    echo A6-FIX-DONE ;;
esac
