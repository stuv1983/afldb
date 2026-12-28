import './guard';

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import {
  createManualPick, saveManualPick, saveSourcePickFields, supersedeManualPickBySourceRow,
} from '@/db/queries/admin-draft';
import {
  acceptBacklogDiscrepancyLocked, listBacklogDiscrepancies, listConfirmedUnlinkedIdentities,
  readConfirmedUnlinkedPickIds, reopenDiscrepancyLocked,
} from '@/db/queries/player-discrepancies';
import { confirmUnlinked, resolveLink, resolveLockedLink } from '@/db/queries/player-links';

import { lockDraftTables, unlockDraftTables } from './draft-lock';
import { createImportRoleParityHarness } from './import-role-parity';
import { resolveTestPython } from '../python-interpreter';
import { requireSourceSnapshot } from '../source-snapshots';
import { REPLAYABLE_ACCEPTANCES_SQL, UNLEDGERED_RESOLUTIONS_SQL } from '../../src/lib/data-issue-adjudication';
import { replayDataIssueAdjudications } from '../../tools/migration/replay_data_issue_adjudications';

/*
 * TEST DATABASE SAFETY — this must run before anything imports a production helper.
 *
 * tests/setup.ts redirects DATABASE_URL to afldb_test and refuses any value that does
 * not end in `_test`. It does NOT touch AFLDB_IMPORT_DATABASE_URL, and the repository's
 * .env sets that to afldb_dev. Production helpers that open their own import-role
 * connection read it directly — `resolveLink` does exactly that at
 * src/db/queries/player-links.ts:481 — so without this redirect an in-process admin
 * mutation issued by a test would land in afldb_dev.
 *
 * The module-level redirect is the established convention in this directory
 * (awards-reload-links.test.ts:39, first-kick-goal-reload-links.test.ts:46,
 * data-editor.test.ts:9).
 */
process.env.AFLDB_IMPORT_DATABASE_URL = process.env.AFLDB_TEST_DATABASE_URL;

/**
 * AFLDB-ISSUE-093 Stage B2-4/5 — behavioural proofs for the SUPPORTED DraftGuru
 * importer, tools/rebuild/draftguru/import_draftguru.py.
 *
 * This is the supported successor to tests/integration/draft-reload-links.test.ts, which
 * B2-7 retired along with the legacy importer it drove. That suite could only run when
 * AFLDB_LEGACY_SQLITE was present, which is exactly the coupling ISSUE-093 exists to
 * remove. Every invariant it protected is carried here — migration-069 stable person and
 * pick identity, source ownership, manual link preservation, confirmed_unlinked,
 * contradictory-decision refusal, foreign-row preservation and idempotence — mapped
 * one-for-one in issues/closed/AFLDB-ISSUE-093-DRAFTGURU-B2-HANDOFF.md §89.
 *
 * Everything here runs against afldb_test (tests/setup.ts enforces the _test
 * allowlist) and holds the shared draft advisory lock, because it reconciles the
 * real 6,810-row draft population that release-gates.test.ts also counts.
 *
 * Prerequisites, asserted rather than assumed — the suite SKIPS with a clear reason
 * when they are absent:
 *   * psycopg in the repo virtualenv;
 *   * the accepted Stage A snapshot on disk (it is gitignored);
 *   * reference data loaded (sources `draftguru` + `afltables`, and clubs).
 *
 * The three AFL Tables players the real tracked ledger names are ensured to exist
 * before the import and removed afterwards if this suite created them, so the test
 * does not depend on a completed fitzRoy core import. It never fabricates the six
 * ledger values: it reads the real tracked ledger.
 */

/**
 * Fixture cleanup of `data_issue_adjudications` rows, which migration 120 makes append-only for every role (review RP
 * LOW-3): the owner lifts the trigger for this one statement inside the caller's transaction, so a failure leaves it
 * in place.
 */
async function deleteLedgerRows(tx: postgres.TransactionSql, where: postgres.PendingQuery<postgres.Row[]>): Promise<void> {
  await tx`ALTER TABLE data_issue_adjudications DISABLE TRIGGER data_issue_adjudications_append_only`;
  await tx`DELETE FROM data_issue_adjudications WHERE ${where}`;
  await tx`ALTER TABLE data_issue_adjudications ENABLE TRIGGER data_issue_adjudications_append_only`;
}

const root = process.cwd();
const LEDGER_PATH = join(root, 'data', 'reference', 'draftguru-link-decisions.json');
const SNAPSHOT_DIR = join(root, 'data', 'sources', 'draftguru', 'annual-html-20260826');

const python = resolveTestPython(root);

// AFLDB-ISSUE-412: the Python-backed blocks below are gated on psycopg. Name the prerequisite in one failing test, so
// its absence reads as environment and never as a silent skip.
it('AFLDB-ISSUE-412: the resolved Python imports psycopg (absence fails, never skips)', () => {
  const probe = spawnSync(python, ['-c', 'import psycopg'], { encoding: 'utf8' });
  expect(probe.status, `${python} cannot import psycopg; see docs/testing.md section 2. ${probe.stderr ?? probe.error ?? ''}`).toBe(0);
});

it('AFLDB-ISSUE-412: the DraftGuru Stage A snapshot is staged (absence fails, never skips)', () => {
  requireSourceSnapshot(join(SNAPSHOT_DIR, 'raw', 'years'), 'DraftGuru Stage A annual pages (data/sources/draftguru/annual-html-20260826)');
});

function hasPsycopg(): boolean {
  const probe = spawnSync(python, ['-c', 'import psycopg'], { encoding: 'utf8' });
  return !probe.error && probe.status === 0;
}

const canSpawnImporter = hasPsycopg()
  && existsSync(join(SNAPSHOT_DIR, 'raw', 'years'))
  && existsSync(LEDGER_PATH);

const importRole = createImportRoleParityHarness(
  process.env.AFLDB_TEST_DATABASE_URL,
  process.env.AFLDB_TEST_IMPORT_DATABASE_URL,
);

const canRun = canSpawnImporter && importRole.isConfigured;
const roleParitySuffix = importRole.isConfigured ? '' : ` — ${importRole.skipMessage}`;

type Ledger = {
  decisions: {
    player_url: string;
    decision: 'linked' | 'confirmed_unlinked';
    target: { source: string; external_id: string } | null;
  }[];
};

const ledger: Ledger = canRun
  ? JSON.parse(readFileSync(LEDGER_PATH, 'utf8'))
  : { decisions: [] };

const afltablesTargets = ledger.decisions
  .filter((d) => d.target?.source === 'afltables')
  .map((d) => d.target!.external_id);
const draftguruTargets = ledger.decisions
  .filter((d) => d.target?.source === 'draftguru')
  .map((d) => d.player_url);
const unlinkedKey = ledger.decisions.find((d) => d.decision === 'confirmed_unlinked')?.player_url;

/**
 * The real importer child must run as the restricted afldb_import role against the
 * same _test database used by the owner-backed fixture connections. The shared parity
 * harness validates both identities and targets before it permits the subprocess to
 * spawn, then supplies the validated restricted DSN as AFLDB_IMPORT_DATABASE_URL.
 */
function runImporter(extra: string[] = []) {
  return importRole.spawn(
    python,
    ['tools/rebuild/draftguru/import_draftguru.py', '--quiet', ...extra],
    { cwd: root },
  );
}

