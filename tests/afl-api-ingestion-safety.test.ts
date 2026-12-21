import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type postgres from 'postgres';
import {
  afterEach, beforeEach, describe, expect, it,
} from 'vitest';

import { emptyAflApiBrownlowCounters, runSettleAflApiBrownlow } from '@/lib/acquisition/afl-api-brownlow';
import { AFL_API_FIXTURE_ACQUISITION_KIND } from '@/lib/acquisition/afl-api-fixture-identity';
import type { AflApiIngestionControls } from '@/lib/acquisition/afl-api-ingestion-control';
import {
  proveAflApiIngestionPreflight,
  requireSameAflApiDatabase,
  type AflApiDatabaseIdentity,
  type AflApiIngestionPreflight,
} from '@/lib/acquisition/afl-api-ingestion-safety';
import type { CanonicalApplyTargetInput } from '@/lib/acquisition/canonical-apply';
import { missingAflApiSeasonEnumeration } from '@/lib/acquisition/afl-api-season-enumeration';
import { POSSIBLE_EXISTING_MATCH } from '@/lib/acquisition/match-rekey';
import type { JsonValue } from '@/lib/acquisition/observations';
import { baselineCanonicalHash } from '@/lib/acquisition/promotion-review';
import { diffFields } from '@/lib/acquisition/reconciliation';
import {
  automaticApplyTargets,
  normaliseAflApiCountersAfterFullRollback,
  runSettleAflApi,
  type AflApiSettleBundle,
  type AflApiSettleCounters,
} from '@/lib/acquisition/settle-afl-api';
import {
  applySeasonGateIssueKey,
  canonicalApplyIssueKey,
  clearMatchIdentityFinding,
  clearSeasonGateFinding,
  closeApplyFindingIfOpen,
  describeApplyRefusal,
  draftApplyRefusalIssue,
  draftMatchIdentityIssue,
  emptySettleCounters,
  finalizeSettleImportBatch,
  MATCH_IDENTITY_FIELDS,
  MATCH_IDENTITY_REFUSAL,
  matchIdentityIssueKey,
  newApplyFindingLedger,
  recordApplyOutcomeFindings,
  recordMatchIdentityFinding,
  SettleCoreError,
  settleImportBatchTerminalFields,
  splitMatchIdentityChange,
  type ApplyFindingScope,
  type MatchIdentityIssueInput,
} from '@/lib/acquisition/settle-core';
import { asImportBatchId } from '@/lib/import-batch-id';
import { parseSourceFamilyRegistry } from '@/lib/acquisition/source-families';
import { loadEnv, SKIP_DOTENV_ENV } from '../tools/current-season/load-env';
import { runAflApiFixturesSettleCli } from '../tools/current-season/settle-afl-api-fixtures';
import { runFixtureScheduleCli } from '../tools/current-season/settle-afl-api-fixture-schedule';
import { predecessorText } from './rollover-predecessor-fixture';
import { resolveTestPython } from './python-interpreter';

const ROOT = join(__dirname, '..');
const readSource = (path: string): string => readFileSync(join(ROOT, path), 'utf8');

describe('AFLDB-ISSUE-244 F005 — deployed AFL API service gate environment', () => {
  for (const unitPath of [
    'deploy/afldb-settle-afl-api.service',
    'deploy/afldb-settle-afl-api-brownlow.service',
  ]) {
    it(`${unitPath} retains DATABASE_URL but still treats the writer connection as a distinct supplied secret`, () => {
      const unit = readSource(unitPath);
      expect(unit).not.toMatch(/^\s*UnsetEnvironment=.*\bDATABASE_URL\b/m);
      expect(unit).toMatch(/^EnvironmentFile=/m);
      expect(unit).not.toMatch(/^\s*UnsetEnvironment=.*\bAFLDB_IMPORT_DATABASE_URL\b/m);
    });
  }
});

/**
 * AFLDB-ISSUE-232 — the two AFL API units' credential boundary.
 *
 * Same hazard AFLDB-ISSUE-220 found on the web unit: `EnvironmentFile=` loads
 * the whole `.env`, and `UnsetEnvironment=` is a hand-typed deny list that
 * silently misses any name added to `.env.example` after it was last edited.
 * These units had missed seven DSNs and the IMAP login. The name sets below
 * are derived from `.env.example` (commented optional assignments included)
 * on every run, never hand-typed, so a future DSN or secret added there fails
 * here until both units deny it.
 */
describe('AFLDB-ISSUE-232 — AFL API unit credential boundary', () => {
  const envExample = readSource('.env.example');
  const definedNames = Array.from(
    new Set(Array.from(envExample.matchAll(/^#?\s*([A-Z][A-Z0-9_]*)=/gm), (m) => m[1])),
  );
  const dsnNames = definedNames.filter((name) => name.endsWith('DATABASE_URL'));
  // Credential-shaped names: secrets, passwords, tokens, (API) keys, login
  // users. Suffix-anchored, so AFLDB_EXTERNAL_API_USER_AGENT (`_USER` mid-name)
  // is not a secret.
  const isSecretName = (name: string): boolean => /(_SECRET|_PASSWORD|_API_KEY|_TOKEN|_KEY|_USER)$/.test(name);
  const secretNames = definedNames.filter(isSecretName);

  const KEPT_DSNS = ['DATABASE_URL', 'AFLDB_IMPORT_DATABASE_URL'];
  const EXPLICIT_SECRETS = [
    'AFLDB_SESSION_SECRET',
    'AFLDB_SMTP_USER',
    'AFLDB_SMTP_PASSWORD',
    'AFLDB_EMAIL_INTAKE_SECRET',
    'AFLDB_REVALIDATE_SECRET',
    'AFLDB_INTAKE_IMAP_USER',
    'AFLDB_INTAKE_IMAP_PASSWORD',
  ];
  // Non-secret operational configuration the chains read; none may be denied.
  const REQUIRED_SETTINGS = [
    'AFLDB_AFL_API_BASE_URL',
    'AFLDB_AFL_API_CFS_BASE_URL',
    'AFLDB_AFL_API_SAPI_BASE_URL',
    'AFLDB_EXTERNAL_API_USER_AGENT',
  ];

  /** Every name any `UnsetEnvironment=` line denies (systemd accumulates repeated lines). */
  const deniedBy = (unit: string): Set<string> => new Set(
    [...unit.replace(/\r\n/g, '\n').matchAll(/^UnsetEnvironment=(.*)$/gm)]
      .flatMap((match) => match[1].trim().split(/\s+/))
      .filter((name) => name !== ''),
  );

  it('derives a non-trivial name set from .env.example, commented assignments included', () => {
    // Guards the derivation: if it shrank, the per-name checks would pass vacuously.
    expect(dsnNames).toEqual(expect.arrayContaining(KEPT_DSNS));
    expect(dsnNames.length).toBeGreaterThan(KEPT_DSNS.length + 5);
    // Commented optional maintenance DSNs are part of the set.
    expect(dsnNames).toEqual(expect.arrayContaining(['AFLDB_PROD_IMPORT_DATABASE_URL', 'AFLDB_CODE_TEST_DATABASE_URL']));
    expect(secretNames).toEqual(expect.arrayContaining(EXPLICIT_SECRETS));
    expect(secretNames).not.toContain('AFLDB_EXTERNAL_API_USER_AGENT');
  });

  it('classifies every credential suffix, and only by suffix', () => {
    for (const name of [
      'X_SECRET', 'X_PASSWORD', 'X_API_KEY', 'X_TOKEN', 'X_KEY', 'X_USER', 'KALI_AFL_API_KEY',
    ]) {
      expect(isSecretName(name)).toBe(true);
    }
    for (const name of [
      'AFLDB_EXTERNAL_API_USER_AGENT', 'AFLDB_AFL_API_BASE_URL', 'AFLDB_TOKEN_BUCKET_SIZE',
      'AFLDB_KEYS_DIR', 'AFLDB_AFL_API_BROWNLOW_ENABLED',
    ]) {
      expect(isSecretName(name)).toBe(false);
    }
  });

  for (const unitPath of [
    'deploy/afldb-settle-afl-api.service',
    'deploy/afldb-settle-afl-api-brownlow.service',
  ]) {
    describe(unitPath, () => {
      const unit = readSource(unitPath);
      const denied = deniedBy(unit);

      it('loads .env and denies through UnsetEnvironment= only', () => {
        expect(unit).toMatch(/^EnvironmentFile=\/home\/arm\/projects\/afldb\/\.env\r?$/m);
        expect(denied.size).toBeGreaterThan(0);
      });

      it('retains exactly DATABASE_URL and AFLDB_IMPORT_DATABASE_URL among the DSNs', () => {
        const retained = dsnNames.filter((name) => !denied.has(name)).sort();
        expect(retained).toEqual([...KEPT_DSNS].sort());
      });

      it.each(dsnNames.filter((name) => !KEPT_DSNS.includes(name)))('denies DSN %s', (name) => {
        expect(denied.has(name)).toBe(true);
      });

      it.each(EXPLICIT_SECRETS)('denies credential %s', (name) => {
        expect(denied.has(name)).toBe(true);
      });

      it('denies every credential-shaped name .env.example defines', () => {
        expect(secretNames.filter((name) => !denied.has(name))).toEqual([]);
      });

      it('keeps the non-secret operational settings the chain reads', () => {
        for (const name of [...REQUIRED_SETTINGS, 'AFLDB_AFL_API_BROWNLOW_ENABLED']) {
          expect(denied.has(name)).toBe(false);
        }
      });
    });
  }
});

describe('AFLDB-ISSUE-244 F016 — live database identity invariant', () => {
  it('allows distinct roles on the same live database', () => {
    expect(() => requireSameAflApiDatabase(
      { database: 'afldb_test', role: 'afldb_app' },
      { database: 'afldb_test', role: 'afldb_import' },
    )).not.toThrow();
  });

  it('refuses a different live writer database and names databases without exposing DSNs', () => {
    expect(() => requireSameAflApiDatabase(
      { database: 'afldb_dev', role: 'afldb_app' },
      { database: 'afldb_test', role: 'afldb_import' },
    )).toThrow(/afldb_dev.*afldb_test/);
    try {
      requireSameAflApiDatabase(
        { database: 'afldb_dev', role: 'afldb_app' },
        { database: 'afldb_test', role: 'afldb_import' },
      );
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).not.toContain('postgresql://');
    }
  });
});

describe('AFLDB-ISSUE-244 F016 — both canonical writer CLIs preflight before settle', () => {
  for (const [path, settleCall] of [
    ['tools/current-season/settle-afl-api.ts', 'runSettleAflApi(sql,'],
    ['tools/current-season/settle-afl-api-brownlow.ts', 'runSettleAflApiBrownlow(sql,'],
  ]) {
    it(`${path} proves live control/writer identity before invoking its canonical settle`, () => {
      const source = readSource(path);
      expect(source.indexOf('proveAflApiIngestionPreflight(sql)'))
        .toBeLessThan(source.indexOf(settleCall));
    });
  }
});

/* ------------------------------------------------------------------ *
 * AFLDB-ISSUE-343 — the two fixture ingestion CLIs read the switches
 * through DATABASE_URL but write through AFLDB_IMPORT_DATABASE_URL, so
 * they must carry the same control/writer identity proof as the two
 * canonical writers above before their first write-capable statement.
 * ------------------------------------------------------------------ */

describe('AFLDB-ISSUE-343 — both fixture ingestion CLIs preflight before their first write', () => {
  for (const [path, clientCreation, firstWrite] of [
    ['tools/current-season/settle-afl-api-fixtures.ts', 'const sql = deps.sql ?? createImportClient();', 'await sql.begin(async (tx)'],
    ['tools/current-season/settle-afl-api-fixture-schedule.ts', 'sql = postgres(dsn,', 'await settleAflApiFixtureStage('],
  ]) {
    it(`${path} proves live control/writer identity inside the writer's try/finally, before any write`, () => {
      const source = readSource(path);
      const proof = source.indexOf('proveAflApiIngestionPreflight(sql)');
      expect(proof).toBeGreaterThan(0);
      expect(proof).toBeLessThan(source.indexOf(firstWrite));
      // Inside the try whose finally ends an owned client: a refusal closes it.
      expect(source.lastIndexOf('try {', proof)).toBeGreaterThan(source.indexOf(clientCreation));
      expect(source.indexOf('if (ownsClient) await sql.end(', proof)).toBeGreaterThan(proof);
      // The unbound DATABASE_URL-only switch read is gone from the production path.
      expect(source).not.toContain('readAflApiIngestionControls(');
    });
  }
});

describe('AFLDB-ISSUE-343 — fixture CLI entry boundaries refuse a mismatched control/writer identity', () => {
  const LABEL = 'issue343-fixtures-snapshot';
  const ENABLED: AflApiIngestionControls = { currentSeasonEnabled: true, brownlowAdminEnabled: false };
  const DISABLED: AflApiIngestionControls = { currentSeasonEnabled: false, brownlowAdminEnabled: false };
  const IDENTITY_QUERY = 'SELECT current_database() AS database, current_user AS role';
  const scratchRoots: string[] = [];
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    for (const dir of scratchRoots.splice(0)) rmSync(dir, { recursive: true, force: true });
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
  });

  /**
   * A scratch project root holding one hash-bound `--fixtures-only` snapshot of the real retained
   * 2026 season feed (no fixture.json files), COPIES of the tracked reference files, and the
   * explicit predecessor seasons registry (2026 in progress), so the seal admits a write and both
   * CLIs reach their database boundary.
   */
  function projectRoot(): string {
    const root = mkdtempSync(join(tmpdir(), 'afldb-issue343-'));
    scratchRoots.push(root);
    mkdirSync(join(root, 'data', 'reference'), { recursive: true });
    for (const name of ['source-families.json', 'afl-api-identities.json']) {
      writeFileSync(join(root, 'data', 'reference', name), readSource(`data/reference/${name}`));
    }
    writeFileSync(join(root, 'data', 'reference', 'seasons.json'), predecessorText('data/reference/seasons.json'));
    const dir = join(root, 'data', 'sources', 'afl_api', 'fixtures', LABEL);
    mkdirSync(dir, { recursive: true });
    const feed = readFileSync(join(ROOT, 'tests', 'fixtures', 'afl_api', 'seasons', '00-season-matches-2026.raw.json'));
    writeFileSync(join(dir, '00-season-matches.json'), feed);
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({
      source_key: 'afl_api', acquisition_kind: AFL_API_FIXTURE_ACQUISITION_KIND, season: 2026,
      files: [{ file: '00-season-matches.json', sha256: createHash('sha256').update(feed).digest('hex') }],
    }));
    return root;
  }

  class WriterReached extends Error {
    constructor(detail: string) { super(`writer reached: ${detail}`); this.name = 'WriterReached'; }
  }

  /**
   * A writer client on live database `database`. It answers ONLY the identity query; any other
   * statement, transaction or unsafe query is a write-capable use and records `writeAttempted`.
   */
  function makeWriter(database: string) {
    const statements: string[] = [];
    const state = { writeAttempted: false };
    const reached = (detail: string): never => {
      state.writeAttempted = true;
      throw new WriterReached(detail);
    };
    const sql = Object.assign(
      async (strings: TemplateStringsArray) => {
        const text = strings.join('?').replace(/\s+/g, ' ').trim();
        statements.push(text);
        if (text === IDENTITY_QUERY) return [{ database, role: 'afldb_import' }];
        return reached(text);
      },
      {
        begin: async () => reached('begin'),
        unsafe: async () => reached('unsafe'),
        end: async () => undefined,
      },
    ) as unknown as postgres.Sql;
    return { sql, statements, state };
  }

  /**
   * The control side of the proof: switches read on `controlDatabase`, compared through the REAL
   * `requireSameAflApiDatabase` against the writer's own live identity answer.
   */
  const preflightOn = (controlDatabase: string, controls: AflApiIngestionControls) =>
    async (writerSql: postgres.Sql): Promise<AflApiIngestionPreflight> => {
      const control: AflApiDatabaseIdentity = { database: controlDatabase, role: 'afldb_app' };
      const [writer] = await writerSql<AflApiDatabaseIdentity[]>`
        SELECT current_database() AS database, current_user AS role
      `;
      requireSameAflApiDatabase(control, writer);
      return { controls, control, writer };
    };

  type EntryDeps = {
    projectRoot: string;
    sql: postgres.Sql;
    log: (line: string) => void;
    ingestionPreflight?: (writerSql: postgres.Sql) => Promise<AflApiIngestionPreflight>;
  };
  const ENTRY_POINTS: [string, (argv: string[], deps: EntryDeps) => Promise<unknown>][] = [
    ['settle-afl-api-fixtures.ts', (argv, deps) => runAflApiFixturesSettleCli(argv, deps)],
    ['settle-afl-api-fixture-schedule.ts', (argv, deps) => runFixtureScheduleCli(argv, deps)],
  ];

  for (const [name, run] of ENTRY_POINTS) {
    describe(name, () => {
      for (const flag of ['--dry-run', '--apply']) {
        it(`${flag}: control database A enabled, writer database B — refuses with zero writes`, async () => {
          const writer = makeWriter('afldb_b_test');
          const error = await run(['--label', LABEL, flag], {
            projectRoot: projectRoot(), sql: writer.sql, log: () => {},
            ingestionPreflight: preflightOn('afldb_a_test', ENABLED),
          }).then(() => null, (failure: unknown) => failure);

          expect(error).toBeInstanceOf(Error);
          expect((error as Error).message).toMatch(
            /control database 'afldb_a_test' does not match writer database 'afldb_b_test'/,
          );
          expect(writer.state.writeAttempted).toBe(false);
          expect(writer.statements).toEqual([IDENTITY_QUERY]);
        });
      }

      it('matching identity but a disabled switch refuses with zero writes', async () => {
        const writer = makeWriter('afldb_test');
        await expect(run(['--label', LABEL, '--apply'], {
          projectRoot: projectRoot(), sql: writer.sql, log: () => {},
          ingestionPreflight: preflightOn('afldb_test', DISABLED),
        })).rejects.toThrow(/current-season ingestion is disabled/);
        expect(writer.state.writeAttempted).toBe(false);
      });

      it('matching identity with the switch enabled proceeds to the writer (gate permits progression)', async () => {
        const writer = makeWriter('afldb_test');
        const lines: string[] = [];
        await expect(run(['--label', LABEL, '--dry-run'], {
          projectRoot: projectRoot(), sql: writer.sql, log: (line) => lines.push(line),
          ingestionPreflight: preflightOn('afldb_test', ENABLED),
        })).rejects.toThrow(WriterReached);
        expect(writer.state.writeAttempted).toBe(true);
        expect(writer.statements[0]).toBe(IDENTITY_QUERY);
        expect(lines).toContain(
          'AFL API ingestion preflight: control database = afldb_test, writer database = afldb_test.',
        );
      });

      it('the real preflight fails closed without a control DSN, before the writer is touched', async () => {
        const writer = makeWriter('afldb_test');
        delete process.env.DATABASE_URL;
        await expect(run(['--label', LABEL, '--dry-run'], {
          projectRoot: projectRoot(), sql: writer.sql, log: () => {},
        })).rejects.toThrow('DATABASE_URL is not configured for the control database');
        expect(writer.statements).toEqual([]);
        expect(writer.state.writeAttempted).toBe(false);
      });

      it('--validate-only opens no connection and runs no preflight', async () => {
        const writer = makeWriter('afldb_b_test');
        let preflightCalls = 0;
        await run(['--label', LABEL, '--validate-only'], {
          projectRoot: projectRoot(), sql: writer.sql, log: () => {},
          ingestionPreflight: async (writerSql) => {
            preflightCalls += 1;
            return preflightOn('afldb_a_test', ENABLED)(writerSql);
          },
        });
        expect(preflightCalls).toBe(0);
        expect(writer.statements).toEqual([]);
      });
    });
  }
});

