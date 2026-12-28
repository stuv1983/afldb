// tools-ops | Pure test-environment preflight checks for DB-free and integration runs
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
/**
 * AFLDB-ISSUE-412: `npm run preflight -- --mode test` (alias `npm run test:preflight`) names every known
 * environment cause of a red suite BEFORE a long run: Node major, the Python that
 * tests/python-interpreter.ts resolves (and whether it imports psycopg), the retired
 * AFLDB_TEST_PYTHON, the git-ignored source snapshots DB-free suites read, the platform, and, when an
 * integration database is named, its identity and its base tier (schema-only versus seeded).
 *
 * Everything here is pure (inputs are parameters) so tests/workflow-preflight.test.ts can drive it.
 * tools/dev/preflight.ts does the I/O. Nothing here writes a file or a database.
 */
import type { PreflightFinding } from './preflight-core';

/** The Node major the hosts run (deploy/afldb.service and the settle wrappers pin v22.23.2). */
export const EXPECTED_NODE_MAJOR = 22;

export type SourceSnapshot = {
  /** Repository-relative path of the git-ignored snapshot. */
  path: string;
  /** What it is and where the accepted bytes come from. */
  provenance: string;
  /** The DB-free suites that read it directly. */
  readBy: readonly string[];
};

/**
 * The git-ignored snapshots that DB-free suites read directly (tests/source-snapshots.ts fails those
 * tests by name when one is absent). The integration seed needs more: docs/testing.md lists them.
 */
export const REQUIRED_SOURCE_SNAPSHOTS: readonly SourceSnapshot[] = [
  {
    path: 'data/sources/afltables/fitzroy_core/full-history-20260902',
    provenance: 'fitzRoy core full history accepted 2026-09-02 (131 files; '
      + 'docs/rebuild-manifests/afltables_fitzroy_core/full-history-20260902.json)',
    readBy: ['tests/fitzroy-core-import.test.ts'],
  },
  {
    path: 'data/sources/draftguru/annual-html-20260826',
    provenance: 'DraftGuru Stage A annual pages (raw/years pinned by '
      + 'docs/rebuild-manifests/draftguru/annual-html-20260826.json; parsed/rows.jsonl is derived)',
    readBy: ['tests/draftguru-acquisition.test.ts', 'tests/draftguru-import.test.ts'],
  },
  {
    path: 'data/sources/draftguru/annual-html-20260826/parsed/rows.jsonl',
    provenance: 'the parsed half of the DraftGuru Stage A pages; a copy with raw/ alone fails 6 tests',
    readBy: ['tests/draftguru-acquisition.test.ts'],
  },
  {
    path: 'data/sources/draftguru/person-html-20260826/raw/persons',
    provenance: 'DraftGuru frozen Stage B1 person sample, 247 files incl. sample.json and 120 raw pages (each pinned '
      + 'in issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/validation/fixture-inputs.json)',
    readBy: ['tests/draftguru-acquisition.test.ts'],
  },
  {
    path: 'data/sources/draftguru/full-history-20260826',
    provenance: 'DraftGuru frozen browser-export CSV corpus, a non-importable parity oracle '
      + '(DraftGuru contract csv_artifact; 42 CSV files)',
    readBy: ['tests/draftguru-acquisition.test.ts'],
  },
  {
    path: 'data/sources/afltables/coaches/coaches-20260905/coaches-20260905-raw.tar',
    provenance: 'AFL Tables coaches raw bundle (387 members), an owner-retained RB-1 input (pinned by '
      + 'tools/rebuild/afltables/afltables-contract.json coaches raw_bundle; docs/v2/isolated-rebuild.md section 6)',
    readBy: ['tests/coach-reconciliation.test.ts'],
  },
];

/**
 * AFLDB-ISSUE-412 round 2: inputs the owner has WITHHELD (22 Dec 2026). Every known copy of the 2025 AFL API
 * acquisition of 2026-10-20 descends from the ISSUE-331 quarantined store, and the owner refused those derivatives.
 * No test reads them: AFLDB-ISSUE-413 replaced them with a fresh public acquisition re-pinned in
 * tools/dev/brownlow-2025-rehearsal-pin.ts (AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT). The preflight reports absence as
 * expected and presence in the checkout as a warning.
 */
