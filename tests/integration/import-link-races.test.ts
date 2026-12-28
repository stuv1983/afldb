import './guard';

import { join } from 'node:path';

import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { readAwardWinner, voidAwardWinner } from '@/db/queries/admin-awards';
import { readAfterSirenKick, suppressAfterSirenKick } from '@/db/queries/admin-special-records';
import { confirmUnlinked, resolveLink } from '@/db/queries/player-links';
import { DATASETS } from '@/lib/ingest/datasets';
import { promoteSubmission } from '@/lib/ingest/pipeline';

import { resolveTestPython } from '../python-interpreter';
import { lockHonoursTables, unlockHonoursTables } from './draft-lock';
import { importRaces, until } from './import-race';

/**
 * AFLDB-ISSUE-442: an administrator's link decision made WHILE an importer runs, for every table whose links an importer
 * reloads. The real importers run as afldb_import; the decisions go through the page's own functions. The DraftGuru
 * tables have the same tests in draftguru-import.test.ts (AFLDB-ISSUE-439).
 */
process.env.AFLDB_IMPORT_DATABASE_URL = process.env.AFLDB_TEST_DATABASE_URL;
process.env.AFLDB_AUTH_DATABASE_URL = process.env.AFLDB_TEST_DATABASE_URL;

const dsn = process.env.AFLDB_TEST_DATABASE_URL!;
const importDsn = process.env.AFLDB_TEST_IMPORT_DATABASE_URL!;
const sql = postgres(dsn, { max: 2, onnotice: () => {} });
const races = importRaces(sql, dsn, importDsn);
const NOTE = 'AFLDB-ISSUE-442 race fixture decision';
const TABLES = ['award_winners', 'award_nominations', 'hall_of_fame', 'honour_team_members', 'captaincies', 'player_achievements'] as const;
type Table = (typeof TABLES)[number];
const COPIED = [...TABLES, 'after_siren_kicks'] as const;

const awards = (group: string) => () => races.start(resolveTestPython(process.cwd()), ['tools/migration/import_awards.py', '--groups', group]);
const records = () => races.start(process.execPath, [join('node_modules', 'tsx', 'dist', 'cli.mjs'), '--conditions=react-server',
  'tools/records/import-first-kick-goal.ts', '--apply']);

const afterSiren = () => races.start(resolveTestPython(process.cwd()), ['tools/migration/after_siren.py', 'load']);

/** `rows` selects the ids the importer owns. */
const FAMILIES: { name: string; table: Table; run: () => ReturnType<typeof races.start>; rows: string }[] = [
  { name: 'All-Australian', table: 'award_winners', run: awards('all_australian'), rows: `a.slug = 'all-australian'` },
  { name: '22 Under 22', table: 'award_winners', run: awards('under_22'), rows: `a.slug = '22-under-22'` },
  { name: 'club best and fairest', table: 'award_winners', run: awards('club_bf'), rows: `a.category = 'club_best_and_fairest'` },
  { name: 'named medals', table: 'award_winners', run: awards('named_medals'), rows: `a.slug IN ('aflpa-mvp', 'anzac-medal', 'larke-medal')` },
  { name: 'Rising Star nominations', table: 'award_nominations', run: awards('rising_star'), rows: `a.slug = 'rising-star'` },
  { name: 'Hall of Fame', table: 'hall_of_fame', run: awards('hall_of_fame'), rows: 'true' },
  { name: 'honour teams', table: 'honour_team_members', run: awards('honour_teams'), rows: 'true' },
  { name: 'captaincies', table: 'captaincies', run: awards('captaincies'), rows: 'true' },
  { name: 'first-kick goals', table: 'player_achievements', run: records, rows: `t.achievement_type = 'first_kick_goal'` },
];

type Row = { id: number; player: number | null; status: string };

