/**
 * AFLDB-ISSUE-229 / V2-GAP-008 — the AFL API fixture writer on real PostgreSQL
 * (packages/acquisition/src/fixture-writer.ts; staging in fixture-lifecycle.ts).
 *
 * DATA. Every provider record starts from committed authentic bytes: the SCHEDULED Grand Final
 * slice (04-) and CONCLUDED records of the retained 2026 season feed. Records marked SYNTHETIC are
 * deep copies with the score blocks removed, a status replaced, a start time moved or a provider id
 * renamed (`CD_MV2FX…`, never a real id). No POSTPONED / CANCELLED / ABANDONED payload has ever been
 * observed; those cases prove the acknowledged-mapping mechanics only, never the provider's shape.
 *
 * ISOLATION. The provider team and venue ids are mapped, for this suite only, onto test-owned clubs
 * and a test-owned venue, so the suite needs no historical rows and cannot collide with them. The
 * writer runs on the restricted import role when one is configured. Teardown removes only rows this
 * suite created (marker-named clubs, venue, organisations and their fixtures and batches).
 */
import './guard';

import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  parseAcknowledgedUnobservedStatuses,
  parseSourceFamilyRegistry,
  stageAflApiFixtureFeed,
  type AflApiFixtureContractContext,
  type AflApiFixtureStage,
} from '@afldb/acquisition';
import { postgresExecutor } from '@afldb/db';

import { parseAflApiIdentities, type AflApiIdentities } from '@/lib/acquisition/afl-api-bundle';
import { needsAttention, settleAflApiFixtureStage } from '@/lib/acquisition/afl-api-fixture-writer';

import { fixtureScheduleExitStatus } from '../../tools/current-season/settle-afl-api-fixture-schedule';

process.env.AFLDB_IMPORT_DATABASE_URL = process.env.AFLDB_TEST_IMPORT_DATABASE_URL ?? process.env.AFLDB_TEST_DATABASE_URL;

const MARKER = 'v2-fx-it';
const PREFIX = 'CD_MV2FX';
const SEASON = 2026;
const root = join(__dirname, '..', '..');
const readJson = (...parts: string[]): unknown => JSON.parse(readFileSync(join(root, ...parts), 'utf8'));

const owner = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
const importer = postgres(process.env.AFLDB_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {}, transform: { undefined: null } });
const db = postgresExecutor(importer);

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- raw provider JSON under mutation
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const realIdentities = parseAflApiIdentities(readJson('data', 'reference', 'afl-api-identities.json'));
const registry = parseSourceFamilyRegistry(readJson('data', 'reference', 'source-families.json'));
const grandFinal = readJson('tests', 'fixtures', 'afl_api', 'match', '04-season-feed-scheduled.raw-slice.json') as Json;
const feed2026 = (readJson('tests', 'fixtures', 'afl_api', 'seasons', '00-season-matches-2026.raw.json') as { matches: Json[] }).matches;

/** SYNTHETIC: an authentic CONCLUDED record turned pre-match (scores removed) under a synthetic id. */
function preMatch(base: Json, id: string, mutate: (copy: Json) => void = () => {}): Json {
  const copy = clone(base);
  delete copy.home.score;
  delete copy.away.score;
  copy.status = 'SCHEDULED';
  copy.providerId = id;
  mutate(copy);
  return copy;
}

const round1 = feed2026.find((m) => m.round?.roundNumber === 1)!;
const round2 = feed2026.find((m) => m.round?.roundNumber === 2)!;
const R1 = 'CD_MV2FX0001';
const R2 = 'CD_MV2FX0002';
const GF = 'CD_MV2FX0029';
const records = (): Json[] => [
  preMatch(round1, R1),
  preMatch(round2, R2),
  { ...clone(grandFinal), providerId: GF },
];

/** The authentic, retained 2027 season feed (218 games; rounds 17 to 24 unconfirmed, with real clubs). AFLDB-ISSUE-433. */
const feed2027 = (readJson('tests', 'fixtures', 'afl_api', 'seasons', '01-season-matches-2027.raw.json') as { matches: Json[] }).matches;

const teamIds = [...new Set([
  ...[round1, round2, grandFinal].flatMap((m) => [m.home.team.providerId, m.away.team.providerId]), ...realIdentities.teams.keys(),
])] as string[];
const venueIds = [...new Set([round1, round2, grandFinal, ...feed2027].map((m) => m.venue.providerId))]
  .filter((id) => realIdentities.venues.has(id)) as string[];
const histOf = (teamId: string) => `${MARKER}-club-${teamIds.indexOf(teamId)}`;
const VENUE_LEGACY = `${MARKER}-venue`;

const identities: AflApiIdentities = {
  seasons: realIdentities.seasons,
  teams: new Map(teamIds.map((id) => [id, { ...realIdentities.teams.get(id)!, hist: histOf(id) }])),
  venues: new Map(venueIds.map((id) => [id, { ...realIdentities.venues.get(id)!, legacyName: VENUE_LEGACY }])),
  // AFLDB-ISSUE-229 B2: the real declared 2027 label teams and the 'To Be Confirmed' venue.
  placeholderTeams: realIdentities.placeholderTeams,
  placeholderVenues: realIdentities.placeholderVenues,
};
const ctx: AflApiFixtureContractContext = { registry, identities };
const provenance = { tool: 'v2-fixture-writer.test.ts', snapshotLabel: `${MARKER}-snapshot`, manifestSha256: '0'.repeat(64) };

const stageOf = (feed: Json[], ack: string[] = []): AflApiFixtureStage =>
  stageAflApiFixtureFeed(feed, ctx, { season: SEASON, acknowledgedUnobservedStatuses: parseAcknowledgedUnobservedStatuses(ack) });
const settle = (stage: AflApiFixtureStage, mode: 'apply' | 'dry-run' = 'apply') => settleAflApiFixtureStage(db, { stage, mode, provenance });

/** AFLDB-ISSUE-433: a settle with evidence about the feed. By default complete and acquired an hour ago. */
const NOW = new Date('2026-03-01T00:00:00.000Z');
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
type SettleOptions = {
  ageHours?: number; gaps?: string[]; ack?: string[]; mode?: 'apply' | 'dry-run'; season?: number; manifest?: string;
  acknowledge?: Parameters<typeof settleAflApiFixtureStage>[1]['acknowledge'];
};
const settleFeed = (feed: Json[], o: SettleOptions = {}, using: AflApiFixtureContractContext = ctx) =>
  settleAflApiFixtureStage(db, {
    stage: stageAflApiFixtureFeed(feed, using, { season: o.season ?? SEASON, acknowledgedUnobservedStatuses: parseAcknowledgedUnobservedStatuses(o.ack ?? []) }),
    mode: o.mode ?? 'apply', provenance: { ...provenance, manifestSha256: o.manifest ?? provenance.manifestSha256 }, now: NOW,
    acknowledge: o.acknowledge,
    feed: { acquiredAt: hoursAgo(o.ageHours ?? 1), gaps: (o.gaps ?? []).map((reason) => ({ reason, detail: 'test' })) },
  });
type Outcome = Awaited<ReturnType<typeof settleAflApiFixtureStage>>;
const heldCodes = (o: Outcome) => o.held.map((h) => [h.providerId, ...new Set(h.reasons.map((r) => r.code))]);

type Row = {
  fixtureKey: string; sourceRecordId: string; sourceKey: string; roundCode: string; matchDate: string | null;
  matchTime: string | null; venueRaw: string | null; status: string; statusReason: string | null; batchId: string | null;
  confirmation: string; homeClubId: number | null; awayClubId: number | null; homePlaceholder: string | null; awayPlaceholder: string | null;
  venueId: number | null;
};
async function rows(): Promise<Row[]> {
  return owner<Row[]>`
    SELECT f.fixture_key AS "fixtureKey", f.source_record_id AS "sourceRecordId", s.key AS "sourceKey",
           f.round_code AS "roundCode", f.match_date::text AS "matchDate", f.match_time AS "matchTime",
           f.venue_raw AS "venueRaw", f.status, f.status_reason AS "statusReason", f.import_batch_id::text AS "batchId",
           f.confirmation, f.home_club_id::int AS "homeClubId", f.away_club_id::int AS "awayClubId",
           f.home_placeholder AS "homePlaceholder", f.away_placeholder AS "awayPlaceholder", f.venue_id::int AS "venueId"
      FROM fixtures f JOIN sources s ON s.id = f.source_id
     WHERE f.home_club_id IN (SELECT id FROM clubs WHERE slug LIKE ${`${MARKER}-club-%`})
        OR f.away_club_id IN (SELECT id FROM clubs WHERE slug LIKE ${`${MARKER}-club-%`})
        OR f.source_record_id LIKE ${`${PREFIX}%`}
     ORDER BY f.source_record_id`;
}
const byId = async (id: string) => (await rows()).find((r) => r.sourceRecordId === id);
const batchCount = async () => (await owner<{ n: number }[]>`
  SELECT count(*)::int AS n FROM import_batches WHERE tool = ${provenance.tool}`)[0].n;

const clubIds: number[] = [];

async function purgeFixtures(): Promise<void> {
  await owner`DELETE FROM fixtures WHERE home_club_id IN (SELECT id FROM clubs WHERE slug LIKE ${`${MARKER}-club-%`})
                  OR away_club_id IN (SELECT id FROM clubs WHERE slug LIKE ${`${MARKER}-club-%`})
                  OR source_record_id LIKE ${`${PREFIX}%`}`;
  await owner`DELETE FROM import_batches WHERE tool = ${provenance.tool}`;
}

async function teardown(): Promise<void> {
  await purgeFixtures();
  await owner`DELETE FROM clubs WHERE slug LIKE ${`${MARKER}-club-%`}`;
  await owner`DELETE FROM club_organizations WHERE slug LIKE ${`${MARKER}-org-%`}`;
  await owner`DELETE FROM venues WHERE slug = ${VENUE_LEGACY}`;
}

beforeAll(async () => {
  await teardown();
  for (const teamId of teamIds) {
    const index = teamIds.indexOf(teamId);
    const [org] = await owner<{ id: number }[]>`
      INSERT INTO club_organizations (name, slug) VALUES (${`${MARKER} Organization ${index}`}, ${`${MARKER}-org-${index}`})
      RETURNING id::int AS id`;
    await owner.begin(async (tx) => {
      await tx`SET CONSTRAINTS clubs_current_identity_id_fkey DEFERRED`;
      const [club] = await tx<{ id: number }[]>`
        INSERT INTO clubs (slug, name, short_name, abbreviation, current_identity_id, legacy_club_hist, organization_id)
        VALUES (${histOf(teamId)}, ${`${MARKER} Club ${index}`}, ${`FX ${index}`}, ${`F${index}`}, -1, ${histOf(teamId)}, ${org.id})
        RETURNING id::int AS id`;
      await tx`UPDATE clubs SET current_identity_id = ${club.id} WHERE id = ${club.id}`;
      clubIds.push(club.id);
    });
  }
  await owner`
    INSERT INTO venues (slug, canonical_name, legacy_name) VALUES (${VENUE_LEGACY}, ${`${MARKER} Venue`}, ${VENUE_LEGACY})`;
});

beforeEach(purgeFixtures);

afterAll(async () => {
  await teardown();
  await owner.end({ timeout: 5 });
  await importer.end({ timeout: 5 });
});

describe('promotion: create, replay, reschedule (AFLDB-ISSUE-229)', () => {
  it('creates provider-owned rows with explicit identity and provenance, and nothing else', async () => {
    const outcome = await settle(stageOf(records()));
    expect(outcome.status).toBe('applied');
    expect(outcome.actions.map((a) => [a.providerId, a.kind])).toEqual([[R1, 'created'], [R2, 'created'], [GF, 'created']]);
    const written = await rows();
    expect(written).toHaveLength(3);
    for (const row of written) {
      expect(row.sourceKey).toBe('afl_api');
      expect(row.fixtureKey).toMatch(/^[0-9a-f-]{36}$/);
      expect(row.batchId).toBe(outcome.batchId);
      expect(row.venueRaw).toBe(`${MARKER} Venue`);
      expect(row.status).toBe('scheduled');
      expect(row.matchTime).toMatch(/^\d{2}:\d{2}$/);
    }
    expect((await byId(GF))).toMatchObject({ roundCode: 'GF', matchDate: '2026-09-26', matchTime: '14:30' });
    const [batch] = await owner<{ status: string; inserted: number; notes: string; target: string }[]>`
      SELECT status::text, records_inserted::int AS inserted, notes, target_table AS target FROM import_batches WHERE id = ${outcome.batchId!}`;
    expect(batch).toMatchObject({ status: 'completed', inserted: 3, target: 'fixtures' });
    expect(batch.notes).toContain(`snapshot=${provenance.snapshotLabel}`);
    // D-229-6 / D-229-7 / D-229-8a: no override, audit or spine pointer for an importer row.
    const keys = written.map((r) => r.fixtureKey);
    const [pointers] = await owner<{ n: number }[]>`
      SELECT ((SELECT count(*) FROM data_overrides WHERE entity_type = 'fixtures' AND entity_key = ANY(${keys.map((k) => `manual_admin_edit:${k}`)}::text[]))
            + (SELECT count(*) FROM staging.source_records WHERE external_record_id = ANY(${[R1, R2, GF]}::text[])))::int AS n`;
    expect(pointers.n).toBe(0);
  });

  it('is idempotent: replaying the same snapshot changes nothing and opens no batch', async () => {
    await settle(stageOf(records()));
    const before = await rows();
    const batches = await batchCount();
    const replay = await settle(stageOf(records()));
    expect(replay.status).toBe('no_changes');
    expect(replay.actions.every((a) => a.kind === 'unchanged')).toBe(true);
    expect(await rows()).toEqual(before);
    expect(await batchCount()).toBe(batches);
  });

  it('reschedules the same provider id in place, keeping its fixture_key', async () => {
    await settle(stageOf(records()));
    const before = (await byId(R1))!;
    const moved = records().map((r) => r.providerId === R1
      ? { ...r, utcStartTime: r.utcStartTime.replace(/^(\d{4}-\d{2}-)(\d{2})/, (_: string, ym: string, d: string) => `${ym}${String(Number(d) + 1).padStart(2, '0')}`) }
      : r);
    const outcome = await settle(stageOf(moved));
    expect(outcome.status).toBe('applied');
    const action = outcome.actions.find((a) => a.providerId === R1)!;
    expect(action.kind).toBe('rescheduled');
    // AFLDB-ISSUE-411 D-411-5: a held confirmed start the provider states differently is reschedule evidence.
    expect(Object.keys(action.changes)).toEqual(['match_date', 'status_reason']);
    const after = (await byId(R1))!;
    expect(after.fixtureKey).toBe(before.fixtureKey);
    expect(after.matchDate).not.toBe(before.matchDate);
    expect(after.batchId).toBe(outcome.batchId);
    expect(after.statusReason).toBe(`rescheduled: AFL API start changed (provider match ${R1})`);
    // The indicator is preserved: replaying the moved snapshot changes nothing.
    const replay = await settle(stageOf(moved));
    expect(replay.status).toBe('no_changes');
    expect((await byId(R1))!.statusReason).toBe(after.statusReason);
    expect((await byId(R2))!.statusReason).toBeNull();
  });

  it('D-411-5: the provider label "Rescheduled Match" marks a fixture rescheduled from its first observation', async () => {
    const labelled = records().map((r) => (r.providerId === R2 ? { ...r, metadata: { ...(r.metadata ?? {}), prematch_label: 'Rescheduled Match' } } : r));
    const outcome = await settle(stageOf(labelled));
    expect(outcome.status).toBe('applied');
    expect(await byId(R2)).toMatchObject({ status: 'scheduled', statusReason: `rescheduled: AFL API label "Rescheduled Match" (provider match ${R2})` });
    expect((await byId(R1))!.statusReason).toBeNull();
    expect((await settle(stageOf(labelled))).status).toBe('no_changes');
  });

  it('D-411-5: a time arriving or an unconfirmed fixture being confirmed is never a reschedule', async () => {
    await settle(stageOf(records()));
    await owner`UPDATE fixtures SET match_time = NULL WHERE source_record_id = ${R1}`;
    const outcome = await settle(stageOf(records()));
    expect(outcome.actions.find((a) => a.providerId === R1)!.changes).toEqual({ match_time: [null, expect.any(String)] });
    expect((await byId(R1))!.statusReason).toBeNull();
  });

  it('dry-run executes the writes and keeps none of them', async () => {
    const outcome = await settle(stageOf(records()), 'dry-run');
    expect(outcome.status).toBe('dry_run');
    expect(outcome.batchId).toBeNull();
    expect(await rows()).toHaveLength(0);
    expect(await batchCount()).toBe(0);
  });

  it('re-ingests after a destructive rebuild under the same provider identity and a new fixture_key (D-229-7)', async () => {
    await settle(stageOf(records()));
    const first = (await byId(GF))!;
    await purgeFixtures();
    await settle(stageOf(records()));
    const second = (await byId(GF))!;
    expect(second.sourceRecordId).toBe(first.sourceRecordId);
    expect(second.fixtureKey).not.toBe(first.fixtureKey);
  });
});