export const WITHHELD_SOURCE_INPUTS: readonly SourceSnapshot[] = [
  {
    path: 'data/sources/afl_api/fixtures/afl-api-2025-2026-10-20-014218',
    provenance: 'AFL API 2025 fixture snapshot of 2026-10-20 (ISSUE-331 lineage; production stage B0 pin '
      + 'FIXTURE_PREREQUISITE_PIN); withheld by owner decision of 2026-12-22',
    readBy: [],
  },
  {
    path: 'data/sources/afl_api/brownlow/afl-api-brownlow-2025-2026-10-20-014218',
    provenance: 'AFL API 2025 Brownlow snapshot of 2026-10-20 (ISSUE-331 lineage); withheld by owner decision of 2026-12-22',
    readBy: [],
  },
];

/**
 * AFLDB-ISSUE-414: Node 22 is the only supported runtime, so an unsupported major is refused by default (FAIL,
 * BLOCKED) before a long run starts. `allowUnsupported` is the explicit, non-authoritative opt-in
 * (`--allow-unsupported-node`, test mode only) for quick feedback on another major, such as the Windows Node 26
 * workstation (docs/testing.md section 7); it downgrades the refusal to a WARN and never makes the result authoritative.
 */
export function nodeVersionFinding(version: string, allowUnsupported = false): PreflightFinding {
  const major = Number(/^v?(\d+)\.\d+\.\d+/.exec(version)?.[1]);
  if (major === EXPECTED_NODE_MAJOR) {
    return { status: 'PASS', label: `Node ${version} (major ${EXPECTED_NODE_MAJOR}, as the hosts run)`, details: [] };
  }
  const why = `The DEV and production hosts run v22.23.2 (deploy/afldb.service); Node ${EXPECTED_NODE_MAJOR} is the only`
    + ' supported runtime (AFLDB-ISSUE-414). On streamanator put $HOME/.nvm/versions/node/v22.23.2/bin first on PATH.';
  if (allowUnsupported) {
    return {
      status: 'WARN',
      label: `Node ${version} is not major ${EXPECTED_NODE_MAJOR} (allowed by --allow-unsupported-node: NOT authoritative)`,
      details: [why, 'Results on this runtime are quick feedback only; the release result is Linux Node 22.'],
    };
  }
  return {
    status: 'FAIL',
    label: `Node ${version} is not the supported major ${EXPECTED_NODE_MAJOR}: refused before the run`,
    details: [why, 'For non-authoritative quick feedback on another major, pass --allow-unsupported-node.'],
  };
}

export type PythonProbe = { spawned: boolean; version?: string; psycopg: boolean };

export function pythonFinding(python: string, probe: PythonProbe, platform: string): PreflightFinding {
  if (!probe.spawned) {
    return {
      status: 'FAIL',
      label: `the test Python (${python}) does not run`,
      details: [setupHint(platform)],
    };
  }
  if (!probe.psycopg) {
    return {
      status: 'FAIL',
      label: `the test Python (${python}, ${probe.version ?? 'unknown version'}) cannot import psycopg`,
      details: [
        'About 80 Python-backed DB-free tests and every importer-spawning integration test fail without it.',
        setupHint(platform),
      ],
    };
  }
  return { status: 'PASS', label: `the test Python (${python}, ${probe.version ?? '?'}) imports psycopg`, details: [] };
}

function setupHint(platform: string): string {
  return platform === 'win32'
    ? 'tools/rebuild/python-runtime.requirements.txt pins Linux cp312 wheels only: on Windows set AFLDB_PYTHON to'
      + ' an interpreter of your own that has psycopg (never pip install into a global interpreter for this).'
    : 'Create the in-tree venv (docs/testing.md "Python"): python3.12 -m venv .venv && .venv/bin/python -m pip'
      + ' install --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt';
}

/** AFLDB_TEST_PYTHON was read by one suite only; ISSUE-412 retired it in favour of resolveTestPython. */
export function retiredPythonEnvFinding(env: Readonly<Record<string, string | undefined>>): PreflightFinding | undefined {
  if (!(env.AFLDB_TEST_PYTHON ?? '').trim()) return undefined;
  const alsoSet = (env.AFLDB_PYTHON ?? '').trim() !== '';
  return {
    status: alsoSet ? 'WARN' : 'FAIL',
    label: 'AFLDB_TEST_PYTHON is set but no test reads it any more (AFLDB-ISSUE-412)',
    details: [alsoSet
      ? 'AFLDB_PYTHON is also set and wins; unset AFLDB_TEST_PYTHON to avoid confusion.'
      : 'Rename it to AFLDB_PYTHON (or create the in-tree .venv); every Python-backed suite resolves through'
        + ' tests/python-interpreter.ts: AFLDB_PYTHON, then PYTHON, then <root>/.venv, then the system python.'],
  };
}

