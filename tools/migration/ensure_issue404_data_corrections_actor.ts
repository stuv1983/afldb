/**
 * AFLDB-ISSUE-404 (owner decision 21 Dec 2026, Option 1) - create or verify the DISABLED,
 * attribution-only "AFLDB automated data corrections" actor on DEV, so the Hall of Fame and coach
 * data repairs have an `auth_users` row to attribute their `data_overrides`, `data_edits` and
 * `player_link_resolutions` writes to.
 *
 *     $env:AFLDB_OWNER_DATABASE_URL = '<owner DSN naming afldb_dev>'
 *     npm run db:issue404:ensure-corrections-actor -- --target afldb_dev
 *
 * This is the DEV/rehearsal sibling of `ensure_issue237_recovery_actor.ts`, which is deliberately
 * hard-wired to `afldb_test` and is NOT loosened. It reuses that tool's pure contract
 * (`attributionOnlyProblems`, the refusal class, the email rule) and the ISSUE-235 insert
 * (`insertAttributionOnlyActor`), so the account is byte-for-byte what those precedents create:
 * normalised email, explicit role, NULL password hash, NULL TOTP secret, `disabled_at` set at
 * creation, every other column at its schema default. It cannot sign in (login needs both factors
 * and `disabled_at IS NULL`, src/app/admin/login/actions.ts, src/lib/auth/session.ts).
 *
 * ROLE `super_admin`. The application's own writes need it: `data.awards.edit`,
 * `data.coaches.edit` and `data.dataEditor` are SUPER_ADMIN_ONLY (src/lib/auth/capabilities.ts),
 * so a lower role would record attribution that could not have made these writes.
 *
 * TARGET SAFETY. `--target` is mandatory and is checked three times: against an allowlist
 * (`afldb_dev`, or a disposable `afldb_i404_*_rehearsal` database; `afldb_prod` is refused by name),
 * against the database named in the DSN, and against the live `current_database()` inside the
 * transaction. The DSN comes only from `AFLDB_OWNER_DATABASE_URL`; no DSN or credential value is
 * ever read back or printed. The production packet is SQL only (`00-actor-PROD-apply.sql`), run by
 * the owner; this tool never connects to production.
 *
 * IDEMPOTENT, NEVER CORRECTIVE. An existing row with the same case-insensitive email passes only
 * if it is already exactly what this tool would create ("verified, unchanged", 0 writes). Anything
 * else (enabled, wrong role, a credential, a TOTP counter, a temporary-password flag, delegated
 * admin power, any session, or an open admin invite for the address) STOPs and nothing is written.
 */
import postgres, { type TransactionSql } from 'postgres';

import { databaseOf } from '../db/rebuild-test';
import { redact } from '../db/psql';
import { insertAttributionOnlyActor } from './rebuild_afl_api_adjudications';
import {
  RecoveryActorRefused,
  attributionOnlyProblems,
  normaliseRecoveryActorEmail,
  type AuthUserState,
} from './ensure_issue237_recovery_actor';

export const CORRECTIONS_ACTOR_EMAIL = 'system-data-corrections@afldb.com';
export const CORRECTIONS_ACTOR_ROLE = 'super_admin' as const;
export const CORRECTIONS_ACTOR_PURPOSE = 'AFLDB automated data corrections (attribution only; cannot sign in)';
export const CORRECTIONS_ACTOR_DSN_ENV = 'AFLDB_OWNER_DATABASE_URL';
export const CORRECTIONS_ACTOR_DEV_DATABASE = 'afldb_dev';
const REHEARSAL_DATABASE_RE = /^afldb_i404_[a-z0-9_]+_rehearsal$/;

export type CorrectionsActorArgs = { target: string; email: string; role: typeof CORRECTIONS_ACTOR_ROLE };

/** True only for the DEV database or a disposable rehearsal database. Production is never allowed. */
export function isAllowedCorrectionsTarget(database: string): boolean {
  return database === CORRECTIONS_ACTOR_DEV_DATABASE || REHEARSAL_DATABASE_RE.test(database);
}

export function assertCorrectionsTarget(database: string, label: string): void {
  if (!isAllowedCorrectionsTarget(database)) {
    throw new RecoveryActorRefused(
      `${label} is '${database}'; the only targets are '${CORRECTIONS_ACTOR_DEV_DATABASE}' or an afldb_i404_*_rehearsal database. `
      + 'Production is repaired only through the reviewed production packet.');
  }
}

