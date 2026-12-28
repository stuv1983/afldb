// tools-ops | The child processes of a test runner: a signal to the runner alone stops them too (AFLDB-ISSUE-445)
/**
 * Without this, SIGINT or SIGTERM to a runner ends only the runner; its server or browser goes on and holds the port. Only
 * children started here are signalled, by their own handle or process group, never by name or port.
 */
import { spawn } from 'node:child_process';

const CODES = /** @type {const} */ ({ SIGHUP: 129, SIGINT: 130, SIGTERM: 143 });

export class OwnChildren {
  /** @type {Map<import('node:child_process').ChildProcess, boolean>} */
  #live = new Map();
  #stopping = false;

  /**
   * Starts a child. `group` (not on Windows) gives it its own process group, so its own children are stopped with it; leave it off for
   * a child that uses the terminal.
   * @param {string} command @param {readonly string[]} args @param {import('node:child_process').SpawnOptions} options
   */
  start(command, args, options, group = process.platform !== 'win32') {
    if (this.#stopping) throw new Error('the run was interrupted');
    const child = spawn(command, args, { ...options, detached: group });
    this.#live.set(child, group);
    child.once('exit', () => this.#live.delete(child));
    child.once('error', () => { if (child.pid === undefined) this.#live.delete(child); });
    return child;
  }

  /**
   * Starts a child and waits for its end.
   * @param {string} command @param {readonly string[]} args @param {import('node:child_process').SpawnOptions} options
   * @returns {Promise<{ status: number | null, signal: NodeJS.Signals | null, error?: Error }>}
   */
  run(command, args, options, group = process.platform !== 'win32') {
    return new Promise((done) => {
      const child = this.start(command, args, options, group);
      child.once('error', (error) => done({ status: null, signal: null, error }));
      child.once('exit', (status, signal) => done({ status, signal }));
    });
  }

  /** @param {import('node:child_process').ChildProcess} child @param {NodeJS.Signals} signal @param {boolean} group */
  #signal(child, signal, group) {
    try { if (group && child.pid) process.kill(-child.pid, signal); else child.kill(signal); } catch { /* already gone */ }
  }

  /** Stops one child and waits until it is gone. @param {import('node:child_process').ChildProcess} child */
  async stop(child, graceMs = 10_000) {
    const group = this.#live.get(child);
    if (group === undefined) return;
    const gone = new Promise((done) => { child.once('exit', done); });
    this.#signal(child, 'SIGTERM', group);
    const force = setTimeout(() => this.#signal(child, 'SIGKILL', group), graceMs);
    await gone;
    clearTimeout(force);
    if (group) this.#signal(child, 'SIGKILL', group); // what is left of its group
  }

  /** Stops every child that is still running. */
  async stopAll() { await Promise.all([...this.#live.keys()].map((child) => this.stop(child))); }

  /**
   * From now on SIGINT, SIGTERM and SIGHUP stop every child, and the process then exits 130, 143 or 129, whatever else it was about to say.
   * @param {(line: string) => void} say
   */
  stopOnSignals(say) {
    for (const [signal, code] of Object.entries(CODES)) {
      process.on(signal, () => {
        if (this.#stopping) return;
        this.#stopping = true;
        const children = [...this.#live];
        process.on('exit', () => { // also when the runner ends first by itself
          process.exitCode = code;
          for (const [child, group] of children) this.#signal(child, 'SIGKILL', group);
        });
        say(`${signal}: stopping ${this.#live.size} child process(es); this run has no result`);
        void this.stopAll().then(() => process.exit(code));
      });
    }
  }
}
