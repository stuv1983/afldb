import './guard';

import { spawn } from 'node:child_process';
import { createServer, connect, type Server, type Socket } from 'node:net';

import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import {
  ACCEPTANCE_BUSY,
  ACCEPTANCE_UNKNOWN,
  acceptBacklogDiscrepancy,
  acceptBirthDateDiscrepancy,
  readBirthDateEvidenceToken,
  reopenDiscrepancy,
} from '@/db/queries/player-discrepancies';

import { replayDataIssueAdjudications } from '../../tools/migration/replay_data_issue_adjudications';
import type { ChildJob } from './player-discrepancy-durability-child';

/**
 * AFLDB-ISSUE-419: what is stored when the administrator's process dies, or its connection is lost, at each point of a
 * discrepancy decision.
 *
 * WHAT POSTGRESQL GUARANTEES (16, "Frontend/Backend Protocol", Termination). When a client disappears, an open
 * transaction is rolled back. But a statement already received is normally finished first, and outside a
 * BEGIN ... COMMIT block "its results might be committed before the disconnection is recognized". So:
 *  - inside an explicit transaction whose COMMIT was not sent: never stored, however far the statements got;
 *  - once COMMIT was received: stored, although nobody is told;
 *  - a single autocommit statement: stored exactly when the server had received the whole request (Bind, Execute, Sync).
 *    postgres.js sends that in one write for a statement it has already prepared, but for a new statement with
 *    parameters it first sends Parse and Describe and waits for the answer. A process killed while the server waits in
 *    Parse has therefore not asked for execution. Both outcomes are correct, and which one occurs is decided by the
 *    connection's history, not by the application.
 *
 * WHAT THE APPLICATION GUARANTEES. The decision, its ledger row (the required audit, migration 120) and, for a birth
 * date, its data_edits row are one transaction. The activity row (auth_audit_log) is a second, autocommit transaction
 * on the auth pool: it may be missing after a kill, or stored although the process was dead. It is never stored without
 * the decision and never twice.
 *
 * Every wait is a real PostgreSQL lock wait on a lock this file holds; the kill comes only after the wait is observed.
 */
const ownerDsn = process.env.AFLDB_TEST_DATABASE_URL!;
const importDsn = process.env.AFLDB_TEST_IMPORT_DATABASE_URL;
const authDsn = process.env.AFLDB_TEST_AUTH_DATABASE_URL;

type Kind = 'dob' | 'backlog';
type Op = 'accept' | 'reopen';
type Subject = { kind: Kind; key: string; playerId: number | null; personId: number | null };
type State = {
  open: string[]; accepted: string[]; reopenedMarkers: number; ledger: string[]; edits: string[]; disputed: boolean | null;
  dob: string | null; activity: number;
};

const REASON = 'Durability fixture: the decision is interrupted (AFLDB-ISSUE-419).';
const EMAIL = 'i419-durability@example.invalid';
const GAMES = 7;
const COMMIT_GATE = 419_120_1;
const ISSUE_TYPE = { dob: 'dob_conflict', backlog: 'unlinked_player_with_games' } as const;

it('AFLDB-ISSUE-419: the restricted import and auth DSNs are configured (absence fails, never skips)', () => {
  expect(Boolean(importDsn), 'AFLDB_TEST_IMPORT_DATABASE_URL').toBe(true);
  expect(Boolean(authDsn), 'AFLDB_TEST_AUTH_DATABASE_URL').toBe(true);
});