/** `--target <db>` (required) and optionally `--email <addr>`; the role is fixed. */
export function parseCorrectionsActorArgs(argv: readonly string[]): CorrectionsActorArgs {
  const values: Partial<Record<'target' | 'email', string>> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const key = flag === '--target' ? 'target' : flag === '--email' ? 'email' : null;
    if (!key) throw new RecoveryActorRefused(`Unknown argument ${JSON.stringify(flag)}.`);
    if (values[key] !== undefined) throw new RecoveryActorRefused(`${flag} was given more than once.`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) throw new RecoveryActorRefused(`${flag} needs a value.`);
    values[key] = value;
    i += 1;
  }
  if (values.target === undefined) throw new RecoveryActorRefused('--target is required.');
  assertCorrectionsTarget(values.target, '--target');
  const email = normaliseRecoveryActorEmail(values.email ?? CORRECTIONS_ACTOR_EMAIL);
  return { target: values.target, email, role: CORRECTIONS_ACTOR_ROLE };
}

/** The DSN, from the environment only, and it must name the same database as `--target`. */
export function resolveCorrectionsActorDsn(env: Record<string, string | undefined>, target: string): string {
  const dsn = env[CORRECTIONS_ACTOR_DSN_ENV]?.trim();
  if (!dsn) throw new RecoveryActorRefused(`${CORRECTIONS_ACTOR_DSN_ENV} is not set.`);
  let named: string;
  try {
    named = databaseOf(dsn);
  } catch {
    throw new RecoveryActorRefused(`${CORRECTIONS_ACTOR_DSN_ENV} is not a valid connection URL.`);
  }
  assertCorrectionsTarget(named, `${CORRECTIONS_ACTOR_DSN_ENV}'s database`);
  if (named !== target) {
    throw new RecoveryActorRefused(`${CORRECTIONS_ACTOR_DSN_ENV} names '${named}' but --target is '${target}'.`);
  }
  return dsn;
}

export type CorrectionsActorOutcome = {
  action: 'CREATED' | 'VERIFIED_UNCHANGED';
  adminUserId: number;
  writes: number;
};

async function readActorState(tx: TransactionSql, email: string): Promise<AuthUserState[]> {
  return tx<AuthUserState[]>`
    SELECT u.id,
           u.email,
           u.role,
           u.disabled_at IS NOT NULL AS disabled,
           u.password_hash IS NOT NULL AS "hasPassword",
           u.totp_secret IS NOT NULL AS "hasTotp",
           u.totp_last_step IS NOT NULL AS "hasTotpLastStep",
           u.must_change_password AS "mustChangePassword",
           u.password_changed_at IS NOT NULL AS "hasPasswordChangedAt",
           u.can_manage_admins AS "canManageAdmins",
           (SELECT count(*)::int FROM auth_sessions s WHERE s.user_id = u.id) AS sessions
      FROM auth_users u
     WHERE lower(u.email) = ${email}
     ORDER BY u.id
  `;
}