describe('AFLDB-ISSUE-244 F004 — completeness gate wiring and outcome reporting', () => {
  it('passes --require-complete-source into the transactional writer before its commit decision', () => {
    const settle = readSource('src/lib/acquisition/settle-afl-api.ts');
    const cli = readSource('tools/current-season/settle-afl-api.ts');
    expect(cli).toContain('requireCompleteSource: args.requireCompleteSource');
    expect(settle.indexOf('throw new RequireCompleteSourceRollback'))
      .toBeLessThan(settle.indexOf('if (!options.apply) throw new DryRunRollback'));
  });

  it('renders completeness refusal separately from dry-run rollback and committed apply', () => {
    const cli = readSource('tools/current-season/settle-afl-api.ts');
    expect(cli).toContain("result.rollbackReason === 'require_complete_source'");
    expect(cli).toContain('COMPLETENESS GATE REFUSED COMMIT');
    expect(cli).toContain('Dry-run rollback.');
    expect(cli).toContain('Applied as import batch');
  });
});

describe('AFLDB-ISSUE-244 F016 — malformed control DSN safety', () => {
  it('fails closed without echoing a malformed control DSN secret before touching the writer', async () => {
    const secret = 'issue244-malformed-control-secret';
    let writerTouched = false;
    const writerSql = new Proxy(function writerSqlStub() {}, {
      apply() {
        writerTouched = true;
        throw new Error('writer must not be touched for a malformed control DSN');
      },
    }) as unknown as postgres.Sql;

    const error = await proveAflApiIngestionPreflight(
      writerSql,
      { DATABASE_URL: `postgresql://control:${secret}@[::1` },
    ).then(() => null, (failure: unknown) => failure);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(
      'AFL API ingestion refused: unable to read the control database or prove live writer identity.',
    );
    expect((error as Error).message).not.toContain(secret);
    expect(writerTouched).toBe(false);
  });
});

describe('AFLDB-ISSUE-244 F004 — full rollback counter truth', () => {
  it('zeros durable effects while retaining source, input and planning facts', () => {
    const counters: AflApiSettleCounters = {
      ...emptySettleCounters(),
      snapshotMatches: 7,
      snapshotPlayerMatchRows: 42,
      buildFailures: 3,
      venueProviderUnmapped: 2,
      seasonFeedMatches: 218,
      seasonFeedComplete: 1,
      seasonFeedStatusCounts: { CONCLUDED: 218 },
      nonParticipantPlayerRows: 1,
    };
    Object.assign(counters, {
      payloadsCreated: 1,
      versionsAppended: 2,
      observationsCorrected: 3,
      observationsHistoryOnly: 4,
      observationsMarkedAbsent: 5,
      observationsReappeared: 6,
      projectionRowsWritten: 7,
      candidatesCreated: 8,
      candidatesRefreshed: 9,
      dataIssuesOpened: 10,
      dataIssuesRefreshed: 11,
      dataIssuesResolved: 12,
      canonicalRowsInserted: 13,
      canonicalRowsUpdated: 14,
      canonicalApplicationsLogged: 15,
      attendanceEnrichmentsApplied: 16,
      derivedRecomputeRuns: 17,
      derivedRecomputePlayers: 18,
      observationsSeen: 19,
      payloadsReused: 20,
      observationsUnchanged: 21,
      absenceSweepSkipped: 22,
      unresolvedIdentityPlayer: 23,
      unresolvedIdentityMatch: 24,
      corroboratedForeignOwned: 25,
      canonicalApplyFailures: 26,
      canonicalApplyRefusals: 27,
      candidatesMootLeftPending: 28,
      recordsDeferred: { awaiting_identity: 29 },
    });

    normaliseAflApiCountersAfterFullRollback(counters);

    for (const counter of [
      'payloadsCreated', 'versionsAppended', 'observationsCorrected',
      'observationsHistoryOnly', 'observationsMarkedAbsent', 'observationsReappeared',
      'projectionRowsWritten', 'candidatesCreated', 'candidatesRefreshed',
      'dataIssuesOpened', 'dataIssuesRefreshed', 'dataIssuesResolved',
      'canonicalRowsInserted', 'canonicalRowsUpdated', 'canonicalApplicationsLogged',
      'attendanceEnrichmentsApplied', 'derivedRecomputeRuns', 'derivedRecomputePlayers',
    ] as const) {
      expect(counters[counter]).toBe(0);
    }
    expect(counters).toMatchObject({
      snapshotMatches: 7,
      snapshotPlayerMatchRows: 42,
      buildFailures: 3,
      venueProviderUnmapped: 2,
      // AFLDB-ISSUE-231: the season feed is an input fact, retained on a rollback.
      seasonFeedMatches: 218,
      seasonFeedComplete: 1,
      seasonFeedStatusCounts: { CONCLUDED: 218 },
      // AFLDB-ISSUE-255: a classification of the source, not a durable write; retained.
      nonParticipantPlayerRows: 1,
      observationsSeen: 19,
      payloadsReused: 20,
      observationsUnchanged: 21,
      absenceSweepSkipped: 22,
      unresolvedIdentityPlayer: 23,
      unresolvedIdentityMatch: 24,
      corroboratedForeignOwned: 25,
      canonicalApplyFailures: 26,
      canonicalApplyRefusals: 27,
      candidatesMootLeftPending: 28,
      recordsDeferred: { awaiting_identity: 29 },
    });
  });
});

/* ------------------------------------------------------------------ *
 * AFLDB-ISSUE-244 F008 — import_batches terminal lifecycle
 * ------------------------------------------------------------------ */

describe('AFLDB-ISSUE-244 F008 — terminal batch field mapping (pure)', () => {
  it('maps a committed run: completed, versions appended -> records_inserted, canonical counters kept in validation_result', () => {
    const counters: AflApiSettleCounters = {
      ...emptySettleCounters(), snapshotMatches: 4, snapshotPlayerMatchRows: 90, buildFailures: 0, venueProviderUnmapped: 0,
      seasonFeedMatches: 0, seasonFeedComplete: 0, seasonFeedStatusCounts: {}, nonParticipantPlayerRows: 1,
      observationsSeen: 7, versionsAppended: 5, observationsUnchanged: 2,
      canonicalRowsInserted: 3, canonicalRowsUpdated: 1, canonicalApplicationsLogged: 4,
    };
    const fields = settleImportBatchTerminalFields(counters, 1);
    expect(fields).toMatchObject({
      status: 'completed', recordsInserted: 5, recordsUpdated: 0, recordsRejected: 1,
    });
    // The counters travel by reference into validation_result — nothing is re-derived.
    expect(fields.validationResult).toBe(counters);
    expect(fields.validationResult).toMatchObject({
      canonicalRowsInserted: 3, canonicalRowsUpdated: 1, canonicalApplicationsLogged: 4,
      // AFLDB-ISSUE-255: the operator-visible classification lands in the batch evidence too.
      nonParticipantPlayerRows: 1,
    });
  });

  it('counts records_rejected from the persisted import_rejections rows, not from an in-memory counter', () => {
    // Three unresolved-identity counters but only two rejection rows were written
    // (one refusal produced a data_issues row, not an import_rejections row).
    const counters: AflApiSettleCounters = {
      ...emptySettleCounters(), snapshotMatches: 1, snapshotPlayerMatchRows: 3, buildFailures: 0, venueProviderUnmapped: 0,
      seasonFeedMatches: 0, seasonFeedComplete: 0, seasonFeedStatusCounts: {}, nonParticipantPlayerRows: 0,
      unresolvedIdentityPlayer: 3, versionsAppended: 4,
    };
    expect(settleImportBatchTerminalFields(counters, 2).recordsRejected).toBe(2);
  });

  it('maps an idempotent replay to a terminal zero-change batch — no false inserts, updates or rejections', () => {
    const counters: AflApiSettleCounters = {
      ...emptySettleCounters(), snapshotMatches: 217, snapshotPlayerMatchRows: 9890, buildFailures: 0, venueProviderUnmapped: 0,
      seasonFeedMatches: 0, seasonFeedComplete: 0, seasonFeedStatusCounts: {}, nonParticipantPlayerRows: 0,
      observationsSeen: 434, versionsAppended: 0, observationsUnchanged: 434,
    };
    expect(settleImportBatchTerminalFields(counters, 0)).toMatchObject({
      status: 'completed', recordsInserted: 0, recordsUpdated: 0, recordsRejected: 0,
    });
    expect(counters).toMatchObject({
      canonicalRowsInserted: 0, canonicalRowsUpdated: 0, canonicalApplicationsLogged: 0,
    });
  });

  it('maps a Brownlow-shaped run: refused vote sets stay in validation_result, only persisted rejection rows are counted', () => {
    const counters = emptyAflApiBrownlowCounters();
    Object.assign(counters, {
      voteSetsSeen: 3, voteSetsPlanned: 2, voteSetsRefused: { unknown_match: 1, match_identity_conflict: 1 },
      observationsSeen: 3, versionsAppended: 3, canonicalRowsInserted: 3, canonicalApplicationsLogged: 3,
    });
    // unknown_match writes an import_rejections row; the apply-time
    // match_identity_conflict writes a data_issues row only.
    const fields = settleImportBatchTerminalFields(counters, 1);
    expect(fields).toMatchObject({ status: 'completed', recordsInserted: 3, recordsUpdated: 0, recordsRejected: 1 });
    expect(fields.validationResult).toMatchObject({
      voteSetsRefused: { unknown_match: 1, match_identity_conflict: 1 }, canonicalRowsInserted: 3,
    });
  });

  it.each([
    ['a negative versions count', { versionsAppended: -1 }, 0],
    ['a fractional versions count', { versionsAppended: 1.5 }, 0],
    ['a NaN versions count', { versionsAppended: Number.NaN }, 0],
    ['a negative rejection count', { versionsAppended: 1 }, -1],
  ])('refuses to finalise from %s', (_label, counters, rejected) => {
    expect(() => settleImportBatchTerminalFields(counters, rejected)).toThrow(SettleCoreError);
  });
});

type BatchStubOptions = {
  /** `import_rejections` rows the stub reports for the batch. */
  rejectionRows?: number;
  /** Rows the finalising UPDATE reports closing (default 1); 0 simulates "no running batch row". */
  closedRows?: number;
  /** Makes the finalising UPDATE itself fail. */
  closeError?: Error;
  /** AFLDB-ISSUE-350: the season existence read reports no `seasons` row for the bundle's season. */
  seasonRowMissing?: boolean;
};

/**
 * A stand-in `postgres.Sql` that answers only the statements a run over an EMPTY
 * bundle issues, records every statement in order, and reports whether the
 * transaction callback committed or rolled back. Anything else is an error, so
 * a new write the run starts making must be taught to this stub deliberately.
 */
function makeBatchLifecycleSql(options: BatchStubOptions = {}) {
  const statements: { text: string; values: unknown[] }[] = [];
  const state: { outcome: 'committed' | 'rolled_back' | null } = { outcome: null };
  const tx = Object.assign(
    async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const text = strings.join('?').replace(/\s+/g, ' ').trim();
      statements.push({ text, values });
      // AFLDB-ISSUE-265: the shared settle/legacy-promotion gate is the run's first call
      // (`acquireSettlePromotionGate`): read both timeouts, set both, the gate, restore both.
      if (text.startsWith("SELECT current_setting('lock_timeout')")) return [{ lockTimeout: '0', statementTimeout: '0' }];
      if (text.startsWith('SELECT set_config(')) return [];
      if (text.startsWith('SELECT pg_advisory_xact_lock_shared(')) return [];
      if (text === 'SELECT id, key FROM sources') return [{ id: 1, key: 'afl_api' }];
      if (text === "SELECT id FROM sources WHERE key = 'afl_api'") return [{ id: 1 }];
      if (text === 'SELECT year FROM seasons WHERE year = ?') return options.seasonRowMissing ? [] : [{ year: values[0] }];
      if (text.startsWith('INSERT INTO import_batches')) return [{ id: '42' }];
      if (text.startsWith('SELECT count(*)::int AS n FROM import_rejections')) {
        return [{ n: options.rejectionRows ?? 0 }];
      }
      if (text.startsWith('UPDATE import_batches')) {
        if (options.closeError) throw options.closeError;
        return options.closedRows === 0 ? [] : [{ id: '42' }];
      }
      // V2-GAP-023: the leaderboard is staged on the observation spine (persistSourceObservation:
      // no stored head, so payload + version + head inserts; then the absence sweep).
      if (text.startsWith('SELECT v.version_seq AS')) return [];
      if (text.startsWith('INSERT INTO staging.source_payloads')) return [];
      if (text.startsWith('INSERT INTO staging.source_record_versions')) return [];
      if (text.startsWith('INSERT INTO staging.source_records')) return [];
      if (text.startsWith('UPDATE staging.source_records')) return [];
      throw new Error(`unexpected statement in the batch-lifecycle stub: ${text}`);
    },
    { json: (value: unknown) => ({ jsonValue: value }) },
  );
  const sql = {
    begin: async (callback: (t: typeof tx) => Promise<unknown>) => {
      try {
        const result = await callback(tx);
        state.outcome = 'committed';
        return result;
      } catch (error) {
        state.outcome = 'rolled_back';
        throw error;
      }
    },
  } as unknown as postgres.Sql;
  const kinds = () => statements.map((s) => s.text.split(' ').slice(0, 3).join(' '));
  return { sql, statements, state, kinds };
}

const SOURCE_FAMILIES = parseSourceFamilyRegistry(
  JSON.parse(readSource('data/reference/source-families.json')),
);

function emptyBundle(buildFailures: AflApiSettleBundle['buildFailures'] = []): AflApiSettleBundle {
  return {
    snapshotLabel: 'issue244-f008', season: 2026, bundleContractVersion: 2, units: [], buildFailures,
    seasonFeed: missingAflApiSeasonEnumeration(2026, 'CD_S2026014'),
  };
}

describe('AFLDB-ISSUE-244 F008 — finalizeSettleImportBatch()', () => {
  it('counts persisted rejections then closes exactly the running batch row, stamping the terminal columns', async () => {
    const { sql, statements } = makeBatchLifecycleSql({ rejectionRows: 2 });
    const counters = { ...emptySettleCounters(), versionsAppended: 6 };
    const fields = await sql.begin((tx) => finalizeSettleImportBatch(tx, asImportBatchId('42'), counters));

    expect(fields).toMatchObject({ recordsInserted: 6, recordsUpdated: 0, recordsRejected: 2 });
    expect(statements).toHaveLength(2);
    expect(statements[0].text).toContain('FROM import_rejections WHERE import_batch_id = ?');
    expect(statements[0].values).toEqual(['42']);
    const update = statements[1];
    expect(update.text).toContain("status = 'completed'");
    expect(update.text).toContain('completed_at = clock_timestamp()');
    expect(update.text).toContain("WHERE id = ? AND status = 'running'");
    expect(update.values).toEqual([6, 0, 2, { jsonValue: counters }, '42']);
  });

  it('fails when the batch row cannot be closed, so the surrounding transaction cannot commit', async () => {
    const { sql, state } = makeBatchLifecycleSql({ closedRows: 0 });
    await expect(sql.begin((tx) => finalizeSettleImportBatch(
      tx, asImportBatchId('42'), emptySettleCounters(),
    ))).rejects.toThrow(/expected to close exactly one running batch row/);
    expect(state.outcome).toBe('rolled_back');
  });
});

