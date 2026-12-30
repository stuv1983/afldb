/** nt-pick.mts (ISSUE-351 A11): the rookie tool's WRITE FUNCTION on its own, `createManualPickInTransaction`, for one synthetic selection of the disposable rehearsal database.
 * It is not the tool. The tool refuses before this point, because migration 105 does not accept a test account as the acting Super Admin; that rule is left alone.
 * It refuses every database but afldb_v2_wg_test on 127.0.0.1:559xx. */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const postgres = createRequire(join(process.cwd(), 'package.json'))('postgres');
const dsn = process.env.AFLDB_IMPORT_DATABASE_URL ?? 'x:'; const u = new URL(dsn);
if (u.hostname !== '127.0.0.1' || !/^559\d\d$/.test(u.port) || u.pathname !== '/afldb_v2_wg_test') { console.log('refused: not the rehearsal database'); process.exit(9); }
const { createManualPickInTransaction } = await import(pathToFileURL(join(process.cwd(), 'src/db/queries/admin-draft.ts')).href);
const sql = postgres(dsn, { max: 1, connect_timeout: 5, onnotice: () => {} });
let ok = false;
try {
  await sql.begin(async (tx) => {
    const [p] = await tx`SELECT p.id::int AS id FROM players p WHERE NOT EXISTS (SELECT 1 FROM draft_picks d WHERE d.player_id = p.id) ORDER BY p.id LIMIT 1`;
    const r = await createManualPickInTransaction(tx, { playerId: p.id, adminUserId: 1, draftYear: 2010, draftType: 'Rookie', draftKind: 'rookie', pickNumber: 7, clubSlug: 'geelong', detail: null,
      note: 'Synthetic selection of the writer guard rehearsal, never a real row.', confirmed: true });
    if (!r.ok) throw new Error(`refused: ${JSON.stringify(r)}`);
  });
  ok = true; console.log('SAVED');
} catch (e) { console.log(`REFUSED ${(e as Error).message}`); }
await sql.end({ timeout: 5 }).catch(() => {});
process.exit(ok ? 0 : 1);
