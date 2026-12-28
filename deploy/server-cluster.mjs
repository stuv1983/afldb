/**
 * Clustered entry point for the AFLDB production server.
 *
 * Server-side rendering is CPU-bound and Node is single-threaded, so one
 * process serialises every concurrent render regardless of how many
 * cores the host has. Measured on the dev server, a single process holds
 * ~46 req/s with p95 near 1.5s; the box has 24 cores sitting idle.
 *
 * Node's cluster module round-robins accepted connections across
 * workers, all sharing one listening socket, so the reverse proxy still
 * sees a single upstream port.
 *
 * Worker count comes from AFLDB_WORKERS, defaulting to 4. It is
 * deliberately not "one per core": each worker holds its own PostgreSQL
 * pool, and 24 workers x 10 connections would exhaust max_connections.
 *
 * That default suits a local cluster (max_connections=100). Against a
 * managed database the connection limit is much lower and the ceiling is
 * workers x (AFLDB_POOL_MAX + 3) — the +3 being each worker's auth pool.
 * deploy/afldb.service sets both explicitly; see docs/deployment.md §5.
 */
import cluster from 'node:cluster';
import { availableParallelism } from 'node:os';

const configured = Number(process.env.AFLDB_WORKERS);
const workers = Number.isSafeInteger(configured) && configured > 0
  ? configured
  : Math.min(4, availableParallelism());