describe('lifecycle: postponed, cancelled, abandoned, completed, reinstated', () => {
  const withStatus = (id: string, status: string) => records().map((r) => (r.providerId === id ? { ...r, status } : r));

  it('an unacknowledged unobserved status holds its own row and changes nothing (D-229-3, AFLDB-ISSUE-433 L-14)', async () => {
    await settle(stageOf(records()));
    const before = await rows();
    const outcome = await settle(stageOf(withStatus(R1, 'POSTPONED')));
    expect(outcome.status).toBe('no_changes');
    expect(heldCodes(outcome)).toEqual([[R1, 'status_unknown']]);
    expect(needsAttention(outcome)).toBe(true);
    expect(await rows()).toEqual(before);
  });

  it('postponed (acknowledged): stays scheduled with date and time TBC and the explicit postponed: marker (D-411-5)', async () => {
    await settle(stageOf(records()));
    const outcome = await settle(stageOf(withStatus(R1, 'POSTPONED'), ['POSTPONED']));
    expect(outcome.actions.find((a) => a.providerId === R1)!.kind).toBe('postponed');
    expect(await byId(R1)).toMatchObject({
      status: 'scheduled', matchDate: null, matchTime: null, statusReason: `postponed: AFL API status POSTPONED (provider match ${R1})`,
    });
    // Only the postponed fixture carries it.
    expect((await rows()).filter((r) => r.statusReason !== null).map((r) => r.sourceRecordId)).toEqual([R1]);
    // Idempotent while the provider still says POSTPONED.
    expect((await settle(stageOf(withStatus(R1, 'POSTPONED'), ['POSTPONED']))).status).toBe('no_changes');
  });

  it('postponed, then dated again by the provider: the latest date with the rescheduled: marker (D-411-5)', async () => {
    await settle(stageOf(records()));
    await settle(stageOf(withStatus(R1, 'POSTPONED'), ['POSTPONED']));
    const back = await settle(stageOf(records()));
    const action = back.actions.find((a) => a.providerId === R1)!;
    expect(action.kind).toBe('rescheduled');
    const row = (await byId(R1))!;
    expect(row.matchDate).not.toBeNull();
    expect(row).toMatchObject({ status: 'scheduled', statusReason: `rescheduled: AFL API dated again after postponement (provider match ${R1})` });
    expect((await settle(stageOf(records()))).status).toBe('no_changes');
    // Cancelled afterwards: the cancellation replaces the indicator (the public row reads "Cancelled").
    await settle(stageOf(withStatus(R1, 'CANCELLED'), ['CANCELLED']));
    expect(await byId(R1)).toMatchObject({ status: 'cancelled', statusReason: `AFL API status CANCELLED (provider match ${R1})` });
  });

  it('cancelled (acknowledged), then reinstated by a later SCHEDULED observation', async () => {
    await settle(stageOf(records()));
    await settle(stageOf(withStatus(R2, 'CANCELLED'), ['CANCELLED']));
    expect(await byId(R2)).toMatchObject({ status: 'cancelled', statusReason: `AFL API status CANCELLED (provider match ${R2})` });
    const back = await settle(stageOf(records()));
    expect(back.actions.find((a) => a.providerId === R2)!.kind).toBe('reinstated');
    expect(await byId(R2)).toMatchObject({ status: 'scheduled', statusReason: null });
  });

  it('abandoned (acknowledged) records a cancelled fixture whose reason says abandoned', async () => {
    await settle(stageOf(records()));
    await settle(stageOf(withStatus(GF, 'ABANDONED'), ['ABANDONED']));
    expect((await byId(GF))!.statusReason).toMatch(/^abandoned: AFL API status ABANDONED/);
    expect((await byId(GF))!.status).toBe('cancelled');
  });

  it('completed: a CONCLUDED observation of an owned fixture retains it untouched', async () => {
    await settle(stageOf(records()));
    const before = await rows();
    const concluded = records().map((r) => (r.providerId === R1 ? { ...clone(round1), providerId: R1 } : r));
    const outcome = await settle(stageOf(concluded));
    expect(outcome.status).toBe('no_changes');
    expect(outcome.actions.find((a) => a.providerId === R1)!.kind).toBe('completed_retained');
    expect(await rows()).toEqual(before);
  });

  it('a transition never creates a fixture', async () => {
    const outcome = await settle(stageOf([{ ...preMatch(round1, 'CD_MV2FX0099'), status: 'CANCELLED' }], ['CANCELLED']));
    // AFLDB-ISSUE-433: the row is held and reported; it no longer refuses the season.
    expect(outcome.status).toBe('no_changes');
    expect(heldCodes(outcome)).toEqual([['CD_MV2FX0099', 'lifecycle_target_missing']]);
    expect(needsAttention(outcome)).toBe(true);
    expect(await rows()).toHaveLength(0);
  });
});

describe('re-identification (AFLDB-ISSUE-429): a superseded row is reported, never touched', () => {
  const round6 = feed2026.find((m) => m.round?.roundNumber === 6)!;
  const NEW_ID = 'CD_MV2FX0061';

  it('names the new id when the feed holds the same home and away clubs under another one', async () => {
    await settle(stageOf(records()));
    const before = (await byId(R1))!;
    const moved = preMatch(records().find((r) => r.providerId === R1)!, NEW_ID, (copy) => { copy.round = clone(round6.round); });
    const outcome = await settle(stageOf([...records().filter((r) => r.providerId !== R1), moved]));
    expect(outcome.status, JSON.stringify(outcome.refusals)).toBe('applied');
    expect(outcome.unmentionedOwnedRows).toEqual([R1]);
    expect(outcome.possiblyReidentified).toEqual([{ providerId: R1, nowHeldAs: [NEW_ID] }]);
    expect(await byId(R1)).toEqual(before);
  });

  it('says nothing for a row that merely left the feed, or whose clubs meet again the other way round', async () => {
    await settle(stageOf(records()));
    const outcome = await settle(stageOf(records().filter((r) => r.providerId !== R1)));
    expect(outcome.unmentionedOwnedRows).toEqual([R1]);
    expect(outcome.possiblyReidentified).toEqual([]);
    const returned = preMatch(records().find((r) => r.providerId === R1)!, NEW_ID, (copy) => {
      copy.round = clone(round6.round);
      [copy.home, copy.away] = [copy.away, copy.home];
    });
    const both = await settle(stageOf([...records().filter((r) => r.providerId !== R1), returned]));
    expect(both.status, JSON.stringify(both.refusals)).toBe('applied');
    expect(both.possiblyReidentified).toEqual([]);
  });
});

describe('fail closed: identity, ownership, atomicity', () => {
  it('refuses an unresolved club, writing nothing', async () => {
    const unknownClub: AflApiFixtureContractContext = {
      registry, identities: { ...identities, teams: new Map([...identities.teams].map(([id, t]) => [id, { ...t, hist: `${t.hist}-missing` }])) },
    };
    const a = await settleAflApiFixtureStage(db, { stage: stageAflApiFixtureFeed(records(), unknownClub, { season: SEASON }), mode: 'apply', provenance });
    expect(new Set(a.refusals.map((r) => r.code))).toEqual(new Set(['club_unresolved']));
    expect(await rows()).toHaveLength(0);
    expect(await batchCount()).toBe(0);
  });

  it('never merges with or overwrites a manual fixture of the same game (D-229-4)', async () => {
    const [manual] = await owner<{ id: number }[]>`SELECT id::int AS id FROM sources WHERE key = 'manual_admin_edit'`;
    const home = clubIds[teamIds.indexOf(grandFinal.home.team.providerId)];
    const away = clubIds[teamIds.indexOf(grandFinal.away.team.providerId)];
    await owner`
      INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, home_club_id, away_club_id, source_id, source_record_id)
      VALUES (${`${MARKER}-manual`}, ${SEASON}, 'GF', NULL, 'grand_final', ${away}, ${home}, ${manual.id}, ${`${MARKER}-manual`})`;
    const outcome = await settle(stageOf(records()));
    // AFLDB-ISSUE-433: only the colliding row is held; the other two are written.
    expect(outcome.status).toBe('applied');
    expect(heldCodes(outcome)).toEqual([[GF, 'foreign_owned_collision']]);
    const kept = await rows();
    expect(kept.map((r) => [r.sourceKey, r.roundCode]).sort()).toEqual([['afl_api', '2'], ['afl_api', '3'], ['manual_admin_edit', 'GF']]);
    // A complete, current feed that lists only the provider's row changes nothing: the stored row is an administrator's.
    expect(heldCodes(await settleFeed(records()))).toEqual([[GF, 'foreign_owned_collision']]);
    expect(await rows()).toEqual(kept);
  });

  it.each([
    ['reversed sides', (r: Json) => ({ ...r, home: r.away, away: r.home }), /on other sides/],
    ['one other club', (r: Json) => ({ ...r, away: preMatch(round2, R1).away }), /names other clubs/],
  ] as const)('a provider id that now has %s holds its own row only (AFLDB-ISSUE-433 M-1)', async (_, change, why) => {
    await settle(stageOf(records()));
    const old = (await byId(R1))!;
    const changed = records().map((r) => (r.providerId === R1 ? change({ ...r, utcStartTime: '2026-05-14T09:30:00.000+0000' })
      : r.providerId === R2 ? { ...r, utcStartTime: '2026-05-15T09:30:00.000+0000' } : r));
    const outcome = await settle(stageOf(changed));
    expect(outcome.status, JSON.stringify(outcome.refusals)).toBe('applied');
    expect(heldCodes(outcome)).toEqual([[R1, 'club_identity_changed']]);
    expect(outcome.held[0]).toMatchObject({ stored: true, isNew: true });
    expect(outcome.held[0].reasons[0].detail).toMatch(why);
    expect(await byId(R1), 'the stored fixture is untouched').toEqual(old);
    expect((await byId(R2))!.matchDate, 'the rest of the season is settled').toBe('2026-05-15');
  });

  it.each([
    ['reversed sides', (r: Json) => ({ ...r, home: r.away, away: r.home })],
    ['one other club', (r: Json) => ({ ...r, away: clone(round2).away })],
  ] as const)('a postponement or cancellation with %s holds its own row only (AFLDB-ISSUE-433 M-1)', async (_, change) => {
    await settle(stageOf(records()));
    const old = (await byId(R1))!;
    for (const status of ['POSTPONED', 'CANCELLED']) {
      const outcome = await settle(stageOf(records().map((r) => (r.providerId === R1 ? { ...change(r), status } : r)), [status]));
      expect(outcome.status, JSON.stringify(outcome.refusals)).not.toBe('refused');
      expect(heldCodes(outcome)).toEqual([[R1, 'club_identity_changed']]);
      expect(await byId(R1)).toEqual(old);
    }
  });

  it('holds a second provider id for a game already held (two ids, one fixture)', async () => {
    await settle(stageOf(records()));
    const before = await rows();
    const outcome = await settle(stageOf([...records(), preMatch(round1, 'CD_MV2FX0101', (c) => { c.utcStartTime = c.utcStartTime.replace(/T\d{2}/, 'T09'); })]));
    expect(outcome.status).toBe('no_changes');
    expect(heldCodes(outcome)).toEqual([['CD_MV2FX0101', 'feed_collision']]);
    expect(await rows()).toEqual(before);
  });

  it('is all-or-nothing for a feed fault: one record outside the contract means no record is written', async () => {
    const mixed = [...records(), preMatch(round1, 'CD_MV2FX0102', (c) => { c.home.team.providerId = 'CD_T_UNKNOWN'; })];
    const outcome = await settle(stageOf(mixed));
    expect(outcome.status).toBe('refused');
    expect(outcome.refusals.map((r) => [r.code, r.detail.includes('team_unmapped')])).toEqual([['stage_refused', true]]);
    expect(await rows()).toHaveLength(0);
    expect(await batchCount()).toBe(0);
  });
});

