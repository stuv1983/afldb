/**
 * AFLDB-ISSUE-332: the confirmation rule against every debut since 2012, round by round, with the application's own
 * classifyDebutants(). Read-only: one READ ONLY transaction. Output is counts; names go only to the private detail file.
 *
 *   node --env-file=<env with DATABASE_URL> --import tsx <this file> <snapshot dir[,dir]> <private detail file> [from] [to]
 *
 * The facts are rebuilt "as of the night": players who had not yet played are not registered, careers stop before the
 * round, a drafted person is open until that player's first match, and no draft held after the season is visible. The
 * truth is DEV's own link: the drafted person by the AFL Tables address on DraftGuru's page, not by name. Provider names are
 * the ones the AFL API published (snapshots given); a player in no snapshot uses the AFLDB display name (counted apart).
 *
 * Scenario repro is 2026 only, with exactly the identity map of the 27 Dec rehearsal: it checks this reconstruction.
 * Scenarios (who already has an AFL API id when a season starts; everybody who appears is linked from then on):
 *   map1   players of the previous season            (the 27 Dec rehearsal's assumption)
 *   map2   players of the previous two seasons       (what DEV holds for 2027)
 *   all    every registered player                   (only true debutants are left)
 *   cold   nobody                                    (stress: thousands of real decisions for "Linked to")
 *   early  as map2, and every open drafted person of the last four years is registered in advance
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import postgres from 'postgres';

const [dirs, detailFile, from = '2012', to = '2026'] = process.argv.slice(2);
const { classifyDebutants, AVAILABLE_SEASONS } = await import(pathToFileURL(join(process.cwd(), 'src/lib/acquisition/afl-api-debutant-rule.ts')).href);

/* ---------------- facts ---------------- */
const apiName = new Map<string, { given: string; surname: string; label: string }[]>();
for (const dir of dirs.split(',')) {
  const names = new Map<string, Set<string>>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (value === null || typeof value !== 'object') return;
    const o = value as Record<string, unknown>;
    const n = o.playerName as { givenName?: string; surname?: string } | undefined;
    if (typeof o.playerId === 'string' && n?.surname) {
      const set = names.get(o.playerId) ?? names.set(o.playerId, new Set()).get(o.playerId)!;
      set.add(`${n.givenName ?? ''}|${n.surname}`);
    }
    Object.values(o).forEach(visit);
  };
  const walk = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(d, e.name));
      else if (e.name === 'player-stats.json') visit(JSON.parse(readFileSync(join(d, e.name), 'utf8')));
    }
  };
  walk(dir);
  for (const [id, set] of names) for (const n of set) {
    const [given, surname] = n.split('|');
    apiName.set(id, [...(apiName.get(id) ?? []), { given, surname, label: dir }]);
  }
}
const db = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {}, connection: { default_transaction_read_only: true } });
type Player = { id: number; name: string; key: string; surnameKey: string; givenKey: string; aliases: string[]; dob: string | null; api: string | null };
type Pick = { id: number; person: number | null; key: string; playerId: number | null; clubId: number | null; year: number; kind: string };
const read = await db.begin('read only', async (tx) => ({
  players: await tx<Player[]>`
    SELECT p.id, p.display_name AS name, p.search_name AS key, coalesce(afldb_normalise_name(p.surname), '') AS "surnameKey",
           coalesce(afldb_normalise_name(p.given_name), '') AS "givenKey", p.dob::text AS dob,
           ARRAY(SELECT a.search_alias FROM player_name_aliases a WHERE a.player_id = p.id) AS aliases,
           (SELECT min(ei.external_id) FROM external_identities ei JOIN sources s ON s.id = ei.source_id WHERE s.key = 'afl_api' AND ei.player_id = p.id) AS api
      FROM players p`,
  played: await tx<{ playerId: number; clubId: number; season: number; round: string; day: string; n: number }[]>`
    SELECT s.player_id AS "playerId", s.club_id AS "clubId", m.season::int AS season, m.round_code AS round, min(m.match_date)::text AS day, count(*)::int AS n
      FROM player_match_stats s JOIN matches m ON m.id = s.match_id GROUP BY 1, 2, 3, 4`,
  picks: await tx<Pick[]>`
    SELECT id, draft_person_id AS person, afldb_normalise_name(player_name_raw) AS key, player_id AS "playerId", club_id AS "clubId",
           draft_year::int AS year, draft_kind AS kind FROM draft_picks ORDER BY draft_year DESC, id DESC`,
  keys: new Map((await tx<{ n: string; k: string }[]>`
    SELECT n, afldb_normalise_name(n) AS k FROM unnest(${[...new Set([...apiName.values()].flat().flatMap((n) => [n.given, n.surname, `${n.given} ${n.surname}`.trim()]))]}::text[]) AS n`)
    .map((r) => [r.n, r.k])),
}));
await db.end();
const byId = new Map(read.players.map((p) => [p.id, p]));
const playedBy = Map.groupBy(read.played, (r) => r.playerId);
const debut = new Map([...playedBy].map(([id, rows]) => [id, rows.reduce((a, b) => (a.day < b.day ? a : b)).day]));

