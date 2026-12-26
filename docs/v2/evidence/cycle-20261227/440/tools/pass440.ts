/**
 * AFLDB-ISSUE-440: one pass in a fresh process, inside `isolated-pg run <db> --`: the ISSUE-436 workload plus queries on the
 * tables the importers name. Wall time per item through the application's own client; `explain` adds the plan shape.
 *   pass440.ts time|explain <seed> <out.json>
 */
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

import postgres from 'postgres';

async function main(): Promise<void> {
  const [mode, seedRaw, out] = process.argv.slice(2);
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
  const { buildWorkload } = await import('../../../cycle-20261226/436/tools/workload');
  const aw = await import('@/db/queries/awards');
  const dr = await import('@/db/queries/draft');
  const br = await import('@/db/queries/brownlow');
  const items = await buildWorkload(sql as never);
  const [club] = await sql<{ id: number }[]>`SELECT id::int AS id FROM clubs WHERE slug = 'carlton'`;
  const [player] = await sql<{ id: number }[]>`SELECT player_id::int AS id FROM player_career_stats ORDER BY games DESC, player_id LIMIT 1`;
  items.push(
    { id: 'awards.list', run: () => aw.listAwards() },
    { id: 'awards.hall_of_fame', run: () => aw.listHallOfFame({} as never) },
    { id: 'awards.player', run: () => aw.getPlayerHonours(player.id) },
    { id: 'awards.club', run: () => aw.getClubHonours(club.id) },
    { id: 'awards.captains', run: () => aw.getClubCaptains(club.id) },
    { id: 'draft.years', run: () => dr.getDraftYears() },
    { id: 'draft.player', run: () => dr.getPlayerDraftHistory(player.id) },
    { id: 'brownlow.winners', run: () => br.getBrownlowWinners({} as never) },
    { id: 'brownlow.season', run: () => br.getBrownlowSeasonCount(2024) },
    { id: 'brownlow.career', run: () => br.getBrownlowCareerLeaders({} as never) },
  );
  let s = Number(seedRaw) >>> 0;
  const next = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  await Promise.all(Array.from({ length: 10 }, () => sql`SELECT pg_sleep(0.05)`));
  const plans = mode === 'explain' ? postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, connection: { statement_timeout: 60_000 }, onnotice: () => {} }) : null;
  const results: Record<string, unknown>[] = [];
  for (const item of items) {
    captured.length = 0; capturing = true;
    const t = performance.now(); let error: string | null = null;
    try { await item.run(); } catch (e) { error = String((e as { code?: string }).code ?? (e as Error).message).slice(0, 200); }
    const ms = Math.round((performance.now() - t) * 10) / 10; capturing = false;
    if (!plans) { results.push({ id: item.id, ms, error }); continue; }
    const shapes: string[] = []; let blocks = 0;
    for (const c of captured.filter((x) => /^\s*(select|with|\()/i.test(x.q))) {
      try {
        const [r] = await plans.unsafe(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${c.q}`, c.p as never[]);
        const top = (r['QUERY PLAN'] as { Plan: Record<string, unknown> }[])[0].Plan;
        blocks += Number(top['Shared Hit Blocks']) + Number(top['Shared Read Blocks']);
        const walk = (n: Record<string, unknown>): string => `${n['Node Type']}${n['Index Name'] ? `:${n['Index Name']}` : n['Relation Name'] ? `:${n['Relation Name']}` : ''}(${((n.Plans as Record<string, unknown>[] | undefined) ?? []).map(walk).join(',')})`;
        shapes.push(walk(top));
      } catch (e) { shapes.push(`error ${String((e as { code?: string }).code)}`); }
    }
    results.push({ id: item.id, error, blocks, shapes });
  }
  writeFileSync(out, JSON.stringify(results));
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
