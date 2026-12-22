/** BP-2025-ELIGIBILITY-v1 against the authentic 2025 snapshot and the twelve approved rulings.
 *
 * Dedicated disposable clone ONLY (the same discipline as v2-brownlow-production-correction.test.ts): it refuses to
 * run anywhere but the named marked isolated database, with migrations 116 and 117 installed. The rulings are applied
 * here, in the labelled isolated copy, through the guarded correction runner with a SYNTHETIC approval; nothing here
 * is, or can be mistaken for, production authority.
 *
 * AFLDB-ISSUE-412 round 2 (owner decision of 2026-12-22): the retained 2025 Brownlow template and every copy of the
 * 2025 AFL API acquisition of 2026-10-20 are owner-withheld ISSUE-331 derivatives; this suite is NOT to be cloned from,
 * restored from or fed by them. The clean seeded base (migrations 116/117 included) holds all twelve durable identities
 * and their 2025 season totals (14,7,6,5,4,3,3,3,2,2,2,1), but under DIFFERENT numeric player ids than the original
 * hard-coded table, and it holds no `staging.afl_api_brownlow_vote` rows, so no provider `eligible` flag.
 *
 * DEDICATED-DATABASE GATE. The whole suite is a declared skip (title names the dedicated step) on any database but the
 * one named below, read from the DSN the way tests/integration/settle-afl-api.test.ts reads it for OD-5 (per-file mode
 * redirects the DSN to an `afldb_v2_pf_*_test` copy). ON the dedicated name every guard below still throws. A skip is
 * never a pass; the suite must still refuse to run anywhere but its dedicated clone.
 *
 * PER-CASE STATUS. TWELVE is resolved in `beforeAll` from each player's durable `afltables:players/X/Name.html`
 * identity (exactly one player per identity), so the ids are the clone's own, never hard-coded. Case 2 (apply the twelve
 * rulings, raw votes untouched) runs on the clean clone and now computes its own raw-vote baseline instead of relying on
 * case 1. Cases 1 and 3 need the provider flags (188 entries, 12 false) and are BLOCKED on an owner decision
 * (AFLDB-ISSUE-413). Owner decision of 2026-12-22 (fresh acquisition and re-pin): they run when
 * AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT names the re-pinned public 2025 acquisition and the clone was prepared from it with
 * tools/dev/prepare-brownlow-2025-rehearsal.ts (the leaderboard's provider flags then come from the fresh, re-pinned
 * response); their bodies and assertions are unchanged. Synthetic provider rows must never be used to meet these
 * historical-parity pins.
 */
import './guard';

import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { postgresExecutor } from '@afldb/db';

import { applyBrownlowCorrection, correctionBaseline, planBrownlowCorrection,
  type CorrectionApproval, type CorrectionPlan, type CorrectionRequest, type CorrectionTarget, type FreshBackup } from '@/db/queries/brownlow-production-correction';
import { determineBrownlowSeasonForAdmin, type BrownlowDeterminationView, type OperationsDeps } from '@/lib/admin/operations-centre';
import type { AdminUser } from '@/lib/auth/session';
import { loadSeasonRegistry } from '@/lib/seasons/sealed-seasons';

import { databaseOf } from '../../tools/db/rebuild-test';

vi.mock('@/lib/auth/session', () => ({ audit: vi.fn(async () => undefined), requireCapability: vi.fn() }));

