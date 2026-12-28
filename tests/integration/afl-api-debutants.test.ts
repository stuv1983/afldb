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
import { saveEdit } from '@/db/queries/data-edits';
import { DEBUTANT_BULK_LIMIT, DEBUTANT_RULE_VERSION } from '@/lib/acquisition/afl-api-debutant-rule';

import {
  cleanupS6Fixtures, loadS6Refs, renderS6Form, routeS6ImportDsn, seedS6Actor, seedS6PendingEvidence, seedS6Player,
  s6ProviderId, S6_SEASON, type S6Refs,
} from './afl-api-adjudication-fixtures';

const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
/** One surname per fixture player: two at one club would each make the other a possible conflict (rule R2). */
const surnameOf = (givenName: string) => `Zzdebut${givenName.toLowerCase()}`;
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
      const ours = tx`SELECT id FROM players WHERE surname LIKE 'Zzdebut%'`;
      const picks = tx`SELECT dp.id FROM draft_picks dp JOIN draft_persons p ON p.id = dp.draft_person_id WHERE p.dg_person_id >= ${DRAFT_PERSON_BASE}`;
      await tx`DELETE FROM afl_api_identity_adjudications WHERE player_id IN (${ours})`;
      await tx`DELETE FROM player_link_resolutions WHERE player_id IN (${ours}) OR (target_table = 'draft_picks' AND target_id IN (${picks}))`;
      await tx`DELETE FROM draft_picks WHERE id IN (${picks})`;
      await tx`DELETE FROM draft_persons WHERE dg_person_id >= ${DRAFT_PERSON_BASE}`;
      await tx`DELETE FROM data_overrides WHERE entity_type = 'players' AND entity_key IN (
        SELECT s.key || ':' || e.external_id FROM external_identities e JOIN sources s ON s.id = e.source_id WHERE e.player_id IN (${ours}))`;
      await tx`DELETE FROM data_edits WHERE table_name = 'players' AND row_id IN (${ours})`;
      await tx`DELETE FROM external_identities WHERE player_id IN (${ours})`;
      await tx`DELETE FROM player_career_stats WHERE player_id IN (${ours})`;
      await tx`DELETE FROM player_name_aliases WHERE player_id IN (${ours})`;
      await tx`DELETE FROM data_issues WHERE description = 'i332 fixture'`;
      await tx`DELETE FROM players WHERE surname LIKE 'Zzdebut%'`;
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
  async function unresolved(key: number, givenName: string, surname = surnameOf(givenName)): Promise<string> {
    await seedS6PendingEvidence(sql, refs, { providerId: s6ProviderId(key), match: key, givenName, surname });
    return s6ProviderId(key);
  }
  async function registered(key: number, givenName: string): Promise<number> {
    const { id } = await seedS6Player(sql, refs, { key, givenName, surname: surnameOf(givenName) });
    await sql`UPDATE players SET display_name = ${`${givenName} ${surnameOf(givenName)}`},
                     search_name = afldb_normalise_name(${`${givenName} ${surnameOf(givenName)}`}) WHERE id = ${id}`;
    return id;
  }
  async function drafted(key: number, givenName: string, over: { clubId?: number; playerId?: number } = {}): Promise<number> {
    const name = `${givenName} ${surnameOf(givenName)}`;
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

  async function alias(playerId: number, givenName: string): Promise<void> {
    const name = `${givenName} ${surnameOf(givenName)}`;
    await sql`INSERT INTO player_name_aliases (player_id, alias, search_alias, alias_type)
              VALUES (${playerId}, ${name}, afldb_normalise_name(${name}), 'source_string')`;
  }
  async function contradict(providerId: string): Promise<void> {
    await sql`INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
              VALUES ('player', NULL, 'afl_api_identity_contradiction', 'warning', 'i332 fixture', ${sql.json({ external_id: providerId })})`;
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
    SELECT id FROM players WHERE surname = ${surnameOf(givenName)} AND given_name = ${givenName}`).map((row) => row.id);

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
        { providerId: alpha, name: `Alpha ${surnameOf('Alpha')}`, registeredPlayerId: null, linkedPlayerId: known, error: null },
        { providerId: bravo, name: `Bravo ${surnameOf('Bravo')}`, registeredPlayerId: created, linkedPlayerId: created, error: null },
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
    await seedS6PendingEvidence(sql, refs, { providerId: h, match: 90, givenName: 'Hotel', surname: surnameOf('Hotel') }); // a later night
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
    await seedS6PendingEvidence(sql, refs, { providerId: k, match: 91, givenName: 'Kilo', surname: surnameOf('Kilo') });
    expect(await confirm([ck])).toMatchObject({
      ok: true, results: [{ registeredPlayerId: null, linkedPlayerId: null, error: expect.stringMatching(/evidence changed/) }],
    });
    expect(await playersNamed('Kilo')).toEqual([]);
  }, 120_000);

  describe('against the player editor on the same player (AFLDB-ISSUE-444)', () => {
    const until = async (what: string, ready: () => Promise<boolean>) => {
      for (let i = 0; i < 400; i += 1) {
        if (await ready()) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error(`timed out waiting until ${what}`);
    };
    const edit = (playerId: number) => saveEdit({
      entityKey: 'players', rowId: playerId, groupKey: 'height_cm', raw: { height_cm: '191' }, adminUserId: actorId, note: NOTE });
    const heightOf = async (playerId: number) => (await sql<{ h: number | null }[]>`SELECT height_cm::int AS h FROM players WHERE id = ${playerId}`)[0].h;

    it('an edit that starts while the player is being linked waits, and both are recorded', async () => {
      const playerId = await registered(21, 'Quebec');
      await drafted(21, 'Quebec', { playerId });
      const provider = await unresolved(21, 'Quebec');
      const asked = await confirmation(provider);
      const holder = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
      // The confirmation stops between its players lock and its foreign-key lock on the player's row.
      await sql.unsafe(`CREATE FUNCTION i444_barrier() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN PERFORM pg_advisory_xact_lock_shared(780444, 1); RETURN NULL; END $$`);
      await sql.unsafe('CREATE TRIGGER i444_barrier BEFORE INSERT ON external_identities FOR EACH STATEMENT EXECUTE FUNCTION i444_barrier()');
      let confirming: ReturnType<typeof confirm> | undefined;
      let editing: ReturnType<typeof edit> | undefined;
      try {
        await holder`SELECT pg_advisory_lock(780444, 1)`;
        confirming = confirm([asked]);
        let pid = 0;
        await until('the confirmation is about to write the link', async () => {
          pid = (await sql<{ pid: number }[]>`
            SELECT pid FROM pg_locks WHERE locktype = 'advisory' AND classid = 780444 AND NOT granted`)[0]?.pid ?? 0;
          return pid > 0;
        });
        editing = edit(playerId);
        await until('the edit waits for the confirmation', async () => (await sql`
          SELECT 1 FROM pg_stat_activity WHERE ${pid} = ANY(pg_blocking_pids(pid))`).length > 0);
      } finally {
        await holder.end({ timeout: 5 });
        await Promise.allSettled([confirming, editing]);
        await sql.unsafe('DROP TRIGGER i444_barrier ON external_identities');
        await sql.unsafe('DROP FUNCTION i444_barrier()');
      }
      expect(await confirming).toMatchObject({ ok: true, results: [{ linkedPlayerId: playerId, error: null }] });
      expect(await editing).toMatchObject({ ok: true });
      expect(await identityOf(provider)).toMatchObject({ playerId });
      expect(await heightOf(playerId)).toBe(191);
    }, 60_000);

    it('a confirmation that meets an edit in progress gives up holding nothing, and the edit completes', async () => {
      const playerId = await registered(22, 'Romeo');
      await drafted(22, 'Romeo', { playerId });
      const provider = await unresolved(22, 'Romeo');
      const asked = await confirmation(provider);
      const editor = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
      try {
        await editor`BEGIN`; // the editor's own two statements, with the confirmation between them
        await editor`SELECT 1 FROM players WHERE id = ${playerId} FOR UPDATE`;
        expect(await confirm([asked])).toMatchObject({
          ok: true, results: [{ linkedPlayerId: null, error: expect.stringMatching(/being changed by another job/) }] });
        await editor`UPDATE players SET height_cm = 192 WHERE id = ${playerId}`;
        await editor`COMMIT`;
      } finally {
        await editor.end({ timeout: 5 });
      }
      expect(await heightOf(playerId)).toBe(192);
      expect(await identityOf(provider)).toBeNull();
      expect(await confirm([await confirmation(provider)])).toMatchObject({ ok: true, results: [{ linkedPlayerId: playerId, error: null }] });
    }, 60_000);
  });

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

  it('reads a contradiction, an alias, a decided selection and an unlinked namesake from the draft (each sends the row to review)', async () => {
    const clear = await registered(13, 'Lima');
    await drafted(13, 'Lima', { playerId: clear });
    const lima = await unresolved(13, 'Lima');
    expect((await rowOf(lima)).outcome.group).toBe('link');
    await contradict(lima);
    expect((await rowOf(lima)).outcome).toMatchObject({ group: 'review', reasons: [expect.stringMatching(/open contradiction/)] });

    const mike = await registered(14, 'Mike');
    await drafted(14, 'Mike', { playerId: mike });
    await alias(mike, 'Michel');
    const michel = await unresolved(14, 'Michel');
    expect((await rowOf(michel)).outcome).toMatchObject({ group: 'link', playerId: mike });
    const other = await unresolved(15, 'Mike'); // the same player by the other name: neither is safe
    for (const id of [michel, other]) {
      expect((await rowOf(id)).outcome).toMatchObject({ group: 'review', reasons: [expect.stringMatching(/could be the same person/)] });
    }

    const pick = await drafted(16, 'November');
    const november = await unresolved(16, 'November');
    expect((await rowOf(november)).outcome.group).toBe('register');
    await sql`INSERT INTO player_link_resolutions (target_table, target_id, action, previous_status, admin_user_id, note)
              VALUES ('draft_picks', ${pick}, 'confirmed_unlinked', 'unmatched', ${actorId}, ${NOTE})`;
    expect((await rowOf(november)).outcome).toMatchObject({ group: 'review', reasons: expect.arrayContaining([expect.stringMatching(/linked or decided/)]) });

    const oscar = await registered(17, 'Oscar');
    await drafted(17, 'Oscar', { playerId: oscar });
    const provider = await unresolved(17, 'Oscar');
    expect((await rowOf(provider)).outcome.group).toBe('link');
    await drafted(18, 'Oscar'); // a second, unlinked drafted person of the name
    expect((await rowOf(provider)).outcome).toMatchObject({ group: 'review', reasons: [expect.stringMatching(/may be someone else/)] });
  }, 120_000);

  it('refuses a submission that names the wrong kind of match for the row', async () => {
    await drafted(19, 'Papa');
    const papa = await unresolved(19, 'Papa');
    const asked = await confirmation(papa);
    expect(asked.group).toBe('register');
    expect(await confirm([{ ...asked, group: 'link' }])).toMatchObject({
      ok: true, results: [{ registeredPlayerId: null, linkedPlayerId: null, error: expect.stringMatching(/evidence changed/) }],
    });
    expect(await playersNamed('Papa')).toEqual([]);
  }, 120_000);

  it('checks the rule again inside each row\'s own transaction: what changed while an earlier row was written is refused', async () => {
    const first = await registered(20, 'Quebec');
    await drafted(20, 'Quebec', { playerId: first });
    await drafted(21, 'Romeo');
    await drafted(22, 'Sierra');
    const tango = await registered(23, 'Tango');
    await drafted(23, 'Tango', { playerId: tango });
    await drafted(24, 'Uniform');
    const ids = [await unresolved(20, 'Quebec'), await unresolved(21, 'Romeo'), await unresolved(22, 'Sierra'),
      await unresolved(23, 'Tango'), await unresolved(24, 'Uniform')];
    const [q, r, s, t, u] = ids;
    const asked = [];
    for (const id of ids) asked.push(await confirmation(id));
    // While row 1 commits: a namesake of row 2 is registered, and rows 3 and 4 get an open contradiction.
    await sql.unsafe(`CREATE FUNCTION i332_meanwhile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
      BEGIN
        INSERT INTO players (legacy_player_id, display_name, sort_name, search_name, slug, given_name, surname)
        SELECT min(legacy_player_id) - 1, 'Romeo ${surnameOf('Romeo')}', '${surnameOf('Romeo')}, Romeo', afldb_normalise_name('Romeo ${surnameOf('Romeo')}'),
               'i332-meanwhile', 'Romeo', '${surnameOf('Romeo')}' FROM players WHERE surname LIKE 'Zzdebut%';
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        SELECT 'player', NULL, 'afl_api_identity_contradiction', 'warning', 'i332 fixture', jsonb_build_object('external_id', x)
          FROM unnest(ARRAY['${s}', '${t}']) x;
        RETURN NULL;
      END $$`);
    await sql.unsafe(`CREATE TRIGGER i332_meanwhile AFTER INSERT ON external_identities FOR EACH ROW
      WHEN (NEW.external_id = '${q}') EXECUTE FUNCTION i332_meanwhile()`);
    let done;
    try {
      done = await confirm(asked);
    } finally {
      await sql.unsafe('DROP TRIGGER i332_meanwhile ON external_identities');
      await sql.unsafe('DROP FUNCTION i332_meanwhile()');
    }
    const [uniform] = await playersNamed('Uniform');
    expect(done).toMatchObject({ ok: true, results: [
      { providerId: q, linkedPlayerId: first, error: null },
      { providerId: r, registeredPlayerId: null, linkedPlayerId: null, error: expect.stringMatching(/player with this name was added/) },
      { providerId: s, registeredPlayerId: null, linkedPlayerId: null, error: expect.stringMatching(/evidence changed/) },
      { providerId: t, registeredPlayerId: null, linkedPlayerId: null, error: expect.stringMatching(/evidence changed/) },
      { providerId: u, registeredPlayerId: uniform, linkedPlayerId: uniform, error: null },
    ] });
    expect(await playersNamed('Romeo')).toHaveLength(1); // the one added meanwhile, and no second
    expect(await playersNamed('Sierra')).toEqual([]);
    for (const id of [r, s, t]) expect(await identityOf(id)).toBeNull();
  }, 120_000);

  it('writes nothing while another job is adding a player it cannot see yet', async () => {
    await drafted(25, 'Victor');
    const whiskey = await registered(26, 'Whiskey');
    await drafted(26, 'Whiskey', { playerId: whiskey });
    const [v, w] = [await unresolved(25, 'Victor'), await unresolved(26, 'Whiskey')];
    const asked = [await confirmation(v), await confirmation(w)];
    const rival = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
    let done;
    try {
      await rival.begin(async (tx) => {
        await seedS6Player(tx as never, refs, { key: 27, givenName: 'Victor', surname: surnameOf('Victor'), stable: false }); // uncommitted
        done = await confirm(asked);
      });
    } finally {
      await rival.end({ timeout: 5 });
    }
    expect(done).toMatchObject({ ok: true, results: [v, w].map((providerId) => ({
      providerId, registeredPlayerId: null, linkedPlayerId: null, error: expect.stringMatching(/changed by another job/),
    })) });
    for (const id of [v, w]) expect(await identityOf(id)).toBeNull();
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