describe('PLACEHOLDER: unconfirmed fixtures with unresolved participants (AFLDB-ISSUE-229 B2, migration 118)', () => {
  const P1 = 'CD_MV2FX0201';
  const P2 = 'CD_MV2FX0202';
  const P3 = 'CD_MV2FX0203';
  /** SYNTHETIC: an authentic pre-match record turned PLACEHOLDER; real (mapped) clubs, venue and time. */
  const asPlaceholder = (id: string, mutate: (c: Json) => void = () => {}): Json => preMatch(round1, id, (c) => { c.status = 'PLACEHOLDER'; mutate(c); });
  /** SYNTHETIC: a finals-shaped record: both sides ladder-position labels, the 'To Be Confirmed' venue. */
  const labelled = (id: string): Json => asPlaceholder(id, (c) => {
    c.round = { ...c.round, abbreviation: 'GF', name: 'Grand Final', roundNumber: 29 };
    c.home.team = { providerId: 'CD_T3000', name: '1st' };
    c.away.team = { providerId: 'CD_T3001', name: '2nd' };
    c.venue = { providerId: 'CD_V2385', name: 'To Be Confirmed', timezone: 'Australia/Melbourne' };
  });

  it('writes a PLACEHOLDER record with real clubs as a scheduled, UNCONFIRMED fixture with its venue but no date or time (the instant is provisional)', async () => {
    const outcome = await settle(stageOf([asPlaceholder(P1)]));
    expect(outcome.status).toBe('applied');
    const row = (await byId(P1))!;
    expect(row).toMatchObject({ status: 'scheduled', statusReason: null, confirmation: 'unconfirmed', homePlaceholder: null, awayPlaceholder: null, venueRaw: `${MARKER} Venue` });
    expect(row.homeClubId).not.toBeNull();
    expect([row.matchDate, row.matchTime]).toEqual([null, null]);
  });

  it('writes label participants with NULL clubs and a placeholder venue with NULL venue, date and time: nothing becomes a club or a venue', async () => {
    const outcome = await settle(stageOf([labelled(P2)]));
    expect(outcome.status).toBe('applied');
    expect(await byId(P2)).toMatchObject({
      status: 'scheduled', confirmation: 'unconfirmed', homeClubId: null, awayClubId: null,
      homePlaceholder: '1st', awayPlaceholder: '2nd', venueId: null, venueRaw: null, matchDate: null, matchTime: null, roundCode: 'GF',
    });
    // 'To Be Confirmed' and '1st' were never inserted as a venue or a club.
    const [leak] = await owner<{ n: number }[]>`
      SELECT ((SELECT count(*) FROM venues WHERE canonical_name = 'To Be Confirmed' OR legacy_name = 'To Be Confirmed')
            + (SELECT count(*) FROM clubs WHERE name IN ('1st', '2nd') OR short_name IN ('1st', '2nd')))::int AS n`;
    expect(leak.n).toBe(0);
  });

  it('is idempotent for unconfirmed rows, including label rows', async () => {
    await settle(stageOf([asPlaceholder(P1), labelled(P2)]));
    const before = await rows();
    const batches = await batchCount();
    const replay = await settle(stageOf([asPlaceholder(P1), labelled(P2)]));
    expect(replay.status).toBe('no_changes');
    expect(replay.actions.every((a) => a.kind === 'unchanged')).toBe(true);
    expect(await rows()).toEqual(before);
    expect(await batchCount()).toBe(batches);
  });

  it('confirms in place: the same provider id later SCHEDULED keeps its fixture_key and becomes a confirmed fixture', async () => {
    await settle(stageOf([asPlaceholder(P1)]));
    const before = (await byId(P1))!;
    const outcome = await settle(stageOf([preMatch(round1, P1)]));
    expect(outcome.actions.find((a) => a.providerId === P1)!.kind).toBe('confirmed');
    // Confirming also fills the date and time the provider only now proves.
    expect(Object.keys(outcome.actions.find((a) => a.providerId === P1)!.changes).sort()).toEqual(['confirmation', 'match_date', 'match_time']);
    const after = (await byId(P1))!;
    expect(after.fixtureKey).toBe(before.fixtureKey);
    expect(after.confirmation).toBe('confirmed');
  });

  it('resolves label participants to clubs and a venue in place when the provider confirms them', async () => {
    await settle(stageOf([labelled(P2)]));
    const before = (await byId(P2))!;
    // The same provider id later carries two real clubs, a real venue and a real time, on a confirmed status.
    const outcome = await settle(stageOf([preMatch(round1, P2, (c) => { c.round = { ...c.round, abbreviation: 'GF', name: 'Grand Final', roundNumber: 29 }; })]));
    expect(outcome.status).toBe('applied');
    expect(outcome.actions.find((a) => a.providerId === P2)!.kind).toBe('confirmed');
    const after = (await byId(P2))!;
    expect(after.fixtureKey).toBe(before.fixtureKey);
    expect(after).toMatchObject({ confirmation: 'confirmed', homePlaceholder: null, awayPlaceholder: null, venueRaw: `${MARKER} Venue` });
    expect(after.homeClubId).not.toBeNull();
    expect(after.awayClubId).not.toBeNull();
    expect(after.matchDate).not.toBeNull();
  });

  it('never regresses: a confirmed fixture observed again as PLACEHOLDER is held and nothing changes', async () => {
    await settle(stageOf([preMatch(round1, P1)]));
    const before = await rows();
    const outcome = await settle(stageOf([asPlaceholder(P1)]));
    expect(outcome.status).toBe('no_changes');
    expect(heldCodes(outcome)).toEqual([[P1, 'confirmation_regressed']]);
    expect(await rows()).toEqual(before);
  });

  it('an unconfirmed fixture whose clubs change is held; only a label may resolve, never a real club be swapped', async () => {
    await settle(stageOf([asPlaceholder(P1)]));
    const before = await byId(P1);
    const swapped = asPlaceholder(P1, (c) => { const h = c.home; c.home = c.away; c.away = h; });
    const outcome = await settle(stageOf([swapped]));
    // A real club on a side is not a label: swapping home and away is a different fixture identity.
    expect(outcome.status).toBe('no_changes');
    expect(heldCodes(outcome)).toEqual([[P1, 'club_identity_changed']]);
    expect(await byId(P1)).toEqual(before);
  });

  it('a CONCLUDED observation of a fixture still unconfirmed is held for review, never silently retained (the played game would be stranded)', async () => {
    await settle(stageOf([labelled(P2), asPlaceholder(P1)]));
    const before = await rows();
    for (const id of [P2, P1]) {
      const concluded = { ...clone(round1), providerId: id };
      const outcome = await settle(stageOf([concluded]));
      expect(outcome.status).toBe('no_changes');
      expect(outcome.actions).toEqual([]);
      expect(heldCodes(outcome)).toEqual([[id, 'completed_unconfirmed_fixture']]);
    }
    expect(await rows()).toEqual(before);
  });

  it('resolving labels to a game already played is held (already_played runs on a label-to-club update)', async () => {
    await settle(stageOf([labelled(P2)]));
    const home = clubIds[teamIds.indexOf(round1.home.team.providerId)];
    const away = clubIds[teamIds.indexOf(round1.away.team.providerId)];
    const [match] = await owner<{ id: number }[]>`
      INSERT INTO matches (match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw, home_club_id, away_club_id, home_score, away_score, result, winner_club_id, margin, attendance_status)
      VALUES (${`${MARKER}-played`}, ${SEASON}, 'GF', NULL, 'grand_final', true, '2026-09-26', ${`${MARKER} Venue`}, ${home}, ${away}, 80, 70, 'home_win'::match_result, ${home}, 10, 'not_collected'::coverage_status)
      RETURNING id::int AS id`;
    try {
      const resolved = preMatch(round1, P2, (c) => { c.round = { ...c.round, abbreviation: 'GF', name: 'Grand Final', roundNumber: 29 }; });
      const outcome = await settle(stageOf([resolved]));
      expect(outcome.status).toBe('no_changes');
      expect(heldCodes(outcome)).toEqual([[P2, 'already_played']]);
      expect(await byId(P2)).toMatchObject({ confirmation: 'unconfirmed', homeClubId: null });
    } finally {
      await owner`DELETE FROM matches WHERE id = ${match.id}`;
    }
  });

  it('dry-run of a label row writes nothing', async () => {
    const outcome = await settle(stageOf([labelled(P3)]), 'dry-run');
    expect(outcome.status).toBe('dry_run');
    expect(await rows()).toHaveLength(0);
  });

  it('two unconfirmed label fixtures of the same round do not collide: a label has no club identity to compare', async () => {
    const a = labelled(P2);
    const b = labelled(P3);
    b.home.team = { providerId: 'CD_T3002', name: '3rd' };
    b.away.team = { providerId: 'CD_T3003', name: '4th' };
    const outcome = await settle(stageOf([a, b]));
    expect(outcome.status).toBe('applied');
    expect((await rows()).map((r) => [r.sourceRecordId, r.homePlaceholder, r.awayPlaceholder])).toEqual([[P2, '1st', '2nd'], [P3, '3rd', '4th']]);
  });

  it('the database itself refuses a label on a confirmed row and a club-less side with no label (migration 118 checks)', async () => {
    const [src] = await owner<{ id: number }[]>`SELECT id::int AS id FROM sources WHERE key = 'afl_api'`;
    const insert = (key: string, home: number | null, label: string | null, confirmation: string) => owner`
      INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, home_club_id, away_club_id, home_placeholder, confirmation, source_id, source_record_id)
      VALUES (${key}, ${SEASON}, 'GF', NULL, 'grand_final', ${home}, ${clubIds[0]}, ${label}, ${confirmation}, ${src.id}, ${key})`;
    await expect(insert(`${PREFIX}CK1`, null, '1st', 'confirmed')).rejects.toThrow(/fixtures_home_participant_ck/);
    await expect(insert(`${PREFIX}CK2`, null, null, 'unconfirmed')).rejects.toThrow(/fixtures_home_participant_ck/);
    await expect(insert(`${PREFIX}CK3`, clubIds[1], '1st', 'unconfirmed')).rejects.toThrow(/fixtures_home_participant_ck/);
    await expect(insert(`${PREFIX}CK4`, null, '  ', 'unconfirmed')).rejects.toThrow(/fixtures_home_participant_ck/);
    await expect(insert(`${PREFIX}CK5`, clubIds[1], null, 'maybe')).rejects.toThrow(/fixtures_confirmation_ck/);
    expect(await rows()).toHaveLength(0);
  });
});

