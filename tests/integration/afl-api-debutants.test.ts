/**
 * AFLDB-ISSUE-332: the unresolved AFL API player list and the confirmation of several at once, against a
 * real database. The rule itself is covered row by row in tests/afl-api-debutant-rule.test.ts; the settle that
 * produces the evidence in settle-afl-api.test.ts. Here: the facts read from PostgreSQL, the writes, and the
 * refusals that must leave nothing behind.
 */
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { confirmDebutants, readDebutantQueue, type DebutantConfirmation } from '@/db/queries/afl-api-debutants';
import { revokeAflApiLink } from '@/db/queries/afl-api-player-links';
import { DEBUTANT_BULK_LIMIT, DEBUTANT_RULE_VERSION } from '@/lib/acquisition/afl-api-debutant-rule';

import {
  cleanupS6Fixtures, loadS6Refs, renderS6Form, routeS6ImportDsn, seedS6Actor, seedS6PendingEvidence, seedS6Player,
  s6ProviderId, S6_SEASON, type S6Refs,
} from './afl-api-adjudication-fixtures';

const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
const SURNAME = 'Zzdebut';
const NOTE = 'Checked against the club list and the draft record.';
/** dg_person_id values no real DraftGuru person has. */
const DRAFT_PERSON_BASE = 332_000_000;