describe('AFLDB-ISSUE-442: link decisions made while an awards, honours or records import runs', () => {
  let adminId = 0;
  let maxBatch = '0';

  const rowOf = async (table: Table, id: number) => (await sql<Row[]>`
    SELECT id::int AS id, player_id AS player, link_status_value::text AS status FROM ${sql(table)} WHERE id = ${id}`)[0];
  const decisions = () => sql<{ target: number; action: string; player: number | null; admin: number; note: string }[]>`
    SELECT target_id::int AS target, action, player_id AS player, admin_user_id AS admin, note
      FROM player_link_resolutions WHERE admin_user_id = ${adminId} ORDER BY id`;
  const link = (table: Table, id: number, playerId: number) =>
    resolveLink({ targetTable: table, targetId: id, playerId, adminUserId: adminId, note: NOTE });
  const digest = async (table: Table) => (await sql<{ h: string }[]>`
    SELECT md5(string_agg((to_jsonb(t) - 'import_batch_id' - 'updated_at')::text, '' ORDER BY t.id)) AS h FROM ${sql(table)} t`)[0].h;

  const awardsJoin = (table: Table) => (table.startsWith('award_') ? 'JOIN awards a ON a.id = t.award_id' : '');
  /** A row the importer owns that nobody has decided, put back in the review queue if its source links it. */
  async function undecided(family: { table: Table; rows: string }): Promise<Row> {
    const [row] = await sql.unsafe<Row[]>(`
      SELECT t.id::int AS id, t.player_id AS player, t.link_status_value::text AS status FROM ${family.table} t ${awardsJoin(family.table)}
       WHERE ${family.rows} AND t.source_id IS DISTINCT FROM (SELECT id FROM sources WHERE key = 'manual_admin_edit')
         AND NOT EXISTS (SELECT 1 FROM player_link_resolutions r WHERE r.target_table = '${family.table}' AND r.target_id = t.id)
       ORDER BY (t.player_id IS NOT NULL), t.id DESC LIMIT 1`);
    expect(row, `${family.table} needs an undecided row`).toBeDefined();
    await sql`UPDATE ${sql(family.table)} SET player_id = NULL, link_status_value = 'unmatched' WHERE id = ${row.id}`;
    return row;
  }
  async function playerOutside(table: Table): Promise<number> {
    const [player] = await sql<{ id: number }[]>`
      SELECT p.id FROM players p WHERE NOT EXISTS (SELECT 1 FROM ${sql(table)} t WHERE t.player_id = p.id) ORDER BY p.id LIMIT 1`;
    return player.id;
  }
  async function runNow(run: () => ReturnType<typeof races.start>) {
    const result = await run().done;
    expect(result.status, result.output).toBe(0);
  }

  beforeAll(async () => {
    await lockHonoursTables(dsn);
    const [batch] = await sql<{ id: string }[]>`SELECT coalesce(max(id), 0)::text AS id FROM import_batches`;
    maxBatch = batch.id;
    for (const table of [...COPIED, 'awards'] as const) await sql.unsafe(`CREATE TABLE i442_${table} AS TABLE ${table}`);
    const [admin] = await sql<{ id: number }[]>`
      INSERT INTO auth_users (email, role) VALUES ('i442-race@example.invalid', 'super_admin')
      ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
    adminId = admin.id;
  }, 900_000);

  /** Every row as it was before the file ran; only this file's decisions and overrides go. */
  async function restore(): Promise<void> {
    await sql.begin(async (tx) => {
      await tx`DELETE FROM player_link_resolutions WHERE admin_user_id = ${adminId}`;
      await tx`DELETE FROM data_edits WHERE admin_user_id = ${adminId}`;
      await tx`DELETE FROM data_overrides WHERE admin_user_id = ${adminId}`;
      for (const table of COPIED) {
        await tx.unsafe(`DELETE FROM ${table} t WHERE NOT EXISTS (SELECT 1 FROM i442_${table} s WHERE s.id = t.id AND to_jsonb(s) = to_jsonb(t))`);
        await tx.unsafe(`INSERT INTO ${table} OVERRIDING SYSTEM VALUE SELECT s.* FROM i442_${table} s
                          WHERE NOT EXISTS (SELECT 1 FROM ${table} t WHERE t.id = s.id)`);
      }
      await tx`UPDATE awards a SET first_season = s.first_season, last_season = s.last_season FROM i442_awards s WHERE s.id = a.id`;
    });
  }
  beforeEach(restore, 120_000);

  afterAll(async () => {
    try {
      await restore();
      for (const table of [...COPIED, 'awards'] as const) await sql.unsafe(`DROP TABLE i442_${table}`);
      await sql`DELETE FROM auth_users WHERE id = ${adminId}`;
      await sql.begin(async (tx) => {
        await tx`SET LOCAL statement_timeout = '240s'`;
        await tx`DELETE FROM import_batches WHERE id > ${maxBatch}::bigint`;
      });
    } finally {
      await unlockHonoursTables();
      await sql.end({ timeout: 5 });
    }
  }, 900_000);

  it.each(FAMILIES)('$name: a link made after the import read the decisions is never undone', async (family) => {
    await runNow(family.run); // a base that lags the manifest is brought level first
    const row = await undecided(family);
    const player = await playerOutside(family.table);
    const stopped = await races.stoppedBefore('INSERT OR UPDATE OR DELETE', family.table, family.run);
    let admin;
    let run;
    try {
      admin = await races.attempt(stopped.pid, () => link(family.table, row.id, player));
    } finally {
      run = await stopped.finish();
    }
    expect(run.status, run.output).toBe(0);
    const result = await admin.result;
    const after = await rowOf(family.table, row.id);
    const recorded = [...await decisions()];
    if (result.ok) {
      expect(after, 'an accepted link must still be on the row').toEqual({ id: row.id, player, status: 'resolved' });
      expect(recorded).toEqual([{ target: row.id, action: 'linked', player, admin: adminId, note: NOTE }]);
    } else {
      // The source links the row, so the import did, and the page says so instead of recording a second answer.
      expect(result.error).toContain('may already be linked');
      expect(after.player).toBe(row.player);
      expect(recorded).toEqual([]);
    }
    expect(admin.waited, 'the page waited for the import').toBe(true);

    await runNow(family.run); // the next import finds the decision, and a repeat changes nothing
    expect(await rowOf(family.table, row.id)).toEqual(after);
    const settled = await digest(family.table);
    await runNow(family.run);
    expect(await digest(family.table)).toBe(settled);
    expect([...await decisions()]).toEqual(recorded);
  }, 900_000);

  it.each(FAMILIES)('$name: the next import restores a decision whose row an older import undid', async (family) => {
    await runNow(family.run);
    // Rows the source itself links: the decision and the source disagree about both.
    const [linked, unlinked] = await sql.unsafe<Row[]>(`
      SELECT t.id::int AS id, t.player_id AS player, t.link_status_value::text AS status FROM ${family.table} t ${awardsJoin(family.table)}
       WHERE ${family.rows} AND t.player_id IS NOT NULL AND t.link_status_value = 'unique'
         AND t.source_id IS DISTINCT FROM (SELECT id FROM sources WHERE key = 'manual_admin_edit')
         AND NOT EXISTS (SELECT 1 FROM player_link_resolutions r WHERE r.target_table = '${family.table}' AND r.target_id = t.id)
       ORDER BY t.id LIMIT 2`);
    expect(unlinked, `${family.table} needs two rows its source links`).toBeDefined();
    const player = await playerOutside(family.table);
    for (const row of [linked, unlinked]) {
      await sql`UPDATE ${sql(family.table)} SET player_id = NULL, link_status_value = 'unmatched' WHERE id = ${row.id}`;
    }
    expect(await link(family.table, linked.id, player)).toEqual({ ok: true });
    expect(await confirmUnlinked({ targetTable: family.table, targetId: unlinked.id, adminUserId: adminId, note: NOTE })).toEqual({ ok: true });
    // What the race before this issue left behind: both decisions kept, both rows as the source has them.
    await sql`UPDATE ${sql(family.table)} SET player_id = ${linked.player}, link_status_value = 'unique' WHERE id = ${linked.id}`;
    await sql`UPDATE ${sql(family.table)} SET player_id = ${unlinked.player}, link_status_value = 'resolved' WHERE id = ${unlinked.id}`;
    const recorded = [...await decisions()];
    const run = await family.run().done;
    expect(run.status, run.output).toBe(0);
    expect(await rowOf(family.table, linked.id)).toEqual({ id: linked.id, player, status: 'resolved' });
    expect(await rowOf(family.table, unlinked.id)).toEqual({ id: unlinked.id, player: null, status: 'unmatched' });
    for (const row of [linked, unlinked]) expect(run.output, 'the repair is reported').toMatch(new RegExp(`id=${row.id}\\b.*(admin|decision)`));
    expect([...await decisions()]).toEqual(recorded);
  }, 900_000);

  it('22 Under 22: a changed name under a decided key still refuses, whatever the row says', async () => {
    const under22 = FAMILIES.find((f) => f.name === '22 Under 22')!;
    await runNow(under22.run);
    const row = await undecided(under22);
    expect(await link('award_winners', row.id, await playerOutside('award_winners'))).toEqual({ ok: true });
    await sql`UPDATE award_winners SET player_id = NULL, link_status_value = 'unmatched', player_name_raw = 'Issue Fourfourtwo' WHERE id = ${row.id}`;
    const run = await under22.run().done;
    expect(run.status, run.output).not.toBe(0);
    expect(run.output).toContain('review the linked decision first');
    expect(await rowOf('award_winners', row.id)).toEqual({ id: row.id, player: null, status: 'unmatched' });
  }, 900_000);

  const hallOfFame = FAMILIES.find((f) => f.table === 'hall_of_fame')!;
  const lowest = async (family: { table: Table; rows: string }) => (await sql.unsafe<{ id: number }[]>(`
    SELECT min(t.id)::int AS id FROM ${family.table} t ${awardsJoin(family.table)} WHERE ${family.rows}`))[0].id;
  /** A row the loader owns and its source no longer names: the next reload deletes it. */
  async function departed(): Promise<number> {
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO hall_of_fame (name, category, inducted_year, link_status_value, source_id)
      SELECT 'Issue Fourfourtwo', 'player', 1996, 'unmatched', source_id FROM hall_of_fame
       WHERE source_id IS DISTINCT FROM (SELECT id FROM sources WHERE key = 'manual_admin_edit') ORDER BY id LIMIT 1 RETURNING id::int AS id`;
    return row.id;
  }

  it.each(['Hall of Fame', '22 Under 22', 'first-kick goals'])('%s: a decision committed while the import waits for its first row is applied', async (name) => {
    const family = FAMILIES.find((f) => f.name === name)!;
    await runNow(family.run);
    const row = await undecided(family);
    const player = await playerOutside(family.table);
    const { result, waited, status, output } = await races.whileWaitingFor(family.table, await lowest(family), family.run,
      () => link(family.table, row.id, player));
    expect(waited, 'the import holds no later row while it waits for the first').toBe(false);
    expect(result).toEqual({ ok: true });
    expect(status, output).toBe(0);
    expect(await rowOf(family.table, row.id)).toEqual({ id: row.id, player, status: 'resolved' });
    expect(await decisions()).toHaveLength(1);
  }, 900_000);

  it('a row the import is about to delete: the page waits and records nothing on a row that has gone', async () => {
    const id = await departed();
    const stopped = await races.stoppedBefore('DELETE', 'hall_of_fame', hallOfFame.run);
    let admin;
    let run;
    try {
      admin = await races.attempt(stopped.pid, () => link('hall_of_fame', id, 1));
    } finally {
      run = await stopped.finish();
    }
    expect(run.status, run.output).toBe(0);
    expect(await admin.result).toMatchObject({ ok: false });
    expect(await rowOf('hall_of_fame', id)).toBeUndefined();
    expect(await decisions(), 'no decision may name a row the import deleted').toHaveLength(0);
    expect(admin.waited).toBe(true);
  }, 900_000);

  it('a row the import would delete, decided while it waits: the import refuses and changes nothing', async () => {
    const id = await departed();
    const before = await digest('hall_of_fame');
    const { result, status, output } = await races.whileWaitingFor('hall_of_fame', await lowest(hallOfFame), hallOfFame.run,
      () => confirmUnlinked({ targetTable: 'hall_of_fame', targetId: id, adminUserId: adminId, note: NOTE }));
    expect(result).toEqual({ ok: true });
    expect(status, output).not.toBe(0);
    expect(output).toContain('human identity decision(s) cannot survive this hall_of_fame reload');
    expect(await digest('hall_of_fame')).toBe(before);
  }, 900_000);

  it.each(['Hall of Fame', '22 Under 22', 'first-kick goals'])('%s: the last check refuses a decision from a writer that skipped the row lock', async (name) => {
    const family = FAMILIES.find((f) => f.name === name)!;
    await runNow(family.run);
    const row = await undecided(family);
    const before = await digest(family.table);
    const stopped = await races.stoppedBefore('INSERT OR UPDATE OR DELETE', family.table, family.run);
    let run;
    try {
      await sql`INSERT INTO player_link_resolutions (target_table, target_id, action, previous_status, admin_user_id, note)
                VALUES (${family.table}, ${row.id}, 'confirmed_unlinked', 'unmatched', ${adminId}, ${NOTE})`;
    } finally {
      run = await stopped.finish();
    }
    expect(run.status, run.output).not.toBe(0);
    expect(run.output).toContain('recorded while this reload ran');
    expect(await digest(family.table)).toBe(before);
    await runNow(family.run);
    expect((await rowOf(family.table, row.id)).player).toBeNull();
  }, 900_000);

  it('22 Under 22: a decided row whose key left the manifest stops the reload unless its loss is acknowledged', async () => {
    const under22 = FAMILIES.find((f) => f.name === '22 Under 22')!;
    await runNow(under22.run);
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO award_winners (award_id, season, player_name_raw, link_status_value, source_id, source_record_id)
      SELECT award_id, season, 'Issue Fourfourtwo', 'unmatched', source_id, 'i442:departed' FROM award_winners
       WHERE award_id = (SELECT id FROM awards WHERE slug = '22-under-22') ORDER BY id LIMIT 1 RETURNING id::int AS id`;
    expect(await confirmUnlinked({ targetTable: 'award_winners', targetId: row.id, adminUserId: adminId, note: NOTE })).toEqual({ ok: true });
    const refused = await under22.run().done;
    expect(refused.status, refused.output).not.toBe(0);
    expect(refused.output).toContain('cannot survive this 22 Under 22 reload');
    expect(await rowOf('award_winners', row.id)).toBeDefined();
    const allowed = await races.start(resolveTestPython(process.cwd()),
      ['tools/migration/import_awards.py', '--groups', 'under_22', '--allow-link-loss']).done;
    expect(allowed.status, allowed.output).toBe(0);
    expect(await rowOf('award_winners', row.id)).toBeUndefined();
  }, 900_000);

  it('a killed import writes nothing, lets the waiting link through, and the next import keeps it', async () => {
    const row = await undecided(hallOfFame);
    const player = await playerOutside('hall_of_fame');
    const stopped = await races.stoppedBefore('INSERT OR UPDATE OR DELETE', 'hall_of_fame', hallOfFame.run);
    let admin;
    let run;
    try {
      admin = await races.attempt(stopped.pid, () => link('hall_of_fame', row.id, player));
      stopped.run.child.kill('SIGKILL');
      await stopped.run.done;
    } finally {
      run = await stopped.finish();
    }
    expect(run.status).toBeNull();
    expect(await admin.result).toEqual({ ok: true });
    expect(admin.waited).toBe(true);
    expect(await rowOf('hall_of_fame', row.id)).toEqual({ id: row.id, player, status: 'resolved' });
    await runNow(hallOfFame.run);
    expect(await rowOf('hall_of_fame', row.id)).toEqual({ id: row.id, player, status: 'resolved' });
  }, 900_000);

  it('a second import waits for the first, awards and records alike', async () => {
    const stopped = await races.stoppedBefore('INSERT OR UPDATE OR DELETE', 'hall_of_fame', hallOfFame.run);
    const others = [awards('captaincies')(), records()];
    try {
      await until('both wait for the first', async () => others.some((run) => run.finished) || (await races.blockedBy(stopped.pid)) >= 2);
      expect(others.map((run) => run.finished)).toEqual([false, false]);
      expect(others[0].output).toContain('waiting for another awards or records import to finish');
    } finally {
      await stopped.finish();
      await Promise.all(others.map((run) => run.done));
    }
    for (const run of others) expect((await run.done).status, run.output).toBe(0);
  }, 900_000);

  it.each([['before its first winner', 'BEFORE'], ['after it wrote the award', 'AFTER']] as const)(
    'voiding a winner while its award is reloaded does not deadlock with the import (%s)', async (_where, timing) => {
    const family = FAMILIES.find((f) => f.name === 'club best and fairest')!;
    await runNow(family.run);
    const [row] = await sql<{ id: number }[]>`
      SELECT w.id::int AS id FROM award_winners w JOIN awards a ON a.id = w.award_id
       WHERE a.category = 'club_best_and_fairest' AND w.source_id IS NOT NULL ORDER BY w.id DESC LIMIT 1`;
    const { updatedAt } = (await readAwardWinner(row.id))!;
    const stopped = timing === 'AFTER'
      ? await races.stoppedBefore('INSERT OR UPDATE', 'awards', family.run, timing)
      : await races.stoppedBefore('INSERT OR UPDATE OR DELETE', 'award_winners', family.run);
    let admin;
    let run;
    try {
      admin = await races.attempt(stopped.pid, () => voidAwardWinner({
        rowId: row.id, expectedUpdatedAt: updatedAt, adminUserId: adminId, reason: 'AFLDB-ISSUE-442 race fixture void', note: NOTE }));
    } finally {
      run = await stopped.finish();
    }
    expect(run.status, run.output).toBe(0);
    const result = await admin.result;
    expect(JSON.stringify(result)).not.toMatch(/deadlock/);
    const status = (await readAwardWinner(row.id))!.status;
    // Recorded, or refused because the reload touched the row after the form was opened; never half of each.
    if (result.ok) expect(status).toBe('void');
    else expect([result.reason, status]).toEqual(['stale', 'active']);
  }, 900_000);

  describe('after-the-siren records: a row whose source key has gone, suppressed while the loader runs', () => {
    async function departedKick() {
      const [row] = await sql<{ id: number }[]>`
        INSERT INTO after_siren_kicks OVERRIDING SYSTEM VALUE
        SELECT (jsonb_populate_record(NULL::after_siren_kicks, to_jsonb(k) || jsonb_build_object(
                 'id', (SELECT max(id) + 1000 FROM after_siren_kicks), 'source_record_id', 'i442:departed'))).*
          FROM after_siren_kicks k WHERE k.source_id IS DISTINCT FROM (SELECT id FROM sources WHERE key = 'manual_admin_edit')
         ORDER BY k.id LIMIT 1 RETURNING id::int AS id`;
      const { updatedAt } = (await readAfterSirenKick(row.id))!;
      return { id: row.id, suppress: () => suppressAfterSirenKick({
        rowId: row.id, expectedUpdatedAt: updatedAt, adminUserId: adminId, reason: 'AFLDB-ISSUE-442 race fixture suppression', note: NOTE }) };
    }
    const kick = async (id: number) => (await sql<{ status: string }[]>`SELECT status FROM after_siren_kicks WHERE id = ${id}`)[0];
    const overrides = async () => (await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM data_overrides WHERE entity_type = 'after_siren_kicks' AND admin_user_id = ${adminId}`)[0].n;

    it('the page waits, and records nothing on a row that has gone', async () => {
      const { id, suppress } = await departedKick();
      const stopped = await races.stoppedBefore('DELETE', 'after_siren_kicks', afterSiren);
      let admin;
      let run;
      try {
        admin = await races.attempt(stopped.pid, suppress);
      } finally {
        run = await stopped.finish();
      }
      expect(run.status, run.output).toBe(0);
      expect(await admin.result).toMatchObject({ ok: false });
      expect(await kick(id)).toBeUndefined();
      expect(await overrides(), 'no decision may name a row the loader deleted').toBe(0);
      expect(admin.waited).toBe(true);
    }, 300_000);

    it('saved after the first check, while the loader waits for its rows: the loader refuses and keeps the row', async () => {
      const { id, suppress } = await departedKick();
      const [{ first }] = await sql<{ first: number }[]>`SELECT min(id)::int AS first FROM after_siren_kicks`;
      const { result, status, output } = await races.whileWaitingFor('after_siren_kicks', first, afterSiren, suppress);
      expect(result).toMatchObject({ ok: true });
      expect(status, output).not.toBe(0);
      expect(output).toContain('hold a durable operator decision and cannot be deleted');
      expect(await kick(id)).toEqual({ status: 'void' });
      expect(await overrides()).toBe(1);
    }, 300_000);
  });

  it('a Brownlow finalisation that starts between the round-vote loader check and its delete waits, and its votes stay', async () => {
    const [{ season }] = await sql<{ season: number }[]>`
      SELECT s.year::int AS season FROM seasons s WHERE NOT EXISTS (SELECT 1 FROM brownlow_round_votes v WHERE v.season = s.year) ORDER BY s.year LIMIT 1`;
    // The real loader function over a snapshot that carries this one season and no rows for it.
    const loader = () => races.start(resolveTestPython(process.cwd()), ['-c', [
      'import sys; from types import SimpleNamespace as N; sys.path.insert(0, "tools/migration")',
      'import import_fitzroy_core as f; from common import Reporter, connect_pg, require_env',
      `f.import_brownlow_round_votes(connect_pg(require_env("AFLDB_IMPORT_DATABASE_URL")), Reporter(), [], {1: N(season=${season})}, N(source_key="afltables"), [])`,
    ].join('\n')]);
    // The locks and the row of a finalisation (admin-brownlow.ts runMatchMutation takes this lock first).
    const page = postgres(dsn, { max: 1, onnotice: () => {} });
    const finalise = () => page.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(717275, 3)`;
      await tx`INSERT INTO brownlow_round_votes (season, player_id, round_number, played, votes, source_id)
               SELECT ${season}, (SELECT min(id) FROM players), 1, true, 3, id FROM sources WHERE key = 'manual_admin_edit'`;
    });
    try {
      const stopped = await races.stoppedBefore('DELETE', 'brownlow_round_votes', loader);
      let admin;
      let run;
      try {
        admin = await races.attempt(stopped.pid, finalise);
      } finally {
        run = await stopped.finish();
      }
      await admin.result;
      expect(run.status, run.output).toBe(0);
      const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM brownlow_round_votes WHERE season = ${season}`;
      expect(n, 'a finalised vote may not be deleted by the loader').toBe(1);
      expect(admin.waited).toBe(true);
      const refused = await loader().done;
      expect(refused.status, refused.output).not.toBe(0);
      expect(refused.output).toContain('hold admin-finalised Brownlow');
    } finally {
      await sql`DELETE FROM brownlow_round_votes WHERE season = ${season}`;
      await page.end({ timeout: 5 });
    }
  }, 300_000);

  describe('a promoted award file', () => {
    const CASES = [
      { key: 'all_australian', table: 'award_winners', slug: 'all-australian', name: 'Issue Fourfourtwo', record: '1996:Issue Fourfourtwo:' },
      { key: 'rising_star', table: 'award_nominations', slug: 'rising-star', name: 'Issue Fourfourtwo', record: 'i442:nomination' },
    ] as const;

    async function stored(c: (typeof CASES)[number]) {
      const [award] = await sql<{ id: number }[]>`SELECT id FROM awards WHERE slug = ${c.slug}`;
      const [source] = await sql<{ id: number }[]>`SELECT id FROM sources WHERE key = 'sports_data_lab'`;
      const [row] = await sql<{ id: number }[]>`
        INSERT INTO ${sql(c.table)} (award_id, season, player_name_raw, link_status_value, source_id, source_record_id)
        VALUES (${award.id}, 1996, ${c.name}, 'unmatched', ${source.id}, ${c.record}) RETURNING id::int AS id`;
      const other = await playerOutside(c.table);
      const reported: string[] = [];
      const promote = async (tx: postgres.TransactionSql, player = c.name as string) => {
        await DATASETS[c.key].preparePromotion?.([], { sql: tx as never });
        return DATASETS[c.key].promoteRow(
          { player, year: '1996', source_key: c.record, club: null, position: null, captain: null, is_season_winner: '0', ineligible: '0', votes: null },
          { season: 1996, round_number: 1, player_id: other, link_status: 'unique', club_id: null, opponent_club_id: null },
          { sql: tx as never, awardId: award.id, sourceId: source.id, batchId: null as never, report: (message) => { reported.push(message); } });
      };
      return { id: row.id, other, promote, reported };
    }

    it.each(CASES)('$key: keeps the player an administrator chose, and a confirmed-unlinked decision', async (c) => {
      const { id, other, promote, reported } = await stored(c);
      const [chosen] = await sql<{ id: number }[]>`SELECT id FROM players WHERE id <> ${other} ORDER BY id DESC LIMIT 1`;
      expect(await link(c.table, id, chosen.id)).toEqual({ ok: true });
      await sql.begin((tx) => promote(tx));
      expect(await rowOf(c.table, id)).toEqual({ id, player: chosen.id, status: 'resolved' });
      expect(reported).toEqual([expect.stringContaining(`resolves to player ${other}, but an administrator linked player ${chosen.id}`)]);

      await sql`DELETE FROM player_link_resolutions WHERE admin_user_id = ${adminId}`;
      await sql`UPDATE ${sql(c.table)} SET player_id = NULL, link_status_value = 'unmatched' WHERE id = ${id}`;
      expect(await confirmUnlinked({ targetTable: c.table, targetId: id, adminUserId: adminId, note: NOTE })).toEqual({ ok: true });
      await sql.begin((tx) => promote(tx));
      expect(await rowOf(c.table, id)).toEqual({ id, player: null, status: 'unmatched' });
      expect(reported[1]).toContain('an administrator confirmed the row unlinked');
      if (c.key === 'rising_star') {
        await expect(sql.begin((tx) => promote(tx, 'Somebody Else'))).rejects.toThrow(/use the stored name for this row in the file/);
        expect(await rowOf(c.table, id)).toEqual({ id, player: null, status: 'unmatched' });
      }
    }, 60_000);

    it('the promotion returns what it did not apply, and keeps it with the batch', async () => {
      const c = CASES[1];
      const { id, other } = await stored(c);
      const [chosen] = await sql<{ id: number }[]>`SELECT id FROM players WHERE id <> ${other} ORDER BY id DESC LIMIT 1`;
      expect(await link(c.table, id, chosen.id)).toEqual({ ok: true });
      const payload = { player: c.name, source_key: c.record, is_season_winner: '0', ineligible: '0', votes: null };
      const resolved = { season: 1996, round_number: 1, player_id: other, link_status: 'unique', club_id: null, opponent_club_id: null };
      const [submission] = await sql<{ id: number }[]>`
        INSERT INTO data_submissions (dataset, filename, content, content_sha256, uploaded_by, row_count, status)
        VALUES (${c.key}, 'i442.csv', ${Buffer.from('player\n')}, ${`i442-${Date.now()}`}, ${adminId}, 1, 'approved') RETURNING id`;
      try {
        await sql`INSERT INTO data_submission_rows (submission_id, row_no, payload, verdict, reasons)
                  VALUES (${submission.id}, 1, ${sql.json(payload)}, 'ok', ${sql.json({ reasons: [], resolved })})`;
        const result = await promoteSubmission(submission.id);
        const kept = [expect.stringContaining(`linked player ${chosen.id}; the administrator's decision was kept`)];
        expect(result).toMatchObject({ ok: true, applied: 1, notices: kept });
        const [batch] = await sql`SELECT validation_result AS v FROM import_batches WHERE notes = ${`submission ${submission.id}`}`;
        expect(batch.v).toEqual({ notices: kept });
        expect(await rowOf(c.table, id)).toEqual({ id, player: chosen.id, status: 'resolved' });
      } finally {
        await sql`DELETE FROM data_submission_rows WHERE submission_id = ${submission.id}`;
        await sql`DELETE FROM data_submissions WHERE id = ${submission.id}`;
      }
    }, 60_000);

    it('gives up after its lock limit, writing nothing, when an import or a page holds the rows', async () => {
      const [c] = CASES;
      const { id, promote } = await stored(c);
      const holder = postgres(dsn, { max: 1, onnotice: () => {} });
      try {
        await holder`BEGIN`;
        await holder`SELECT 1 FROM award_winners WHERE id = ${id} FOR UPDATE`;
        await expect(sql.begin((tx) => promote(tx))).rejects.toThrow(/Nothing was promoted; promote this submission again/);
      } finally {
        await holder.end({ timeout: 5 });
      }
      expect(await rowOf(c.table, id)).toEqual({ id, player: null, status: 'unmatched' });
    }, 60_000);

    it.each(CASES)('$key: a link made during the promotion waits for it', async (c) => {
      const { id, other, promote } = await stored(c);
      const [chosen] = await sql<{ id: number }[]>`SELECT id FROM players WHERE id <> ${other} ORDER BY id DESC LIMIT 1`;
      const promotion = postgres(dsn, { max: 1, onnotice: () => {} });
      try {
        const { admin } = await promotion.begin(async (tx) => {
          const [{ pid }] = await tx<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
          await DATASETS[c.key].preparePromotion?.([], { sql: tx as never });
          const attempted = await races.attempt(pid, () => link(c.table, id, chosen.id));
          await promote(tx);
          return { admin: attempted };
        });
        expect(admin.waited, 'the page waited for the promotion').toBe(true);
        expect(await admin.result).toMatchObject({ ok: false });
        expect(await rowOf(c.table, id)).toEqual({ id, player: other, status: 'unique' });
        expect(await decisions()).toHaveLength(0);
      } finally {
        await promotion.end({ timeout: 5 });
      }
    }, 60_000);
  });
});