/* ---------------- identity stability ---------------- */
const sets = [...apiName].map(([id, names]) => ({ id, names, player: read.players.find((p) => p.api === id) }));
const stable = {
  providersInSnapshots: sets.length,
  linkedOnDev: sets.filter((s) => s.player).length,
  moreThanOneNormalisedName: sets.filter((s) => new Set(s.names.map((n) => read.keys.get(`${n.given} ${n.surname}`.trim()))).size > 1).length,
  oneNameOnTwoProviders: [...Map.groupBy(sets.flatMap((s) => [...new Set(s.names.map((n) => read.keys.get(`${n.given} ${n.surname}`.trim())))]), (k) => k)].filter(([, v]) => v.length > 1).length,
  surnameDiffersFromAfldb: sets.filter((s) => s.player && !s.names.some((n) => read.keys.get(n.surname) === s.player!.surnameKey)).length,
  fullNameDiffersFromAfldb: sets.filter((s) => s.player && !s.names.some((n) => [s.player!.key, ...s.player!.aliases].includes(read.keys.get(`${n.given} ${n.surname}`.trim())!))).length,
};
console.log(JSON.stringify({ stable }));
console.log(JSON.stringify({
  playersOf2025And2026WithoutAnIdOnDev: read.players.filter((p) => p.api === null && (playedBy.get(p.id) ?? []).some((r) => r.season >= 2025)).length,
  debutantsSince2012WithAnEarlierPlayerOfTheSameName: read.players.filter((p) => (debut.get(p.id) ?? '') >= '2012'
    && read.players.some((q) => q.id !== p.id && q.key === p.key && (debut.get(q.id) ?? '9999') < debut.get(p.id)!)).length,
}));

/* ---------------- replay ---------------- */
const persons = Map.groupBy(read.picks, (p) => p.person ?? -p.id);
const detail: string[] = sets.filter((s) => new Set(s.names.map((n) => read.keys.get(`${n.given} ${n.surname}`.trim()))).size > 1)
  .map((s) => `NAMES\t${s.id}\t${JSON.stringify(s.names)}\t${s.player?.name}`);
const bump = (o: Record<string, number>, k: string, by = 1) => { o[k] = (o[k] ?? 0) + by; };
const generic = (r: string) => r.replace(/\d{4}/g, 'YYYY').replace(/^\d+ registered/, 'N registered').replace(/\(.*\)/, '(…)');