describe('one colliding fixture never stops the season (AFLDB-ISSUE-433)', () => {
  const NEW = 'CD_MV2FX0061';
  const NEW2 = 'CD_MV2FX0062';
  const later = (c: Json) => { c.utcStartTime = '2026-05-14T09:30:00.000+0000'; };
  const reissue = (mutate: (c: Json) => void = () => {}, id = NEW) => preMatch(round1, id, mutate);
  /** `n` is the PROVIDER round; 2026 has an Opening Round, so AFLDB stores it as round n + 1. */
  const inRound = (n: number) => (c: Json) => { c.round = clone(feed2026.find((m) => m.round?.roundNumber === n)!.round); };
  /** Every feed below also carries an unrelated change: R2 gets another date. */
  const r2Moved = () => preMatch(round2, R2, (c) => { c.utcStartTime = '2026-05-15T09:30:00.000+0000'; });
  const gf = () => records().filter((r) => r.providerId === GF);
  const feed = (...more: Json[]) => [...gf(), r2Moved(), ...more];
  const unrelatedWritten = async () => expect((await byId(R2))!.matchDate).toBe('2026-05-15');
  const review = async () => (await owner<{ review: Json }[]>`
    SELECT validation_result->'fixtureReview' AS review FROM import_batches WHERE tool = ${provenance.tool} ORDER BY id DESC LIMIT 1`)[0].review;

  it.each([['the same date', () => {}], ['another date', later]] as const)(
    'T1 reissued id, same round, %s, old id gone from a complete current feed: both rows are kept and the clash is reported', async (_, mutate) => {
      await settleFeed(records(), { ageHours: 5 });
      const old = (await byId(R1))!;
      const o = await settleFeed(feed(reissue(mutate)));
      expect(o.status, JSON.stringify(o.refusals)).toBe('applied');
      expect(o.held).toEqual([]);
      expect(o.clashes).toMatchObject([{ providerId: NEW, other: `afl_api:${R1}`, kind: 'same_pair', otherListed: false, isNew: true }]);
      expect(needsAttention(o)).toBe(true);
      expect(await byId(R1), 'the stored fixture is untouched').toEqual(old);
      expect(await byId(NEW)).toMatchObject({ status: 'scheduled', roundCode: old.roundCode });
      await unrelatedWritten();
      // Idempotent: the same snapshot again writes nothing, opens no batch, and still reports the clash.
      const [before, batches] = [await rows(), await batchCount()];
      const again = await settleFeed(feed(reissue(mutate)));
      expect(again).toMatchObject({ status: 'no_changes', batchId: null, clashes: [{ providerId: NEW, isNew: false }] });
      expect(needsAttention(again)).toBe(false);
      expect([await rows(), await batchCount()]).toEqual([before, batches]);
    });

  it.each([
    ['with pagination_missing', { gaps: ['pagination_missing'] }, /not proved complete/],
    ['acquired more than 48 hours ago', { ageHours: 49 }, /more than 48 hours ago/],
  ] as const)('a feed %s does not prove the old id gone: the new row is held, the rest is written', async (_, options, why) => {
    await settleFeed(records(), { ageHours: 60 });
    const old = (await byId(R1))!;
    const o = await settleFeed(feed(reissue(later)), options as Parameters<typeof settleFeed>[1]);
    expect(o.status, JSON.stringify(o.refusals)).toBe('applied');
    expect(heldCodes(o)).toEqual([[NEW, 'fixture_identity_collision']]);
    expect(o.held[0]).toMatchObject({ stored: false });
    expect(o.held[0].reasons[0].detail).toMatch(why);
    expect(await byId(NEW)).toBeUndefined();
    expect(await byId(R1)).toEqual(old);
    await unrelatedWritten();
  });

  it('a snapshot dated in the future is refused before anything is written, and is never the newest (M-3)', async () => {
    await settleFeed(records(), { ageHours: 5 });
    const [before, batches] = [await rows(), await batchCount()];
    const o = await settleFeed(feed(reissue(later)), { ageHours: -2 });
    expect(o.status).toBe('refused');
    expect(o.refusals.map((r) => r.code)).toEqual(['feed_from_future']);
    expect([await rows(), await batchCount()]).toEqual([before, batches]);
    // The next correct snapshot settles.
    expect((await settleFeed(feed(reissue(later)))).status).toBe('applied');
    // Four minutes ahead is clock skew; six is not.
    expect((await settleFeed(feed(reissue(later)), { ageHours: -6 / 60 })).refusals.map((r) => r.code)).toEqual(['feed_from_future']);
    expect((await settleFeed(feed(reissue(later)), { ageHours: -4 / 60 })).status).toBe('no_changes');
  });

  it('no evidence at all is treated as unproved', async () => {
    await settle(stageOf(records()));
    expect(heldCodes(await settle(stageOf(feed(reissue(later)))))).toEqual([[NEW, 'fixture_identity_collision']]);
  });

  it('the feed still lists both: the new row is held and the stored row keeps taking its own updates', async () => {
    await settleFeed(records(), { ageHours: 5 });
    const moved = preMatch(round1, R1, (c) => { c.utcStartTime = '2026-05-20T09:30:00.000+0000'; });
    const o = await settleFeed(feed(moved, reissue(later)));
    expect(heldCodes(o)).toEqual([[NEW, 'fixture_identity_collision']]);
    expect(o.held[0].reasons[0].detail).toMatch(/still lists it/);
    expect((await byId(R1))!.matchDate).toBe('2026-05-20');
    await unrelatedWritten();
  });

  it('two new ids for one game: neither is written and both are reported', async () => {
    const sameDay = await settleFeed(feed(reissue(), reissue(() => {}, NEW2)), { ageHours: 2 });
    expect(heldCodes(sameDay)).toEqual([[NEW, 'feed_collision'], [NEW2, 'feed_collision']]);
    const otherDay = await settleFeed(feed(reissue(), reissue(later, NEW2)));
    expect(heldCodes(otherDay)).toEqual([[NEW, 'fixture_identity_collision'], [NEW2, 'fixture_identity_collision']]);
    expect((await rows()).map((r) => r.sourceRecordId)).toEqual([R2, GF]);
  });

  it('T2 the old row was postponed first: the same rule applies and the postponed game stays', async () => {
    await settleFeed(records(), { ageHours: 5 });
    const postponed = { ...clone(round1), providerId: R1, status: 'POSTPONED' };
    await settleFeed([...records().filter((r) => r.providerId !== R1), postponed], { ageHours: 4, ack: ['POSTPONED'] });
    const old = (await byId(R1))!;
    expect(old).toMatchObject({ status: 'scheduled', matchDate: null });
    // Still listed as postponed: a real game waiting for a date, so the new id is held.
    expect(heldCodes(await settleFeed(feed(postponed, reissue(later)), { ageHours: 3, ack: ['POSTPONED'] }))).toEqual([[NEW, 'fixture_identity_collision']]);
    const o = await settleFeed(feed(reissue(later)));
    expect(o.clashes).toMatchObject([{ providerId: NEW, other: `afl_api:${R1}` }]);
    expect(await byId(R1)).toEqual(old);
  });

  it('T3 double-header: a second game for one club in a round is held while the first is listed, written once it is gone', async () => {
    await settleFeed(records(), { ageHours: 5 });
    const second = preMatch(round2, NEW, (c) => { c.round = clone(round1.round); c.home = clone(round1.home); delete c.home.score; later(c); });
    const held = await settleFeed(feed(preMatch(round1, R1), second), { ageHours: 2 });
    expect(heldCodes(held)).toEqual([[NEW, 'club_already_scheduled']]);
    await unrelatedWritten();
    const written = await settleFeed(feed(second));
    expect(written.held).toEqual([]);
    expect(written.clashes).toMatchObject([{ providerId: NEW, other: `afl_api:${R1}`, kind: 'shared_club', isNew: true }]);
  });

  it('T4 round move: a stored row moving into an occupied round is held where it was, then written once the other is gone', async () => {
    await settleFeed(records(), { ageHours: 5 });
    await settleFeed([...records(), reissue((c) => { inRound(6)(c); later(c); })], { ageHours: 4 });
    const at6 = (await byId(NEW))!;
    expect(at6.roundCode).toBe('7');
    const held = await settleFeed(feed(preMatch(round1, R1), reissue(later)), { ageHours: 3 });
    expect(heldCodes(held)).toEqual([[NEW, 'fixture_identity_collision']]);
    expect(held.held[0].stored).toBe(true);
    expect(await byId(NEW)).toEqual(at6);
    await unrelatedWritten();
    const moved = await settleFeed(feed(reissue(later)));
    expect(moved.held).toEqual([]);
    expect((await byId(NEW))!.roundCode).toBe('2');
    expect((await byId(NEW))!.fixtureKey).toBe(at6.fixtureKey);
  });

  it('holding one row can make another collide: that one is held too, whatever the feed order (R2-M4)', async () => {
    const at = (n: number, day: string) => (c: Json) => { inRound(n)(c); c.utcStartTime = `2026-${day}T09:30:00.000+0000`; };
    // Stored: R1 in round 1, NEW in round 5. The feed moves NEW 5 -> 1 (held: R1 is there) and NEW2 arrives in round 5.
    await settleFeed([...records(), reissue(at(5, '05-01'))], { ageHours: 5 });
    const before = [await byId(R1), await byId(NEW)];
    const next = feed(preMatch(round1, R1), reissue(later), reissue(at(5, '05-28'), NEW2));
    const forward = await settleFeed(next, { ageHours: 2 });
    expect(forward.status, JSON.stringify(forward.refusals)).toBe('applied');
    expect(heldCodes(forward)).toEqual([[NEW, 'fixture_identity_collision'], [NEW2, 'fixture_identity_collision']]);
    expect([await byId(R1), await byId(NEW)]).toEqual(before);
    expect(await byId(NEW2)).toBeUndefined();
    await unrelatedWritten();
    const backward = await settleFeed([...next].reverse(), { ageHours: 2 });
    expect(forward.held.map((h) => h.isNew)).toEqual([true, true]);
    // The same rows and reasons; only now they are standing holds.
    expect(backward.held).toEqual(forward.held.map((h) => ({ ...h, isNew: false })));
  });

  it('two stored rows that swap rounds do not collide', async () => {
    await settleFeed([...records(), reissue((c) => { inRound(5)(c); later(c); })], { ageHours: 5 });
    const o = await settleFeed(feed(preMatch(round1, R1, inRound(5)), reissue(later)));
    expect([o.held, o.clashes]).toEqual([[], []]);
    expect([(await byId(R1))!.roundCode, (await byId(NEW))!.roundCode]).toEqual(['6', '2']);
  });

  it('T5 the new game is first seen CONCLUDED: nothing is held and the new id is not stored', async () => {
    await settleFeed(records(), { ageHours: 5 });
    const o = await settleFeed(feed({ ...clone(round1), providerId: NEW }));
    expect(o.status).toBe('applied');
    expect([o.held, o.clashes]).toEqual([[], []]);
    expect(await byId(NEW)).toBeUndefined();
    await unrelatedWritten();
  });

  it('the old id returns: both stored rows stay, both take their updates, and the clash says both are listed', async () => {
    await settleFeed(records(), { ageHours: 5 });
    await settleFeed(feed(reissue(later)), { ageHours: 4 });
    const back = await settleFeed(feed(reissue(later), preMatch(round1, R1, (c) => { c.utcStartTime = '2026-05-21T09:30:00.000+0000'; })), { ageHours: 3 });
    expect(back.status).toBe('applied');
    expect(back.held).toEqual([]);
    expect(back.clashes).toMatchObject([{ kind: 'same_pair', otherListed: true, isNew: false }]);
    expect((await byId(R1))!).toMatchObject({ status: 'scheduled', matchDate: '2026-05-21' });
    expect((await byId(NEW))!).toMatchObject({ status: 'scheduled', matchDate: '2026-05-14' });
  });

  it('T6 a cancelled stored row leaves the round free; if its id returns as scheduled it is held as cancelled', async () => {
    await settleFeed(records(), { ageHours: 5 });
    const cancelled = { ...clone(round1), providerId: R1, status: 'CANCELLED' };
    // Same clubs and date under both ids, one of them cancelled by the provider: one game, so the new id is written.
    const o = await settleFeed(feed(cancelled, reissue()), { ageHours: 4, ack: ['CANCELLED'] });
    expect([o.held, o.clashes]).toEqual([[], []]);
    expect(await byId(NEW)).toMatchObject({ status: 'scheduled' });
    const old = (await byId(R1))!;
    expect(old.status).toBe('cancelled');
    const back = await settleFeed(feed(preMatch(round1, R1), reissue(later)));
    expect(heldCodes(back)).toEqual([[R1, 'fixture_identity_collision']]);
    expect(await byId(R1)).toEqual(old);
    await unrelatedWritten();
  });

  it('T6 a void stored row stays void when its id is listed again, and the season continues', async () => {
    await settleFeed(records(), { ageHours: 5 });
    await owner`UPDATE fixtures SET status = 'void', status_reason = 'test' WHERE source_record_id = ${R1}`;
    const old = (await byId(R1))!;
    const o = await settleFeed(feed(preMatch(round1, R1), reissue(later)));
    expect(heldCodes(o)).toEqual([[R1, 'void_row_reobserved']]);
    expect(await byId(R1)).toEqual(old);
    expect(await byId(NEW)).toMatchObject({ status: 'scheduled' });
    await unrelatedWritten();
  });

  it('a void old id listed for the same date does not keep the real game out (L-11)', async () => {
    await settleFeed(records(), { ageHours: 5 });
    await owner`UPDATE fixtures SET status = 'void', status_reason = 'test' WHERE source_record_id = ${R1}`;
    const o = await settleFeed(feed(preMatch(round1, R1), reissue()));
    expect(heldCodes(o)).toEqual([[R1, 'void_row_reobserved']]);
    expect(await byId(NEW)).toMatchObject({ status: 'scheduled' });
    expect((await byId(R1))!.status).toBe('void');
    await unrelatedWritten();
  });

  it.each([['the same date', () => {}], ['another date', later]] as const)(
    'a cancelled old id that returns with a new id on %s: the game is shown once, under the stored id (L-11)', async (_, mutate) => {
      await settleFeed(records(), { ageHours: 5 });
      await settleFeed(feed({ ...clone(round1), providerId: R1, status: 'CANCELLED' }), { ageHours: 4, ack: ['CANCELLED'] });
      expect((await byId(R1))!.status).toBe('cancelled');
      for (const order of [(x: Json[]) => x, (x: Json[]) => [...x].reverse()]) {
        const o = await settleFeed(order(feed(preMatch(round1, R1), reissue(mutate))), { mode: 'dry-run' });
        expect(o.held.map((h) => h.providerId)).toEqual([NEW]);
      }
      const o = await settleFeed(feed(preMatch(round1, R1), reissue(mutate)));
      expect(o.held.map((h) => h.providerId)).toEqual([NEW]);
      expect(o.clashes).toEqual([]);
      expect((await byId(R1))!.status).toBe('scheduled');
      expect(await byId(NEW)).toBeUndefined();
      await unrelatedWritten();
    });

  it('tells a new hold from a standing one, and keeps reporting both (L-12)', async () => {
    const news = (o: Outcome) => o.held.map((h) => [h.providerId, h.isNew]);
    await settleFeed(records(), { ageHours: 5 });
    const one = [...records(), reissue(later)];
    expect(news(await settleFeed(one, { ageHours: 4 }))).toEqual([[NEW, true]]);
    const standing = await settleFeed(one, { ageHours: 3 });
    expect(news(standing)).toEqual([[NEW, false]]);
    expect(needsAttention(standing)).toBe(true);
    expect(news(await settleFeed([...one, reissue((c) => { later(c); c.utcStartTime = '2026-05-28T09:30:00.000+0000'; }, NEW2)], { ageHours: 2 })))
      .toEqual([[NEW, false], [NEW2, true]]);
  });

  it('a held new row that is then cancelled is still only held (no stored row to change)', async () => {
    await settle(stageOf(records()));
    await settle(stageOf(feed(preMatch(round1, R1), reissue(later))));
    const o = await settle(stageOf(feed(preMatch(round1, R1), { ...reissue(later), status: 'CANCELLED' }), ['CANCELLED']));
    expect(o.status).not.toBe('refused');
    expect(heldCodes(o)).toEqual([[NEW, 'lifecycle_target_missing']]);
  });

  it('a dry run reports exactly what the apply then does, and writes nothing', async () => {
    await settleFeed(records(), { ageHours: 5 });
    const [before, batches] = [await rows(), await batchCount()];
    const next = feed(preMatch(round1, R1), reissue(later), reissue(inRound(6), NEW2));
    const dry = await settleFeed(next, { mode: 'dry-run' });
    expect([await rows(), await batchCount()]).toEqual([before, batches]);
    const applied = await settleFeed(next);
    expect(dry.status).toBe('dry_run');
    expect({ ...dry, status: 'applied', batchId: applied.batchId }).toEqual(applied);
    expect(needsAttention(dry)).toBe(true);
    // The same holds when only the review state would change.
    await purgeFixtures();
    await settleFeed(records(), { ageHours: 5 });
    const onlyHeld = [...records(), reissue(later)];
    const count = await batchCount();
    const dryHeld = await settleFeed(onlyHeld, { mode: 'dry-run' });
    expect(await batchCount()).toBe(count);
    const appliedHeld = await settleFeed(onlyHeld);
    expect(appliedHeld).toMatchObject({ status: 'no_changes', batchId: expect.any(String) });
    expect({ ...dryHeld, batchId: appliedHeld.batchId }).toEqual(appliedHeld);
  });

  it('records the review state once, keeps it for the admin diagnostics, and clears it when the hold ends', async () => {
    const { readFixtureDiagnostics, readFixtureSettleReview } = await import('@/db/queries/admin-fixtures');
    const heldLines = async () => (await readFixtureDiagnostics(SEASON)).filter((d) => d.code === 'provider_update_held');
    await settleFeed(records(), { ageHours: 5 });
    expect(await heldLines()).toEqual([]);
    const both = [...records(), reissue(later)];
    const first = await settleFeed(both, { ageHours: 4 });
    expect(first).toMatchObject({ status: 'no_changes', batchId: expect.any(String) });
    const count = await batchCount();
    const again = await settleFeed(both, { ageHours: 4 });
    expect(again.batchId).toBeNull();
    expect(needsAttention(again), 'a held row is reported on every run').toBe(true);
    expect(await batchCount()).toBe(count);
    expect((await review()).held).toMatchObject([{ providerId: NEW, stored: false }]);
    expect((await readFixtureSettleReview(SEASON))!.held).toHaveLength(1);
    const lines = await heldLines();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ severity: 'warning' });
    expect(lines[0].message).toMatch(new RegExp(`held back Round 2, .* provider match ${NEW}\\. .*still lists it.*not in the fixture list\\.$`));
    await settleFeed(records(), { ageHours: 3 });
    expect(await heldLines()).toEqual([]);
  });

  it('a snapshot older than one already settled is refused whole; the newest record stands', async () => {
    await settleFeed(records(), { ageHours: 2 });
    const [before, batches] = [await rows(), await batchCount()];
    const o = await settleFeed(feed(reissue(later)), { ageHours: 3 });
    expect(o.status).toBe('refused');
    expect(o.refusals.map((r) => r.code)).toEqual(['feed_superseded']);
    expect([await rows(), await batchCount()]).toEqual([before, batches]);
  });

  it.each(['pagination_mismatch', 'page_limit_reached', 'empty_season_feed', 'duplicate_provider_id'])('a feed with %s is refused whole', async (gap) => {
    await settleFeed(records(), { ageHours: 5 });
    const before = await rows();
    const o = await settleFeed(feed(), { gaps: [gap] });
    expect(o.status).toBe('refused');
    expect(o.refusals.map((r) => r.code)).toEqual(['feed_untrustworthy']);
    expect(await rows()).toEqual(before);
  });

  it('one provider id listed twice is refused whole, even without evidence from the caller', async () => {
    const o = await settle(stageOf([...records(), preMatch(round1, R1)]));
    expect(o.status).toBe('refused');
    expect(new Set(o.refusals.map((r) => r.code))).toEqual(new Set(['feed_untrustworthy']));
    expect(await rows()).toHaveLength(0);
  });

  it('mass disappearance is refused whole; the same number gone from a larger season is not', async () => {
    const [src] = await owner<{ id: number }[]>`SELECT id::int AS id FROM sources WHERE key = 'afl_api'`;
    const seed = (from: number, to: number) => owner`
      INSERT INTO fixtures (fixture_key, season, round_code, round_number, round_type, home_club_id, away_club_id, source_id, source_record_id)
      SELECT ${`${PREFIX}-seed-`} || n, ${SEASON}, n::text, n, 'home_and_away', ${clubIds.at(-1)!}, ${clubIds.at(-2)!}, ${src.id}, ${`${PREFIX}9`} || lpad(n::text, 3, '0')
        FROM generate_series(${from}::int, ${to}::int) n`;
    await seed(30, 39);
    const o = await settleFeed(records());
    expect(o.status).toBe('refused');
    expect(o.refusals.map((r) => r.code)).toEqual(['mass_disappearance']);
    await purgeFixtures();
    await seed(30, 38);
    expect((await settleFeed(records())).status, 'nine gone is under the floor').toBe('applied');
  });

  it('every reader copes with two scheduled rows for one pair in a round', async () => {
    const { getSeasonFixtures, getSeasonFixtureCount } = await import('@/db/queries/fixtures');
    const { readFixtureDiagnostics, readSeasonFixtures } = await import('@/db/queries/admin-fixtures');
    await settleFeed(records(), { ageHours: 5 });
    const countBefore = await getSeasonFixtureCount(SEASON);
    await settleFeed(feed(reissue(later)));
    expect(await getSeasonFixtureCount(SEASON)).toBe(countBefore + 1);
    const keys = [(await byId(R1))!.fixtureKey, (await byId(NEW))!.fixtureKey];
    const admin = (await readSeasonFixtures(SEASON)).filter((f) => keys.includes(f.fixtureKey));
    expect(admin.map((f) => [f.status, f.playedState])).toEqual([['scheduled', 'unplayed'], ['scheduled', 'unplayed']]);
    const pair = (await readFixtureDiagnostics(SEASON)).filter((d) => d.code === 'pair_twice_in_round');
    expect(pair).toHaveLength(1);
    expect([...pair[0].fixtureKeys!].sort()).toEqual([...keys].sort());
    const publicRows = JSON.stringify(await getSeasonFixtures(SEASON));
    expect(publicRows).not.toMatch(/replaced|superseded/i);
  });
});