const DB = 'afldb_v2_brownlow_tristate_twelve_test';
// Declared skip, never a file-level failure; the name is read from the DSN as the OD-5 gate in settle-afl-api.test.ts does.
const DEDICATED_ACTIVE = databaseOf(process.env.AFLDB_TEST_DATABASE_URL as string) === DB;
const DEDICATED_STEP = `[runs in the dedicated Brownlow step on ${DB}; docs/testing.md]`;
// Cases 1 and 3 need the provider eligible flags of the re-pinned 2025 AFL API rehearsal sources (AFLDB-ISSUE-413).
const OWNER_INPUT = Boolean(process.env.AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT);
const BLOCKED = '[blocked: needs the re-pinned 2025 AFL API rehearsal sources (AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT) and a prepared clone; AFLDB-ISSUE-413] ';
const blockedTitle = (title: string) => (OWNER_INPUT ? title : `${BLOCKED}${title}`);
const sql = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
const executor = postgresExecutor(sql);
const revision = 'a'.repeat(40); // synthetic approval; NEVER a production execution authority
const registry = loadSeasonRegistry();
let target: CorrectionTarget;
let backup: FreshBackup;
const context = () => ({ revision, now: new Date().toISOString(), registry });
const approval = (p: CorrectionPlan): CorrectionApproval => ({ planDigest: p.digest, target, revision, operation: p.request.operation,
  seasons: p.request.seasons, source: 'afl_api', approvedAt: new Date().toISOString(), expiresAt: p.expiresAt,
  reference: 'SYNTHETIC isolated runner rehearsal approval; never live authority', rulings: p.request.rulings });
const plan = async (request: CorrectionRequest) => planBrownlowCorrection(executor, request,
  { target, backup: { ...backup, baselineDigest: await correctionBaseline(executor) }, ...context() });

/** The twelve approved 2025 rulings (docs/v2/brownlow-eligibility-ruling-2026-10-20.md): durable identity path and citation. */
const TWELVE_RULINGS: Array<[string, string]> = [
  ['T/Toby_Greene', 'https://www.afl.com.au/news/1427225'],
  ['T/Tristan_Xerri', 'https://www.afl.com.au/news/1365899'],
  ['Z/Zac_Bailey', 'https://www.afl.com.au/news/1365899'],
  ['R/Rory_Laird', 'https://www.afl.com.au/news/1388249'],
  ['S/Sam_Durham', 'https://www.afl.com.au/news/1354977'],
  ['D/Dan_Houston', 'https://www.afl.com.au/news/1305410'],
  ['D/Dylan_Shiel', 'https://www.afl.com.au/news/1388249'],
  ['P/Patrick_Voss', 'https://www.afl.com.au/news/1300516'],
  ['L/Liam_Baker', 'https://www.afl.com.au/news/1403587'],
  ['O/Ollie_Wines', 'https://www.afl.com.au/news/1396382'],
  ['S/Shannon_Neale', 'https://www.afl.com.au/news/1398164'],
  ['J/James_Peatling', 'https://www.afl.com.au/news/1305410'],
];
/** [archive id, identity path, citation]: the archive-local ids are resolved from the durable identity in `beforeAll`. */
let TWELVE: Array<[number, string, string]> = [];

/** The one player carrying an AFL Tables profile identity (`players/<path>.html`), the way resolvePlayerIdentity reads it. */
async function archivePlayerId(path: string): Promise<number> {
  const rows = await sql`SELECT DISTINCT e.player_id::int AS id FROM external_identities e JOIN sources s ON s.id = e.source_id
    WHERE s.key = 'afltables' AND e.match_method = 'afltables_profile_url' AND e.status IN ('unique', 'resolved')
      AND e.player_id IS NOT NULL AND e.external_id = ${`players/${path}.html`}`;
  expect(rows, `exactly one player must carry afltables:players/${path}.html`).toHaveLength(1);
  return rows[0].id as number;
}

const admin: AdminUser = { id: 1, email: 'rehearsal@example.invalid', role: 'super_admin', canManageAdmins: true, mustChangePassword: false };
const deps = (): Partial<OperationsDeps> => ({
  withExecutor: (work) => work(executor), loadRegistry: () => registry, now: () => new Date('2026-10-20T12:00:00Z'),
});
async function determine2025(): Promise<BrownlowDeterminationView> {
  const result = await determineBrownlowSeasonForAdmin(admin, { season: 2025 }, deps());
  if (!result.ok) throw new Error(`determine refused: ${result.code}`);
  return result.view;
}
const rawVotes = async () => (await sql`SELECT md5(
  (SELECT string_agg(r::text, '|' ORDER BY r.id) FROM brownlow_round_votes r) || '#'
  || (SELECT string_agg((to_jsonb(b) - 'is_winner' - 'is_ineligible' - 'eligible_rank')::text, '|' ORDER BY b.season, b.player_id)
        FROM brownlow_season_votes b WHERE b.season = 2025) || '#'
  || coalesce((SELECT string_agg(v::text, '|' ORDER BY v.provider_match_id, v.provider_player_id) FROM staging.afl_api_brownlow_vote v), '')) AS hash`)[0].hash as string;

