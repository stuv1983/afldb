/**
 * Populated-ledger rollback rehearsal: content, identity, sequence, relationship and public-result
 * fingerprints of the V2 ledgers and the canonical rows they audit. Read-only. It describes a database
 * whose V2 tables are absent too (the state after the documented reversal), so the same command records
 * before-reversal, after-reversal and after-recovery.
 *
 *   node --import tsx tools/v2/rollback-fingerprint.ts <out.json>          (via tools/v2/isolated-pg.ts run)
 *   node --import tsx tools/v2/rollback-fingerprint.ts --compare <a.json> <b.json>
 *
 * Row content is hashed as `row::text` ordered by id, so a jsonb, timestamp or NULL difference is a
 * different hash. The output holds counts and digests only (no row values).
 *
 * AFLDB-ISSUE-362 (the repository is public): the authentication tables (auth_audit_log, auth_users) are
 * recorded in <out.json> as { rows, digest: 'host-only' }; their real digests go to the 0600 sidecar
 * <out>.host-only.json, which must stay on the host. --compare compares the sidecars and prints only
 * "host-only <table>: EQUAL|DIFFER". If a fingerprint has host-only tables and either sidecar is missing, the
 * result is NOT COMPARED (exit 3), never IDENTICAL; --allow-missing-host-only accepts that explicitly and the
 * verdict then names the tables that were not compared.
 *
 *   node --import tsx tools/v2/rollback-fingerprint.ts --compare <a.json> <b.json> [--allow-missing-host-only]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import postgres from 'postgres';

import { checkIsolatedTestDsn } from '@afldb/domain';

import { HOST_ONLY_FILE, isSensitiveTable } from '../dev/evidence-check.mjs';

const LEDGERS = [
  { table: 'award_proposals', references: ['revision_of_id', 'created_by'] },
  { table: 'award_proposal_decisions', references: ['proposal_id', 'admin_user_id'] },
  { table: 'derived_award_results', references: ['supersedes_id', 'published_by'] },
  { table: 'brownlow_eligibility_decisions', references: ['supersedes_id', 'decided_by'] },
  { table: 'derived_award_projections', references: ['derived_award_result_id', 'projected_by'] },
] as const;
const MARKER = 'rb-pop';

type Digest = { rows: number; digest: string };
const digestOf = (rows: Digest[]): Digest => rows[0] ?? { rows: 0, digest: 'absent' };

/** Real digests of the sensitive tables of the last fingerprint() call; written only to the host-only sidecar. */
const hostOnly: Record<string, Digest> = {};

/** The sidecar beside an output path: a.json -> a.host-only.json. */
export const hostOnlyPath = (out: string): string => `${out.replace(/\.json$/i, '')}.host-only.json`;

/** EQUAL/DIFFER per sensitive table; never a value. */
export function compareHostOnly(a: Record<string, Digest>, b: Record<string, Digest>): string[] {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map((table) =>
    `host-only ${table}: ${JSON.stringify(a[table]) === JSON.stringify(b[table]) ? 'EQUAL' : 'DIFFER'}`);
}

