BEGIN READ ONLY;
SELECT 'person', id, player_id, link_status::text, coalesce(match_method,'-'), is_matching_backlog, length(confidence_notes)
  FROM draft_persons WHERE player_url = 'https://www.draftguru.com.au/players/gary_stevens/1';
SELECT 'pick', p.id, p.player_id, coalesce(p.link_status_value::text,'-'), coalesce(p.match_method,'-'), length(p.confidence_notes)
  FROM draft_picks p JOIN draft_persons d ON d.id = p.draft_person_id
 WHERE d.player_url = 'https://www.draftguru.com.au/players/gary_stevens/1';
SELECT 'identity', e.id, e.player_id, e.status::text, coalesce(e.match_method,'-')
  FROM external_identities e WHERE e.external_id = 'https://www.draftguru.com.au/players/gary_stevens/1';
SELECT 'live_decision', count(*) FROM player_link_resolutions WHERE true;
ROLLBACK;
