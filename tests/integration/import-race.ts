import { spawn } from 'node:child_process';

import postgres from 'postgres';

/**
 * Deterministic interleavings of a REAL importer process and an administrator's action (AFLDB-ISSUE-442). No sleep
 * decides an order: a barrier trigger makes the importer's own session ask for an advisory lock the test holds, and
 * the test acts once `pg_locks` / `pg_blocking_pids` show who is waiting.
 */
const BARRIER = 780442;

/** Bounded only so that a hang is reported: the 22 Under 22 loader reads for about a minute before its first lock. */
export async function until(what: string, ready: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 300_000;
  while (Date.now() < deadline) {
    if (await ready()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`timed out waiting until ${what}`);
}

export function importRaces(sql: postgres.Sql, ownerDsn: string, importDsn: string) {
  /** Run an importer as afldb_import without blocking this process. */
  function start(command: string, args: string[], env: Record<string, string> = {}) {
    const child = spawn(command, args, { cwd: process.cwd(), env: { ...process.env, ...env, AFLDB_IMPORT_DATABASE_URL: importDsn } });
    const run = { child, output: '', finished: false, done: Promise.resolve({ status: null as number | null, output: '' }) };
    child.stdout.on('data', (chunk) => { run.output += String(chunk); });
    child.stderr.on('data', (chunk) => { run.output += String(chunk); });
    run.done = new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('close', (status) => { run.finished = true; resolve({ status, output: run.output }); });
    });
    return run;
  }
  type Run = ReturnType<typeof start>;

  const waitersOf = async (pid: number) => (await sql<{ pid: number }[]>`
    SELECT pid FROM pg_stat_activity WHERE ${pid} = ANY(pg_blocking_pids(pid))`).map((row) => row.pid);
  const blockedBy = async (pid: number) => (await waitersOf(pid)).length;

  /**
   * Start `run` and return once its session is about to make its first `operation` on `table` (a statement trigger, so
   * a statement that matches no row stops too), or has just made it. Only afldb_import sessions stop; the pages here
   * connect as the owner.
   */
  async function stoppedBefore(operation: string, table: string, run: () => Run, timing: 'BEFORE' | 'AFTER' = 'BEFORE') {
    const holder = postgres(ownerDsn, { max: 1, onnotice: () => {} });
    const key = Math.floor(Math.random() * 1_000_000_000);
    const drop = async () => { await sql.unsafe(`DROP TRIGGER IF EXISTS i442_barrier ON ${table}; DROP FUNCTION IF EXISTS i442_barrier()`); };
    let started: Run | undefined;
    let released = false;
    const release = async () => {
      if (released) return;
      released = true;
      await holder.end({ timeout: 5 });
    };
    try {
      await sql.unsafe(`
        CREATE FUNCTION i442_barrier() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF session_user = 'afldb_import' THEN PERFORM pg_advisory_xact_lock_shared(${BARRIER}, ${key}); END IF;
          RETURN NULL;
        END $$;
        CREATE TRIGGER i442_barrier ${timing} ${operation} ON ${table} FOR EACH STATEMENT EXECUTE FUNCTION i442_barrier()`);
      await holder`SELECT pg_advisory_lock(${BARRIER}, ${key})`;
      started = run();
      const current = started;
      let pid = 0;
      await until(`the importer stops ${timing} ${operation} on ${table}`, async () => {
        if (current.finished) throw new Error(`the importer ended without stopping ${timing} ${operation} on ${table}:\n${current.output}`);
        const [waiter] = await sql<{ pid: number }[]>`
          SELECT pid FROM pg_locks WHERE locktype = 'advisory' AND classid = ${BARRIER} AND objid = ${key} AND NOT granted`;
        pid = waiter?.pid ?? 0;
        return pid > 0;
      });
      /** Let the importer go on, wait for it to end and take the barrier away. */
      const finish = async () => {
        await release();
        const result = await current.done;
        await drop();
        return result;
      };
      return { run: current, pid, finish };
    } catch (error) {
      await release();
      await started?.done;
      await drop();
      throw error;
    }
  }

  /** Start `action` and return once it has either finished or waits for the session `pid`. */
  async function attempt<T>(pid: number, action: () => Promise<T>) {
    const before = await blockedBy(pid);
    const state = { waited: false, result: action() };
    let settled = false;
    state.result.then(() => { settled = true; }, () => { settled = true; });
    await until('the action finishes or waits for the importer', async () => {
      if (settled) return true;
      state.waited = (await blockedBy(pid)) > before;
      return state.waited;
    });
    return state;
  }

  /** Hold one row, start a run that has to wait for it, act (until done, or itself waiting for the run), let the row go. */
  async function whileWaitingFor<T>(table: string, id: number, run: () => Run, act: () => Promise<T>) {
    const holder = postgres(ownerDsn, { max: 1, onnotice: () => {} });
    let started: Run | undefined;
    try {
      await holder`BEGIN`;
      const [{ pid }] = await holder<{ pid: number }[]>`SELECT pg_backend_pid() AS pid FROM ${holder(table)} WHERE id = ${id} FOR UPDATE`;
      started = run();
      const current = started;
      let importer = 0;
      await until(`the importer waits for ${table} ${id}`, async () => {
        if (current.finished) throw new Error(`the importer ended early:\n${current.output}`);
        importer = (await waitersOf(pid))[0] ?? 0;
        return importer > 0;
      });
      const acting = await attempt(importer, act);
      await holder`ROLLBACK`;
      return { result: await acting.result, waited: acting.waited, ...(await started.done) };
    } finally {
      await holder.end({ timeout: 5 });
      await started?.done;
    }
  }

  return { start, stoppedBefore, attempt, whileWaitingFor, blockedBy };
}