async function fingerprint(): Promise<Record<string, unknown>> {
  const url = process.env.AFLDB_OWNER_DATABASE_URL ?? '';
  if (process.env.AFLDB_V2_ISOLATED_PG !== '1' || checkIsolatedTestDsn(url, Number(process.env.AFLDB_V2_ISOLATED_PORT)).length > 0) {
    throw new Error('Refused: run through tools/v2/isolated-pg.ts against an isolated afldb_v2_*_test database');
  }
  const sql = postgres(url, { max: 1, onnotice: () => {}, connection: { default_transaction_read_only: true } });
  try {
    const hash = async (query: string): Promise<Digest> => digestOf(await sql.unsafe(query) as unknown as Digest[]);
    const present = async (table: string) => (await sql.unsafe(`SELECT to_regclass('public.${table}') IS NOT NULL AS ok`))[0].ok as boolean;
    const out: Record<string, unknown> = { database: new URL(url).pathname.slice(1) };
    const ledgers: Record<string, unknown> = {};
    for (const { table, references } of LEDGERS) {
      if (!(await present(table))) { ledgers[table] = { present: false }; continue; }
      const sequence = (await sql.unsafe(`SELECT pg_get_serial_sequence('public.${table}', 'id') AS name`))[0].name as string;
      const [state] = await sql.unsafe(`SELECT last_value::text AS last_value, is_called FROM ${sequence}`);
      const [max] = await sql.unsafe(`SELECT coalesce(max(id), 0)::text AS max FROM ${table}`);
      ledgers[table] = {
        present: true,
        content: await hash(`SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) AS digest FROM ${table} t`),
        identity: await hash(`SELECT count(*)::int AS rows, md5(coalesce(string_agg(t.id::text, ',' ORDER BY t.id), '')) AS digest FROM ${table} t`),
        relationships: await hash(`SELECT count(*)::int AS rows, md5(coalesce(string_agg(concat_ws('/', t.id${references.map((r) => `, t.${r}`).join('')}), ',' ORDER BY t.id), '')) AS digest FROM ${table} t`),
        sequence: { name: sequence, lastValue: state.last_value, isCalled: state.is_called, maxId: max.max },
      };
    }
    out.ledgers = ledgers;

    const canonical: Record<string, Digest> = {};
    const q = async (name: string, query: string) => {
      const value = await hash(query);
      if (isSensitiveTable(name) && /^[0-9a-f]{32}$/.test(value.digest)) {
        hostOnly[name] = value;
        canonical[name] = { rows: value.rows, digest: 'host-only' };
      } else {
        canonical[name] = value;
      }
    };
    await q('awards', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) AS digest FROM awards t`);
    await q('award_winners', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) AS digest FROM award_winners t`);
    await q('data_overrides_award_winners', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) AS digest FROM data_overrides t WHERE entity_type = 'award_winners'`);
    await q('data_edits', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) AS digest FROM data_edits t`);
    await q('auth_audit_log', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) AS digest FROM auth_audit_log t`);
    // The local runtime check adds two sessioned fixture identities (local-release-*); they are reported apart so
    // a change to any other account, hash or credential is visible.
    await q('auth_users', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) AS digest FROM auth_users t WHERE t.email NOT LIKE 'local-release-%@example.invalid'`);
    await q('auth_users_runtime_fixtures', `SELECT count(*)::int AS rows, 'n/a' AS digest FROM auth_users t WHERE t.email LIKE 'local-release-%@example.invalid'`);
    await q('brownlow_season_votes', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.season, t.player_id), '')) AS digest FROM brownlow_season_votes t`);
    await q('brownlow_round_votes', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, '|' ORDER BY t.id), '')) AS digest FROM brownlow_round_votes t`);
    out.canonical = canonical;

    // Public results: the winner sets the public award and Brownlow queries read.
    const pub: Record<string, Digest> = {};
    const p = async (name: string, query: string) => { pub[name] = await hash(query); };
    await p('brownlow_winners', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(season || ':' || player_id, ',' ORDER BY season, player_id), '')) AS digest FROM brownlow_season_votes WHERE is_winner`);
    await p('synthetic_award_winners', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(w.id || ':' || a.slug || ':' || w.season || ':' || coalesce(w.player_id::text, '') || ':' || w.status || ':' || coalesce(w.votes::text, ''), ',' ORDER BY w.id), '')) AS digest
      FROM award_winners w JOIN awards a ON a.id = w.award_id WHERE a.slug LIKE '${MARKER}-%'`);
    await p('coleman_published_season', `SELECT count(*)::int AS rows, md5(coalesce(string_agg(w.id || ':' || w.season || ':' || coalesce(w.player_id::text, '') || ':' || w.status, ',' ORDER BY w.id), '')) AS digest
      FROM award_winners w JOIN awards a ON a.id = w.award_id WHERE a.slug = 'coleman' AND w.season >= 2095`);
    out.publicResults = pub;

    // Cross-references that cross the V2 / canonical boundary. A dropped ledger leaves them dangling.
    const refs: Record<string, unknown> = {};
    const r = async (name: string, query: string) => { refs[name] = (await sql.unsafe(query))[0]; };
    // Absent ledger: every curated link in data_edits dangles (resolvable 0).
    await r('data_edits_curated_proposal_links', `SELECT count(*)::int AS total, 0::int AS resolvable
        FROM data_edits WHERE new_values ? 'curated_proposal_id'`);
    if (await present('award_proposals')) {
      await r('data_edits_curated_proposal_links', `SELECT count(*)::int AS total,
          count(*) FILTER (WHERE EXISTS (SELECT 1 FROM award_proposals p WHERE p.id = (e.new_values->>'curated_proposal_id')::bigint))::int AS resolvable
          FROM data_edits e WHERE e.new_values ? 'curated_proposal_id'`);
      await r('approved_proposals_to_overrides', `SELECT count(*)::int AS total,
          count(*) FILTER (WHERE EXISTS (SELECT 1 FROM data_overrides o WHERE o.entity_type = 'award_winners' AND o.entity_key = p.approved_entity_key))::int AS resolvable
          FROM award_proposals p WHERE p.approved_entity_key IS NOT NULL`);
    }
    if (await present('derived_award_projections')) {
      await r('projection_actions_to_winners', `SELECT count(*)::int AS total,
          count(*) FILTER (WHERE EXISTS (SELECT 1 FROM award_winners w WHERE w.id = (a->>'awardWinnerId')::bigint))::int AS resolvable
          FROM derived_award_projections d, jsonb_array_elements(d.actions) a`);
    }
    out.references = refs;
    return out;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/** Differences between two fingerprints; `ignore` names top-level sections to skip (e.g. a deliberate change). */