const beforeAllDedicated = () => beforeAll(async () => {
  if (process.env.AFLDB_V2_ISOLATED_PG !== '1') throw new Error('Marked isolated launcher required');
  const [row] = await sql`SELECT current_database() AS database, current_user AS "user", c.system_identifier::text AS "systemIdentifier",
    d.oid::text AS "databaseOid", current_setting('cluster_name') AS "clusterName", shobj_description(d.oid,'pg_database') AS "databaseComment"
    FROM pg_control_system() c CROSS JOIN pg_database d WHERE d.datname = current_database()`;
  if (row.database !== DB) throw new Error('Dedicated 2025 twelve-ruling clone required');
  const url = new URL(process.env.AFLDB_TEST_DATABASE_URL!);
  target = { host: url.hostname, port: Number(url.port), ...row } as CorrectionTarget;
  backup = { target, baselineDigest: '0'.repeat(64), sha256: 'b'.repeat(64), restoreEvidenceSha256: 'c'.repeat(64),
    capturedAt: new Date().toISOString(), restoredAt: new Date().toISOString() };
  await sql`SELECT 1 FROM brownlow_correction_receipts LIMIT 1`;
  await sql`SELECT 1 FROM information_schema.columns WHERE table_schema = 'staging' AND table_name = 'afl_api_brownlow_vote'
    AND column_name = 'eligible' AND is_nullable = 'YES'`.then((rows) => { if (rows.length !== 1) throw new Error('migration 117 not installed'); });
  if (OWNER_INPUT) {
    const [staged] = await sql`SELECT count(*)::int AS n FROM staging.afl_api_brownlow_vote WHERE season = 2025`;
    if (staged.n === 0) throw new Error('AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT is set but the clone holds no staged 2025 votes: run tools/dev/prepare-brownlow-2025-rehearsal.ts under isolated-pg run first');
  }
  TWELVE = [];
  for (const [path, citation] of TWELVE_RULINGS) TWELVE.push([await archivePlayerId(path), path, citation]);
  expect(new Set(TWELVE.map(([id]) => id)).size).toBe(12);
});
afterAll(async () => { await sql.end({ timeout: 5 }); });