describe('mass rules on the authentic 2027 feed (AFLDB-ISSUE-433 M-1, M-2)', () => {
  const S = 2027;
  const base = (): Json[] => clone(feed2027).map((m) => ({ ...m, providerId: `${PREFIX}27${String(m.providerId).slice(-5)}` }));
  const roundOf = (m: Json): number => m.round.roundNumber;
  const reissued = (feed: Json[], when: (m: Json) => boolean, tag: string): Json[] =>
    feed.map((m) => (when(m) ? { ...m, providerId: `${m.providerId}${tag}` } : m));
  const run = (feed: Json[], o: SettleOptions = {}) => settleFeed(feed, { season: S, ...o });
  const storedCount = async () => (await rows()).filter((r) => r.sourceRecordId.startsWith(`${PREFIX}27`)).length;
  const codes = (o: Outcome) => o.refusals.map((r) => r.code);
  const FEED = 'a'.repeat(64);
  const hours = (() => { let h = 47; return () => { h -= 0.25; return h; }; });

  it('rounds 17 to 24 reissued in one run settle, and the unchanged feed settles again with 72 old rows standing', async () => {
    expect((await run(base(), { ageHours: 9 })).status).toBe('applied');
    expect(await storedCount()).toBe(218);
    const next = reissued(base(), (m) => roundOf(m) >= 17 && roundOf(m) <= 24, '1');
    const o = await run(next, { ageHours: 8 });
    expect(o.status, JSON.stringify(o.refusals)).toBe('applied');
    expect(o.unmentionedOwnedRows).toHaveLength(72);
    expect(await storedCount()).toBe(290);
    for (const ageHours of [8, 7, 6]) expect((await run(next, { ageHours })).status).toBe('no_changes');
  });

  it('the same reissue settles although the feed is not proved complete: the new rows are held, not the season', async () => {
    await run(base(), { ageHours: 9 });
    const o = await run(reissued(base(), (m) => roundOf(m) >= 17 && roundOf(m) <= 24, '1'), { ageHours: 8, gaps: ['pagination_missing'] });
    expect(codes(o)).toEqual([]);
    expect(o.held).toHaveLength(72);
    expect(await storedCount()).toBe(218);
  });

  it('rounds 17 to 24 reissued round by round settle every time', async () => {
    const next = hours();
    let feed = base();
    await run(feed, { ageHours: next() });
    for (let r = 17; r <= 24; r += 1) {
      feed = reissued(feed, (m) => roundOf(m) === r, '1');
      const o = await run(feed, { ageHours: next() });
      expect(o.status, `round ${r}: ${JSON.stringify(o.refusals)}`).toBe('applied');
    }
    expect(await storedCount()).toBe(290);
  });

  it('a few games reissued every week, some of them twice, never refuse the season', async () => {
    const next = hours();
    let feed = base();
    await run(feed, { ageHours: next() });
    for (let week = 1; week <= 24; week += 1) {
      const ids = new Set(feed.filter((m) => roundOf(m) >= week && roundOf(m) <= week + 1 && roundOf(m) <= 24).slice(0, 4).map((m) => m.providerId));
      feed = reissued(feed, (m) => ids.has(m.providerId), '1');
      const o = await run(feed, { ageHours: next() });
      expect(codes(o), `week ${week}`).toEqual([]);
    }
    const o = await run(feed, { ageHours: next() });
    expect(o.unmentionedOwnedRows.length, 'more old rows stand than a quarter of the season').toBeGreaterThan(55);
    expect(o.status).toBe('no_changes');
  });

  it('games reissued and first seen when they are played settle: a result explains a gone game too', async () => {
    await run(base(), { ageHours: 9 });
    const before = await rows();
    // Finals without two decided clubs stay listed: such a row counts as gone whatever else the feed holds.
    const decided = new Set(before.filter((r) => r.homeClubId !== null && r.awayClubId !== null).map((r) => r.sourceRecordId));
    expect(decided.size).toBe(207);
    const next = base().map((m) => (decided.has(m.providerId) ? {
      ...m, providerId: `${m.providerId}1`, status: 'CONCLUDED',
      home: { ...m.home, score: round1.home.score }, away: { ...m.away, score: round1.away.score },
    } : m));
    const o = await run(next, { ageHours: 8 });
    expect(codes(o)).toEqual([]);
    expect(o.unmentionedOwnedRows).toHaveLength(207);
    expect(await rows()).toEqual(before);
  });

  it('a gutted or cut-off feed is still refused, also when many old rows already stand', async () => {
    await run(base(), { ageHours: 9 });
    const half = (feed: Json[]) => feed.filter((m) => roundOf(m) <= 12);
    expect(codes(await run(half(base()), { ageHours: 8 }))).toEqual(['mass_disappearance']);
    expect(codes(await run(half(base()), { ageHours: 8, gaps: ['pagination_mismatch'] }))).toEqual(['feed_untrustworthy']);
    const next = reissued(base(), (m) => roundOf(m) >= 17 && roundOf(m) <= 24, '1');
    await run(next, { ageHours: 7 });
    expect(codes(await run(half(next), { ageHours: 6 }))).toEqual(['mass_disappearance']);
    expect(codes(await run(next.filter((m) => roundOf(m) >= 17), { ageHours: 6 }))).toEqual(['mass_disappearance']);
    expect(await storedCount()).toBe(290);
  });

  it('a mass disappearance is accepted only by its exact number and feed, for one run, and is recorded', async () => {
    await run(base(), { ageHours: 9 });
    const before = await rows();
    const fewer = base().filter((m) => roundOf(m) <= 12);
    const refused = await run(fewer, { ageHours: 8, manifest: FEED });
    const gone = 218 - fewer.length;
    expect(refused.refusals[0].detail).toContain(`--acknowledge-mass-disappearance ${gone}:${FEED.slice(0, 12)}`);
    const withAck = (count: number, feed: string, o: SettleOptions = {}) =>
      run(fewer, { ageHours: 8, manifest: FEED, ...o, acknowledge: { massDisappearance: { count, feed } } });
    expect(codes(await withAck(gone - 1, FEED.slice(0, 12)))).toEqual(['acknowledgement_mismatch']);
    expect(codes(await withAck(gone, 'b'.repeat(12)))).toEqual(['acknowledgement_mismatch']);
    const o = await withAck(gone, FEED.slice(0, 12));
    expect(codes(o)).toEqual([]);
    expect(await rows(), 'no stored fixture is changed').toEqual(before);
    const [batch] = await owner<{ ack: Json }[]>`SELECT validation_result->'acknowledged' AS ack FROM import_batches WHERE id = ${o.batchId!}`;
    expect(batch.ack).toEqual({ massDisappearance: { count: gone, feed: FEED.slice(0, 12) }, manifestSha256: FEED });
    const repeat = await withAck(gone, FEED.slice(0, 12));
    expect(repeat.batchId, 'every acknowledged run leaves its own record').not.toBeNull();
    expect(repeat.batchId).not.toBe(o.batchId);
    // Not for the next run, not for a later feed, and not where nothing is gone.
    expect(codes(await run(fewer, { ageHours: 8, manifest: FEED }))).toEqual(['mass_disappearance']);
    expect(codes(await withAck(gone, FEED.slice(0, 12), { ageHours: 7, manifest: 'c'.repeat(64) }))).toEqual(['acknowledgement_mismatch']);
    expect(codes(await run(base(), { ageHours: 7, manifest: FEED, acknowledge: { massDisappearance: { count: gone, feed: FEED.slice(0, 12) } } })))
      .toEqual(['acknowledgement_mismatch']);
  });

  it('the 25% rule counts against the games of the season, not against old rows that a reissue left behind (ISSUE-433 L-19)', async () => {
    const without = (feed: Json[], n: number) => { const gone = new Set(feed.filter((m) => roundOf(m) <= 16).slice(0, n)); return feed.filter((m) => !gone.has(m)); };
    await run(base(), { ageHours: 9 });
    expect(codes(await run(without(base(), 55), { ageHours: 8, mode: 'dry-run' })), '55 of 218 is more than a quarter').toEqual(['mass_disappearance']);
    expect(codes(await run(without(base(), 54), { ageHours: 8, mode: 'dry-run' })), '54 of 218 is not').toEqual([]);
    const next = reissued(base(), (m) => roundOf(m) >= 17 && roundOf(m) <= 24, '1');
    await run(next, { ageHours: 7 });
    expect(await storedCount()).toBe(290);
    const refused = await run(without(next, 55), { ageHours: 6, mode: 'dry-run' });
    expect(codes(refused)).toEqual(['mass_disappearance']);
    expect(refused.refusals[0].detail).toMatch(/^55 of 218 /);
    expect(codes(await run(without(next, 54), { ageHours: 6, mode: 'dry-run' }))).toEqual([]);
  });

  it('two ids that exchange their games are held; three ids that name other clubs refuse the season until acknowledged', async () => {
    await run(base(), { ageHours: 9 });
    const before = await rows();
    /** Each of the first `n` round 1 records takes the next one's teams, as a renumbering would. */
    const rotated = (n: number) => {
      const feed = base();
      const first = feed.filter((m) => roundOf(m) === 1).slice(0, n);
      const teams = first.map((m) => [m.home, m.away]);
      first.forEach((m, i) => { [m.home, m.away] = teams[(i + 1) % n]; });
      return feed;
    };
    const two = await run(rotated(2), { ageHours: 8 });
    expect(codes(two)).toEqual([]);
    expect(two.held.map((h) => h.reasons.map((r) => r.code))).toEqual([['club_identity_changed'], ['club_identity_changed']]);
    const three = await run(rotated(3), { ageHours: 7, manifest: FEED });
    expect(codes(three)).toEqual(['mass_club_change']);
    expect(three.refusals[0].detail).toContain(`--acknowledge-mass-club-change 3:${FEED.slice(0, 12)}`);
    const o = await run(rotated(3), { ageHours: 7, manifest: FEED, acknowledge: { massClubChange: { count: 3, feed: FEED.slice(0, 12) } } });
    expect(codes(o)).toEqual([]);
    expect(o.held).toHaveLength(3);
    expect(await rows()).toEqual(before);
    // A whole round with reversed sides is nine held rows, not a renumbering.
    const reversed = base().map((m) => (roundOf(m) === 1 ? { ...m, home: m.away, away: m.home } : m));
    const sides = await run(reversed, { ageHours: 6 });
    expect(codes(sides)).toEqual([]);
    expect(sides.held).toHaveLength(9);
  });
});