export function diff(a: unknown, b: unknown, path = ''): string[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
    // Two copies of the same state differ in database name only.
    if (path === '') keys.delete('database');
    return [...keys].flatMap((key) => diff((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}/${key}`));
  }
  return [`${path}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`];
}

/** Tables recorded as host-only in a fingerprint (any depth). */
export function hostOnlyTables(fp: unknown, path = ''): string[] {
  if (!fp || typeof fp !== 'object') return [];
  const record = fp as Record<string, unknown>;
  if (record.digest === 'host-only') return [path.split('/').pop() ?? path];
  return Object.entries(record).flatMap(([key, value]) => hostOnlyTables(value, `${path}/${key}`));
}

export type CompareResult = { lines: string[]; exitCode: 0 | 1 | 3 };
/**
 * The --compare verdict. IDENTICAL (exit 0) only when every recorded difference is absent AND every host-only
 * table was compared; a missing sidecar is NOT COMPARED (exit 3) unless the caller explicitly allows it.
 */
export function compareFingerprints(input: {
  a: unknown; b: unknown;
  aHost?: Record<string, Digest> | null; bHost?: Record<string, Digest> | null;
  allowMissingHostOnly?: boolean;
}): CompareResult {
  const lines: string[] = [];
  const differences = diff(input.a, input.b);
  const expected = [...new Set([...hostOnlyTables(input.a), ...hostOnlyTables(input.b)])].sort();
  let uncompared: string[] = [];
  if (input.aHost && input.bHost) {
    const host = compareHostOnly(input.aHost, input.bHost);
    lines.push(...host);
    differences.push(...host.filter((line) => line.endsWith('DIFFER')));
    uncompared = expected.filter((table) => !(table in input.aHost!) || !(table in input.bHost!));
  } else {
    uncompared = expected;
  }
  if (uncompared.length) lines.push(`host-only digests NOT COMPARED for ${uncompared.join(', ')} (a .host-only.json sidecar is missing or incomplete)`);
  lines.push(...differences.filter((line) => !line.startsWith('host-only ')));
  if (differences.length) {
    lines.push(`${differences.length} DIFFERENCES${uncompared.length ? ` (and ${uncompared.length} host-only table(s) NOT COMPARED)` : ''}`);
    return { lines, exitCode: 1 };
  }
  if (uncompared.length && !input.allowMissingHostOnly) {
    lines.push('NOT COMPARED: the recorded parts are identical, but the authentication tables were not compared (exit 3; --allow-missing-host-only accepts this explicitly)');
    return { lines, exitCode: 3 };
  }
  lines.push(uncompared.length ? `IDENTICAL EXCEPT NOT COMPARED: ${uncompared.join(', ')} (accepted by --allow-missing-host-only)` : 'IDENTICAL');
  return { lines, exitCode: 0 };
}

const readHost = (path: string): Record<string, Digest> | null => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null);

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const allowMissingHostOnly = args.includes('--allow-missing-host-only');
  const [first, a, b] = args.filter((arg) => arg !== '--allow-missing-host-only');
  if (first === '--compare') {
    if (!a || !b) throw new Error('usage: rollback-fingerprint.ts --compare <a.json> <b.json> [--allow-missing-host-only]');
    const result = compareFingerprints({
      a: JSON.parse(readFileSync(a, 'utf8')), b: JSON.parse(readFileSync(b, 'utf8')),
      aHost: readHost(hostOnlyPath(a)), bHost: readHost(hostOnlyPath(b)), allowMissingHostOnly,
    });
    for (const line of result.lines) console.log(line);
    process.exitCode = result.exitCode;
    return;
  }
  if (!first) throw new Error('usage: rollback-fingerprint.ts <out.json> | --compare <a.json> <b.json>');
  const result = await fingerprint();
  writeFileSync(first, `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  const sidecar = hostOnlyPath(first);
  if (!HOST_ONLY_FILE.test(sidecar)) throw new Error('internal: host-only sidecar name');
  writeFileSync(sidecar, `${JSON.stringify(hostOnly, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
  console.log(`fingerprint written: ${first} (authentication digests host-only in ${sidecar}; never commit it)`);
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === resolve(fileURLToPath(import.meta.url)).toLowerCase()) {
  main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 2; });
}