export function snapshotFindings(exists: (relativePath: string) => boolean): PreflightFinding[] {
  return REQUIRED_SOURCE_SNAPSHOTS.map((s) => (exists(s.path)
    ? { status: 'PASS' as const, label: `source snapshot ${s.path}`, details: [] }
    : {
      status: 'FAIL' as const,
      label: `source snapshot ${s.path} is missing`,
      details: [
        `${s.provenance}. Read by ${s.readBy.join(', ')}, whose snapshot tests FAIL without it (never skip).`,
        'Stage it read-only as docs/testing.md "Source snapshots" describes.',
      ],
    }));
}

export function withheldInputFindings(exists: (relativePath: string) => boolean): PreflightFinding[] {
  return WITHHELD_SOURCE_INPUTS.map((s) => (exists(s.path)
    ? {
      status: 'WARN' as const,
      label: `withheld input ${s.path} is present in the checkout`,
      details: [
        `${s.provenance}.`,
        'The owner has not authorised these bytes (AFLDB-ISSUE-412 round 2). Remove the copy from the checkout; the'
        + ' Brownlow rehearsal tests read the re-pinned AFLDB-ISSUE-413 acquisition instead (AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT).',
      ],
    }
    : { status: 'PASS' as const, label: `withheld input ${s.path} absent (expected; no test reads it, AFLDB-ISSUE-413)`, details: [] }));
}

/**
 * AFLDB-ISSUE-413: the re-pinned 2025 rehearsal source root. Unset is legitimate (the seven Brownlow rehearsal cases are
 * then declared `[blocked: …]` skips, counted as blocked); set, every pinned manifest and file must verify, or the
 * preflight is BLOCKED (a set but broken root would otherwise fail deep inside a 20-minute suite).
 */
export function brownlowRehearsalSourceFinding(root: string | undefined, problem: (root: string) => string | null): PreflightFinding {
  if (!root) {
    return { status: 'PASS', label: 'AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT not set (the seven AFLDB-ISSUE-413 Brownlow cases are declared blocked)', details: [] };
  }
  const why = problem(root);
  return why === null
    ? { status: 'PASS', label: 'AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT: every pinned 2025 rehearsal snapshot verifies', details: [] }
    : { status: 'FAIL', label: 'AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT does not hold the pinned 2025 rehearsal sources', details: [why,
      'docs/testing.md "Brownlow dedicated clones"; pins in tools/dev/brownlow-2025-rehearsal-pin.ts.'] };
}

export function platformFinding(platform: string): PreflightFinding {
  if (platform === 'linux') return { status: 'PASS', label: 'platform linux (the authoritative test platform)', details: [] };
  return {
    status: 'WARN',
    label: `platform ${platform} is not the authoritative test platform`,
    details: [
      'Linux is authoritative. Tests that need POSIX symlinks, chmod or bash are declared "[requires Linux]" and'
      + ' reported as skipped here; docs/testing.md lists them. A green run here is not the release result.',
    ],
  };
}

/** Refusals for the integration DSN before any connection (the value itself is never printed). */
export function testDsnProblems(dsn: string): string[] {
  let url: URL;
  try {
    url = new URL(dsn);
  } catch {
    return ['AFLDB_TEST_DATABASE_URL is not a parseable URL (value not printed).'];
  }
  const problems: string[] = [];
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) problems.push(`unexpected scheme ${url.protocol}`);
  if (url.hostname.includes(',')) problems.push('a multi-host DSN is refused');
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!database.endsWith('_test')) problems.push(`database '${database}' does not end in _test`);
  if (['afldb_dev', 'afldb_prod'].includes(database)) problems.push(`database '${database}' is never a test target`);
  return problems;
}

export type TestBaseTier = 'schema-only' | 'seeded' | 'partial';
export type SeedCounts = {
  clubs: number;
  organizations: number;
  afltables_source: number;
  seasons: number;
  players: number;
  matches: number;
  draft_picks: number;
  award_winners: number;
};

