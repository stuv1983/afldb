import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { EXIT_CODE } from '../tools/v2/gap029-common';
import {
  APPLY_MIN_BACKUP_LEFT_MS, GENUINE, I336_EVIDENCE_SHA256, LEDGER_KEYS, PROFILE_KEYS, STAGES, STAGE_IDS, approvalProblems, approvalStatement, backupEvidenceBasicProblems, buildApproval,
  candidateLedgerProblems, captureProblems, classifyOutcome, ledgerNamesDigest, liveLedgerProblems, manifestProblems, parseProfile, parseSha256Sums, planProblems, restoreTag, sha256Hex,
  targetProblems, type Manifest, type Profile, type StageId,
} from '../tools/v2/gap029-ops-lib';

const read = (p: string) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const prod = parseProfile(read('tools/v2/gap029-ops/profile.production.env'));
const PROFILE = prod.profile;
const h = (s: string) => sha256Hex(Buffer.from(s));
/** This revision's own migrations, as the runner loads them (every *.sql, code-unit order). */
const TREE = readdirSync('src/db/migrations').filter((f) => f.endsWith('.sql')).sort();

/* ---------- a synthetic, correct capture directory ---------- */
const NOW = Date.parse('2026-11-04T01:00:00.000Z');
function capture(over: { sidecar?: (s: any) => void; files?: (f: Record<string, Buffer>) => void; stage?: StageId; ledgerRows?: number; startedAt?: string } = {}) {
  const stage = over.stage ?? 'S1';
  // AFLDB-ISSUE-351: the real migration names, so the names digest of a correct capture is the profile's pin.
  const rows = TREE.slice(0, over.ledgerRows ?? TREE.length).map((name, i) => `${name}\tc${i}`);
  const ledger = Buffer.from(`${rows.join('\n')}\n`);
  const dump = Buffer.from('PGDMP-synthetic-dump-bytes');
  const startMs = Date.parse(over.startedAt ?? '2026-11-04T00:45:00.100Z'); const iso = (ms: number) => new Date(ms).toISOString();
  const stamp = iso(startMs).replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'); const dumpName = `afldb_prod-${stamp}.dump`; const sideName = `afldb_prod-${stamp}.provenance.json`;
  const sidecar: any = {
    format: 'afldb.v2.capture-provenance.2', decision: `GAP029-${stage}-BACKUP-20261103`, evidence_class: PROFILE.EVIDENCE_CLASS, capture_profile: PROFILE.PROFILE_NAME,
    source_identity: { host: PROFILE.EXPECT_HOST, database: PROFILE.EXPECT_DB, role: 'afldb_backup', address: '127.0.0.1', port: Number(PROFILE.EXPECT_DB_PORT), cluster: PROFILE.EXPECT_CLUSTER, version: '16.15', database_oid: PROFILE.EXPECT_OID, system_identifier: PROFILE.EXPECT_SYSID, owner: 'afldb_owner' },
    captured_start_utc: iso(startMs), captured_end_utc: iso(startMs + 20000), ledger_measured_before_utc: iso(startMs - 1000), ledger_measured_after_utc: iso(startMs + 21000),
    observed_ledger: rows.map((r) => ({ name: r.split('\t')[0], checksum: r.split('\t')[1] })), observed_ledger_digest: sha256Hex(ledger), ledger_unchanged_across_capture: true, extensions: PROFILE.EXPECT_EXT,
    archive: dumpName, archive_bytes: dump.length, archive_sha256: sha256Hex(dump), archive_toc_entries: 1648, toc_readable: true,
  };
  over.sidecar?.(sidecar);
  const files: Record<string, Buffer> = { [dumpName]: dump, [sideName]: Buffer.from(JSON.stringify(sidecar)), 'archive.toc': Buffer.from(';toc\n'), 'ledger-before.tsv': ledger, 'ledger-after.tsv': ledger, 'pg-dump.stderr': Buffer.alloc(0) };
  const listed = [dumpName, sideName, 'archive.toc', 'ledger-before.tsv', 'ledger-after.tsv', 'pg-dump.stderr'];
  files['SHA256SUMS'] = Buffer.from(`${listed.map((n) => `${sha256Hex(files[n])}  ${n}`).join('\n')}\n`);
  over.files?.(files);
  return { files, stage, dumpName, sideName };
}