function withTempJson(doc: unknown, body: (path: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'afldb-dg-'));
  try {
    const path = join(dir, 'doc.json');
    writeFileSync(path, JSON.stringify(doc), 'utf8');
    body(path);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Players this suite created so the ledger's afltables targets resolve. */
const provisionedPlayerIds: number[] = [];
let draftguruSourceId = 0;
let backlogIssueMark: { maxId: string | null } | undefined;
let backlogIssuesBefore: { id: string; resolvedAt: string | null; resolution: string | null }[] = [];
let afltablesSourceId = 0;
let referenceReady = false;

async function sourceId(key: string): Promise<number> {
  const [row] = await sql<{ id: number }[]>`SELECT id FROM sources WHERE key = ${key}`;
  return row?.id ?? 0;
}

/** The distinctive marker for a player this suite created; nothing else uses it. */
const FIXTURE_SLUG_PREFIX = 'b2-4-fixture-';

/**
 * Release every reference to these fixture players, then delete them.
 *
 * The imported 5,057 persons / 6,810 picks are the rebuild's intended state, not fixture
 * pollution, so they are never deleted. But three of those persons are linked — correctly
 * — to fixture players, and `draft_picks.player_id`, `draft_persons.player_id` and the
 * importer's own `external_identities(draftguru)` rows all reference them, so a fixture
 * player cannot simply be deleted.
 *
 * References are therefore RELEASED rather than the referencing rows destroyed. Every
 * statement is scoped to `ids`, and each null-out is paired with the link status its CHECK
 * constraint requires (`draft_picks_link_ck`, `draft_persons_link_ck`). The source-owned
 * population is left intact and unlinked — exactly the state the next run re-provisions
 * from.
 *
 * Only `afltables` identity rows belonging to these fixture players are deleted; the
 * importer's own `draftguru` identity rows are unlinked, not removed. Nothing is CASCADEd
 * and no constraint is disabled: a reference this does not know about must surface as a
 * foreign-key error naming its table rather than be swallowed.
 */
async function releaseAndDeletePlayers(ids: number[]): Promise<void> {
  if (!ids.length) return;
  await sql`
    UPDATE draft_picks SET player_id = NULL, link_status_value = 'unmatched'
     WHERE player_id = ANY(${ids})`;
  await sql`
    UPDATE draft_persons SET player_id = NULL, link_status = 'unmatched'
     WHERE player_id = ANY(${ids})`;
  await sql`
    UPDATE external_identities SET player_id = NULL, status = 'unmatched'
     WHERE player_id = ANY(${ids}) AND source_id = ${draftguruSourceId}`;
  await sql`
    DELETE FROM external_identities
     WHERE player_id = ANY(${ids}) AND source_id = ${afltablesSourceId}`;
  await sql`DELETE FROM players WHERE id = ANY(${ids})`;
}

async function adminLinkFixturePlayer(): Promise<{ id: number }> {
  if (provisionedPlayerIds.length) {
    const [fixture] = await sql<{ id: number }[]>`
      SELECT id FROM players
       WHERE id = ANY(${provisionedPlayerIds})
       ORDER BY id
       LIMIT 1`;
    if (fixture) return fixture;
  }

  // A canonical rebuild already contains the ledger targets, so this suite may
  // legitimately provision no players of its own. In that case use an existing
  // canonical player that is not already attached to a DraftGuru person. The
  // test never owns or deletes this fallback player.
  const [canonical] = await sql<{ id: number }[]>`
    SELECT p.id
      FROM players p
     WHERE NOT EXISTS (
       SELECT 1
         FROM draft_persons dp
        WHERE dp.player_id = p.id
     )
     ORDER BY p.id
     LIMIT 1`;

  if (!canonical) {
    throw new Error(
      'DraftGuru live-decision fixture requires an existing unlinked canonical player.',
    );
  }
  return canonical;
}

describe.skipIf(!canRun)(
  `DraftGuru supported importer (afldb_test)${roleParitySuffix}`,
  () => {
  beforeAll(async () => {
    await importRole.validate();
    await lockDraftTables(process.env.AFLDB_TEST_DATABASE_URL!);
    // AFLDB-ISSUE-416 (plan review F-002): every importer run here now also reconciles the
    // unlinked_player_with_games issues, and the cases below replay WITHOUT the bridge, so the
    // issue history churns. Remember it, and put it back exactly in afterAll.
    [backlogIssueMark] = await sql<{ maxId: string | null }[]>`
      SELECT max(id)::text AS "maxId" FROM data_issues`;
    backlogIssuesBefore = await sql<{ id: string; resolvedAt: string | null; resolution: string | null }[]>`
      SELECT id::text AS id, resolved_at::text AS "resolvedAt", resolution FROM data_issues
       WHERE issue_type = 'unlinked_player_with_games'`;
    draftguruSourceId = await sourceId('draftguru');
    afltablesSourceId = await sourceId('afltables');
    const [clubCount] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM clubs`;
    referenceReady = Boolean(draftguruSourceId && afltablesSourceId && clubCount.n > 0);
    if (!referenceReady) return;

    // Self-heal: a previous run that failed mid-teardown can leave its fixture players
    // behind. They are identified by this suite's own slug marker and nothing else, and
    // are released and removed the same ownership-safe way teardown does.
    const stale = await sql<{ id: number }[]>`
      SELECT id FROM players WHERE slug LIKE ${`${FIXTURE_SLUG_PREFIX}%`}`;
    await releaseAndDeletePlayers(stale.map((row) => row.id));

    // Ensure the ledger's AFL Tables targets resolve. Created only when absent, so a
    // database that already carries a fitzRoy core import is used as-is.
    for (const externalId of afltablesTargets) {
      const [existing] = await sql<{ player_id: number | null }[]>`
        SELECT player_id FROM external_identities
         WHERE source_id = ${afltablesSourceId} AND external_id = ${externalId}
      `;
      if (existing?.player_id) continue;
      const [player] = await sql<{ id: number }[]>`
        INSERT INTO players (display_name, sort_name, search_name, slug)
        VALUES ('B2-4 Fixture Target', 'Fixture, B2-4',
                afldb_normalise_name('B2-4 Fixture Target'), ${`b2-4-fixture-${externalId.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`})
        RETURNING id
      `;
      provisionedPlayerIds.push(player.id);
      await sql`
        INSERT INTO external_identities
          (source_id, external_id, external_url, player_id, status, match_method)
        VALUES (${afltablesSourceId}, ${externalId}, NULL, ${player.id},
                'unique', 'afltables_profile_url')
        ON CONFLICT (source_id, external_id) DO UPDATE SET player_id = EXCLUDED.player_id
      `;
    }
  }, 120_000);

  afterAll(async () => {
    try {
      if (referenceReady) await releaseAndDeletePlayers(provisionedPlayerIds);
      // Individual cases deliberately replay without a bridge. Restore the
      // measured release input before the read-only linkage/corpus suites run.
      const bridge = process.env.AFLDB_DRAFTGURU_BRIDGE;
      if (referenceReady && bridge) {
        expect(existsSync(bridge), 'Required release bridge input is absent').toBe(true);
        const restored = runImporter(['--bridge', bridge]);
        expect(restored.status, restored.stdout + restored.stderr).toBe(0);
      }
      // AFLDB-ISSUE-416: after the restore (whose own reconciliation runs last), remove every
      // backlog issue this file's runs opened and give the pre-existing ones back their state.
      if (backlogIssueMark) {
        await sql`
          DELETE FROM data_issues
           WHERE issue_type = 'unlinked_player_with_games'
             AND id > ${backlogIssueMark.maxId ?? '0'}::bigint`;
        // One statement: one per issue (over 3,000) could overrun the hook, which then kept the draft lock and lost
        // the six ISSUE-348 cases below.
        await sql`
          UPDATE data_issues d SET resolved_at = b."resolvedAt", resolution = b.resolution
            FROM jsonb_to_recordset(${sql.json(backlogIssuesBefore)})
                   AS b(id bigint, "resolvedAt" timestamptz, resolution text)
           WHERE d.id = b.id
             AND (d.resolved_at, d.resolution) IS DISTINCT FROM (b."resolvedAt", b.resolution)`;
      }
    } finally {
      // The advisory lock is session-held; releasing it must not depend on cleanup.
      await unlockDraftTables();
    }
  }, 120_000);

  it('has its reference prerequisites loaded', () => {
    expect(referenceReady,
      'afldb_test needs reference data loaded (sources draftguru + afltables, clubs) '
      + 'before the DraftGuru importer can run: '
      + 'python tools/migration/load_reference_data.py').toBe(true);
  });

  describe.skipIf(!canRun)('first import', () => {
    it('imports the accepted Stage A population', async () => {
      const run = runImporter();
      expect(run.stdout + run.stderr).not.toMatch(/REFUSED|Traceback/);
      expect(run.status).toBe(0);

      const [persons] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM draft_persons WHERE source_id = ${draftguruSourceId}`;
      const [picks] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM draft_picks WHERE source_id = ${draftguruSourceId}`;
      expect(persons.n).toBe(5057);
      expect(picks.n).toBe(6810);
    }, 600_000);

    it('registers one DraftGuru external identity per person, ordinals intact', async () => {
      const [ids] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM external_identities
         WHERE source_id = ${draftguruSourceId}`;
      expect(ids.n).toBe(5057);

      // the proven convergence pair stays two people: nothing collapses an ordinal
      const pair = await sql<{ player_url: string }[]>`
        SELECT player_url FROM draft_persons
         WHERE source_id = ${draftguruSourceId}
           AND player_url LIKE 'https://www.draftguru.com.au/players/brad_miller/%'
         ORDER BY player_url`;
      expect(pair.map((p) => p.player_url)).toEqual([
        'https://www.draftguru.com.au/players/brad_miller/1',
        'https://www.draftguru.com.au/players/brad_miller/2',
      ]);
    });

    it('applies every explicit afltables decision to the existing canonical player', async () => {
      for (const decision of ledger.decisions.filter((d) => d.target?.source === 'afltables')) {
        const [person] = await sql<{ playerId: number | null; status: string }[]>`
          SELECT player_id AS "playerId", link_status::text AS status
            FROM draft_persons
           WHERE source_id = ${draftguruSourceId} AND player_url = ${decision.player_url}`;
        const [identity] = await sql<{ playerId: number }[]>`
          SELECT player_id AS "playerId" FROM external_identities
           WHERE source_id = ${afltablesSourceId}
             AND external_id = ${decision.target!.external_id}`;
        expect(person.playerId).toBe(identity.playerId);
        expect(person.status).toBe('resolved');
      }
    });

    it('creates exactly one minimal seed per draftguru decision, with nothing private',
      async () => {
        for (const url of draftguruTargets) {
          const seeds = await sql<{ id: number; dob: Date | null; weight: number | null;
            notes: string | null; height: number | null; slug: string }[]>`
            SELECT p.id, p.dob, p.weight_kg AS weight, p.notes, p.height_cm AS height, p.slug
              FROM players p
              JOIN external_identities ei ON ei.player_id = p.id
             WHERE ei.source_id = ${draftguruSourceId} AND ei.external_id = ${url}`;
          expect(seeds).toHaveLength(1);
          const seed = seeds[0];
          expect(seed.dob).toBeNull();
          expect(seed.weight).toBeNull();
          expect(seed.notes).toBeNull();
          expect(seed.height).toBeNull();
          expect(seed.slug).not.toBe('');

          // a zero-game shell gets no career-stats row (AFLDB-ISSUE-108), and
          // rebuild_derived.py never invents one (AFLDB-ISSUE-254)
          const [career] = await sql<{ n: number }[]>`
            SELECT count(*)::int AS n FROM player_career_stats WHERE player_id = ${seed.id}`;
          expect(career.n).toBe(0);
        }
      });

    it('leaves the confirmed_unlinked person genuinely unlinked', async () => {
      expect(unlinkedKey).toBeTruthy();
      const [person] = await sql<{ playerId: number | null; status: string }[]>`
        SELECT player_id AS "playerId", link_status::text AS status
          FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_url = ${unlinkedKey!}`;
      expect(person.playerId).toBeNull();
      expect(person.status).toBe('unmatched');
    });

    it('leaves every unbridged person unmatched — no automatic fallback', async () => {
      // with no bridge dataset supplied, only the ledger may produce a link
      const [linked] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_id IS NOT NULL`;
      expect(linked.n).toBe(ledger.decisions.filter((d) => d.decision === 'linked').length);
    });

    it('enforces the frozen column contracts', async () => {
      const [row] = await sql<{ detail: number; weight: number; grade: number;
        brisbane: number; brisbaneNull: number; bears: number; lions: number;
        bearsAfter1995: number; lionsBefore1996: number; nullKeys: string | null;
        vfl: number; afl: number }[]>`
        SELECT count(*) FILTER (WHERE signing_detail IS NOT NULL)::int AS detail,
               count(*) FILTER (WHERE weight_kg IS NOT NULL)::int     AS weight,
               count(*) FILTER (WHERE grade IS NOT NULL)::int         AS grade,
               count(*) FILTER (WHERE club_name_raw = 'Brisbane')::int AS brisbane,
               count(*) FILTER (WHERE club_name_raw = 'Brisbane'
                                  AND club_id IS NULL)::int           AS "brisbaneNull",
               count(*) FILTER (WHERE club_name_raw = 'Brisbane'
                                  AND c.slug = 'brisbane-bears')::int AS bears,
               count(*) FILTER (WHERE club_name_raw = 'Brisbane'
                                  AND c.slug = 'brisbane-lions')::int AS lions,
               count(*) FILTER (WHERE c.slug = 'brisbane-bears'
                                  AND draft_year > 1995)::int         AS "bearsAfter1995",
               count(*) FILTER (WHERE club_name_raw = 'Brisbane' AND c.slug = 'brisbane-lions'
                                  AND draft_year < 1996)::int         AS "lionsBefore1996",
               string_agg(player_url || '|' || draft_year || '|' || draft_kind, ',' ORDER BY player_url)
                 FILTER (WHERE club_name_raw = 'Brisbane' AND club_id IS NULL) AS "nullKeys",
               count(*) FILTER (WHERE competition = 'VFL')::int       AS vfl,
               count(*) FILTER (WHERE competition = 'AFL')::int       AS afl
          FROM draft_picks dp LEFT JOIN clubs c ON c.id = dp.club_id
         WHERE dp.source_id = ${draftguruSourceId}`;
      expect(row.detail).toBe(0);
      expect(row.weight).toBe(0);
      expect(row.grade).toBe(0);
      // AFLDB-ISSUE-379 D-379-1: the 'brisbane' label resolves by draft year (Bears to 1995,
      // Lions from 1997) and, in 1996, by exact key (8 Foundation rows Lions); the 1996
      // National Draft picks 3 (Hilton) and 26 (Notting) stay NULL (deferred).
      expect(row.brisbane).toBe(422);
      expect(row.bears).toBe(146);
      expect(row.lions).toBe(274);
      expect(row.brisbaneNull).toBe(2);
      expect(row.bearsAfter1995).toBe(0);
      expect(row.lionsBefore1996).toBe(0);
      expect(row.nullKeys).toBe(
        'https://www.draftguru.com.au/players/rory_hilton/1|1996|national,'
        + 'https://www.draftguru.com.au/players/tim_notting/1|1996|national');
      expect(row.vfl).toBe(604);
      expect(row.afl).toBe(6206);
    });

    it('reproduces the frozen name_key rule, not the SQL normaliser', async () => {
      // the 131 persons whose name carries a hyphen, apostrophe or accent are exactly
      // where the two rules disagree; name_key must follow the frozen DraftGuru rule
      const [row] = await sql<{ differing: number }[]>`
        SELECT count(*)::int AS differing FROM draft_persons
         WHERE source_id = ${draftguruSourceId}
           AND name_key IS DISTINCT FROM afldb_normalise_name(display_name_raw)`;
      expect(row.differing).toBeGreaterThan(0);
    });
  });

  describe.skipIf(!canRun)('reload behaviour', () => {
    it('is idempotent over identical inputs', async () => {
      const before = await sql<{ id: number; url: string }[]>`
        SELECT id, player_url AS url FROM draft_persons
         WHERE source_id = ${draftguruSourceId} ORDER BY player_url LIMIT 200`;
      const [seedsBefore] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM external_identities
         WHERE source_id = ${draftguruSourceId} AND player_id IS NOT NULL`;

      const run = runImporter();
      expect(run.status).toBe(0);

      const after = await sql<{ id: number; url: string }[]>`
        SELECT id, player_url AS url FROM draft_persons
         WHERE source_id = ${draftguruSourceId} ORDER BY player_url LIMIT 200`;
      const [seedsAfter] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM external_identities
         WHERE source_id = ${draftguruSourceId} AND player_id IS NOT NULL`;
      const [persons] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM draft_persons WHERE source_id = ${draftguruSourceId}`;
      const [picks] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM draft_picks WHERE source_id = ${draftguruSourceId}`;

      expect(after).toEqual(before);            // stable row ids
      expect(persons.n).toBe(5057);
      expect(picks.n).toBe(6810);
      expect(seedsAfter.n).toBe(seedsBefore.n); // no second seed player was minted
    }, 600_000);

    it('records the unbridged matching backlog as one open issue per person, and a re-run adds none (AFLDB-ISSUE-416)', async () => {
      const backlogState = () => sql<{ backlog: number; open: number; matched: number; total: number }[]>`
        SELECT (SELECT count(*)::int FROM draft_persons
                 WHERE source_id = ${draftguruSourceId} AND is_matching_backlog) AS backlog,
               (SELECT count(*)::int FROM data_issues
                 WHERE issue_type = 'unlinked_player_with_games' AND resolved_at IS NULL) AS open,
               (SELECT count(*)::int FROM draft_persons dp JOIN data_issues d
                    ON d.issue_type = 'unlinked_player_with_games' AND d.resolved_at IS NULL
                   AND d.issue_key = 'draftguru-person:' || dp.player_url
                   AND d.entity_type = 'draft_person' AND d.entity_id = dp.id
                 WHERE dp.source_id = ${draftguruSourceId} AND dp.is_matching_backlog) AS matched,
               (SELECT count(*)::int FROM data_issues WHERE issue_type = 'unlinked_player_with_games') AS total`;
      const [first] = await backlogState();
      // Without the bridge every played, unreviewed person is backlog: the writer has a real population here.
      expect(first.backlog).toBeGreaterThan(0);
      expect(first.open).toBe(first.backlog);
      expect(first.matched).toBe(first.backlog);
      const run = runImporter();
      expect(run.status).toBe(0);
      const [second] = await backlogState();
      expect(second).toEqual(first);
    }, 600_000);

    it('resolves the backlog issue when an administrator links the person, in the same transaction (AFLDB-ISSUE-416)', async () => {
      const [person] = await sql<{ id: number; url: string; pickId: number }[]>`
        SELECT p.id, p.player_url AS url, min(k.id)::int AS "pickId"
          FROM draft_persons p JOIN draft_picks k ON k.draft_person_id = p.id
         WHERE p.source_id = ${draftguruSourceId} AND p.is_matching_backlog
         GROUP BY p.id, p.player_url ORDER BY p.player_url LIMIT 1`;
      expect(person, 'an unbridged backlog person').toBeDefined();
      const player = await adminLinkFixturePlayer();
      class Rollback extends Error {}
      let seen: { applied: unknown; issue: { open: number; resolution: string | null } } | undefined;
      try {
        await sql.begin(async (tx) => {
          const [admin] = await tx<{ id: number }[]>`
            INSERT INTO auth_users (email, role) VALUES ('i416-fixture@example.invalid', 'super_admin')
            ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
          const applied = await resolveLockedLink(tx, {
            targetTable: 'draft_picks', targetId: person.pickId, playerId: player.id, adminUserId: admin.id,
            note: 'AFLDB-ISSUE-416 rolled-back fixture',
          });
          const [issue] = await tx<{ open: number; resolution: string | null }[]>`
            SELECT count(*) FILTER (WHERE resolved_at IS NULL)::int AS open, max(resolution) AS resolution
              FROM data_issues
             WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${`draftguru-person:${person.url}`}`;
          seen = { applied, issue };
          throw new Rollback('always rolled back');
        });
      } catch (error) {
        if (!(error instanceof Rollback)) throw error;
      }
      expect(seen?.applied).toEqual({ ok: true });
      expect(seen?.issue).toEqual({ open: 0, resolution: `linked to player ${player.id} by an administrator` });
    }, 120_000);

    // Cycle 26 Dec: two real sessions. The administrator's transaction has accepted and not yet committed when the
    // importer's backlog step runs as the --link-only path runs it (no person row locked: nobody's link changed); it must
    // wait for the decision and must not file the issue again.
    it('does not refile a discrepancy accepted while the importer was running', async () => {
      const [issue] = await sql<{ id: string; key: string; games: number }[]>`
        SELECT d.id::text AS id, d.issue_key AS key, p.reported_games AS games
          FROM data_issues d JOIN draft_persons p ON d.issue_key = 'draftguru-person:' || p.player_url
         WHERE d.issue_type = 'unlinked_player_with_games' AND d.resolved_at IS NULL
           AND p.source_id = ${draftguruSourceId} AND p.is_matching_backlog
         ORDER BY p.player_url LIMIT 1`;
      expect(issue, 'an unbridged backlog person with an open issue').toBeDefined();
      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role) VALUES ('i419-backlog-race@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
      const importSql = postgres(process.env.AFLDB_TEST_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
      let decided!: () => void;
      let release!: () => void;
      const isDecided = new Promise<void>((resolve) => { decided = resolve; });
      const gate = new Promise<void>((resolve) => { release = resolve; });
      try {
        const decision = importSql.begin(async (tx) => {
          const result = await acceptBacklogDiscrepancyLocked(tx, { issueId: issue.id, expectedReportedGames: issue.games,
            reason: 'Reviewed while the importer was running (cycle 26 Dec fixture).', adminUserId: admin.id });
          decided();
          await gate;
          return result;
        });
        await Promise.race([isDecided, decision]);
        const step = [
          'import os, sys; sys.path[:0] = ["tools/rebuild/draftguru", "tools/migration"]',
          'import import_draftguru as m, psycopg',
          'c = psycopg.connect(os.environ["AFLDB_IMPORT_DATABASE_URL"])',
          'print(m.sync_backlog_issues(c.cursor())["opened"]); c.commit(); c.close()',
        ].join('\n');
        const child = spawn(python, ['-c', step], { cwd: root,
          env: { ...process.env, AFLDB_IMPORT_DATABASE_URL: process.env.AFLDB_TEST_IMPORT_DATABASE_URL } });
        let output = '';
        child.stdout.on('data', (chunk) => { output += String(chunk); });
        child.stderr.on('data', (chunk) => { output += String(chunk); });
        const exit = new Promise<number | null>((resolve) => { child.on('close', resolve); });
        try {
          let waiting = false;
          for (let i = 0; i < 300 && !waiting && child.exitCode === null; i += 1) {
            const [w] = await sql<{ n: number }[]>`
              SELECT count(*)::int AS n FROM pg_locks l JOIN pg_stat_activity a USING (pid)
               WHERE NOT l.granted AND a.datname = current_database() AND a.usename = 'afldb_import'`;
            waiting = w.n > 0;
            if (!waiting) await new Promise((resolve) => setTimeout(resolve, 100));
          }
          expect(waiting, `the importer waits for the uncommitted decision\n${output}`).toBe(true);
        } finally {
          release();
          await Promise.allSettled([decision, exit]);
        }
        expect(await decision).toMatchObject({ ok: true });
        expect(await exit, output).toBe(0);
        expect(output.trim()).toBe('0');
        const open = await sql<{ id: string }[]>`
          SELECT id::text AS id FROM data_issues
           WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${issue.key} AND resolved_at IS NULL`;
        expect(open).toEqual([]);
      } finally {
        await importSql.end({ timeout: 5 });
        await sql.begin(async (tx) => { await deleteLedgerRows(tx, tx`admin_user_id = ${admin.id}`); });
        await sql`UPDATE data_issues SET resolved_at = NULL, resolution = NULL, details = details - 'acceptance'
                   WHERE id = ${issue.id}::bigint
                     AND NOT EXISTS (SELECT 1 FROM data_issues o WHERE o.issue_type = 'unlinked_player_with_games'
                                      AND o.issue_key = ${issue.key} AND o.resolved_at IS NULL)`;
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
    }, 240_000);

    // AFLDB-ISSUE-419 (owner decision OD-G6 rules 4-7): the administrator acceptance, through the real admin path on the
    // import role, survives a real unchanged re-import, a change in reported games reopens it (the real writer), and
    // nothing about the person's identity moves.
    it('keeps an administrator acceptance through an unchanged re-import and reopens on changed games (AFLDB-ISSUE-419)', async () => {
      const [person] = await sql<{ id: number; url: string; games: number; issueId: string }[]>`
        SELECT p.id, p.player_url AS url, p.reported_games AS games, d.id::text AS "issueId"
          FROM draft_persons p
          JOIN data_issues d ON d.issue_type = 'unlinked_player_with_games' AND d.resolved_at IS NULL
                            AND d.issue_key = 'draftguru-person:' || p.player_url
         WHERE p.source_id = ${draftguruSourceId} AND p.is_matching_backlog AND p.player_id IS NULL
         ORDER BY p.player_url DESC LIMIT 1`;
      expect(person, 'an unbridged backlog person with an open issue').toBeDefined();
      const key = `draftguru-person:${person.url}`;
      const identity = () => sql<{ person: unknown; picks: unknown; decisions: number; players: number }[]>`
        SELECT (SELECT to_jsonb(p) FROM draft_persons p WHERE p.id = ${person.id}) AS person,
               (SELECT jsonb_agg(jsonb_build_object('id', k.id, 'player_id', k.player_id, 'status', k.link_status_value)
                                 ORDER BY k.id) FROM draft_picks k WHERE k.draft_person_id = ${person.id}) AS picks,
               (SELECT count(*)::int FROM player_link_resolutions r JOIN draft_picks k ON k.id = r.target_id
                 WHERE r.target_table = 'draft_picks' AND k.draft_person_id = ${person.id}) AS decisions,
               (SELECT count(*)::int FROM players) AS players`;
      const issueRows = () => sql<{ id: string; open: boolean; resolution: string | null; resolvedAt: string | null; details: Record<string, unknown> }[]>`
        SELECT id::text AS id, resolved_at IS NULL AS open, resolution, resolved_at::text AS "resolvedAt", details
          FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} ORDER BY data_issues.id`;
      const [before] = await identity();
      // The person may already carry resolved rows from earlier cases in this file; they are history and must not move.
      const prior = await issueRows();
      expect(prior.filter((r) => r.open).map((r) => r.id)).toEqual([person.issueId]);
      const history = prior.filter((r) => !r.open);
      const reason = 'Reviewed: DraftGuru counts games AFLDB does not record (AFLDB-ISSUE-419 fixture).';
      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role) VALUES ('i419-backlog-fixture@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
      const importSql = postgres(process.env.AFLDB_TEST_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
      try {
        const accept = (over: Partial<Parameters<typeof acceptBacklogDiscrepancyLocked>[1]> = {}) => importSql.begin((tx) =>
          acceptBacklogDiscrepancyLocked(tx, {
            issueId: person.issueId, expectedReportedGames: person.games, reason, adminUserId: admin.id, ...over,
          }));
        // Refusals first: no reason, a figure the administrator was not shown. Nothing changes.
        expect(await accept({ reason: '  ' })).toMatchObject({ ok: false, error: expect.stringContaining('required') });
        expect(await accept({ expectedReportedGames: person.games + 1 })).toMatchObject({ ok: false });
        expect(await issueRows()).toEqual(prior);

        const acceptedResult = await accept();
        expect(acceptedResult).toEqual({ ok: true, issueId: person.issueId, resolution: `accepted: ${reason}`,
          adjudicationId: expect.stringMatching(/^[1-9][0-9]*$/), subjectKey: key });
        const adjudicationId = acceptedResult.ok ? acceptedResult.adjudicationId : '';
        const afterAccept = await issueRows();
        const accepted = afterAccept.find((r) => r.id === person.issueId)!;
        expect(afterAccept).toEqual([...history, accepted]);
        expect(accepted).toMatchObject({ id: person.issueId, open: false, resolution: `accepted: ${reason}` });
        expect(accepted.details).toMatchObject({
          reported_games: person.games,
          acceptance: { version: 2, workflow: 'AFLDB-ISSUE-419', adjudication_id: Number(adjudicationId), admin_user_id: admin.id, reason },
        });
        // AFLDB-ISSUE-421: the durable decision (written by the import role, in the same transaction), keyed on the
        // writer's stable issue key and the accepted figure, attributed to the administrator.
        const ledger = () => sql<{ id: string; decision: string; reason: string; adminUserId: number; evidence: unknown; supersedesId: string | null }[]>`
          SELECT id::text AS id, decision, reason, admin_user_id AS "adminUserId", evidence, supersedes_id::text AS "supersedesId"
            FROM data_issue_adjudications WHERE issue_type = 'unlinked_player_with_games' AND subject_key = ${key} ORDER BY data_issue_adjudications.id`;
        expect(await ledger()).toEqual([{ id: adjudicationId, decision: 'accepted', reason, adminUserId: admin.id,
          evidence: { reported_games: person.games }, supersedesId: null }]);
        expect(await accept()).toMatchObject({ ok: false, error: expect.stringContaining('already resolved') });
        // The page's read model (app role) classifies the person as accepted, and no longer as open.
        const pageRow = async (filter: 'open' | 'accepted') => (await listBacklogDiscrepancies(
          { filter, after: null, pageSize: 1000 }, sql)).rows.find((r) => r.draftPersonId === person.id);
        const acceptedView = {
          status: 'accepted', reportedGames: person.games, openIssue: null,
          latestResolved: expect.objectContaining({
            id: person.issueId, resolution: `accepted: ${reason}`, recordedGames: person.games, acceptedBy: admin.id,
          }),
        };
        expect(await pageRow('accepted')).toMatchObject(acceptedView);
        expect(await pageRow('open')).toBeUndefined();
        // "Open outside the backlog" against an independent set difference (keys of open rows minus backlog keys).
        const outsideOracle = async () => {
          const open = await sql<{ key: string }[]>`
            SELECT issue_key AS key FROM data_issues WHERE issue_type = 'unlinked_player_with_games'
               AND resolved_at IS NULL AND starts_with(issue_key, 'draftguru-person:')`;
          const backlog = new Set((await sql<{ url: string }[]>`
            SELECT player_url AS url FROM draft_persons WHERE source_id = ${draftguruSourceId} AND is_matching_backlog`)
            .map((r) => `draftguru-person:${r.url}`));
          return open.filter((r) => !backlog.has(r.key)).length;
        };
        expect((await listBacklogDiscrepancies({ filter: 'open', after: null }, sql)).openOutsideBacklog)
          .toBe(await outsideOracle());

        // The real importer, unchanged inputs: the acceptance stands, nothing is refiled, identity is untouched.
        const run = runImporter();
        expect(run.status, run.stdout + run.stderr).toBe(0);
        expect(await issueRows()).toEqual(afterAccept);
        expect((await identity())[0]).toEqual(before);
        // Straight after a reload (statistics stale), the page's read model still answers inside the app role's
        // statement timeout, and its outside count still agrees with the oracle.
        expect(await pageRow('accepted')).toMatchObject(acceptedView);
        expect((await listBacklogDiscrepancies({ filter: 'open', after: null }, sql)).openOutsideBacklog)
          .toBe(await outsideOracle());

        // Material evidence changes (the source reports another figure): the real writer opens a new issue, and the
        // acceptance stays in the history. Rolled back.
        const writer = readFileSync(join(root, 'tools', 'rebuild', 'draftguru', 'backlog_issues.sql'), 'utf8');
        class Rollback extends Error {}
        let changed: { run: unknown; rows: { open: boolean; resolution: string | null }[] } | undefined;
        try {
          await sql.begin(async (tx) => {
            await tx`UPDATE draft_persons SET reported_games = reported_games + 1 WHERE id = ${person.id}`;
            // The writer runs inside the importer in production, with no app-pool statement timeout; with ~3,500
            // unbridged backlog people it takes 7-9 s here (measured), past this pool's 5 s limit.
            await tx.unsafe('SET LOCAL statement_timeout = 0');
            const [result] = await tx.unsafe(writer);
            const rows = await tx<{ open: boolean; resolution: string | null }[]>`
              SELECT resolved_at IS NULL AS open, resolution FROM data_issues
               WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} ORDER BY data_issues.id`;
            changed = { run: result, rows };
            throw new Rollback('always rolled back');
          });
        } catch (error) {
          if (!(error instanceof Rollback)) throw error;
        }
        expect(changed?.run).toEqual({ opened: 1, refreshed: 0, resolved: 0, superseded: 0 });
        expect(changed?.rows).toEqual([
          ...history.map((r) => ({ open: false, resolution: r.resolution })),
          { open: false, resolution: `accepted: ${reason}` },
          { open: true, resolution: null },
        ]);
        expect(await issueRows()).toEqual(afterAccept);

        // AFLDB-ISSUE-421: a rebuild replaces data_issues with the writer's output (every human resolution gone, the
        // backlog filed open again); the replay puts the acceptance back on the rebuilt row. Then the audited reopen
        // (AFLDB-ISSUE-419 Q2). Both rolled back.
        const replayFor = async (tx: postgres.TransactionSql) =>
          (await replayDataIssueAdjudications(tx)).results.filter((r) => r.subjectKey === key).map((r) => r.outcome);
        let rebuilt: Record<string, unknown> | undefined;
        try {
          await sql.begin(async (tx) => {
            await tx.unsafe('SET LOCAL statement_timeout = 0');
            const rowsNow = () => tx<{ open: boolean; resolution: string | null; acceptance: Record<string, unknown> | null }[]>`
              SELECT resolved_at IS NULL AS open, resolution, details -> 'acceptance' AS acceptance FROM data_issues
               WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} ORDER BY data_issues.id`;
            const audit = async () => (await tx<{ n: number }[]>`
              SELECT (SELECT count(*) FROM auth_audit_log)::int + (SELECT count(*) FROM data_edits)::int
                     + (SELECT count(*) FROM data_issue_adjudications)::int AS n`)[0].n;
            const audit0 = await audit();
            await tx`DELETE FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key}`;
            const [refiled] = await tx.unsafe(writer);
            const open = await rowsNow();
            // Review RP MED-2: the read-only prediction (the page banner, --phase adjudications) names exactly this
            // acceptance before the replay, and nothing after it. Review RP MED-3: the replayed row is ledger-linked, so
            // it is never counted as a loss; stripped of its link it is (a pre-ledger or operator resolution).
            const pendingIds = async () => (await tx.unsafe<{ adjudicationId: string; issueId: string }[]>(REPLAYABLE_ACCEPTANCES_SQL))
              .filter((r) => r.adjudicationId === adjudicationId);
            const unledgered = async () => (await tx.unsafe<{ subject: string }[]>(UNLEDGERED_RESOLUTIONS_SQL))
              .filter((r) => r.subject === key).length;
            const pendingBefore = await pendingIds();
            const first = await replayFor(tx);
            const pendingAfter = await pendingIds();
            const unledgeredLinked = await unledgered();
            const replayed = await rowsNow();
            const second = await replayFor(tx);
            const [rerun] = await tx.unsafe(writer);
            const afterRerun = await rowsNow();
            const audit1 = await audit();
            await tx`UPDATE data_issues SET details = details - 'acceptance'
                      WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} AND resolved_at IS NOT NULL`;
            const unledgeredStripped = await unledgered();
            rebuilt = { refiled, open, first, replayed, second, rerun, afterRerun, auditDelta: audit1 - audit0,
              pendingBefore, pendingAfter, unledgeredLinked, unledgeredStripped };
            throw new Rollback('always rolled back');
          });
        } catch (error) {
          if (!(error instanceof Rollback)) throw error;
        }
        expect(rebuilt?.refiled).toMatchObject({ opened: 1 });
        expect(rebuilt?.open).toEqual([{ open: true, resolution: null, acceptance: null }]);
        expect(rebuilt?.first).toEqual(['applied']);
        expect(rebuilt?.replayed).toEqual([{ open: false, resolution: `accepted: ${reason}`, acceptance: expect.objectContaining({
          version: 2, adjudication_id: Number(adjudicationId), admin_user_id: admin.id, reason,
          replayed: expect.objectContaining({ tool: 'tools/migration/replay_data_issue_adjudications.ts' }) }) }]);
        expect(rebuilt?.second).toEqual(['already_applied']);
        expect(rebuilt?.rerun).toEqual({ opened: 0, refreshed: 0, resolved: 0, superseded: 0 });
        expect(rebuilt?.afterRerun).toEqual(rebuilt?.replayed);
        expect(rebuilt?.auditDelta).toBe(0);                    // no fabricated audit, edit or ledger row
        expect(rebuilt?.pendingBefore).toEqual([{ adjudicationId, issueType: 'unlinked_player_with_games', subjectKey: key,
          issueId: expect.stringMatching(/^[1-9][0-9]*$/) }]);
        expect(rebuilt?.pendingAfter).toEqual([]);
        expect(rebuilt?.unledgeredLinked).toBe(0);
        // The same human resolution without its ledger link: a promotion would lose it, so it is counted.
        expect(rebuilt?.unledgeredStripped).toBe(1);

        let changedAfterRebuild: unknown;
        try {
          await sql.begin(async (tx) => {
            await tx.unsafe('SET LOCAL statement_timeout = 0');
            await tx`DELETE FROM data_issues WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key}`;
            await tx`UPDATE draft_persons SET reported_games = reported_games + 1 WHERE id = ${person.id}`;
            await tx.unsafe(writer);
            const outcome = await replayFor(tx);
            const [{ open }] = await tx<{ open: number }[]>`
              SELECT count(*)::int AS open FROM data_issues
               WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} AND resolved_at IS NULL`;
            changedAfterRebuild = { outcome, open };
            throw new Rollback('always rolled back');
          });
        } catch (error) {
          if (!(error instanceof Rollback)) throw error;
        }
        expect(changedAfterRebuild).toEqual({ outcome: ['evidence_changed'], open: 1 });

        const reopenReason = 'Reopened for a fresh review of the club history (AFLDB-ISSUE-419 fixture).';
        let reopened: Record<string, unknown> | undefined;
        try {
          await sql.begin(async (tx) => {
            await tx.unsafe('SET LOCAL statement_timeout = 0');
            const result = await reopenDiscrepancyLocked(tx, {
              issueType: 'unlinked_player_with_games', issueId: person.issueId, reason: reopenReason, adminUserId: admin.id });
            const rows = await tx<{ open: boolean; resolution: string | null; reopened: unknown }[]>`
              SELECT resolved_at IS NULL AS open, resolution, details -> 'reopened' AS reopened FROM data_issues
               WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} ORDER BY data_issues.id`;
            const ledgerRows = await tx<{ decision: string; supersedesId: string | null }[]>`
              SELECT decision, supersedes_id::text AS "supersedesId" FROM data_issue_adjudications
               WHERE issue_type = 'unlinked_player_with_games' AND subject_key = ${key} ORDER BY data_issue_adjudications.id`;
            // The real writer takes the reopened row over unchanged: no duplicate, no needless refresh.
            const [writerRun] = await tx.unsafe(writer);
            const outcome = await replayFor(tx);
            reopened = { result, rows, ledgerRows, writerRun, outcome };
            throw new Rollback('always rolled back');
          });
        } catch (error) {
          if (!(error instanceof Rollback)) throw error;
        }
        expect(reopened?.result).toMatchObject({ ok: true, resolvedIssueId: person.issueId });
        expect(reopened?.rows).toEqual([
          ...history.map((r) => ({ open: false, resolution: r.resolution, reopened: null })),
          { open: false, resolution: `accepted: ${reason}`, reopened: expect.objectContaining({ admin_user_id: admin.id, reason: reopenReason }) },
          { open: true, resolution: null, reopened: null },
        ]);
        expect(reopened?.ledgerRows).toEqual([{ decision: 'accepted', supersedesId: null }, { decision: 'reopened', supersedesId: adjudicationId }]);
        expect(reopened?.writerRun).toEqual({ opened: 0, refreshed: 0, resolved: 0, superseded: 0 });
        expect(reopened?.outcome).toEqual(['reopened']);
        expect(await issueRows()).toEqual(afterAccept);

        // Review RP MED-1: a replay that overlaps an administrator's reopen. The reopen (import role) holds the
        // person's row lock, uncommitted; the replay (import role, rolled back) reads the heads (the acceptance is
        // still the head), then waits on that person. The reopen commits a new open row presenting the accepted
        // evidence and a `reopened` head. Re-read under the subject lock, the replay must apply nothing
        // (`superseded`); before the fix it resolved the reopened row again under the superseded acceptance.
        const raceReopen = postgres(process.env.AFLDB_TEST_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
        const raceReplay = postgres(process.env.AFLDB_TEST_IMPORT_DATABASE_URL!, { max: 1, onnotice: () => {} });
        let committed: Awaited<ReturnType<typeof reopenDiscrepancyLocked>> | undefined;
        let release: () => void = () => {};
        try {
          const released = new Promise<void>((resolve) => { release = resolve; });
          let holding!: () => void;
          const held = new Promise<void>((resolve) => { holding = resolve; });
          const reopenDone = raceReopen.begin(async (tx) => {
            committed = await reopenDiscrepancyLocked(tx, {
              issueType: 'unlinked_player_with_games', issueId: person.issueId, reason: reopenReason, adminUserId: admin.id });
            holding();
            await released;
          });
          await held;
          expect(committed).toMatchObject({ ok: true });
          let race: { outcome: string[]; rows: { open: boolean; resolution: string | null }[] } | undefined;
          let replayPid: number | undefined;
          const replayDone = raceReplay.begin(async (tx) => {
            await tx.unsafe('SET LOCAL statement_timeout = 0');
            replayPid = (await tx<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`)[0].pid;
            const outcome = await replayFor(tx);
            const rows = await tx<{ open: boolean; resolution: string | null }[]>`
              SELECT resolved_at IS NULL AS open, resolution FROM data_issues
               WHERE issue_type = 'unlinked_player_with_games' AND issue_key = ${key} ORDER BY data_issues.id`;
            race = { outcome, rows };
            throw new Rollback('always rolled back');
          }).catch((error) => { if (!(error instanceof Rollback)) throw error; });
          // Deterministic overlap: the replay is blocked on a lock the uncommitted reopen holds (pg_locks, which every
          // role may read in full).
          let waiting = false;
          for (let i = 0; i < 600 && !waiting; i += 1) {
            const [w] = replayPid === undefined ? [{ n: 0 }] : await sql<{ n: number }[]>`
              SELECT count(*)::int AS n FROM pg_locks WHERE pid = ${replayPid} AND NOT granted`;
            waiting = w.n > 0;
            if (!waiting) await new Promise((resolve) => setTimeout(resolve, 100));
          }
          expect(waiting, 'the replay waits on the reopen\'s person lock').toBe(true);
          release();
          await reopenDone;
          await replayDone;
          expect(race?.outcome).toEqual(['superseded']);
          expect(race?.rows).toEqual([
            ...history.map((r) => ({ open: false, resolution: r.resolution })),
            { open: false, resolution: `accepted: ${reason}` },
            { open: true, resolution: null },                     // the reopened row stays open
          ]);
        } finally {
          release();                                              // never leave the reopen holding its locks
          await raceReopen.end({ timeout: 5 });
          await raceReplay.end({ timeout: 5 });
          // Undo the committed reopen exactly: its open row, its marker, and its ledger row (append-only: the trigger
          // is lifted for this one owner-side fixture cleanup, in one transaction).
          if (committed?.ok) {
            const undo = committed;
            await sql.begin(async (tx) => {
              await tx`DELETE FROM data_issues WHERE id = ${undo.openIssueId}::bigint`;
              await tx`UPDATE data_issues SET details = details - 'reopened' WHERE id = ${person.issueId}::bigint`;
              await deleteLedgerRows(tx, tx`id = ${undo.adjudicationId}::bigint`);
            });
          }
        }
        expect(await issueRows()).toEqual(afterAccept);
      } finally {
        await importSql.end({ timeout: 5 });
        // The accepted row is this file's (afterAll deletes every backlog issue it opened); the admin and its ledger
        // row are not.
        await sql.begin((tx) => deleteLedgerRows(tx, tx`issue_type = 'unlinked_player_with_games' AND subject_key = ${key}`));
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
    }, 900_000);

    it('does not touch an admin-created pick it does not own', async () => {
      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO draft_picks (draft_year, draft_type, player_name_raw, link_status_value)
        VALUES (2001, 'National Draft', 'B2-4 Ownership Fixture', 'unmatched')
        RETURNING id`;
      try {
        const run = runImporter();
        expect(run.status).toBe(0);
        const [survivor] = await sql<{ id: number }[]>`
          SELECT id FROM draft_picks WHERE id = ${admin.id}`;
        expect(survivor,
          'a source_id IS NULL row is outside the reload and must survive it').toBeDefined();
      } finally {
        await sql`DELETE FROM draft_picks WHERE id = ${admin.id}`;
      }
    }, 600_000);
  });

  describe.skipIf(!canRun)('bridge interface', () => {
    it('links a person through an admissible bridge', async () => {
      // a person with no ledger decision, bridged to a target this suite can resolve
      const [candidate] = await sql<{ url: string }[]>`
        SELECT player_url AS url FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_id IS NULL
         ORDER BY player_url LIMIT 1`;
      const [target] = await sql<{ externalId: string }[]>`
        SELECT external_id AS "externalId" FROM external_identities
         WHERE source_id = ${afltablesSourceId} AND player_id IS NOT NULL
           AND external_id ~ '^players/[A-Za-z]/[^/]+\\.html$'
         ORDER BY external_id LIMIT 1`;

      withTempJson({
        schema_version: 1,
        bridges: [{ player_url: candidate.url, afltables_external_id: target.externalId }],
      }, (path) => {
        const run = runImporter(['--bridge', path]);
        expect(run.stdout + run.stderr).not.toMatch(/REFUSED|Traceback/);
        expect(run.status).toBe(0);
      });

      const [person] = await sql<{ playerId: number | null; status: string;
        method: string | null }[]>`
        SELECT player_id AS "playerId", link_status::text AS status,
               match_method AS method
          FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_url = ${candidate.url}`;
      expect(person.playerId).not.toBeNull();
      // 'unique', never 'resolved' — that stays reserved for a human decision
      expect(person.status).toBe('unique');
      expect(person.method).toBe('draftguru_person_page_afltables_bridge');

      // and the plain reload puts it back to unmatched, since no bridge is then supplied
      const back = runImporter();
      expect(back.status).toBe(0);
    }, 900_000);

    it('halts and rolls back when a bridge contradicts an explicit decision', async () => {
      const contradicted = ledger.decisions.find((d) => d.target?.source === 'afltables')!;
      const [other] = await sql<{ externalId: string }[]>`
        SELECT external_id AS "externalId" FROM external_identities
         WHERE source_id = ${afltablesSourceId} AND player_id IS NOT NULL
           AND external_id <> ${contradicted.target!.external_id}
           AND external_id ~ '^players/[A-Za-z]/[^/]+\\.html$'
         ORDER BY external_id LIMIT 1`;

      const [before] = await sql<{ playerId: number | null }[]>`
        SELECT player_id AS "playerId" FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_url = ${contradicted.player_url}`;

      withTempJson({
        schema_version: 1,
        bridges: [{
          player_url: contradicted.player_url,
          afltables_external_id: other.externalId,
        }],
      }, (path) => {
        const run = runImporter(['--bridge', path]);
        expect(run.status).toBe(1);
        expect(run.stdout).toContain('contradicts an explicit human decision');
      });

      const [after] = await sql<{ playerId: number | null }[]>`
        SELECT player_id AS "playerId" FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_url = ${contradicted.player_url}`;
      expect(after.playerId,
        'the human decision must survive a contradicting bridge').toBe(before.playerId);
    }, 900_000);

    // -----------------------------------------------------------------------
    // AFLDB-ISSUE-222 Phase 1 (revised runbook §3.3 W-unregistered, §4.5, §7.4). A bridge
    // is recomputed on every run (§4.3), so re-loading the SAME dataset twice must be a
    // no-op, and a dataset naming an identity this target has not registered must HALT --
    // never silently drop the entry.
    // -----------------------------------------------------------------------

    it('is idempotent when the same bridge dataset is loaded twice', async () => {
      const [candidate] = await sql<{ url: string }[]>`
        SELECT player_url AS url FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_id IS NULL
         ORDER BY player_url LIMIT 1`;
      const [target] = await sql<{ externalId: string }[]>`
        SELECT external_id AS "externalId" FROM external_identities
         WHERE source_id = ${afltablesSourceId} AND player_id IS NOT NULL
           AND external_id ~ '^players/[A-Za-z]/[^/]+\\.html$'
         ORDER BY external_id LIMIT 1`;

      withTempJson({
        schema_version: 1,
        bridges: [{ player_url: candidate.url, afltables_external_id: target.externalId }],
      }, (path) => {
        const first = runImporter(['--bridge', path]);
        expect(first.status).toBe(0);
        const second = runImporter(['--bridge', path]);
        expect(second.stdout + second.stderr).not.toMatch(/REFUSED|Traceback/);
        expect(second.status).toBe(0);
      });

      const [after] = await sql<{ playerId: number | null; status: string; method: string | null }[]>`
        SELECT player_id AS "playerId", link_status::text AS status, match_method AS method
          FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_url = ${candidate.url}`;
      expect(after.status).toBe('unique');
      expect(after.method).toBe('draftguru_person_page_afltables_bridge');

      const back = runImporter();
      expect(back.status).toBe(0);
    }, 900_000);

    it('halts and creates no replacement when a bridge names an unregistered afltables target',
      async () => {
      const [candidate] = await sql<{ url: string }[]>`
        SELECT player_url AS url FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_id IS NULL
         ORDER BY player_url LIMIT 1`;
      const NEVER_REGISTERED = 'players/Z/Afldb_Issue_222_Never_Registered.html';

      withTempJson({
        schema_version: 1,
        bridges: [{ player_url: candidate.url, afltables_external_id: NEVER_REGISTERED }],
      }, (path) => {
        const run = runImporter(['--bridge', path]);
        expect(run.status).toBe(1);
        // The bridge path's own HALT (apply_authority() step 2): "a bridge target resolves
        // to 0 canonical players ... expected exactly one" -- distinct wording from the
        // ledger path's "Refusing to create a replacement player" (see the 'missing
        // afltables target' describe block above, which exercises that path instead).
        expect(run.stdout).toContain('resolves to 0 canonical players');
        expect(run.stdout).toContain('expected exactly one');
      });

      const [after] = await sql<{ playerId: number | null }[]>`
        SELECT player_id AS "playerId" FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_url = ${candidate.url}`;
      expect(after.playerId).toBeNull();

      const restored = runImporter();
      expect(restored.status).toBe(0);
    }, 900_000);

    it('export_person_bridge --resolve-against withholds an unregistered identity, and the '
      + 'filtered deployment dataset imports with 0 HALTs', async () => {
      const [candidate] = await sql<{ url: string }[]>`
        SELECT player_url AS url FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_id IS NULL
         ORDER BY player_url LIMIT 1`;
      const [target] = await sql<{ externalId: string }[]>`
        SELECT external_id AS "externalId" FROM external_identities
         WHERE source_id = ${afltablesSourceId} AND player_id IS NOT NULL
           AND external_id ~ '^players/[A-Za-z]/[^/]+\\.html$'
         ORDER BY external_id LIMIT 1`;
      const NEVER_REGISTERED = 'players/Z/Afldb_Issue_222_Never_Registered.html';
      const [unbridgedOther] = await sql<{ url: string }[]>`
        SELECT player_url AS url FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_id IS NULL
           AND player_url <> ${candidate.url}
         ORDER BY player_url LIMIT 1`;

      const dir = mkdtempSync(join(tmpdir(), 'afldb-i222-bridge-'));
      try {
        const parentPath = join(dir, 'parent.json');
        const deployPath = join(dir, 'deploy.json');
        writeFileSync(parentPath, JSON.stringify({
          schema_version: 1,
          bridges: [
            { player_url: candidate.url, afltables_external_id: target.externalId },
            { player_url: unbridgedOther.url, afltables_external_id: NEVER_REGISTERED },
          ],
        }), 'utf8');

        const resolve = spawnSync(python, [
          'tools/rebuild/draftguru/export_person_bridge.py', '--resolve-against',
          process.env.AFLDB_V2_ISOLATED_PG === '1' ? 'isolated' : 'afldb_test',
          '--parent', parentPath, '--out', deployPath,
        ], { encoding: 'utf8', cwd: root });
        expect(resolve.stdout + resolve.stderr).not.toMatch(/Traceback/);
        expect(resolve.status).toBe(0);

        const deployment = JSON.parse(readFileSync(deployPath, 'utf8'));
        expect(deployment.bridges).toEqual([
          { player_url: candidate.url, afltables_external_id: target.externalId },
        ]);
        const withheldUrls = deployment.withheld
          .map((w: { player_url: string }) => w.player_url);
        expect(withheldUrls).toContain(unbridgedOther.url);
        const withheldReasons: Record<string, string> = Object.fromEntries(
          deployment.withheld.map((w: { player_url: string; reason: string }) =>
            [w.player_url, w.reason]));
        expect(withheldReasons[unbridgedOther.url]).toBe('target_not_registered');

        const run = runImporter(['--bridge', deployPath]);
        expect(run.stdout + run.stderr).not.toMatch(/REFUSED|Traceback/);
        expect(run.status).toBe(0);

        const [linked] = await sql<{ playerId: number | null; status: string }[]>`
          SELECT player_id AS "playerId", link_status::text AS status FROM draft_persons
           WHERE source_id = ${draftguruSourceId} AND player_url = ${candidate.url}`;
        expect(linked.playerId).not.toBeNull();
        expect(linked.status).toBe('unique');

        const [untouched] = await sql<{ playerId: number | null }[]>`
          SELECT player_id AS "playerId" FROM draft_persons
           WHERE source_id = ${draftguruSourceId} AND player_url = ${unbridgedOther.url}`;
        expect(untouched.playerId,
          'the withheld person must stay unmatched, never dropped silently').toBeNull();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }

      const restored = runImporter();
      expect(restored.status).toBe(0);
    }, 900_000);
  });

  // -----------------------------------------------------------------------
  // B2-6 gate: an explicit afltables target that does not resolve must HALT,
  // and must never be replaced by a player invented from DraftGuru facts.
  // -----------------------------------------------------------------------
  describe.skipIf(!canRun)('missing afltables target', () => {
    it('halts, creates no replacement player, and changes nothing', async () => {
      const target = afltablesTargets[0];
      const [beforeIdentity] = await sql<{ playerId: number | null; status: string }[]>`
        SELECT player_id AS "playerId", status::text AS status FROM external_identities
         WHERE source_id = ${afltablesSourceId} AND external_id = ${target}`;
      const [beforePlayers] = await sql<{ n: number }[]>`
        SELECT count(*)::int AS n FROM players`;
      const [beforePerson] = await sql<{ playerId: number | null; status: string }[]>`
        SELECT player_id AS "playerId", link_status::text AS status FROM draft_persons
         WHERE source_id = ${draftguruSourceId}
           AND player_url = ${ledger.decisions.find(
             (d) => d.target?.external_id === target)!.player_url}`;

      // Isolate rather than delete: the identity row stays, but stops resolving.
      await sql`
        UPDATE external_identities SET status = 'unmatched', player_id = NULL
         WHERE source_id = ${afltablesSourceId} AND external_id = ${target}`;
      try {
        const run = runImporter();
        expect(run.status).toBe(1);
        expect(run.stdout).toContain('canonical players after the fitzRoy import');
        expect(run.stdout).toContain('Refusing to create a replacement player');

        const [afterPlayers] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM players`;
        expect(afterPlayers.n,
          'no replacement canonical player may be invented from DraftGuru facts')
          .toBe(beforePlayers.n);

        const [afterPerson] = await sql<{ playerId: number | null; status: string }[]>`
          SELECT player_id AS "playerId", link_status::text AS status FROM draft_persons
           WHERE source_id = ${draftguruSourceId}
             AND player_url = ${ledger.decisions.find(
               (d) => d.target?.external_id === target)!.player_url}`;
        expect(afterPerson).toEqual(beforePerson);
      } finally {
        // Restore EXACTLY what was there — not merely some fixture player, which could
        // rebind this target to the wrong person.
        await sql`
          UPDATE external_identities
             SET status = ${beforeIdentity.status}::link_status,
                 player_id = ${beforeIdentity.playerId}
           WHERE source_id = ${afltablesSourceId} AND external_id = ${target}`;
      }
      const restored = runImporter();
      expect(restored.status).toBe(0);
    }, 900_000);
  });

  // -----------------------------------------------------------------------
  // B2-6 gate: source ownership. A deliberate NATURAL-key collision on an
  // admin-owned row, which is materially stronger than preserving an
  // unrelated admin pick.
  // -----------------------------------------------------------------------
  describe.skipIf(!canRun)('ownership boundary', () => {
    it('leaves an admin-owned row sharing a source row\'s natural key untouched',
      async () => {
        const [source] = await sql<{ url: string; year: number; kind: string }[]>`
          SELECT player_url AS url, draft_year AS year, draft_kind AS kind
            FROM draft_picks
           WHERE source_id = ${draftguruSourceId}
           ORDER BY player_url, draft_year LIMIT 1`;

        // Same (player_url, draft_year, draft_kind) as a real source row, but owned by
        // nobody: source_id IS NULL. migration 069's unique index is PARTIAL on
        // source_id IS NOT NULL, so the two coexist by design — ownership, not the
        // natural key alone, is what separates them.
        const [foreign] = await sql<{ id: number }[]>`
          INSERT INTO draft_picks
            (draft_year, draft_type, draft_kind, player_url, player_name_raw,
             link_status_value)
          VALUES (${source.year}, 'National Draft', ${source.kind}, ${source.url},
                  'B2-6 Ownership Collision Fixture', 'unmatched')
          RETURNING id`;
        try {
          const run = runImporter();
          expect(run.stdout + run.stderr).not.toMatch(/Traceback/);
          expect(run.status).toBe(0);

          const [survivor] = await sql<{ id: number; name: string; sourceId: number | null;
            playerId: number | null; status: string }[]>`
            SELECT id, player_name_raw AS name, source_id AS "sourceId",
                   player_id AS "playerId", link_status_value::text AS status
              FROM draft_picks WHERE id = ${foreign.id}`;
          expect(survivor, 'the reload must not delete a row it does not own').toBeDefined();
          expect(survivor.name).toBe('B2-6 Ownership Collision Fixture');
          expect(survivor.sourceId, 'the reload must not adopt a foreign row').toBeNull();
          expect(survivor.playerId).toBeNull();
          expect(survivor.status).toBe('unmatched');

          // and the source-owned row with the same natural key is still there and owned
          const [owned] = await sql<{ n: number }[]>`
            SELECT count(*)::int AS n FROM draft_picks
             WHERE source_id = ${draftguruSourceId} AND player_url = ${source.url}
               AND draft_year = ${source.year}
               AND draft_kind IS NOT DISTINCT FROM ${source.kind}`;
          expect(owned.n).toBe(1);
        } finally {
          await sql`DELETE FROM draft_picks WHERE id = ${foreign.id}`;
        }
      }, 900_000);
  });

  // -----------------------------------------------------------------------
  // B2-6 gate: a live human decision made AFTER the rebuild must survive a
  // later source reload (AFLDB-ISSUE-078).
  // -----------------------------------------------------------------------
  describe.skipIf(!canRun)('live human decision authority', () => {
    it('preserves an admin link across a source reload', async () => {
      // A person the source leaves unmatched, and a player to link them to. This is the
      // only shape the supported admin path can produce: resolveLockedLink refuses a
      // target that is already linked (src/db/queries/player-links.ts:463), so an admin
      // cannot contradict a ledger-derived link through the UI at all.
      const [person, other] = await sql<{ url: string; pickId: number }[]>`
        SELECT p.player_url AS url, min(k.id)::int AS "pickId"
          FROM draft_persons p
          JOIN draft_picks k ON k.draft_person_id = p.id
         WHERE p.source_id = ${draftguruSourceId} AND p.player_id IS NULL
         GROUP BY p.player_url
         ORDER BY p.player_url LIMIT 2`;
      const player = await adminLinkFixturePlayer();

      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role)
        VALUES ('b2-6-fixture@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
        RETURNING id`;
      try {
        const applied = await resolveLink({
          targetTable: 'draft_picks',
          targetId: person.pickId,
          playerId: player.id,
          adminUserId: admin.id,
          note: 'B2-6 live decision fixture',
        });
        expect(applied.ok, `resolveLink failed: ${JSON.stringify(applied)}`).toBe(true);

        // A live confirmed_unlinked on a DIFFERENT person, so one reload proves both
        // decision kinds survive without paying for a second 6,810-row import.
        const vetoed = await confirmUnlinked({
          targetTable: 'draft_picks',
          targetId: other.pickId,
          adminUserId: admin.id,
          note: 'B2-6 live confirmed_unlinked fixture',
        });
        expect(vetoed.ok, `confirmUnlinked failed: ${JSON.stringify(vetoed)}`).toBe(true);

        // AFLDB-ISSUE-425: the discrepancy page reads these curator decisions on the AUTH pool (its default executor,
        // afldb_auth under isolated-pg), never through the public client: the confirmed-unlinked pick and its
        // administrator and note are reported, the linked person is not.
        const confirmedPicks = await readConfirmedUnlinkedPickIds();
        expect(confirmedPicks).toContain(String(other.pickId));
        expect(confirmedPicks).not.toContain(String(person.pickId));
        const identities = await listConfirmedUnlinkedIdentities(sql, 1000);
        expect(identities.rows.find((r) => r.playerUrl === other.url)).toMatchObject({
          decidedBy: admin.id, note: 'B2-6 live confirmed_unlinked fixture',
          decidedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/),
        });
        expect(identities.rows.find((r) => r.playerUrl === person.url)).toBeUndefined();
        expect(identities.total).toBeGreaterThanOrEqual(1);

        const [linked] = await sql<{ playerId: number | null }[]>`
          SELECT player_id AS "playerId" FROM draft_persons
           WHERE source_id = ${draftguruSourceId} AND player_url = ${person.url}`;
        expect(linked.playerId).toBe(player.id);

        // The reload writes link state from its own incoming rows, so without the live
        // decision read this person would go straight back to unmatched.
        const run = runImporter();
        expect(run.status).toBe(0);

        const [after] = await sql<{ playerId: number | null; status: string;
          method: string | null }[]>`
          SELECT player_id AS "playerId", link_status::text AS status,
                 match_method AS method
            FROM draft_persons
           WHERE source_id = ${draftguruSourceId} AND player_url = ${person.url}`;
        expect(after.playerId,
          'a reload must not discard a live admin decision').toBe(player.id);
        expect(after.status).toBe('resolved');
        expect(after.method).toBe('draftguru_explicit_admin_decision');

        // every pick of that person carries it too — identity is person-grained
        const [picks] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM draft_picks k
            JOIN draft_persons p ON p.id = k.draft_person_id
           WHERE p.player_url = ${person.url} AND p.source_id = ${draftguruSourceId}
             AND k.player_id IS DISTINCT FROM ${player.id}`;
        expect(picks.n).toBe(0);

        // The live veto survives too, person-grained and still genuinely unlinked.
        const [veto] = await sql<{ playerId: number | null; status: string;
          method: string | null }[]>`
          SELECT player_id AS "playerId", link_status::text AS status,
                 match_method AS method
            FROM draft_persons
           WHERE source_id = ${draftguruSourceId} AND player_url = ${other.url}`;
        expect(veto.playerId).toBeNull();
        expect(veto.status).toBe('unmatched');
        expect(veto.method).toBe('draftguru_explicit_admin_decision');
      } finally {
        await sql`DELETE FROM player_link_resolutions WHERE admin_user_id = ${admin.id}`;
        await sql`DELETE FROM data_edits WHERE admin_user_id = ${admin.id}`
          .catch(() => undefined);
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
      // With the decision gone the source reasserts itself: back to unmatched.
      const restored = runImporter();
      expect(restored.status).toBe(0);
      const [reset] = await sql<{ playerId: number | null }[]>`
        SELECT player_id AS "playerId" FROM draft_persons
         WHERE source_id = ${draftguruSourceId} AND player_url = ${person.url}`;
      expect(reset.playerId).toBeNull();
    }, 900_000);

    /*
     * Migrated from tests/integration/draft-reload-links.test.ts, which B2-7 retired with
     * the legacy importer. Identity is person-grained (migration 019), so two picks of one
     * person cannot carry disagreeing decisions; taking either silently would let one
     * pick's decision override another's. B2 handoff §16 requires a HALT here and says
     * --allow-link-loss deliberately does not apply.
     */
    it('halts when one person carries contradictory decisions across two picks', async () => {
      const [person] = await sql<{ url: string; first: number; second: number }[]>`
        SELECT p.player_url AS url,
               min(k.id)::int AS first, max(k.id)::int AS second
          FROM draft_persons p
          JOIN draft_picks k ON k.draft_person_id = p.id
         WHERE p.source_id = ${draftguruSourceId} AND p.player_id IS NULL
         GROUP BY p.player_url
        HAVING count(k.id) > 1
         ORDER BY p.player_url LIMIT 1`;
      expect(person, 'need a person with at least two picks').toBeDefined();

      const player = await adminLinkFixturePlayer();
      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role)
        VALUES ('b2-7-contradiction@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
        RETURNING id`;
      try {
        // One pick linked, a sibling pick of the SAME person confirmed unlinked. The admin
        // UI refuses to create this, so it is written directly — the importer must not
        // assume the audit trail can only ever be self-consistent.
        await sql`
          INSERT INTO player_link_resolutions
            (target_table, target_id, action, player_id, previous_status, admin_user_id)
          VALUES ('draft_picks', ${person.first}, 'linked', ${player.id}, 'unmatched',
                  ${admin.id}),
                 ('draft_picks', ${person.second}, 'confirmed_unlinked', NULL, 'unmatched',
                  ${admin.id})`;

        const run = runImporter();
        expect(run.status).toBe(1);
        expect(run.stdout + run.stderr).toContain('contradictory explicit admin');

        // nothing was written: the person is still exactly as the last good run left it
        const [after] = await sql<{ playerId: number | null; status: string }[]>`
          SELECT player_id AS "playerId", link_status::text AS status FROM draft_persons
           WHERE source_id = ${draftguruSourceId} AND player_url = ${person.url}`;
        expect(after.playerId).toBeNull();
        expect(after.status).toBe('unmatched');
      } finally {
        await sql`DELETE FROM player_link_resolutions WHERE admin_user_id = ${admin.id}`;
        await sql`DELETE FROM data_edits WHERE admin_user_id = ${admin.id}`
          .catch(() => undefined);
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
      const restored = runImporter();
      expect(restored.status).toBe(0);
    }, 900_000);

    it('replays a durable admin override after a destructive DraftGuru reload', async () => {
      const OVERRIDE_NOTE = 'ISSUE-086-DURABLE-OVERRIDE';

      const [victim] = await sql<{
        id: number;
        sourceId: number;
        playerUrl: string;
        draftYear: number;
        draftKind: string;
      }[]>`
        SELECT id,
               source_id AS "sourceId",
               player_url AS "playerUrl",
               draft_year AS "draftYear",
               draft_kind AS "draftKind"
          FROM draft_picks
         WHERE source_id = ${draftguruSourceId}
         ORDER BY id
         LIMIT 1`;
      expect(victim, 'need a DraftGuru-owned pick').toBeDefined();

      const entityKey =
        `${victim.sourceId}|${victim.playerUrl}|${victim.draftYear}|${victim.draftKind}`;

      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role)
        VALUES ('issue-086-durable-override@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
        RETURNING id`;

      try {
        await sql`
          DELETE FROM data_overrides
           WHERE entity_type = 'draft_picks'
             AND entity_key = ${entityKey}
             AND field_group = 'notes'`;

        await sql`
          INSERT INTO data_overrides
            (entity_type, entity_key, field_group, override_values, is_active, admin_user_id)
          VALUES
            ('draft_picks', ${entityKey}, 'notes',
             ${sql.json({ pick_note: OVERRIDE_NOTE })},
             true, ${admin.id})`;

        // Model the already-applied admin edit. The real acceptance condition is that
        // the source reload below cannot silently revert it.
        await sql`
          UPDATE draft_picks
             SET pick_note = ${OVERRIDE_NOTE}
           WHERE id = ${victim.id}`;

        const run = runImporter();
        expect(run.status).toBe(0);

        const [after] = await sql<{ note: string | null }[]>`
          SELECT pick_note AS note
            FROM draft_picks
           WHERE source_id = ${victim.sourceId}
             AND player_url = ${victim.playerUrl}
             AND draft_year = ${victim.draftYear}
             AND draft_kind = ${victim.draftKind}`;

        expect(
          after.note,
          'source reload must replay the durable admin override before commit',
        ).toBe(OVERRIDE_NOTE);

        const [override] = await sql<{ active: boolean; note: string | null }[]>`
          SELECT is_active AS active,
                 override_values->>'pick_note' AS note
            FROM data_overrides
           WHERE entity_type = 'draft_picks'
             AND entity_key = ${entityKey}
             AND field_group = 'notes'`;

        expect(override.active).toBe(true);
        expect(override.note).toBe(OVERRIDE_NOTE);
      } finally {
        await sql`
          DELETE FROM data_overrides
           WHERE entity_type = 'draft_picks'
             AND entity_key = ${entityKey}
             AND field_group = 'notes'`;

        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }

      // With the durable override removed, the real source is authoritative again.
      const restored = runImporter();
      expect(restored.status).toBe(0);

      const [reset] = await sql<{ note: string | null }[]>`
        SELECT pick_note AS note
          FROM draft_picks
         WHERE source_id = ${victim.sourceId}
           AND player_url = ${victim.playerUrl}
           AND draft_year = ${victim.draftYear}
           AND draft_kind = ${victim.draftKind}`;

      expect(reset.note).not.toBe(OVERRIDE_NOTE);
    }, 900_000);

    // -------------------------------------------------------------------
    // AFLDB-ISSUE-160 §8.5 / gate 9. The override above was written by hand;
    // these two go through the REAL mutation functions, so what survives the
    // reload is what an administrator would actually have created.
    // -------------------------------------------------------------------

    it('replays a real selection_facts correction, and leaves every other source field alone',
      async () => {
      const { saveSourcePickFields, sourcePickEntityKey } = await import('@/db/queries/admin-draft');

      const [victim] = await sql<{
        id: number; sourceId: number; playerUrl: string; draftYear: number; draftKind: string;
        pickNumber: number | null; nameRaw: string; originalClub: string | null;
        playerId: number | null;
      }[]>`
        SELECT id, source_id AS "sourceId", player_url AS "playerUrl",
               draft_year AS "draftYear", draft_kind AS "draftKind",
               pick_number AS "pickNumber", player_name_raw AS "nameRaw",
               original_club_raw AS "originalClub", player_id AS "playerId"
          FROM draft_picks
         WHERE source_id = ${draftguruSourceId} AND pick_number IS NOT NULL
         ORDER BY id LIMIT 1`;
      expect(victim, 'need a numbered DraftGuru-owned pick').toBeDefined();
      const entityKey = sourcePickEntityKey(victim);

      const [club] = await sql<{ slug: string }[]>`
        SELECT c.slug FROM clubs c
          JOIN draft_picks dp ON dp.club_id = c.id
         WHERE dp.id = ${victim.id}`;
      expect(club, 'need the pick to name a club').toBeDefined();

      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role)
        VALUES ('issue-160-source-replay@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
        RETURNING id`;

      try {
        // A pick number nothing else in this draft and kind holds, so J-3 admits it.
        const [free] = await sql<{ next: number }[]>`
          SELECT COALESCE(max(pick_number), 0) + 1 AS next FROM draft_picks
           WHERE draft_year = ${victim.draftYear} AND draft_kind = ${victim.draftKind}`;

        const saved = await saveSourcePickFields({
          pickId: victim.id, groupKey: 'selection_facts',
          raw: { pick_number: String(free.next), club_slug: club.slug },
          adminUserId: admin.id, note: 'AFLDB-ISSUE-160 gate 9',
        });
        expect(saved.ok, JSON.stringify(saved)).toBe(true);

        const [written] = await sql<{ values: Record<string, unknown> }[]>`
          SELECT override_values AS values FROM data_overrides
           WHERE entity_type = 'draft_picks' AND entity_key = ${entityKey}
             AND field_group = 'selection_facts'`;
        // Delta only: the club did not change, so it is NOT in the payload and
        // keeps tracking the source across every future reload.
        expect(written.values).toEqual({ pick_number: free.next });

        const run = runImporter();
        expect(run.stdout + run.stderr).not.toMatch(/Traceback/);
        expect(run.status).toBe(0);

        const [after] = await sql<{
          pickNumber: number | null; nameRaw: string; originalClub: string | null;
          playerId: number | null; status: string;
        }[]>`
          SELECT pick_number AS "pickNumber", player_name_raw AS "nameRaw",
                 original_club_raw AS "originalClub", player_id AS "playerId",
                 link_status_value::text AS status
            FROM draft_picks WHERE id = ${victim.id}`;
        expect(after.pickNumber, 'the correction must survive the reload').toBe(free.next);
        // An unrelated source field still equals the source: the override is a
        // delta, not a whole-row freeze.
        expect(after.nameRaw).toBe(victim.nameRaw);
        expect(after.originalClub).toBe(victim.originalClub);

        // Explicit JSON null CLEARS a nullable column; an absent key does not.
        await sql`
          UPDATE data_overrides
             SET override_values = ${sql.json({ original_club_raw: null })}
           WHERE entity_type = 'draft_picks' AND entity_key = ${entityKey}
             AND field_group = 'player_info'`;
        await sql`
          INSERT INTO data_overrides
                (entity_type, entity_key, field_group, override_values, is_active, admin_user_id)
          VALUES ('draft_picks', ${entityKey}, 'player_info',
                  ${sql.json({ original_club_raw: null })}, true, ${admin.id})
          ON CONFLICT (entity_type, entity_key, field_group) DO UPDATE
            SET override_values = EXCLUDED.override_values, is_active = true`;
        const cleared = runImporter();
        expect(cleared.status).toBe(0);
        const [afterNull] = await sql<{ originalClub: string | null; nameRaw: string }[]>`
          SELECT original_club_raw AS "originalClub", player_name_raw AS "nameRaw"
            FROM draft_picks WHERE id = ${victim.id}`;
        expect(afterNull.originalClub, 'an explicit null must clear the column').toBeNull();
        expect(afterNull.nameRaw, 'an absent key must leave the source value').toBe(victim.nameRaw);

        // The reload changed no population and no linkage.
        const [counts] = await sql<{ picks: number; dupes: number }[]>`
          SELECT (SELECT count(*) FROM draft_picks WHERE source_id = ${draftguruSourceId})::int AS picks,
                 (SELECT count(*) FROM (
                    SELECT source_id, player_url, draft_year, draft_kind
                      FROM draft_picks WHERE source_id IS NOT NULL
                     GROUP BY 1,2,3,4 HAVING count(*) > 1) x)::int AS dupes`;
        expect(counts.dupes).toBe(0);
        expect(after.playerId).toBe(victim.playerId ?? after.playerId);
        expect(['resolved', 'unique', 'unmatched']).toContain(after.status);
      } finally {
        await sql`
          DELETE FROM data_overrides
           WHERE entity_type = 'draft_picks' AND entity_key = ${entityKey}`;
        await sql`DELETE FROM data_edits WHERE admin_user_id = ${admin.id}`;
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
      const restored = runImporter();
      expect(restored.status).toBe(0);
    }, 900_000);

    it('leaves an administrator-created player and selection standing through a reload',
      async () => {
      // The manual row is outside the importer's scope (source_id = manual_admin_edit,
      // not draftguru), so a destructive DraftGuru reload must simply not see it.
      const { createPlayerAndDraftPick } = await import('@/db/queries/admin-draft');
      const MARKER = 'AFLDB-ISSUE-160-DG-RELOAD';

      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role)
        VALUES ('issue-160-dg-reload@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role
        RETURNING id`;

      const [bound] = await sql<{ maxSeason: number }[]>`
        SELECT max(season)::int AS "maxSeason" FROM matches`;
      let year = 0;
      let clubSlug = '';
      for (let candidate = bound.maxSeason + 1; candidate > bound.maxSeason - 4; candidate -= 1) {
        const [picks] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM draft_picks WHERE draft_year = ${candidate}`;
        if (picks.n > 0) continue;
        const [club] = await sql<{ slug: string }[]>`
          SELECT slug FROM clubs
           WHERE afldb_identity_for_season(organization_id, ${candidate}) = id
           ORDER BY id LIMIT 1`;
        if (!club) continue;
        year = candidate;
        clubSlug = club.slug;
        break;
      }
      expect(year, 'need an empty draft year with an active club identity').toBeGreaterThan(0);

      let playerId = 0;
      try {
        const created = await createPlayerAndDraftPick({
          draftYear: year, draftType: 'National', draftKind: 'national',
          pickNumber: 1, clubSlug,
          player: { displayName: `${MARKER} Player`, dob: '2006-09-09' },
          adminUserId: admin.id,
          // V2-GAP-006: this draft year can be a sealed season on a baseline whose latest match season is complete;
          // the seal then needs a human correction note. The test is about reload survival, not the seal.
          note: 'Synthetic fixture: reload-survival test of an administrator-created selection (no real correction).',
        });
        expect(created.ok, JSON.stringify(created)).toBe(true);
        if (!created.ok) return;
        playerId = created.playerId;

        const run = runImporter();
        expect(run.stdout + run.stderr).not.toMatch(/Traceback/);
        expect(run.status).toBe(0);

        const [after] = await sql<{ picks: number; players: number; identities: number }[]>`
          SELECT (SELECT count(*) FROM draft_picks
                   WHERE player_url = ${`manual:${created.pickToken}`})::int AS picks,
                 (SELECT count(*) FROM players WHERE id = ${playerId})::int AS players,
                 (SELECT count(*) FROM external_identities
                   WHERE external_id = ${created.playerToken})::int AS identities`;
        expect(after).toEqual({ picks: 1, players: 1, identities: 1 });
      } finally {
        if (playerId) {
          await sql`DELETE FROM draft_picks WHERE player_id = ${playerId}`;
          await sql`DELETE FROM data_edits WHERE table_name = 'players' AND row_id = ${playerId}`;
          await sql`DELETE FROM external_identities WHERE player_id = ${playerId}`;
          await sql`DELETE FROM player_career_stats WHERE player_id = ${playerId}`;
          await sql`DELETE FROM players WHERE id = ${playerId}`;
        }
        await sql`
          DELETE FROM data_overrides
           WHERE entity_key LIKE 'manual_admin_edit:%'
             AND (override_values->>'display_name' LIKE ${`%${MARKER}%`}
                  OR override_values->>'player_name_raw' LIKE ${`%${MARKER}%`})`;
        await sql`DELETE FROM auth_users WHERE id = ${admin.id}`;
      }
    }, 900_000);
  });

  // -----------------------------------------------------------------------
  // B2-6 gate: a failure AFTER the reload has written must roll every source
  // mutation back, and the failed batch must survive that rollback as audit.
  // -----------------------------------------------------------------------
  /*
   * AFLDB-ISSUE-439. An administrator decides while the REAL importer runs. The order is fixed by locks the test holds
   * and sees waited for, never by a sleep: tests/python/draftguru_import_barrier_driver.py stops the importer either
   * after it has read the live decisions (`apply_authority`) or after it has written every link and before it commits
   * (`sync_backlog_issues`). The administrator goes through the real page functions. An action that has to wait for
   * the importer is a valid outcome; a decision that is recorded and then undone is not.
   */
  describe.skipIf(!canRun)('administrator decisions made while an import runs (AFLDB-ISSUE-439)', () => {
    const LABEL = 'annual-html-20260826';
    const NOTE = 'issue-439 race fixture';
    type Person = { id: number; url: string; pickId: number };
    type Bridge = { player_url: string; afltables_external_id: string };
    let adminId = 0;
    let people: Person[] = [];
    let players: { id: number; identity: string }[] = [];
    let dir = '';
    let batchFloor = '0';
    const importer = 'tools/rebuild/draftguru/import_draftguru.py';
    const barrierDriver = 'tests/python/draftguru_import_barrier_driver.py';

    /** The --link-only arguments with a whole-population child that accepts only `bridges`. */
    async function linkOnly(bridges: Bridge[] = []): Promise<string[]> {
      const urls = await sql<{ url: string }[]>`
        SELECT player_url AS url FROM draft_persons WHERE source_id = ${draftguruSourceId} ORDER BY player_url`;
      const accepted = new Set(bridges.map((b) => b.player_url));
      const path = join(dir, `child-${bridges.map((b) => b.afltables_external_id.replace(/\W+/g, '-')).join('_') || 'none'}.json`);
      writeFileSync(path, JSON.stringify({ kind: 'deployment', target: 'isolated', schema_version: 1, parent_sha256: 'a'.repeat(64),
        bridges, withheld: urls.filter((u) => !accepted.has(u.url)).map((u) => ({ player_url: u.url, reason: 'issue-439 fixture' })) }), 'utf8');
      return ['--link-only', '--no-seed', '--label', LABEL, '--bridge', path];
    }

    function start(args: string[]) {
      const child = spawn(python, args, { cwd: root,
        env: { ...process.env, AFLDB_IMPORT_DATABASE_URL: process.env.AFLDB_TEST_IMPORT_DATABASE_URL } });
      const run = { child, output: '', done: Promise.resolve({ status: null as number | null, output: '' }), finished: false };
      child.stdout.on('data', (chunk) => { run.output += String(chunk); });
      child.stderr.on('data', (chunk) => { run.output += String(chunk); });
      run.done = new Promise((resolve) => {
        child.on('close', (status) => { run.finished = true; resolve({ status, output: run.output }); });
      });
      return run;
    }

    async function until(what: string, ready: () => Promise<boolean>): Promise<void> {
      for (let i = 0; i < 1200; i += 1) {
        if (await ready()) return;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`timed out waiting until ${what}`);
    }

    const blockedBy = async (pid: number) => (await sql<{ pid: number }[]>`
      SELECT pid FROM pg_stat_activity WHERE ${pid} = ANY(pg_blocking_pids(pid))`).length;

    /** Start the importer and return once it is stopped at `point`, with the pid of its database session. */
    async function startStoppedAt(point: 'lock_draft_persons' | 'apply_authority' | 'replay_admin_overrides' | 'sync_backlog_issues', args: string[],
      command = (key: number) => [barrierDriver, point, String(key), '--', ...args]) {
      const holder = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
      const key = Math.floor(Math.random() * 1_000_000_000);
      await holder`SELECT pg_advisory_lock(780439, ${key})`;
      const run = start(command(key));
      const release = () => holder.end({ timeout: 5 });
      let pid = 0;
      try {
        await until(`the importer stops at ${point}`, async () => {
          if (run.finished) throw new Error(`the importer ended before ${point}:\n${run.output}`);
          const [waiter] = await sql<{ pid: number }[]>`
            SELECT pid FROM pg_locks WHERE locktype = 'advisory' AND classid = 780439 AND objid = ${key} AND NOT granted`;
          pid = waiter?.pid ?? 0;
          return pid > 0;
        });
      } catch (error) {
        await release();
        await run.done;
        throw error;
      }
      return { ...run, run, pid, release };
    }

    /** Start `action` and return once it has either finished or is waiting for the session `pid`. */
    async function attempt<T>(pid: number, action: () => Promise<T>) {
      const before = await blockedBy(pid);
      const state = { waited: false, result: action() };
      let settled = false;
      state.result.then(() => { settled = true; }, () => { settled = true; });
      await until('the action finishes or waits for the importer', async () => {
        if (settled) return true;
        state.waited = (await blockedBy(pid)) > before;
        return state.waited;
      });
      return state;
    }

    /** Hold the row lock of `person`, start a run that has to wait for it, act, and let it go. */
    async function whileWaitingFor<T>(person: Person, args: string[], act: () => Promise<T>) {
      const holder = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
      const reserved = await holder.reserve();
      let run: ReturnType<typeof start> | undefined;
      try {
        await reserved`BEGIN`;
        const [{ pid }] = await reserved<{ pid: number }[]>`
          SELECT pg_backend_pid() AS pid FROM draft_persons WHERE id = ${person.id} FOR UPDATE`;
        run = start([importer, '--quiet', ...args]);
        const started = run;
        await until('the importer waits for the other person', async () => {
          if (started.finished) throw new Error(`the importer ended early:\n${started.output}`);
          return (await blockedBy(pid)) > 0;
        });
        const result = await act();
        await reserved`ROLLBACK`;
        return { result, ...(await run.done) };
      } finally {
        await holder.end({ timeout: 5 });
        await run?.done;
      }
    }

    const link = (person: Person, playerId: number) => resolveLink({
      targetTable: 'draft_picks', targetId: person.pickId, playerId, adminUserId: adminId, note: NOTE });
    const veto = (person: Person) => confirmUnlinked({
      targetTable: 'draft_picks', targetId: person.pickId, adminUserId: adminId, note: NOTE });
    const bridgeTo = (person: Person, player: { identity: string }): Bridge => ({
      player_url: person.url, afltables_external_id: player.identity });

    async function state(person: Person) {
      const [row] = await sql<{ player: number | null; status: string; backlog: boolean; picks: string; openIssues: number }[]>`
        SELECT p.player_id AS player, p.link_status::text AS status, p.is_matching_backlog AS backlog,
               (SELECT string_agg(DISTINCT coalesce(k.player_id::text, 'none'), ',') FROM draft_picks k WHERE k.draft_person_id = p.id) AS picks,
               (SELECT count(*)::int FROM data_issues d WHERE d.issue_type = 'unlinked_player_with_games'
                   AND d.resolved_at IS NULL AND d.issue_key = 'draftguru-person:' || p.player_url) AS "openIssues"
          FROM draft_persons p WHERE p.id = ${person.id}`;
      return row;
    }
    const linkedTo = (playerId: number) => ({ player: playerId, status: 'resolved', backlog: false, picks: String(playerId), openIssues: 0 });
    const untouched = { player: null, status: 'unmatched', backlog: true, picks: 'none', openIssues: 1 };
    const decisions = () => sql<{ row: string }[]>`
      SELECT to_jsonb(r)::text AS row FROM player_link_resolutions r WHERE admin_user_id = ${adminId} ORDER BY id`;
    const linkColumns = async () => (await sql<{ h: string }[]>`
      SELECT md5(string_agg(t, '' ORDER BY t)) AS h FROM (
        SELECT to_jsonb(p)::text FROM draft_persons p WHERE source_id = ${draftguruSourceId}
        UNION ALL SELECT (to_jsonb(k) - 'import_batch_id')::text FROM draft_picks k WHERE source_id = ${draftguruSourceId}
        UNION ALL SELECT to_jsonb(e)::text FROM external_identities e WHERE source_id = ${draftguruSourceId}
        UNION ALL SELECT to_jsonb(r)::text FROM player_link_resolutions r) AS x(t)`)[0].h;
    async function runNow(args: string[]) {
      const run = await start([importer, '--quiet', ...args]).done;
      expect(run.status, run.output).toBe(0);
      return run;
    }

    beforeAll(async () => {
      dir = mkdtempSync(join(tmpdir(), 'afldb-dg439-'));
      const [floor] = await sql<{ id: string }[]>`SELECT coalesce(max(id), 0)::text AS id FROM import_batches`;
      batchFloor = floor.id;
      const [admin] = await sql<{ id: number }[]>`
        INSERT INTO auth_users (email, role) VALUES ('i439-race@example.invalid', 'super_admin')
        ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
      adminId = admin.id;
      await runNow(await linkOnly());
      // Backlog people in lock order (id), each with at least two picks.
      people = await sql<Person[]>`
        SELECT p.id, p.player_url AS url, min(k.id)::int AS "pickId"
          FROM draft_persons p JOIN draft_picks k ON k.draft_person_id = p.id
         WHERE p.source_id = ${draftguruSourceId} AND p.is_matching_backlog
         GROUP BY p.id, p.player_url HAVING count(*) > 1 ORDER BY p.id LIMIT 2`;
      players = await sql<{ id: number; identity: string }[]>`
        SELECT e.player_id AS id, min(e.external_id) AS identity FROM external_identities e
         WHERE e.source_id = ${afltablesSourceId} AND e.match_method = 'afltables_profile_url'
           AND e.status IN ('unique', 'resolved') AND e.player_id IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM draft_persons d WHERE d.player_id = e.player_id)
         GROUP BY e.player_id HAVING count(*) = 1 ORDER BY e.player_id LIMIT 2`;
      expect(people.length, 'two backlog people with two picks each').toBe(2);
      expect(players.length, 'two registered players no DraftGuru person holds').toBe(2);
    }, 600_000);

    async function reset(): Promise<void> {
      await sql`DELETE FROM player_link_resolutions WHERE admin_user_id = ${adminId}`;
      await sql`DELETE FROM data_edits WHERE admin_user_id = ${adminId}`;
      await runNow(await linkOnly());
      for (const person of people) expect(await state(person)).toEqual(untouched);
    }

    afterAll(async () => {
      try {
        await reset();
        await sql`DELETE FROM auth_users WHERE id = ${adminId}`;
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }, 600_000);

    for (const mode of ['--link-only', 'full reload'] as const) {
      it(`keeps a link made after the import has read the decisions, and repeats without a change (${mode})`, async () => {
        await reset();
        const [, person] = people;
        const args = mode === '--link-only' ? await linkOnly() : [];
        const stopped = await startStoppedAt('apply_authority', args);
        let admin;
        try {
          admin = await attempt(stopped.pid, () => link(person, players[0].id));
        } finally {
          await stopped.release();
        }
        const run = await stopped.done;
        expect(run.status, run.output).toBe(0);
        expect(await admin.result).toEqual({ ok: true });
        expect(await state(person), 'an import that read the decisions before the link must not undo it').toEqual(linkedTo(players[0].id));
        expect(admin.waited, 'the link waited for the import').toBe(true);
        const recorded = await decisions();
        expect(recorded).toHaveLength(1);

        // The next import finds the decision made before it; after that, a repeat changes nothing at all.
        await runNow(args);
        expect(await state(person)).toEqual(linkedTo(players[0].id));
        const settled = await linkColumns();
        await runNow(args);
        expect(await linkColumns()).toBe(settled);
        expect(await decisions()).toEqual(recorded);
      }, 900_000);
    }

    it('keeps a link committed while the import waits for another person', async () => {
      await reset();
      const [first, person] = people;
      const { result, status, output } = await whileWaitingFor(first,
        await linkOnly([bridgeTo(first, players[1])]), () => link(person, players[0].id));
      expect(result).toEqual({ ok: true });
      expect(status, output).toBe(0);
      expect(await state(person)).toEqual(linkedTo(players[0].id));
      expect(await state(first)).toMatchObject({ player: players[1].id, status: 'unique', picks: String(players[1].id), openIssues: 0 });
    }, 600_000);

    it('never leaves a confirmed-unlinked decision beside an automatic link', async () => {
      await reset();
      const [first, person] = people;
      // Decided while the import is between its read and its write.
      const stopped = await startStoppedAt('apply_authority', await linkOnly([bridgeTo(person, players[0])]));
      let admin;
      try {
        admin = await attempt(stopped.pid, () => veto(person));
      } finally {
        await stopped.release();
      }
      const run = await stopped.done;
      expect(run.status, run.output).toBe(0);
      expect(await admin.result).toMatchObject({ ok: false, error: expect.stringContaining('may already be linked') });
      expect(await decisions()).toEqual([]);
      expect(await state(person)).toMatchObject({ player: players[0].id, status: 'unique' });

      // Decided before the import could lock the person: the import must refuse, and change nobody.
      await reset();
      const waited = await whileWaitingFor(first,
        await linkOnly([bridgeTo(first, players[1]), bridgeTo(person, players[0])]), () => veto(person));
      expect(waited.result).toEqual({ ok: true });
      expect(waited.status, waited.output).toBe(1);
      expect(waited.output).toContain('contradicts an explicit human decision');
      expect(await state(person)).toEqual(untouched);
      expect(await state(first)).toEqual(untouched);
      expect(await decisions()).toHaveLength(1);
    }, 900_000);

    it('refuses, and does not transfer, a player an administrator gave to another person', async () => {
      await reset();
      const [first, person] = people;
      expect(await link(person, players[0].id)).toEqual({ ok: true });
      const recorded = await decisions();
      const run = await start([importer, '--quiet', ...(await linkOnly([bridgeTo(first, players[0])]))]).done;
      expect(run.status, run.output).toBe(1);
      expect(run.output).toContain('would be claimed by more than one DraftGuru');
      expect(await state(person)).toEqual(linkedTo(players[0].id));
      expect(await state(first)).toEqual(untouched);
      expect(await decisions()).toEqual(recorded);
    }, 600_000);

    it('runs two imports one after the other, with a link made during the first kept by both', async () => {
      await reset();
      const [first, person] = people;
      const args = await linkOnly([bridgeTo(first, players[1])]);
      const stopped = await startStoppedAt('apply_authority', args);
      const second = start([importer, '--quiet', ...args]);
      let admin;
      try {
        await until('the second import waits for the first', async () => second.finished || (await blockedBy(stopped.pid)) > 0);
        expect(second.output).toContain('waiting for another DraftGuru import to finish');
        admin = await attempt(stopped.pid, () => link(person, players[0].id));
      } finally {
        await stopped.release();
        await Promise.all([stopped.done, second.done]);
      }
      expect((await stopped.done).status, stopped.run.output).toBe(0);
      expect((await second.done).status, second.output).toBe(0);
      expect(await admin.result).toEqual({ ok: true });
      expect(await state(person)).toEqual(linkedTo(players[0].id));
      expect(await state(first)).toMatchObject({ player: players[1].id, status: 'unique' });
      expect(await decisions()).toHaveLength(1);
    }, 600_000);

    it('a killed import and a dry run write nothing and let the waiting link through', async () => {
      const [first, person] = people;
      const args = await linkOnly([bridgeTo(first, players[1])]);
      for (const ending of ['killed', 'dry run'] as const) {
        await reset();
        const stopped = await startStoppedAt('sync_backlog_issues', ending === 'dry run' ? [...args, '--dry-run'] : args);
        let admin;
        try {
          admin = await attempt(stopped.pid, () => link(person, players[0].id));
          if (ending === 'killed') {
            stopped.child.kill('SIGKILL');
            await stopped.done;
          }
        } finally {
          await stopped.release();
        }
        const run = await stopped.done;
        expect(run.status, run.output).toBe(ending === 'killed' ? null : 0);
        expect(await admin.result, ending).toEqual({ ok: true });
        expect(await state(person), ending).toEqual(linkedTo(players[0].id));
        expect(await state(first), `${ending}: its own writes are rolled back`).toEqual(untouched);

        await runNow(args);
        expect(await state(person), `${ending}: recovery`).toEqual(linkedTo(players[0].id));
        expect(await state(first), `${ending}: recovery`).toMatchObject({ player: players[1].id, status: 'unique' });
        // A killed client cannot close its own batch row (known, unchanged); later cases count running rows.
        await sql`UPDATE import_batches SET status = 'failed', error = 'issue-439 fixture: killed'
                   WHERE id > ${batchFloor}::bigint AND tool = 'import_draftguru.py' AND status = 'running'`;
      }
    }, 900_000);

    /** The arguments of a reviewed reload of the stored picks without `person`'s first pick. */
    async function reviewedOmission(person: Person, mode: string[]): Promise<{ driver: string[]; importerArgs: string[] }> {
      const driver = ['tests/python/draftguru_reload_guard_db_driver.py', '--omit-pick', String(person.pickId)];
      const report = join(mkdtempSync(join(dir, 'review-')), 'report.json');
      const guarded = await start([...driver, '--', '--no-seed', ...mode, '--guard-report', report]).done;
      expect(guarded.status, guarded.output).toBe(1);
      const { effect_digest, effects } = JSON.parse(readFileSync(report, 'utf8')) as {
        effect_digest: string; effects: { deleted_picks: { id: number; key: unknown; reasons: string[] }[] } };
      expect(effects.deleted_picks.map((d) => d.id)).toEqual([person.pickId]);
      const body = JSON.stringify({
        format: 'afldb-draftguru-reconciliation/1', stage_a_label: LABEL, effect_digest,
        acknowledged_deletions: effects.deleted_picks.map((d) => ({
          id: d.id, key: d.key, acknowledge_audit_orphans: d.reasons.length > 0 })),
        acknowledged_person_deletions: [], acknowledged_protected_rewrites: [],
        acknowledged_protected_person_rewrites: [], origin_review: [], owner_rulings: [],
      });
      const file = `${report}.reviewed`;
      writeFileSync(file, body, 'utf8');
      return { driver, importerArgs: ['--no-seed', ...mode, '--reconciliation', file, '--reconciliation-sha256',
        createHash('sha256').update(body).digest('hex')] };
    }

    it('refuses a reviewed reload that deletes the pick a decision was made on while the person stays', async () => {
      await reset();
      const [, person] = people;
      expect(await link(person, players[0].id)).toEqual({ ok: true });
      const { driver, importerArgs } = await reviewedOmission(person, ['--dry-run']);
      const run = await start([...driver, '--', ...importerArgs]).done;
      expect(run.status, run.output).toBe(1);
      expect(run.output).toContain('the next import would undo the decision');
      expect(await state(person)).toEqual(linkedTo(players[0].id));
    }, 900_000);

    describe('the draft editor (AFLDB-ISSUE-443)', () => {
      const pickRow = async (id: number) => (await sql<{ detail: string | null; age: string | null; player: number | null }[]>`
        SELECT detail, draft_age::text AS age, player_id AS player FROM draft_picks WHERE id = ${id}`)[0];
      const MANUAL = 'issue-443 fixture';
      const editNote = (pickId: number) => saveSourcePickFields({
        pickId, groupKey: 'notes', raw: { pick_note: '', detail: MANUAL }, adminUserId: adminId, note: NOTE });
      async function removeFixtures(): Promise<void> {
        await sql.begin(async (tx) => {
          const manual = tx`SELECT id FROM draft_picks WHERE player_url LIKE 'manual:%' AND detail LIKE ${`${MANUAL}%`}`;
          await tx`DELETE FROM draft_picks WHERE id IN (${manual})`;
          await tx`DELETE FROM data_overrides WHERE admin_user_id = ${adminId}`;
          await tx`UPDATE draft_picks SET detail = NULL WHERE detail LIKE ${`${MANUAL}%`}`;
          await tx`DELETE FROM player_link_resolutions WHERE admin_user_id = ${adminId}`;
          await tx`DELETE FROM data_edits WHERE admin_user_id = ${adminId}`;
        });
      }
      /** A manual selection in the event of `person`'s first pick, for the first fixture player. */
      async function manualPick(person: Person) {
        const [event] = await sql<{ draftYear: number; draftKind: string; draftType: string; club: string }[]>`
          SELECT k.draft_year::int AS "draftYear", k.draft_kind AS "draftKind", k.draft_type AS "draftType", c.slug AS club
            FROM draft_picks k JOIN clubs c ON c.id = k.club_id WHERE k.id = ${person.pickId}`;
        const fields = { draftYear: event.draftYear, draftKind: event.draftKind, draftType: event.draftType,
          clubSlug: event.club, pickNumber: null, pickNote: MANUAL, adminUserId: adminId, note: NOTE, confirmed: true };
        const made = await createManualPick({ ...fields, playerId: players[0].id, detail: MANUAL });
        if (!made.ok) throw new Error(JSON.stringify(made));
        return { id: made.pickId, fields };
      }
      beforeEach(async () => { await removeFixtures(); await reset(); }, 300_000);
      afterEach(removeFixtures, 60_000);

      it('an edit of a pick that a reviewed reload is about to delete is kept: the import refuses', async () => {
        const [, person] = people;
        const { driver, importerArgs } = await reviewedOmission(person, []);
        const stopped = await startStoppedAt('lock_draft_persons', [], (key) => [
          ...driver, '--pause', `lock_draft_persons=${key}`, '--', ...importerArgs]);
        const id = person.pickId;
        const [copy] = await sql<{ row: string }[]>`SELECT to_jsonb(k)::text AS row FROM draft_picks k WHERE id = ${id}`;
        let edited;
        let run;
        try {
          edited = await editNote(id);
        } finally {
          await stopped.release();
          run = await stopped.done;
        }
        const after = await pickRow(id);
        if (!after) { // the unfixed importer deleted it; put it back for the tests that follow
          await sql`INSERT INTO draft_picks OVERRIDING SYSTEM VALUE
                    SELECT (jsonb_populate_record(NULL::draft_picks, ${copy.row}::text::jsonb)).*`;
        }
        expect(edited, JSON.stringify(edited)).toMatchObject({ ok: true });
        expect(after, 'the edited pick must still exist').toMatchObject({ detail: MANUAL });
        expect(run.status, run.output).toBe(1);
        expect(run.output).toContain('a draft record changed after the first check');
      }, 900_000);

      it('the state the reload guard compares under its locks changes with every kind of row the guard reads', async () => {
        const source = readFileSync(join(root, 'tools', 'rebuild', 'draftguru', 'reload_guard.py'), 'utf8');
        const query = /STORED_STATE_SQL = """([\s\S]+?)"""/.exec(source)![1].replaceAll('%(source)s', String(draftguruSourceId));
        const [, person] = people;
        const CHANGES: [string, string][] = [
          ['a pick alone', `UPDATE draft_picks SET detail = '${MANUAL}' WHERE id = ${person.pickId}`],
          ['a pick of another source', `UPDATE draft_picks SET source_id = (SELECT id FROM sources WHERE key = 'manual_admin_edit') WHERE id = ${person.pickId}`],
          ['a person alone', `UPDATE draft_persons SET confidence_notes = '${MANUAL}' WHERE id = ${person.id}`],
          ['an edit record alone', `INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id)
            VALUES ('draft_picks', ${person.pickId}, 'notes', '{}', '{}', ${adminId})`],
          ['the kind of an edit record', `UPDATE data_edits SET field_group = 'issue443' WHERE table_name = 'draft_picks' AND admin_user_id = ${adminId}`],
          ['an override alone', `INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, admin_user_id)
            VALUES ('draft_picks', 'issue-443|fixture', 'issue443', '{}', ${adminId})`],
          ['a club slug', `UPDATE clubs SET slug = 'issue-443-fixture' WHERE id = (SELECT min(id) FROM clubs)`],
        ];
        // By position: the five digests share one column name.
        const read = async (tx: postgres.TransactionSql) => {
          const [digests] = await tx.unsafe(query).values();
          expect(digests).toHaveLength(5);
          return JSON.stringify(digests);
        };
        const undone = new Error('undo');
        await expect(sql.begin(async (tx) => {
          let before = await read(tx);
          expect(await read(tx), 'nothing changed').toBe(before);
          for (const [what, change] of CHANGES) {
            expect((await tx.unsafe(change)).count, what).toBeGreaterThan(0);
            const after = await read(tx);
            expect(after, what).not.toBe(before);
            before = after;
          }
          throw undone;
        })).rejects.toBe(undone);
      }, 120_000);

      it('an edit made while a reload runs waits for it, however long, and is then recorded', async () => {
        const [, person] = people;
        const stopped = await startStoppedAt('sync_backlog_issues', []);
        let edit;
        let run;
        try {
          edit = await attempt(stopped.pid, () => editNote(person.pickId));
          expect(edit.waited).toBe(true);
          // Longer than the application's 5 s statement limit: the page must not give up without an answer. The clock is
          // PostgreSQL's own age of the waiting statement, not a sleep.
          await until('the edit has waited six seconds', async () => (await sql`
            SELECT 1 FROM pg_stat_activity WHERE ${stopped.pid} = ANY(pg_blocking_pids(pid)) AND now() - query_start > interval '6 s'`).length > 0);
        } finally {
          await stopped.release();
          run = await stopped.done;
        }
        expect(run.status, run.output).toBe(0);
        expect(await edit.result).toMatchObject({ ok: true });
        expect(await pickRow(person.pickId)).toMatchObject({ detail: MANUAL });
      }, 900_000);

      it('relinking a manual pick while a reload runs does not deadlock with it', async () => {
        const [first, person] = people;
        const manual = await manualPick(person);
        // Here the import has linked `first` to the second player (it holds that player by foreign key) and is about to
        // write every manual pick back; the editor wants a manual pick and then that player.
        const args = (await linkOnly([bridgeTo(first, players[1])])).filter((arg) => arg !== '--link-only' && arg !== '--no-seed');
        const stopped = await startStoppedAt('replay_admin_overrides', args);
        let moved;
        let run;
        try {
          moved = await attempt(stopped.pid, () => saveManualPick({
            ...manual.fields, pickId: manual.id, playerId: players[1].id, detail: `${MANUAL} moved` }));
        } finally {
          await stopped.release();
          run = await stopped.done;
        }
        expect(run.status, run.output).toBe(0);
        expect(moved.waited, 'the editor waited for the import').toBe(true);
        const result = await moved.result;
        expect(result, JSON.stringify(result)).toMatchObject({ ok: true });
        expect(await pickRow(manual.id)).toMatchObject({ player: players[1].id, detail: `${MANUAL} moved` });
      }, 900_000);

      it('superseding a manual pick and linking the same person take their locks in one order', async () => {
        const [, person] = people;
        const manual = await manualPick(person);
        // A session that behaves like a link action or an import: the person first, then its picks.
        const other = postgres(process.env.AFLDB_TEST_DATABASE_URL!, { max: 1, onnotice: () => {} });
        let superseding: ReturnType<typeof supersedeManualPickBySourceRow> | undefined;
        try {
          await other`BEGIN`;
          const [{ pid }] = await other<{ pid: number }[]>`
            SELECT pg_backend_pid() AS pid FROM draft_persons WHERE id = ${person.id} FOR UPDATE`;
          superseding = supersedeManualPickBySourceRow({
            manualPickId: manual.id, sourcePickId: person.pickId, adminUserId: adminId, note: NOTE });
          await until('the supersede waits for the person', async () => (await blockedBy(pid)) > 0);
          await other`SET LOCAL lock_timeout = '10s'`;
          await other`SELECT id FROM draft_picks WHERE draft_person_id = ${person.id} ORDER BY id FOR UPDATE`;
          await other`COMMIT`;
        } finally {
          await other.end({ timeout: 5 });
          await superseding;
        }
        expect(await superseding).toMatchObject({ ok: true, playerId: players[0].id });
        expect(await state(person)).toEqual(linkedTo(players[0].id));
        expect(await pickRow(manual.id)).toBeUndefined();
        const recorded = await sql`SELECT target_id::int AS target, admin_user_id AS admin FROM player_link_resolutions WHERE admin_user_id = ${adminId}`;
        expect([...recorded]).toEqual([{ target: person.pickId, admin: adminId }]);
      }, 300_000);
    });
  });

  describe.skipIf(!canRun)('failed run: rollback and durable audit', () => {
    const SENTINEL = 'B2-6-ROLLBACK-SENTINEL';
    const FIXTURE_URL_PREFIX = 'https://www.draftguru.com.au/players/b2-6-fixture-';

    it('rolls back partial source mutations and records a failed batch', async () => {
      const [victim] = await sql<{ url: string; id: number; note: string | null }[]>`
        SELECT player_url AS url, id, pick_note AS note FROM draft_picks
         WHERE source_id = ${draftguruSourceId}
         ORDER BY player_url, draft_year LIMIT 1`;

      // Something the reload MUST rewrite, so surviving proves the UPDATE rolled back.
      await sql`UPDATE draft_picks SET pick_note = ${SENTINEL} WHERE id = ${victim.id}`;

      // Trip the ISSUE-092 population-drop gate, which fires in
      // reconcile_draftguru_identities — after both keyed reloads have written.
      await sql`
        INSERT INTO external_identities (source_id, external_id, status, candidate_count)
        SELECT ${draftguruSourceId}, ${FIXTURE_URL_PREFIX} || g || '/1', 'unmatched', 0
          FROM generate_series(1, 700) AS g`;
      try {
        const run = runImporter();
        expect(run.status).toBe(1);
        expect(run.stdout + run.stderr).toMatch(/population-drop threshold|Refusing/);

        const [held] = await sql<{ note: string | null }[]>`
          SELECT pick_note AS note FROM draft_picks WHERE id = ${victim.id}`;
        expect(held.note,
          'a failed run must leave no partial source-owned mutation behind').toBe(SENTINEL);

        const [batch] = await sql<{ status: string; error: string | null }[]>`
          SELECT status, error FROM import_batches
           WHERE tool = 'import_draftguru.py'
           ORDER BY id DESC LIMIT 1`;
        expect(batch.status,
          'the failed batch is the durable audit and must survive the rollback')
          .toBe('failed');
        expect(batch.error).toBeTruthy();

        const [running] = await sql<{ n: number }[]>`
          SELECT count(*)::int AS n FROM import_batches
           WHERE tool = 'import_draftguru.py' AND status = 'running'`;
        expect(running.n, 'no batch may be left stuck in running').toBe(0);
      } finally {
        await sql`
          DELETE FROM external_identities
           WHERE source_id = ${draftguruSourceId}
             AND external_id LIKE ${`${FIXTURE_URL_PREFIX}%`}`;
      }

      // Rerun after restoring the fixture proceeds normally and repairs the sentinel.
      const rerun = runImporter();
      expect(rerun.status).toBe(0);
      const [repaired] = await sql<{ note: string | null }[]>`
        SELECT pick_note AS note FROM draft_picks WHERE id = ${victim.id}`;
      expect(repaired.note).toBe(victim.note);

      const [ok] = await sql<{ status: string }[]>`
        SELECT status FROM import_batches
         WHERE tool = 'import_draftguru.py' ORDER BY id DESC LIMIT 1`;
      expect(ok.status).toBe('completed');
    }, 1_200_000);
  });
});

/**
 * AFLDB-ISSUE-348 — the reload guard, against a real database.
 *
 * `tools/rebuild/draftguru/reload_guard.py` refuses a normal-mode (full) reload that would delete
 * or rewrite an audited row, renumber an audited person or change `original_club_raw` without a
 * reviewed reconciliation. The scripted-connection contract
 * (tests/python/draftguru_import_atomicity_contract.py §6) proves the decision logic; this block
 * proves the parts only PostgreSQL can: the NULL-safe key matching (`IS NOT DISTINCT FROM`, the
 * predicate reload_keyed itself generates), the real SELECTs under the restricted afldb_import
 * role (migration 108 grants data_edits), and that a refusal — normal run and --dry-run — leaves
 * the whole draft surface, import_batches included, byte-identical.
 *
 * The Stage A snapshot (gitignored) is not needed: the driver
 * (tests/python/draftguru_reload_guard_db_driver.py) builds the incoming frame from the target's
 * own stored rows and runs the REAL `import_draftguru.main` through the restricted role.
 * Fixtures are written in exactly the shape tools/v2/issue336-predraft-insert-production.ts
 * writes: Pre-Draft / pre_draft, pick_number NULL, the importer's reload key, provenance note, a
 * `source_insert` data_edits row, and an unmatched person whose dg_person_id lies past the stored
 * maximum.
 */
const canRunGuard = hasPsycopg() && importRole.isConfigured;
const GUARD_DRIVER = 'tests/python/draftguru_reload_guard_db_driver.py';
const GUARD_URL = 'https://www.draftguru.com.au/players/issue-348-guard-fixture/1';
const GUARD_ADMIN_EMAIL = 'issue-348-guard@example.invalid';
const SURFACE_TABLES = [
  'draft_picks', 'draft_persons', 'external_identities', 'import_batches', 'players',
  'data_edits', 'data_overrides',
] as const;

type Surface = Record<(typeof SURFACE_TABLES)[number], string>;

/** count + md5 of every row's jsonb text, per table. Table names come from the constant above. */
async function surface(): Promise<Surface> {
  const out: Record<string, string> = {};
  for (const table of SURFACE_TABLES) {
    const [row] = await sql.unsafe<{ n: number; h: string }[]>(
      `SELECT count(*)::int AS n,
              md5(coalesce(string_agg(to_jsonb(t)::text, '' ORDER BY to_jsonb(t)::text), '')) AS h
         FROM ${table} t`);
    out[table] = `${row.n}:${row.h}`;
  }
  return out as Surface;
}

function guardRun(driverArgs: string[], importerArgs: string[]) {
  return importRole.spawn(
    python,
    [GUARD_DRIVER, ...driverArgs, '--', '--no-seed', ...importerArgs],
    { cwd: root },
  );
}

describe.skipIf(!canRunGuard)(`DraftGuru reload guard, AFLDB-ISSUE-348 (afldb_test)${roleParitySuffix}`, () => {
  let dgSource = 0;
  let pickId = 0;
  let personId = 0;
  let workDir = '';
  let batchFloor = '0';

  async function cleanup(): Promise<void> {
    const admins = await sql<{ id: number }[]>`SELECT id FROM auth_users WHERE email = ${GUARD_ADMIN_EMAIL}`;
    for (const a of admins) await sql`DELETE FROM data_edits WHERE admin_user_id = ${a.id}`;
    await sql`DELETE FROM draft_picks WHERE player_url = ${GUARD_URL}`;
    await sql`DELETE FROM draft_persons WHERE player_url = ${GUARD_URL}`;
    await sql`DELETE FROM auth_users WHERE email = ${GUARD_ADMIN_EMAIL}`;
  }

  async function seedAuditedFixture(): Promise<void> {
    const [admin] = await sql<{ id: number }[]>`
      INSERT INTO auth_users (email, role) VALUES (${GUARD_ADMIN_EMAIL}, 'super_admin')
      ON CONFLICT (email) DO UPDATE SET role = EXCLUDED.role RETURNING id`;
    const [club] = await sql<{ id: number; name: string }[]>`SELECT id, name FROM clubs ORDER BY id LIMIT 1`;
    const [{ next }] = await sql<{ next: number }[]>`
      SELECT (COALESCE(max(dg_person_id), 0) + 1)::int AS next FROM draft_persons WHERE source_id = ${dgSource}`;
    const [person] = await sql<{ id: number }[]>`
      INSERT INTO draft_persons (source_id, dg_person_id, player_url, display_name_raw, name_key,
          player_id, link_status, candidate_count, match_method, confidence_notes,
          reported_games, reported_goals, is_matching_backlog)
      VALUES (${dgSource}, ${next}, ${GUARD_URL}, 'Guard Fixture', 'guard fixture', NULL,
          'unmatched', 0, NULL,
          'AFLDB-ISSUE-336 bounded insert: identity unresolved; dg_person_id assigned past the stored maximum and renumbered by the next full reload',
          NULL, NULL, false)
      RETURNING id::int AS id`;
    personId = person.id;
    const [pick] = await sql<{ id: number }[]>`
      INSERT INTO draft_picks (draft_year, draft_type, draft_kind, pick_number, pick_note, player_id,
          player_name_raw, link_status_value, candidate_count, match_method, confidence_notes,
          club_id, club_name_raw, original_club_raw, draft_age, height_cm, signing, signing_kind,
          detail, source_id, source_record_id, draft_person_id, dg_person_id, player_url)
      VALUES (2025, 'Pre-Draft', 'pre_draft', NULL, NULL, NULL, 'Guard Fixture', 'unmatched', 0, NULL,
          'AFLDB-ISSUE-336 bounded insert from https://www.draftguru.com.au/drafts/2025 (fetched 2026-11-06T00:00:00Z, sha256 0123456789abcdef)',
          ${club.id}, ${club.name}, 'Fixture Juniors', 17, NULL, 'Signed', 'signed', NULL,
          ${dgSource}, 'https://www.draftguru.com.au/drafts/2025#348', ${person.id}, ${next}, ${GUARD_URL})
      RETURNING id::int AS id`;
    pickId = pick.id;
    await sql`
      INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id, note)
      VALUES ('draft_picks', ${pick.id}, 'source_insert', ${sql.json({})},
          ${sql.json({ draft_year: 2025, draft_kind: 'pre_draft', player_url: GUARD_URL })},
          ${admin.id}, 'AFLDB-ISSUE-336 owner-approved correction (fixture)')`;
  }

  beforeAll(async () => {
    await importRole.validate();
    await lockDraftTables(process.env.AFLDB_TEST_DATABASE_URL!);
    dgSource = await sourceId('draftguru');
    // Run-4 `leaks` (F-003): the real importer records an import_batches row for a dry run it completes (and a
    // failed one for a refusal, by design); remember the high-water mark so afterAll removes exactly this block's.
    const [floor] = await sql<{ id: string }[]>`SELECT coalesce(max(id), 0)::text AS id FROM import_batches`;
    batchFloor = floor.id;
    await cleanup();
    await seedAuditedFixture();
    workDir = mkdtempSync(join(tmpdir(), 'afldb-dg348-'));
  }, 120_000);

  afterAll(async () => {
    try {
      await cleanup();
      // Each deleted batch is checked against every table that names one (no index on that column), which can pass the
      // client's statement timeout on a loaded host.
      await sql.begin(async (tx) => {
        await tx.unsafe('SET LOCAL statement_timeout = 0');
        await tx`DELETE FROM import_batches WHERE id > ${batchFloor}::bigint AND tool = 'import_draftguru.py'`;
      });
      if (workDir) rmSync(workDir, { recursive: true, force: true });
    } finally {
      await unlockDraftTables();
    }
  }, 600_000);

  it('an identity reload that carries the audited pick (NULL pick_number) unchanged is not refused',
    async () => {
    const run = guardRun([], ['--dry-run']);
    const out = run.stdout + run.stderr;
    expect(run.status, out).toBe(0);
    expect(out).toContain('DRY RUN');
    expect(out).toMatch(/reload guard\s*:?\s*clear/);
  }, 900_000);

  it('refuses an audited pick the snapshot does not carry — normal run and --dry-run — and writes nothing',
    async () => {
    expect(pickId).toBeGreaterThan(0);
    const before = await surface();

    for (const importerArgs of [[], ['--dry-run'], ['--dry-run', '--acknowledge-population-drop']]) {
      const run = guardRun(['--omit-url', GUARD_URL], importerArgs);
      const out = run.stdout + run.stderr;
      expect(run.status, `${importerArgs.join(' ')}\n${out}`).toBe(1);
      expect(out).toContain('REFUSED');
      expect(out).toContain('reload guard (AFLDB-ISSUE-348)');
      expect(out).toContain('1 pick deletion(s) (1 audited)');
      expect(out).toContain('1 person deletion(s) (1 audited)');
      // The whole draft surface is unchanged: not even a failed import_batches row (D-2).
      expect(await surface(), `surface changed after: ${importerArgs.join(' ')}`).toEqual(before);
    }
  }, 900_000);

  it('a changed dg_person_id on an audited person is a refused rewrite (D-5)', async () => {
    const [{ rank }] = await sql<{ rank: number }[]>`
      SELECT dg_person_id::int AS rank FROM draft_persons WHERE id = ${personId}`;
    const before = await surface();
    const renumbered = guardRun(['--incoming-rank', `${GUARD_URL}=${rank - 1}`], ['--dry-run']);
    const out = renumbered.stdout + renumbered.stderr;
    expect(renumbered.status, out).toBe(1);
    expect(out).toContain('1 audited person rewrite(s)');
    expect(await surface()).toEqual(before);
  }, 900_000);

  it('a reviewed reconciliation naming the exact keys and digest is the only way past; '
    + 'REPLACE_CLUB needs an owner ruling', async () => {
    const donors = await sql<{ id: number; origin: string }[]>`
      SELECT id::int AS id, original_club_raw AS origin FROM draft_picks
       WHERE source_id = ${dgSource} AND original_club_raw IS NOT NULL
         AND position('/' in original_club_raw) = 0 AND id <> ${pickId}
       ORDER BY id LIMIT 2`;
    expect(donors.length).toBe(2);
    const [school, replaced] = donors;
    const report = join(workDir, 'report.json');
    const driverArgs = [
      '--omit-url', GUARD_URL,
      '--incoming-origin', `${school.id}=${school.origin}/Fixture College`,
      '--incoming-origin', `${replaced.id}=Replacement Fixture Club`,
    ];
    const before = await surface();
    const refused = guardRun(driverArgs, ['--dry-run', '--guard-report', report]);
    const out = refused.stdout + refused.stderr;
    expect(refused.status, out).toBe(1);
    expect(out).toContain('2 original_club_raw change(s)');
    expect(out).toContain('1 pick deletion(s) (1 audited)');
    expect(await surface()).toEqual(before);

    const { effect_digest, effects } = JSON.parse(readFileSync(report, 'utf8')) as {
      effect_digest: string;
      effects: {
        deleted_picks: { id: number; key: unknown; reasons: string[] }[];
        deleted_persons: { player_url: string }[];
        origin_changes: { id: number; year: number; before: string; after: string; class: string }[];
      };
    };
    const classes = Object.fromEntries(effects.origin_changes.map((c) => [c.id, c.class]));
    expect(classes).toEqual({ [school.id]: 'INSERT_SCHOOL', [replaced.id]: 'REPLACE_CLUB' });

    const reconciliation = (rulings: unknown[]) => ({
      format: 'afldb-draftguru-reconciliation/1',
      stage_a_label: 'annual-html-20260826',
      effect_digest,
      acknowledged_deletions: effects.deleted_picks.map((d) => ({
        id: d.id, key: d.key, acknowledge_audit_orphans: d.reasons.length > 0 })),
      acknowledged_person_deletions: effects.deleted_persons.map((d) => ({ player_url: d.player_url })),
      acknowledged_protected_rewrites: [],
      acknowledged_protected_person_rewrites: [],
      origin_review: effects.origin_changes.map((c) => ({
        id: c.id, year: c.year, db: c.before, csv: c.after, class: c.class })),
      owner_rulings: rulings,
    });
    const withFile = (doc: unknown, name: string) => {
      const path = join(workDir, name);
      const body = JSON.stringify(doc);
      writeFileSync(path, body, 'utf8');
      return ['--reconciliation', path, '--reconciliation-sha256',
        createHash('sha256').update(body).digest('hex')];
    };

    const noRuling = guardRun(driverArgs, ['--dry-run', ...withFile(reconciliation([]), 'no-ruling.json')]);
    expect(noRuling.status, noRuling.stdout + noRuling.stderr).toBe(1);
    expect(noRuling.stdout + noRuling.stderr).toContain(`pick ${replaced.id} is REPLACE_CLUB`);
    expect(await surface()).toEqual(before);

    const ruled = guardRun(driverArgs, ['--dry-run', ...withFile(reconciliation([
      { id: replaced.id, decision: 'accept_incoming', reference: 'issue-348 integration fixture' },
    ]), 'ruled.json')]);
    const ruledOut = ruled.stdout + ruled.stderr;
    expect(ruled.status, ruledOut).toBe(0);
    expect(ruledOut).toContain('DRY RUN');
    // A dry run rolled its data writes back: only the retained failed import_batches row differs.
    const after = await surface();
    for (const table of SURFACE_TABLES.filter((t) => t !== 'import_batches')) {
      expect(after[table], table).toBe(before[table]);
    }
  }, 1_800_000);

  it('a column an active override covers is not an effect: the replay restores it (ISSUE-160)',
    async () => {
    const [donor] = await sql<{ id: number; url: string; year: number; kind: string; origin: string }[]>`
      SELECT id::int AS id, player_url AS url, draft_year::int AS year, draft_kind AS kind,
             original_club_raw AS origin
        FROM draft_picks
       WHERE source_id = ${dgSource} AND original_club_raw IS NOT NULL AND draft_kind IS NOT NULL
         AND id <> ${pickId}
       ORDER BY id DESC LIMIT 1`;
    const [admin] = await sql<{ id: number }[]>`SELECT id FROM auth_users WHERE email = ${GUARD_ADMIN_EMAIL}`;
    const entityKey = `${dgSource}|${donor.url}|${donor.year}|${donor.kind}`;
    try {
      // The state saveSourcePickFields leaves: the row carries the owner's value, an active
      // override and a data_edits audit row. The incoming source still carries its own value.
      await sql`UPDATE draft_picks SET original_club_raw = 'Owner Fixture Value' WHERE id = ${donor.id}`;
      await sql`
        INSERT INTO data_overrides (entity_type, entity_key, field_group, override_values, is_active, admin_user_id)
        VALUES ('draft_picks', ${entityKey}, 'player_info',
                ${sql.json({ original_club_raw: 'Owner Fixture Value' })}, true, ${admin.id})`;
      await sql`
        INSERT INTO data_edits (table_name, row_id, field_group, old_values, new_values, admin_user_id, note)
        VALUES ('draft_picks', ${donor.id}, 'player_info',
                ${sql.json({ original_club_raw: donor.origin })},
                ${sql.json({ original_club_raw: 'Owner Fixture Value' })}, ${admin.id}, 'issue-348 fixture')`;
      const run = guardRun(['--incoming-origin', `${donor.id}=${donor.origin}`], ['--dry-run']);
      const out = run.stdout + run.stderr;
      expect(run.status, out).toBe(0);
      expect(out).toMatch(/reload guard\s*:?\s*clear/);

      // Retire the override (ISSUE-160: a retired selection is never resurrected): the audited
      // row now WOULD be reverted to the source value, which the guard refuses.
      await sql`UPDATE data_overrides SET is_active = false WHERE entity_key = ${entityKey}`;
      const retired = guardRun(['--incoming-origin', `${donor.id}=${donor.origin}`], ['--dry-run']);
      const retiredOut = retired.stdout + retired.stderr;
      expect(retired.status, retiredOut).toBe(1);
      expect(retiredOut).toContain('1 audited pick rewrite(s)');
      expect(retiredOut).toContain('1 original_club_raw change(s)');
    } finally {
      await sql`DELETE FROM data_overrides WHERE entity_key = ${entityKey}`;
      await sql`DELETE FROM data_edits WHERE row_id = ${donor.id} AND note = 'issue-348 fixture'`;
      await sql`UPDATE draft_picks SET original_club_raw = ${donor.origin} WHERE id = ${donor.id}`;
    }
  }, 900_000);

  it('matches a reload key with a NULL component NULL-safely, as reload_keyed does', async () => {
    const [nullKind] = await sql<{ id: number }[]>`
      INSERT INTO draft_picks (draft_year, draft_type, draft_kind, pick_number, player_name_raw,
          link_status_value, candidate_count, source_id, source_record_id, draft_person_id,
          dg_person_id, player_url)
      VALUES (2024, 'Pre-Draft', NULL, NULL, 'Guard Fixture', 'unmatched', 0, ${dgSource},
          'https://www.draftguru.com.au/drafts/2024#348', ${personId},
          (SELECT dg_person_id FROM draft_persons WHERE id = ${personId}), ${GUARD_URL})
      RETURNING id::int AS id`;
    // A plain `=` never matches NULL; the guard must (IS NOT DISTINCT FROM, via common._key_match).
    const [plain] = await sql<{ n: number }[]>`
      SELECT count(*)::int AS n FROM draft_picks e
       WHERE e.id = ${nullKind.id} AND e.draft_kind = (SELECT NULL::text)`;
    expect(plain.n).toBe(0);
    const probe = importRole.spawn(python, [GUARD_DRIVER, '--probe-null-key', GUARD_URL, '2024'],
      { cwd: root });
    expect(probe.status, probe.stdout + probe.stderr).toBe(0);
    const { matched_pick_ids, deleted_pick_count, matched_person_ids } =
      JSON.parse(probe.stdout.trim().split('\n').pop()!) as {
        matched_pick_ids: number[]; deleted_pick_count: number; matched_person_ids: number[] };
    expect(matched_pick_ids).toEqual([nullKind.id]);
    expect(matched_person_ids).toEqual([personId]);
    const [{ total }] = await sql<{ total: number }[]>`
      SELECT count(*)::int AS total FROM draft_picks WHERE source_id = ${dgSource}`;
    expect(deleted_pick_count).toBe(total - 1);
  }, 300_000);
});