for (const scenario of ['repro', 'map1', 'map2', 'all', 'cold', 'early'] as const) {
  const all: Record<string, number> = {};
  const reasons: Record<string, number> = {};
  console.log(`\n## ${scenario}\nseason\trefused nights\tunresolved\tdebutants\tlink\tregister\treview\twrong\tsteps listed\tsteps, evidence kept but one at a time\tsteps before`);
  for (let season = scenario === 'repro' ? Math.max(2026, Number(from)) : Number(from); season <= Number(to); season += 1) {
    const rows = read.played.filter((r) => r.season === season);
    const rounds = [...Map.groupBy(rows, (r) => r.round)].map(([code, own]) => ({ code, own, day: own.reduce((a, b) => (a.day < b.day ? a : b)).day }))
      .sort((a, b) => a.day.localeCompare(b.day));
    const seasonsBack = { repro: 0, map1: 1, map2: 2, all: 200, cold: 0, early: 2 }[scenario];
    const linked = new Set<number>();
    for (const [id, own] of playedBy) if (own.some((r) => r.season < season && r.season >= season - seasonsBack)) linked.add(id);
    // The rehearsal hid only the ids of players who appear in 2026 without a 2025 match; DEV itself lacks some of 2025.
    if (scenario === 'repro') for (const p of read.players) {
      const own = playedBy.get(p.id) ?? [];
      if (p.api !== null && own.some((r) => r.season < season) && (own.some((r) => r.season === season - 1) || !own.some((r) => r.season === season))) linked.add(p.id);
    }
    const t: Record<string, number> = { nights: 0, unresolved: 0, debutants: 0, link: 0, register: 0, review: 0, wrong: 0, listed: 0, single: 0, before: 0 };
    for (const round of rounds) {
      const who = [...Map.groupBy(round.own, (r) => r.playerId)].filter(([id]) => !linked.has(id));
      if (who.length === 0) continue;
      const providers = who.map(([id, own]) => {
        const p = byId.get(id)!;
        const api = p.api ? apiName.get(p.api)?.at(-1) : undefined;
        return {
          providerId: String(id), real: api !== undefined,
          nameKeys: [api ? read.keys.get(`${api.given} ${api.surname}`.trim())! : p.key],
          surnameKey: api ? read.keys.get(api.surname)! : p.surnameKey, givenKey: api ? read.keys.get(api.given)! : p.givenKey,
          clubIds: [...new Set(own.map((r) => r.clubId))], season, adjudicatedBefore: false, openContradictions: 0,
        };
      });
      const full = new Set(providers.flatMap((p) => p.nameKeys));
      const surnames = new Set(providers.map((p) => p.surnameKey));
      const given = new Set(providers.map((p) => p.givenKey));

      // Drafted persons as of the night. The person's player is hidden until that player has played.
      const seen = [...persons].map(([person, picks]) => {
        const own = picks.filter((p) => p.year < season || (p.year === season && p.kind === 'midseason'));
        const player = picks[0].playerId;
        return { person, own, player, out: player !== null && (debut.get(player) ?? '9999') < round.day };
      }).filter((d) => d.own.length > 0);
      const early = new Set<number>();
      if (scenario === 'early') for (const d of seen) if (!d.out && d.person > 0 && d.own[0].year >= season - 4) early.add(d.person);
      const personOfPlayer = new Map(seen.filter((d) => d.player !== null).map((d) => [d.player!, d]));

      const drafts = seen.filter((d) => d.own.some((p) => full.has(p.key))).flatMap((d) => {
        const latest = d.own[0];
        const clubs = new Set(d.own.filter((p) => p.year === latest.year).map((p) => p.clubId));
        const registered = early.has(d.person);
        return [...new Set(d.own.map((p) => p.key))].map((nameKey) => ({
          draftPersonId: d.person, nameKey, open: d.person > 0 && !d.out && !registered,
          playerId: d.out ? d.player : registered ? -d.person : null,
          draftPickId: latest.id, clubId: clubs.size === 1 ? latest.clubId : null, draftYear: latest.year,
        }));
      });
      const players = read.players.filter((p) => (debut.get(p.id) ?? '9999') < round.day).flatMap((p) => {
        const own = playedBy.get(p.id)!.filter((r) => r.day < round.day);
        const finalSeason = Math.max(...own.map((r) => r.season));
        const nameKeys = [p.key, ...p.aliases];
        if (!nameKeys.some((k) => full.has(k)) && !(finalSeason >= season - AVAILABLE_SEASONS && (surnames.has(p.surnameKey) || given.has(p.givenKey)))) return [];
        return [{
          playerId: p.id, nameKeys, surnameKey: p.surnameKey, givenKey: p.givenKey, hasStableIdentity: true,
          aflApiProviderId: linked.has(p.id) ? `id${p.id}` : null, games: own.reduce((a, r) => a + r.n, 0), finalSeason,
          clubs: [
            ...own.filter((r) => r.season >= season - 1).map((r) => ({ kind: 'match' as const, clubId: r.clubId, season: r.season })),
            ...(personOfPlayer.get(p.id)?.own ?? []).filter((k) => k.clubId !== null).map((k) => ({ kind: 'draft' as const, clubId: k.clubId!, season: k.year })),
          ],
        }];
      });
      for (const person of early) {
        const d = seen.find((x) => x.person === person)!;
        const [g, ...s] = d.own[0].key.split(' ');
        players.push({
          playerId: -person, nameKeys: [d.own[0].key], surnameKey: s.join(' '), givenKey: g, hasStableIdentity: true, aflApiProviderId: null,
          games: 0, finalSeason: null as unknown as number,
          clubs: d.own.filter((k) => k.clubId !== null).map((k) => ({ kind: 'draft' as const, clubId: k.clubId!, season: k.year })),
        });
      }

      /** Right when the player, or the drafted person the player really is, was named. */
      const right = (id: number, o: { group: string; playerId?: number; draftPickId?: number }) => {
        const person = personOfPlayer.get(id)?.person;
        const isDebut = debut.get(id)! >= round.day;
        if (o.group === 'link') return o.playerId === id || (isDebut && person !== undefined && o.playerId === -person);
        return isDebut && read.picks.find((k) => k.id === o.draftPickId)!.playerId === id;
      };
      const outcomes = classifyDebutants({ providers, players, drafts });
      let ready = 0, singles = 0, newOnes = 0;
      for (const p of providers) {
        const id = Number(p.providerId); const o = outcomes.get(p.providerId)!;
        const isDebut = debut.get(id)! >= round.day;
        t.unresolved += 1; if (isDebut) { t.debutants += 1; newOnes += 1; }
        t[o.group] += 1; bump(all, `${isDebut ? 'debutant' : 'returning'}:${o.group}`);
        bump(all, `${p.real ? 'api name' : 'afldb name'}:${o.group}`);
        if (o.group === 'review') {
          singles += isDebut ? 2 : 1;
          for (const r of o.reasons) if (r !== 'No registered player has this name.') bump(reasons, `${isDebut ? 'debutant' : 'returning'}: ${generic(r)}`);
        } else {
          ready += 1;
          if (!right(id, o)) { t.wrong += 1; bump(all, 'WRONG'); detail.push([scenario, season, round.code, 'WRONG', id, JSON.stringify(o)].join('\t')); }
        }
        if (o.group === 'review' && isDebut) detail.push([scenario, season, round.code, id, byId.get(id)!.name, p.nameKeys[0], p.real, JSON.stringify(o)].join('\t'));

        // A hint for a reader, not a match: open drafted people of this club, last four years, with this surname.
        if (o.group === 'review' && o.reasons.includes('No draft selection has this name.')) {
          const hint = seen.filter((d) => d.person > 0 && !d.out && d.own[0].year >= season - 4 && p.clubIds.includes(d.own[0].clubId!)
            && d.own.some((k) => k.key.endsWith(` ${p.surnameKey}`)));
          bump(all, `no draft name, ${isDebut ? 'debutant' : 'returning'}: ${hint.length === 0 ? 'no surname hint' : hint.length > 1 ? 'several' : hint[0].player === id ? 'one hint, right' : 'one hint, wrong'}`);
        }

        // The right answer is missing from AFLDB: is another person offered instead?
        const mine = personOfPlayer.get(id)?.person;
        const o2 = classifyDebutants({
          providers: [p], players: players.filter((x) => x.playerId !== id && x.playerId !== -(mine ?? 0)), drafts: drafts.filter((d) => d.draftPersonId !== mine),
        }).get(p.providerId)!;
        bump(all, 'truth missing: asked');
        if (o2.group !== 'review') { bump(all, `truth missing: WRONG ${o2.group}`); detail.push([scenario, season, round.code, 'MISSING', id, byId.get(id)!.name, JSON.stringify(o2)].join('\t')); }
      }
      t.nights += 1;
      t.listed += (ready > 0 ? 1 : 0) + singles;
      t.single += who.length + newOnes;
      t.before += 1 + who.length + newOnes;
      for (const [id] of who) linked.add(id);
    }
    console.log([season, t.nights, t.unresolved, t.debutants, t.link, t.register, t.review, t.wrong, t.listed, t.single, t.before].join('\t'));
    for (const [k, v] of Object.entries(t)) bump(all, `sum ${k}`, v);
  }
  console.log(JSON.stringify({ all, reasons: Object.fromEntries(Object.entries(reasons).sort((a, b) => b[1] - a[1])) }, null, 1));
}
writeFileSync(detailFile, `${detail.join('\n')}\n`, { mode: 0o600 });
