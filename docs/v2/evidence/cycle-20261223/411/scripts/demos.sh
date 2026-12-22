#!/usr/bin/env bash
# Stream X (ISSUE-411): demos on the Classic production build, disposable app DB only. Every change is reverted here.
#  1 zone demo (SYNTHETIC venues.state from the feed's venue time zone), 2 fixture -> match transition (SYNTHETIC match),
#  3 digest after revert, 4 beta gate on, 5 admin/preview refusals. Usage: demos.sh  (Classic build in $W/src/.next)
set -u
source /mnt/ssd/afldb-cycle-20261223/X/env.sh
A=afldb_v2_x411app_test; B=http://127.0.0.1:3650; E=$W/ev/demos; mkdir -p $E $W/screens/demos
cd $W/src
reval() { AFLDB_REVALIDATE_URL=$B/api/internal/revalidate-season AFLDB_REVALIDATE_SECRET="$(cat $W/revalidate.secret)" \
  node --import tsx tools/maintenance/revalidate-season.ts --season 2027 2>&1 | tail -2; echo "revalidate rc=${PIPESTATUS[0]}"; }
warm() { for p in "$@"; do curl -s -o /dev/null $B$p; done; sleep 4; for p in "$@"; do curl -s -o /dev/null $B$p; done; }
bash $W/serve.sh stop >/dev/null; bash $W/serve.sh start

echo "=== 1 zone demo (SYNTHETIC venues.state)"
echo "select count(*) filter (where state is not null) as venues_with_state, count(*) as venues from venues" | bash $W/q.sh $A
node $W/zones-sql.mjs > $E/zones.sql
bash $W/q.sh $A < $E/zones.sql > $E/zones-set.jsonl; grep -q ^ERR $E/zones-set.jsonl && { cat $E/zones-set.jsonl; echo ABORT; exit 1; }; echo "venues set: $(wc -l < $E/zones-set.jsonl)"; cat $E/zones-set.jsonl
reval; warm /seasons/2027/fixtures
ZONES=1 node $W/accuracy.mjs $B $E/accuracy-zones.json
node $W/shots.mjs $B classic $W/screens/demos $W/views-zones.json
echo "update venues set state = null where id in ($(node -e "const l=require('fs').readFileSync('$E/zones-set.jsonl','utf8').trim().split('\n').map(JSON.parse);console.log(l.map(r=>r.id).join(','))")) returning id" | bash $W/q.sh $A | wc -l
reval; warm /seasons/2027/fixtures
node $W/accuracy.mjs $B $E/accuracy-after-zone-revert.json

echo "=== 2 transition demo (SYNTHETIC match for Carlton's 2027 round 1 fixture)"
cat > $E/transition-insert.sql <<'SQL'
insert into matches (match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw,
                     home_club_id, away_club_id, home_score, away_score, result, winner_club_id, margin, attendance, attendance_status)
select 'x411-synthetic-transition', f.season, f.round_code, f.round_number, f.round_type, false, f.match_date, 'x411 synthetic',
       f.home_club_id, f.away_club_id, 80, 70, 'home_win'::match_result, f.home_club_id, 10, null, 'not_collected'::coverage_status
from fixtures f join clubs c on c.id in (f.home_club_id, f.away_club_id)
where f.season = 2027 and f.round_code = '1' and c.slug = 'carlton' and f.status = 'scheduled'
returning id, match_key, season, round_code, home_club_id, away_club_id, match_date
SQL
bash $W/q.sh $A < $E/transition-insert.sql | tee $E/transition-insert.jsonl
MID=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$E/transition-insert.jsonl','utf8').trim().split('\n')[0]).id)")
reval; warm /seasons/2027/fixtures /clubs/carlton
curl -s $B/seasons/2027/fixtures > $E/fx-during.html; curl -s $B/clubs/carlton > $E/carlton-during.html
echo "during: links to /matches/$MID: $(grep -o "href=\"/matches/$MID\"" $E/fx-during.html | wc -l); status cells: $(grep -o 'data-fx-col="status"' $E/fx-during.html | wc -l); played words: $(grep -o 'Played' $E/fx-during.html | wc -l)"
echo "during: carlton panel: $(grep -o 'Next [0-9]* of [0-9]* fixtures' $E/carlton-during.html | head -1); round 1 in panel: $(grep -c '>Round 1<' $E/carlton-during.html)"
echo "during: match page /matches/$MID $(curl -s -o /dev/null -w '%{http_code}' $B/matches/$MID)"
node $W/shots.mjs $B classic $W/screens/demos $W/views-transition.json
echo "delete from matches where match_key = 'x411-synthetic-transition' returning id" | bash $W/q.sh $A
reval; warm /seasons/2027/fixtures /clubs/carlton
curl -s $B/seasons/2027/fixtures > $E/fx-after.html; curl -s $B/clubs/carlton > $E/carlton-after.html
echo "after: links to /matches/$MID: $(grep -o "href=\"/matches/$MID\"" $E/fx-after.html | wc -l); status cells: $(grep -o 'data-fx-col="status"' $E/fx-after.html | wc -l); carlton panel: $(grep -o 'Next [0-9]* of [0-9]* fixtures' $E/carlton-after.html | head -1)"

echo "=== 3 digest after every demo is reverted"
IR run $A -- node --conditions=react-server --import tsx $W/digest.mts $W/ev/digest-after-demos.json
node $W/ddiff.cjs $W/ev/digest-after-fixtures.json $W/ev/digest-after-demos.json

echo "=== 5 admin and preview refusals (gate off)"
for p in /admin /admin/fixtures /admin/settings; do echo "  GET $p $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' $B$p)"; done
echo "  POST /admin/fixtures/revalidate $(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/x-www-form-urlencoded' --data 'season=2027' $B/admin/fixtures/revalidate)"
echo "  POST /api/internal/revalidate-season (no secret) $(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' --data '{"season":2027}' $B/api/internal/revalidate-season)"
curl -s -H 'Cookie: afldb_design_preview=forged; __prerender_bypass=forged' $B/seasons/2027/fixtures > $E/forged-preview.html
echo "  forged preview cookie: classic cells $(grep -o 'data-fx-col=' $E/forged-preview.html | wc -l), design cells $(grep -o 'ds-fx-' $E/forged-preview.html | wc -l), data-site-design attr: $(grep -o 'data-site-design="[a-z-]*"' $E/forged-preview.html | sort -u | tr '\n' ' ')"

echo "=== 4 beta gate on"
bash $W/serve.sh stop >/dev/null; SERVER_ENV="AFLDB_BETA_GATE=on AFLDB_BETA_EPOCH=1" bash $W/serve.sh start
for p in /seasons/2027/fixtures /seasons/2026/fixtures /seasons/2027 /clubs/carlton /admin/fixtures /beta; do
  echo "  GET $p $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' $B$p)"; done
bash $W/serve.sh stop >/dev/null
echo "demos done $(date -Is)"