/** One read-only statement; every count is cast so postgres.js returns numbers, not strings. */
export const SEED_COUNTS_SQL = `
SELECT (SELECT count(*) FROM clubs)::int AS clubs,
       (SELECT count(*) FROM club_organizations)::int AS organizations,
       (SELECT count(*) FROM sources WHERE key = 'afltables')::int AS afltables_source,
       (SELECT count(*) FROM seasons)::int AS seasons,
       (SELECT count(*) FROM players)::int AS players,
       (SELECT count(*) FROM matches)::int AS matches,
       (SELECT count(*) FROM draft_picks)::int AS draft_picks,
       (SELECT count(*) FROM award_winners)::int AS award_winners`;

/**
 * Seeded means every reference class the integration suites read is populated (the tier S rebuild,
 * docs/testing.md). Every count zero is a migrated schema-only base (migrations seed none of these rows:
 * measured on the AFLDB-ISSUE-412 schema-only base). Anything else is partial: a leaked fixture (for example
 * the two ISSUE-228 clubs that settle-afl-api once left behind) or an interrupted seed, which is neither base.
 */
export function classifySeedTier(counts: SeedCounts): TestBaseTier {
  const values = Object.values(counts);
  if (values.every((n) => n > 0)) return 'seeded';
  if (values.every((n) => n === 0)) return 'schema-only';
  return 'partial';
}

/**
 * `tier-p` is the seeded base PLUS the tier P overlay (tools/v2/rebuild-tier-p.ts, ISSUE-363). The overlay is what
 * tests/integration/gridley-corpus.test.ts G-a and G-b need (docs/testing.md "Tier P overlay").
 */
export type ExpectedBase = 'seeded' | 'schema-only' | 'tier-p' | 'any';

export function seedTierFinding(tier: TestBaseTier, counts: SeedCounts, expected: ExpectedBase): PreflightFinding {
  const details = [Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(' ')];
  if (tier === 'partial') {
    details.push('Neither a migrated schema-only base nor a seeded one: a leaked fixture or an interrupted seed.'
      + ' Recreate the database from its template before trusting any result.');
    return { status: 'FAIL', label: 'integration database base tier: partial', details };
  }
  // tier-p is judged in two parts: this function requires the seeded tier S base, tierPFinding the overlay on it.
  const wanted = expected === 'tier-p' ? 'seeded' : expected;
  if (wanted !== 'any' && tier !== wanted) {
    details.push(tier === 'schema-only'
      ? 'A schema-only base is valid only for the suites designed for it (docs/testing.md "Bases"); about 76'
        + ' integration files need the seeded tier S rebuild and fail on missing clubs, sources or players.'
      : 'A seeded base was found where a schema-only base was expected.');
    if (expected === 'tier-p') {
      details.push('--expect-base tier-p needs the seeded base first (docs/testing.md "Build the seeded base"), then the'
        + ' tier P overlay on a fresh copy of it (docs/testing.md "Tier P overlay").');
    }
    return { status: 'FAIL', label: `integration database base tier: ${tier} (expected ${expected})`, details };
  }
  if (tier === 'schema-only' && expected === 'any') {
    details.push('Schema-only: suites that need seeded reference data will fail; pass --expect-base seeded for a'
      + ' full integration run (docs/testing.md "Bases").');
    return { status: 'WARN', label: 'integration database base tier: schema-only', details };
  }
  return { status: 'PASS', label: `integration database base tier: ${tier}`, details };
}

/**
 * AFLDB-ISSUE-412 round 2 (S6): the tier P overlay signal. tools/v2/rebuild-tier-p.ts writes no marker row, so the
 * signal is the overlay's own, exact content signature: the active `matches/match_event` overrides authored by the
 * GAP-029 label applier's actor, the active `draft_picks/selection` overrides authored by the overlay's own Super
 * Admin, and the labelled matches those overrides produce. A tier S base holds none of these (it has zero
 * auth_users; the tool refuses a target that already has any). The counts are the tool's own constants
 * (64 evidence entries, EXPECTED_ROOKIES = 8), pinned against the tool and the evidence file in
 * tests/workflow-preflight.test.ts so a change there cannot silently make this signal stale.
 */
export const TIER_P_LABEL_ACTOR_EMAIL = 'v2-gap-029-event-correction@example.invalid';
export const TIER_P_ROOKIE_ACTOR_EMAIL = 'tier-p-overlay@tier-p-overlay.net';
export const TIER_P_EXPECTED = { labels: 64, rookies: 8 } as const;