describe('an operator accepts reversed home and away clubs for one game (AFLDB-ISSUE-437)', () => {
  const FEED = 'd'.repeat(64);
  const prefix = FEED.slice(0, 12);
  const swapped = (r: Json): Json => ({ ...r, home: r.away, away: r.home });
  const at = (date: string) => (r: Json): Json => ({ ...r, utcStartTime: `${date}T09:30:00.000+0000` });
  /** The three records with R1 replaced. */
  const withR1 = (change: (r: Json) => Json): Json[] => records().map((r) => (r.providerId === R1 ? change(r) : r));
  const reversedFeed = () => withR1((r) => at('2026-05-14')(swapped(r)));
  const accept = (feed: Json[], id = R1, o: SettleOptions = {}) =>
    settleFeed(feed, { manifest: FEED, ...o, acknowledge: { reversedSides: { providerId: id, feed: (o.manifest ?? FEED).slice(0, 12) } } });
  const codes = (o: Outcome) => o.refusals.map((r) => r.code);
  const others = async (id = R1) => (await rows()).filter((r) => r.sourceRecordId !== id);
  const batchOf = async (id: string) => (await owner<{ v: Json }[]>`SELECT validation_result AS v FROM import_batches WHERE id = ${id}`)[0].v;
  const clubsOf = (r: Json) => [r.home, r.away].map((s) => clubIds[teamIds.indexOf(s.team.providerId)]);
  async function withResult(facts: { round: string; date: string; providerId?: string; season?: number }, body: () => Promise<void>): Promise<void> {
    const [home, away] = clubsOf(round1);
    const type = facts.round === 'GF' ? 'grand_final' : 'home_and_away';
    await owner`
      INSERT INTO matches (match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw, home_club_id, away_club_id,
                           home_score, away_score, result, winner_club_id, margin, attendance_status, source_id, source_record_id)
      VALUES (${`${MARKER}-437`}, ${facts.season ?? SEASON}, ${facts.round}, ${facts.round === 'GF' ? null : Number(facts.round)}, ${type}::round_type, ${facts.round === 'GF'},
              ${facts.date}, ${`${MARKER} Venue`}, ${home}, ${away}, 80, 70, 'home_win'::match_result, ${home}, 10, 'not_collected'::coverage_status,
              ${facts.providerId === undefined ? null : owner`(SELECT id FROM sources WHERE key = 'afl_api')`}, ${facts.providerId ?? null})`;
    try { await body(); } finally { await owner`DELETE FROM matches WHERE match_key = ${`${MARKER}-437`}`; }
  }

  it('rewrites that one stored game from the feed, records old and new values, and touches no other row', async () => {
    await settleFeed(records(), { ageHours: 5 });
    await owner`UPDATE fixtures SET venue_id = NULL, venue_raw = NULL WHERE source_record_id = ${R1}`;
    const [old, rest, batches] = [(await byId(R1))!, await others(), await batchCount()];
    const without = await settleFeed(reversedFeed(), { manifest: FEED, ageHours: 4, mode: 'dry-run' });
    expect(heldCodes(without)).toEqual([[R1, 'club_identity_changed']]);
    expect(without.held[0].reasons[0].detail).toContain(`--accept-reversed-sides ${R1}:${prefix}.`);

    const dry = await accept(reversedFeed(), R1, { mode: 'dry-run', ageHours: 4 });
    expect([await byId(R1), await batchCount()]).toEqual([old, batches]);
    const o = await accept(reversedFeed(), R1, { ageHours: 4 });
    expect({ ...dry, status: 'applied', batchId: o.batchId }).toEqual(o);
    expect([o.status, o.held, o.clashes]).toEqual(['applied', [], []]);
    const now = (await byId(R1))!;
    expect(now).toMatchObject({
      fixtureKey: old.fixtureKey, homeClubId: old.awayClubId, awayClubId: old.homeClubId, roundCode: old.roundCode,
      matchDate: '2026-05-14', venueRaw: `${MARKER} Venue`, status: 'scheduled', batchId: o.batchId,
    });
    expect(await others(), 'no other row changes').toEqual(rest);
    expect(o.actions.filter((a) => a.kind !== 'unchanged').map((a) => [a.providerId, a.kind])).toEqual([[R1, 'sides_reversed']]);
    expect(o.acceptedReversal).toMatchObject({
      providerId: R1, result: 'updated',
      changes: { home_club_id: [old.homeClubId, old.awayClubId], away_club_id: [old.awayClubId, old.homeClubId], match_date: [old.matchDate, '2026-05-14'] },
    });
    const recorded = await batchOf(o.batchId!);
    expect(recorded.acknowledged).toEqual({ reversedSides: { providerId: R1, feed: prefix }, manifestSha256: FEED });
    expect(recorded.acceptedReversal).toEqual(clone(o.acceptedReversal));
    expect(recorded.fixtureReview.held).toEqual([]);
  });

  it('afterwards normal settles update the game with no flag, and a repeat writes nothing', async () => {
    await settleFeed(records(), { ageHours: 9 });
    await accept(reversedFeed(), R1, { ageHours: 8 });
    const [stored, batches] = [await rows(), await batchCount()];
    expect(await settleFeed(reversedFeed(), { manifest: FEED, ageHours: 8 })).toMatchObject({ status: 'no_changes', batchId: null, held: [] });
    const again = await accept(reversedFeed(), R1, { ageHours: 8 });
    expect(codes(again)).toEqual(['reversed_sides_not_accepted']);
    expect(again.refusals[0].detail).toMatch(/already has the home and away clubs/);
    expect([await rows(), await batchCount()]).toEqual([stored, batches]);

    expect((await settleFeed(withR1((r) => at('2026-05-21')(swapped(r))), { ageHours: 7 })).held).toEqual([]);
    expect((await byId(R1))!.matchDate).toBe('2026-05-21');
    const off = await settleFeed(withR1((r) => ({ ...swapped(r), status: 'CANCELLED' })), { ageHours: 6, ack: ['CANCELLED'] });
    expect(off.held).toEqual([]);
    expect((await byId(R1))!.status, 'a later cancellation arrives').toBe('cancelled');
  });

  it('an older feed never undoes it, and a genuine swap back needs its own acceptance', async () => {
    await settleFeed(records(), { ageHours: 9 });
    await accept(reversedFeed(), R1, { ageHours: 5 });
    const stored = await rows();
    const oldFeed = 'e'.repeat(64);
    expect(codes(await settleFeed(records(), { ageHours: 6, manifest: oldFeed }))).toEqual(['feed_superseded']);
    expect(codes(await accept(records(), R1, { ageHours: 6, manifest: oldFeed }))).toEqual(['feed_superseded']);
    // The same feed without its date proves nothing and changes nothing either.
    expect(heldCodes(await settle(stageOf(records())))).toEqual([[R1, 'club_identity_changed']]);
    expect(await rows()).toEqual(stored);
    const back = 'f'.repeat(64);
    expect(heldCodes(await settleFeed(records(), { ageHours: 4, manifest: back }))).toEqual([[R1, 'club_identity_changed']]);
    expect(await rows()).toEqual(stored);
    const wrong = await settleFeed(records(), { ageHours: 4, manifest: back, acknowledge: { reversedSides: { providerId: R1, feed: prefix } } });
    expect(codes(wrong), 'the first acceptance is not good for a second swap').toEqual(['reversed_sides_not_accepted']);
    expect(await rows()).toEqual(stored);
    expect((await accept(records(), R1, { ageHours: 4, manifest: back })).status).toBe('applied');
    expect((await byId(R1))!.homeClubId).toBe(clubsOf(round1)[0]);
  });

  it.each<[string, () => Json[], RegExp, string?, SettleOptions?]>([
    ['an id that AFLDB does not hold', () => [...reversedFeed(), preMatch(round1, 'CD_MV2FX0777')], /no AFL API fixture with this id/, 'CD_MV2FX0777'],
    ['an id that the feed does not list', () => records().filter((r) => r.providerId !== R1), /does not list it/],
    ['an id that is not reversed', () => withR1(at('2026-05-14')), /already has the home and away clubs/],
    ['one other club', () => withR1((r) => ({ ...swapped(r), home: preMatch(round2, R2).home })), /another club/],
    ['two other clubs', () => withR1((r) => ({ ...r, home: preMatch(round2, R2).away, away: preMatch(round2, R2).home })), /another club/],
    ['a game that was played', () => withR1((r) => ({ ...swapped(r), status: 'CONCLUDED', home: clone(round1).away, away: clone(round1).home })), /under way or played/],
    ['a feed that is not proved complete', reversedFeed, /not proved complete/, R1, { gaps: ['pagination_missing'] }],
  ])('refuses %s by name, and then writes nothing at all', async (_, feed, why, id = R1, options = {}) => {
    await settleFeed(records(), { ageHours: 50 });
    const [stored, batches] = [await rows(), await batchCount()];
    const next = feed().map((r) => (r.providerId === R2 ? at('2026-05-15')(r) : r));
    for (const order of [next, [...next].reverse()]) {
      const o = await accept(order, id, options);
      expect(codes(o), JSON.stringify(o.refusals)).toEqual(['reversed_sides_not_accepted']);
      expect(o.refusals[0].detail).toContain(`--accept-reversed-sides ${id}: `);
      expect(o.refusals[0].detail).toMatch(why);
      expect([await rows(), await batchCount()]).toEqual([stored, batches]);
    }
  });

  it('refuses a feed older than 48 hours and a value for another feed', async () => {
    await settleFeed(records(), { ageHours: 60 });
    const stored = await rows();
    const stale = await accept(reversedFeed(), R1, { ageHours: 49 });
    expect(stale.refusals.map((r) => r.detail).join()).toMatch(/more than 48 hours ago/);
    const other = await settleFeed(reversedFeed(), { manifest: FEED, acknowledge: { reversedSides: { providerId: R1, feed: 'a'.repeat(12) } } });
    expect(other.refusals.map((r) => r.detail).join()).toMatch(/names feed a{12}; this feed is d{12}/);
    expect(await rows()).toEqual(stored);
    // The held row does not offer a value that this snapshot could not use.
    const held = await settleFeed(reversedFeed(), { manifest: FEED, ageHours: 49, mode: 'dry-run' });
    expect(held.held[0].reasons[0].detail).toMatch(/This snapshot cannot be used for that\.$/);
  });

  it('a void row stays as stored; a cancelled row that the feed lists again is reinstated with its new sides', async () => {
    await settleFeed(records(), { ageHours: 9 });
    await owner`UPDATE fixtures SET status = 'void', status_reason = 'test' WHERE source_record_id = ${R1}`;
    const stored = await rows();
    const o = await accept(reversedFeed(), R1, { ageHours: 8 });
    expect(o.refusals[0].detail).toMatch(/is void/);
    expect((await settleFeed(reversedFeed(), { ageHours: 8, mode: 'dry-run' })).held[0].reasons[0].detail).not.toContain('--accept-reversed-sides');
    expect(await rows()).toEqual(stored);
    await owner`UPDATE fixtures SET status = 'cancelled', status_reason = 'test' WHERE source_record_id = ${R1}`;
    const back = await accept(reversedFeed(), R1, { ageHours: 8 });
    expect(back.actions.find((a) => a.providerId === R1)!.kind).toBe('reinstated');
    expect(await byId(R1)).toMatchObject({ status: 'scheduled', homeClubId: clubsOf(round1)[1], awayClubId: clubsOf(round1)[0] });
  });

  it('a confirmed game that the feed lists as unconfirmed is refused; an unconfirmed one is confirmed and reversed in one run', async () => {
    const unconfirmed = (r: Json): Json => ({ ...r, status: 'PLACEHOLDER' });
    await settleFeed(records(), { ageHours: 9 });
    const stored = await rows();
    expect((await accept(withR1((r) => unconfirmed(swapped(r))), R1, { ageHours: 8 })).refusals[0].detail).toMatch(/never goes back/);
    expect(await rows()).toEqual(stored);
    await purgeFixtures();
    await settleFeed(withR1(unconfirmed), { ageHours: 9 });
    expect(await byId(R1)).toMatchObject({ confirmation: 'unconfirmed', matchDate: null });
    const o = await accept(reversedFeed(), R1, { ageHours: 8 });
    expect(o.actions.find((a) => a.providerId === R1)!.kind).toBe('confirmed');
    expect(await byId(R1)).toMatchObject({ confirmation: 'confirmed', matchDate: '2026-05-14', homeClubId: clubsOf(round1)[1] });
  });

  it('a fixture with a result that is or could be this game stays as stored, and so does the result', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const stored = await rows();
    const own = (await byId(R1))!;
    for (const facts of [
      { round: '20', date: '2026-08-01', providerId: R1 }, { round: own.roundCode, date: '2026-08-01' },
      { round: '20', date: own.matchDate! }, { round: '20', date: '2026-05-14' },
    ]) {
      await withResult(facts, async () => {
        const result = async () => (await owner`SELECT * FROM matches WHERE match_key = ${`${MARKER}-437`}`)[0];
        const before = await result();
        const o = await accept(reversedFeed(), R1, { ageHours: 8 });
        expect(codes(o), JSON.stringify(facts)).toEqual(['reversed_sides_not_accepted']);
        expect(o.refusals[0].detail).toMatch(/holds a result/);
        expect([await rows(), await result()]).toEqual([stored, before]);
      });
    }
    // Another meeting of the same clubs, in another round and on another date, does not stand in the way.
    await withResult({ round: '20', date: '2026-08-01' }, async () => {
      expect((await accept(reversedFeed(), R1, { ageHours: 8 })).status).toBe('applied');
    });
  });

  it('a reversed game that also moves round is checked in its stored and its new round, in its own season only (rev-437 L-1)', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const stored = await rows();
    const own = (await byId(R1))!;
    const next = clone(feed2026.find((m) => m.round?.roundNumber === 6)!.round);
    const moved = () => withR1((r) => ({ ...at('2026-06-14')(swapped(r)), round: next }));
    const newRound = stageOf(moved()).scheduled.find((p) => p.identity.sourceRecordId === R1)!.round.roundCode;
    expect(newRound).not.toBe(own.roundCode);
    // The result is on neither the stored nor the new date, so only its round can stop the acceptance.
    for (const round of [own.roundCode, newRound]) {
      await withResult({ round, date: '2026-08-01' }, async () => {
        const o = await accept(moved(), R1, { ageHours: 8 });
        expect(codes(o), `a result in round ${round}`).toEqual(['reversed_sides_not_accepted']);
        expect(o.refusals[0].detail).toMatch(/holds a result/);
        expect(await rows()).toEqual(stored);
      });
    }
    // The same clubs in the same round of another season are another game.
    await withResult({ round: newRound, date: '2025-08-01', season: SEASON - 1 }, async () => {
      expect((await accept(moved(), R1, { ageHours: 8 })).status).toBe('applied');
    });
    expect(await byId(R1)).toMatchObject({ roundCode: newRound, matchDate: '2026-06-14', homeClubId: own.awayClubId, awayClubId: own.homeClubId });
  });

  it('accepts a reversed postponement and a reversed cancellation with their own lifecycle rules', async () => {
    for (const [status, after] of [['POSTPONED', { status: 'scheduled', matchDate: null }], ['CANCELLED', { status: 'cancelled' }]] as const) {
      await purgeFixtures();
      await settleFeed(records(), { ageHours: 9 });
      const old = (await byId(R1))!;
      const o = await accept(withR1((r) => ({ ...swapped(r), status })), R1, { ageHours: 8, ack: [status] });
      expect([o.status, o.held]).toEqual(['applied', []]);
      expect(await byId(R1)).toMatchObject({ ...after, homeClubId: old.awayClubId, awayClubId: old.homeClubId, venueRaw: old.venueRaw });
    }
  });

  it('is held, not forced, when its new place collides with a listed game; the rest of the season is written', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const old = (await byId(R1))!;
    // R1 is reversed and moves into the round and onto the date of a second game of the same clubs.
    const NEW = 'CD_MV2FX0437';
    const six = clone(feed2026.find((m) => m.round?.roundNumber === 6)!.round);
    const second = () => preMatch(round1, NEW, (c) => { c.round = clone(six); c.utcStartTime = '2026-06-14T09:30:00.000+0000'; });
    await settleFeed([...records(), second()], { ageHours: 8 });
    for (const date of ['2026-06-14', '2026-06-15']) {
      const next = [...withR1((r) => ({ ...at(date)(swapped(r)), round: clone(six) })).map((r) => (r.providerId === R2 ? at('2026-05-15')(r) : r)), second()];
      for (const order of [next, [...next].reverse()]) {
        const o = await accept(order, R1, { ageHours: 7 });
        expect(codes(o)).toEqual([]);
        expect(o.held.map((h) => h.providerId)).toEqual([R1]);
        expect(o.held[0].reasons.map((r) => r.code)).not.toContain('club_identity_changed');
        expect(o.acceptedReversal).toMatchObject({ providerId: R1, result: 'held', changes: {} });
        expect(needsAttention(o)).toBe(true);
        expect(await byId(R1)).toEqual(old);
        expect((await byId(R2))!.matchDate).toBe('2026-05-15');
      }
    }
  });

  it('two reversed games are accepted one run at a time, in either order, with the same result', async () => {
    const both = () => reversedFeed().map((r) => (r.providerId === R2 ? swapped(r) : r));
    const ends: Partial<Row>[][] = [];
    for (const order of [[R1, R2], [R2, R1]]) {
      await purgeFixtures();
      await settleFeed(records(), { ageHours: 9 });
      const first = await accept(both(), order[0], { ageHours: 8 });
      expect(heldCodes(first)).toEqual([[order[1], 'club_identity_changed']]);
      expect((await accept(both(), order[1], { ageHours: 8 })).held).toEqual([]);
      ends.push((await rows()).map((r) => ({ ...r, fixtureKey: '', batchId: '' })));
    }
    expect(ends[0]).toEqual(ends[1]);
  });

  it('the administrator sees the flag in the held-update warning, and no public reader carries it', async () => {
    const { readFixtureDiagnostics } = await import('@/db/queries/admin-fixtures');
    const { getSeasonFixtures } = await import('@/db/queries/fixtures');
    await settleFeed(records(), { ageHours: 9 });
    await settleFeed(reversedFeed(), { manifest: FEED, ageHours: 8 });
    const warnings = async () => (await readFixtureDiagnostics(SEASON)).filter((d) => d.code === 'provider_update_held');
    expect((await warnings()).map((d) => d.message).join()).toContain(`--accept-reversed-sides ${R1}:${prefix}`);
    const words = /accept-reversed|reversed_sides|sides_reversed|acknowledg/i;
    expect(JSON.stringify(await getSeasonFixtures(SEASON))).not.toMatch(words);
    await accept(reversedFeed(), R1, { ageHours: 8 });
    expect(await warnings()).toEqual([]);
    expect(JSON.stringify(await getSeasonFixtures(SEASON))).not.toMatch(words);
  });

  it('generated 2027 seasons: each acceptance changes exactly its own game, whatever else the feed changes', async () => {
    for (const seed of [3, 7]) {
      let s = seed * 7919;
      const random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
      await purgeFixtures();
      let feed: Json[] = clone(feed2027).map((m) => ({ ...m, providerId: `${PREFIX}27${String(m.providerId).slice(-5)}` }));
      const run = (o: SettleOptions) => settleFeed(feed, { season: 2027, ...o });
      let age = 47;
      await run({ ageHours: age });
      const decided = (await rows()).filter((r) => r.homeClubId !== null && r.awayClubId !== null).map((r) => r.sourceRecordId);
      const pending = [...new Set(Array.from({ length: 6 }, () => decided[Math.floor(random() * decided.length)]))];
      feed = feed.map((m) => (pending.includes(m.providerId) ? swapped(m) : m));
      while (pending.length > 0) {
        age -= 1;
        const manifest = String(age).padStart(2, '0').repeat(32);
        // Another listed, unreversed game gets a new start in the same feed: it must be written too.
        const free = decided.filter((id) => !pending.includes(id));
        const moved = free[Math.floor(random() * free.length)];
        feed = feed.map((m) => (m.providerId === moved ? { ...m, utcStartTime: m.utcStartTime.replace(/T\d{2}/, `T0${1 + Math.floor(random() * 8)}`) } : m));
        const plain = await run({ ageHours: age, manifest });
        expect(plain.held.map((h) => h.providerId).sort(), 'without the flag every reversed game is held').toEqual([...pending].sort());
        const before = await rows();
        const id = pending.splice(Math.floor(random() * pending.length), 1)[0];
        const o = await run({ ageHours: age, manifest, acknowledge: { reversedSides: { providerId: id, feed: manifest.slice(0, 12) } } });
        expect([o.refusals, o.held.map((h) => h.providerId).sort()], `seed ${seed} ${id}`).toEqual([[], [...pending].sort()]);
        const after = await rows();
        expect(after.filter((r) => r.sourceRecordId !== id)).toEqual(before.filter((r) => r.sourceRecordId !== id));
        const [was, is] = [before, after].map((list) => list.find((r) => r.sourceRecordId === id)!);
        expect([is.homeClubId, is.awayClubId, is.fixtureKey]).toEqual([was.awayClubId, was.homeClubId, was.fixtureKey]);
      }
      expect(await run({ ageHours: age })).toMatchObject({ status: 'no_changes', held: [], clashes: [] });
    }
  }, 180_000);
});