describe('AFLDB-ISSUE-332: the unresolved AFL API player list', () => {
  let refs: S6Refs;
  let actorId: number;
  let clubId: number;
  let otherClubId: number;
  let restoreImportDsn: (() => void) | undefined;

  async function cleanup(): Promise<void> {
    await sql.begin(async (tx) => {
      const ours = tx`SELECT id FROM players WHERE surname = ${SURNAME}`;
      const picks = tx`SELECT dp.id FROM draft_picks dp JOIN draft_persons p ON p.id = dp.draft_person_id WHERE p.dg_person_id >= ${DRAFT_PERSON_BASE}`;
      await tx`DELETE FROM afl_api_identity_adjudications WHERE player_id IN (${ours})`;
      await tx`DELETE FROM player_link_resolutions WHERE player_id IN (${ours}) OR (target_table = 'draft_picks' AND target_id IN (${picks}))`;
      await tx`DELETE FROM draft_picks WHERE id IN (${picks})`;
      await tx`DELETE FROM draft_persons WHERE dg_person_id >= ${DRAFT_PERSON_BASE}`;
      await tx`DELETE FROM data_overrides WHERE entity_type = 'players' AND entity_key IN (
        SELECT 'manual_admin_edit:' || external_id FROM external_identities WHERE player_id IN (${ours}))`;
      await tx`DELETE FROM external_identities WHERE player_id IN (${ours})`;
      await tx`DELETE FROM player_career_stats WHERE player_id IN (${ours})`;
      await tx`DELETE FROM players WHERE surname = ${SURNAME}`;
    });
    await cleanupS6Fixtures(sql, refs);
  }

  beforeAll(async () => {
    refs = await loadS6Refs(sql);
    restoreImportDsn = (await routeS6ImportDsn()).restore;
    const clubs = await sql<{ id: number; hist: string }[]>`
      SELECT id, legacy_club_hist AS hist FROM clubs WHERE legacy_club_hist IN ('Brisbane Lions', 'Carlton')`;
    clubId = clubs.find((c) => c.hist === 'Brisbane Lions')!.id; // CD_T20, the fixtures' team
    otherClubId = clubs.find((c) => c.hist === 'Carlton')!.id;
    await cleanup();
  });
  beforeEach(async () => { actorId = await seedS6Actor(sql); });
  afterEach(cleanup);
  afterAll(async () => {
    restoreImportDsn?.();
    await sql.end({ timeout: 5 });
  });

  /** An unresolved provider of the fixture club, seen in one match. */
  async function unresolved(key: number, givenName: string, surname = SURNAME): Promise<string> {
    await seedS6PendingEvidence(sql, refs, { providerId: s6ProviderId(key), match: key, givenName, surname });
    return s6ProviderId(key);
  }
  async function registered(key: number, givenName: string): Promise<number> {
    const { id } = await seedS6Player(sql, refs, { key, givenName, surname: SURNAME });
    await sql`UPDATE players SET display_name = ${`${givenName} ${SURNAME}`},
                     search_name = afldb_normalise_name(${`${givenName} ${SURNAME}`}) WHERE id = ${id}`;
    return id;
  }
  async function drafted(key: number, givenName: string, over: { clubId?: number; playerId?: number } = {}): Promise<number> {
    const name = `${givenName} ${SURNAME}`;
    const playerId = over.playerId ?? null;
    const status = playerId === null ? 'unmatched' : 'unique';
    const url = `/players/issue332-${key}/${DRAFT_PERSON_BASE + key}`;
    const [person] = await sql<{ id: number }[]>`
      INSERT INTO draft_persons (source_id, dg_person_id, player_url, display_name_raw, name_key, link_status, player_id)
      VALUES ((SELECT id FROM sources WHERE key = 'draftguru'), ${DRAFT_PERSON_BASE + key}, ${url}, ${name},
              ${name.toLowerCase()}, ${status}, ${playerId}) RETURNING id`;
    const [pick] = await sql<{ id: number }[]>`
      INSERT INTO draft_picks (draft_year, draft_type, player_name_raw, link_status_value, player_id, club_id, draft_person_id)
      VALUES (${S6_SEASON - 1}, 'National Draft', ${name}, ${status}, ${playerId}, ${over.clubId ?? clubId}, ${person.id}) RETURNING id`;
    return pick.id;
  }

  const rowOf = async (providerId: string) => (await readDebutantQueue()).rows.find((row) => row.providerId === providerId)!;
  async function confirmation(providerId: string): Promise<DebutantConfirmation> {
    const row = await rowOf(providerId);
    if (row.outcome.group === 'review') throw new Error(`not ready: ${row.outcome.reasons.join(' ')}`);
    return {
      providerId, group: row.outcome.group, fingerprint: row.fingerprint,
      targetId: row.outcome.group === 'link' ? row.outcome.playerId : row.outcome.draftPickId,
    };
  }
  const confirm = (confirmations: DebutantConfirmation[], note = NOTE) =>
    confirmDebutants({ confirmations, adminUserId: actorId, note });
  const identityOf = async (providerId: string) => (await sql<{ playerId: number; matchMethod: string; status: string }[]>`
    SELECT player_id AS "playerId", match_method AS "matchMethod", status::text AS status FROM external_identities
     WHERE source_id = ${refs.aflApiSourceId} AND external_id = ${providerId}`)[0] ?? null;
  const playersNamed = async (givenName: string) => (await sql<{ id: number }[]>`
    SELECT id FROM players WHERE surname = ${SURNAME} AND given_name = ${givenName}`).map((row) => row.id);

  it('several debutants in one match: a registered one and an unregistered one are confirmed together, audited, and undoable', async () => {
    const known = await registered(1, 'Alpha');
    await drafted(1, 'Alpha', { playerId: known });
    const pick = await drafted(2, 'Bravo');
    const [alpha, bravo] = [await unresolved(1, 'Alpha'), await unresolved(2, 'Bravo')];
    expect((await rowOf(alpha)).outcome).toMatchObject({ group: 'link', playerId: known });
    expect((await rowOf(bravo)).outcome).toMatchObject({ group: 'register', draftPickId: pick });
    // The page and the provider's own page must submit the same evidence fingerprint.
    expect((await rowOf(alpha)).fingerprint).toBe((await renderS6Form(alpha)).linkFingerprint);

    const both = [await confirmation(alpha), await confirmation(bravo)];
    const done = await confirm(both);
    const [created] = await playersNamed('Bravo');
    expect(done).toEqual({
      ok: true, results: [
        { providerId: alpha, name: `Alpha ${SURNAME}`, registeredPlayerId: null, linkedPlayerId: known, error: null },
        { providerId: bravo, name: `Bravo ${SURNAME}`, registeredPlayerId: created, linkedPlayerId: created, error: null },
      ],
    });
    expect(await identityOf(alpha)).toEqual({ playerId: known, matchMethod: 'afl_api_admin_adjudication', status: 'resolved' });
    expect(await identityOf(bravo)).toEqual({ playerId: created, matchMethod: 'afl_api_admin_adjudication', status: 'resolved' });
    const [selection] = await sql`SELECT player_id, link_status_value::text AS status FROM draft_picks WHERE id = ${pick}`;
    expect(selection).toEqual({ player_id: created, status: 'resolved' });
    const ledger = await sql<{ note: string; action: string; admin: number }[]>`
      SELECT note, action, admin_user_id AS admin FROM afl_api_identity_adjudications WHERE external_id IN (${alpha}, ${bravo})`;
    expect(ledger).toHaveLength(2);
    for (const row of ledger) {
      expect(row).toMatchObject({ action: 'linked', admin: actorId });
      expect(row.note).toContain(NOTE);
      expect(row.note).toContain(DEBUTANT_RULE_VERSION);
    }
    const queue = await readDebutantQueue();
    expect(queue.awaitingSettle.map((p) => p.providerId)).toEqual(expect.arrayContaining([alpha, bravo]));

    // Submitting the same page again changes nothing.
    const again = await confirm(both);
    expect(again.ok && again.results.map((r) => [r.linkedPlayerId, r.registeredPlayerId])).toEqual([[null, null], [null, null]]);
    expect(await playersNamed('Bravo')).toEqual([created]);

    // The existing undo works, and a provider with a history is never offered in bulk again.
    const form = await renderS6Form(alpha);
    expect(await revokeAflApiLink({ providerId: alpha, adminUserId: actorId, note: NOTE, fingerprint: form.revokeFingerprint! }))
      .toEqual({ ok: true });
    expect(await identityOf(alpha)).toBeNull();
    expect((await rowOf(alpha)).outcome).toMatchObject({ group: 'review', reasons: [expect.stringMatching(/history/)] });
  }, 120_000);

  it('same-name, renamed, wrong-club and unknown players go to individual review with their reason', async () => {
    const twins = [await registered(3, 'Charlie'), await registered(4, 'Charlie')];
    const sameName = await unresolved(3, 'Charlie');
    const formerName = await registered(5, 'Delta');
    await drafted(5, 'Delta', { playerId: formerName });
    const renamed = await unresolved(5, 'Delta', 'Zznewname');
    await drafted(6, 'Echo', { clubId: otherClubId });
    const elsewhere = await unresolved(6, 'Echo');
    const unknown = await unresolved(7, 'Foxtrot');

    expect((await rowOf(sameName)).outcome).toEqual({
      group: 'review', reasons: ['2 registered players have this name.'], possiblePlayerIds: [...twins].sort((a, b) => a - b),
    });
    const renamedOutcome = (await rowOf(renamed)).outcome;
    expect(renamedOutcome).toMatchObject({ group: 'review' });
    expect(renamedOutcome.group === 'review' && renamedOutcome.reasons.join(' ')).toMatch(/surname may have changed/);
    expect(renamedOutcome.group === 'review' && renamedOutcome.possiblePlayerIds).toContain(formerName);
    expect((await rowOf(elsewhere)).outcome).toMatchObject({ group: 'review', reasons: expect.arrayContaining([expect.stringMatching(/another club/)]) });
    expect((await rowOf(unknown)).outcome).toMatchObject({ group: 'review', reasons: expect.arrayContaining([expect.stringMatching(/No draft selection/)]) });

    // A forged submission for one of them writes nothing.
    const { fingerprint } = await rowOf(sameName);
    const forged = await confirm([{ providerId: sameName, group: 'link', targetId: twins[0], fingerprint }]);
    expect(forged).toMatchObject({ ok: true, results: [{ linkedPlayerId: null, error: expect.stringMatching(/evidence changed/) }] });
    expect(await identityOf(sameName)).toBeNull();
  }, 120_000);

  it('refuses a changed target or changed evidence, and still applies the other rows', async () => {
    const golf = await registered(8, 'Golf');
    await drafted(8, 'Golf', { playerId: golf });
    const hotel = await registered(9, 'Hotel');
    await drafted(9, 'Hotel', { playerId: hotel });
    const india = await registered(10, 'India');
    await drafted(10, 'India', { playerId: india });
    const [g, h, i] = [await unresolved(8, 'Golf'), await unresolved(9, 'Hotel'), await unresolved(10, 'India')];
    const [cg, ch, ci] = [await confirmation(g), await confirmation(h), await confirmation(i)];
    await seedS6PendingEvidence(sql, refs, { providerId: h, match: 90, givenName: 'Hotel', surname: SURNAME }); // a later night
    const done = await confirm([{ ...cg, targetId: india }, ch, ci]);
    expect(done.ok && done.results.map((r) => [r.providerId, r.linkedPlayerId, r.error !== null]))
      .toEqual([[g, null, true], [h, null, true], [i, india, false]]);
    expect(await identityOf(g)).toBeNull();
    expect(await identityOf(h)).toBeNull();

    // For an unregistered player the evidence is checked before anyone is registered.
    await drafted(12, 'Kilo');
    const k = await unresolved(12, 'Kilo');
    const ck = await confirmation(k);
    expect(ck.group).toBe('register');
    await seedS6PendingEvidence(sql, refs, { providerId: k, match: 91, givenName: 'Kilo', surname: SURNAME });
    expect(await confirm([ck])).toMatchObject({
      ok: true, results: [{ registeredPlayerId: null, linkedPlayerId: null, error: expect.stringMatching(/evidence changed/) }],
    });
    expect(await playersNamed('Kilo')).toEqual([]);
  }, 120_000);

  it('a registration whose link fails leaves a registered player that is then offered as a plain link', async () => {
    await drafted(11, 'Juliet');
    const provider = await unresolved(11, 'Juliet');
    const asked = await confirmation(provider);
    // Simulated: the identity insert fails, after the registration has committed.
    await sql.unsafe(`CREATE FUNCTION i332_block_link() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'i332 simulated link failure'; END $$`);
    await sql.unsafe(`CREATE TRIGGER i332_block_link BEFORE INSERT ON external_identities FOR EACH ROW
      WHEN (NEW.match_method = 'afl_api_admin_adjudication') EXECUTE FUNCTION i332_block_link()`);
    let failed;
    try {
      failed = await confirm([asked]);
    } finally {
      await sql.unsafe('DROP TRIGGER i332_block_link ON external_identities');
      await sql.unsafe('DROP FUNCTION i332_block_link()');
    }
    const [created] = await playersNamed('Juliet');
    expect(failed).toMatchObject({
      ok: true, results: [{ registeredPlayerId: created, linkedPlayerId: null, error: expect.stringMatching(/simulated link failure/) }],
    });
    expect(await identityOf(provider)).toBeNull();
    expect((await rowOf(provider)).outcome).toMatchObject({ group: 'link', playerId: created });
    const recovered = await confirm([await confirmation(provider)]);
    expect(recovered).toMatchObject({ ok: true, results: [{ registeredPlayerId: null, linkedPlayerId: created, error: null }] });
    expect(await playersNamed('Juliet')).toEqual([created]);
  }, 120_000);

  it('refuses an empty, oversized, duplicated or unexplained submission before reading anything', async () => {
    const row = { providerId: s6ProviderId(1), group: 'link' as const, targetId: 1, fingerprint: 'x' };
    expect(await confirm([])).toMatchObject({ ok: false });
    expect(await confirm([row], 'too short')).toMatchObject({ ok: false, error: expect.stringMatching(/at least 20/) });
    expect(await confirm([row, row])).toMatchObject({ ok: false, error: expect.stringMatching(/twice/) });
    const many = Array.from({ length: DEBUTANT_BULK_LIMIT + 1 }, (_, n) => ({ ...row, providerId: s6ProviderId(n + 1) }));
    expect(await confirm(many)).toMatchObject({ ok: false, error: expect.stringMatching(/at most/) });
  });
});