describe('AFLDB-ISSUE-244 F008 — runSettleAflApi() batch lifecycle', () => {
  const base = { registry: SOURCE_FAMILIES, autoApply: false, inProgressSeasons: [2026] } as const;

  it('a committed apply finalises the batch inside the transaction, after the writes and before commit', async () => {
    const { sql, state, kinds, statements } = makeBatchLifecycleSql({ rejectionRows: 0 });
    const result = await runSettleAflApi(sql, { ...base, bundle: emptyBundle(), apply: true });

    expect(result.applied).toBe(true);
    expect(result.batchId).toBe('42');
    expect(state.outcome).toBe('committed');
    expect(kinds().slice(-3)).toEqual(['INSERT INTO import_batches', 'SELECT count(*)::int AS', 'UPDATE import_batches SET']);
    // What the batch says is what the run returned.
    expect(statements.at(-1)?.values[3]).toEqual({ jsonValue: result.counters });
  });

  // AFLDB-ISSUE-265: before every other statement of the run, and nothing but the four gate statements ahead
  // of `loadRefs`' first read: current_setting, set_config, the SHARED gate, set_config.
  it('takes the shared settle/promotion gate first, ahead of every read and write', async () => {
    const { sql, statements } = makeBatchLifecycleSql({ rejectionRows: 0 });
    await runSettleAflApi(sql, { ...base, bundle: emptyBundle(), apply: true });
    const kind = (text: string) => (/current_setting/.test(text) ? 'read'
      : /pg_advisory_xact_lock_shared/.test(text) ? 'gate'
        : /set_config/.test(text) ? 'set' : 'other');
    expect(statements.slice(0, 4).map((s) => kind(s.text))).toEqual(['read', 'set', 'gate', 'set']);
    expect(statements[2].values).toEqual([717275, 4]);
    expect(statements.slice(4).some((s) => kind(s.text) !== 'other')).toBe(false);
    expect(statements.slice(4).length).toBeGreaterThan(0);
  });

  it('a dry-run still exercises the real finalising UPDATE, then rolls back and presents no committed batch', async () => {
    const { sql, state, kinds } = makeBatchLifecycleSql();
    const result = await runSettleAflApi(sql, { ...base, bundle: emptyBundle(), apply: false });

    expect(kinds().at(-1)).toBe('UPDATE import_batches SET');
    expect(state.outcome).toBe('rolled_back');
    expect(result.applied).toBe(false);
    expect(result.batchId).toBeNull();
    expect(result.rollbackReason).toBe('dry_run');
  });

  it('a --require-complete-source refusal never finalises the batch and rolls the whole transaction back (F004 preserved)', async () => {
    const { sql, state, kinds } = makeBatchLifecycleSql();
    const result = await runSettleAflApi(sql, {
      ...base, apply: true, requireCompleteSource: true,
      bundle: emptyBundle([{ providerMatchId: null, error: 'unkeyed' }]),
    });

    expect(result.rollbackReason).toBe('require_complete_source');
    expect(result.applied).toBe(false);
    expect(result.batchId).toBeNull();
    expect(state.outcome).toBe('rolled_back');
    expect(kinds().some((kind) => kind.startsWith('UPDATE import_batches'))).toBe(false);
  });

  it('a finalisation failure fails the run and rolls the transaction back — nothing is committed beside a running batch', async () => {
    const zeroClosed = makeBatchLifecycleSql({ closedRows: 0 });
    await expect(runSettleAflApi(zeroClosed.sql, { ...base, bundle: emptyBundle(), apply: true }))
      .rejects.toThrow(/expected to close exactly one running batch row/);
    expect(zeroClosed.state.outcome).toBe('rolled_back');

    const dbError = makeBatchLifecycleSql({ closeError: new Error('permission denied for table import_batches') });
    await expect(runSettleAflApi(dbError.sql, { ...base, bundle: emptyBundle(), apply: true }))
      .rejects.toThrow(/permission denied/);
    expect(dbError.state.outcome).toBe('rolled_back');
  });
});

// AFLDB-ISSUE-350: the settle never creates a `seasons` row. With matches to write and no row it stops with a named
// HALT before the batch row and every write (instead of 23503 afl_api_match_season_fkey after the unit loop began);
// a run with no units (every off-season night) never reads the season at all.
describe('AFLDB-ISSUE-350 — runSettleAflApi() with a season that has no seasons row', () => {
  const base = { registry: SOURCE_FAMILIES, autoApply: true, inProgressSeasons: [2026] } as const;
  const withUnits = (): AflApiSettleBundle => ({ ...emptyBundle(), units: [{ bundle: {} as never, settleRecords: [] }] });

  it('HALTs season_row_missing before the batch row, names the remedy and commits nothing', async () => {
    const { sql, state, statements } = makeBatchLifecycleSql({ seasonRowMissing: true });
    const result = await runSettleAflApi(sql, { ...base, bundle: withUnits(), apply: true, requireCompleteSource: true });

    expect(result.halt?.reason).toBe('season_row_missing');
    expect(result.halt?.detail).toMatchObject({ season: 2026, units: 1 });
    expect(String(result.halt?.detail.remedy)).toMatch(/issue350-season-open-production/);
    expect(result.applied).toBe(false);
    expect(result.batchId).toBeNull();
    expect(state.outcome).toBe('rolled_back');
    expect(statements.some((s) => s.text.startsWith('INSERT INTO import_batches'))).toBe(false);
    expect(statements.filter((s) => s.text === 'SELECT year FROM seasons WHERE year = ?')).toHaveLength(1);
  });

  it('a run with no units never reads the season: the off-season nightly is untouched', async () => {
    const { sql, state, statements } = makeBatchLifecycleSql({ seasonRowMissing: true });
    const result = await runSettleAflApi(sql, { ...base, bundle: emptyBundle(), apply: true });

    expect(result.halt).toBeNull();
    expect(result.applied).toBe(true);
    expect(state.outcome).toBe('committed');
    expect(statements.some((s) => s.text.includes('FROM seasons'))).toBe(false);
  });
});

describe('AFLDB-ISSUE-244 F008 — runSettleAflApiBrownlow() batch lifecycle', () => {
  const base = {
    registry: SOURCE_FAMILIES, season: 2026, matchVotes: [], inProgressSeasons: [2026], autoApply: false,
    leaderboardStatus: 'LIVE' as string | null,
    leaderboard: [{
      providerPlayerId: 'CD_I1', providerTeamId: 'CD_T1', votes: 5, eligible: true, winner: false, leader: false, roundVotes: [],
    }],
  };

  it('a committed observe-only run is a committed batch and is closed like an applying one', async () => {
    const { sql, state, kinds } = makeBatchLifecycleSql();
    const result = await runSettleAflApiBrownlow(sql, { ...base, apply: true, observeOnly: true });

    expect(result.applied).toBe(true);
    expect(result.batchId).toBe('42');
    expect(state.outcome).toBe('committed');
    // The batch opens first, the leaderboard is staged on the spine under it (head lookup, payload,
    // version and head inserts, then the absence sweep), and the batch is closed last (V2-GAP-023).
    const all = kinds();
    expect(all.slice(-2)).toEqual(['SELECT count(*)::int AS', 'UPDATE import_batches SET']);
    expect(all.slice(-8, -2)).toEqual([
      'INSERT INTO import_batches',
      'SELECT v.version_seq AS',
      'INSERT INTO staging.source_payloads',
      'INSERT INTO staging.source_record_versions',
      'INSERT INTO staging.source_records',
      'UPDATE staging.source_records SET',
    ]);
    expect(result.counters).toMatchObject({
      leaderboardObservationsSeen: 1, leaderboardVersionsAppended: 1, leaderboardObservationsUnchanged: 0,
      leaderboardMarkedAbsent: 0,
    });
  });

  it('the batch validation_result carries the FINAL counters, leaderboard reconciliation included', async () => {
    const { sql, statements } = makeBatchLifecycleSql();
    const result = await runSettleAflApiBrownlow(sql, { ...base, apply: true, observeOnly: false });

    expect(result.counters.leaderboardPlayersCompared).toBe(1);
    expect(result.counters.leaderboardMismatches).toBe(1);
    // Stamped inside the transaction, so it must already agree with what the caller gets back.
    expect(statements.at(-1)?.values[3]).toEqual({ jsonValue: result.counters });
  });

  it('a dry-run finalises (real UPDATE) then rolls back and presents no committed batch', async () => {
    const { sql, state, kinds } = makeBatchLifecycleSql();
    const result = await runSettleAflApiBrownlow(sql, { ...base, apply: false, observeOnly: false });

    expect(kinds().at(-1)).toBe('UPDATE import_batches SET');
    expect(state.outcome).toBe('rolled_back');
    expect(result.applied).toBe(false);
    expect(result.batchId).toBeNull();
  });

  it('a finalisation failure fails the run and rolls the transaction back', async () => {
    const { sql, state } = makeBatchLifecycleSql({ closedRows: 0 });
    await expect(runSettleAflApiBrownlow(sql, { ...base, apply: true, observeOnly: false }))
      .rejects.toThrow(/expected to close exactly one running batch row/);
    expect(state.outcome).toBe('rolled_back');
  });
});

describe('AFLDB-ISSUE-244 F008 — finalisation placement in the fixtures-only tool and the writers', () => {
  it('every committing AFL API writer finalises after its last write/gate and before its dry-run rollback', () => {
    const normal = readSource('src/lib/acquisition/settle-afl-api.ts');
    expect(normal.indexOf('throw new RequireCompleteSourceRollback'))
      .toBeLessThan(normal.indexOf('await finalizeSettleImportBatch('));
    expect(normal.indexOf('await finalizeSettleImportBatch('))
      .toBeLessThan(normal.indexOf('if (!options.apply) throw new DryRunRollback'));

    const brownlow = readSource('src/lib/acquisition/afl-api-brownlow.ts');
    expect(brownlow.indexOf('await recomputeBrownlowCoverage(tx'))
      .toBeLessThan(brownlow.indexOf('await finalizeSettleImportBatch('));
    expect(brownlow.indexOf('await finalizeSettleImportBatch('))
      .toBeLessThan(brownlow.indexOf('if (!options.apply) throw new DryRunRollback'));

    const fixtures = readSource('tools/current-season/settle-afl-api-fixtures.ts');
    expect(fixtures.indexOf('await persistAflApiFixtureObservations('))
      .toBeLessThan(fixtures.indexOf('await finalizeSettleImportBatch('));
    expect(fixtures.indexOf('await finalizeSettleImportBatch('))
      .toBeLessThan(fixtures.indexOf('if (!args.apply) throw new DryRunRollback'));
  });

  it('no AFL API writer closes its batch outside the settle transaction', () => {
    for (const path of [
      'src/lib/acquisition/settle-afl-api.ts',
      'src/lib/acquisition/afl-api-brownlow.ts',
      'tools/current-season/settle-afl-api-fixtures.ts',
      'tools/current-season/settle-afl-api.ts',
      'tools/current-season/settle-afl-api-brownlow.ts',
    ]) {
      expect(readSource(path), path).not.toMatch(/UPDATE\s+import_batches/);
    }
  });
});

/* ------------------------------------------------------------------ *
 * AFLDB-ISSUE-244 I244-F009 — durable evidence for an automatic-apply refusal
 * ------------------------------------------------------------------ */

type StubIssueRow = {
  entityType: string;
  entityId: number | null;
  issueType: string;
  issueKey: string;
  severity: string;
  description: string;
  details: Record<string, unknown>;
  resolvedAt: string | null;
  resolution: string | null;
};

/**
 * A stand-in transaction holding a tiny in-memory `data_issues` table that
 * models exactly the three statements the F009 helpers issue: the once-per-run
 * open-key read, `writeSettleDataIssue()`'s upsert (one OPEN row per
 * `(issue_type, issue_key)`, refreshed in place) and the owner-scoped resolver.
 * `transact()` snapshots the table and restores it when the callback throws —
 * the rollback a dry-run, an F004 refusal or a HALT delivers. Any other
 * statement is an error, so a write to `promotion_candidates`,
 * `promotion_decisions` or `import_rejections` fails the test by construction.
 */
function makeApplyFindingStub(seed: StubIssueRow[] = []) {
  let rows: StubIssueRow[] = structuredClone(seed);
  const statements: { text: string; values: unknown[] }[] = [];
  const tx = Object.assign(
    async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const text = strings.join('?').replace(/\s+/g, ' ').trim();
      statements.push({ text, values });
      if (text.startsWith('SELECT issue_key AS "issueKey" FROM data_issues')) {
        const [issueType, owner, sourceKey] = values;
        return rows
          .filter((row) => row.issueType === issueType && row.resolvedAt === null
            && row.details.owner === owner && row.details.source_key === sourceKey)
          .map((row) => ({ issueKey: row.issueKey }));
      }
      if (text.startsWith('INSERT INTO data_issues')) {
        const [entityType, entityId, issueType, issueKey, severity, description, json] = values as [
          string, number | null, string, string, string, string, { jsonValue: Record<string, unknown> },
        ];
        const details = structuredClone(json.jsonValue);
        const open = rows.find((row) => row.issueType === issueType && row.issueKey === issueKey
          && row.resolvedAt === null);
        if (open) {
          Object.assign(open, { entityId, severity, description, details });
          return [{ inserted: false }];
        }
        rows.push({
          entityType, entityId, issueType, issueKey, severity, description, details,
          resolvedAt: null, resolution: null,
        });
        return [{ inserted: true }];
      }
      if (text.startsWith('UPDATE data_issues SET resolved_at = now(), resolution = ?')) {
        const [resolution, issueType, issueKey, owner] = values;
        const hit = rows.filter((row) => row.issueType === issueType && row.issueKey === issueKey
          && row.resolvedAt === null && row.details.owner === owner);
        for (const row of hit) {
          row.resolvedAt = 'resolved-by-settle';
          row.resolution = resolution as string;
        }
        return hit.map((_row, index) => ({ id: String(index) }));
      }
      throw new Error(`unexpected statement in the apply-finding stub: ${text}`);
    },
    { json: (value: unknown) => ({ jsonValue: value }) },
  ) as unknown as postgres.TransactionSql;
  const transact = async <T>(callback: (t: postgres.TransactionSql) => Promise<T>): Promise<T> => {
    const snapshot = structuredClone(rows);
    try {
      return await callback(tx);
    } catch (error) {
      rows = snapshot;
      throw error;
    }
  };
  return {
    tx,
    transact,
    statements,
    rows: () => rows,
    open: () => rows.filter((row) => row.resolvedAt === null),
    kinds: () => statements.map((s) => s.text.split(' ').slice(0, 2).join(' ')),
  };
}

const APPLY_SCOPE: ApplyFindingScope = {
  issueType: 'canonical_apply_failed', issueOwner: 'AFLDB-ISSUE-122', sourceKey: 'afl_api',
};

function playerApplyUnit(externalRecordId = 'M1|T1|P1') {
  return {
    family: 'player_match_stats',
    externalRecordId,
    season: 2026,
    matchKey: '2026|R1|2026-03-12|Carlton|Richmond',
    inProgressSeasons: [2026] as readonly number[],
    targets: [{
      targetTable: 'player_match_stats', renderedFields: ['kicks', 'marks'], sourceVersionSeq: 3,
    }],
  };
}

const refusedResult = (targetTable: string, refusal: string) => ({ targetTable, applied: false, refusal });
const appliedResult = (targetTable: string) => ({ targetTable, applied: true, refusal: null });
const PLAYER_KEY = 'afl_api|apply|player_match_stats|M1|T1|P1|player_match_stats';

describe('AFLDB-ISSUE-244 F009 — refusal finding draft', () => {
  it('names the machine refusal code, the target and only the FIELD NAMES — never values, payloads or errors', () => {
    const draft = draftApplyRefusalIssue({
      scope: APPLY_SCOPE, family: 'player_match_stats', externalRecordId: 'M1|T1|P1',
      targetTable: 'player_match_stats', targetId: 77, refusal: 'foreign_source_owner',
      sourceVersionSeq: 3, fields: ['kicks', 'marks'], matchKey: '2026|R1|2026-03-12|Carlton|Richmond',
    });

    expect(draft.issueType).toBe('canonical_apply_failed');
    expect(draft.issueKey).toBe(PLAYER_KEY);
    expect(draft.issueKey).toBe(canonicalApplyIssueKey('afl_api', 'player_match_stats', 'M1|T1|P1', 'player_match_stats'));
    expect(draft.entityType).toBe('player_match_stats');
    expect(draft.entityId).toBe(77);
    expect(draft.description).toContain('(foreign_source_owner)');
    expect(Object.keys(draft.details).sort()).toEqual([
      'external_record_id', 'family', 'fields', 'issue', 'match_key', 'owner', 'refusal',
      'source_key', 'source_version_seq', 'target_table',
    ]);
    expect(draft.details).toMatchObject({
      owner: 'AFLDB-ISSUE-122', source_key: 'afl_api', refusal: 'foreign_source_owner',
      fields: ['kicks', 'marks'], source_version_seq: 3,
    });
    expect(JSON.stringify(draft)).not.toMatch(/postgres(ql)?:\/\/|password|error|stack/i);
  });

  it('keeps the applier vocabulary verbatim and grades fail-closed refusals as errors', () => {
    expect(describeApplyRefusal('foreign_source_owner').severity).toBe('warning');
    expect(describeApplyRefusal('manual_authority_conflict').severity).toBe('warning');
    expect(describeApplyRefusal('stale_canonical_target').severity).toBe('warning');
    expect(describeApplyRefusal('ownership_indeterminate').severity).toBe('error');
    expect(describeApplyRefusal('manual_authority_indeterminate').severity).toBe('error');
    expect(describeApplyRefusal('some_future_refusal').explanation).toBe('the applier refused the write');
  });

  it('I244-F030: possible_existing_match has a specific operator explanation and error severity (an INSERT would duplicate a fixture)', () => {
    const described = describeApplyRefusal(POSSIBLE_EXISTING_MATCH);
    expect(POSSIBLE_EXISTING_MATCH).toBe('possible_existing_match');
    expect(described.severity).toBe('error');
    // Not the generic fallback: the vocabulary names this refusal.
    expect(described.explanation).not.toBe('the applier refused the write');
    expect(described.explanation).toContain('may already be this fixture');
    expect(described.explanation).toContain('never performed');
  });
});

