// tools-ops | Linux pressure figures and left-over process detection for the test runners (AFLDB-ISSUE-451, AFLDB-ISSUE-363)
/**
 * Read-only. Every function returns null or an empty list where /proc does not have the answer (Windows, macOS), and never throws: a diagnosis
 * must not change the result of a test.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { loadavg } from 'node:os';

/** @param {string} path */
const text = (path) => { try { return readFileSync(path, 'utf8'); } catch { return null; } };

/** The share of the last 10 and 60 seconds in which some task waited for the resource, in percent. @param {'cpu' | 'io' | 'memory'} what */
export function pressure(what, read = text) {
  const m = /^some avg10=([\d.]+) avg60=([\d.]+)/m.exec(read(`/proc/pressure/${what}`) ?? '');
  return m ? { avg10: Number(m[1]), avg60: Number(m[2]) } : null;
}

/** One sample of the host. */
export function hostSample(read = text) {
  return { at: new Date().toISOString(), load1: Number(loadavg()[0].toFixed(2)), cpu: pressure('cpu', read)?.avg10 ?? null, io: pressure('io', read)?.avg10 ?? null,
    memory: pressure('memory', read)?.avg10 ?? null };
}

/** When a process started, in clock ticks since boot: with the pid it names one process for good. null when it is gone. @param {number} pid */
export function startTicks(pid, read = text) {
  const stat = read(`/proc/${pid}/stat`);
  return stat ? stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19] : null; // the name in brackets may hold spaces
}

/**
 * Processes whose command line matches. `inGroup` limits them to one process group; `under` keeps only a process and its descendants, `notUnder` leaves them out. A zombie
 * has no command line and is never listed.
 * @param {RegExp} pattern @param {{ inGroup?: number, under?: number, notUnder?: number }} [where]
 * @returns {{ pid: number, ppid: number, group: number, cpuSeconds: number, ageSeconds: number, name: string, command: string }[]}
 */
export function processes(pattern, { inGroup, under, notUnder } = {}, read = text, list = () => { try { return readdirSync('/proc'); } catch { return []; } }) {
  const uptime = Number((read('/proc/uptime') ?? '0').split(' ')[0]);
  const all = new Map();
  for (const name of list()) {
    if (!/^\d+$/.test(name)) continue;
    const stat = read(`/proc/${name}/stat`);
    if (!stat) continue;
    const f = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    all.set(Number(name), { name: stat.slice(stat.indexOf('(') + 1, stat.lastIndexOf(')')), ppid: Number(f[1]), group: Number(f[2]), cpuSeconds: (Number(f[11]) + Number(f[12])) / 100, ageSeconds: Math.round(uptime - Number(f[19]) / 100) });
  }
  /** @param {number} pid @param {number} top */
  const below = (pid, top) => { for (let p = pid, n = 0; p > 1 && n < 64; p = all.get(p)?.ppid ?? 0, n += 1) if (p === top) return true; return false; };
  const found = [];
  for (const [pid, p] of all) {
    if ((inGroup !== undefined && p.group !== inGroup) || (under !== undefined && !below(pid, under)) || (notUnder !== undefined && below(pid, notUnder))) continue;
    const command = (read(`/proc/${pid}/cmdline`) ?? '').replace(/\0/g, ' ').trim();
    if (command && pattern.test(command)) found.push({ pid, ...p, command: command.slice(0, 160) });
  }
  return found;
}

/**
 * Processes older than a minute that used more than half a core over their whole life: a program left over by an earlier test looks like this. By name
 * only, since another program's command line may hold private values.
 * @param {{ notUnder?: number }} [where]
 */
export function busyProcesses(where = {}, find = processes) {
  return find(/./, where).filter((p) => p.ageSeconds >= 60 && p.cpuSeconds / p.ageSeconds >= 0.5)
    .map(({ pid, name, ageSeconds, cpuSeconds }) => ({ pid, name, ageSeconds, cpuSeconds }));
}