/** The whole contract inside the caller's transaction; any refusal throws so the caller rolls back. */
export async function ensureCorrectionsActor(
  tx: TransactionSql, want: CorrectionsActorArgs,
): Promise<CorrectionsActorOutcome> {
  const [proof] = await tx<{ database: string; canInsert: boolean }[]>`
    SELECT current_database() AS database,
           has_table_privilege('auth_users', 'INSERT') AS "canInsert"
  `;
  assertCorrectionsTarget(proof.database, 'the live current_database()');
  if (proof.database !== want.target) {
    throw new RecoveryActorRefused(`The live current_database() is '${proof.database}' but --target is '${want.target}'.`);
  }

  const [{ openInvites }] = await tx<{ openInvites: number }[]>`
    SELECT count(*)::int AS "openInvites"
      FROM admin_invites
     WHERE lower(email) = ${want.email}
       AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()
  `;
  if (openInvites !== 0) {
    throw new RecoveryActorRefused(
      `STOP: ${openInvites} open admin invite(s) exist for ${want.email}; accepting one would make the actor sign-in capable. Nothing was written.`);
  }

  const existing = await readActorState(tx, want.email);
  if (existing.length > 1) {
    throw new RecoveryActorRefused(
      `STOP: ${existing.length} auth_users rows match ${want.email} case-insensitively. Nothing was written.`);
  }
  if (existing.length === 1) {
    const problems = attributionOnlyProblems(existing[0], want);
    if (problems.length > 0) {
      throw new RecoveryActorRefused(
        `STOP: auth_users ${existing[0].id} already holds ${want.email} but is not a suitable attribution-only `
        + `actor: ${problems.join('; ')}. It was NOT modified; nothing was written.`);
    }
    return { action: 'VERIFIED_UNCHANGED', adminUserId: existing[0].id, writes: 0 };
  }

  if (!proof.canInsert) {
    throw new RecoveryActorRefused(
      `The connected role cannot INSERT into auth_users; ${CORRECTIONS_ACTOR_DSN_ENV} must be the owner DSN.`);
  }
  const id = await insertAttributionOnlyActor(tx, { email: want.email, role: want.role });

  const readback = await readActorState(tx, want.email);
  if (readback.length !== 1 || readback[0].id !== id) {
    throw new RecoveryActorRefused(
      `Readback after INSERT found ${readback.length} row(s) for ${want.email}, not exactly auth_users ${id}. Rolled back.`);
  }
  const problems = attributionOnlyProblems(readback[0], want);
  if (problems.length > 0) {
    throw new RecoveryActorRefused(
      `Readback of the new auth_users ${id} does not meet the attribution-only contract: ${problems.join('; ')}. Rolled back.`);
  }
  return { action: 'CREATED', adminUserId: id, writes: 1 };
}

export function formatCorrectionsActorReport(want: CorrectionsActorArgs, outcome: CorrectionsActorOutcome): string {
  const pad = (label: string) => label.padEnd(16);
  return [
    'AFLDB ISSUE-404 data-corrections attribution actor',
    '',
    `${pad('target database')}: ${want.target}`,
    `${pad('purpose')}: ${CORRECTIONS_ACTOR_PURPOSE}`,
    `${pad('email')}: ${want.email}`,
    `${pad('role')}: ${want.role}`,
    `${pad('enabled')}: no`,
    `${pad('password')}: absent`,
    `${pad('totp')}: absent`,
    '',
    `${pad('action')}: ${outcome.action === 'VERIFIED_UNCHANGED' ? 'verified, unchanged' : 'CREATED'}`,
    `${pad('admin_user_id')}: ${outcome.adminUserId}`,
    `${pad('writes')}: ${outcome.writes}`,
    `${pad('transaction')}: ${outcome.writes === 0 ? 'COMMITTED (no writes)' : 'COMMITTED'}`,
    'PASS',
  ].join('\n');
}

/** Everything up to the report; `connect` is injected so the whole path is testable DB-free. */
export async function runEnsureCorrectionsActor(input: {
  argv: readonly string[];
  env: Record<string, string | undefined>;
  connect: (dsn: string) => { begin: <T>(fn: (tx: TransactionSql) => Promise<T>) => Promise<T>; end: () => Promise<void> };
}): Promise<string> {
  // Every argv/env refusal happens BEFORE any connection is opened.
  const want = parseCorrectionsActorArgs(input.argv);
  const dsn = resolveCorrectionsActorDsn(input.env, want.target);
  const sql = input.connect(dsn);
  try {
    const outcome = await sql.begin((tx) => ensureCorrectionsActor(tx, want));
    return formatCorrectionsActorReport(want, outcome);
  } finally {
    await sql.end();
  }
}

if (process.argv[1] && /ensure_issue404_data_corrections_actor\.ts$/.test(process.argv[1])) {
  runEnsureCorrectionsActor({
    argv: process.argv.slice(2),
    env: process.env,
    connect: (dsn) => {
      const sql = postgres(dsn, {
        max: 1, onnotice: () => {}, connection: { application_name: 'afldb-issue404-corrections-actor' },
      });
      return {
        begin: <T>(fn: (tx: TransactionSql) => Promise<T>) => sql.begin(fn) as Promise<T>,
        end: () => sql.end(),
      };
    },
  })
    .then((report) => {
      console.log(report);
      process.exit(0);
    })
    .catch((error) => {
      console.error(`    REFUSED: ${redact((error as Error).message)}`);
      console.error('    FAIL (transaction ROLLED BACK or never opened; nothing written)');
      process.exit(1);
    });
}
