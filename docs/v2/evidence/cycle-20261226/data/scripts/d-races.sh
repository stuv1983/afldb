# The three acceptance races/moves at the checked-out code: d-races.sh <tag>. Each case gets its own copy of the rebuilt base.
source "$(dirname "$0")/d-env.sh"; S=$W/scripts; TAG=$1; RB=afldb_v2_rb_c1226d_test
CL=$(node --import tsx -e "import('./tools/db/rebuild-test.ts').then((m) => console.log(m.afltablesClubListPin().label))"); echo "head $(git rev-parse HEAD) club list $CL"
one() { local n=$1 db=afldb_v2_c1226d$1_test; shift; step $TAG-$n-copy IR create-db $db --template $RB; step $TAG-$n node --import tsx tools/v2/isolated-pg.ts run $db -- node --conditions=react-server --import tsx "$@"; cat $L/$TAG-$n.log | cut -c1-600; IR drop-db $db --acknowledge-destroy $db > /dev/null; }
one moved $S/d-moved.mts $CL
one racedob $S/d-race.mts dob $CL
one racebl $S/d-race.mts backlog --label annual-html-20260826
one racesync $S/d-race.mts sync
echo RACES-DONE