describe('a fault of one game holds one fixture, not the season (AFLDB-ISSUE-433 L-14; owner 27 Dec 2026)', () => {
  const NEW = 'CD_MV2FX0061';
  const NEW2 = 'CD_MV2FX0062';
  const VENUE = 'CD_V_UNKNOWN';
  const unmapped = (r: Json): Json => ({ ...r, venue: { ...r.venue, providerId: VENUE, name: 'New Park' } });
  /** The venue block that the authentic 2027 feed sends for a venue it has not decided. */
  const toBeConfirmed = (r: Json): Json => ({ ...r, venue: clone(feed2027.find((m) => m.venue.name === 'To Be Confirmed')!.venue) });
  const noStart = (r: Json): Json => { const { utcStartTime: _, ...rest } = r; return rest; };
  const inStatus = (status: string) => (r: Json): Json => ({ ...r, status });
  const on = (date: string) => (r: Json): Json => ({ ...r, utcStartTime: `${date}T09:30:00.000+0000` });
  /** R1 changed by `change` (and moved to 14 May), R2 moved to 15 May, the Grand Final as it was, and more games. */
  const mixed = (change: (r: Json) => Json, ...more: Json[]): Json[] => [
    ...records().map((r) => (r.providerId === R1 ? change(on('2026-05-14')(r)) : r.providerId === R2 ? on('2026-05-15')(r) : r)), ...more,
  ];
  const inRound = (n: number, id: string, base = round1): Json => preMatch(base, id, (c) => { c.round = clone(feed2026.find((m) => m.round?.roundNumber === n)!.round); });
  /** The same identities once the venue is mapped. */
  const mapped: AflApiFixtureContractContext = {
    registry, identities: { ...identities, venues: new Map([...identities.venues, [VENUE, { ...[...identities.venues.values()][0], legacyName: VENUE_LEGACY }]]) },
  };
  const others = async () => (await rows()).filter((r) => r.sourceRecordId !== R1);
  const batch = async (id: string) => (await owner<{ status: string; read: number; rejected: number; v: Json }[]>`
    SELECT status::text, records_read::int AS read, records_rejected::int AS rejected, validation_result AS v FROM import_batches WHERE id = ${id}`)[0];
  /** Row count and content hash of every public table that a fixture settle must never touch. */
  async function untouchedTables(): Promise<Record<string, string>> {
    const tables = await owner<{ name: string }[]>`
      SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname NOT IN ('fixtures', 'import_batches') ORDER BY 1`;
    expect(tables.map((t) => t.name)).toEqual(expect.arrayContaining(['matches', 'player_match_stats', 'data_issues', 'venues', 'clubs']));
    const out: Record<string, string> = {};
    for (const { name } of tables) {
      const [d] = await owner<{ d: string }[]>`SELECT count(*) || ':' || coalesce(sum(hashtextextended(t::text, 0)), 0) AS d FROM ${owner(name)} t`;
      out[name] = d.d;
    }
    return out;
  }

  it.each<[string, (r: Json) => Json, string, RegExp, string[]?, AflApiFixtureContractContext?]>([
    ['a provider venue that is not mapped', unmapped, 'venue_unresolved', /"CD_V_UNKNOWN" \("New Park"\) is not mapped.*afl-api-identities\.json/, [], mapped],
    ['a status that needs an operator', inStatus('POSTPONED'), 'status_unknown', /"POSTPONED".*--acknowledge-unobserved-status POSTPONED\.$/, ['POSTPONED']],
    ['a status never seen', inStatus('TIME_TBC'), 'status_unknown', /"TIME_TBC" is not known and is never guessed/],
    ['a confirmed game whose venue is "To Be Confirmed"', toBeConfirmed, 'venue_to_be_confirmed', /its venue is still "To Be Confirmed" \("CD_V2385"\)\. No venue is guessed/],
    ['a record without a start', noStart, 'record_malformed', /cannot be used: utcStartTime is missing/],
    ['a score before the game', (r) => ({ ...r, home: { ...r.home, score: { totalScore: 3 } } }), 'record_malformed', /carries a score block/],
  ])('%s: its stored fixture stands, the rest settles, and it is reported until it is resolved', async (_, change, code, why, ack, using) => {
    const { readFixtureDiagnostics } = await import('@/db/queries/admin-fixtures');
    const { getSeasonFixtures } = await import('@/db/queries/fixtures');
    const warnings = async () => (await readFixtureDiagnostics(SEASON)).filter((d) => d.code === 'provider_update_held').map((d) => d.message);
    await settleFeed(records(), { ageHours: 9 });
    const old = (await byId(R1))!;
    const tables = await untouchedTables();
    const feed = mixed(change, inRound(6, NEW));

    const dry = await settleFeed(feed, { ageHours: 8, mode: 'dry-run' });
    expect(await rows()).toHaveLength(3);
    const o = await settleFeed(feed, { ageHours: 8 });
    expect({ ...dry, status: 'applied', batchId: o.batchId }).toEqual(o);
    expect(o.status, JSON.stringify(o.refusals)).toBe('applied');
    expect(needsAttention(o)).toBe(true);
    expect(heldCodes(o)).toEqual([[R1, code]]);
    expect(o.held[0]).toMatchObject({ stored: true, isNew: true });
    expect(o.held[0].fixture).toMatch(/^Round 2, v2-fx-it Club \d+ v v2-fx-it Club \d+ /);
    expect(o.held[0].reasons[0].detail).toMatch(why);
    expect(o.unmentionedOwnedRows, 'a held game is listed, not gone').toEqual([]);
    expect(await byId(R1), 'the stored fixture is untouched').toEqual(old);
    expect((await byId(R2))!.matchDate).toBe('2026-05-15');
    expect(await byId(NEW)).toMatchObject({ status: 'scheduled', roundCode: '7' });

    // The import record says that it is incomplete, and keeps the value as sent.
    expect(await batch(o.batchId!)).toMatchObject({ status: 'completed', read: 4, rejected: 1, v: { fixtureReview: { held: [{ providerId: R1, stored: true }] } } });
    expect(await warnings()).toEqual([expect.stringMatching(/The stored fixture is unchanged and may be out of date\.$/)]);
    expect((await warnings())[0]).toMatch(why.source.endsWith('$') ? new RegExp(why.source.slice(0, -1)) : why);
    // Public pages: the stored fixture as before, and no word of the hold.
    expect(JSON.stringify(await getSeasonFixtures(SEASON))).not.toMatch(/CD_V_UNKNOWN|New Park|TIME_TBC|acknowledge/);
    expect(await untouchedTables(), 'no result, statistic, issue or reference row changes').toEqual(tables);

    // The same snapshot again: no write, still reported, no longer new.
    const [stored, batches] = [await rows(), await batchCount()];
    const again = await settleFeed(feed, { ageHours: 8 });
    expect(again).toMatchObject({ status: 'no_changes', batchId: null, held: [{ providerId: R1, isNew: false }] });
    expect(needsAttention(again)).toBe(true);
    expect([await rows(), await batchCount()]).toEqual([stored, batches]);

    // Recovery on the same snapshot, once the value is mapped or acknowledged; without either, once the provider lists a known one.
    const recovered = ack === undefined ? await settleFeed(mixed((r) => r, inRound(6, NEW)), { ageHours: 7 })
      : await settleFeed(feed, { ageHours: 8, ack }, using);
    expect([recovered.status, recovered.held]).toEqual(['applied', []]);
    expect(await others()).toEqual(stored.filter((r) => r.sourceRecordId !== R1));
    const now = (await byId(R1))!;
    expect([now.fixtureKey, now.status, now.matchDate]).toEqual([old.fixtureKey, 'scheduled', ack?.length === 1 ? null : '2026-05-14']);
    expect(await warnings()).toEqual([]);
    expect(await untouchedTables()).toEqual(tables);
  }, 240_000);

  it('a mapped venue that this database does not hold is held the same way, and settles once the row exists', async () => {
    const nowhere: AflApiFixtureContractContext = {
      registry, identities: { ...mapped.identities, venues: new Map([...mapped.identities.venues, [VENUE, { ...mapped.identities.venues.get(VENUE)!, legacyName: `${MARKER}-nowhere` }]]) },
    };
    await settleFeed(records(), { ageHours: 9 });
    const old = (await byId(R1))!;
    const o = await settleFeed(mixed(unmapped), { ageHours: 8 }, nowhere);
    expect(o.status, JSON.stringify(o.refusals)).toBe('applied');
    expect(heldCodes(o)).toEqual([[R1, 'venue_unresolved']]);
    expect(o.held[0].reasons[0].detail).toMatch(/venues\.legacy_name has no row for "v2-fx-it-nowhere" \(provider venue "CD_V_UNKNOWN"\)/);
    expect(await byId(R1)).toEqual(old);
    expect((await owner<{ n: number }[]>`SELECT count(*)::int AS n FROM venues WHERE legacy_name = ${`${MARKER}-nowhere`}`)[0].n, 'no venue is created').toBe(0);
    expect((await settleFeed(mixed(unmapped), { ageHours: 8 }, mapped)).held).toEqual([]);
    expect((await byId(R1))!.matchDate).toBe('2026-05-14');
  });

  it('a game first seen with an unknown value is not stored, and is created once the value is known', async () => {
    const more = [on('2026-06-04')(inRound(6, NEW)), on('2026-06-11')(inRound(7, NEW2))];
    const first = await settleFeed([...records(), unmapped(more[0]), inStatus('TIME_TBC')(more[1])], { ageHours: 9 });
    expect(first.status).toBe('applied');
    expect(first.held.map((h) => [h.providerId, h.stored])).toEqual([[NEW, false], [NEW2, false]]);
    expect((await rows()).map((r) => r.sourceRecordId)).toEqual([R1, R2, GF]);
    const next = await settleFeed([...records(), ...more], { ageHours: 8 });
    expect(next.actions.filter((a) => a.kind === 'created').map((a) => a.providerId)).toEqual([NEW, NEW2]);
    expect(next.held).toEqual([]);
  });

  it('a held game keeps its place: a new id for the same game waits, whatever the feed order', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const old = (await byId(R1))!;
    for (const change of [unmapped, inStatus('POSTPONED'), inStatus('CANCELLED'), toBeConfirmed, noStart]) {
      for (const order of [(x: Json[]) => x, (x: Json[]) => [...x].reverse()]) {
        const o = await settleFeed(order(mixed(change, preMatch(round1, NEW, (c) => { c.utcStartTime = '2026-05-20T09:30:00.000+0000'; }))), { ageHours: 8, mode: 'dry-run' });
        expect(o.status, JSON.stringify(o.refusals)).toBe('dry_run');
        expect(heldCodes(o).map(([id]) => id)).toEqual([R1, NEW]);
        expect(heldCodes(o)[1]).toEqual([NEW, 'fixture_identity_collision']);
        expect(o.clashes).toEqual([]);
      }
    }
    expect(await byId(R1)).toEqual(old);
  });

  it('an unstored held game still counts in its round: a new game that shares a club waits, a stored one keeps its updates', async () => {
    // R1 is not stored. The feed puts it in round 2 at an unknown venue, and NEW in the same round with one of its clubs.
    const shared = preMatch(round2, NEW, (c) => { c.round = clone(round1.round); c.home = clone(round1.home); delete c.home.score; });
    const o = await settleFeed(mixed(unmapped, shared), { ageHours: 9 });
    expect(heldCodes(o)).toEqual([[R1, 'venue_unresolved'], [NEW, 'club_already_scheduled']]);
    expect(o.held[1].reasons.map((r) => r.detail)).toEqual([expect.stringMatching(/This feed also puts afl_api:CD_MV2FX0001 in round 2 with one of these clubs.*unknown venue/)]);
    expect((await rows()).map((r) => r.sourceRecordId)).toEqual([R2, GF]);
    // Stored first, NEW holds the place itself: it is updated, and the unknown game waits for its own reason only.
    await settleFeed([...records().filter((r) => r.providerId !== R1), shared], { ageHours: 8 });
    const later = await settleFeed(mixed(unmapped, on('2026-05-21')(shared)), { ageHours: 7 });
    expect(heldCodes(later)).toEqual([[R1, 'venue_unresolved']]);
    expect((await byId(NEW))!.matchDate).toBe('2026-05-21');
  });

  it('a held game that the feed moves to another round keeps both places until it is resolved', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const old = (await byId(R1))!;
    const moved = unmapped(inRound(6, R1));
    const rest = records().filter((r) => r.providerId !== R1);
    // NEW wants the stored place, NEW2 the new one; neither may double-book a club.
    const o = await settleFeed([...rest, moved, on('2026-05-20')(preMatch(round1, NEW)), on('2026-06-20')(inRound(6, NEW2))], { ageHours: 8 });
    expect(heldCodes(o)).toEqual([[R1, 'venue_unresolved'], [NEW, 'fixture_identity_collision'], [NEW2, 'fixture_identity_collision']]);
    expect(o.held[0].fixture).toMatch(/^Round 7, /);
    expect(await byId(R1)).toEqual(old);
  });

  it('a cancelled stored game with an unknown value shows no game, so it does not keep the real one out', async () => {
    await settleFeed(records(), { ageHours: 9 });
    await settleFeed(records().map((r) => (r.providerId === R1 ? inStatus('CANCELLED')(r) : r)), { ageHours: 8, ack: ['CANCELLED'] });
    const old = (await byId(R1))!;
    expect(old.status).toBe('cancelled');
    const o = await settleFeed(mixed(unmapped, on('2026-05-20')(preMatch(round1, NEW))), { ageHours: 7 });
    expect(heldCodes(o)).toEqual([[R1, 'venue_unresolved']]);
    expect(await byId(R1)).toEqual(old);
    expect(await byId(NEW)).toMatchObject({ status: 'scheduled', roundCode: '2' });
    // Nor in the round to which the feed moves it.
    const moved = [...records().filter((r) => r.providerId !== R1), on('2026-05-20')(preMatch(round1, NEW)), unmapped(inRound(6, R1)), on('2026-06-20')(inRound(6, NEW2))];
    const next = await settleFeed(moved, { ageHours: 6 });
    expect(heldCodes(next)).toEqual([[R1, 'venue_unresolved']]);
    expect(await byId(R1)).toEqual(old);
    expect(await byId(NEW2)).toMatchObject({ status: 'scheduled', roundCode: '7' });
  });

  it('a cancelled stored game that returns wins over an unstored held game of the same clubs: it is on a page, once', async () => {
    await settleFeed(records(), { ageHours: 9 });
    await settleFeed(records().map((r) => (r.providerId === R1 ? inStatus('CANCELLED')(r) : r)), { ageHours: 8, ack: ['CANCELLED'] });
    for (const date of ['2026-05-14', '2026-05-20']) {
      const feed = mixed((r) => r, unmapped(on(date)(preMatch(round1, NEW))));
      for (const order of [feed, [...feed].reverse()]) {
        const o = await settleFeed(order, { ageHours: 7, mode: 'dry-run' });
        expect(heldCodes(o), date).toEqual([[NEW, 'venue_unresolved']]);
        expect(o.actions.find((a) => a.providerId === R1)!.kind).toBe('reinstated');
      }
    }
  });

  it('a stored game that already has a result: neither the fixture nor the result changes', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const old = (await byId(R1))!;
    await owner`
      INSERT INTO matches (match_key, season, round_code, round_number, round_type, is_final, match_date, venue_raw, home_club_id, away_club_id,
                           home_score, away_score, result, winner_club_id, margin, attendance_status, source_id, source_record_id)
      VALUES (${`${MARKER}-l14`}, ${SEASON}, ${old.roundCode}, ${Number(old.roundCode)}, 'home_and_away', false, ${old.matchDate!}, ${`${MARKER} Venue`},
              ${old.homeClubId!}, ${old.awayClubId!}, 80, 70, 'home_win'::match_result, ${old.homeClubId!}, 10, 'not_collected'::coverage_status,
              (SELECT id FROM sources WHERE key = 'afl_api'), ${R1})`;
    try {
      const { readSeasonFixtures } = await import('@/db/queries/admin-fixtures');
      const state = async () => (await readSeasonFixtures(SEASON)).filter((f) => f.fixtureKey === old.fixtureKey).map((f) => f.playedState);
      const [tables, played] = [await untouchedTables(), await state()];
      expect(played).toEqual(['played']);
      for (const change of [unmapped, inStatus('FULL_TIME')]) {
        const o = await settleFeed(mixed(change), { ageHours: 8 });
        expect(o.held.map((h) => h.providerId)).toEqual([R1]);
        expect(await byId(R1)).toEqual(old);
      }
      expect([await untouchedTables(), await state()]).toEqual([tables, played]);
    } finally {
      await owner`DELETE FROM matches WHERE match_key = ${`${MARKER}-l14`}`;
    }
  }, 120_000);

  it('another unknown value on a held game is reported as new', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const news = async (status: string, ageHours: number) => (await settleFeed(mixed(inStatus(status)), { ageHours })).held.map((h) => h.isNew);
    expect(await news('POSTPONED', 8)).toEqual([true]);
    expect(await news('POSTPONED', 7)).toEqual([false]);
    expect(await news('CANCELLED', 6)).toEqual([true]);
  });

  it('its clubs still count: other clubs are reported, a reversal cannot be accepted, and three changed ids refuse the season', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const before = await rows();
    const swapped = (r: Json): Json => ({ ...r, home: r.away, away: r.home });
    const o = await settleFeed(mixed((r) => unmapped(swapped(r))), { ageHours: 8, mode: 'dry-run' });
    expect(heldCodes(o)).toEqual([[R1, 'venue_unresolved', 'club_identity_changed']]);
    expect(JSON.stringify(o.held)).not.toContain('--accept-reversed-sides');
    const forced = await settleFeed(mixed((r) => unmapped(swapped(r))), {
      ageHours: 8, acknowledge: { reversedSides: { providerId: R1, feed: provenance.manifestSha256.slice(0, 12) } },
    });
    expect(forced.refusals.map((r) => r.code)).toEqual(['reversed_sides_not_accepted']);
    expect(forced.refusals[0].detail).toMatch(/a venue or a status that AFLDB does not know/);
    // All three stored ids now name other clubs, each also with an unknown value.
    const free = feed2026.filter((m) => m.round?.roundNumber === 1 && m.providerId !== round1.providerId).slice(0, 3);
    const renumbered = [R1, R2, GF].map((id, i) => (i === 0 ? inStatus('TIME_TBC') : unmapped)(preMatch(free[i], id)));
    const mass = await settleFeed(renumbered, { ageHours: 8 });
    expect(mass.refusals.map((r) => r.code)).toEqual(['mass_club_change']);
    expect(await rows()).toEqual(before);
  });

  it('two faults on one game are both reported, and text that PostgreSQL cannot store does not stop the season', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const old = (await byId(R1))!;
    const o = await settleFeed(mixed((r) => unmapped(inStatus('TIME\u0000TBC\n')(r))), { ageHours: 8 });
    expect(o.status, JSON.stringify(o.refusals)).toBe('applied');
    expect(heldCodes(o)).toEqual([[R1, 'status_unknown', 'venue_unresolved']]);
    expect((await batch(o.batchId!)).v.statusCounts).toEqual({ SCHEDULED: 2, '"TIME\\u0000TBC\\n"': 1 });
    expect(await byId(R1)).toEqual(old);
    expect((await byId(R2))!.matchDate).toBe('2026-05-15');
    // The clubs are compared too, and that message quotes the status.
    const swapped = await settleFeed(mixed((r) => ({ ...inStatus('\u0000')(r), home: r.away, away: r.home })), { ageHours: 7 });
    expect(heldCodes(swapped)).toEqual([[R1, 'status_unknown', 'club_identity_changed']]);
    expect(await byId(R1)).toEqual(old);
  });

  it('the command returns 0 when all is settled, 3 when a game is held, and 1 when nothing is written (L-5)', async () => {
    /** The command refuses an id that is not of the provider's form, so this suite's marked ids are written in that form. */
    const real = (id: string) => id.replace(PREFIX, 'CD_M2026999');
    const projectRoot = mkdtempSync(join(tmpdir(), 'v2-fx-exit-'));
    try {
      mkdirSync(join(projectRoot, 'data', 'reference'), { recursive: true });
      copyFileSync(join(root, 'data', 'reference', 'source-families.json'), join(projectRoot, 'data', 'reference', 'source-families.json'));
      writeFileSync(join(projectRoot, 'data', 'reference', 'seasons.json'), JSON.stringify({
        ...(readJson('data', 'reference', 'seasons.json') as Json), last_season: SEASON, in_progress_seasons: [SEASON],
      }));
      const raw = readJson('data', 'reference', 'afl-api-identities.json') as Json;
      for (const id of teamIds) raw.teams[id].hist = histOf(id);
      for (const id of venueIds) raw.venues[id].legacy_name = VENUE_LEGACY;
      writeFileSync(join(projectRoot, 'data', 'reference', 'afl-api-identities.json'), JSON.stringify(raw));
      const run = async (label: string, matches: Json[], mode: string) => {
        const dir = join(projectRoot, 'data', 'sources', 'afl_api', 'fixtures', label);
        mkdirSync(dir, { recursive: true });
        const bytes = JSON.stringify({ matches: matches.map((m) => ({ ...m, providerId: real(m.providerId) })) });
        writeFileSync(join(dir, '00-season-matches.json'), bytes);
        writeFileSync(join(dir, 'manifest.json'), JSON.stringify({
          source_key: 'afl_api', acquisition_kind: 'afl_api_fixture_snapshot', season: SEASON,
          files: [{ file: '00-season-matches.json', sha256: createHash('sha256').update(bytes).digest('hex') }],
        }));
        const lines: string[] = [];
        const status = await fixtureScheduleExitStatus(['--label', label, mode], {
          projectRoot, sql: importer, log: (l) => lines.push(l), ingestionControls: { currentSeasonEnabled: true } as never,
        }, (m) => lines.push(String(m)));
        return { status, text: lines.join('\n') };
      };
      const clean = await run('exit-clean', records(), '--apply');
      expect(clean.status, clean.text).toBe(0);
      const before = await rows();
      expect(before).toHaveLength(3);
      for (const mode of ['--dry-run', '--apply']) {
        const held = await run('exit-held', mixed(toBeConfirmed), mode);
        expect(held.status, held.text).toBe(3);
        expect(held.text).toMatch(new RegExp(`REVIEW HELD ${real(R1)} venue_to_be_confirmed: .*Its stored fixture is unchanged\\. New in this run\\.`));
        expect(await byId(real(R1))).toEqual(before[0]);
        expect((await byId(real(R2)))!.matchDate).toBe(mode === '--apply' ? '2026-05-15' : before[1].matchDate);
      }
      const settled = await rows();
      // Every game still to be played is malformed: an error, not a settled season with games held back.
      for (const mode of ['--validate-only', '--dry-run', '--apply']) {
        const none = await run('exit-all-malformed', records().map((r) => (r.providerId === GF ? r : { ...r, utcStartTime: null })), mode);
        expect(none.status, none.text).toBe(1);
        expect(none.text).toMatch(/mass_unknown_values: 2 of the 2 games still to be played .*malformed record: 2/);
        expect(await rows()).toEqual(settled);
      }
      const refused = await run('exit-refused', mixed((r) => ({ ...r, away: r.home })), '--apply');
      expect(refused.status).toBe(1);
      expect(refused.text).toContain('nothing was written');
      expect(await rows()).toEqual(settled);
    } finally {
      rmSync(projectRoot, { recursive: true, force: true });
      await purgeFixtures();
      await owner`DELETE FROM import_batches WHERE tool = 'settle-afl-api-fixture-schedule.ts' AND notes LIKE '%snapshot=exit-%'`;
    }
  });

  it('a record that cannot be placed still refuses the season, whatever else is wrong with it', async () => {
    await settleFeed(records(), { ageHours: 9 });
    const [before, batches] = [await rows(), await batchCount()];
    for (const second of [
      (r: Json) => ({ ...r, away: { ...r.away, team: { ...r.away.team, providerId: 'CD_T_UNKNOWN' } } }),
      (r: Json) => ({ ...r, compSeason: { ...r.compSeason, providerId: 'CD_S2025014' } }),
      (r: Json) => ({ ...r, round: { ...r.round, name: '' } }),
      (r: Json) => ({ ...r, away: r.home }),
    ]) {
      for (const change of [unmapped, inStatus('TIME_TBC'), toBeConfirmed, noStart]) {
        const o = await settleFeed(mixed((r) => second(change(r))), { ageHours: 8 });
        expect(o.status).toBe('refused');
        expect(new Set(o.refusals.map((r) => r.code))).toEqual(new Set(['stage_refused']));
        expect([await rows(), await batchCount()]).toEqual([before, batches]);
      }
    }
  });

  it('the 2027 season: up to a quarter of the games are held; one more refuses it, and nothing is written', async () => {
    const base = (): Json[] => clone(feed2027).map((m) => ({ ...m, providerId: `${PREFIX}27${String(m.providerId).slice(-5)}` }));
    const withUnknown = (n: number) => base().map((m, i) => (i < n ? (i % 2 === 0 ? unmapped(m) : inStatus('TIME_TBC')(m)) : on('2027-07-01')(m)));
    expect((await settleFeed(base(), { season: 2027, ageHours: 9 })).status).toBe('applied');
    const before = await rows();
    const refused = await settleFeed(withUnknown(55), { season: 2027, ageHours: 8 });
    expect(refused.refusals.map((r) => r.code)).toEqual(['mass_unknown_values']);
    expect(refused.refusals[0].detail).toMatch(/^55 of the 218 games .*status "TIME_TBC": 27, venue "CD_V_UNKNOWN": 28/);
    expect(await rows()).toEqual(before);
    // The same rule when the feed is fine but this database lacks the venues.
    const nowhere = { registry, identities: { ...identities, venues: new Map([...identities.venues].map(([id, v]) => [id, { ...v, legacyName: `${MARKER}-nowhere` }])) } };
    const missing = await settleFeed(base(), { season: 2027, ageHours: 8 }, nowhere);
    expect(missing.refusals.map((r) => r.code)).toEqual(['mass_unknown_values']);
    expect(await rows()).toEqual(before);
    const held = withUnknown(54);
    const ids = held.slice(0, 54).map((m) => m.providerId);
    const o = await settleFeed(held, { season: 2027, ageHours: 7 });
    expect(o.status, JSON.stringify(o.refusals)).toBe('applied');
    expect(o.held.filter((h) => h.reasons.some((r) => /_unresolved|_unknown/.test(r.code))).map((h) => h.providerId).sort()).toEqual([...ids].sort());
    expect((await rows()).filter((r) => ids.includes(r.sourceRecordId))).toEqual(before.filter((r) => ids.includes(r.sourceRecordId)));
  }, 60_000);

  it('a reissue at an unknown venue still explains the id it replaced, so it is no mass disappearance', async () => {
    const base = (): Json[] => clone(feed2027).map((m) => ({ ...m, providerId: `${PREFIX}27${String(m.providerId).slice(-5)}` }));
    await settleFeed(base(), { season: 2027, ageHours: 9 });
    const before = await rows();
    // 50 games come back under new ids at an unknown venue, and 10 are truly gone: 60 of 218 ids are missing.
    const next = base().slice(0, 208).map((m, i) => (i < 50 ? unmapped({ ...m, providerId: `${m.providerId}9` }) : m));
    const o = await settleFeed(next, { season: 2027, ageHours: 8 });
    expect(o.status, JSON.stringify(o.refusals)).not.toBe('refused');
    expect(o.unmentionedOwnedRows).toHaveLength(60);
    expect(o.held).toHaveLength(50);
    expect(await rows()).toEqual(before);
  }, 60_000);
});

describe('the admin contract refuses provider-owned rows (D-229-6)', () => {
  it('rescheduleFixture on an afl_api row returns provider_owned and changes nothing', async () => {
    const { rescheduleFixture } = await import('@/db/queries/admin-fixtures');
    await settle(stageOf(records()));
    const before = (await byId(GF))!;
    const result = await rescheduleFixture({
      fixtureKey: before.fixtureKey, expectedUpdatedAt: 'irrelevant', adminUserId: 1,
      matchDate: '2026-10-03', matchTime: '14:30',
    });
    expect(result).toMatchObject({ ok: false, reason: 'provider_owned' });
    expect(await byId(GF)).toEqual(before);
  });
});
