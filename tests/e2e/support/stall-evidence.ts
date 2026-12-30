import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { BrowserContext, TestInfo } from '@playwright/test';
import type { FullConfig, FullResult, Reporter } from '@playwright/test/reporter';

import { busyProcesses, hostSample, processes } from '../../../tools/dev/host-pressure.mjs';

/**
 * AFLDB-ISSUE-451: now and then the browser draws nothing for about 10 s, and the trace alone cannot say whether the page, the browser or the host was
 * the cause. While a test runs this reads /proc once a second from the test process and touches nothing in the browser: a probe in the page could
 * hide the very fault. Only when the test has failed does it ask the page. Off Linux the process part is empty.
 */
const BROWSER = /chrom|headless_shell/i;
/** `--type=renderer` and so on; the process without one is the browser itself. */
const kind = (command: string) => /--type=([\w-]+)/.exec(command)?.[1] ?? 'browser';

export function watchBrowser(everyMs = 1000) {
  const started = Date.now();
  let mine: { pid: number; kind: string }[] = [];
  const samples: { ms: number; host: ReturnType<typeof hostSample>; browser: { pid: number; kind: string; cpuSeconds: number }[] }[] = [];
  const timer = setInterval(() => {
    const found = processes(BROWSER, { under: process.pid });
    mine = found.map((p) => ({ pid: p.pid, kind: kind(p.command) }));
    samples.push({ ms: Date.now() - started, host: hostSample(), browser: found.map((p) => ({ pid: p.pid, kind: kind(p.command), cpuSeconds: p.cpuSeconds })) });
    if (samples.length > 300) samples.shift();
  }, everyMs);
  timer.unref();
  return { stop: () => { clearInterval(timer); return { samples, browserProcesses: mine }; } };
}

/** Asked after the failure, with a limit: a page that cannot answer in 3 s is itself the finding. Addresses are cut to the path: a query may be private. */
async function askPage(context: BrowserContext) {
  return Promise.all(context.pages().map(async (page) => {
    const path = (() => { try { return new URL(page.url()).pathname; } catch { return ''; } })();
    const asked = Date.now();
    const answer = await Promise.race([
      page.evaluate(async () => {
        const entries = (type: string) => new Promise<{ at: number; ms: number }[]>((done) => {
          try {
            const o = new PerformanceObserver((l) => { o.disconnect(); done(l.getEntries().map((e) => ({ at: Math.round(e.startTime), ms: Math.round(e.duration) }))); });
            o.observe({ type, buffered: true });
            setTimeout(() => { o.disconnect(); done([]); }, 300);
          } catch { done([]); }
        });
        const t0 = performance.now();
        const frameMs = await Promise.race([
          new Promise<number>((done) => { requestAnimationFrame(() => done(Math.round(performance.now() - t0))); }),
          new Promise<null>((done) => { setTimeout(() => done(null), 2000); }),
        ]);
        const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
        return {
          visibility: document.visibilityState, readyState: document.readyState, pageAgeMs: Math.round(t0),
          /** null: the script ran and no frame came within 2 s, so drawing stands still and the page's script does not. */
          nextFrameMs: frameMs,
          navigation: nav && { responseStart: Math.round(nav.responseStart), domContentLoaded: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd) },
          longTasks: await entries('longtask'), longFrames: await entries('long-animation-frame'),
        };
      }).catch((error: Error) => ({ error: error.message.split('\n')[0] })),
      new Promise<{ error: string }>((done) => { setTimeout(() => done({ error: 'the page did not answer within 3 s' }), 3000).unref(); }),
    ]);
    return { path, answeredAfterMs: Date.now() - asked, ...answer };
  }));
}

export async function writeStallEvidence(context: BrowserContext, testInfo: TestInfo, watched: ReturnType<ReturnType<typeof watchBrowser>['stop']>): Promise<void> {
  try {
    const path = testInfo.outputPath('stall-evidence.json');
    writeFileSync(path, `${JSON.stringify({
      test: testInfo.titlePath, project: testInfo.project.name, status: testInfo.status, worker: testInfo.workerIndex, workerPid: process.pid, at: new Date().toISOString(),
      pages: await askPage(context), ...watched,
      /** Everything else that keeps a core busy, by program name only. On 28 December 2026 one left-over test process did so for ten hours. */
      othersBusy: busyProcesses({ notUnder: process.ppid }),
      /** Browsers of an earlier run: not started by this run's own runner. */
      abandonedBrowsers: processes(BROWSER, { notUnder: process.ppid }).filter((p) => kind(p.command) === 'browser').map(({ pid, ageSeconds, cpuSeconds }) => ({ pid, ageSeconds, cpuSeconds })),
    }, null, 1)}\n`);
    testInfo.attachments.push({ name: 'stall-evidence', path, contentType: 'application/json' });
  } catch (error) {
    console.error(`stall-evidence: ${(error as Error).message}`); // the test's own failure is the one to report
  }
}

/** Playwright empties its output folder at every start: a run that failed keeps a copy that no later run removes. */
export default class KeepFailedEvidence implements Reporter {
  private from = '';
  constructor(private options: { now?: () => Date } = {}) {}
  onBegin(config: FullConfig): void { this.from = config.projects[0]?.outputDir ?? ''; }
  printsToStdio(): boolean { return false; }
  onEnd(result: FullResult): void {
    if (result.status === 'passed' || !this.from || !existsSync(this.from)) return;
    const to = `${this.from}-failed/${(this.options.now?.() ?? new Date()).toISOString().replace(/[:.]/g, '-')}`;
    try { cpSync(this.from, to, { recursive: true }); console.error(`\nThe evidence of this failed run is kept in ${to}`); for (const old of readdirSync(dirname(to)).sort().slice(0, -5)) rmSync(join(dirname(to), old), { recursive: true, force: true }); } catch (error) { console.error(`evidence not kept: ${(error as Error).message}`); }
  }
}