(DEDICATED_ACTIVE ? describe.sequential : describe.skip)(`${DEDICATED_ACTIVE ? '' : `${DEDICATED_STEP} `}authentic 2025 snapshot and the twelve approved rulings (labelled isolated copy)`, () => {
  beforeAllDedicated();

  let winnersBefore: number[] = [];
  let rawBefore = '';

  it.runIf(OWNER_INPUT)(blockedTitle('before any ruling: explicit provider flags are read with provenance; the twelve provider-ineligible players disagree with their unevaluated stored rows and stay unresolved'), async () => {
    const view = await determine2025();
    const leaderboard = view.determination.rawLeaderboard;
    expect(leaderboard).toHaveLength(188);
    // The raw vote totals are kept for everyone, in vote order.
    expect(leaderboard.map((e) => e.votes)).toEqual([...leaderboard.map((e) => e.votes)].sort((a, b) => b - a));
    const states = new Map<string, number>();
    for (const entry of leaderboard) states.set(entry.eligibility.status, (states.get(entry.eligibility.status) ?? 0) + 1);
    // No unknown is invented: every player has an explicit provider value; the twelve provider-false players are unresolved.
    expect(states.get('missing') ?? 0).toBe(0);
    expect(view.determination.unresolvedPlayers.map((p) => p.playerId).sort((a, b) => a - b)).toEqual(TWELVE.map(([id]) => id).sort((a, b) => a - b));
    expect(leaderboard.find((e) => e.playerId === TWELVE[0][0])?.eligibility.detail.providerProvenance).toMatchObject({ source: 'afl_api' });
    // None of the twelve is the leader, so the winner is determined even while the twelve are unresolved.
    expect(view.determination.status).toBe('determined');
    expect(view.determination.rankingDeterminate).toBe(false);
    winnersBefore = view.determination.winners.map((w) => w.playerId);
    expect(winnersBefore.length).toBeGreaterThan(0);
    expect(winnersBefore.some((id) => TWELVE.some(([t]) => t === id))).toBe(false);
  }, 120_000);

  it('applies the twelve approved rulings through the guarded runner (all or nothing, replayable) without touching a raw vote', async () => {
    // Own raw-vote baseline (never inherited from the blocked provider-flag case): the rulings must change no raw vote.
    rawBefore = await rawVotes();
    expect(rawBefore).toMatch(/^[0-9a-f]{32}$/);
    const [actor] = await sql`INSERT INTO auth_users (email, role) VALUES ('brownlow-twelve-synthetic@example.invalid', 'super_admin') RETURNING id`;
    const rulings = TWELVE.map(([playerId, path, citation]) => ({
      playerId, identity: `afltables:players/${path}.html`, verdict: 'ineligible' as const, citation,
      note: `SYNTHETIC isolated rehearsal of the approved 2025 ruling for player ${playerId}; no production authority.`, expectedCurrentDecisionId: null,
    }));
    const p = await plan({ operation: 'eligibility', seasons: [2025], actorId: actor.id, rulings });
    await applyBrownlowCorrection(executor, p, approval(p), context());
    expect((await applyBrownlowCorrection(executor, p, approval(p), context()) as { replay: boolean }).replay).toBe(true);
    const decisions = await sql`SELECT verdict, basis, player_id_at_decision::int AS id FROM brownlow_eligibility_decisions WHERE decided_by = ${actor.id}`;
    expect(decisions).toHaveLength(12);
    expect(decisions.every((d) => d.verdict === 'ineligible' && d.basis === 'audited_correction')).toBe(true);
    expect(await rawVotes()).toBe(rawBefore);
  }, 300_000);

  it.runIf(OWNER_INPUT)(blockedTitle('after the rulings: audited decisions take precedence, every rank is determinate, the winner is unchanged and the published flags agree'), async () => {
    const view = await determine2025();
    expect(view.determination.status).toBe('determined');
    expect(view.determination.rankingDeterminate).toBe(true);
    expect(view.determination.unresolvedPlayers).toEqual([]);
    expect(view.determination.winners.map((w) => w.playerId)).toEqual(winnersBefore);
    const byId = new Map(view.determination.rawLeaderboard.map((e) => [e.playerId, e]));
    for (const [id] of TWELVE) {
      expect(byId.get(id)?.eligibility).toMatchObject({ status: 'ineligible', source: 'admin_decision' });
      expect(byId.get(id)?.eligibleRank).toBeNull();
    }
    // `excludedIneligible` lists only the ineligible players the winner walk passed over; none of the twelve outpolled the winner.
    expect(view.determination.excludedIneligible).toEqual([]);
    // The stored table now carries exactly those twelve ineligible flags, and competition ranks over the other 176.
    const stored = await sql`SELECT count(*) FILTER (WHERE is_ineligible)::int AS ineligible,
      count(*) FILTER (WHERE NOT is_ineligible AND eligible_rank IS NULL)::int AS unranked,
      count(*) FILTER (WHERE is_winner)::int AS winners
      FROM brownlow_season_votes WHERE season = 2025`;
    expect(stored[0]).toMatchObject({ ineligible: 12, unranked: 0, winners: winnersBefore.length });
    expect(view.storedFlagCheck.state).toBe('agrees');
    expect(await rawVotes()).toBe(rawBefore);
  }, 120_000);
});
