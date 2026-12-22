with nv as (select * from fixtures where status <> 'void')
select 'dup_pairs' k, count(*)::int v from (select season, round_code, least(home_club_id,away_club_id), greatest(home_club_id,away_club_id) from nv where home_club_id is not null and away_club_id is not null group by 1,2,3,4 having count(*)>1) d
union all select 'club_double_booked', count(*)::int from (select season, round_code, c from (select season, round_code, home_club_id c from nv union all select season, round_code, away_club_id from nv) x where c is not null group by 1,2,3 having count(*)>1) d
union all select 'fixtures_2026_nonvoid', count(*)::int from nv where season=2026
union all select 'matches_2026', count(*)::int from matches where season=2026
union all select 'fixtures_2027_nonvoid', count(*)::int from nv where season=2027
union all select 'matches_2027', count(*)::int from matches where season=2027;