describe('AFLDB-ISSUE-244 F009 — recordApplyOutcomeFindings() lifecycle', () => {
  it('A: a refused player target opens exactly one finding carrying the machine reason, and writes nothing else', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [refusedResult('player_match_stats', 'foreign_source_owner')],
      { player_match_stats: 77 }, counters,
    );

    expect(stub.open()).toHaveLength(1);
    expect(stub.open()[0]).toMatchObject({
      issueKey: PLAYER_KEY, entityType: 'player_match_stats', entityId: 77, severity: 'warning',
    });
    expect(stub.open()[0].details.refusal).toBe('foreign_source_owner');
    expect(counters).toMatchObject({ dataIssuesOpened: 1, dataIssuesRefreshed: 0, dataIssuesResolved: 0 });
    // The caller's refusal counter is not double-counted by the finding writer.
    expect(counters.canonicalApplyRefusals).toBe(0);
    // No candidate, decision, rejection or canonical-application write.
    expect(stub.statements.every((s) => /data_issues/.test(s.text))).toBe(true);
  });

  it('B: an identical replay refreshes the one open finding in place — no duplicate pending spam', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    for (let run = 0; run < 3; run += 1) {
      await recordApplyOutcomeFindings(
        stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
        [refusedResult('player_match_stats', 'foreign_source_owner')],
        { player_match_stats: 77 }, counters,
      );
    }

    expect(stub.rows()).toHaveLength(1);
    expect(stub.open()).toHaveLength(1);
    expect(counters).toMatchObject({ dataIssuesOpened: 1, dataIssuesRefreshed: 2 });
  });

  it('B2: a changed refusal reason refreshes the same finding rather than opening a second', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [refusedResult('player_match_stats', 'foreign_source_owner')], {}, counters,
    );
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [refusedResult('player_match_stats', 'manual_authority_conflict')], {}, counters,
    );

    expect(stub.rows()).toHaveLength(1);
    expect(stub.open()[0].details.refusal).toBe('manual_authority_conflict');
  });

  it('C: a dependent refusal is per target — an applied sibling closes ITS finding and opens nothing', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    const unit = {
      ...playerApplyUnit('M1'),
      family: 'match',
      targets: [
        { targetTable: 'matches', renderedFields: ['home_score'], sourceVersionSeq: 1 },
        { targetTable: 'match_period_scores', renderedFields: ['period_scores'], sourceVersionSeq: 1 },
      ],
    };
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), unit,
      [appliedResult('matches'), refusedResult('match_period_scores', 'foreign_source_owner')],
      { matches: 5, match_period_scores: 5 }, counters,
    );

    expect(stub.open().map((row) => row.issueKey)).toEqual(['afl_api|apply|match|M1|match_period_scores']);
    expect(stub.open()[0].entityId).toBe(5);
  });

  it('D: a later successful auto-apply closes the pending refusal (self-heal)', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [refusedResult('player_match_stats', 'ownership_indeterminate')], {}, counters,
    );
    expect(stub.open()).toHaveLength(1);

    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [appliedResult('player_match_stats')], {}, counters,
    );

    expect(stub.open()).toHaveLength(0);
    expect(stub.rows()[0]).toMatchObject({ resolution: 'canonical_apply_succeeded' });
    expect(counters.dataIssuesResolved).toBe(1);
  });

  it('D2: a target that no longer differs (nothing_to_write / not offered) closes the refusal as moot, and opens no finding', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [refusedResult('player_match_stats', 'foreign_source_owner')], {}, counters,
    );

    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [refusedResult('player_match_stats', 'nothing_to_write')], {}, counters,
    );
    expect(stub.open()).toHaveLength(0);
    expect(stub.rows()[0].resolution).toBe('canonical_apply_not_needed');

    // Same outcome through the no-diff path the writer takes without invoking the applier.
    const stub2 = makeApplyFindingStub();
    const ledger2 = newApplyFindingLedger();
    const counters2 = emptySettleCounters();
    await recordApplyOutcomeFindings(
      stub2.tx, APPLY_SCOPE, ledger2, playerApplyUnit(),
      [refusedResult('player_match_stats', 'stale_canonical_target')], {}, counters2,
    );
    await closeApplyFindingIfOpen(
      stub2.tx, APPLY_SCOPE, newApplyFindingLedger(), PLAYER_KEY, 'canonical_apply_not_needed', counters2,
    );
    expect(stub2.open()).toHaveLength(0);
  });

  it('D3: healing is bounded — the open set is read ONCE per run and an unchanged target costs no statement', async () => {
    const stub = makeApplyFindingStub();
    const ledger = newApplyFindingLedger();
    const counters = emptySettleCounters();
    for (let player = 0; player < 50; player += 1) {
      await closeApplyFindingIfOpen(
        stub.tx, APPLY_SCOPE, ledger,
        canonicalApplyIssueKey('afl_api', 'player_match_stats', `M1|T1|P${player}`, 'player_match_stats'),
        'canonical_apply_not_needed', counters,
      );
    }
    expect(stub.statements).toHaveLength(1);
    expect(stub.kinds()).toEqual(['SELECT issue_key']);
  });

  it('E: replay never overwrites a finding a human already resolved — a recurrence opens a fresh row beside the untouched one', async () => {
    const human: StubIssueRow = {
      entityType: 'player_match_stats', entityId: 77, issueType: 'canonical_apply_failed', issueKey: PLAYER_KEY,
      severity: 'warning', description: 'triaged by a super admin', resolvedAt: '2026-09-20',
      resolution: 'accepted: AFL Tables is authoritative for this row',
      details: { owner: 'AFLDB-ISSUE-122', source_key: 'afl_api', refusal: 'foreign_source_owner' },
    };
    const stub = makeApplyFindingStub([human]);
    const counters = emptySettleCounters();

    // A healing outcome cannot reach a resolved row: it was never in the open set.
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [appliedResult('player_match_stats')], {}, counters,
    );
    expect(stub.statements.some((s) => s.text.startsWith('UPDATE data_issues'))).toBe(false);
    expect(stub.rows()[0]).toEqual(human);

    // The refusal condition still holds: the resolved row is byte-identical; a NEW open row is added.
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [refusedResult('player_match_stats', 'foreign_source_owner')], {}, counters,
    );
    expect(stub.rows()).toHaveLength(2);
    expect(stub.rows()[0]).toEqual(human);
    expect(stub.open()).toHaveLength(1);
  });

  it('E2: another writer\'s finding on the same type is never closed (owner and source scoped)', async () => {
    const foreign = (details: Record<string, unknown>): StubIssueRow => ({
      entityType: 'player_match_stats', entityId: null, issueType: 'canonical_apply_failed', issueKey: PLAYER_KEY,
      severity: 'error', description: 'someone else\'s', resolvedAt: null, resolution: null, details,
    });
    for (const details of [
      { owner: 'AFLDB-ISSUE-999', source_key: 'afl_api' },
      { owner: 'AFLDB-ISSUE-122', source_key: 'afltables' },
    ]) {
      const stub = makeApplyFindingStub([foreign(details)]);
      const counters = emptySettleCounters();
      await recordApplyOutcomeFindings(
        stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
        [appliedResult('player_match_stats')], {}, counters,
      );
      expect(stub.open()).toHaveLength(1);
      expect(counters.dataIssuesResolved).toBe(0);
    }
  });

  it('F: the season gate is ONE run-level finding, not one per refused target, and closes when the season is in progress', async () => {
    const stub = makeApplyFindingStub();
    const ledger = newApplyFindingLedger();
    const counters = emptySettleCounters();
    for (let player = 0; player < 40; player += 1) {
      await recordApplyOutcomeFindings(
        stub.tx, APPLY_SCOPE, ledger, { ...playerApplyUnit(`M1|T1|P${player}`), inProgressSeasons: [] },
        [refusedResult('player_match_stats', 'season_not_in_progress')], {}, counters,
      );
    }
    expect(stub.rows()).toHaveLength(1);
    expect(stub.rows()[0].issueKey).toBe(applySeasonGateIssueKey(APPLY_SCOPE, 2026));
    expect(stub.rows()[0].details).toMatchObject({ refusal: 'season_not_in_progress', season: 2026 });
    expect(counters.dataIssuesOpened).toBe(1);

    // Still not in progress: nothing is closed.
    await clearSeasonGateFinding(stub.tx, APPLY_SCOPE, newApplyFindingLedger(), 2026, [], counters);
    expect(stub.open()).toHaveLength(1);

    await clearSeasonGateFinding(stub.tx, APPLY_SCOPE, newApplyFindingLedger(), 2026, [2026], counters);
    expect(stub.open()).toHaveLength(0);
    expect(stub.rows()[0].resolution).toBe('canonical_apply_refusal_cleared');
  });

  it('G: findings are written on the run transaction only, so a dry-run / F004 / HALT rollback leaves none', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await expect(stub.transact(async (tx) => {
      await recordApplyOutcomeFindings(
        tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
        [refusedResult('player_match_stats', 'foreign_source_owner')], {}, counters,
      );
      expect(stub.open()).toHaveLength(1);
      throw new Error('deliberate rollback');
    })).rejects.toThrow('deliberate rollback');
    expect(stub.rows()).toHaveLength(0);

    // The healing UPDATE is transactional too: a rolled-back heal leaves the finding open.
    await recordApplyOutcomeFindings(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
      [refusedResult('player_match_stats', 'foreign_source_owner')], {}, counters,
    );
    await expect(stub.transact(async (tx) => {
      await recordApplyOutcomeFindings(
        tx, APPLY_SCOPE, newApplyFindingLedger(), playerApplyUnit(),
        [appliedResult('player_match_stats')], {}, counters,
      );
      throw new Error('deliberate rollback');
    })).rejects.toThrow('deliberate rollback');
    expect(stub.open()).toHaveLength(1);
  });
});

describe('AFLDB-ISSUE-255 — a non-participant row is observed and counted, and writes nothing else', () => {
  const source = readSource('src/lib/acquisition/settle-afl-api.ts').replace(/\r\n/g, '\n');
  const fnStart = source.indexOf('async function settlePlayerUnit(');
  const body = source.slice(fnStart, source.indexOf('\n}\n', fnStart));
  const branchAt = body.indexOf("if (playerPlan.status === 'non_participant') {");

  it('the branch only increments nonParticipantPlayerRows and returns', () => {
    expect(fnStart).toBeGreaterThan(-1);
    expect(branchAt).toBeGreaterThan(-1);
    const branch = body.slice(branchAt, body.indexOf('}', branchAt) + 1).replace(/\s+/g, ' ');
    expect(branch).toBe("if (playerPlan.status === 'non_participant') { counters.nonParticipantPlayerRows += 1; return; }");
  });

  it.each([
    'projectAflApiPlayerMatch(', 'applyCanonicalUnit(', 'applyUnitOutcome(', 'writePromotionCandidate(',
    'writeImportRejection(', 'writeMatchIdentityIssue(', 'closeMootApplyFinding(', 'derived.playerIds.add(',
  ])('it returns before the first %s in settlePlayerUnit()', (write) => {
    const at = body.indexOf(write);
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(branchAt);
  });

  it('the spine observes every settle record BEFORE the unit is planned, so the row keeps its observation', () => {
    const unitStart = source.indexOf('async function settleMatchUnit(');
    const persistAt = source.indexOf('await persistSourceObservation(', unitStart);
    const planAt = source.indexOf('await planAflApiMatchUnit(', unitStart);
    expect(persistAt).toBeGreaterThan(unitStart);
    expect(planAt).toBeGreaterThan(persistAt);
    expect(source).toContain('counters.snapshotPlayerMatchRows += statRecords.length;');
  });

  it('completeness never counts a non-participant as a rejection, and a full rollback keeps the classification', () => {
    expect(source).toContain('snapshotRejections: counters.unresolvedIdentityMatch + counters.unresolvedIdentityPlayer,');
    expect(fullRollbackDurableCounterSource()).not.toContain('nonParticipantPlayerRows');
  });

  it('the CLI prints the counter in its own informational group', () => {
    const cli = readSource('tools/current-season/settle-afl-api.ts');
    expect(cli).toContain("group('Participation (AFLDB-ISSUE-255 — informational, never a failure)', ['nonParticipantPlayerRows']);");
  });
});

/** The source text of `FULL_ROLLBACK_DURABLE_COUNTERS`, the counters a full rollback zeroes. */
function fullRollbackDurableCounterSource(): string {
  const source = readSource('src/lib/acquisition/settle-afl-api.ts').replace(/\r\n/g, '\n');
  const start = source.indexOf('const FULL_ROLLBACK_DURABLE_COUNTERS');
  return source.slice(start, source.indexOf('] as const', start));
}

