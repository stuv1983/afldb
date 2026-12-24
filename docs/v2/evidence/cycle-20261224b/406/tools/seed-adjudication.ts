// Stream 406 (c24b): two pending AFL API identities (the ISSUE-235 S6 fixture namespace, synthetic) in the PRIVATE app database,
// so the adjudication page has a link form to measure. Run from a checkout through isolated-pg `run afldb_v2_s406app_test`.
import postgres from 'postgres';

import { loadS6Refs, s6ProviderId, seedS6PendingEvidence } from '../../src-tests/afl-api-adjudication-fixtures';

const db = postgres(process.env.AFLDB_TEST_DATABASE_URL as string, { max: 1 });
const [{ name }] = await db<{ name: string }[]>`SELECT current_database() AS name`;
if (name !== 'afldb_v2_s406app_test') throw new Error(`refusing: ${name}`);
const refs = await loadS6Refs(db);
for (const n of [1, 2]) { await seedS6PendingEvidence(db, refs, { providerId: s6ProviderId(n), match: n }); console.log(s6ProviderId(n)); }
await db.end(); process.exit(0);
