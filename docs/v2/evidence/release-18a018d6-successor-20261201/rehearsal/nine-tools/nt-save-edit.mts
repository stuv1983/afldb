/** nt-save-edit.mts MATCH_ID LABEL [prove] (ISSUE-351 A11): the event-label tool's WRITE PATH on its own, `saveEdit`, for one synthetic match of the disposable
 * rehearsal database. It is not the tool and it is no way around the tool's approval: it refuses every database but afldb_v2_wg_test on 127.0.0.1:559xx.
 * "prove" passes the writer proof of the corrected tool (tools/v2/gap029-writer-identity.ts, present only on that branch). */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const u = new URL(process.env.AFLDB_IMPORT_DATABASE_URL ?? 'x:');
if (u.hostname !== '127.0.0.1' || !/^559\d\d$/.test(u.port) || u.pathname !== '/afldb_v2_wg_test') { console.log('refused: not the rehearsal database'); process.exit(9); }
const load = (p: string) => import(pathToFileURL(join(process.cwd(), p)).href);
const { saveEdit } = await load('src/db/queries/data-edits.ts');
const { sql } = await load('src/db/client.ts');
let options: object | undefined;
if (process.argv[4] === 'prove') {
  const { readWriterFacts, writerIdentityProblem } = await load('tools/v2/gap029-writer-identity.ts');
  const [t] = await sql`SELECT current_database() AS database, c.system_identifier::text AS "systemIdentifier", d.oid::text AS "databaseOid", current_setting('cluster_name') AS "clusterName"
    FROM pg_control_system() c CROSS JOIN pg_database d WHERE d.datname = current_database()`;
  options = { proveWriter: async (tx: unknown) => { const p = writerIdentityProblem(await readWriterFacts(tx), t); if (p) throw new Error(p); } };
}
const r = await saveEdit({ entityKey: 'matches', rowId: Number(process.argv[2]), groupKey: 'match_event', raw: { match_event: process.argv[3] }, adminUserId: 1, note: 'Synthetic label of the writer guard rehearsal, never production' }, options);
console.log(r.ok ? 'SAVED' : `REFUSED ${r.error}`);
await sql.end({ timeout: 5 }).catch(() => {});
process.exit(r.ok ? 0 : 1);