describe.skipIf(!importDsn || !authDsn)('a discrepancy decision interrupted at each point (AFLDB-ISSUE-419)', () => {
  let holder: postgres.Sql;
  let adminId = 0;
  const subjects: Subject[] = [];
  const savedImportDsn = process.env.AFLDB_IMPORT_DATABASE_URL;

  async function dropCommitGate(): Promise<void> {
    await sql`DROP TRIGGER IF EXISTS i419_commit_gate ON data_issue_adjudications`;
    await sql`DROP TRIGGER IF EXISTS i419_commit_gate ON auth_audit_log`;
    await sql`DROP FUNCTION IF EXISTS i419_commit_gate()`;
  }

  /** While `fn` runs, a transaction that inserted into `table` waits INSIDE its COMMIT, on an advisory lock. */
  async function withCommitGate<T>(table: 'data_issue_adjudications' | 'auth_audit_log', fn: () => Promise<T>): Promise<T> {
    await dropCommitGate();
    await sql.unsafe(`CREATE FUNCTION i419_commit_gate() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN PERFORM pg_advisory_xact_lock(${COMMIT_GATE}); RETURN NULL; END $$`);
    await sql.unsafe(`CREATE CONSTRAINT TRIGGER i419_commit_gate AFTER INSERT ON ${table}
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
      ${table === 'auth_audit_log' ? "WHEN (NEW.action <> 'i419.durability.warm')" : ''} EXECUTE FUNCTION i419_commit_gate()`);
    try {
      return await fn();
    } finally {
      await dropCommitGate();
    }
  }

  async function cleanup(): Promise<void> {
    await dropCommitGate();
    await sql.begin(async (tx) => {
      await tx`ALTER TABLE data_issue_adjudications DISABLE TRIGGER data_issue_adjudications_append_only`;
      await tx`DELETE FROM data_issue_adjudications WHERE admin_user_id IN (SELECT id FROM auth_users WHERE email = ${EMAIL})`;
      await tx`ALTER TABLE data_issue_adjudications ENABLE TRIGGER data_issue_adjudications_append_only`;
      await tx`DELETE FROM data_edits WHERE admin_user_id IN (SELECT id FROM auth_users WHERE email = ${EMAIL})`;
      await tx`DELETE FROM auth_audit_log WHERE actor_label = ${EMAIL}`;
      await tx`DELETE FROM data_issues WHERE issue_key LIKE 'draftguru-person:/players/i419-durability-%'`;
      await tx`DELETE FROM data_issues WHERE entity_type = 'player' AND issue_type = 'dob_conflict'
                 AND entity_id IN (SELECT id FROM players WHERE slug LIKE 'i419-durability-%')`;
      await tx`DELETE FROM draft_persons WHERE player_url LIKE '/players/i419-durability-%'`;
      await tx`DELETE FROM external_identities WHERE external_id LIKE 'players/I/I419_Durability%'`;
      await tx`DELETE FROM players WHERE slug LIKE 'i419-durability-%'`;
      await tx`DELETE FROM auth_users WHERE email = ${EMAIL}`;
    });
  }

  beforeAll(async () => {
    process.env.AFLDB_IMPORT_DATABASE_URL = importDsn;
    holder = postgres(ownerDsn, { max: 1, onnotice: () => {} });
    await cleanup();
    [{ id: adminId }] = await sql<{ id: number }[]>`
      INSERT INTO auth_users (email, role) VALUES (${EMAIL}, 'super_admin') RETURNING id`;
  });

  afterAll(async () => {
    if (savedImportDsn === undefined) delete process.env.AFLDB_IMPORT_DATABASE_URL;
    else process.env.AFLDB_IMPORT_DATABASE_URL = savedImportDsn;
    await cleanup();
    await holder.end({ timeout: 5 });
    await sql.end({ timeout: 5 });
  });

  /** One new subject with one open discrepancy, as its writer files it. */
  async function subject(kind: Kind): Promise<Subject> {
    const tag = `${kind}-${subjects.length + 1}`;
    let made: Subject;
    if (kind === 'dob') {
      const path = `players/I/I419_Durability_${subjects.length + 1}.html`;
      const [{ id }] = await sql<{ id: number }[]>`
        INSERT INTO players (display_name, sort_name, search_name, slug, dob, dob_confidence, dob_disputed)
        VALUES (${`I419 Durability ${tag}`}, ${`Durability ${tag}, I419`}, ${`i419 durability ${tag}`}, ${`i419-durability-${tag}`},
                '1990-01-01', 'sourced', true) RETURNING id`;
      await sql`
        INSERT INTO external_identities (source_id, external_id, player_id, status, match_method)
        VALUES ((SELECT id FROM sources WHERE key = 'afltables'), ${path}, ${id}, 'unique', 'afltables_profile_url')`;
      const details = { version: 2, resolution: 'manual review required', disputed_by: { afltables_club_list: [{
        source: 'afltables', evidence_type: 'club_all_time_list', snapshot: 'i419-fixture', external_id: path,
        asserted: '1990-02-02', existing_at_detection: '1990-01-01' }] } };
      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details)
        VALUES ('player', ${id}, 'dob_conflict', 'warning', 'I419 durability fixture', ${sql.json(details)})`;
      made = { kind, key: `afltables:${path}`, playerId: id, personId: null };
    } else {
      const url = `/players/i419-durability-${tag}`;
      const [{ id }] = await sql<{ id: number }[]>`
        INSERT INTO draft_persons (source_id, dg_person_id, player_url, display_name_raw, name_key, link_status,
                                   reported_games, is_matching_backlog)
        SELECT s.id, (SELECT coalesce(max(dg_person_id), 0) + 1 FROM draft_persons), ${url}, ${`I419 Durability ${tag}`},
               ${`i419 durability ${tag}`}, 'unmatched', ${GAMES}, true
          FROM sources s WHERE s.key = 'draftguru' RETURNING id`;
      await sql`
        INSERT INTO data_issues (entity_type, entity_id, issue_type, severity, description, details, issue_key)
        VALUES ('draft_person', ${id}, 'unlinked_player_with_games', 'warning', 'I419 durability fixture',
                ${sql.json({ reported_games: GAMES })}, ${`draftguru-person:${url}`})`;
      made = { kind, key: `draftguru-person:${url}`, playerId: null, personId: id };
    }
    subjects.push(made);
    return made;
  }

  async function state(s: Subject): Promise<State> {
    const issues = await sql<{ id: string; open: boolean; accepted: boolean; reopened: boolean }[]>`
      SELECT id::text AS id, resolved_at IS NULL AS open, coalesce(resolution LIKE 'accepted: %', false) AS accepted,
             coalesce(details ? 'reopened', false) AS reopened
        FROM data_issues WHERE issue_type = ${ISSUE_TYPE[s.kind]}
         AND (issue_key = ${s.key} OR (entity_type = 'player' AND entity_id = ${s.playerId})) ORDER BY data_issues.id`;
    const ledger = await sql<{ decision: string; adminUserId: number; reason: string }[]>`
      SELECT decision, admin_user_id AS "adminUserId", reason FROM data_issue_adjudications
       WHERE issue_type = ${ISSUE_TYPE[s.kind]} AND subject_key = ${s.key} ORDER BY id`;
    // The required audit always names who and why.
    for (const row of ledger) expect(row).toMatchObject({ adminUserId: adminId, reason: REASON });
    const edits = s.playerId === null ? [] : await sql<{ fieldGroup: string }[]>`
      SELECT field_group AS "fieldGroup" FROM data_edits WHERE table_name = 'players' AND row_id = ${s.playerId} ORDER BY id`;
    const [player] = s.playerId === null ? [null] : await sql<{ disputed: boolean; dob: string }[]>`
      SELECT dob_disputed AS disputed, dob::text AS dob FROM players WHERE id = ${s.playerId}`;
    const [{ n }] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM auth_audit_log WHERE actor_label = ${EMAIL} AND action LIKE 'data_issue.%'
         AND detail ->> 'issueId' = ANY(${issues.map((i) => i.id)}::text[])`;
    return {
      open: issues.filter((i) => i.open).map((i) => i.id), accepted: issues.filter((i) => i.accepted).map((i) => i.id),
      reopenedMarkers: issues.filter((i) => i.reopened).length, ledger: ledger.map((l) => l.decision),
      edits: edits.map((e) => e.fieldGroup), disputed: player?.disputed ?? null, dob: player?.dob ?? null, activity: n,
    };
  }

  /** The invariant, at every moment: no part of a decision without the rest, no second copy, no activity without a decision. */
  function expectWhole(s: Subject, now: State): void {
    const accepts = now.ledger.filter((d) => d === 'accepted').length;
    const reopens = now.ledger.length - accepts;
    expect(now.ledger, 'decisions alternate').toEqual(now.ledger.map((_d, i) => (i % 2 === 0 ? 'accepted' : 'reopened')));
    expect(now.accepted.length, 'resolved rows = ledger acceptances').toBe(accepts);
    expect(now.reopenedMarkers, 'reopened rows = ledger reopens').toBe(reopens);
    expect(now.open.length, 'open unless the latest decision accepted it').toBe(accepts === reopens ? 1 : 0);
    expect(now.activity, 'never more activity rows than decisions').toBeLessThanOrEqual(now.ledger.length);
    if (s.kind === 'dob') {
      expect(now.edits, 'one data_edits row per decision').toEqual(now.ledger.map((d) => `dob_conflict_${d}`));
      expect(now.disputed).toBe(now.open.length > 0);
      expect(now.dob, 'no decision writes a birth date').toBe('1990-01-01');
    }
  }

  async function issueFor(s: Subject, op: Op): Promise<string> {
    const now = await state(s);
    return op === 'accept' ? now.open[0] : now.accepted.at(-1)!;
  }

  async function act(s: Subject, op: Op, issueId: string) {
    const input = { issueId, reason: REASON, adminUserId: adminId };
    if (op === 'reopen') return reopenDiscrepancy({ ...input, issueType: ISSUE_TYPE[s.kind] });
    return s.kind === 'dob'
      ? acceptBirthDateDiscrepancy({ ...input, evidenceToken: (await readBirthDateEvidenceToken(sql, issueId))! })
      : acceptBacklogDiscrepancy({ ...input, expectedReportedGames: GAMES });
  }

  type Lock = { table: string } | 'commit';
  type Waiter = { pid: number; role: string };

  /** Hold a lock, start `begin`, and once a restricted session waits for it run `fault`; then release and let that session end. */
  async function interrupted(lock: Lock, begin: () => Promise<unknown>, fault: (w: Waiter) => Promise<void> | void): Promise<Waiter> {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    let locked!: () => void;
    const isLocked = new Promise<void>((resolve) => { locked = resolve; });
    const hold = holder.begin(async (tx) => {
      if (lock === 'commit') await tx`SELECT pg_advisory_xact_lock(${COMMIT_GATE})`;
      else await tx.unsafe(`LOCK TABLE ${lock.table} IN SHARE MODE`);       // stops writers, not SELECT ... FOR UPDATE
      locked();
      await gate;
    });
    await Promise.race([isLocked, hold]);
    let running: Promise<unknown> | undefined;
    let waiter: Waiter | undefined;
    try {
      let ended = false;
      running = begin().finally(() => { ended = true; });
      for (let i = 0; i < 2_000 && !waiter && !ended; i += 1) {
        [waiter] = await sql<Waiter[]>`
          SELECT a.pid, a.usename AS role FROM pg_locks l JOIN pg_stat_activity a USING (pid)
           WHERE NOT l.granted AND a.datname = current_database() AND a.usename IN ('afldb_import', 'afldb_auth')
             AND ${lock === 'commit' ? sql`l.locktype = 'advisory'` : sql`l.relation = ${lock.table}::regclass`}`;
        if (!waiter) await new Promise((resolve) => setTimeout(resolve, 10));
      }
      expect(waiter, `a session waits for ${JSON.stringify(lock)}`).toBeDefined();
      await fault(waiter!);
    } finally {
      release();
      await Promise.allSettled([hold, running]);
    }
    // The server has finished with the dead client only when its session is gone: nothing can change after that.
    for (let i = 0; ; i += 1) {
      const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM pg_stat_activity WHERE pid = ${waiter!.pid}`;
      if (n === 0) return waiter!;
      if (i > 1_000) throw new Error('the interrupted session did not end');
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  type Job = Omit<ChildJob, 'actor' | 'reason' | 'reportedGames'>;

  /** The administrator's process, connected and waiting for `go`. */
  async function administrator(job: Job, dsn = importDsn) {
    const full: ChildJob = { ...job, reason: REASON, reportedGames: GAMES, actor: { userId: adminId, label: EMAIL } };
    const child = spawn(process.execPath, ['--import', 'tsx',
      'tests/integration/player-discrepancy-durability-child.ts', JSON.stringify(full)], {
      cwd: process.cwd(), stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, NODE_OPTIONS: '', AFLDB_IMPORT_DATABASE_URL: dsn, AFLDB_AUTH_DATABASE_URL: authDsn },
    });
    const out = { stdout: '', stderr: '' };
    child.stderr.on('data', (chunk) => { out.stderr += String(chunk); });
    const ready = new Promise<void>((resolve) => {
      child.stdout.on('data', (chunk) => { out.stdout += String(chunk); if (out.stdout.includes('READY')) resolve(); });
    });
    const closed = new Promise<NodeJS.Signals | null>((resolve) => { child.on('close', (_code, signal) => resolve(signal)); });
    await Promise.race([ready, closed]);
    expect(out.stdout, out.stderr).toContain('READY');
    const go = () => { child.stdin.write('go\n'); return closed; };
    return { child, out, closed, go };
  }

  /** Run it and SIGKILL it while its session waits for `lock`. */
  async function killedAt(lock: Lock, job: Job): Promise<Waiter> {
    const { child, out, closed, go } = await administrator(job);
    try {
      return await interrupted(lock, go, async () => {
        child.kill('SIGKILL');
        expect(await closed, out.stderr).toBe('SIGKILL');
      });
    } catch (error) {
      throw new Error(`${String(error)}\nchild output: ${out.stdout}${out.stderr}`, { cause: error });
    } finally {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  }

  const jobFor = async (s: Subject, op: Op, warm = false) => {
    const issueId = await issueFor(s, op);
    return { op, kind: s.kind, issueId, warm, evidenceToken: s.kind === 'dob' ? (await readBirthDateEvidenceToken(sql, issueId))! : '' };
  };

  describe('PostgreSQL: a client killed while its INSERT waits', () => {
    // `stored`: had the server received the request that ends the transaction?
    for (const c of [
      { op: 'activity', warm: false, lock: { table: 'auth_audit_log' }, stored: 0, title: 'autocommit, new statement, waiting in Parse: not stored' },
      { op: 'activity', warm: true, lock: { table: 'auth_audit_log' }, stored: 1, title: 'autocommit, prepared statement: stored after the client is dead' },
      { op: 'activity', warm: false, lock: 'commit', stored: 1, title: 'autocommit, new statement, waiting at its commit: stored after the client is dead' },
      { op: 'activity-in-transaction', warm: false, lock: { table: 'auth_audit_log' }, stored: 0, title: 'explicit transaction, new statement: not stored' },
      { op: 'activity-in-transaction', warm: true, lock: { table: 'auth_audit_log' }, stored: 0, title: 'explicit transaction, prepared statement: executed, then rolled back' },
      { op: 'activity-in-transaction', warm: true, lock: 'commit', stored: 1, title: 'explicit transaction, COMMIT already sent: stored after the client is dead' },
    ] as const) {
      it(c.title, async () => {
        const marker = `mechanism-${c.title}`;
        const run = async () => {
          const w = await killedAt(c.lock, { op: c.op, kind: 'dob', issueId: marker, evidenceToken: '', warm: c.warm });
          expect(w.role).toBe('afldb_auth');
        };
        if (c.lock === 'commit') await withCommitGate('auth_audit_log', run);
        else await run();
        const [{ n }] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM auth_audit_log WHERE action = 'data_issue.accepted' AND detail ->> 'issueId' = ${marker}`;
        expect(n).toBe(c.stored);
      }, 60_000);
    }
  });

  describe.each(['dob', 'backlog'] as const)('%s: the process is killed', (kind) => {
    let s: Subject;
    beforeAll(async () => { s = await subject(kind); });

    // Ordered: every case starts from the state the one before it left, so each kill is also followed by a real decision.
    const tables = kind === 'dob' ? ['data_issue_adjudications', 'data_issues', 'players', 'data_edits'] : ['data_issue_adjudications', 'data_issues'];
    for (const op of ['accept', 'reopen'] as const) {
      it(`${op}: killed at any statement before COMMIT, nothing is stored`, async () => {
        const before = await state(s);
        for (const table of tables) {
          expect((await killedAt({ table }, await jobFor(s, op))).role, table).toBe('afldb_import');
          expect(await state(s), table).toEqual(before);
        }
        expectWhole(s, before);
      }, 120_000);

      it(`${op}: killed while the server works on COMMIT, the whole decision is stored without an activity row`, async () => {
        const before = await state(s);
        const job = await jobFor(s, op);
        await withCommitGate('data_issue_adjudications', () => killedAt('commit', job));
        const after = await state(s);
        expect(after.ledger).toEqual([...before.ledger, op === 'accept' ? 'accepted' : 'reopened']);
        expect(after.activity).toBe(before.activity);
        expectWhole(s, after);
        // The administrator tries again: refused, and still one decision.
        expect(await act(s, op, job.issueId)).toMatchObject({ ok: false, error: expect.stringMatching(/already (resolved|been reopened)/) });
        expect(await state(s)).toEqual(after);
      }, 60_000);
    }

    for (const [op, warm] of [['accept', false], ['reopen', true], ['accept', true], ['reopen', false]] as const) {
      it(`${op}: killed at the activity row (${warm ? 'prepared' : 'new'} statement), the decision stands and the row is ${warm ? 'stored' : 'missing'}`, async () => {
        const before = await state(s);
        const job = await jobFor(s, op, warm);
        expect((await killedAt({ table: 'auth_audit_log' }, job)).role).toBe('afldb_auth');
        const after = await state(s);
        expect(after.ledger).toEqual([...before.ledger, op === 'accept' ? 'accepted' : 'reopened']);
        expect(after.activity - before.activity).toBe(warm ? 1 : 0);
        expectWhole(s, after);
        expect(await act(s, op, job.issueId)).toMatchObject({ ok: false });
        expect(await state(s)).toEqual(after);
      }, 60_000);
    }
  });

  // Found by this suite on 27 Dec 2026: the head was chosen by `id::text`, so after 9 and 10 the decision 9 was "the latest".
  it.each(['dob', 'backlog'] as const)('%s: the latest decision is the highest number, also when the ledger ids gain a digit', async (kind) => {
    const s = await subject(kind);
    const [sequence] = await sql<{ last: string; called: boolean }[]>`
      SELECT last_value::text AS last, is_called AS called FROM data_issue_adjudications_id_seq`;
    const nines = 10 ** String(Number(sequence.last) + 1).length - 1;       // the acceptance gets 99, the reopen 100
    await sql`SELECT setval('data_issue_adjudications_id_seq', ${nines - 1}::bigint, true)`;
    const replayed = async () => {
      let outcome: unknown;
      await sql.begin(async (tx) => {
        outcome = (await replayDataIssueAdjudications(tx)).results.filter((r) => r.subjectKey === s.key)
          .map((r) => [Number(r.adjudicationId), r.outcome]);
        throw new Error('rollback');
      }).catch((error: Error) => { if (error.message !== 'rollback') throw error; });
      return outcome;
    };
    try {
      for (const [i, op] of (['accept', 'reopen', 'accept', 'reopen'] as const).entries()) {
        expect(await act(s, op, await issueFor(s, op)), `${op}, ledger id ${nines + i}`).toMatchObject({ ok: true, adjudicationId: String(nines + i) });
        expect(await replayed()).toEqual([[nines + i, op === 'accept' ? 'already_applied' : 'reopened']]);
        expectWhole(s, await state(s));
      }
    } finally {
      // The high numbers go, and the sequence returns to where it was: a database used again must not run out of digits.
      await sql.begin(async (tx) => {
        await tx`ALTER TABLE data_issue_adjudications DISABLE TRIGGER data_issue_adjudications_append_only`;
        await tx`DELETE FROM data_issue_adjudications WHERE subject_key = ${s.key}`;
        await tx`ALTER TABLE data_issue_adjudications ENABLE TRIGGER data_issue_adjudications_append_only`;
        await tx`SELECT setval('data_issue_adjudications_id_seq', ${sequence.last}::bigint, ${sequence.called})`;
      });
    }
  }, 60_000);

  describe('the connection is lost, the process lives: what the administrator is told', () => {
    let proxy: Server;
    const pairs: { client: Socket; server: Socket }[] = [];

    beforeAll(async () => {
      const target = new URL(importDsn!);
      proxy = createServer((client) => {
        const server = connect(Number(target.port || 5432), target.hostname);
        pairs.push({ client, server });
        client.on('error', () => server.destroy());
        server.on('error', () => client.destroy());
        client.pipe(server);
        server.pipe(client);
      });
      await new Promise<void>((resolve) => { proxy.listen(0, '127.0.0.1', resolve); });
      const through = new URL(importDsn!);
      through.hostname = '127.0.0.1';
      through.port = String((proxy.address() as { port: number }).port);
      process.env.AFLDB_IMPORT_DATABASE_URL = through.href;
    });
    afterAll(async () => {
      process.env.AFLDB_IMPORT_DATABASE_URL = importDsn;
      for (const p of pairs) { p.client.destroy(); p.server.destroy(); }
      await new Promise((resolve) => { proxy.close(resolve); });
    });

    /** `reset`: a TCP RST reaches the application (ECONNRESET). `close`: an orderly FIN (CONNECTION_CLOSED). */
    const lose = (how: 'reset' | 'close') => () => {
      const { client, server } = pairs.at(-1)!;
      client.unpipe(server);
      server.unpipe(client);
      if (how === 'reset') client.resetAndDestroy();
      else client.end();
      server.destroy();
    };

    it.each([['dob', 'reset'], ['dob', 'close'], ['backlog', 'reset'], ['backlog', 'close']] as const)(
      '%s, %s during COMMIT: the decision is stored and the answer says that the outcome is not known', async (kind, how) => {
        const s = await subject(kind);
        for (const op of ['accept', 'reopen'] as const) {
          const issueId = await issueFor(s, op);
          let told: unknown;
          await withCommitGate('data_issue_adjudications', () => interrupted('commit',
            async () => { told = await act(s, op, issueId); }, lose(how)));
          expect(told, op).toEqual({ ok: false, error: ACCEPTANCE_UNKNOWN });
          const after = await state(s);
          expect(after.ledger.at(-1)).toBe(op === 'accept' ? 'accepted' : 'reopened');
          expectWhole(s, after);
          expect(await act(s, op, issueId)).toMatchObject({ ok: false, error: expect.stringMatching(/already (resolved|been reopened)/) });
          expect(await state(s)).toEqual(after);
        }
      }, 60_000);

    it.each([['dob', 'reset'], ['dob', 'close'], ['backlog', 'reset'], ['backlog', 'close']] as const)(
      '%s, %s before COMMIT: nothing is stored, and the same decision then succeeds', async (kind, how) => {
        const s = await subject(kind);
        const before = await state(s);
        // In its own process: see the driver note in the child file.
        const { child, out, go } = await administrator(await jobFor(s, 'accept'), process.env.AFLDB_IMPORT_DATABASE_URL);
        try {
          await interrupted({ table: 'data_issues' }, go, lose(how));
        } finally {
          if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
        }
        const told = out.stdout.split('\n').find((line) => line.startsWith('{'));
        expect(JSON.parse(told ?? 'null'), out.stderr).toMatchObject({ ok: false });
        expect(await state(s)).toEqual(before);
        expect(await act(s, 'accept', before.open[0])).toMatchObject({ ok: true });
        expectWhole(s, await state(s));
      }, 60_000);

    it('an ERROR the server answers to COMMIT is a proven rollback: busy, nothing stored', async () => {
      const s = await subject('dob');
      const before = await state(s);
      let told: unknown;
      await withCommitGate('data_issue_adjudications', () => interrupted('commit', async () => {
        told = await act(s, 'accept', before.open[0]);
      }, async () => {
        for (let i = 0; told === undefined && i < 1_000; i += 1) await new Promise((resolve) => setTimeout(resolve, 10));
      }));                                                                  // the 5 s lock_timeout expires inside COMMIT
      expect(told).toEqual({ ok: false, error: ACCEPTANCE_BUSY });
      expect(await state(s)).toEqual(before);
    }, 60_000);
  });
});