describe('AFLDB-ISSUE-244 F009 — runSettleAflApi() wiring and boundaries', () => {
  it('an automatic-apply run with nothing to evaluate issues no apply-finding statement and finalises exactly as before (F008 unchanged)', async () => {
    const { sql, state, kinds, statements } = makeBatchLifecycleSql();
    const result = await runSettleAflApi(sql, {
      registry: SOURCE_FAMILIES, autoApply: true, inProgressSeasons: [2026], bundle: emptyBundle(), apply: true,
    });

    expect(result.applied).toBe(true);
    expect(state.outcome).toBe('committed');
    expect(statements.some((statement) => statement.text.includes('data_issues'))).toBe(false);
    expect(kinds().slice(-3)).toEqual(['INSERT INTO import_batches', 'SELECT count(*)::int AS', 'UPDATE import_batches SET']);
  });

  it('a refusal finding is never an import_rejection, a candidate or a decision, and no new counter exists', () => {
    const core = readSource('src/lib/acquisition/settle-core.ts');
    const start = core.indexOf('Automatic-apply refusal findings (AFLDB-ISSUE-244 I244-F009)');
    const end = core.indexOf('import_batches terminal lifecycle (AFLDB-ISSUE-244 I244-F008)');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const section = core.slice(start, end);
    expect(section).not.toMatch(/INSERT\s+INTO\s+(import_rejections|promotion_candidates|promotion_decisions|canonical_applications)/);
    expect(section).not.toMatch(/UPDATE\s+(import_batches|promotion_candidates)/);
    // Existing counters only: F009 adds no refusal counter to the shared shape.
    expect(Object.keys(emptySettleCounters()).filter((key) => /refus/i.test(key)).sort())
      .toEqual(['canonicalApplyRefusals', 'manualAuthorityRefusals']);

    const normal = readSource('src/lib/acquisition/settle-afl-api.ts');
    expect(normal).toContain('await recordApplyOutcomeFindings(');
    // Only a unit that did NOT roll back reaches the refusal writer; a failed unit keeps its
    // own `canonical_apply_failed` finding and is not duplicated.
    expect(normal.indexOf('if (outcome.failure === null) {'))
      .toBeLessThan(normal.indexOf('await recordApplyOutcomeFindings('));
    expect(normal.indexOf('await recordApplyOutcomeFindings('))
      .toBeLessThan(normal.indexOf('counters.canonicalApplyFailures += 1;'));
    // The no-diff self-heal exists for both the player and the match targets.
    expect(normal).toMatch(/closeMootApplyFinding\(\s*tx, refs, 'player_match_stats'/);
    expect(normal).toMatch(/closeMootApplyFinding\(tx, refs, 'match', bundle\.match\.sourceRecordId, 'matches'/);
    // F008: records_rejected still counts import_rejections rows alone.
    expect(normal).not.toMatch(/records_rejected/);
  });

  it('the Brownlow writer and the fixtures-only tool are untouched by F009 (already durable / no canonical promotion)', () => {
    expect(readSource('src/lib/acquisition/afl-api-brownlow.ts')).not.toContain('recordApplyOutcomeFindings');
    expect(readSource('tools/current-season/settle-afl-api-fixtures.ts')).not.toContain('applyCanonicalUnit');
    expect(readSource('tools/current-season/settle-afl-api-fixtures.ts')).not.toContain('recordApplyOutcomeFindings');
  });
});

/* ------------------------------------------------------------------ *
 * AFLDB-ISSUE-244 I244-F010 — identity-bearing canonical corrections
 * ------------------------------------------------------------------ */

const IDENTITY_CURRENT: Record<string, JsonValue> = {
  season: 2026,
  round_code: '1', round_number: 1, round_type: 'home_and_away', is_final: false,
  match_date: '2026-03-12', match_time: '19:25', venue_id: 10, venue_raw: 'M.C.G.',
  home_club_id: 5, away_club_id: 9,
  home_goals: 10, home_behinds: 8, home_score: 68,
  away_goals: 9, away_behinds: 7, away_score: 61,
  result: 'home_win', winner_club_id: 5, margin: 7,
};
const IDENTITY_KEYS = [...MATCH_IDENTITY_FIELDS] as string[];
const proposedWith = (patch: Record<string, JsonValue>): Record<string, JsonValue> => ({ ...IDENTITY_CURRENT, ...patch });
const matchTargetFor = (proposed: Record<string, JsonValue>): CanonicalApplyTargetInput => {
  const rendered = diffFields(proposed, IDENTITY_CURRENT);
  return {
    targetTable: 'matches', invitation: 'candidate', proposedValues: proposed, renderedFields: rendered,
    renderedBaselineCanonicalHash: baselineCanonicalHash(rendered, IDENTITY_CURRENT), sourceVersionSeq: 4,
  };
};

describe('AFLDB-ISSUE-244 F010 — identity-bearing field partition (pure)', () => {
  it('the identity field set is exactly the columns match_key renders plus the columns CHECK-bound to round_code', () => {
    expect([...MATCH_IDENTITY_FIELDS].sort()).toEqual([
      'away_club_id', 'home_club_id', 'is_final', 'match_date', 'round_code', 'round_number', 'round_type', 'season',
    ]);
    // In NO match_key and NO unique/CHECK relationship: they stay ordinary auto-apply fields.
    for (const field of ['venue_id', 'venue_raw', 'match_time', 'attendance', 'home_score', 'away_score', 'margin', 'result']) {
      expect(IDENTITY_KEYS).not.toContain(field);
    }
  });

  it('A: a non-identity correction (scores, venue, kick-off time) is untouched by F010', () => {
    const proposed = proposedWith({
      home_score: 74, home_behinds: 14, margin: 13, venue_id: 11, venue_raw: 'S.C.G.', match_time: '19:40',
    });
    const rendered = diffFields(proposed, IDENTITY_CURRENT);
    const split = splitMatchIdentityChange(proposed, rendered);

    expect(split.changedIdentityFields).toEqual([]);
    expect(split.renderedFields).toEqual(rendered);
    expect(split.renderedFields).toEqual(expect.arrayContaining(['home_score', 'margin', 'venue_id', 'venue_raw', 'match_time']));
  });

  it('B: a change to EACH identity-bearing field is detected and withheld', () => {
    const changed: Record<string, JsonValue> = {
      season: 2027, round_code: '2', round_number: 2, round_type: 'qualifying_final', is_final: true,
      match_date: '2026-03-13', home_club_id: 6, away_club_id: 10,
    };
    expect(Object.keys(changed).sort()).toEqual([...IDENTITY_KEYS].sort());
    for (const [field, value] of Object.entries(changed)) {
      const proposed = proposedWith({ [field]: value });
      const split = splitMatchIdentityChange(proposed, diffFields(proposed, IDENTITY_CURRENT));
      expect(split.changedIdentityFields).toEqual([field]);
      expect(split.renderedFields).toEqual([]);
      for (const key of IDENTITY_KEYS) expect(Object.keys(split.proposedValues)).not.toContain(key);
    }
  });

  it('C: no partial identity update — a mixed correction offers the applier NO identity field, only the rest', () => {
    const proposed = proposedWith({ match_date: '2026-03-13', round_code: '2', round_number: 2, home_score: 70, margin: 9, venue_id: 11 });
    const rendered = diffFields(proposed, IDENTITY_CURRENT);
    const split = splitMatchIdentityChange(proposed, rendered);

    expect(split.changedIdentityFields).toEqual(['match_date', 'round_code', 'round_number']);
    expect(split.renderedFields).toEqual(rendered.filter((field) => !IDENTITY_KEYS.includes(field)));
    expect(split.renderedFields).toEqual(['home_score', 'margin', 'venue_id']);
    for (const key of IDENTITY_KEYS) expect(Object.keys(split.proposedValues)).not.toContain(key);
    expect(split.proposedValues.home_score).toBe(70);
  });

  it('C2: race safety — even when identity AGREES, no identity field is offered, so a concurrent move cannot be written back with match_key untouched', () => {
    const proposed = proposedWith({ home_score: 70, margin: 9 });
    const split = splitMatchIdentityChange(proposed, diffFields(proposed, IDENTITY_CURRENT));
    expect(split.changedIdentityFields).toEqual([]);
    for (const key of IDENTITY_KEYS) expect(Object.keys(split.proposedValues)).not.toContain(key);
    expect(split.renderedFields).toEqual(['home_score', 'margin']);
  });
});

describe('AFLDB-ISSUE-244 F010 — automaticApplyTargets() (what the applier may be offered)', () => {
  const periodTarget: CanonicalApplyTargetInput = {
    targetTable: 'match_period_scores', invitation: 'candidate',
    proposedValues: { period_scores: [] }, renderedFields: ['period_scores'],
    renderedBaselineCanonicalHash: 'a'.repeat(64), sourceVersionSeq: 4,
  };

  it('rebuilds the matches target without identity fields and re-derives the E5 baseline over what remains', () => {
    const proposed = proposedWith({ match_date: '2026-03-13', home_score: 70, margin: 9 });
    const full = matchTargetFor(proposed);
    const split = splitMatchIdentityChange(proposed, full.renderedFields);
    const offered = automaticApplyTargets([full, periodTarget], split, IDENTITY_CURRENT);

    expect(offered).toHaveLength(2);
    const [match, period] = offered;
    expect(match.targetTable).toBe('matches');
    expect(match.renderedFields).toEqual(['home_score', 'margin']);
    for (const key of IDENTITY_KEYS) expect(Object.keys(match.proposedValues)).not.toContain(key);
    // The hash must describe the reduced list (E5 recomputes it over the same list inside the savepoint).
    expect(match.renderedBaselineCanonicalHash).toBe(baselineCanonicalHash(['home_score', 'margin'], IDENTITY_CURRENT));
    expect(match.renderedBaselineCanonicalHash).not.toBe(full.renderedBaselineCanonicalHash);
    expect(match.sourceVersionSeq).toBe(4);
    // A non-matches target is passed through untouched.
    expect(period).toBe(periodTarget);
    // The whole proposal is not mutated: a review-first run still sees identity.
    expect(Object.keys(full.proposedValues)).toEqual(expect.arrayContaining(IDENTITY_KEYS));
  });

  it('drops the matches target when nothing but identity differs, and keeps the rest of the unit', () => {
    const proposed = proposedWith({ match_date: '2026-03-13', round_code: '2', round_number: 2 });
    const full = matchTargetFor(proposed);
    const split = splitMatchIdentityChange(proposed, full.renderedFields);
    expect(automaticApplyTargets([full], split, IDENTITY_CURRENT)).toEqual([]);
    expect(automaticApplyTargets([full, periodTarget], split, IDENTITY_CURRENT)).toEqual([periodTarget]);
  });

  it('an INSERT is not split: it defines the identity, so every field including match_key inputs is offered', () => {
    const insert: CanonicalApplyTargetInput = {
      targetTable: 'matches', invitation: 'candidate', proposedValues: IDENTITY_CURRENT,
      renderedFields: diffFields(IDENTITY_CURRENT, null), renderedBaselineCanonicalHash: null, sourceVersionSeq: 4,
    };
    const offered = automaticApplyTargets([insert], null, null);
    expect(offered).toEqual([insert]);
    expect(offered[0]).toBe(insert);
  });
});

describe('AFLDB-ISSUE-244 F010 — identity finding draft', () => {
  const draftInput = (patch: Partial<MatchIdentityIssueInput> = {}): MatchIdentityIssueInput => ({
    scope: APPLY_SCOPE, family: 'match', externalRecordId: 'CD_M20260010101', matchId: 501, sourceVersionSeq: 4,
    changedFields: ['match_date', 'round_code'],
    proposedValues: proposedWith({ match_date: '2026-03-13', round_code: '2' }),
    currentValues: IDENTITY_CURRENT,
    canonicalMatchKey: '2026|1|2026-03-12|Carlton|Richmond',
    providerMatchKey: '2026|2|2026-03-13|Carlton|Richmond',
    ...patch,
  });

  it('carries the machine reason, both identities and only the differing identity fields — no payload, secrets or errors', () => {
    const draft = draftMatchIdentityIssue(draftInput());

    expect(draft.issueType).toBe('canonical_apply_failed');
    expect(draft.entityType).toBe('matches');
    expect(draft.entityId).toBe(501);
    expect(draft.severity).toBe('warning');
    expect(draft.issueKey).toBe('afl_api|apply|match|CD_M20260010101|matches:identity');
    expect(draft.issueKey).toBe(matchIdentityIssueKey(APPLY_SCOPE, 'match', 'CD_M20260010101'));
    expect(draft.description).toContain('match_date, round_code');
    expect(draft.description).toContain('No identity-bearing field was written');
    expect(Object.keys(draft.details).sort()).toEqual([
      'canonical_match_key', 'changes', 'external_record_id', 'family', 'fields', 'issue', 'match_id', 'owner',
      'provider_match_key', 'refusal', 'source_key', 'source_version_seq', 'target_table',
    ]);
    expect(draft.details).toMatchObject({
      owner: 'AFLDB-ISSUE-122', source_key: 'afl_api', refusal: MATCH_IDENTITY_REFUSAL, match_id: 501,
      target_table: 'matches', fields: ['match_date', 'round_code'],
      canonical_match_key: '2026|1|2026-03-12|Carlton|Richmond',
      provider_match_key: '2026|2|2026-03-13|Carlton|Richmond',
      changes: [
        { field: 'match_date', canonical: '2026-03-12', provider: '2026-03-13' },
        { field: 'round_code', canonical: '1', provider: '2' },
      ],
    });
    expect(MATCH_IDENTITY_REFUSAL).toBe('identity_change_requires_review');
    // Bounded: the score / venue fields the proposal also carried are never persisted.
    expect(JSON.stringify(draft)).not.toMatch(/home_score|venue_raw|postgres(ql)?:\/\/|password|stack/i);
  });

  it('has its own key: it can never collide with, be healed by, or heal the F009 matches refusal finding', () => {
    const identityKey = matchIdentityIssueKey(APPLY_SCOPE, 'match', 'CD_M20260010101');
    const f009Key = canonicalApplyIssueKey('afl_api', 'match', 'CD_M20260010101', 'matches');
    expect(identityKey).not.toBe(f009Key);
    expect(describeApplyRefusal(MATCH_IDENTITY_REFUSAL).explanation).toContain('never applied automatically');
    expect(describeApplyRefusal(MATCH_IDENTITY_REFUSAL).severity).toBe('warning');
  });

  it('refuses to draft a finding that names no differing identity field (no unsupported evidence)', () => {
    expect(() => draftMatchIdentityIssue(draftInput({ changedFields: [] }))).toThrow(SettleCoreError);
  });
});

describe('AFLDB-ISSUE-244 F010 — identity finding lifecycle (F009 semantics preserved)', () => {
  const input = (patch: Partial<MatchIdentityIssueInput> = {}): MatchIdentityIssueInput => ({
    scope: APPLY_SCOPE, family: 'match', externalRecordId: 'CD_M20260010101', matchId: 501, sourceVersionSeq: 4,
    changedFields: ['match_date'], proposedValues: proposedWith({ match_date: '2026-03-13' }),
    currentValues: IDENTITY_CURRENT,
    canonicalMatchKey: '2026|1|2026-03-12|Carlton|Richmond',
    providerMatchKey: '2026|1|2026-03-13|Carlton|Richmond',
    ...patch,
  });
  const KEY = 'afl_api|apply|match|CD_M20260010101|matches:identity';

  it('G/first: one open finding; an identical replay refreshes that one row, never a duplicate', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    for (let run = 0; run < 3; run += 1) {
      await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);
    }
    expect(stub.rows()).toHaveLength(1);
    expect(stub.open()[0]).toMatchObject({ issueKey: KEY, entityType: 'matches', entityId: 501 });
    expect(counters).toMatchObject({ dataIssuesOpened: 1, dataIssuesRefreshed: 2, dataIssuesResolved: 0 });
  });

  it('a provider that moves to a DIFFERENT identity refreshes the same row with the current evidence', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);
    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input({
      changedFields: ['match_date'], proposedValues: proposedWith({ match_date: '2026-03-14' }),
      providerMatchKey: '2026|1|2026-03-14|Carlton|Richmond',
    }), counters);
    expect(stub.rows()).toHaveLength(1);
    expect(stub.open()[0].details.changes).toEqual([{ field: 'match_date', canonical: '2026-03-12', provider: '2026-03-14' }]);
    expect(stub.open()[0].details.provider_match_key).toBe('2026|1|2026-03-14|Carlton|Richmond');
  });

  it('H/self-heal: when source and canonical agree on identity again the finding closes, and an untouched record costs one read', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);

    const ledger = newApplyFindingLedger();
    await clearMatchIdentityFinding(stub.tx, APPLY_SCOPE, ledger, 'match', 'CD_M20260010101', counters);
    expect(stub.open()).toHaveLength(0);
    expect(stub.rows()[0].resolution).toBe('canonical_apply_not_needed');
    expect(counters.dataIssuesResolved).toBe(1);

    // Bounded: 50 healthy records on the same run add no statement beyond the one open-key read.
    const before = stub.statements.length;
    for (let record = 0; record < 50; record += 1) {
      await clearMatchIdentityFinding(stub.tx, APPLY_SCOPE, ledger, 'match', `CD_M2026${record}`, counters);
    }
    expect(stub.statements.length).toBe(before);
  });

  it('is independent of the F009 matches finding: neither lifecycle closes the other', async () => {
    const f009: StubIssueRow = {
      entityType: 'matches', entityId: 501, issueType: 'canonical_apply_failed',
      issueKey: canonicalApplyIssueKey('afl_api', 'match', 'CD_M20260010101', 'matches'),
      severity: 'warning', description: 'F009 refusal', resolvedAt: null, resolution: null,
      details: { owner: 'AFLDB-ISSUE-122', source_key: 'afl_api', refusal: 'foreign_source_owner' },
    };
    const stub = makeApplyFindingStub([f009]);
    const counters = emptySettleCounters();

    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);
    expect(stub.open()).toHaveLength(2);

    // Identity agrees: only the identity finding closes.
    await clearMatchIdentityFinding(stub.tx, APPLY_SCOPE, newApplyFindingLedger(), 'match', 'CD_M20260010101', counters);
    expect(stub.open().map((row) => row.issueKey)).toEqual([f009.issueKey]);

    // The non-identity fields agree: only the F009 finding closes, an identity finding stays open.
    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);
    await closeApplyFindingIfOpen(
      stub.tx, APPLY_SCOPE, newApplyFindingLedger(), f009.issueKey, 'canonical_apply_not_needed', counters,
    );
    expect(stub.open().map((row) => row.issueKey)).toEqual([KEY]);
  });

  it('E: a finding a human resolved is never rewritten — a persisting difference opens one fresh row beside it', async () => {
    const human: StubIssueRow = {
      entityType: 'matches', entityId: 501, issueType: 'canonical_apply_failed', issueKey: KEY, severity: 'warning',
      description: 'triaged', resolvedAt: '2026-09-20', resolution: 'accepted: the provider date is wrong',
      details: { owner: 'AFLDB-ISSUE-122', source_key: 'afl_api', refusal: MATCH_IDENTITY_REFUSAL },
    };
    const stub = makeApplyFindingStub([human]);
    const counters = emptySettleCounters();

    await clearMatchIdentityFinding(stub.tx, APPLY_SCOPE, newApplyFindingLedger(), 'match', 'CD_M20260010101', counters);
    expect(stub.rows()[0]).toEqual(human);

    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);
    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);
    expect(stub.rows()).toHaveLength(2);
    expect(stub.rows()[0]).toEqual(human);
    expect(stub.open()).toHaveLength(1);
  });

  it('another writer\'s finding under the same key is never closed (owner and source scoped)', async () => {
    for (const details of [
      { owner: 'AFLDB-ISSUE-999', source_key: 'afl_api' },
      { owner: 'AFLDB-ISSUE-122', source_key: 'afltables' },
    ]) {
      const stub = makeApplyFindingStub([{
        entityType: 'matches', entityId: null, issueType: 'canonical_apply_failed', issueKey: KEY,
        severity: 'error', description: 'someone else\'s', resolvedAt: null, resolution: null, details,
      }]);
      const counters = emptySettleCounters();
      await clearMatchIdentityFinding(stub.tx, APPLY_SCOPE, newApplyFindingLedger(), 'match', 'CD_M20260010101', counters);
      expect(stub.open()).toHaveLength(1);
      expect(counters.dataIssuesResolved).toBe(0);
    }
  });

  it('is written on the run transaction only: a dry-run / F004 / HALT rollback leaves no finding, and a rolled-back heal leaves it open', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await expect(stub.transact(async (tx) => {
      await recordMatchIdentityFinding(tx, newApplyFindingLedger(), input(), counters);
      expect(stub.open()).toHaveLength(1);
      throw new Error('deliberate rollback');
    })).rejects.toThrow('deliberate rollback');
    expect(stub.rows()).toHaveLength(0);

    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);
    await expect(stub.transact(async (tx) => {
      await clearMatchIdentityFinding(tx, APPLY_SCOPE, newApplyFindingLedger(), 'match', 'CD_M20260010101', counters);
      throw new Error('deliberate rollback');
    })).rejects.toThrow('deliberate rollback');
    expect(stub.open()).toHaveLength(1);
  });

  it('writes and reads data_issues only (the stub throws on anything else): no rejection, candidate, decision, ledger or batch write', async () => {
    const stub = makeApplyFindingStub();
    const counters = emptySettleCounters();
    await recordMatchIdentityFinding(stub.tx, newApplyFindingLedger(), input(), counters);
    await clearMatchIdentityFinding(stub.tx, APPLY_SCOPE, newApplyFindingLedger(), 'match', 'CD_M20260010101', counters);
    for (const statement of stub.statements) expect(statement.text).toMatch(/data_issues/);
  });
});