if (cluster.isPrimary) {
  console.log(`[afldb] primary ${process.pid} starting ${workers} worker(s)`);

  // AFLDB-ISSUE-329: build identity in the journal on every start, whether or
  // not request tracing is on. Under the release route (deploy/release.mjs)
  // release.json sits one level up from this file; in place it does not, and
  // the line still names the BUILD_ID. Never fatal.
  {
    const { readFileSync } = await import('node:fs');
    const read = (path) => {
      try { return readFileSync(new URL(path, import.meta.url), 'utf8').trim(); } catch { return null; }
    };
    let release = null;
    try { release = JSON.parse(read('../release.json') ?? 'null'); } catch { /* malformed: report none */ }
    console.log(
      `[afldb] serving build ${read('../.next/standalone/.next/BUILD_ID') ?? 'unknown'} `
      + `release ${release?.id ?? 'in-place'} revision ${release?.revision ?? 'unknown'}`,
    );
  }

  // AFLDB_WORKER_ID is a small stable ordinal (1..N), NOT cluster's own
  // worker.id, which counts up forever: a worker that dies and is replaced
  // gets a fresh cluster id, so an investigation correlating failures with
  // "worker 3" would silently be looking at two different processes across
  // a restart. The ordinal is reused by the replacement, which is what
  // makes it a meaningful axis to group by. PID is exported alongside it
  // (by the worker itself) to tell those apart when it matters.
  // cluster.id -> ordinal, so a replacement fork below can inherit the
  // ordinal of the worker it replaces rather than being handed a new one.
  //
  // AFLDB_WORKER_COUNT travels with it (AFLDB-ISSUE-134). Post-settle ISR
  // invalidation has to reach EVERY worker — Next 16 keeps page invalidation
  // in per-process memory — so the caller posts until every ordinal has
  // answered, and needs to know how many that is. A worker cannot re-derive
  // it: AFLDB_WORKERS is unset on hosts taking the min(4, availableParallelism())
  // default, and availableParallelism() in a worker would report the machine's
  // cores, not the fork count. The primary is the only process that knows.
  const ordinals = new Map();
  const fork = (ordinal) => {
    const worker = cluster.fork({
      AFLDB_WORKER_ID: String(ordinal),
      AFLDB_WORKER_COUNT: String(workers),
    });
    ordinals.set(worker.id, ordinal);
    return worker;
  };

  for (let i = 0; i < workers; i += 1) fork(i + 1);

  // Restart crashed workers, but never in a tight loop. A worker that dies
  // immediately on startup (database down at boot, EADDRINUSE, a throw during
  // server.js import) would otherwise be re-forked with zero delay forever,
  // pegging a core and flooding the journal while `systemctl is-active afldb`
  // still reports healthy. Back off between restarts, and if too many happen
  // inside one window, exit so systemd's StartLimitBurst crash-loop protection
  // finally engages instead of being bypassed by an ever-living primary.
  const RESTART_WINDOW_MS = 60_000;
  const MAX_RESTARTS = 10;
  const restarts = [];

  // AFLDB-ISSUE-446: the signal that started the stop, or null while serving.
  // Next's own handler ends a worker with process.exit(143) (130 on SIGINT),
  // not by the signal, so an exit's shape cannot tell a stop from a crash. The
  // primary's own state does. Without it every worker of a stopping primary was
  // replaced, and the old release answered again until the primary left.
  let stopping = null;
  const reforks = new Set();
  // `ordinals` holds exactly the workers that have not exited yet. Status 0: a
  // requested stop is a success to systemd, and Restart=always applies to it.
  const exitWhenStopped = () => {
    if (ordinals.size > 0) return;
    console.log('[afldb] all workers stopped');
    process.exit(0);
  };

  cluster.on('exit', (worker, code, signal) => {
    const ordinal = ordinals.get(worker.id);
    ordinals.delete(worker.id);

    if (stopping) {
      exitWhenStopped();
      return;
    }

    // Not stopping: whatever ended the worker, a SIGTERM sent to it alone
    // included, its place has to be filled.
    const now = Date.now();
    while (restarts.length > 0 && now - restarts[0] > RESTART_WINDOW_MS) restarts.shift();
    restarts.push(now);

    if (restarts.length > MAX_RESTARTS) {
      console.error(
        `[afldb] ${restarts.length} worker restarts within ${RESTART_WINDOW_MS / 1000}s; `
        + 'giving up so systemd can back off',
      );
      process.exit(1);
    }

    const delay = Math.min(1000 * 2 ** (restarts.length - 1), 30_000);
    console.error(
      `[afldb] worker ${worker.process.pid} (id ${ordinal ?? '?'}) exited (${signal ?? code}); `
      + `restarting in ${delay}ms`,
    );
    // Deliberately not unref()'d: this timer must keep the primary alive long
    // enough to fork the replacement. A stop cancels it.
    const timer = setTimeout(() => {
      reforks.delete(timer);
      fork(ordinal ?? ordinals.size + 1);
    }, delay);
    reforks.add(timer);
  });

  // The primary leaves as soon as the last worker has: the listening socket is
  // the primary's, and nothing can answer in between. A worker still busy after
  // DRAIN_MS is killed; DRAIN_MS is the time the primary always used to wait,
  // so a busy worker holds a stop up no longer than before.
  const DRAIN_MS = 5000;
  const shutdown = (signal) => {
    if (stopping) {
      console.log(`[afldb] ${signal} received, already stopping`);
      return;
    }
    stopping = signal;
    console.log(`[afldb] ${signal} received, stopping workers`);
    for (const timer of reforks) clearTimeout(timer);
    for (const worker of Object.values(cluster.workers ?? {})) worker?.kill(signal);
    setTimeout(() => {
      console.error(`[afldb] ${ordinals.size} worker(s) still running after ${DRAIN_MS}ms; killing them`);
      for (const worker of Object.values(cluster.workers ?? {})) worker?.kill('SIGKILL');
      // A worker SIGKILL cannot end at once must not hold the restart up.
      setTimeout(() => process.exit(0), 250);
    }, DRAIN_MS);
    exitWhenStopped();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
} else {
  // --------------------------------------------------------------- draining
  //
  // AFLDB-ISSUE-446: Next's handler stops new connections and closes the idle
  // ones once. A connection that Caddy holds open and is using at that moment
  // stays, and for as long as requests keep coming on it this worker of the
  // old release answers them, up to the primary's DRAIN_MS, while every other
  // client is refused. So a stopping worker says `Connection: close` on each
  // further response and closes connections as they fall idle.
  //
  // The signal listeners are added at the first request, when Next's own are
  // in place: a listener here during boot would switch off the default action
  // and leave a worker that is still starting deaf to the stop.
  const { subscribe } = await import('node:diagnostics_channel');
  let httpServer = null;
  let draining = false;
  const drain = () => {
    if (draining) return;
    draining = true;
    setInterval(() => httpServer.closeIdleConnections(), 100).unref();
  };
  subscribe('http.server.request.start', ({ response, server }) => {
    if (httpServer === null) {
      httpServer = server;
      process.on('SIGTERM', drain);
      process.on('SIGINT', drain);
    }
    if (draining) response.shouldKeepAlive = false;
  });

  // ------------------------------------------------------ request tracing
  //
  // OPT-IN, via AFLDB_TRACE_REQUESTS=on. Off, this branch is a no-op and
  // the worker behaves exactly as it did before.
  //
  // Why here and not in middleware.ts: middleware runs in Next's edge
  // sandbox, where process.env is resolved at BUILD time. AFLDB_WORKER_ID
  // is set at FORK time, so middleware cannot see it -- the one fact this
  // instrumentation exists to report. This wrapper is plain Node in the
  // worker process itself, which can.
  //
  // Added to diagnose a production-only React hydration mismatch (error
  // #418, ~2.2% of loads in the 12k UI sweep, absent from 480 attempts
  // against single-process `next dev`). The leading hypothesis is that
  // this very cluster is the cause: four processes round-robin behind one
  // socket, each with its own in-memory Next.js cache, so a page's SSR and
  // its follow-up RSC request can be served by processes holding different
  // state. Confirming or killing that needs the worker identity attached
  // to individual responses, which is what these headers are for.
  if (process.env.AFLDB_TRACE_REQUESTS === 'on') {
    // createRequire, NOT `await import('node:http')`: an ESM module
    // namespace object is frozen, so assigning to its createServer throws
    // "Cannot assign to read only property 'createServer' of object
    // '[object Module]'" and takes the worker down with it. The CJS view of
    // the same builtin is an ordinary mutable object, and it is the same
    // underlying module instance the standalone server will require.
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    const http = require('node:http');
    const { randomUUID } = await import('node:crypto');
    const { readFileSync } = await import('node:fs');

    const workerId = process.env.AFLDB_WORKER_ID ?? '?';
    // The build the response was rendered by. A sweep spanning a redeploy
    // would otherwise mix two builds' behaviour under one set of numbers.
    let buildId = 'unknown';
    try {
      buildId = readFileSync(new URL('../.next/standalone/.next/BUILD_ID', import.meta.url), 'utf8').trim();
    } catch {
      try {
        buildId = readFileSync(new URL('../.next/BUILD_ID', import.meta.url), 'utf8').trim();
      } catch { /* headers still carry worker and pid, which is the point */ }
    }

    // ISSUE-362 (independent review, 22 Nov 2026): the trace line used to log `req.url`, so a path segment or query value
    // that carries a credential (a token, an email, a search term) reached the service journal independently of Caddy's access-log
    // filter. The sink now carries only a ROUTE CLASS: the first segment when it is a known application route, then up to three
    // further segments replaced with `:x`; the query string and fragment are never logged.
    const TRACE_ROUTE_ROOTS = new Set([
      'admin', 'advanced-search', 'aflw', 'api', 'awards', 'beta', 'brownlow', 'clubs', 'coaches', 'draft', 'grid-solver',
      'hall-of-fame', 'honour-teams', 'match-search', 'matches', 'players', 'privacy', 'records', 'search', 'seasons', 'venues',
      '_next', 'robots.txt', 'sitemap.xml', 'sitemap-index.xml', 'icon.svg', 'opengraph-image',
    ]);
    const routeClass = (rawUrl) => {
      const path = String(rawUrl ?? '').split(/[?#]/, 1)[0];
      const segments = path.split('/').filter(Boolean);
      if (segments.length === 0) return '/';
      const first = TRACE_ROUTE_ROOTS.has(segments[0]) ? segments[0] : ':x';
      const rest = segments.slice(1, 4).map(() => ':x');
      return `/${[first, ...rest].join('/')}${segments.length > 4 ? '/*' : ''}`;
    };

    const createServer = http.createServer.bind(http);
    http.createServer = (...args) => {
      const handler = args.find((arg) => typeof arg === 'function');
      if (!handler) return createServer(...args);
      const options = args.find((arg) => arg && typeof arg === 'object');

      const traced = (req, res) => {
        const requestId = randomUUID();
        const startedAt = Date.now();

        // Set before the handler runs: Next streams, so headers are flushed
        // as soon as the first chunk is written and anything set afterwards
        // would be too late for exactly the responses being measured.
        res.setHeader('x-afldb-worker', workerId);
        res.setHeader('x-afldb-pid', String(process.pid));
        res.setHeader('x-afldb-request-id', requestId);
        res.setHeader('x-afldb-build', buildId);

        res.on('finish', () => {
          // One line per request, journald-visible. Fields are ordered so
          // `journalctl -u afldb | grep '\[trace\]'` is directly parseable.
          console.log(
            `[trace] ts=${new Date(startedAt).toISOString()} worker=${workerId} pid=${process.pid} `
            + `rid=${requestId} build=${buildId} status=${res.statusCode} `
            + `ms=${Date.now() - startedAt} method=${req.method} route=${routeClass(req.url)}`,
          );
        });

        return handler(req, res);
      };

      return options ? createServer(options, traced) : createServer(traced);
    };
  }

  // Each worker runs the standard Next.js standalone server.
  await import('../.next/standalone/server.js');
}