export type TierPSignal = { label_overrides: number; rookie_overrides: number; labelled_matches: number };
export type TierPState = 'present' | 'absent' | 'partial';

/** One read-only statement; every count is cast so postgres.js returns numbers, not strings. */
export const TIER_P_SIGNAL_SQL = `
SELECT (SELECT count(*) FROM data_overrides o JOIN auth_users u ON u.id = o.admin_user_id
         WHERE o.is_active AND o.entity_type = 'matches' AND o.field_group = 'match_event'
           AND u.email = '${TIER_P_LABEL_ACTOR_EMAIL}')::int AS label_overrides,
       (SELECT count(*) FROM data_overrides o JOIN auth_users u ON u.id = o.admin_user_id
         WHERE o.is_active AND o.entity_type = 'draft_picks' AND o.field_group = 'selection'
           AND u.email = '${TIER_P_ROOKIE_ACTOR_EMAIL}')::int AS rookie_overrides,
       (SELECT count(*) FROM matches WHERE match_event IS NOT NULL)::int AS labelled_matches`;

/**
 * present: exactly the overlay's counts. absent: neither override family exists (tier S, whatever else the base
 * holds). Anything else is partial: an interrupted overlay (the tool has no repair path) or a base edited by hand.
 */
export function classifyTierP(signal: TierPSignal): TierPState {
  if (signal.label_overrides === TIER_P_EXPECTED.labels && signal.rookie_overrides === TIER_P_EXPECTED.rookies
    && signal.labelled_matches === TIER_P_EXPECTED.labels) return 'present';
  if (signal.label_overrides === 0 && signal.rookie_overrides === 0) return 'absent';
  return 'partial';
}

const OVERLAY_STEP = 'Build it on a fresh copy of the seeded base with tools/v2/rebuild-tier-p.ts (docs/testing.md "Tier P overlay"),'
  + ' then run the Gridley suite on a further copy of that overlay.';

/**
 * The tier P verdict. `signal` is null when the base is not seeded (nothing to read). Under --expect-base tier-p an
 * absent or partial overlay is a FAIL (BLOCKED) naming the overlay step; under seeded/any it is INFO or WARN, so a
 * routine seeded run still states that gridley-corpus G-a and G-b cannot pass without it. schema-only expects none.
 */
export function tierPFinding(tier: TestBaseTier, signal: TierPSignal | null, expected: ExpectedBase): PreflightFinding | undefined {
  if (expected === 'schema-only') return undefined;
  if (tier !== 'seeded' || signal === null) return undefined;
  const state = classifyTierP(signal);
  const counts = `label_overrides=${signal.label_overrides} rookie_overrides=${signal.rookie_overrides} labelled_matches=${signal.labelled_matches}`;
  if (state === 'present') {
    return { status: expected === 'tier-p' ? 'PASS' : 'INFO', label: 'tier P overlay present (seeded base plus the GAP-029 labels and Rookie selections)',
      details: [counts] };
  }
  if (expected === 'tier-p') {
    return state === 'absent'
      ? { status: 'FAIL', label: 'tier P overlay absent on the seeded base (expected tier-p)',
        details: [counts, 'tests/integration/gridley-corpus.test.ts G-a and G-b fail on tier S alone.', OVERLAY_STEP] }
      : { status: 'FAIL', label: 'tier P overlay incomplete on the seeded base (expected tier-p)',
        details: [counts, `Expected label_overrides=${TIER_P_EXPECTED.labels} rookie_overrides=${TIER_P_EXPECTED.rookies}`
          + ` labelled_matches=${TIER_P_EXPECTED.labels}: an interrupted overlay has no repair path. Drop the copy and rebuild it.`, OVERLAY_STEP] };
  }
  return state === 'absent'
    ? { status: 'INFO', label: 'tier P overlay absent: gridley-corpus G-a and G-b need it and fail on this base',
      details: [counts, 'Every other seeded suite is unaffected. Pass --expect-base tier-p to require it. ' + OVERLAY_STEP] }
    : { status: 'WARN', label: 'tier P overlay incomplete on the seeded base',
      details: [counts, 'An interrupted or hand-edited overlay: drop the copy and rebuild it. ' + OVERLAY_STEP] };
}