describe('AFLDB-ISSUE-244 F010 — wiring and boundaries', () => {
  const normal = readSource('src/lib/acquisition/settle-afl-api.ts');

  it('the AFL API settle neither rekeys nor writes match_key: the applier is never told to, and never offered identity on an UPDATE', () => {
    expect(normal).toMatch(/matchRekey: null,/);
    // Canonical `matches` is written only through applyCanonicalUnit(); the typed staging projections
    // (`staging.afl_api_*`) legitimately carry a match_key column and are not the canonical table.
    expect(normal).not.toMatch(/UPDATE\s+matches\b/);
    expect(normal).not.toMatch(/INSERT\s+INTO\s+matches\b/);
    // An UPDATE is split; an INSERT is not.
    expect(normal).toContain('const identitySplit = isInsert ? null : splitMatchIdentityChange(');
    // The automatic unit is built from the split targets, never from the whole proposal.
    expect(normal).toContain('targets: routedTargets,');
    expect(normal).toContain('const routedTargets = autoApply ? applyTargets : targets;');
  });

  it('the identity finding is written and healed only on the automatic path, in the run transaction', () => {
    const start = normal.indexOf('if (autoApply && identitySplit !== null) {');
    expect(start).toBeGreaterThan(-1);
    const block = normal.slice(start, normal.indexOf('// I244-F009 self-heal', start));
    expect(block).toContain('await recordMatchIdentityFinding(tx, refs.applyFindings');
    expect(block).toContain('await clearMatchIdentityFinding(');
    expect(block).toContain('counters.canonicalApplyRefusals += 1;');
    expect(block).not.toMatch(/import_rejections|promotion_|canonical_applications|import_batches/);
  });

  it('F009 self-heal for matches is judged on what the automatic path may write, so an identity-only difference cannot mask it', () => {
    expect(normal).toMatch(/if \(!applyTargets\.some\(\(target\) => target\.targetTable === 'matches'\)\) \{\s*await closeMootApplyFinding\(tx, refs, 'match'/);
  });

  it('the shared applier and the AFL Tables settle are untouched by F010: the AFL API path adds no rekey support', () => {
    for (const path of [
      'src/lib/acquisition/canonical-apply.ts',
      'src/lib/acquisition/settle-afltables.ts',
      'src/lib/acquisition/match-rekey.ts',
    ]) {
      const source = readSource(path);
      expect(source).not.toContain('MATCH_IDENTITY_FIELDS');
      expect(source).not.toContain('splitMatchIdentityChange');
      expect(source).not.toContain('recordMatchIdentityFinding');
    }
  });

  it('Brownlow stays fail-closed on X -> Y: F010 adds nothing there and match_identity_conflict still refuses the whole set', () => {
    const brownlow = readSource('src/lib/acquisition/afl-api-brownlow.ts');
    expect(brownlow).toContain('match_identity_conflict');
    expect(brownlow).not.toContain('splitMatchIdentityChange');
    expect(brownlow).not.toContain('MATCH_IDENTITY_FIELDS');
    expect(brownlow).not.toContain('recordMatchIdentityFinding');
  });

  it('F010 adds no refusal counter: the identity finding rides canonicalApplyRefusals and the data_issues lifecycle counters', () => {
    expect(Object.keys(emptySettleCounters()).filter((key) => /refus/i.test(key)).sort())
      .toEqual(['canonicalApplyRefusals', 'manualAuthorityRefusals']);
  });
});

/*
 * I244-F030 — wiring and boundaries. The ambiguity predicate is SQL and is proven in
 * tests/integration/settle-afl-api.test.ts; these lexical checks pin only the call-order and
 * scoping contracts a behavioural test cannot see (WEAK by class, and honestly labelled so).
 */
describe('AFLDB-ISSUE-244 F030 — wiring and boundaries', () => {
  const rekey = readSource('src/lib/acquisition/match-rekey.ts');
  const plan = readSource('src/lib/acquisition/afl-api-settle-plan.ts');
  const applier = readSource('src/lib/acquisition/canonical-apply.ts');
  const writer = readSource('src/lib/acquisition/settle-afl-api.ts');

  it('the retired-identity search and the F030 helper share ONE predicate, and the helper adds no authority requirement', () => {
    expect(rekey.match(/\$\{sameFixtureIdentity\(sql, identity\)\}/g)).toHaveLength(2);
    // The one-component budget is written exactly once, inside the shared fragment.
    expect(rekey.match(/\)::int\) <= 1`/g)).toHaveLength(1);
    const start = rekey.indexOf('export async function findPlausibleCanonicalFixtures(');
    expect(start).toBeGreaterThan(-1);
    const helper = rekey.slice(start, rekey.indexOf('Human overrides across a rekey', start));
    expect(helper.length).toBeGreaterThan(0);
    // No ownership restriction, no spine join, no retirement / completeness proof.
    expect(helper).not.toMatch(/m\.source_id\s*=/);
    expect(helper).not.toMatch(/staging\.source_records|absent_since|completeScopeKeys|MatchRetirementEvidence/);
  });

  it('the planner asks BEFORE offering new_target, and never resolves a target from the candidates', () => {
    const start = plan.indexOf("if (resolution.outcome === 'unresolved') {");
    expect(start).toBeGreaterThan(-1);
    const block = plan.slice(start, plan.indexOf('return classifyResolvedMatch(', start));
    expect(block.indexOf('findPlausibleCanonicalFixtures(sql, identity)')).toBeGreaterThan(-1);
    expect(block.indexOf('findPlausibleCanonicalFixtures(sql, identity)'))
      .toBeLessThan(block.indexOf("mode: 'new_target'"));
    expect(block).toContain('reason: POSSIBLE_EXISTING_MATCH');
    expect(block).not.toMatch(/targetId:\s*(plausible|candidate)/);
  });

  it('the applier re-asks inside readFreshTarget() before a matches target is declared insertable, under FOR UPDATE', () => {
    const start = applier.indexOf('async function readFreshTarget(');
    const block = applier.slice(start, applier.indexOf("if (target.targetTable === 'match_period_scores') {", start));
    const ask = block.indexOf('findPlausibleCanonicalFixtures(');
    expect(ask).toBeGreaterThan(-1);
    expect(ask).toBeLessThan(block.indexOf("identity: { status: 'new_target', entity: 'matches', targetKey }"));
    expect(block).toMatch(/true,\s*\);\s*if \(plausible\.length > 0\) return POSSIBLE_EXISTING_MATCH;/);
    // The refusal blocks the whole fixture, so the unit's dependent target refuses with the same reason.
    expect(applier).toMatch(/isRekeyRefusal\(fresh\) \|\| fresh === POSSIBLE_EXISTING_MATCH/);
  });

  it('only the AFL API match writer opts in: AFL Tables, the AFL API player unit and Brownlow never pass matchAmbiguity', () => {
    expect(writer).toContain('matchAmbiguity: isInsert');
    // The player unit is built later in the file and carries no ambiguity input.
    expect(writer.match(/matchAmbiguity:/g)).toHaveLength(1);
    for (const path of [
      'src/lib/acquisition/settle-afltables.ts',
      'src/lib/acquisition/afl-api-brownlow.ts',
    ]) {
      const source = readSource(path);
      expect(source).not.toContain('matchAmbiguity');
      expect(source).not.toContain('findPlausibleCanonicalFixtures');
    }
  });

  it('a refused match returns before any period, player or typed-projection write, and self-heal follows the refusal return', () => {
    const start = writer.indexOf("if (plan.match.status === 'refused') {");
    expect(start).toBeGreaterThan(-1);
    const refusal = writer.slice(start, writer.indexOf('await healMatchIdentityRefusal(tx, bundle.match.sourceRecordId, counters);', start));
    expect(refusal).toMatch(/\n    return;\r?\n  \}/); // CRLF-safe: worktrees check out with autocrlf
    expect(refusal).not.toMatch(/projectAflApiMatch|settlePlayerUnit|applyCanonicalUnit/);
    expect(writer).toContain('APPLY_FINDING_RESOLUTION.identityResolved');
  });
});

/* ------------------------------------------------------------------
 * AFLDB-ISSUE-244 I244-F029 — a stripped variable stays stripped
 *
 * The settle/acquisition units load .env through EnvironmentFile= and then
 * drop the credentials the job has no business holding through
 * UnsetEnvironment=. Every unit-invoked CLI then called its own private
 * loadEnv(), reopened the SAME .env and repopulated anything currently
 * unset — handing back exactly what systemd had just removed.
 *
 * These are the behaviour tests for the one shared loader that replaced
 * those five copies. They touch no database and no network.
 * ------------------------------------------------------------------ */

describe('AFLDB-ISSUE-244 F029 — the shared current-season .env loader', () => {
  const MANAGED = ['F029_TEST_VALUE', 'F029_TEST_SECRET', SKIP_DOTENV_ENV] as const;

  let scratch = '';
  let saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    saved = {};
    for (const name of MANAGED) {
      saved[name] = process.env[name];
      delete process.env[name];
    }
    scratch = mkdtempSync(join(tmpdir(), 'afldb-f029-'));
  });

  afterEach(() => {
    // No test variable may leak into the next case, or into the rest of the
    // suite: this file's other describes read the real process environment.
    for (const name of MANAGED) {
      const previous = saved[name];
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    }
    rmSync(scratch, { recursive: true, force: true });
  });

  const writeEnv = (body: string): void => {
    writeFileSync(join(scratch, '.env'), body, 'utf8');
  };

  it('A — populates a variable the process does not already hold', () => {
    writeEnv('F029_TEST_VALUE=from_file\n');
    loadEnv(scratch);
    expect(process.env.F029_TEST_VALUE).toBe('from_file');
  });

  it('B — never overwrites a value the process already holds', () => {
    // This is what keeps I244-F016 intact: a DSN systemd supplied wins over
    // whatever the file happens to say.
    process.env.F029_TEST_VALUE = 'already_set';
    writeEnv('F029_TEST_VALUE=from_file\n');
    loadEnv(scratch);
    expect(process.env.F029_TEST_VALUE).toBe('already_set');
  });

  it('C — skip mode does not rehydrate a variable that was stripped', () => {
    // The defect, reproduced: a secret the unit deliberately removed from the
    // environment must not come back out of the file.
    process.env.F029_TEST_SECRET = 'supplied_then_stripped';
    delete process.env.F029_TEST_SECRET; // systemd's UnsetEnvironment=
    writeEnv('F029_TEST_SECRET=should_not_load\n');

    process.env[SKIP_DOTENV_ENV] = '1';
    loadEnv(scratch);

    expect(process.env.F029_TEST_SECRET).toBeUndefined();
  });

  it('D — skip mode leaves an already-set value exactly as it was', () => {
    process.env.F029_TEST_VALUE = 'already_set';
    process.env[SKIP_DOTENV_ENV] = '1';
    writeEnv('F029_TEST_VALUE=from_file\n');
    loadEnv(scratch);
    expect(process.env.F029_TEST_VALUE).toBe('already_set');
  });

  it('E — skip mode needs no .env to exist at all', () => {
    process.env[SKIP_DOTENV_ENV] = '1';
    expect(() => loadEnv(join(scratch, 'no-such-checkout'))).not.toThrow();
    expect(process.env.F029_TEST_VALUE).toBeUndefined();
  });

  it('only "1" skips: any other value loads normally', () => {
    // The flag is an explicit opt-out set by the wrappers, not a
    // truthiness test that a stray "0" or "false" could silently satisfy.
    process.env[SKIP_DOTENV_ENV] = '0';
    writeEnv('F029_TEST_VALUE=from_file\n');
    loadEnv(scratch);
    expect(process.env.F029_TEST_VALUE).toBe('from_file');
  });

  it('preserves the parsing the five CLIs relied on before consolidation', () => {
    writeEnv([
      '# a comment',
      '',
      '   ',
      'not_an_assignment',
      '  F029_TEST_VALUE = postgres://u:p@h/db?a=b  ',
      '# F029_TEST_SECRET=commented_out',
    ].join('\r\n'));
    loadEnv(scratch);
    // Everything after the FIRST '=' is the value, so a DSN keeps its own.
    expect(process.env.F029_TEST_VALUE).toBe('postgres://u:p@h/db?a=b');
    // A commented assignment is not an assignment, and the CRLF of a Windows
    // checkout is trimmed rather than carried into the value.
    expect(process.env.F029_TEST_SECRET).toBeUndefined();
  });

  it('a missing .env is a no-op, not an error', () => {
    expect(() => loadEnv(join(scratch, 'no-such-checkout'))).not.toThrow();
    expect(process.env.F029_TEST_VALUE).toBeUndefined();
  });

  it('decides to skip before it opens the file, and never writes the flag', () => {
    // Both directions of "the skip is process-environment policy": the guard
    // precedes the read, and the loader never touches the flag itself (which
    // would let a .env value decide whether .env may be read).
    const loader = readSource('tools/current-season/load-env.ts').replace(/\r\n/g, '\n');
    const body = loader.slice(loader.indexOf('export function loadEnv('));
    const guard = body.indexOf("if (process.env[SKIP_DOTENV_ENV] === '1') return;");
    const read = body.indexOf('readFileSync(');
    expect(guard).toBeGreaterThan(-1);
    expect(read).toBeGreaterThan(guard);
    // The flag is the caller's policy; the loader reads it and nothing else.
    expect(body).not.toMatch(/process\.env\[SKIP_DOTENV_ENV\]\s*=[^=]/);
  });
});

describe('AFLDB-ISSUE-244 F029 — the unit-invoked CLIs share one loader', () => {
  for (const cliPath of [
    'tools/current-season/settle-afl-api.ts',
    'tools/current-season/settle-afl-api-brownlow.ts',
    'tools/current-season/acquire-afl-api.ts',
    'tools/current-season/acquire-afl-api-brownlow.ts',
    'tools/current-season/settle-afltables.ts',
    // AFLDB-ISSUE-232 O1: now invoked by the systemd Brownlow wrapper.
    'tools/current-season/settle-afl-api-fixtures.ts',
  ]) {
    it(`${cliPath} imports the shared loader and keeps no private copy`, () => {
      const cli = readSource(cliPath).replace(/\r\n/g, '\n');
      expect(cli).toMatch(/^import \{ loadEnv \} from '\.\/load-env';$/m);
      // A second, private implementation would silently reintroduce the
      // defect for whichever CLI kept it.
      expect(cli).not.toMatch(/function loadEnv\s*\(/);
      expect(cli).toContain('loadEnv(DEFAULT_PROJECT_ROOT)');
    });
  }
});

describe('AFLDB-ISSUE-244 F029 — the AFL API systemd wrappers set the skip flag', () => {
  for (const { script, unit } of [
    {
      script: 'deploy/afldb-settle-afl-api.sh',
      unit: 'deploy/afldb-settle-afl-api.service',
    },
    {
      script: 'deploy/afldb-settle-afl-api-brownlow.sh',
      unit: 'deploy/afldb-settle-afl-api-brownlow.service',
    },
  ]) {
    it(`${script} exports the flag under systemd, before its first Node invocation`, () => {
      const shell = readSource(script).replace(/\r\n/g, '\n');
      const guard = shell.indexOf('if [ -n "${INVOCATION_ID:-}" ]; then');
      const exported = shell.indexOf('export AFLDB_SKIP_DOTENV=1');
      const firstNode = shell.indexOf('"$NODE" "$TSX"');
      expect(guard).toBeGreaterThan(-1);
      expect(exported).toBeGreaterThan(guard);
      // Too late to matter if it lands after the CLI has already started.
      expect(firstNode).toBeGreaterThan(exported);
      // Conditional on systemd's own invocation context, never unconditional:
      // a manual run of the wrapper keeps its .env convenience.
      expect(shell).not.toMatch(/^export AFLDB_SKIP_DOTENV=1$/m);
    });

    it(`${unit} keeps stripping the credentials and declares no Environment= of its own`, () => {
      const source = readSource(unit);
      expect(source).toMatch(/^EnvironmentFile=/m);
      expect(source).toMatch(/^UnsetEnvironment=.*AFLDB_OWNER_DATABASE_URL/m);
      expect(source).toMatch(/^UnsetEnvironment=.*AFLDB_SESSION_SECRET/m);
      // The flag is carried by the wrapper, not by a tracked Environment=
      // line — the AFL Tables unit is already test-constrained against those,
      // and the three units stay the same shape.
      expect(source).not.toMatch(/^Environment=/m);
    });
  }
});

describe('AFLDB-ISSUE-381 — the Python loader honours the same skip flag', () => {
  // Any Python importer a systemd wrapper runs must not reopen .env and bring back what
  // UnsetEnvironment= stripped. Same rule as tools/current-season/load-env.ts.
  const python = resolveTestPython();
  const probe = (skip: string | undefined) => {
    const dir = mkdtempSync(join(tmpdir(), 'afldb-381-env-'));
    try {
      const envFile = join(dir, '.env');
      writeFileSync(envFile, 'AFLDB_381_PROBE=from-dotenv\n');
      const program = [
        'import os, sys, types',
        'stub = types.ModuleType("psycopg")',
        'stub.Connection = object',
        'sys.modules["psycopg"] = stub',
        'sys.path.insert(0, "tools/migration")',
        'from pathlib import Path',
        'import common',
        'common.load_env(Path(sys.argv[1]))',
        'print(os.environ.get("AFLDB_381_PROBE", "<unset>"))',
      ].join('\n');
      const env: NodeJS.ProcessEnv = { ...process.env };
      delete env.AFLDB_381_PROBE;
      delete env.AFLDB_SKIP_DOTENV;
      if (skip !== undefined) env.AFLDB_SKIP_DOTENV = skip;
      const run = spawnSync(python, ['-c', program, envFile], { cwd: ROOT, encoding: 'utf8', env });
      if (run.error) throw run.error;
      expect(run.status, run.stderr).toBe(0);
      return run.stdout.trim();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it('never applies .env when AFLDB_SKIP_DOTENV is 1', () => {
    expect(probe('1')).toBe('<unset>');
  });

  it('keeps the manual convenience otherwise', () => {
    expect(probe(undefined)).toBe('from-dotenv');
    expect(probe('0')).toBe('from-dotenv');
  });
});

describe('AFLDB-ISSUE-232 D-232-1 = B + O1 — the scheduled Brownlow wrapper refreshes fixture identity itself', () => {
  const shell = readSource('deploy/afldb-settle-afl-api-brownlow.sh').replace(/\r\n/g, '\n');
  const unit = readSource('deploy/afldb-settle-afl-api-brownlow.service').replace(/\r\n/g, '\n');
  // Executable lines only: the header comments name every command too.
  const code = shell.split('\n').filter((line) => !line.trimStart().startsWith('#')).join('\n');

  it('runs fixtures-only acquire -> fixtures settle -> Brownlow acquire -> Brownlow settle, in that order', () => {
    const steps = [
      'tools/current-season/acquire-afl-api.ts --season "$season" --fixtures-only',
      'tools/current-season/settle-afl-api-fixtures.ts',
      'tools/current-season/acquire-afl-api-brownlow.ts --season "$season"',
      'tools/current-season/settle-afl-api-brownlow.ts',
    ].map((needle) => code.indexOf(needle));
    for (const index of steps) expect(index).toBeGreaterThan(-1);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    // Exactly four Node invocations: no fifth step (no revalidation, no match settle).
    expect(code.match(/"\$NODE" "\$TSX"/g)).toHaveLength(4);
  });

  it('hands each settle the label ITS OWN acquisition printed, never the other one', () => {
    expect(code).toContain('fixtures_label=$(printf \'%s\\n\' "$fixtures_output" | sed -n');
    expect(code).toContain('label=$(printf \'%s\\n\' "$acquire_output" | sed -n');
    expect(code).toMatch(/settle-afl-api-fixtures\.ts \\\n\s+--label "\$fixtures_label" --apply\n/);
    expect(code).toMatch(
      /settle-afl-api-brownlow\.ts \\\n\s+--label "\$label" --apply --auto-apply --use-fixture-identity\n/,
    );
    // Each label is checked non-empty before use.
    expect(code).toContain('if [ -z "$fixtures_label" ]; then');
    expect(code).toContain('if [ -z "$label" ]; then');
  });

  it('propagates every failure: set -eu, both acquisitions fail the run, the EXIT trap marks it', () => {
    expect(code).toMatch(/^set -eu$/m);
    expect(code).toMatch(/^trap report_failure EXIT$/m);
    expect(code).toContain('|| { printf \'%s\\n\' "$fixtures_output"; exit 1; }');
    expect(code).toContain('|| { printf \'%s\\n\' "$acquire_output"; exit 1; }');
    // The two settles run as plain commands under `set -e`: never masked.
    expect(code).not.toMatch(/settle-afl-api-(fixtures|brownlow)\.ts[^\n]*(\|\| true|; true)/);
    // Success is printed only after the last step.
    // (The monitoring block names the marker earlier; this is the echo.)
    expect(code.indexOf('echo "AFLDB_SETTLE_SUCCESS')).toBeGreaterThan(code.indexOf('settle-afl-api-brownlow.ts'));
  });

  it('keeps D-232-3: no automatic revalidation, and the unit still strips the revalidation secret', () => {
    expect(code).not.toMatch(/AFLDB_REVALIDATE_(URL|SECRET)|revalidateSeason|\/api\/revalidate|curl|wget/);
    expect(unit).toMatch(/^UnsetEnvironment=.*\bAFLDB_REVALIDATE_SECRET\b/m);
  });

  it('orders by the wrapper, not systemd: no After=/Requires=/Wants= on the match unit', () => {
    expect(unit).not.toMatch(/^(After|Requires|Wants|BindsTo)=.*afldb-settle-afl-api\.service/m);
  });

  it('its ReadWritePaths= covers both subtrees the run writes (fixtures and brownlow)', () => {
    const grants = [...unit.matchAll(/^ReadWritePaths=(.+)$/gm)].map((match) => match[1].trim());
    const covers = (path: string) => grants.some((grant) => path === grant || path.startsWith(`${grant}/`));
    expect(covers('/home/arm/projects/afldb/data/sources/afl_api/fixtures/afl-api-2026-2026-09-26-050000')).toBe(true);
    expect(covers('/home/arm/projects/afldb/data/sources/afl_api/brownlow/x')).toBe(true);
    // And nothing wider than the afl_api subtree.
    expect(covers('/home/arm/projects/afldb/data/sources/afltables/x')).toBe(false);
  });

  it('the unit still bounds a run below the 5-minute timer period', () => {
    const timeout = Number(/^TimeoutStartSec=(\d+)$/m.exec(unit)?.[1]);
    expect(timeout).toBeGreaterThan(0);
    expect(timeout).toBeLessThan(300);
  });
});

// ---------------------------------------------------------------------------
// AFLDB V2 Launch B — AFL API ingestion never creates a player
// (docs/v2/owner-instruction-2026-10-19.md "Fixtures and player identity": player identity is
// fail-closed; an unresolved provider id is refused and queued for a human, never turned into a
// players row.) A static scan, because the guarantee is "no code path exists", not "a path was
// not taken". The resolver's own read-only SQL is asserted in tests/afl-api-settle-plan.test.ts.
// ---------------------------------------------------------------------------

/** `INSERT INTO players`, any case and whitespace (newlines included), optionally `ONLY`, schema-
 * qualified and/or double-quoted. `players_x` and `player_name_aliases` do not match. */
const INSERT_INTO_PLAYERS = /insert\s+into\s+(?:only\s+)?(?:"?public"?\s*\.\s*)?"?players"?(?![\w$])/i;

function filesUnder(relativeDir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(ROOT, relativeDir))) {
    const relative = `${relativeDir}/${name}`;
    if (statSync(join(ROOT, relative)).isDirectory()) out.push(...filesUnder(relative));
    else out.push(relative);
  }
  return out;
}

describe('AFLDB V2 Launch B — AFL API ingestion never creates a player', () => {
  const scanned = [
    ...filesUnder('src/lib/acquisition'),
    ...filesUnder('tools/current-season'),
    'src/db/queries/afl-api-player-links.ts',
  ];

  it('scans the acquisition library, the current-season tools and the player-link queries', () => {
    expect(scanned).toEqual(expect.arrayContaining([
      'src/lib/acquisition/afl-api-player-resolver.ts',
      'src/lib/acquisition/settle-afl-api.ts',
      'tools/current-season/settle-afl-api.ts',
      'tools/current-season/settle-afl-api-brownlow.ts',
      'src/db/queries/afl-api-player-links.ts',
    ]));
  });

  it('no file in that set contains an INSERT INTO players statement', () => {
    const offenders = scanned.filter((path) => INSERT_INTO_PLAYERS.test(readSource(path)));
    expect(offenders).toEqual([]);
  });

  it('NEGATIVE CONTROL: the pattern flags every spelling of the forbidden statement on an in-memory string', () => {
    for (const forbidden of [
      'INSERT INTO players (name) VALUES ($1)',
      'insert into players(name) values ($1)',
      'INSERT   INTO\n   players',
      'insert\tinto "players" (name)',
      'INSERT INTO public.players (name)',
      'INSERT INTO "public"."players" (name)',
      'INSERT INTO ONLY players (name)',
      'INSERT INTO players\nSELECT 1',
    ]) {
      expect(INSERT_INTO_PLAYERS.test(forbidden), forbidden).toBe(true);
    }
  });

  it('NEGATIVE CONTROL: the pattern leaves other player tables and ordinary text alone', () => {
    for (const allowed of [
      'INSERT INTO player_name_aliases (alias) VALUES ($1)',
      'INSERT INTO players_staging (name) VALUES ($1)',
      'INSERT INTO external_identities (player_id) VALUES ($1)',
      'SELECT id FROM players WHERE id = $1',
      'UPDATE players SET name = $1',
      'insert into the players table',
    ]) {
      expect(INSERT_INTO_PLAYERS.test(allowed), allowed).toBe(false);
    }
  });
});

// AFLDB-ISSUE-332 (OPS-4): the failed-nightly notifier is prepared, not installed. It records a marker, reads no credential,
// and is reachable only through a separate drop-in that no installer or sync path copies.
describe('AFLDB-ISSUE-332 — settle failure notifier (prepared, not installed)', () => {
  const strip = (text: string): string => text.split('\r\n').join('\n');
  const unit = strip(readSource('deploy/afldb-settle-failure@.service'));
  const dropIn = strip(readSource('deploy/afldb-settle-afl-api.service.d/on-failure.conf'));
  const script = strip(readSource('deploy/afldb-settle-failure-notify.sh'));
  const directives = (text: string): string[] => text.split('\n').filter((l) => /^\s*[A-Za-z]+=/.test(l));

  it('the drop-in only names the notifier; the notifier unit holds no credential, no database and no network', () => {
    expect(directives(dropIn)).toEqual(['OnFailure=afldb-settle-failure@%n.service']);
    expect(unit).not.toMatch(/^\s*(EnvironmentFile|Environment|PassEnvironment|LoadCredential|SetCredential)=/m);
    expect(unit).not.toMatch(/DATABASE_URL|SMTP|PASSWORD|SECRET|psql|postgres/i);
    expect(unit).toMatch(/^PrivateNetwork=true$/m);
    expect(unit).toMatch(/^RestrictAddressFamilies=AF_UNIX$/m);
    expect(unit).toMatch(/^StateDirectory=afldb-settle-failure$/m);
    expect(unit).toMatch(/^ExecStart=\/bin\/sh \/home\/arm\/projects\/afldb\/deploy\/afldb-settle-failure-notify\.sh %i$/m);
    const scriptCode = script.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    expect(scriptCode).not.toMatch(/DATABASE_URL|\.env|psql|curl|sendmail|SMTP|PASSWORD|SECRET/);
    // the live settle unit is not edited by this preparation
    expect(strip(readSource('deploy/afldb-settle-afl-api.service'))).not.toMatch(/OnFailure/);
  });

  it('no installer or sync path copies the drop-in or the notifier (the owner installs them, in order)', () => {
    for (const path of ['deploy/sync-dev.ps1', 'deploy/sync-dev-remote.sh', 'deploy/sync-dev-transport.sh', 'deploy/release.mjs', 'deploy/post-install-check.sh']) {
      expect(readSource(path), path).not.toMatch(/on-failure\.conf|afldb-settle-failure|afldb-settle-afl-api\.service\.d/);
    }
  });

  const hasSh = process.platform !== 'win32' && spawnSync('sh', ['-c', 'exit 0']).status === 0;
  describe.skipIf(!hasSh)('the notifier script (POSIX sh)', () => {
    let dir = '';
    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), 'afldb-332-'));
      mkdirSync(join(dir, 'state'));
      writeFileSync(join(dir, 'fake-systemctl'), '#!/bin/sh\ncase "$4" in Result) echo exit-code;; ExecMainStatus) echo 1;; InvocationID) echo abc123;; esac\n');
      chmodSync(join(dir, 'fake-systemctl'), 0o755);
    });
    afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
    const run = (instance: string, extra: Record<string, string> = {}) => spawnSync('sh', [join(ROOT, 'deploy/afldb-settle-failure-notify.sh'), instance], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH ?? '', AFLDB_FAILURE_STATE_DIR: join(dir, 'state'), AFLDB_FAILURE_SYSTEMCTL: join(dir, 'fake-systemctl'), ...extra } as unknown as NodeJS.ProcessEnv,
    });

    it('records one marker and one history line for a settle unit and sends nothing by itself', () => {
      const out = run('afldb-settle-afl-api.service');
      expect(out.status).toBe(0);
      expect(out.stdout).toMatch(/AFLDB_SETTLE_FAILURE_RECORDED unit=afldb-settle-afl-api\.service/);
      const marker = readFileSync(join(dir, 'state', 'afldb-settle-afl-api.failed'), 'utf8');
      expect(marker).toMatch(/^time_utc=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/m);
      expect(marker).toMatch(/^unit=afldb-settle-afl-api\.service$/m);
      expect(marker).toMatch(/^result=exit-code$/m);
      expect(marker).toMatch(/^exit_status=1$/m);
      expect(marker).toMatch(/^invocation_id=abc123$/m);
      expect(readFileSync(join(dir, 'state', 'failures.log'), 'utf8').trim().split('\n')).toHaveLength(1);
      run('afldb-settle-afl-api.service');
      expect(readFileSync(join(dir, 'state', 'failures.log'), 'utf8').trim().split('\n')).toHaveLength(2);
      expect(readdirSync(join(dir, 'state')).sort()).toEqual(['afldb-settle-afl-api.failed', 'failures.log']);
    });

    it('refuses any instance that is not a settle unit, so nothing reaches a path or a command', () => {
      for (const bad of ['', 'afldb.service', '../x.service', 'afldb-settle-afl-api.service; id', 'afldb-settle-afl-api']) {
        const out = run(bad);
        expect(out.status, JSON.stringify(bad)).toBe(2);
      }
      expect(readdirSync(join(dir, 'state'))).toEqual([]);
    });

    it('refuses to run with no state directory, and calls a configured transport only with the marker path (stub transport; a failing transport never loses the marker)', () => {
      expect(spawnSync('sh', [join(ROOT, 'deploy/afldb-settle-failure-notify.sh'), 'afldb-settle-afl-api.service'], {
        encoding: 'utf8', env: { PATH: process.env.PATH ?? '', AFLDB_FAILURE_SYSTEMCTL: join(dir, 'fake-systemctl') } as unknown as NodeJS.ProcessEnv,
      }).status).toBe(3);
      writeFileSync(join(dir, 'stub-transport'), `#!/bin/sh\necho "$#:$1" > "${join(dir, 'transport.out')}"\nexit 7\n`);
      chmodSync(join(dir, 'stub-transport'), 0o755);
      const out = run('afldb-settle-afl-api-brownlow.service', { AFLDB_FAILURE_TRANSPORT: join(dir, 'stub-transport') });
      expect(out.status).toBe(0);
      expect(out.stderr).toMatch(/transport exited non-zero/);
      expect(readFileSync(join(dir, 'transport.out'), 'utf8').trim()).toBe(`1:${join(dir, 'state', 'afldb-settle-afl-api-brownlow.failed')}`);
      expect(readFileSync(join(dir, 'state', 'afldb-settle-afl-api-brownlow.failed'), 'utf8')).toMatch(/^unit=afldb-settle-afl-api-brownlow\.service$/m);
    });
  });
});

