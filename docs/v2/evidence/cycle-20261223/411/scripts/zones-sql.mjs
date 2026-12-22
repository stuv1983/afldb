// Stream X (ISSUE-411): SYNTHETIC zone demo. Emits SQL that sets venues.state (disposable app DB only) for every venue
// the 2027 feed uses, from the feed's own venue time zone, so the page labels times with a zone. Reverted afterwards.
// Usage (cwd = checkout): node zones-sql.mjs > zones.sql
import { readFileSync } from 'node:fs';

const feed = JSON.parse(readFileSync('data/sources/afl_api/fixtures/afl-api-2027-2026-12-22-203518/00-season-matches.json', 'utf8'));
const TZ_STATE = {
  'Australia/Melbourne': 'VIC', 'Australia/Sydney': 'NSW', 'Australia/Adelaide': 'SA', 'Australia/Perth': 'WA',
  'Australia/Brisbane': 'QLD', 'Australia/Darwin': 'NT', 'Australia/Hobart': 'TAS', 'Australia/Canberra': 'ACT',
};
const pairs = [];
for (const m of feed.matches) {
  if (m.status !== 'SCHEDULED') continue;
  let state = TZ_STATE[m.venue?.timezone];
  if (/manuka/i.test(m.venue?.name ?? '')) state = 'ACT';
  if (!state) continue;
  pairs.push(`('${m.providerId.replace(/'/g, "''")}','${state}')`);
}
process.stdout.write(`create temp table z(pid text, st text);
insert into z values ${pairs.join(',')};
update venues v set state = x.st from (
  select distinct f.venue_id, z.st from fixtures f join z on z.pid = f.source_record_id where f.venue_id is not null
) x where v.id = x.venue_id and v.state is null
returning v.id, v.canonical_name, v.state;
`);
