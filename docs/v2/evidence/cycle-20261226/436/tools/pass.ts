/**
 * AFLDB-ISSUE-436: one pass over the workload in a fresh process, inside `isolated-pg run <db> --`.
 *   pass.ts time <seed> <out.json>      wall time per item through the application's own client (statement_timeout 5 s)
 *   pass.ts explain <seed> <out.json>   EXPLAIN (ANALYZE, BUFFERS) of every captured statement, statement_timeout 60 s
 *   pass.ts check <seed> <out.json>     item validity only: row counts, no times
 */
import { writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { performance } from 'node:perf_hooks';

import postgres from 'postgres';

export function shuffle<T>(input: readonly T[], seed: number): T[] {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const size = (v: unknown): number => Array.isArray(v) ? v.length : v instanceof Map || v instanceof Set ? v.size
  : v && typeof v === 'object' && 'rows' in v ? (v as { rows: unknown[] }).rows.length : v ? 1 : 0;

async function main(): Promise<void> {
  const [mode, seedRaw, out] = process.argv.slice(2);
  const seed = Number(seedRaw);
  const captured: { q: string; p: unknown[] }[] = [];
  let capturing = false;
  if (mode === 'explain') {
    const make = (url: string, max: number) => postgres(url, {
      max, connect_timeout: 10, connection: { statement_timeout: 60_000 }, onnotice: () => {}, transform: { undefined: null },
      debug: (_c: number, q: string, p: unknown[]) => { if (capturing) captured.push({ q, p: [...p] }); },
    });
    (globalThis as Record<string, unknown>).__afldbSql = make(process.env.DATABASE_URL!, 10);
    (globalThis as Record<string, unknown>).__afldbAuthSql = make(process.env.AFLDB_AUTH_DATABASE_URL!, 3);
  }
  const { sql } = await import('@/db/client');
  const { authSql } = await import('@/db/authClient');
  const { buildWorkload } = await import('./workload');
  const items = shuffle(await buildWorkload(sql as never), seed);
  await Promise.all(Array.from({ length: 10 }, () => sql`SELECT pg_sleep(0.05)`));
  await authSql`SELECT 1`;
  const results: Record<string, unknown>[] = [];
  const plans = postgres(mode === 'explain' ? process.env.AFLDB_TEST_DATABASE_URL! : 'postgres://127.0.0.1:1/none',
    { max: 1, connection: { statement_timeout: 60_000 }, onnotice: () => {} });
  for (const item of items) {
    const load = loadavg()[0];
    capturing = true;
    captured.length = 0;
    const t0 = performance.now();
    let rows = -1; let error: string | null = null;
    try { rows = size(await item.run()); } catch (e) { error = String((e as { code?: string }).code ?? (e as Error).message); }
    const ms = performance.now() - t0;
    capturing = false;
    if (mode === 'time') results.push({ id: item.id, ms: Math.round(ms * 10) / 10, rows, error, load });
    else if (mode === 'check') results.push({ id: item.id, rows, error });
    else {
      const statements = [];
      for (const c of captured.filter((x) => /^\s*(select|with|\()/i.test(x.q))) {
        try {
          const [r] = await plans.unsafe(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${c.q}`, c.p as never[]);
          const plan = (r['QUERY PLAN'] as Record<string, never>[])[0] as Record<string, unknown>;
          const nodes: string[] = [];
          const walk = (n: Record<string, unknown>) => {
            if (n['Relation Name'] || n['Index Name']) nodes.push(`${n['Node Type']}:${n['Relation Name'] ?? ''}${n['Index Name'] ? `/${n['Index Name']}` : ''} est=${n['Plan Rows']} act=${n['Actual Rows']} loops=${n['Actual Loops']}`);
            for (const k of (n.Plans as Record<string, unknown>[] | undefined) ?? []) walk(k);
          };
          const top = plan.Plan as Record<string, unknown>;
          walk(top);
          statements.push({ q: c.q.replace(/\s+/g, ' ').slice(0, 160), planning: plan['Planning Time'], execution: plan['Execution Time'],
            jit: (plan.JIT as { Timing?: { Total?: number } } | undefined)?.Timing?.Total ?? 0,
            hit: top['Shared Hit Blocks'], read: top['Shared Read Blocks'], temp: top['Temp Written Blocks'], cost: top['Total Cost'],
            est: top['Plan Rows'], act: top['Actual Rows'], nodes });
        } catch (e) { statements.push({ q: c.q.replace(/\s+/g, ' ').slice(0, 160), error: String((e as { code?: string }).code ?? (e as Error).message) }); }
      }
      results.push({ id: item.id, ms: Math.round(ms), rows, error, statements });
    }
  }
  writeFileSync(out, JSON.stringify(results));
  await Promise.all([sql.end({ timeout: 2 }), authSql.end({ timeout: 2 }), plans.end({ timeout: 2 })]);
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