// AFLDB-ISSUE-332 (review A-07): the sealed notifier delivers nothing by itself (no network, no transport). Two prepared,
// not-installed ways to get the signal to a human without weakening it: an optional separate transport unit, and a
// read-only pull check for a monitor that runs elsewhere.
describe('AFLDB-ISSUE-332 — failure delivery: optional transport unit and read-only pull check (prepared, not installed)', () => {
  const strip = (text: string): string => text.split('\r\n').join('\n');
  const directives = (text: string): string[] => text.split('\n').filter((l) => /^\s*[A-Za-z]+=/.test(l));
  const transportUnit = strip(readSource('deploy/afldb-settle-failure-transport@.service'));
  const transportDropIn = strip(readSource('deploy/afldb-settle-failure@.service.d/transport.conf.example'));
  const notifierUnit = strip(readSource('deploy/afldb-settle-failure@.service'));

  it('the network is opened only by the separate transport unit; the notifier stays sealed and holds no credential', () => {
    expect(notifierUnit).toMatch(/^PrivateNetwork=true$/m);
    expect(notifierUnit).toMatch(/^RestrictAddressFamilies=AF_UNIX$/m);
    expect(notifierUnit).not.toMatch(/^\s*(OnSuccess|LoadCredential|Environment)=/m);
    expect(directives(transportDropIn)).toEqual(['OnSuccess=afldb-settle-failure-transport@%i.service']);
    expect(transportUnit).not.toMatch(/^PrivateNetwork=true$/m);
    expect(transportUnit).toMatch(/^RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6$/m);
    // no credential, database or checkout secret reaches the network-capable unit; /home is hidden except deploy/, read-only
    expect(transportUnit).not.toMatch(/^\s*(EnvironmentFile|Environment|PassEnvironment|LoadCredential|SetCredential)=/m);
    expect(transportUnit).not.toMatch(/DATABASE_URL|SMTP|PASSWORD|SECRET|psql|postgres/i);
    expect(transportUnit).toMatch(/^ProtectHome=tmpfs$/m);
    expect(transportUnit).toMatch(/^BindReadOnlyPaths=\/home\/arm\/projects\/afldb\/deploy$/m);
    expect(transportUnit).toMatch(/^ReadOnlyPaths=\/var\/lib\/afldb-settle-failure$/m);
    expect(transportUnit).toMatch(/^NoNewPrivileges=true$/m);
    expect(transportUnit).toMatch(/^ExecStart=\/bin\/sh \/home\/arm\/projects\/afldb\/deploy\/afldb-settle-failure-transport\.sh %i$/m);
    // prepared, not installed: no installer or sync path references the new files either
    for (const path of ['deploy/sync-dev.ps1', 'deploy/sync-dev-remote.sh', 'deploy/sync-dev-transport.sh', 'deploy/release.mjs', 'deploy/post-install-check.sh']) {
      expect(readSource(path), path).not.toMatch(/afldb-settle-failure-(transport|status)|transport\.conf/);
    }
  });

  const linux = process.platform === 'linux' && spawnSync('sh', ['-c', 'date -u -d "Sat 2026-11-14 18:14:45 UTC" +%s']).status === 0;
  describe.skipIf(!linux)('the scripts (POSIX sh, GNU date)', () => {
    let dir = '';
    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), 'afldb-332b-'));
      mkdirSync(join(dir, 'state'));
      // Stub systemctl: `show <unit> -p <prop> --value` answers from a "unit|prop|value" table.
      // Like the real systemd 255 (`show` ignores --timestamp=), it prints a zone abbreviation GNU date cannot parse unless TZ=UTC.
      writeFileSync(join(dir, 'fake-systemctl'), '#!/bin/sh\nv=$(grep -m1 "^$2|$4|" "$AFLDB_STUB_PROPS" | cut -d"|" -f3)\n[ "$TZ" = UTC ] || v=$(printf "%s" "$v" | sed "s/ UTC$/ AEDT/")\nprintf "%s\\n" "$v"\n');
      chmodSync(join(dir, 'fake-systemctl'), 0o755);
    });
    afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

    const NOW = Math.floor(Date.UTC(2026, 10, 15, 6, 0, 0) / 1000);
    const table = (over: Record<string, string> = {}): string => {
      const base: Record<string, string> = {
        'afldb-settle-afl-api.service|LoadState': 'loaded', 'afldb-settle-afl-api.service|Result': 'success',
        'afldb-settle-afl-api.service|ActiveState': 'inactive', 'afldb-settle-afl-api.service|ExecMainStatus': '0',
        'afldb-settle-afl-api-brownlow.service|LoadState': 'loaded', 'afldb-settle-afl-api-brownlow.service|Result': 'success',
        'afldb-settle-afl-api-brownlow.service|ActiveState': 'inactive', 'afldb-settle-afl-api-brownlow.service|ExecMainStatus': '0',
        'afldb-settle-afl-api.timer|LoadState': 'loaded', 'afldb-settle-afl-api.timer|ActiveState': 'active',
        'afldb-settle-afl-api.timer|LastTriggerUSec': 'Sat 2026-11-14 18:14:45 UTC', ...over,
      };
      const file = join(dir, 'props');
      writeFileSync(file, `${Object.entries(base).map(([k, v]) => `${k}|${v}`).join('\n')}\n`);
      return file;
    };
    const status = (over: Record<string, string> = {}, now = NOW) => spawnSync('sh', [join(ROOT, 'deploy/afldb-settle-failure-status.sh')], {
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH ?? '', AFLDB_FAILURE_SYSTEMCTL: join(dir, 'fake-systemctl'), AFLDB_STUB_PROPS: table(over),
        AFLDB_FAILURE_STATE_DIR: join(dir, 'state'), AFLDB_FAILURE_NOW: String(now),
      } as unknown as NodeJS.ProcessEnv,
    });

    it('pull check: OK when the latest run succeeded and the timer fired within the limit (works with no notifier installed)', () => {
      const out = status();
      expect(out.status, out.stdout).toBe(0);
      expect(out.stdout.split('\n')[0]).toBe('AFLDB_SETTLE_STATUS OK');
      expect(out.stdout).toMatch(/timer afldb-settle-afl-api\.timer: active, last fired Sat 2026-11-14 18:14:45 UTC \(11 h ago; limit 36 h\)/);
    });

    it('pull check: a failed latest run, an inactive timer, or a timer that stopped firing is FAILED (exit 1), never OK', () => {
      const failed = status({ 'afldb-settle-afl-api.service|Result': 'exit-code', 'afldb-settle-afl-api.service|ExecMainStatus': '1', 'afldb-settle-afl-api.service|ActiveState': 'failed' });
      expect(failed.status).toBe(1);
      expect(failed.stdout.split('\n')[0]).toBe('AFLDB_SETTLE_STATUS FAILED');
      expect(failed.stdout).toMatch(/FAILED: the latest run of afldb-settle-afl-api\.service did not succeed/);
      const stopped = status({ 'afldb-settle-afl-api.timer|ActiveState': 'inactive' });
      expect(stopped.status).toBe(1);
      expect(stopped.stdout).toMatch(/the nightly will not run/);
      const stale = status({}, NOW + 40 * 3600);
      expect(stale.status).toBe(1);
      expect(stale.stdout).toMatch(/has not fired for 51 h/);
    });

    it('pull check: an unreadable or missing unit is UNKNOWN (exit 2, an alarm), and a FAILED outranks it', () => {
      const missing = status({ 'afldb-settle-afl-api.timer|LoadState': 'not-found' });
      expect(missing.status).toBe(2);
      expect(missing.stdout.split('\n')[0]).toBe('AFLDB_SETTLE_STATUS UNKNOWN');
      const noTime = status({ 'afldb-settle-afl-api.timer|LastTriggerUSec': 'n/a' });
      expect(noTime.status).toBe(2);
      const both = status({ 'afldb-settle-afl-api.timer|LoadState': 'not-found', 'afldb-settle-afl-api-brownlow.service|Result': 'timeout' });
      expect(both.status).toBe(1);
    });

    it('pull check reports an installed notifier marker as information only, and writes nothing', () => {
      writeFileSync(join(dir, 'state', 'afldb-settle-afl-api.failed'), 'time_utc=2026-11-10T19:00:00Z\nunit=afldb-settle-afl-api.service\n');
      const out = status();
      expect(out.status).toBe(0);
      expect(out.stdout).toMatch(/notifier marker present \(information; the unit Result above is authoritative\): time_utc=2026-11-10T19:00:00Z/);
      expect(readdirSync(join(dir, 'state'))).toEqual(['afldb-settle-afl-api.failed']);
    });

    const transport = (instance: string, env: Record<string, string> = {}) => spawnSync('sh', [join(ROOT, 'deploy/afldb-settle-failure-transport.sh'), instance], {
      encoding: 'utf8', env: { PATH: process.env.PATH ?? '', AFLDB_FAILURE_STATE_DIR: join(dir, 'state'), ...env } as unknown as NodeJS.ProcessEnv,
    });

    it('transport script: sends nothing without a configured transport; refuses a foreign instance; needs the marker and an executable', () => {
      writeFileSync(join(dir, 'state', 'afldb-settle-afl-api.failed'), 'unit=afldb-settle-afl-api.service\n');
      const none = transport('afldb-settle-afl-api.service');
      expect(none.status).toBe(0);
      expect(none.stdout).toMatch(/no transport configured; nothing sent/);
      for (const bad of ['', 'afldb.service', '../x.service', 'afldb-settle-afl-api.service; id']) expect(transport(bad).status, JSON.stringify(bad)).toBe(2);
      writeFileSync(join(dir, 'plain'), 'not executable\n');
      expect(transport('afldb-settle-afl-api.service', { AFLDB_FAILURE_TRANSPORT: join(dir, 'plain') }).status).toBe(4);
      expect(transport('afldb-settle-afl-api-brownlow.service', { AFLDB_FAILURE_TRANSPORT: join(dir, 'plain') }).status).toBe(3);
    });

    it('transport script: calls the transport with the marker path only; a failing transport fails the unit and the marker stays', () => {
      const marker = join(dir, 'state', 'afldb-settle-afl-api.failed');
      writeFileSync(marker, 'unit=afldb-settle-afl-api.service\n');
      writeFileSync(join(dir, 'ok-transport'), `#!/bin/sh\necho "$#:$1" > "${join(dir, 'transport.out')}"\nexit 0\n`);
      writeFileSync(join(dir, 'bad-transport'), '#!/bin/sh\nexit 9\n');
      chmodSync(join(dir, 'ok-transport'), 0o755);
      chmodSync(join(dir, 'bad-transport'), 0o755);
      const ok = transport('afldb-settle-afl-api.service', { AFLDB_FAILURE_TRANSPORT: join(dir, 'ok-transport') });
      expect(ok.status).toBe(0);
      expect(ok.stdout).toMatch(/AFLDB_SETTLE_FAILURE_DELIVERED unit=afldb-settle-afl-api\.service/);
      expect(readFileSync(join(dir, 'transport.out'), 'utf8').trim()).toBe(`1:${marker}`);
      const bad = transport('afldb-settle-afl-api.service', { AFLDB_FAILURE_TRANSPORT: join(dir, 'bad-transport') });
      expect(bad.status).toBe(1);
      expect(bad.stderr).toMatch(/the transport exited non-zero; the marker is still the record/);
      expect(readFileSync(marker, 'utf8')).toMatch(/^unit=afldb-settle-afl-api\.service$/m);
    });
  });

  // AFLDB-ISSUE-387 option B: the streamanator wrapper alarms on runs that never happened (host, cron or job down), once
  // the host is back. The settle check and its one-line-per-run log (the G0b record) are unchanged.
  describe.skipIf(!linux)('AFLDB-ISSUE-387 settle-check wrapper: catch-up alarm for missed runs', () => {
    let dir = '';
    const NOW = Math.floor(Date.UTC(2026, 11, 8, 0, 17, 1) / 1000);
    const iso = (s: number) => new Date(s * 1000).toISOString().replace(/\.000Z$/, 'Z');
    const H = 3600;
    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), 'afldb-387-'));
      mkdirSync(join(dir, 'state'));
      mkdirSync(join(dir, 'bin'));
      writeFileSync(join(dir, 'bin', 'ssh'), '#!/bin/sh\nprintf "%s\\n" "$STUB_OUT"\nexit "$STUB_RC"\n');
      chmodSync(join(dir, 'bin', 'ssh'), 0o755);
    });
    afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

    const st = (f: string) => join(dir, 'state', f);
    const read = (f: string) => { try { return readFileSync(st(f), 'utf8'); } catch { return ''; } };
    const seed = (prevAgoS: number | null, pullAgoS: number | null, now = NOW) => {
      if (prevAgoS !== null) writeFileSync(st('settle-check.log'), `${iso(now - prevAgoS)} rc=0 AFLDB_SETTLE_STATUS OK\n`);
      if (pullAgoS !== null) {
        const t = iso(now - pullAgoS);
        writeFileSync(st('offhost-pull.log'), `${t} BEGIN run=${t}-1 cron_pid=1 lineage=x\n${t} VERIFIED run=${t}-1 dump=a.dump sha256=00\n${t} END run=${t}-1 rc=0\n`);
      }
    };
    const run = (opts: { now?: number; out?: string; rc?: number; alarm?: string | null } = {}) => spawnSync('sh', [join(ROOT, 'deploy/afldb-settle-check.sh')], {
      encoding: 'utf8',
      env: {
        PATH: `${join(dir, 'bin')}:${process.env.PATH ?? ''}`, HOME: dir, AFLDB_OPS_STATE: join(dir, 'state'),
        AFLDB_PROD_SSH: 'arm@afldb-settle.invalid', AFLDB_SETTLE_NOW: String(opts.now ?? NOW),
        STUB_OUT: opts.out ?? 'AFLDB_SETTLE_STATUS OK', STUB_RC: String(opts.rc ?? 0),
        ...(opts.alarm === null ? {} : { AFLDB_ALARM_CMD: opts.alarm ?? `cat >> ${join(dir, 'sink')}` }),
      } as unknown as NodeJS.ProcessEnv,
    });
    const sink = () => { try { return readFileSync(join(dir, 'sink'), 'utf8'); } catch { return ''; } };
    const gaps = () => sink().match(/^AFLDB monitor gap detected/gm)?.length ?? 0;

    it('hourly runs and a recent pull: exit 0, no alarm, exactly one settle line in the unchanged form', () => {
      seed(H, 2 * H);
      const r = run();
      expect(r.status, r.stderr).toBe(0);
      expect(sink()).toBe('');
      expect(read('settle-check.log').split('\n').filter(Boolean)).toEqual([`${iso(NOW - H)} rc=0 AFLDB_SETTLE_STATUS OK`, `${iso(NOW)} rc=0 AFLDB_SETTLE_STATUS OK`]);
      expect(read('settle-catchup.log')).toBe('');
    });

    it('missed hourly runs (the 8 Dec outage shape) alarm once, after the host is back; the next hourly run is quiet', () => {
      seed(5 * H, 2 * H);
      const r = run();
      expect(r.status).toBe(1);
      expect(sink()).toMatch(/^AFLDB monitor gap detected at 2026-12-08T00:17:01Z \(from .+\)\nprevious settle check ran at 2026-12-07T19:17:01Z, 300 min ago \(limit 120 min\): hourly runs were missed\n$/);
      expect(read('settle-catchup.log')).toMatch(/^2026-12-08T00:17:01Z previous settle check ran at/);
      expect(read('settle-check.log').trim().split('\n').pop()).toBe(`${iso(NOW)} rc=0 AFLDB_SETTLE_STATUS OK`);
      expect(run({ now: NOW + H }).status).toBe(0);
      expect(gaps()).toBe(1);
    });

    it('the default limit: a gap of exactly 7200 s is quiet, 7201 s alarms; a first run with no log is quiet', () => {
      seed(7200, H);
      expect(run().status).toBe(0);
      seed(7201, H);
      expect(run().status).toBe(1);
      rmSync(st('settle-check.log'));
      expect(run().status).toBe(0);
      expect(gaps()).toBe(1);
    });

    it('an unreadable previous time alarms', () => {
      seed(null, H);
      writeFileSync(st('settle-check.log'), 'garbage rc=0 AFLDB_SETTLE_STATUS OK\n');
      expect(run().status).toBe(1);
      expect(sink()).toMatch(/previous settle check time is unreadable: 'garbage'/);
    });

    it('a stale off-host pull alarms once per stale pull, not hourly; a later good pull re-arms it', () => {
      seed(H, 31 * H);
      expect(run().status).toBe(1);
      expect(sink()).toMatch(/last successful off-host pull ended 2026-12-06T17:17:01Z, 31 h ago \(limit 26 h\)/);
      expect(run({ now: NOW + H }).status).toBe(0); // same stale pull: no repeat
      expect(gaps()).toBe(1);
      seed(null, 0, NOW + 2 * H); // a good pull lands
      expect(run({ now: NOW + 2 * H }).status).toBe(0);
      expect(run({ now: NOW + 30 * H }).status).toBe(1); // stale again: alarms again (gap and pull)
      expect(gaps()).toBe(2);
      expect(sink().match(/last successful off-host pull ended/g)).toHaveLength(2);
    });

    it('no successful pull recorded alarms once; a failed END line does not count as good', () => {
      seed(H, null);
      writeFileSync(st('offhost-pull.log'), '2026-12-07T16:10:08Z END run=2026-12-07T16:10:02Z-1 rc=1\n');
      expect(run().status).toBe(1);
      expect(sink()).toMatch(/no successful off-host pull is recorded in /);
      expect(run({ now: NOW + H }).status).toBe(0);
      expect(gaps()).toBe(1);
    });

    it('a settle failure still alarms as before, besides a catch-up alarm; no destination: exit 3, logged only', () => {
      seed(5 * H, H);
      const r = run({ out: 'AFLDB_SETTLE_STATUS FAILED', rc: 1 });
      expect(r.status).toBe(1);
      expect(sink()).toMatch(/^AFLDB monitor gap detected[\s\S]*\nAFLDB settle check failed rc=1 at 2026-12-08T00:17:01Z \(from .+\)\nAFLDB_SETTLE_STATUS FAILED\n$/);
      seed(H, H);
      expect(run({ out: 'AFLDB_SETTLE_STATUS FAILED', rc: 1, alarm: null }).status).toBe(3);
      expect(read('alarms.log')).toMatch(/AFLDB settle check failed rc=1/);
    });

    it('a failing alarm command exits 4 and leaves a stale pull unrecorded, so the next run retries it', () => {
      seed(H, 31 * H);
      expect(run({ alarm: 'exit 9' }).status).toBe(4);
      expect(read('settle-catchup-pull.alarmed')).toBe('');
      expect(run({ now: NOW + H }).status).toBe(1);
      expect(sink()).toMatch(/last successful off-host pull ended/);
      expect(read('settle-catchup-pull.alarmed').trim()).toBe(iso(NOW - 31 * H));
    });
  });
});