describe('production profile', () => {
  it('parses cleanly and carries the reviewed production identity', () => {
    expect(prod.problems).toEqual([]);
    expect(PROFILE).toMatchObject({ PROFILE_NAME: 'production', EVIDENCE_CLASS: GENUINE, EXPECT_HOST: 'afldb-prod', EXPECT_USER: 'arm', EXPECT_SYSID: '7674454702926115004', EXPECT_OID: '66668',
      EXPECT_DB: 'afldb_prod', EXPECT_DB_PORT: '5432', EXPECT_LEDGER_ROWS: '121', EXPECT_LEDGER_LAST: '121_auth_actors.sql',
      EXPECT_LEDGER_NAMES_DIGEST: 'a53049ad5d02e2681ef1d5b0eb35a6c7cdc6e59cbf0ce5cd0c8f95ac1ef566dd', RELEASE_BASE_LEDGER_ROWS: '118',
      RELEASE_BASE_LEDGER_LAST: '118_fixtures_unconfirmed_participants.sql', RELEASE_BASE_LEDGER_NAMES_DIGEST: 'e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b',
      RELEASE_PENDING_MIGRATIONS: '119_draftguru_gate_app_read.sql 120_data_issue_adjudications.sql 121_auth_actors.sql', SSH_HOST: 'afldb' });
  });
  it('expects exactly the migration ledger this revision ships, and the release base without exactly the pending migrations (AFLDB-ISSUE-351, migration 119)', () => {
    // Every *.sql the runner would apply is named NNN_lower_snake.sql and numbered 001..N (no filter: a stray file is a failure, not skipped).
    expect(TREE.every((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f))).toBe(true);
    expect(TREE.map((f) => Number(f.slice(0, 3)))).toEqual(TREE.map((_f, i) => i + 1));
    expect(Number(PROFILE.EXPECT_LEDGER_ROWS)).toBe(TREE.length);
    expect(PROFILE.EXPECT_LEDGER_LAST).toBe(TREE.at(-1));
    expect(PROFILE.EXPECT_LEDGER_NAMES_DIGEST).toBe(ledgerNamesDigest(TREE));
    const pending = PROFILE.RELEASE_PENDING_MIGRATIONS === '' ? [] : PROFILE.RELEASE_PENDING_MIGRATIONS.split(' ');
    expect(pending).toEqual(TREE.slice(TREE.length - pending.length));
    const base = TREE.slice(0, TREE.length - pending.length);
    expect([Number(PROFILE.RELEASE_BASE_LEDGER_ROWS), PROFILE.RELEASE_BASE_LEDGER_LAST, PROFILE.RELEASE_BASE_LEDGER_NAMES_DIGEST]).toEqual([base.length, base.at(-1), ledgerNamesDigest(base)]);
    // The shared implementation agrees, and never treats this profile as legacy.
    const r = candidateLedgerProblems(read('tools/v2/gap029-ops/profile.production.env'), TREE);
    expect(r.problems).toEqual([]);
    expect(r.legacy).toBe(false);
  });
  // AFLDB-ISSUE-421 moved the profile to 120 (migration 120 joins the pending set; the release base stays production's 118),
  // so the simulated future migration was 121. AFLDB-ISSUE-452 moved it to 121, so the simulated one is now 122.
  it('a future migration added without moving the profile is refused (simulated 122 in a scratch tree)', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'i351-tree-'));
    try {
      mkdirSync(join(scratch, 'm'));
      for (const f of [...TREE, '122_future_change.sql']) writeFileSync(join(scratch, 'm', f), '');
      const names = readdirSync(join(scratch, 'm')).filter((f) => f.endsWith('.sql'));
      const r = candidateLedgerProblems(read('tools/v2/gap029-ops/profile.production.env'), names);
      expect(r.problems.join('\n')).toMatch(/EXPECT_LEDGER_ROWS is 121, but the revision's migration count is 122/);
      expect(r.problems.join('\n')).toMatch(/EXPECT_LEDGER_NAMES_DIGEST/);
      expect(r.problems.join('\n')).toMatch(/RELEASE_PENDING_MIGRATIONS \(119_draftguru_gate_app_read\.sql 120_data_issue_adjudications\.sql 121_auth_actors\.sql\) is not exactly the revision's last 3 migration/);
    } finally { rmSync(scratch, { recursive: true, force: true }); }
    // Moving EXPECT_* alone is not enough: the pending set must also name 122, so the release base stays production's 118.
    const moved = read('tools/v2/gap029-ops/profile.production.env').replace('EXPECT_LEDGER_ROWS="121"', 'EXPECT_LEDGER_ROWS="122"')
      .replace('EXPECT_LEDGER_LAST="121_auth_actors.sql"', 'EXPECT_LEDGER_LAST="122_future_change.sql"')
      .replace(PROFILE.EXPECT_LEDGER_NAMES_DIGEST, ledgerNamesDigest([...TREE, '122_future_change.sql']));
    expect(candidateLedgerProblems(moved, [...TREE, '122_future_change.sql']).problems.join()).toMatch(/RELEASE_PENDING_MIGRATIONS/);
    expect(candidateLedgerProblems(moved.replace('RELEASE_PENDING_MIGRATIONS="119_draftguru_gate_app_read.sql 120_data_issue_adjudications.sql 121_auth_actors.sql"',
      'RELEASE_PENDING_MIGRATIONS="119_draftguru_gate_app_read.sql 120_data_issue_adjudications.sql 121_auth_actors.sql 122_future_change.sql"'),
      [...TREE, '122_future_change.sql']).problems).toEqual([]);
  });
  it('refuses a stray, renamed, gapped or repeated migration file, and a partial or legacy-shaped profile at 121', () => {
    const prof = read('tools/v2/gap029-ops/profile.production.env');
    expect(candidateLedgerProblems(prof, [...TREE, 'README.sql']).problems.join()).toMatch(/README\.sql is not named NNN_lower_snake\.sql/);
    expect(candidateLedgerProblems(prof, TREE.map((f) => (f.startsWith('050_') ? '050_renamed.sql' : f))).problems.join()).toMatch(/EXPECT_LEDGER_NAMES_DIGEST/);
    expect(candidateLedgerProblems(prof, TREE.filter((f) => !f.startsWith('050_'))).problems.join()).toMatch(/numbering must run 001\.\.N/);
    expect(candidateLedgerProblems(prof, [...TREE, `${TREE[49].slice(0, 4)}again.sql`]).problems.join()).toMatch(/numbering must run 001\.\.N/);
    expect(candidateLedgerProblems(prof.replace(/^RELEASE_BASE_LEDGER_ROWS=.*$/m, ''), TREE).problems.join()).toMatch(/profile has no RELEASE_BASE_LEDGER_ROWS/);
    const legacy = prof.split('\n').filter((l) => !/^(EXPECT_LEDGER_NAMES_DIGEST|RELEASE_)/.test(l)).join('\n');
    expect(candidateLedgerProblems(legacy, TREE).problems.join()).toMatch(/predates the ledger contract/);
    // A pre-contract revision (118 migrations, rows and last only) is legacy, checked exactly; CAND5's shape (profile 118, tree 119) is refused.
    const p118 = legacy.replace('EXPECT_LEDGER_ROWS="121"', 'EXPECT_LEDGER_ROWS="118"').replace('EXPECT_LEDGER_LAST="121_auth_actors.sql"', 'EXPECT_LEDGER_LAST="118_fixtures_unconfirmed_participants.sql"');
    expect(candidateLedgerProblems(p118, TREE.slice(0, 118))).toMatchObject({ problems: [], legacy: true });
    expect(candidateLedgerProblems(p118, TREE).problems.join()).toMatch(/EXPECT_LEDGER_ROWS is 118, but the revision's migration count is 121/);
  });
  it('classifies a live ledger as exactly the base or the candidate ledger, listing missing and unexpected names otherwise', () => {
    const prof = read('tools/v2/gap029-ops/profile.production.env');
    const base = TREE.slice(0, 118);
    expect(liveLedgerProblems(prof, TREE, base, 'base')).toMatchObject({ problems: [], state: 'base' });
    expect(liveLedgerProblems(prof, TREE, TREE, 'candidate')).toMatchObject({ problems: [], state: 'candidate' });
    const notYet = liveLedgerProblems(prof, TREE, base, 'candidate').problems.join('\n');
    expect(notYet).toMatch(/missing from the live ledger: 119_draftguru_gate_app_read\.sql/);
    expect(notYet).toMatch(/is the profile's base ledger/);
    expect(liveLedgerProblems(prof, TREE, TREE, 'base').problems.join('\n')).toMatch(/unexpected in the live ledger: 119_draftguru_gate_app_read\.sql/);
    const extra = liveLedgerProblems(prof, TREE, [...TREE, '122_x.sql'], 'candidate').problems.join('\n');
    expect(extra).toMatch(/unexpected in the live ledger: 122_x\.sql/);
    expect(extra).toMatch(/neither the profile's base nor its candidate ledger/);
    // Same rows, same last name: only the digest sees a renamed or a swapped middle migration.
    const renamed = TREE.map((f) => (f.startsWith('050_') ? '050_renamed.sql' : f));
    const r = liveLedgerProblems(prof, TREE, renamed, 'candidate').problems.join('\n');
    expect(r).not.toMatch(/rows|ends/);
    expect(r).toMatch(/names digest[\s\S]*missing from the live ledger: 050_[\s\S]*unexpected in the live ledger: 050_renamed\.sql/);
    expect(liveLedgerProblems(prof, TREE, TREE.filter((f) => !f.startsWith('050_')), 'candidate').problems.join()).toMatch(/missing from the live ledger: 050_/);
    expect(liveLedgerProblems(prof, TREE, [...TREE].reverse(), 'candidate').problems.join()).toMatch(/COLLATE "C" order/);
  });
  it('the four profile key lists agree (PROFILE_KEYS and the three shell allowlists) and carry every ledger key', () => {
    for (const k of LEDGER_KEYS) expect(PROFILE_KEYS as readonly string[]).toContain(k);
    for (const f of ['prod-stage.sh', 'capture-prod-stage.sh', 'restore-assemble-host.sh']) {
      const m = /grep -qvxE '([A-Z_|]+)'/.exec(read(`tools/v2/gap029-ops/${f}`));
      expect(m, f).not.toBeNull();
      expect(m![1].split('|').sort(), f).toEqual([...PROFILE_KEYS].sort());
    }
  });
  it('refuses code, repeats, unknown and missing keys', () => {
    const base = read('tools/v2/gap029-ops/profile.production.env');
    expect(parseProfile(`${base}\nX="$(rm -rf /)"`).problems.join()).toMatch(/not KEY=|not recognised/);
    expect(parseProfile(`${base}\nNODE="/x"`).problems.join()).toMatch(/repeated/);
    expect(parseProfile(`${base}\nEXTRA="1"`).problems.join()).toMatch(/not recognised/);
    expect(parseProfile(base.replace(/^EXPECT_OID=.*$/m, '')).problems.join()).toMatch(/EXPECT_OID is missing/);
    expect(parseProfile(`${base}\nA=\`id\``).problems.length).toBeGreaterThan(0);
  });
  it('every wrapper script validates the profile as plain KEY="value" lines before sourcing it', () => {
    for (const f of ['prod-stage.sh', 'capture-prod-stage.sh', 'restore-assemble-host.sh']) expect(read(`tools/v2/gap029-ops/${f}`)).toContain('grep -qvE \'^(#.*|[A-Z_]+="[^"$`\\\\]*"|)$\'');
  });
});

describe('capture directory check', () => {
  const ok = (c: ReturnType<typeof capture>, profile: Profile = PROFILE, now = NOW) => captureProblems(c.stage, { files: c.files }, profile, now);
  it('accepts a correct, fresh capture', () => { expect(ok(capture())).toEqual([]); });
  it('refuses another stage label, class, profile, host, oid, system id or port', () => {
    expect(ok(capture({ stage: 'S2', sidecar: (s) => { s.decision = 'GAP029-S1-BACKUP-20261103'; } })).join()).toMatch(/not a S2 capture/);
    expect(ok(capture({ sidecar: (s) => { s.evidence_class = 'SIMULATION'; } })).join()).toMatch(/evidence class SIMULATION/);
    expect(ok(capture({ sidecar: (s) => { s.capture_profile = 'sim'; } })).join()).toMatch(/capture profile sim/);
    for (const [k, v] of [['host', 'other'], ['database_oid', '1'], ['system_identifier', '2'], ['port', 5433], ['database', 'afldb_dev'], ['role', 'afldb_import']] as const)
      expect(ok(capture({ sidecar: (s) => { s.source_identity[k] = v; } })).join()).toContain(`source ${k}`);
  });
  it('refuses stale, future and out-of-order captures', () => {
    expect(ok(capture({ startedAt: '2026-11-02T00:45:00.100000Z' })).join()).toMatch(/started \d+ h ago/);
    expect(captureProblems('S1', { files: capture().files }, PROFILE, Date.parse('2026-11-03T00:00:00Z')).join()).toMatch(/timestamps/);
    expect(ok(capture({ sidecar: (s) => { s.captured_end_utc = '2026-11-04T00:40:00Z'; } })).join()).toMatch(/out of order/);
  });
  it('refuses a dump, sidecar or listing that was altered after SHA256SUMS', () => {
    const c = capture(); c.files[c.dumpName] = Buffer.from('tampered'); expect(ok(c).join()).toContain('does not match its SHA256SUMS entry');
    const d = capture(); d.files[d.sideName] = Buffer.from(JSON.stringify({ ...JSON.parse(d.files[d.sideName].toString()), purpose: 'x' })); expect(ok(d).join()).toContain(`${d.sideName} does not match`);
    const e = capture({ sidecar: (s) => { s.archive_sha256 = 'f'.repeat(64); } }); expect(ok(e).join()).toMatch(/archive name, sha256 or byte count/);
  });
  it('refuses a non-empty pg_dump stderr, a partial archive, an extra file and a missing SHA256SUMS', () => {
    expect(ok(capture({ files: (f) => { f['pg-dump.stderr'] = Buffer.from('warning'); } })).join()).toMatch(/pg-dump.stderr/);
    expect(ok(capture({ files: (f) => { f[`${Object.keys(f).find((k) => k.endsWith('.dump'))}.partial`] = Buffer.from('x'); } })).join()).toMatch(/partial/);
    expect(ok(capture({ files: (f) => { f['notes.txt'] = Buffer.from('x'); } })).join()).toMatch(/unexpected or missing files/);
    expect(ok(capture({ files: (f) => { delete f['SHA256SUMS']; } })).join()).toMatch(/SHA256SUMS/);
  });
  it('refuses a ledger of another size, another last migration, or one that changed during the capture', () => {
    expect(ok(capture({ ledgerRows: 117 })).join()).toMatch(/ledger has 117 rows, expected 121/);
    // AFLDB-ISSUE-351: same rows and last name, one renamed middle migration -> refused by the names digest alone.
    const renamed = capture({ files: (f) => {
      const tsv = Buffer.from(f['ledger-before.tsv'].toString().replace(/^050_[a-z0-9_]+\.sql\t/m, '050_renamed.sql\t'));
      f['ledger-before.tsv'] = tsv; f['ledger-after.tsv'] = tsv;
    } });
    const why = ok(renamed).join();
    expect(why).toMatch(/ledger names digest .* differs from the expected/);
    expect(why).not.toMatch(/ledger has|ledger ends/);
    expect(ok(capture({ sidecar: (s) => { s.observed_ledger[3].checksum = 'other'; } })).join()).toMatch(/sidecar ledger list differs/);
    expect(ok(capture({ files: (f) => { f['ledger-after.tsv'] = Buffer.from('x\ty\n'); const n = Object.keys(f).find((k) => k.endsWith('.dump'))!; void n; } })).join()).toMatch(/ledger-before and ledger-after differ|does not match its SHA256SUMS/);
    expect(ok(capture({ sidecar: (s) => { s.ledger_unchanged_across_capture = false; } })).join()).toMatch(/unchanged ledger/);
    expect(ok(capture({ sidecar: (s) => { s.observed_ledger_digest = '0'.repeat(64); } })).join()).toMatch(/ledger digest/);
  });
  it('refuses evidence from a different profile (a simulation is not production evidence, and the reverse)', () => {
    const sim = { ...PROFILE, PROFILE_NAME: 'sim', EVIDENCE_CLASS: 'SIMULATION' };
    expect(captureProblems('S1', { files: capture().files }, sim, NOW).join()).toMatch(/evidence class GENUINE_PRODUCTION is not SIMULATION/);
  });
  it('parses SHA256SUMS strictly', () => { expect(parseSha256Sums(`${'a'.repeat(64)}  f.txt\nbad line\n`)).toMatchObject({ 'f.txt': 'a'.repeat(64) }); });
});

describe('target check', () => {
  const good = { host: 'localhost', port: 5432, database: 'afldb_prod', user: 'afldb_backup', systemIdentifier: PROFILE.EXPECT_SYSID, databaseOid: PROFILE.EXPECT_OID, clusterName: '16/main', databaseComment: null };
  it('accepts the production target and refuses any difference', () => {
    expect(targetProblems(good, PROFILE)).toEqual([]);
    expect(targetProblems({ ...good, user: 'afldb_import' }, PROFILE).join()).toContain('user');
    expect(targetProblems({ ...good, databaseOid: '1' }, PROFILE).join()).toContain('databaseOid');
    expect(targetProblems({ ...good, extra: 1 } as any, PROFILE).join()).toContain('unexpected field');
    expect(targetProblems(good, PROFILE, { source_identity: { system_identifier: '9', database_oid: '66668' } }).join()).toContain('differs from the capture sidecar');
  });
});

/* ---------- plans, approvals ---------- */
const DIGEST = 'a1'.repeat(32);
const REV = 'b2'.repeat(20);
const target = { host: 'localhost', port: 5432, database: 'afldb_prod', user: 'afldb_backup', systemIdentifier: '7674454702926115004', databaseOid: '66668', clusterName: '16/main', databaseComment: null };
function plan(stage: StageId, over: Record<string, unknown> = {}): Record<string, any> {
  const base: Record<string, any> = { operation: STAGES[stage].operation, revision: REV, target, rehearsal: false, digest: DIGEST, expiresAt: '2026-11-05T00:30:00.000Z',
    backup: { sha256: 'd'.repeat(64), restoreEvidenceSha256: 'e'.repeat(64), capturedAt: '2026-11-04T00:45:00.100Z', restoredAt: '2026-11-04T00:50:00.000Z' } };
  if (stage === 'S1') { base.evidenceSha256 = 'f'.repeat(64); base.entries = Array.from({ length: 7 }, (_v, i) => ({ sourceKey: `k${i}`, season: 2008, club: 'Melbourne', player: `P${i}`, role: 'Captain', action: 'to insert' })); }
  if (stage === 'S2') Object.assign(base, { childSha256: 'c'.repeat(64), label: 'annual-html-20260826', parentSha256: '1f7413a2ad96e7d026cc521acfdeba3de9cab7066794de99002c9b5928e6e21b', expect: { after_state_sha256: '1'.repeat(64) } });
  if (stage === 'S3') Object.assign(base, { evidenceSha256: 'f'.repeat(64), actorUserId: 1, entries: Array.from({ length: 8 }, (_v, i) => ({ season: 2025, pickNumber: i + 1, action: 'to insert' })) });
  if (stage === 'S4') Object.assign(base, { artefactSha256: 'b1b7fe41'.padEnd(64, '0'), expectAfterContentDigest: 'd6fceb338d5f37e8fdef18443da696c52225db9caa80cedb9261e401aea212ec' });
  if (stage === 'I336') Object.assign(base, { evidenceSha256: I336_EVIDENCE_SHA256, actorUserId: 1,
    entries: Array.from({ length: 35 }, (_v, i) => ({ sourceRecordId: `https://www.draftguru.com.au/years/2010#${i}`, action: 'to insert', personId: i < 31 ? null : 100 + i, linkStatus: 'unmatched' })) });
  if (stage === 'I350') Object.assign(base, { year: 2027, state: 'NOT_OPEN', seasonsSha256: 'a5'.repeat(32), clubsSha256: 'c7'.repeat(32), changes: { insertSeason: true, clubIds: [1, 3, 4], orgIds: [1, 3, 4] } });
  return { ...base, ...over };
}
const STATEMENT = (stage: StageId, p = plan(stage)) => approvalStatement(stage, p, { dumpSha256: 'd'.repeat(64), restoreEvidenceSha256: 'e'.repeat(64), evidenceClass: GENUINE, window: 'from now until later' });
const NOW2 = Date.parse('2026-11-04T01:10:00.000Z');
const EXPIRES = '2026-11-04T05:00:00.000Z';

describe.each(STAGE_IDS)('%s plan and approval', (stage) => {
  const ctx = { revision: REV, target, dumpSha256: 'd'.repeat(64), restoreEvidenceSha256: 'e'.repeat(64), now: NOW2 };
  it('accepts a correct production plan and describes the changes', () => {
    expect(planProblems(stage, plan(stage), ctx)).toEqual([]);
    expect(STAGES[stage].changes(plan(stage)).length).toBeGreaterThan(0);
  });
  it('refuses a rehearsal plan, another revision, another target, another dump, an expired plan, another operation', () => {
    expect(planProblems(stage, plan(stage, { rehearsal: true }), ctx).join()).toMatch(/rehearsal/);
    expect(planProblems(stage, plan(stage, { revision: 'c3'.repeat(20) }), ctx).join()).toMatch(/revision/);
    expect(planProblems(stage, plan(stage, { target: { ...target, databaseOid: '1' } }), ctx).join()).toMatch(/target/);
    expect(planProblems(stage, plan(stage, { backup: { ...plan(stage).backup, sha256: '0'.repeat(64) } }), ctx).join()).toMatch(/dump/);
    expect(planProblems(stage, plan(stage, { expiresAt: '2026-11-04T00:00:00Z' }), ctx).join()).toMatch(/expired/);
    expect(planProblems(stage, plan(stage, { operation: 'other' }), ctx).join()).toMatch(/operation/);
  });
  const make = (digest = DIGEST, statement = STATEMENT(stage), expiresAt = EXPIRES) => buildApproval(stage, plan(stage), { digest, statement, expiresAt, now: NOW2 });
  it('writes an approval only from the typed digest of THIS plan, with a statement that names it', () => {
    const ok = make(); expect(ok.problems).toEqual([]);
    expect(ok.approval).toMatchObject({ stage, planDigest: DIGEST, revision: REV, operation: STAGES[stage].operation });
    expect(approvalProblems(stage, plan(stage), ok.approval, NOW2)).toEqual([]);
  });
  it('refuses another stage\'s digest, a short or silent statement, a past expiry, and an approval that outlives the plan or the backup', () => {
    expect(make('9'.repeat(64)).problems.join()).toMatch(/not this .* plan's digest/);
    expect(make(DIGEST, 'short').problems.join()).toMatch(/too short/);
    expect(make(DIGEST, 'x'.repeat(80)).problems.join()).toMatch(/does not contain the full plan digest/);
    expect(make(DIGEST, STATEMENT(stage).replace(STAGES[stage].decision, 'D9-PROD')).problems.join()).toMatch(/does not name D/);
    expect(make(DIGEST, STATEMENT(stage), '2026-11-04T00:00:00Z').problems.join()).toMatch(/already past/);
    expect(make(DIGEST, STATEMENT(stage), '2026-11-06T00:00:00Z').problems.join()).toMatch(/outlive the plan/);
    expect(make(DIGEST, STATEMENT(stage), '2026-11-05T00:30:00Z').problems.join()).toMatch(/backup freshness/);
  });
  it('the apply-time check refuses a missing, wrong-digest, wrong-stage, edited, future, expired or stale-backup approval', () => {
    const ap = make().approval!;
    expect(approvalProblems(stage, plan(stage), null, NOW2).join()).toMatch(/no owner approval/);
    expect(approvalProblems(stage, plan(stage), { ...ap, planDigest: '9'.repeat(64) }, NOW2).join()).toMatch(/actual plan digest/);
    expect(approvalProblems(stage, plan(stage), { ...ap, stage: stage === 'S1' ? 'S2' : 'S1' }, NOW2).join()).toMatch(/another stage/);
    expect(approvalProblems(stage, plan(stage), { ...ap, revision: 'c3'.repeat(20) }, NOW2).join()).toMatch(/revision, operation or target/);
    expect(approvalProblems(stage, plan(stage), { ...ap, reference: 'a long reference that does not carry the digest at all, sadly' }, NOW2).join()).toMatch(/does not contain the plan digest/);
    expect(approvalProblems(stage, plan(stage), { ...ap, notBefore: '2026-11-04T03:00:00Z' }, NOW2).join()).toMatch(/not opened/);
    expect(approvalProblems(stage, plan(stage), ap, Date.parse(EXPIRES) + 1).join()).toMatch(/expired/);
    expect(approvalProblems(stage, plan(stage), { ...ap, approvedAt: '2026-11-04T09:00:00Z' }, NOW2).join()).toMatch(/future/);
    const late = Date.parse('2026-11-04T00:45:00.100Z') + 24 * 3600000 - APPLY_MIN_BACKUP_LEFT_MS + 60000;
    expect(approvalProblems(stage, plan(stage), { ...ap, expiresAt: '2026-11-05T00:20:00Z' }, late).join()).toMatch(/backup freshness remain/);
    for (const [k, v] of Object.entries(STAGES[stage].approvalExtras(plan(stage)))) expect(ap[k]).toEqual(v);
  });
});

describe('stage-specific plan expectations', () => {
  const ctx = { revision: REV, target, dumpSha256: 'd'.repeat(64), restoreEvidenceSha256: 'e'.repeat(64), now: NOW2 };
  it('S1 needs exactly seven rows to insert; S3 exactly eight under actor 1; S2 the pinned label and parent; S4 the pinned digest', () => {
    expect(planProblems('S1', plan('S1', { entries: plan('S1').entries.slice(0, 6) }), ctx).join()).toMatch(/6 entries, not 7/);
    expect(planProblems('S1', plan('S1', { entries: plan('S1').entries.map((e: any) => ({ ...e, action: 'already present' })) }), ctx).join()).toMatch(/0 rows to insert/);
    expect(planProblems('S3', plan('S3', { actorUserId: 2 }), ctx).join()).toMatch(/actor is 2/);
    expect(planProblems('S3', plan('S3', { entries: [] }), ctx).join()).toMatch(/0 selections, not 8/);
    expect(planProblems('S2', plan('S2', { label: 'other' }), ctx).join()).toMatch(/label is other/);
    expect(planProblems('S2', plan('S2', { parentSha256: '0'.repeat(64) }), ctx).join()).toMatch(/parent/);
    expect(planProblems('S4', plan('S4', { expectAfterContentDigest: '0'.repeat(64) }), ctx).join()).toMatch(/after-content digest/);
  });
  it('I336 (AFLDB-ISSUE-336) needs the pinned evidence, actor 1, and exactly 35 rows to insert', () => {
    expect(planProblems('I336', plan('I336', { actorUserId: 2 }), ctx).join()).toMatch(/actor is 2/);
    expect(planProblems('I336', plan('I336', { evidenceSha256: '0'.repeat(64) }), ctx).join()).toMatch(/pinned reviewed evidence/);
    expect(planProblems('I336', plan('I336', { entries: plan('I336').entries.slice(1) }), ctx).join()).toMatch(/34 rows, not 35/);
    expect(planProblems('I336', plan('I336', { entries: plan('I336').entries.map((e: Record<string, unknown>) => ({ ...e, action: 'already present' })) }), ctx).join()).toMatch(/0 rows to insert/);
    expect(STAGES.I336.changes(plan('I336'))[0]).toMatch(/INSERT 35 draft_picks rows .* 31 new unmatched draft_persons rows/);
    expect(STATEMENT('I336')).toMatch(/D-336-2.*35 DraftGuru Pre-Draft rows.*actor auth_users\.id 1.*D-336-1/);
  });
  it('I350 on Tue 23 Feb 2027: an approval made before 11:00 AEDT with a future start is refused until it opens; Friday-made plans cannot be approved for Tuesday', () => {
    // AFLDB-ISSUE-350 readiness (21 Dec 2026): the binding run is same-day; 11:00 AEDT = 00:00Z.
    const tue = plan('I350', { backup: { ...plan('I350').backup, capturedAt: '2027-02-22T20:45:00.000Z', restoredAt: '2027-02-22T21:20:00.000Z' }, expiresAt: '2027-02-23T21:40:00.000Z' });
    const statement = STATEMENT('I350', tue);
    const approvedAt = Date.parse('2027-02-22T23:00:00.000Z'); // 10:00 AEDT
    const ok = buildApproval('I350', tue, { digest: DIGEST, statement, expiresAt: '2027-02-23T03:00:00Z', notBefore: '2027-02-23T00:00:00Z', now: approvedAt });
    expect(ok.problems).toEqual([]);
    expect(approvalProblems('I350', tue, ok.approval, Date.parse('2027-02-22T23:59:00.000Z')).join()).toMatch(/window has not opened/);
    expect(approvalProblems('I350', tue, ok.approval, Date.parse('2027-02-23T00:02:00.000Z'))).toEqual([]);
    // the backup cap: capture + 24 h - 20 min = 2027-02-23T20:25Z; one minute later is refused
    expect(buildApproval('I350', tue, { digest: DIGEST, statement, expiresAt: '2027-02-23T20:26:00Z', now: approvedAt }).problems.join()).toMatch(/backup freshness limit/);
    // a Friday 19 Feb plan approved for Tuesday outlives both the plan and the backup
    const fri = plan('I350', { backup: { ...plan('I350').backup, capturedAt: '2027-02-18T23:30:00.000Z', restoredAt: '2027-02-19T00:10:00.000Z' }, expiresAt: '2027-02-20T00:30:00.000Z' });
    const friProblems = buildApproval('I350', fri, { digest: DIGEST, statement: STATEMENT('I350', fri), expiresAt: '2027-02-23T03:00:00Z', notBefore: '2027-02-23T00:00:00Z', now: Date.parse('2027-02-19T01:00:00.000Z') }).problems.join();
    expect(friProblems).toMatch(/outlive the plan/);
    expect(friProblems).toMatch(/backup freshness limit/);
  });

  it('I350 (AFLDB-ISSUE-350) needs a NOT_OPEN plan that binds the contract hashes and changes something', () => {
    expect(planProblems('I350', plan('I350', { state: 'OPEN' }), ctx).join()).toMatch(/not NOT_OPEN/);
    expect(planProblems('I350', plan('I350', { year: 'x' }), ctx).join()).toMatch(/no season year/);
    expect(planProblems('I350', plan('I350', { seasonsSha256: 'x' }), ctx).join()).toMatch(/seasons\.json and clubs\.json/);
    expect(planProblems('I350', plan('I350', { changes: { insertSeason: false, clubIds: [], orgIds: [] } }), ctx).join()).toMatch(/already open/);
    expect(STAGES.I350.changes(plan('I350'))[0]).toMatch(/INSERT 1 seasons row.* 2027 .*3 identities .*3 organisations.*no DELETE, no first_season/);
    expect(STATEMENT('I350')).toMatch(/D-350-1.*season 2027.*seasons\.json a5a5.*reversal statement/);
    expect(STAGES.I350.approvalExtras(plan('I350'))).toEqual({ year: 2027, seasonsSha256: 'a5'.repeat(32), clubsSha256: 'c7'.repeat(32) });
  });
  it('statements name the stage decision, the digest, the revision and the recovery limit where it applies', () => {
    expect(STATEMENT('S1')).toMatch(/D1-PROD.*plan a1a1/); expect(STATEMENT('S2')).toMatch(/OUTCOME_UNDETERMINED.*owner-decided restore/); expect(STATEMENT('S3')).toMatch(/actor auth_users\.id 1/);
    expect(STATEMENT('S4')).toMatch(/afldb-sibling-supplement:015/); for (const s of STAGE_IDS) expect(STATEMENT(s)).toMatch(/No retry and no automatic restore/);
  });
});

/**
 * AFLDB-ISSUE-336: the wrapper's real run-name boundary, executed. The stage
 * and run parsers are lifted verbatim from prod-stage.sh (stage_arg through
 * the line before no_conflicts) and run under bash with `stop` stubbed, so the
 * case proves the shell grammar itself rather than a TypeScript restatement.
 * Every consumer (plan, approve, apply, report, state, accept) reaches it
 * through the same `stage_arg "${3:-}"; run_arg "${4:-}"` pair, asserted below.
 */
describe.skipIf(process.platform === 'win32')('prod-stage.sh run-name grammar (AFLDB-ISSUE-336)', () => {
  const prodStage = read('tools/v2/gap029-ops/prod-stage.sh');
  const parsers = prodStage.slice(prodStage.indexOf("STAGE_RE='"), prodStage.indexOf('no_conflicts() {'));
  // The capture step's own derivation of the run name, from the same file.
  const captureDerivation = /STAMP=\$\{CAPDIR##\*-\}; RUN=\$S-\$STAMP/;

  function runArg(stage: string, run: string): { status: number | null; out: string } {
    const root = mkdtempSync(join(tmpdir(), 'i336-runarg-'));
    try {
      // Directories run_arg requires for a well-formed run, so a refusal can only be the grammar.
      const stamp = run.includes('-') ? run.slice(run.indexOf('-') + 1) : run;
      mkdirSync(join(root, 'ops', 'runs', run), { recursive: true });
      mkdirSync(join(root, 'backups', `gap029-${stage}-${stamp}`), { recursive: true });
      const script = [
        'set -u',
        'stop() { echo "STOP: $1"; exit "${2:-1}"; }',
        `OPS=${JSON.stringify(join(root, 'ops'))}; BACKUP_ROOT=${JSON.stringify(join(root, 'backups'))}`,
        parsers,
        'stage_arg "$1"; run_arg "$2"; echo "RUN_OK $RUN $RUNDIR $CAPDIR"',
      ].join('\n');
      const r = spawnSync('bash', ['-c', script, 'harness', stage, run], { encoding: 'utf8' });
      return { status: r.status, out: `${r.stdout}${r.stderr}` };
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  it('lifts the real parsers and the capture derivation from the wrapper', () => {
    expect(parsers).toMatch(/stage_arg\(\) \{/);
    expect(parsers).toMatch(/run_arg\(\) \{/);
    expect(prodStage).toMatch(captureDerivation);
  });

  it('accepts a capture-shaped I336 run for stage I336', () => {
    const r = runArg('I336', 'I336-20261108T010203Z');
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/RUN_OK I336-20261108T010203Z .*\/runs\/I336-20261108T010203Z .*\/gap029-I336-20261108T010203Z/);
  });

  it('accepts a capture-shaped I350 run for stage I350 (AFLDB-ISSUE-350)', () => {
    const r = runArg('I350', 'I350-20261116T010203Z');
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/RUN_OK I350-20261116T010203Z .*\/gap029-I350-20261116T010203Z/);
  });

  it.each(['S1', 'S2', 'S3', 'S4'])('still accepts %s runs', (stage) => {
    expect(runArg(stage, `${stage}-20261103T000000Z`).status).toBe(0);
  });

  it.each([
    ['I336', 'S1-20261108T010203Z', /is not a I336 run/],
    ['I350', 'I336-20261108T010203Z', /is not a I350 run/],
    ['I350', 'I351-20261108T010203Z', /bad run name/],
    ['S1', 'I336-20261108T010203Z', /is not a S1 run/],
    ['I336', 'I336-2026110T010203Z', /bad run name/],
    ['I336', 'I336-20261108T010203', /bad run name/],
    ['I336', 'I337-20261108T010203Z', /bad run name/],
    ['I336', 'XI336-20261108T010203Z', /bad run name/],
    ['I336', 'I336-20261108T010203Z/../../x', /bad run name/],
    ['S5', 'S5-20261108T010203Z', /stage must be/],
  ])('refuses stage %s with run %s', (stage, run, message) => {
    const r = runArg(stage, run);
    expect(r.status).toBe(2);
    expect(r.out).toMatch(message);
    expect(r.out).not.toMatch(/RUN_OK/);
  });

  // AFLDB-ISSUE-347: the workstation runner derived the restore TAG with fixed offsets (run.slice(3, 11)), so an I336 run produced
  // "i336_6-202611_…" and restore-assemble-host.sh refused it (exit 2) after the production capture had been taken.
  it.each([
    ['S1', 'S1-20261103T000000Z', 's1_20261103_000000'],
    ['S4', 'S4-20261103T235959Z', 's4_20261103_235959'],
    ['I336', 'I336-20261111T015440Z', 'i336_20261111_015440'],
    ['I350', 'I350-20261116T010203Z', 'i350_20261116_010203'],
  ] as const)('derives the restore TAG for %s run %s as the restore host accepts it', (stage, run, tag) => {
    expect(restoreTag(stage, run)).toBe(tag);
    const hostTagRule = /\[\[ "\$TAG" =~ \^\[a-z0-9_\]\+\$ \]\]/;
    expect(read('tools/v2/gap029-ops/restore-assemble-host.sh')).toMatch(hostTagRule);
    expect(tag).toMatch(/^[a-z0-9_]+$/);
    expect(`afldb_v2_gap029_${tag}_rst_test`.length).toBeLessThanOrEqual(63);
  });

  it.each([
    ['I336', 'S1-20261108T010203Z'],
    ['S1', 'I336-20261108T010203Z'],
    ['I336', 'I336-2026110T010203Z'],
    ['I336', 'I336-20261108T010203Z/../x'],
  ] as const)('refuses a TAG for stage %s from run %s', (stage, run) => {
    expect(() => restoreTag(stage, run)).toThrow(/is not a/);
  });

  it('the runner takes its restore TAG from restoreTag, not from fixed offsets', () => {
    const runner = read('tools/v2/gap029-stage.ts');
    expect(runner).toMatch(/const tag = restoreTag\(c\.stage, run\);/);
    expect(runner).not.toMatch(/run\.slice\(3, 11\)/);
  });

  it('every run-taking command parses the stage first, then the run, before anything else', () => {
    const calls = prodStage.match(/^.*run_arg "\$\{4:-\}".*$/gm) ?? [];
    expect(calls.length).toBeGreaterThanOrEqual(6);
    for (const line of calls) expect(line.trim()).toMatch(/^stage_arg "\$\{3:-\}"; run_arg "\$\{4:-\}"/);
  });
});

describe('outcome classification', () => {
  const log = (o: string, code: number) => `noise\nOUTCOME ${o} (exit ${code})\nstatement`;
  const state = (s: string) => `STATE ${s}`;
  const run = (toolExit: number | null, toolLog: string, st: string | null) => classifyOutcome({ stage: 'S1', toolExit, toolLog, stateLog: st });
  it('maps each reviewed outcome with a consistent state probe', () => {
    expect(run(0, log('COMMITTED_VERIFIED', 0), state('PLANNED RESULT PRESENT (every row)')).classification).toBe('COMMITTED_VERIFIED');
    expect(run(0, log('NOTHING_WRITTEN', 0), state('PLANNED RESULT PRESENT')).classification).toBe('NOTHING_WRITTEN');
    expect(run(1, log('REFUSED_BEFORE_MUTATION', 1), state('BASELINE (the plan has not been applied)')).classification).toBe('REFUSED_BEFORE_MUTATION');
    expect(run(2, log('ROLLED_BACK', 2), state('BASELINE')).classification).toBe('ROLLED_BACK');
    expect(run(3, log('COMMITTED_VERIFICATION_FAILED', 3), state('PLANNED RESULT PRESENT')).classification).toBe('COMMITTED_VERIFICATION_FAILED');
    expect(run(4, log('COMMITTED_VERIFICATION_UNAVAILABLE', 4), state('OTHER')).classification).toBe('COMMITTED_VERIFICATION_UNAVAILABLE');
    expect(run(5, log('OUTCOME_UNDETERMINED', 5), state('OTHER')).classification).toBe('OUTCOME_UNDETERMINED');
    for (const [o, c] of Object.entries(EXIT_CODE)) expect(run(c, log(o, c), state(c === 0 ? 'PLANNED RESULT PRESENT' : c <= 2 ? 'BASELINE' : 'OTHER')).exitCode).toBe(c);
  });
  it('treats every contradiction as undetermined and never as "rolled back"', () => {
    const cases: [number | null, string, string | null][] = [
      [2, log('ROLLED_BACK', 2), state('PLANNED RESULT PRESENT')],      // tool says rolled back, the planned result is present
      [1, log('REFUSED_BEFORE_MUTATION', 1), state('OTHER')],
      [0, log('COMMITTED_VERIFIED', 0), state('BASELINE')],              // tool says committed, nothing is there
      [0, log('COMMITTED_VERIFIED', 0), null],                            // probe could not run: the tool alone is not confirmed...
    ];
    for (const [code, l, st] of cases.slice(0, 3)) { const r = run(code, l, st); expect(r.classification).toBe('OUTCOME_UNDETERMINED'); expect(r.lines.join('\n')).not.toMatch(/ROLLED BACK: the transaction did not commit/); }
    expect(run(0, log('COMMITTED_VERIFIED', 0), null).classification).toBe('OUTCOME_UNDETERMINED');
    expect(run(null, '', null).classification).toBe('OUTCOME_UNDETERMINED');            // killed / lost
    expect(run(7, 'no outcome line at all', state('BASELINE')).classification).toBe('OUTCOME_UNDETERMINED');
    expect(run(3, log('ROLLED_BACK', 2), state('OTHER')).classification).toBe('OUTCOME_UNDETERMINED');   // exit code and line disagree
    expect(run(1, log('MADE_UP', 1), state('BASELINE')).classification).toBe('OUTCOME_UNDETERMINED');
  });
  it('committed outcomes say so, never offer a retry or an automatic restore, and an unavailable probe on a failure is only a note', () => {
    for (const [o, c] of [['COMMITTED_VERIFICATION_FAILED', 3], ['COMMITTED_VERIFICATION_UNAVAILABLE', 4]] as const) {
      const r = run(c, log(o, c), state('OTHER')); expect(r.committed).toBe(true);
      const text = r.lines.join('\n'); expect(text).toMatch(/IS COMMITTED/); expect(text).toMatch(/never retries an apply/); expect(text).toMatch(/Owner decision|owner decision/i);
    }
    expect(run(3, log('COMMITTED_VERIFICATION_FAILED', 3), null).classification).toBe('COMMITTED_VERIFICATION_FAILED');
    expect(run(5, log('OUTCOME_UNDETERMINED', 5), state('OTHER')).committed).toBe('unknown');
  });
});

describe('manifest binding', () => {
  const files = { dump: 'd'.repeat(64), provenance: 'p'.repeat(64), 'target.json': 't'.repeat(64), 'backup.json': 'b'.repeat(64), 'restore-evidence.json': 'e'.repeat(64), 'plan.json': 'q'.repeat(64) };
  const m = (over: Partial<Manifest> = {}): Manifest => ({ format: 'afldb.gap029.stage-run.1', stage: 'S1', operation: STAGES.S1.operation, revision: REV, evidenceClass: GENUINE, profileName: 'production', profileSha256: 'x'.repeat(64),
    target, planDigest: DIGEST, planExpiresAt: '', backupCapturedAt: '', createdAt: '', captureDir: '/c', dumpName: 'd.dump', provenanceName: 'p.json', files, opsToolSha256: {}, ...over });
  const ctx = (sha: (p: string) => string | null) => ({ stage: 'S1' as StageId, revision: REV, profileSha256: 'x'.repeat(64), evidenceClass: GENUINE, sha });
  it('passes when every bound file is byte-identical', () => { expect(manifestProblems(m(), ctx((p) => (files as any)[p] ?? null))).toEqual([]); });
  it('refuses a changed, missing or unbound file, another revision, profile or class', () => {
    expect(manifestProblems(m(), ctx((p) => (p === 'backup.json' ? 'z'.repeat(64) : (files as any)[p]))).join()).toMatch(/backup.json differs/);
    expect(manifestProblems(m(), ctx((p) => (p === 'plan.json' ? null : (files as any)[p]))).join()).toMatch(/plan.json is missing/);
    const { dump: _d, ...noDump } = files; expect(manifestProblems(m({ files: noDump as any }), ctx((p) => (files as any)[p])).join()).toMatch(/does not bind dump/);
    expect(manifestProblems(m({ revision: 'c3'.repeat(20) }), ctx((p) => (files as any)[p])).join()).toMatch(/revision/);
    expect(manifestProblems(m({ profileSha256: 'y'.repeat(64) }), ctx((p) => (files as any)[p])).join()).toMatch(/profile differs/);
    expect(manifestProblems(m({ evidenceClass: 'SIMULATION' }), ctx((p) => (files as any)[p])).join()).toMatch(/evidence class/);
    expect(manifestProblems(null, ctx(() => null)).join()).toMatch(/missing or not/);
  });
  it('S2 must also bind its child', () => { expect(manifestProblems(m({ stage: 'S2', operation: STAGES.S2.operation }), { ...ctx((p) => (files as any)[p]), stage: 'S2' }).join()).toMatch(/child.json/); });
});

describe('assembled evidence basic check', () => {
  const body = JSON.stringify({ x: 1 });
  const ev = (over: any = {}) => ({ sha256: 'd'.repeat(64), restoreEvidenceSha256: 'e'.repeat(64), target, assembly: { format: 'afldb.gap029.restore-evidence-assembly.1', stage: 'S2', operation: STAGES.S2.operation, revision: REV, sealedBody: body, sealedBodySha256: h(body),
    inputs: { dumpSha256: 'd'.repeat(64), restoreEvidenceSha256: 'e'.repeat(64), childSha256: 'c'.repeat(64) } }, ...over });
  const ctx = { stage: 'S2' as StageId, revision: REV, dumpSha256: 'd'.repeat(64), restoreEvidenceSha256: 'e'.repeat(64), productionTarget: target, childSha256: 'c'.repeat(64) };
  it('accepts matching evidence and refuses mismatches', () => {
    expect(backupEvidenceBasicProblems(ev(), ctx)).toEqual([]);
    expect(backupEvidenceBasicProblems(ev({ sha256: '0'.repeat(64) }), ctx).join()).toMatch(/different dump/);
    expect(backupEvidenceBasicProblems(ev(), { ...ctx, revision: 'c3'.repeat(20) }).join()).toMatch(/revision/);
    expect(backupEvidenceBasicProblems(ev(), { ...ctx, stage: 'S1' }).join()).toMatch(/another stage/);
    expect(backupEvidenceBasicProblems(ev(), { ...ctx, childSha256: '0'.repeat(64) }).join()).toMatch(/child sha256/);
    expect(backupEvidenceBasicProblems(ev(), { ...ctx, productionTarget: { ...target, databaseOid: '1' } }).join()).toMatch(/target/);
    expect(backupEvidenceBasicProblems(ev({ assembly: { ...ev().assembly, sealedBodySha256: '0'.repeat(64) } }), ctx).join()).toMatch(/seal digest/);
    expect(backupEvidenceBasicProblems({}, ctx).join()).toMatch(/no assembly seal/);
  });
});

describe('wrapper script structure (static guarantees)', () => {
  const prodStage = read('tools/v2/gap029-ops/prod-stage.sh');
  const captureSh = read('tools/v2/gap029-ops/capture-prod-stage.sh');
  const restoreSh = read('tools/v2/gap029-ops/restore-assemble-host.sh');
  it('the production wrapper never restores, drops, retries or runs a mutating statement of its own', () => {
    expect(prodStage).not.toMatch(/pg_restore -|pg_restore --|DROP |DELETE |INSERT |UPDATE |TRUNCATE|ALTER |GRANT |rm -r|--no-verify/);
    expect(prodStage).not.toMatch(/\bretry\b.*while|until .*apply/);
    expect(prodStage).toMatch(/never retries/);
  });
  it('preflight pins actor 1 (enabled, enrolled, non-fixture Super Admin) and exactly one enabled Super Admin', () => {
    expect(prodStage).toContain('[ "$A_ID" = 1 ] && [ "$A_ROLE" = super_admin ] && [ "$A_EN" = true ] && [ "$A_ENR" = true ] && [ "$A_NF" = true ]');
    expect(prodStage).toContain('[ "$SUPERS" = 1 ] || stop');
  });
  it('the apply lock is taken exclusively BEFORE the detached run starts, and a second apply is refused', () => {
    const lock = prodStage.indexOf('set -o noclobber; echo "started'); const launch = prodStage.indexOf('setsid nohup bash "$HERE/prod-stage.sh" __apply');
    expect(lock).toBeGreaterThan(0); expect(launch).toBeGreaterThan(lock);
    expect(prodStage).toMatch(/\[ ! -e "\$RUNDIR\/apply.lock" \] \|\| stop "an apply was already started/);
  });
  it('the apply gates run before the lock: approval present, manifest, capture, approval check, conflicts', () => {
    const order = ['no owner approval', 'manifest verification failed', 'capture check failed', 'approval check failed', 'no_conflicts\n  stage_run_gate "$RUNDIR"\n  echo "app:', 'set -o noclobber'].map((s) => prodStage.indexOf(s, prodStage.indexOf('\napply)')));
    expect(order.every((i) => i > 0)).toBe(true); expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('capture and every later stage are ordered behind acceptance of the previous stage', () => {
    expect(prodStage).toMatch(/prev_stage\(\) \{ case "\$1" in S2\) echo S1;; S3\) echo S2;; S4\) echo S3;;/);
    expect(prodStage).toMatch(/has not been accepted/);
  });
  it('credentials are only parsed into the environment: no connection string is echoed, passed in argv or written', () => {
    for (const src of [prodStage, captureSh]) { expect(src).not.toMatch(/echo[^\n]*\$DSN/); expect(src).not.toMatch(/--dbname|postgres(ql)?:\/\/\$/); expect(src).not.toMatch(/set -x/); }
  });
  it('the capture script is read-only: no migration, service, timer, pruning, restore or privilege action', () => {
    expect(captureSh).not.toMatch(/systemctl (start|stop|restart|enable|disable|reload|mask|daemon)|DROP |INSERT |UPDATE |DELETE |GRANT |ALTER |pg_restore --|rm -/);
    expect(captureSh).toContain('default_transaction_read_only=on'); expect(captureSh).toContain('--format=custom');
    expect(captureSh).toContain('evidence_class'); expect(captureSh).toContain('capture_profile');
  });
  it('AFLDB-ISSUE-351: the ledger is checked exactly at every enforcement point, with no prefix test and no environment override', () => {
    expect(prodStage).toMatch(/need_checkout\(\) \{[^}]*ledger_tree\n\}/);
    expect(prodStage.slice(prodStage.indexOf('\nprep)'), prodStage.indexOf('\npreflight)'))).toContain('ledger_tree');
    expect(prodStage).toContain('[ "$V_LDIG" = "$EXPECT_LEDGER_NAMES_DIGEST" ]');
    expect(prodStage).toContain("string_agg(name, E'\\\\n' ORDER BY name COLLATE \\\"C\\\") || E'\\\\n'");
    expect(prodStage).toMatch(/\nledger\)[\s\S]*ledger-check --profile "\$PROFILE" --want "\$WANT"[\s\S]*LEDGER_OK/);
    expect(captureSh).toContain('[ "$L_NDIG" = "$EXPECT_LEDGER_NAMES_DIGEST" ]');
    expect(restoreSh).not.toMatch(/LEDGER_PREFIX=|\$\{LEDGER_PREFIX/);
    expect(restoreSh).toContain('cmp -s "$EVP/restore-ledger.tsv" "$CAPDIR/ledger-before.tsv"');
    expect(restoreSh).toContain('[ "$R_NDIG" = "$EXPECT_LEDGER_NAMES_DIGEST" ]');
    expect(restoreSh.indexOf('check-ledger-tree')).toBeGreaterThan(0);
    expect(restoreSh.indexOf('check-ledger-tree')).toBeLessThan(restoreSh.indexOf('restore.mjs'));
    for (const src of [prodStage, captureSh, restoreSh]) expect(src).not.toMatch(/-ge "\$EXPECT_LEDGER|-gt "\$EXPECT_LEDGER|EXPECT_LEDGER_[A-Z_]*:-/);
    // The simulation copies the pinned ledger keys; it never derives them from the simulated database.
    const simEnv = read('tools/v2/gap029-ops/sim/sim-env.mjs');
    expect(simEnv).toContain('LEDGER_KEYS.map((k) => `${k}="${pinned.values[k]}"`)');
    expect(simEnv).not.toMatch(/EXPECT_LEDGER_ROWS="\$\{ledger/);
  });
  it('the restore host script verifies the capture directory before restoring and only restores into the guarded disposable database', () => {
    expect(restoreSh.indexOf('check-capture')).toBeGreaterThan(0); expect(restoreSh.indexOf('check-capture')).toBeLessThan(restoreSh.indexOf('restore.mjs'));
    expect(restoreSh).toContain('create-db "$RDB"'); expect(restoreSh).toContain('_rst_test'); expect(restoreSh).not.toMatch(/pg_restore[^\n]*afldb_prod|--clean/);
  });
  it('the host CLI never prints a connection string and launches tools with file-path arguments only', () => {
    const cli = read('tools/v2/gap029-ops.ts');
    expect(cli).not.toMatch(/console\.log\([^)]*(DSN|PASSWORD)/); expect(cli).toMatch(/arguments are file paths only/);
  });
});
describe('review fixes', () => {
  const prodStage2 = read('tools/v2/gap029-ops/prod-stage.sh');
  const base = read('tools/v2/gap029-ops/profile.production.env');
  it('the evidence class is bound to the pinned production identity in both directions', () => {
    const sim = base.replace('PROFILE_NAME="production"', 'PROFILE_NAME="sim"').replace('EVIDENCE_CLASS="GENUINE_PRODUCTION"', 'EVIDENCE_CLASS="SIMULATION"');
    expect(parseProfile(sim).problems.join()).toMatch(/must be the GENUINE_PRODUCTION profile/);
    const forged = base.replace('EXPECT_SYSID="7674454702926115004"', 'EXPECT_SYSID="1"');
    expect(parseProfile(forged).problems.join()).toMatch(/must carry exactly the pinned production host/);
    const notProd = sim.replace('EXPECT_HOST="afldb-prod"', 'EXPECT_HOST="streamanator"').replace('EXPECT_SYSID="7674454702926115004"', 'EXPECT_SYSID="9"').replace('EXPECT_OID="66668"', 'EXPECT_OID="9"');
    expect(parseProfile(notProd).problems).toEqual([]);
  });
  it('approval times need an explicit zone', () => {
    const r = buildApproval('S1', plan('S1'), { digest: DIGEST, statement: STATEMENT('S1'), expiresAt: '2026-11-04T05:00:00', now: NOW2 });
    expect(r.problems.join()).toMatch(/explicit UTC/);
  });
  it('__apply refuses to run unless started by this run\'s apply phase, once', () => {
    expect(prodStage2).toContain('GAP029_APPLY_TOKEN="$RUN:$$"');
    expect(prodStage2).toContain('"${GAP029_APPLY_TOKEN:-}" = "$RUN:$LOCKPID"');
    expect(prodStage2).toMatch(/__apply is internal to the apply phase/);
    expect(prodStage2).toMatch(/this run already has an apply record/);
  });
  it('an unreadable outcome.json can never become exit 2 (ROLLED_BACK); a stage is applied once across runs and never after acceptance', () => {
    expect(prodStage2).toContain('echo 25');
    expect(prodStage2).toContain('not_accepted() {');
    for (const phase of ['plan)', 'approve)', 'apply)']) expect(prodStage2.slice(prodStage2.indexOf(`\n${phase}`), prodStage2.indexOf(`\n${phase}`) + 600)).toContain('not_accepted');
    expect(prodStage2).toContain('stage_run_gate "$RUNDIR"');
    expect(prodStage2).toMatch(/accept\)[\s\S]*manifest-verify/);
  });
  it('a simulation profile can never drive the production host', () => {
    expect(prodStage2).toContain('only the production profile may run on the production host');
    expect(read('tools/v2/gap029-ops/capture-prod-stage.sh')).toContain('only the production profile may run on the production host');
  });
});


// ISSUE-349: both clients must canonicalise timestamp rendering, including reconnects.
describe('I350 session time zone (AFLDB-ISSUE-350, ISSUE-349 class)', () => {
  it('pins both read-only and writer connections of the season-opening tool to UTC', () => {
    const source = read('tools/v2/issue350-season-open-production.ts');
    expect(source.match(/TimeZone: 'Etc\/UTC'/g)).toHaveLength(2);
    expect(source).toContain("connection: { default_transaction_read_only: true, TimeZone: 'Etc/UTC' }");
  });
  it('every wrapper stage allowlist admits I350 and the assembler registers it', () => {
    for (const f of ['prod-stage.sh', 'capture-prod-stage.sh', 'restore-assemble-host.sh']) expect(read(`tools/v2/gap029-ops/${f}`), f).toContain('I350');
    expect(read('tools/v2/gap029-assemble-restore-evidence.ts')).toContain("'I336', 'I350'");
  });
});

describe('I336 session time zone', () => {
  it('pins both read-only and writer connections to UTC', () => {
    const source = read('tools/v2/issue336-predraft-insert-production.ts');
    expect(source.match(/TimeZone: 'Etc\/UTC'/g)).toHaveLength(2);
    expect(source).toContain("connection: { default_transaction_read_only: true, TimeZone: 'Etc/UTC' }");
  });
});
