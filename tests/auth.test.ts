import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The audit suite at the foot of this file, and the requireCapability
// suite (AFLDB-ISSUE-158), exercise the real src/lib/auth/session.ts, which
// binds the auth pool, reads request headers and redirects through
// next/navigation. All three are replaced here so the writer and the guard
// can be observed without a database and without a Next.js request scope;
// nothing else in this file touches those modules.
type CapturedQuery = { strings: string[]; values: unknown[] };

/**
 * What postgres.js's own `sql.json()` returns: the raw value tagged with the
 * jsonb OID, so the driver encodes it exactly once at Bind time. Both fake
 * handles below expose it, because a jsonb column bound any other way is the
 * AFLDB-ISSUE-119 double-encoding defect.
 */
const jsonParameter = vi.hoisted(() => (
  (value: unknown) => ({ type: 3802, value }) as unknown as import('postgres').Parameter
));

const poolQueries = vi.hoisted(() => [] as CapturedQuery[]);
/**
 * The auth_sessions JOIN auth_users row getAdminUser() should find, if any.
 * Left null, every statement returns no rows, as it always did.
 */
const sessionRow = vi.hoisted(() => ({
  row: null as null | {
    id: number; email: string; role: 'contributor' | 'admin' | 'super_admin';
    canManageAdmins: boolean; mustChangePassword: boolean;
  },
}));
/**
 * The admin_invites row loadLiveInvite() (src/app/admin/invite/[token]/
 * actions.ts) should find, if any -- AFLDB-ISSUE-186 Phase A's
 * confirmEnrolment/beginEnrolment contributor-invite-refusal tests below.
 */
const inviteRow = vi.hoisted(() => ({
  row: null as null | {
    id: number; email: string; role: 'contributor' | 'admin' | 'super_admin';
    canManageAdmins: boolean; pendingTotpSecret: string | null;
    // AFLDB-ISSUE-270: the issuer, and the staged hash confirmEnrolment's
    // second admin_invites read returns (this one row answers both reads).
    invitedBy?: number; pendingPasswordHash?: string | null;
  },
}));
/**
 * The dedicated connection confirmEnrolment opens with the raw `postgres`
 * package for its transaction (AFLDB-ISSUE-270). Every statement the
 * redemption issues is captured; `locked` answers the issuer/target
 * `FOR UPDATE` read, `upsertReturns` the guarded `INSERT ... ON CONFLICT`
 * (empty = the conflict WHERE refused the row), `reread` the role read that
 * follows such a refusal. What the database would DO with that WHERE is not
 * provable here -- tests/integration/admin-lifecycle.test.ts proves it.
 * `failOn`, when set, makes the first statement containing that fragment
 * reject with `failWith` (a database failure mid-transaction).
 * `connectionOptions` records the options each connection was opened with.
 */
type LockedAccountRow = {
  id: number; email: string; role: 'contributor' | 'admin' | 'super_admin';
  canManageAdmins: boolean; disabledAt: Date | null;
};
const redemptionDb = vi.hoisted(() => {
  const state = {
    queries: [] as CapturedQuery[],
    locked: [] as LockedAccountRow[],
    upsertReturns: [{ id: 77 }] as { id: number }[],
    reread: [] as { role: string }[],
    /** The invite was revoked or used after it was read. */
    inviteClosed: false,
    connections: 0,
    connectionOptions: [] as unknown[],
    failOn: null as string | null,
    failWith: null as unknown,
    reset() {
      state.queries.length = 0;
      state.locked = [];
      state.upsertReturns = [{ id: 77 }];
      state.reread = [];
      state.inviteClosed = false;
      state.connections = 0;
      state.connectionOptions.length = 0;
      state.failOn = null;
      state.failWith = null;
    },
  };
  return state;
});
vi.mock('postgres', () => ({
  default: (_dsn: string, options?: unknown) => {
    redemptionDb.connections += 1;
    redemptionDb.connectionOptions.push(options);
    const tx = (strings: TemplateStringsArray, ...values: unknown[]) => {
      redemptionDb.queries.push({ strings: [...strings], values });
      const text = strings.join('?');
      if (redemptionDb.failOn && text.includes(redemptionDb.failOn)) return Promise.reject(redemptionDb.failWith);
      if (text.includes('FOR UPDATE')) return Promise.resolve(redemptionDb.locked);
      if (text.includes('INSERT INTO auth_users')) return Promise.resolve(redemptionDb.upsertReturns);
      if (text.includes('SELECT role FROM auth_users')) return Promise.resolve(redemptionDb.reread);
      // Spending the invite answers with its row while it is still open (AFLDB-ISSUE-452).
      if (text.includes('UPDATE admin_invites')) return Promise.resolve(redemptionDb.inviteClosed ? [] : [{ id: values[0] }]);
      return Promise.resolve([]);
    };
    return {
      begin: async (body: (sql: typeof tx) => unknown) => body(tx),
      end: async () => undefined,
    };
  },
}));
vi.mock('@/db/authClient', () => {
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    poolQueries.push({ strings: [...strings], values });
    if (sessionRow.row && strings.join('').includes('FROM auth_sessions s')) {
      return Promise.resolve([sessionRow.row]);
    }
    if (inviteRow.row && strings.join('').includes('FROM admin_invites')) {
      return Promise.resolve([inviteRow.row]);
    }
    return Promise.resolve([]);
  };
  sql.json = jsonParameter;
  return { authSql: sql };
});

const requestHeaders = vi.hoisted(() => ({
  forwardedFor: null as string | null,
  outsideRequestScope: false,
}));
/** The signed admin cookie a test wants getAdminUser() to read, if any. */
const requestCookie = vi.hoisted(() => ({
  admin: null as string | null,
  /** Cookies the code under test set through `cookies().set`, in order. */
  written: [] as { name: string; value: string }[],
}));
vi.mock('next/headers', () => ({
  headers: async () => {
    // What next/headers actually does outside a request scope, which is
    // the case requestIp() exists to absorb.
    if (requestHeaders.outsideRequestScope) throw new Error('called outside a request scope');
    return { get: (name: string) => (name === 'x-forwarded-for' ? requestHeaders.forwardedFor : null) };
  },
  cookies: async () => ({
    get: () => (requestCookie.admin === null ? undefined : { value: requestCookie.admin }),
    delete: () => undefined,
    set: (name: string, value: string) => { requestCookie.written.push({ name, value }); },
  }),
}));
// What Next's redirect() does: throw. The message carries the target so a
// test can tell /admin/upload from /admin from /admin/login.
vi.mock('next/navigation', () => ({
  redirect: (to: string): never => { throw new Error(`NEXT_REDIRECT ${to}`); },
  // requireAudience (AFLDB-ISSUE-345) answers an under-ranked session with a 404.
  notFound: (): never => { throw new Error('NEXT_NOT_FOUND'); },
}));

import type postgres from 'postgres';

import { createInvite } from '@/app/admin/admins/invite-actions';
import { beginEnrolment, confirmEnrolment } from '@/app/admin/invite/[token]/actions';
import { metadata as invitePageMetadata } from '@/app/admin/invite/[token]/page';
import {
  INVITE_REDEMPTION_STATEMENT_TIMEOUT_MS,
  type InviteRedemptionRefusal,
  issuerAuthorityRefusal,
  issuerMayResetAdministrators,
  overwritableRoles,
  overwriteRefusal,
} from '@/db/queries/admin-invites';
import { adminNavFor, isCurrentAdminPath, type AdminNavViewer } from '@/app/admin/nav-model';
import {
  LIFECYCLE_ACTIONS,
  LIFECYCLE_AUDIT_ACTION,
  canActOnLifecycle,
  isActive,
  isViableSuperAdmin,
  lifecycleEligibility,
  lifecycleMessage,
  lifecycleTransition,
  normaliseLifecycleReason,
  type LifecycleAccountState,
} from '@/lib/auth/admin-lifecycle';
import { hasCapability, type Capability, type CapabilityViewer } from '@/lib/auth/capabilities';
import { requireAudience } from '@/lib/auth/audience';
import { audit, auditInTransaction, getAdminUser, requireCapability } from '@/lib/auth/session';
import {
  MIN_PASSWORD_LENGTH,
  generateTemporaryPassword,
  generateTotpSecret,
  hashPassword,
  sha256Hex,
  verifyPassword,
  verifyTotp,
  verifyTotpStep,
} from '@/lib/auth/crypto';
import { BACKSPACE, DELETE, applyEditing, takeLine } from '@/lib/auth/line-input';
import { signClaim, verifyClaim, type AccessClaim } from '@/lib/auth/tokens';
import { CsvError, parseCsv, toObjects } from '@/lib/ingest/csv';

import { totpCode } from './admin-nav/totp';

describe('password hashing', () => {
  it('round-trips and rejects a wrong password', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(hash.startsWith('scrypt$32768$8$1$')).toBe(true);
    expect(await verifyPassword('correct horse battery staple', hash)).toBe(true);
    expect(await verifyPassword('correct horse battery stapl', hash)).toBe(false);
  });

  it('rejects malformed stored hashes rather than throwing', async () => {
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$bad')).toBe(false);
  });
});

describe('temporary passwords', () => {
  it('is long enough to be accepted by the form it will be typed into', () => {
    // The change-password form applies MIN_PASSWORD_LENGTH, and so does the
    // invite flow. A generated password shorter than that would be a
    // credential the application refuses to let anyone re-enter.
    const password = generateTemporaryPassword();
    expect(password.length).toBeGreaterThanOrEqual(MIN_PASSWORD_LENGTH);
    expect(password).toMatch(/^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);
  });

  it('omits the characters nobody can tell apart when reading one out', () => {
    // These are dictated over a phone as often as they are copied, and
    // `I/l/1` or `O/0` costs a support conversation rather than security.
    const sample = Array.from({ length: 200 }, generateTemporaryPassword).join('');
    expect(sample).not.toMatch(/[IlO01o]/);
  });

  it('does not repeat itself', () => {
    const issued = new Set(Array.from({ length: 200 }, generateTemporaryPassword));
    expect(issued.size).toBe(200);
  });
});

describe('TOTP (RFC 6238 SHA-1 test vectors, truncated to 6 digits)', () => {
  const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // "12345678901234567890"

  it.each([
    [59_000, '287082'],
    [1_111_111_109_000, '081804'],
    [1_234_567_890_000, '005924'],
    [2_000_000_000_000, '279037'],
  ])('at t=%dms the code is %s', (now, code) => {
    expect(verifyTotp(SECRET, code, now)).toBe(true);
  });

  it('accepts one step of clock drift and no more', () => {
    // 287082 is the code for step floor(59/30)=1 (t 30–59s).
    expect(verifyTotp(SECRET, '287082', 89_000)).toBe(true);   // next step
    expect(verifyTotp(SECRET, '287082', 121_000)).toBe(false); // two steps on
  });

  it('rejects junk', () => {
    expect(verifyTotp(SECRET, 'abcdef', 59_000)).toBe(false);
    expect(verifyTotp(SECRET, '28708', 59_000)).toBe(false);
  });

  it('reports which step a code matched, so a code can be spent once', () => {
    // The login path stores this and requires the next code to come from
    // a strictly later step (RFC 6238 §5.2). Without the step number
    // there is nothing to compare against and a captured code stays
    // valid for the whole ±1 window.
    expect(verifyTotpStep(SECRET, '287082', 59_000)).toBe(1);
    // The same code one step later is still accepted as drift — and
    // still reports step 1, so the replay check sees it is not newer.
    expect(verifyTotpStep(SECRET, '287082', 89_000)).toBe(1);
    expect(verifyTotpStep(SECRET, 'abcdef', 59_000)).toBeNull();
  });

  it('generates 32-character base32 secrets', () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(generateTotpSecret()).not.toBe(secret);
  });
});

describe('signed access claims', () => {
  const SECRET = 's'.repeat(48);
  const claim = (over: Partial<AccessClaim> = {}): AccessClaim => ({
    v: 1, kind: 'beta', sub: 'code:1',
    exp: Math.floor(Date.now() / 1000) + 600, epoch: 1, ...over,
  });

  it('round-trips a valid claim', async () => {
    const token = await signClaim(claim(), SECRET);
    const verified = await verifyClaim(token, SECRET, { kind: 'beta', minEpoch: 1 });
    expect(verified?.sub).toBe('code:1');
  });

  it('rejects a tampered payload', async () => {
    const token = await signClaim(claim(), SECRET);
    const [payload, mac] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({ ...claim(), sub: 'code:999' }),
    ).toString('base64url');
    expect(await verifyClaim(`${forged}.${mac}`, SECRET, { kind: 'beta' })).toBeNull();
    expect(await verifyClaim(`${payload}.AAAA`, SECRET, { kind: 'beta' })).toBeNull();
  });

  it('rejects the wrong kind, an old epoch, an expiry in the past and the wrong secret', async () => {
    expect(await verifyClaim(await signClaim(claim(), SECRET), SECRET, { kind: 'admin' })).toBeNull();
    expect(await verifyClaim(
      await signClaim(claim({ epoch: 1 }), SECRET), SECRET, { kind: 'beta', minEpoch: 2 },
    )).toBeNull();
    expect(await verifyClaim(
      await signClaim(claim({ exp: Math.floor(Date.now() / 1000) - 10 }), SECRET),
      SECRET, { kind: 'beta' },
    )).toBeNull();
    expect(await verifyClaim(await signClaim(claim(), SECRET), 'x'.repeat(48), { kind: 'beta' }))
      .toBeNull();
  });
});

describe('sha256Hex', () => {
  it('matches a known digest', () => {
    expect(sha256Hex('abc'))
      .toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('hidden-prompt line input', () => {
  it('returns null until a complete line arrives', () => {
    expect(takeLine('partial')).toBeNull();
    expect(takeLine('')).toBeNull();
  });

  it('splits one line and keeps the remainder for the next prompt', () => {
    // The bug this guards: a paste delivers the password AND its
    // confirmation in a single chunk. Dropping `rest` left the confirm
    // prompt waiting forever for input that had already arrived.
    expect(takeLine('first\nsecond\n')).toEqual({ line: 'first', rest: 'second\n' });
    expect(takeLine('second\n')).toEqual({ line: 'second', rest: '' });
  });

  it('treats CRLF as one terminator, not an empty second line', () => {
    expect(takeLine('first\r\nsecond\r\n')).toEqual({ line: 'first', rest: 'second\r\n' });
    expect(takeLine('only\r')).toEqual({ line: 'only', rest: '' });
  });

  it('applies backspace and delete, and drops stray control codes', () => {
    const bs = String.fromCharCode(BACKSPACE);
    const del = String.fromCharCode(DELETE);
    // Typed "passwrd", noticed the typo, erased "rd", typed "ord".
    expect(applyEditing(`passwrd${del}${del}ord`)).toBe('password');
    expect(applyEditing(`abc${bs}`)).toBe('ab');
    expect(applyEditing(`${bs}${bs}abc`)).toBe('abc');   // nothing to erase
    expect(applyEditing('tab\there')).toBe('tabhere');   // 0x09 dropped
  });

  it('preserves spaces and punctuation in a password', () => {
    expect(applyEditing('a long P@ss w0rd!')).toBe('a long P@ss w0rd!');
  });
});

describe('CSV parsing', () => {
  it('parses quoted fields, escaped quotes, CRLF and a BOM', () => {
    const table = parseCsv('﻿name,note\r\n"O\'\'Brien, Jack","said ""hello"""\r\nplain,\r\n');
    expect(table.header).toEqual(['name', 'note']);
    expect(table.rows).toEqual([
      ["O''Brien, Jack", 'said "hello"'],
      ['plain', ''],
    ]);
    expect(toObjects(table)).toEqual([
      { name: "O''Brien, Jack", note: 'said "hello"' },
      { name: 'plain', note: null },
    ]);
  });

  it('rejects ragged rows with the offending line number', () => {
    expect(() => parseCsv('a,b\n1,2\n1,2,3\n')).toThrowError(CsvError);
    try {
      parseCsv('a,b\n1,2\n1,2,3\n');
    } catch (error) {
      expect((error as CsvError).line).toBe(3);
    }
  });

  it('rejects an unterminated quote and an empty file', () => {
    expect(() => parseCsv('a,b\n"unclosed,2\n')).toThrowError(/unterminated/);
    expect(() => parseCsv('')).toThrowError(/empty/);
  });
});

/**
 * The Admin Centre capability policy (AFLDB-ISSUE-155 Phase A):
 * src/lib/auth/capabilities.ts, and the nav grouping in
 * src/app/admin/nav-model.ts that is built from it. Both are pure and
 * request-scope-free, like the other modules tested above.
 */
describe('capability policy', () => {
  const viewer = (role: CapabilityViewer['role'], canManageAdmins = false): CapabilityViewer => (
    { role, canManageAdmins }
  );

  const SUPER_ADMIN_ONLY: Capability[] = [
    'data.playerLinks', 'data.dataEditor', 'acquisition.currentSeason',
    'site.content', 'site.settings', 'operations.queryBuilder',
    'operations.dbHealth', 'operations.appHealth', 'operations.nlTelemetry',
    'people.admins.lifecycle', 'data.brownlow.finalise',
  ];

  it('opens legacy intake to every staff role, including a contributor', () => {
    for (const role of ['contributor', 'admin', 'super_admin'] as const) {
      expect(hasCapability(viewer(role), 'acquisition.legacyIntake')).toBe(true);
    }
  });

  it('opens the operations centre to an admin and a super admin, never to a contributor (AFLDB V2 Stage 5, plan D9)', () => {
    // READ-ONLY: its mutations keep their own capabilities (data.awards.edit is super-admin only).
    expect(hasCapability(viewer('contributor'), 'operations.centre.read')).toBe(false);
    expect(hasCapability(viewer('contributor', true), 'operations.centre.read')).toBe(false);
    expect(hasCapability(viewer('admin'), 'operations.centre.read')).toBe(true);
    expect(hasCapability(viewer('admin', true), 'operations.centre.read')).toBe(true);
    expect(hasCapability(viewer('super_admin'), 'operations.centre.read')).toBe(true);
    expect(hasCapability(viewer('admin'), 'data.awards.edit'), 'reading the centre grants no edit').toBe(false);
  });

  it('reserves the super-admin-only capabilities from a contributor and a plain admin', () => {
    for (const capability of SUPER_ADMIN_ONLY) {
      expect(hasCapability(viewer('contributor'), capability)).toBe(false);
      expect(hasCapability(viewer('admin'), capability)).toBe(false);
      expect(hasCapability(viewer('super_admin'), capability)).toBe(true);
    }
  });

  it('opens beta access and the admin list to any admin, but not a contributor', () => {
    for (const capability of ['people.betaAccess', 'people.admins.read'] as const) {
      expect(hasCapability(viewer('contributor'), capability)).toBe(false);
      expect(hasCapability(viewer('admin'), capability)).toBe(true);
      expect(hasCapability(viewer('super_admin'), capability)).toBe(true);
    }
  });

  it('never delegates admin management to a contributor, flag or no flag (AFLDB-ISSUE-158)', () => {
    // requireAdminManager() bounced a contributor at requireAdmin() before
    // it ever read can_manage_admins. Now that the capability is the guard
    // for invites and temporary passwords it must draw the same line, or
    // the migration would have loosened it.
    expect(hasCapability(viewer('contributor', false), 'people.admins.manage')).toBe(false);
    expect(hasCapability(viewer('contributor', true), 'people.admins.manage')).toBe(false);
  });

  it('delegates admin management to a plain admin only when can_manage_admins is set', () => {
    // Mirrors hasAdminManagementAccess() in session.ts exactly: this is the
    // one capability a role list alone cannot express.
    expect(hasCapability(viewer('admin', false), 'people.admins.manage')).toBe(false);
    expect(hasCapability(viewer('admin', true), 'people.admins.manage')).toBe(true);
    expect(hasCapability(viewer('super_admin', false), 'people.admins.manage')).toBe(true);
  });

  it('does not let the admin-management delegation reach the account lifecycle', () => {
    // The whole point of the Phase B split: can_manage_admins keeps its
    // invite and password-reset reach and gains no promote, demote,
    // deactivate or reactivate power (§26.3). If this ever passes for a
    // delegated admin, the delegation has become a second super admin.
    expect(hasCapability(viewer('admin', true), 'people.admins.lifecycle')).toBe(false);
    expect(hasCapability(viewer('admin', true), 'people.admins.manage')).toBe(true);
    expect(hasCapability(viewer('super_admin', false), 'people.admins.lifecycle')).toBe(true);
  });

  it('splits Brownlow drafting from finalisation (§27.8)', () => {
    // Decision 1 of §25, adopted as Option A: an Admin may read and draft --
    // work that reaches no public query -- but only a Super Admin may
    // finalise, correct, void or publish, which is the moment a vote becomes
    // a public statistical fact.
    for (const capability of ['data.brownlow.read', 'data.brownlow.draft'] as const) {
      expect(hasCapability(viewer('contributor'), capability)).toBe(false);
      expect(hasCapability(viewer('admin'), capability)).toBe(true);
      expect(hasCapability(viewer('super_admin'), capability)).toBe(true);
    }
    expect(hasCapability(viewer('admin'), 'data.brownlow.finalise')).toBe(false);
    expect(hasCapability(viewer('super_admin'), 'data.brownlow.finalise')).toBe(true);
  });

  it('does not let the admin-management delegation reach Brownlow finalisation', () => {
    // can_manage_admins is a people delegation; it must not become a data one.
    expect(hasCapability(viewer('admin', true), 'data.brownlow.finalise')).toBe(false);
    expect(hasCapability(viewer('admin', true), 'data.brownlow.draft')).toBe(true);
  });

  it('opens special-record reading to any admin and never to a contributor (AFLDB-ISSUE-167 D-4)', () => {
    // D-4 (2026-09-13): data.specialRecords.read is ADMIN_AND_UP because the
    // underlying facts are already public -- /records/first-kick-goal and
    // /records/after-the-siren are public pages -- and operations.audit.read
    // already gives an Admin the full data_edits trail. Reading a special
    // record's provenance, lifecycle state and void reason widens no boundary
    // that exists today.
    expect(hasCapability(viewer('contributor'), 'data.specialRecords.read')).toBe(false);
    expect(hasCapability(viewer('contributor', true), 'data.specialRecords.read')).toBe(false);
    expect(hasCapability(viewer('admin'), 'data.specialRecords.read')).toBe(true);
    expect(hasCapability(viewer('super_admin'), 'data.specialRecords.read')).toBe(true);
  });

  it('keeps every special-record WRITE to a super admin (AFLDB-ISSUE-167 D-4, Stage 6)', () => {
    // D-4's second half, declared at Stage 6 beside its first guarded mutation
    // (§9.1). Create, correct, suppress, reinstate and replace are ALL writes
    // under this one capability -- there is deliberately no separate
    // `.suppress`, because both halves would be SUPER_ADMIN_ONLY and splitting
    // them would separate nothing.
    //
    // The final role matrix D-4 approved, entire:
    //     Contributor  read no   edit no
    //     Admin        read yes  edit no
    //     Super Admin  read yes  edit yes
    expect(DECLARED_CAPABILITIES).toContain('data.specialRecords.edit');
    expect(hasCapability(viewer('contributor'), 'data.specialRecords.edit')).toBe(false);
    expect(hasCapability(viewer('contributor', true), 'data.specialRecords.edit')).toBe(false);
    expect(hasCapability(viewer('admin'), 'data.specialRecords.edit')).toBe(false);
    // can_manage_admins delegates people.admins.manage and nothing else: an
    // Admin carrying it is still an Admin here.
    expect(hasCapability(viewer('admin', true), 'data.specialRecords.edit')).toBe(false);
    expect(hasCapability(viewer('super_admin'), 'data.specialRecords.edit')).toBe(true);
  });

  it('guards every special-record Server Action and the revalidate route with .edit', () => {
    // Nav and button hiding are furniture. The boundary is the server-side
    // call, and a direct POST by an Admin or a Contributor reaches this line
    // either way -- so the assertion is about the ACTION source, not the page.
    const actions = boundary('src/app/admin/records/actions.ts');
    expect(actions, 'the Stage 6 special-record Server Actions module').toBeDefined();
    const enforced = enforcedCapabilities(actions!.source);
    expect(enforced.length).toBeGreaterThanOrEqual(10);
    expect([...new Set(enforced)]).toEqual(['data.specialRecords.edit']);

    // Every exported action, not merely the first one found.
    const exported = topLevelAsyncFunctions(actions!.source).filter((fn) => fn.exported);
    expect(exported.length).toBeGreaterThanOrEqual(10);
    for (const fn of exported) {
      expect(firstGuard(fn, new Map(topLevelAsyncFunctions(actions!.source).map((f) => [f.name, f]))),
        `${fn.name} must assert the capability before it awaits anything else`)
        .toBe('requireCapability');
    }

    // The bounded revalidation route finishes a mutation, so only a viewer who
    // could have made one may reach it (the ISSUE-165 §5.6 precedent).
    const route = boundary('src/app/admin/records/revalidate/route.ts');
    expect(route, 'the Stage 6 bounded revalidation route').toBeDefined();
    expect(enforcedCapabilities(route!.source)).toEqual(['data.specialRecords.edit']);
  });

  it('never calls revalidatePath() inside a special-record Server Action (R-7)', () => {
    // revalidatePath() inside a Server Action hangs the Next 15.5 client
    // (AFLDB-ISSUE-156 §7 R-7). The action returns the paths; the browser posts
    // them to the allowlisted route AFTER the action has resolved.
    const actions = boundary('src/app/admin/records/actions.ts');
    expect(actions).toBeDefined();
    // A CALL, not a mention: the module's own header explains the rule in
    // prose, and prose must not be what this test is reading.
    expect(actions!.source).not.toMatch(/\brevalidatePath\s*\(/);
    expect(actions!.source).not.toContain('next/cache');

    // The one place the call is allowed: the capability-gated allowlisted route.
    const route = boundary('src/app/admin/records/revalidate/route.ts');
    expect(route!.source).toContain('applyRevalidateRequest');
  });

  it('opens the audit trail to any admin and never to a contributor (AFLDB-ISSUE-157)', () => {
    // ISSUE-156 §2: read-only inspection of auth_audit_log and data_edits is
    // Admin-and-up. A contributor reaches one route (upload) and this is not
    // it; nothing about the viewer is delegated by can_manage_admins either
    // way, because the plain role list already includes every admin.
    expect(hasCapability(viewer('contributor'), 'operations.audit.read')).toBe(false);
    expect(hasCapability(viewer('contributor', true), 'operations.audit.read')).toBe(false);
    expect(hasCapability(viewer('admin'), 'operations.audit.read')).toBe(true);
    expect(hasCapability(viewer('super_admin'), 'operations.audit.read')).toBe(true);
  });
});

/**
 * The account lifecycle policy (AFLDB-ISSUE-155 Phase B §26.5, §26.6,
 * §26.10): src/lib/auth/admin-lifecycle.ts, the one module the controls,
 * the transaction and these tests all read the rules from.
 */
describe('admin lifecycle policy', () => {
  const account = (over: Partial<LifecycleAccountState> = {}): LifecycleAccountState => ({
    id: 1,
    role: 'super_admin',
    disabledAt: null,
    hasPassword: true,
    hasTotp: true,
    canManageAdmins: false,
    ...over,
  });

  const superAdmin = account({ id: 1 });
  const otherSuperAdmin = account({ id: 2 });
  const plainAdmin = account({ id: 3, role: 'admin' });
  const contributor = account({ id: 4, role: 'contributor' });

  describe('viability', () => {
    it('counts an enabled, fully enrolled super admin, temporary password or not', () => {
      expect(isViableSuperAdmin(otherSuperAdmin)).toBe(true);
      // must_change_password is not part of the predicate on purpose: the
      // holder can sign in and replace it, so the site is not stranded.
      expect(isViableSuperAdmin(account({ id: 5 }))).toBe(true);
    });

    it('never counts a disabled, half-enrolled or lower-ranked account', () => {
      expect(isViableSuperAdmin(account({ disabledAt: new Date('2026-09-01') }))).toBe(false);
      expect(isViableSuperAdmin(account({ hasPassword: false }))).toBe(false);
      expect(isViableSuperAdmin(account({ hasTotp: false }))).toBe(false);
      expect(isViableSuperAdmin(plainAdmin)).toBe(false);
      expect(isViableSuperAdmin(contributor)).toBe(false);
    });

    it('reads disabled_at as the active flag, exactly as getAdminUser does', () => {
      expect(isActive(account())).toBe(true);
      expect(isActive(account({ disabledAt: '2026-09-01T00:00:00.000Z' }))).toBe(false);
    });
  });

  describe('who may act', () => {
    it('admits only an enabled super admin', () => {
      expect(canActOnLifecycle(superAdmin)).toBe(true);
      expect(canActOnLifecycle(plainAdmin)).toBe(false);
      expect(canActOnLifecycle(account({ role: 'admin', canManageAdmins: true }))).toBe(false);
      expect(canActOnLifecycle(contributor)).toBe(false);
      expect(canActOnLifecycle(account({ disabledAt: new Date() }))).toBe(false);
    });

    it('refuses every action to a non-super-admin actor', () => {
      const eligibility = lifecycleEligibility(plainAdmin, otherSuperAdmin, 5);
      for (const action of ['promote', 'demote', 'deactivate', 'reactivate'] as const) {
        expect(eligibility[action]).toEqual({ allowed: false, reason: 'forbidden' });
      }
    });

    it('agrees with the capability table about who holds the lifecycle', () => {
      // Two statements of one rule; a test rather than a comment, because
      // the guard is requireSuperAdmin() and the table must not drift into
      // describing something looser.
      for (const viewer of [superAdmin, plainAdmin, contributor,
        account({ id: 6, role: 'admin', canManageAdmins: true })]) {
        expect(canActOnLifecycle(viewer)).toBe(
          hasCapability(
            { role: viewer.role, canManageAdmins: viewer.canManageAdmins },
            'people.admins.lifecycle',
          ) && isActive(viewer),
        );
      }
    });
  });

  describe('promotion', () => {
    it('offers promotion for an active plain admin only', () => {
      expect(lifecycleEligibility(superAdmin, plainAdmin, 1).promote).toEqual({ allowed: true });
      expect(lifecycleEligibility(superAdmin, otherSuperAdmin, 1).promote)
        .toEqual({ allowed: false, reason: 'invalid_state' });
      expect(lifecycleEligibility(superAdmin, contributor, 1).promote)
        .toEqual({ allowed: false, reason: 'invalid_state' });
      expect(lifecycleEligibility(superAdmin, account({ id: 7, role: 'admin', disabledAt: new Date() }), 1).promote)
        .toEqual({ allowed: false, reason: 'invalid_state' });
    });

    it('leaves can_manage_admins alone and lands on super_admin', () => {
      expect(lifecycleTransition('promote', account({ role: 'admin', canManageAdmins: true })))
        .toEqual({ role: 'super_admin', active: true, canManageAdmins: true });
    });
  });

  describe('demotion', () => {
    it('needs another viable super admin to remain', () => {
      expect(lifecycleEligibility(superAdmin, otherSuperAdmin, 1).demote)
        .toEqual({ allowed: true });
      expect(lifecycleEligibility(superAdmin, otherSuperAdmin, 0).demote)
        .toEqual({ allowed: false, reason: 'last_super_admin' });
    });

    it('refuses your own account before it counts anything', () => {
      // Fail-safe (§26.6): "I demoted myself and the other super admin is
      // on leave" must not be a recovery incident, and the count cannot
      // protect against it while two super admins exist.
      expect(lifecycleEligibility(superAdmin, superAdmin, 3).demote)
        .toEqual({ allowed: false, reason: 'self' });
    });

    it('clears the admin-management delegation on the way down', () => {
      expect(lifecycleTransition('demote', account({ canManageAdmins: true })))
        .toEqual({ role: 'admin', active: true, canManageAdmins: false });
    });
  });

  describe('deactivation', () => {
    it('refuses your own account', () => {
      expect(lifecycleEligibility(superAdmin, superAdmin, 3).deactivate)
        .toEqual({ allowed: false, reason: 'self' });
    });

    it('applies the invariant to a super admin target and to no one else', () => {
      expect(lifecycleEligibility(superAdmin, otherSuperAdmin, 0).deactivate)
        .toEqual({ allowed: false, reason: 'last_super_admin' });
      expect(lifecycleEligibility(superAdmin, otherSuperAdmin, 1).deactivate)
        .toEqual({ allowed: true });
      // A plain admin or contributor is never the last super admin,
      // whatever the count says.
      expect(lifecycleEligibility(superAdmin, plainAdmin, 0).deactivate).toEqual({ allowed: true });
      expect(lifecycleEligibility(superAdmin, contributor, 0).deactivate)
        .toEqual({ allowed: true });
    });

    it('protects a super admin who has lost their own credentials too', () => {
      // The predicate asks what is LEFT, not what is being removed: a
      // half-enrolled super admin is not viable, but deactivating them
      // still cannot be the mutation that empties the set.
      const unenrolled = account({ id: 8, hasTotp: false });
      expect(lifecycleEligibility(superAdmin, unenrolled, 0).deactivate)
        .toEqual({ allowed: false, reason: 'last_super_admin' });
    });

    it('keeps the role and the flag, and only ends the account', () => {
      expect(lifecycleTransition('deactivate', account({ canManageAdmins: true })))
        .toEqual({ role: 'super_admin', active: false, canManageAdmins: true });
    });
  });

  describe('reactivation', () => {
    const disabled = account({ id: 9, role: 'admin', disabledAt: new Date('2026-09-01') });

    it('is offered for a deactivated account and refused for a live one', () => {
      expect(lifecycleEligibility(superAdmin, disabled, 1).reactivate).toEqual({ allowed: true });
      expect(lifecycleEligibility(superAdmin, plainAdmin, 1).reactivate)
        .toEqual({ allowed: false, reason: 'invalid_state' });
    });

    it('restores the account as it was, and nothing else', () => {
      expect(lifecycleTransition('reactivate', disabled))
        .toEqual({ role: 'admin', active: true, canManageAdmins: false });
    });

    it('offers no other action while the account is deactivated', () => {
      const eligibility = lifecycleEligibility(superAdmin, disabled, 1);
      expect(eligibility.promote).toEqual({ allowed: false, reason: 'invalid_state' });
      expect(eligibility.deactivate).toEqual({ allowed: false, reason: 'invalid_state' });
    });
  });

  describe('wording and input', () => {
    it('names one audit action per mutation', () => {
      expect(LIFECYCLE_AUDIT_ACTION).toEqual({
        promote: 'admin.promoted',
        demote: 'admin.demoted',
        deactivate: 'admin.deactivated',
        reactivate: 'admin.reactivated',
      });
    });

    it('says the account is the last one by name, and never leaks an id', () => {
      expect(lifecycleMessage('last_super_admin', { email: 'boss@example.test' }))
        .toContain('boss@example.test');
      expect(lifecycleMessage('stale')).toMatch(/Reload/);
      expect(lifecycleMessage('self')).toMatch(/your own account/);
    });

    it('requires a short, trimmed deactivation reason', () => {
      expect(normaliseLifecycleReason('  left the project  ')).toBe('left the project');
      expect(normaliseLifecycleReason('  a ')).toBeNull();
      expect(normaliseLifecycleReason('x'.repeat(201))).toBeNull();
      expect(normaliseLifecycleReason(undefined)).toBeNull();
    });
  });

  // AFLDB-ISSUE-186 Phase A, test E (corrected 2026-09-15 on operator
  // review: the original version of this test asserted no lifecycleTransition
  // result could ever be role: 'contributor', for every starting role
  // INCLUDING 'contributor' itself -- but 'deactivate'/'reactivate' are
  // role-PRESERVING actions by design (lifecycleTransition returns
  // `role: target.role` for both), and Phase A deliberately keeps an
  // existing contributor row exactly that role for historical
  // compatibility. contributor -> contributor under either action is not a
  // transition ONTO contributor, it is the same, unchanged, retired role
  // being carried forward -- the previous assertion conflated "the output
  // contains role: 'contributor'" with "this action ASSIGNED
  // role: 'contributor'", which is a different, false claim for those two
  // actions. The actual invariant, proven below in three parts: (1) no
  // action ever MINTS role='contributor' for an account that did not
  // already have it; (2) the two actions with a fixed, explicit
  // destination ('promote' -> super_admin, 'demote' -> admin) never land on
  // contributor, regardless of the starting role passed in; (3) the two
  // role-preserving actions ('deactivate'/'reactivate') are exactly that --
  // preserving, not assigning -- for every starting role, contributor
  // included.
  it('never assigns the retired contributor role to an account that did not already have it', () => {
    for (const action of LIFECYCLE_ACTIONS) {
      for (const role of ['admin', 'super_admin'] as const) {
        expect(lifecycleTransition(action, account({ role })).role).not.toBe('contributor');
      }
    }
  });

  it('promote and demote always land on a fixed, non-contributor role, regardless of the starting role', () => {
    for (const role of ['contributor', 'admin', 'super_admin'] as const) {
      expect(lifecycleTransition('promote', account({ role })).role).toBe('super_admin');
      expect(lifecycleTransition('demote', account({ role })).role).toBe('admin');
    }
  });

  it('deactivate and reactivate preserve an existing contributor role rather than assigning it', () => {
    for (const role of ['contributor', 'admin', 'super_admin'] as const) {
      expect(lifecycleTransition('deactivate', account({ role })).role).toBe(role);
      expect(lifecycleTransition('reactivate', account({ role })).role).toBe(role);
    }
  });

  // Requirement 3: reactivation (disabled_at -> NULL, `active: true`) does
  // not, and must not, restore a contributor's ability to sign in. The
  // authentication boundary this depends on -- getAdminUser()/adminLogin()
  // excluding role='contributor' outright, independent of disabled_at -- is
  // proven directly against the real functions in the "getAdminUser rejects
  // ..." and "the interactive login predicate ..." describe blocks below,
  // and against a real row/session pair in
  // tests/integration/admin-lifecycle.test.ts. What this test adds is the
  // missing link between the two: that reactivating an existing contributor
  // really does produce the `active: true` (disabled_at NULL) state those
  // other tests assume, not some other state a disabled_at check might
  // still catch.
  it('reactivating an existing contributor clears disabled_at but leaves the role -- and the ban -- in place', () => {
    const reactivated = lifecycleTransition(
      'reactivate',
      account({ role: 'contributor', disabledAt: new Date('2026-09-01') }),
    );
    expect(reactivated).toEqual({ role: 'contributor', active: true, canManageAdmins: false });
    // active: true is exactly the disabled_at IS NULL state getAdminUser()/
    // adminLogin() are proven to reject by ROLE ALONE elsewhere in this
    // file -- reactivation cannot be a backdoor around the role exclusion,
    // because nothing about the role exclusion reads disabled_at at all.
  });
});

/**
 * The source-contract half of "a deactivated account cannot continue"
 * (§26.15). The database half is tests/integration/admin-lifecycle.test.ts;
 * what is proven here is that the per-request lookup still carries both
 * predicates, since everything else in Phase B rests on them.
 */
describe('getAdminUser rejects a disabled account and a revoked session', () => {
  it('asks for both, on every request', async () => {
    process.env.AFLDB_SESSION_SECRET = 'x'.repeat(48);
    requestCookie.admin = await signClaim(
      { v: 1, kind: 'admin', sub: '5:opaque-token', exp: Math.floor(Date.now() / 1000) + 60, epoch: 1 },
      process.env.AFLDB_SESSION_SECRET,
    );
    poolQueries.length = 0;

    await getAdminUser();

    const statement = poolQueries.at(-1)!.strings.join('?');
    expect(statement).toContain('u.disabled_at IS NULL');
    expect(statement).toContain('s.revoked_at IS NULL');
    expect(statement).toContain('s.expires_at > now()');
    requestCookie.admin = null;
  });

  // AFLDB-ISSUE-186 Phase A, test A: the authoritative session lookup no
  // longer admits 'contributor' at all, independent of disabled_at -- an
  // existing contributor row with a live, unexpired, unrevoked session
  // (disabled_at still NULL, exactly as retirement leaves it) still gets
  // getAdminUser() === null on its very next request.
  it('never admits the retired contributor role, disabled_at or not (AFLDB-ISSUE-186)', async () => {
    process.env.AFLDB_SESSION_SECRET = 'x'.repeat(48);
    requestCookie.admin = await signClaim(
      { v: 1, kind: 'admin', sub: '4:opaque-token', exp: Math.floor(Date.now() / 1000) + 60, epoch: 1 },
      process.env.AFLDB_SESSION_SECRET,
    );
    // The fake pool only special-cases the auth_sessions JOIN when
    // sessionRow.row is set AND the query text matches -- setting it here
    // would prove nothing, because the real getAdminUser() SQL is what
    // decides whether a contributor row is even eligible to be returned.
    // Left explicitly null (rather than relying on it never having been
    // set yet) and asserting the statement text is the correct proof:
    // this query, as written, can never select role='contributor'.
    sessionRow.row = null;
    poolQueries.length = 0;
    const result = await getAdminUser();

    expect(result).toBeNull();
    const statement = poolQueries.at(-1)!.strings.join('?');
    expect(statement).toContain("u.role IN ('admin', 'super_admin')");
    expect(statement).not.toContain('contributor');
    requestCookie.admin = null;
  });
});

// AFLDB-ISSUE-186 Phase A, tests C/D: the invite-creation and invite-
// acceptance boundaries both refuse the retired contributor role, not
// merely the UI that used to offer it.
describe('the retired contributor role cannot be granted through an invite (AFLDB-ISSUE-186)', () => {
  afterEach(() => {
    sessionRow.row = null;
    inviteRow.row = null;
    poolQueries.length = 0;
  });

  it('createInvite refuses a request for role=contributor at the server, not just in the UI', async () => {
    process.env.AFLDB_SESSION_SECRET = 'x'.repeat(48);
    sessionRow.row = {
      id: 1, email: 'boss@example.test', role: 'super_admin',
      canManageAdmins: false, mustChangePassword: false,
    };
    requestCookie.admin = await signClaim(
      { v: 1, kind: 'admin', sub: '1:opaque-token', exp: Math.floor(Date.now() / 1000) + 60, epoch: 1 },
      process.env.AFLDB_SESSION_SECRET,
    );

    const form = new FormData();
    form.set('email', 'new-contributor@example.test');
    form.set('role', 'contributor');

    const result = await createInvite({}, form);

    expect(result.error).toMatch(/retired/i);
    expect(result.inviteLink).toBeUndefined();
    // Refused, and refused loudly: an admin.invite_refused row, not a
    // silent no-op and not a downgraded 'admin' invite (ROLE_RANK would
    // make that a privilege ESCALATION over what was actually asked for).
    const insertedInvite = poolQueries.find((q) => q.strings.join('').includes('INSERT INTO admin_invites'));
    expect(insertedInvite).toBeUndefined();
    const audited = poolQueries.find((q) => q.strings.join('').includes('INSERT INTO auth_audit_log'));
    expect(audited?.values).toContain('admin.invite_refused');
    requestCookie.admin = null;
  });

  it('beginEnrolment refuses to redeem an invite already issued with role=contributor', async () => {
    inviteRow.row = {
      id: 9, email: 'stale-invite@example.test', role: 'contributor',
      canManageAdmins: false, pendingTotpSecret: null,
    };
    const form = new FormData();
    form.set('token', 'irrelevant-token');
    form.set('password', 'a perfectly fine password');
    form.set('confirmPassword', 'a perfectly fine password');

    const result = await beginEnrolment({ step: 'password' }, form);

    expect(result.error).toMatch(/retired/i);
    expect(result.step).toBe('password');
    // Refused before staging any credential: no UPDATE against the
    // invite's pending_password_hash/pending_totp_secret columns.
    const staged = poolQueries.find((q) => q.strings.join('').includes('pending_password_hash'));
    expect(staged).toBeUndefined();
  });

  it('beginEnrolment shows no secret when the invite was closed while it hashed (AFLDB-ISSUE-452)', async () => {
    // The read finds a live invite; the guarded UPDATE, which the pool mock answers with no row, does not.
    inviteRow.row = {
      id: 9, email: 'closed-meanwhile@example.test', role: 'admin', canManageAdmins: false, pendingTotpSecret: null,
    };
    const form = new FormData();
    form.set('token', 'irrelevant-token');
    form.set('password', 'a perfectly fine password');
    form.set('confirmPassword', 'a perfectly fine password');

    const result = await beginEnrolment({ step: 'password' }, form);

    expect(poolQueries.filter((q) => q.strings.join('').includes('SET pending_password_hash'))).toHaveLength(1);
    expect(result).toEqual({ step: 'password', error: 'This invite link is invalid, used or expired.' });
  });

  it('confirmEnrolment refuses the same stale invite at its own step too', async () => {
    inviteRow.row = {
      id: 9, email: 'stale-invite@example.test', role: 'contributor',
      canManageAdmins: false, pendingTotpSecret: 'JBSWY3DPEHPK3PXP',
    };
    const form = new FormData();
    form.set('token', 'irrelevant-token');
    form.set('totp', '123456');
    redemptionDb.reset();

    const result = await confirmEnrolment({ step: 'confirm' }, form);

    expect(result.error).toMatch(/retired/i);
    expect(result.step).toBe('password');
    // Never reached the transaction that would create/overwrite the
    // auth_users row: no INSERT for it on the pool, and the dedicated
    // connection the transaction runs on (the mocked raw `postgres`
    // package, AFLDB-ISSUE-270) was never even opened.
    const insertedUser = poolQueries.find((q) => q.strings.join('').includes('INSERT INTO auth_users'));
    expect(insertedUser).toBeUndefined();
    expect(redemptionDb.connections).toBe(0);
  });
});

/**
 * AFLDB-ISSUE-270: accepting an invite is a credential reset of any account
 * already at the address, so who may do it is decided at the account write,
 * against the stored invite's issuer as that issuer stands now. Since the
 * operator's D-270-2 the issuer's current authority to grant the invite is
 * required for every redemption, free addresses and contributors included.
 *
 * These drive the real confirmEnrolment and the real redemption body
 * (src/db/queries/admin-invites.ts) against the captured transaction
 * above. They prove the decisions, the statements and the absence of
 * success side effects; that PostgreSQL enforces the upsert's conflict
 * WHERE against a row created concurrently is proven only by the
 * integration half (tests/integration/admin-lifecycle.test.ts).
 */
describe('invite redemption is authorised at the account write (AFLDB-ISSUE-270)', () => {
  const SECRET = 'JBSWY3DPEHPK3PXP';
  const PENDING_HASH = 'scrypt$i270$pending-password-hash';
  const TOKEN = 'i270-raw-invite-token';
  const INVITE_ID = 41;
  const ISSUER_ID = 3;
  const TARGET_ID = 8;
  const TARGET_EMAIL = 'peer@example.test';
  const previousDsn = process.env.AFLDB_AUTH_DATABASE_URL;
  let address = 0;

  type Outcome = { state: Awaited<ReturnType<typeof confirmEnrolment>> | null; redirectedTo: string | null };

  beforeEach(() => {
    // Never connected to: the `postgres` package is mocked above.
    process.env.AFLDB_AUTH_DATABASE_URL = 'postgres://unit.invalid/afldb_unit_never_connected';
    // CONFIRM_LIMIT counts every attempt per address; a fresh one per test
    // keeps this suite off the shared 'ip:unknown' budget.
    address += 1;
    requestHeaders.forwardedFor = `198.51.100.${address}`;
    poolQueries.length = 0;
    redemptionDb.reset();
  });

  afterEach(() => {
    inviteRow.row = null;
    requestHeaders.forwardedFor = null;
    if (previousDsn === undefined) delete process.env.AFLDB_AUTH_DATABASE_URL;
    else process.env.AFLDB_AUTH_DATABASE_URL = previousDsn;
    poolQueries.length = 0;
    redemptionDb.reset();
  });

  function stageInvite(over: { role?: 'admin' | 'super_admin'; canManageAdmins?: boolean } = {}): void {
    inviteRow.row = {
      id: INVITE_ID, email: TARGET_EMAIL, role: over.role ?? 'admin',
      canManageAdmins: over.canManageAdmins ?? false,
      pendingTotpSecret: SECRET, pendingPasswordHash: PENDING_HASH, invitedBy: ISSUER_ID,
    };
  }

  const account = (
    id: number, email: string, role: LockedAccountRow['role'],
    over: { canManageAdmins?: boolean; disabledAt?: Date | null } = {},
  ): LockedAccountRow => ({
    id, email, role, canManageAdmins: over.canManageAdmins ?? false, disabledAt: over.disabledAt ?? null,
  });
  const DEACTIVATED = new Date('2026-10-01T00:00:00Z');
  /** An enabled admin holding can_manage_admins: may grant an ordinary admin, nothing more. */
  const delegatedIssuer = () => account(ISSUER_ID, 'manager@example.test', 'admin', { canManageAdmins: true });
  const superIssuer = () => account(ISSUER_ID, 'boss@example.test', 'super_admin');

  async function redeem(extra: Record<string, string> = {}): Promise<Outcome> {
    const form = new FormData();
    form.set('token', TOKEN);
    form.set('totp', totpCode(SECRET));
    for (const [key, value] of Object.entries(extra)) form.set(key, value);
    try {
      return { state: await confirmEnrolment({ step: 'confirm' }, form), redirectedTo: null };
    } catch (error) {
      const redirected = /^NEXT_REDIRECT (.+)$/.exec((error as Error).message);
      if (redirected) return { state: null, redirectedTo: redirected[1] };
      throw error;
    }
  }

  const txStatement = (fragment: string) => redemptionDb.queries.find((q) => q.strings.join('?').includes(fragment));
  const auditRows = () => poolQueries.filter((q) => q.strings.join('').includes('INSERT INTO auth_audit_log'));
  const auditActions = () => auditRows().map((q) => q.values[2]);
  const auditDetail = (action: string) => (
    auditRows().find((q) => q.values[2] === action)?.values[3] as { value: Record<string, unknown> } | undefined
  )?.value;
  /** The role list bound into the upsert's `ON CONFLICT ... WHERE`. */
  const boundOverwritableRoles = () => txStatement('INSERT INTO auth_users')?.values.find(Array.isArray);

  function expectRefusedWithNoSuccessEffects(
    outcome: Outcome,
    reason: InviteRedemptionRefusal,
    existingRole: LockedAccountRow['role'] | null,
  ): Record<string, unknown> {
    expect(outcome.redirectedTo, 'a refusal must never redirect as a success').toBeNull();
    expect(outcome.state?.step).toBe('confirm');
    expect(outcome.state?.error).toMatch(/cannot be used/);
    // No session revoked, invite not consumed (its pending credentials
    // untouched), and nothing on the pool either.
    expect(txStatement('UPDATE auth_sessions')).toBeUndefined();
    expect(txStatement('UPDATE admin_invites')).toBeUndefined();
    expect(poolQueries.find((q) => /UPDATE (auth_sessions|admin_invites|auth_users)/.test(q.strings.join('')))).toBeUndefined();
    expect(auditActions()).toEqual(['admin.invite_rejected']);
    const detail = auditDetail('admin.invite_rejected')!;
    expect(detail).toMatchObject({
      email: TARGET_EMAIL, reason, existingRole, inviteId: INVITE_ID, invitedBy: ISSUER_ID,
    });
    const serialised = JSON.stringify(detail);
    for (const secret of [PENDING_HASH, SECRET, TOKEN, sha256Hex(TOKEN)]) {
      expect(serialised).not.toContain(secret);
    }
    return detail;
  }

  function expectEnrolled(outcome: Outcome, userId = 77): void {
    expect(outcome.redirectedTo).toBe('/admin/login');
    expect(txStatement('UPDATE auth_sessions')?.values).toEqual([userId]);
    expect(txStatement('UPDATE admin_invites')?.values).toEqual([INVITE_ID]);
    expect(auditActions()).toEqual(['admin.invite_accepted']);
  }

  it('rolls back, enrolling nobody, when the invite was revoked after it was read (AFLDB-ISSUE-452)', async () => {
    stageInvite();
    redemptionDb.locked = [delegatedIssuer()];
    redemptionDb.inviteClosed = true;
    const outcome = await redeem();
    expect(outcome.redirectedTo).toBeNull();
    expect(auditActions()).not.toContain('admin.invite_accepted');
  });

  it('locks the stored issuer and the target together, in id order, before any write', async () => {
    stageInvite();
    redemptionDb.locked = [delegatedIssuer()];

    // A forged field naming a super admin is ignored: the issuer is the
    // invite row's invited_by, never anything the browser sends.
    await redeem({ invitedBy: '1', inviter: '1' });

    const lock = redemptionDb.queries[0];
    const text = lock.strings.join('?');
    expect(text).toMatch(/WHERE id = \? OR email = \?/);
    expect(text).toMatch(/ORDER BY id\s+FOR UPDATE/);
    // Every issuer field the authority rule reads comes from this locked row.
    expect(text).toMatch(/role, can_manage_admins AS "canManageAdmins",\s+disabled_at AS "disabledAt"/);
    expect(lock.values).toEqual([ISSUER_ID, TARGET_EMAIL]);
    expect(redemptionDb.queries.flatMap((q) => q.values)).not.toContain('1');
  });

  it('refuses a delegated manager\'s invite against an existing admin, writing nothing', async () => {
    stageInvite();
    redemptionDb.locked = [delegatedIssuer(), account(TARGET_ID, TARGET_EMAIL, 'admin')];

    const outcome = await redeem();

    const detail = expectRefusedWithNoSuccessEffects(outcome, 'target_requires_super_admin', 'admin');
    expect(detail).toMatchObject({ issuerRole: 'admin', issuerActive: true });
    expect(outcome.state?.error).toMatch(/current super admin/);
    // Refused before the upsert: no credential write was even attempted.
    expect(txStatement('INSERT INTO auth_users')).toBeUndefined();
  });

  it('a spare invite cannot overwrite the admin its sibling invite created', async () => {
    // I1: the address is free, so the delegated manager's invite enrols it.
    stageInvite();
    redemptionDb.locked = [delegatedIssuer()];
    expectEnrolled(await redeem());

    // I2, same issuer and address, after I1 made it an admin account.
    poolQueries.length = 0;
    redemptionDb.reset();
    requestHeaders.forwardedFor = '198.51.100.250';
    stageInvite();
    redemptionDb.locked = [delegatedIssuer(), account(77, TARGET_EMAIL, 'admin')];

    const outcome = await redeem();

    expectRefusedWithNoSuccessEffects(outcome, 'target_requires_super_admin', 'admin');
    expect(txStatement('INSERT INTO auth_users')).toBeUndefined();
  });

  it('refuses when the target was a contributor at issuance and has since been promoted', async () => {
    stageInvite();
    redemptionDb.locked = [delegatedIssuer(), account(TARGET_ID, TARGET_EMAIL, 'admin')];

    expectRefusedWithNoSuccessEffects(await redeem(), 'target_requires_super_admin', 'admin');
  });

  it('guards the upsert itself, so a target created after the lock read is refused', async () => {
    // The lock read found no account; a concurrent writer then created one
    // as an admin. The upsert's conflict WHERE refuses it (no row back),
    // and the role read that follows names the refusal.
    stageInvite();
    redemptionDb.locked = [delegatedIssuer()];
    redemptionDb.upsertReturns = [];
    redemptionDb.reread = [{ role: 'admin' }];

    const outcome = await redeem();

    const upsert = txStatement('INSERT INTO auth_users')!.strings.join('?');
    expect(upsert).toMatch(/ON CONFLICT \(email\) DO UPDATE/);
    expect(upsert).toMatch(/WHERE auth_users\.role = ANY\(\?::text\[\]\)\s+RETURNING id/);
    expect(boundOverwritableRoles()).toEqual(['contributor']);
    expectRefusedWithNoSuccessEffects(outcome, 'target_requires_super_admin', 'admin');
  });

  it('lets a current super admin\'s invite reset an existing admin', async () => {
    stageInvite();
    redemptionDb.locked = [superIssuer(), account(TARGET_ID, TARGET_EMAIL, 'admin')];
    redemptionDb.upsertReturns = [{ id: TARGET_ID }];

    const outcome = await redeem();

    expect(boundOverwritableRoles()).toEqual(['contributor', 'admin']);
    expectEnrolled(outcome, TARGET_ID);
  });

  it('does not let a super admin demoted since issuance reset a peer', async () => {
    stageInvite({ role: 'super_admin' });
    redemptionDb.locked = [
      account(ISSUER_ID, 'former-boss@example.test', 'admin'),
      account(TARGET_ID, TARGET_EMAIL, 'admin'),
    ];

    const outcome = await redeem();

    // D-270-2: the demoted issuer authorises nothing, so the authority
    // refusal is reached before the target rule is even asked.
    const detail = expectRefusedWithNoSuccessEffects(outcome, 'issuer_not_admin_manager', 'admin');
    expect(detail).toMatchObject({
      role: 'super_admin', issuerRole: 'admin', issuerActive: true, issuerCanManageAdmins: false,
    });
    expect(outcome.state?.error).toMatch(/no longer has the authority/);
    expect(txStatement('INSERT INTO auth_users')).toBeUndefined();
  });

  it('does not let a deactivated super admin reset a peer either', async () => {
    stageInvite({ role: 'super_admin' });
    redemptionDb.locked = [
      account(ISSUER_ID, 'gone-boss@example.test', 'super_admin', { disabledAt: DEACTIVATED }),
      account(TARGET_ID, TARGET_EMAIL, 'super_admin'),
    ];

    const detail = expectRefusedWithNoSuccessEffects(await redeem(), 'issuer_deactivated', 'super_admin');
    expect(detail).toMatchObject({ issuerRole: 'super_admin', issuerActive: false });
    expect(txStatement('INSERT INTO auth_users')).toBeUndefined();
  });

  it('still lets a delegated manager\'s invite enrol over an existing contributor', async () => {
    stageInvite();
    redemptionDb.locked = [delegatedIssuer(), account(TARGET_ID, TARGET_EMAIL, 'contributor')];
    redemptionDb.upsertReturns = [{ id: TARGET_ID }];

    const outcome = await redeem();

    expect(boundOverwritableRoles()).toEqual(['contributor']);
    expectEnrolled(outcome, TARGET_ID);
  });

  it('still lets a delegated manager\'s invite enrol a free address', async () => {
    stageInvite();
    redemptionDb.locked = [delegatedIssuer()];

    const outcome = await redeem();

    const insert = txStatement('INSERT INTO auth_users')!;
    expect(insert.values).toEqual(expect.arrayContaining([TARGET_EMAIL, 'admin', PENDING_HASH, SECRET]));
    expectEnrolled(outcome);
  });

  it('keeps refusing an account that outranks the invite, whoever issued it', async () => {
    stageInvite({ role: 'admin' });
    redemptionDb.locked = [superIssuer(), account(TARGET_ID, TARGET_EMAIL, 'super_admin')];

    const outcome = await redeem();

    expectRefusedWithNoSuccessEffects(outcome, 'outranked', 'super_admin');
    expect(outcome.state?.error).toMatch(/already holds a higher role/);
    expect(txStatement('INSERT INTO auth_users')).toBeUndefined();
  });

  /*
   * D-270-2 (operator decision, 2026-10-09): the issuer's CURRENT authority
   * is required for every redemption, not only for an overwrite of an
   * administrator. Each scenario runs at a free address and over an existing
   * contributor -- the two targets the target rule alone would have let
   * through -- and must refuse before any write.
   */
  type IssuerScenario = {
    name: string;
    issuer: LockedAccountRow | null;
    invite: { role: 'admin' | 'super_admin'; canManageAdmins: boolean };
    reason: InviteRedemptionRefusal;
  };
  const LOST_AUTHORITY: IssuerScenario[] = [
    {
      name: 'a manager whose delegation was removed',
      issuer: account(ISSUER_ID, 'ex-manager@example.test', 'admin'),
      invite: { role: 'admin', canManageAdmins: false },
      reason: 'issuer_not_admin_manager',
    },
    {
      name: 'a deactivated delegated manager',
      issuer: account(ISSUER_ID, 'gone-manager@example.test', 'admin', { canManageAdmins: true, disabledAt: DEACTIVATED }),
      invite: { role: 'admin', canManageAdmins: false },
      reason: 'issuer_deactivated',
    },
    {
      name: 'a super admin since demoted (demotion clears the delegation)',
      issuer: account(ISSUER_ID, 'former-boss@example.test', 'admin'),
      invite: { role: 'super_admin', canManageAdmins: true },
      reason: 'issuer_not_admin_manager',
    },
    {
      name: 'a deactivated super admin',
      issuer: account(ISSUER_ID, 'gone-boss@example.test', 'super_admin', { disabledAt: DEACTIVATED }),
      invite: { role: 'admin', canManageAdmins: false },
      reason: 'issuer_deactivated',
    },
    {
      name: 'an issuer now a contributor, even one carrying the delegation flag',
      issuer: account(ISSUER_ID, 'now-contributor@example.test', 'contributor', { canManageAdmins: true }),
      invite: { role: 'admin', canManageAdmins: false },
      reason: 'issuer_not_admin_manager',
    },
    {
      name: 'an issuer with no account row',
      issuer: null,
      invite: { role: 'admin', canManageAdmins: false },
      reason: 'issuer_missing',
    },
    {
      name: 'a stale super_admin grant from a now-delegated admin',
      issuer: account(ISSUER_ID, 'demoted-delegate@example.test', 'admin', { canManageAdmins: true }),
      invite: { role: 'super_admin', canManageAdmins: false },
      reason: 'grant_exceeds_issuer',
    },
    {
      name: 'a stale can_manage_admins grant from a now-delegated admin',
      issuer: account(ISSUER_ID, 'demoted-delegate@example.test', 'admin', { canManageAdmins: true }),
      invite: { role: 'admin', canManageAdmins: true },
      reason: 'grant_exceeds_issuer',
    },
  ];
  const TARGETS = [
    { target: 'a free address', existing: null },
    { target: 'an existing contributor', existing: 'contributor' as const },
  ];
  const LOST_AUTHORITY_CASES = LOST_AUTHORITY.flatMap((scenario) => TARGETS.map((t) => ({ ...scenario, ...t })));

  it.each(LOST_AUTHORITY_CASES)(
    'refuses $name at $target, writing nothing ($reason)',
    async ({ issuer, invite, reason, existing }) => {
      stageInvite(invite);
      redemptionDb.locked = [
        ...(issuer ? [issuer] : []),
        ...(existing ? [account(TARGET_ID, TARGET_EMAIL, existing)] : []),
      ];

      const outcome = await redeem();

      const detail = expectRefusedWithNoSuccessEffects(outcome, reason, existing);
      expect(detail).toMatchObject({
        role: invite.role,
        canManageAdmins: invite.canManageAdmins,
        issuerRole: issuer?.role ?? null,
        issuerActive: issuer ? issuer.disabledAt === null : null,
        issuerCanManageAdmins: issuer?.canManageAdmins ?? null,
      });
      expect(outcome.state?.error).toMatch(/no longer has the authority/);
      // Refused under the lock: no account write was even attempted.
      expect(txStatement('INSERT INTO auth_users')).toBeUndefined();
    },
  );

  it.each(TARGETS)('lets a current super admin grant super_admin with the delegation at $target', async ({ existing }) => {
    stageInvite({ role: 'super_admin', canManageAdmins: true });
    redemptionDb.locked = [superIssuer(), ...(existing ? [account(TARGET_ID, TARGET_EMAIL, existing)] : [])];
    const userId = existing ? TARGET_ID : 77;
    redemptionDb.upsertReturns = [{ id: userId }];

    const outcome = await redeem();

    const insert = txStatement('INSERT INTO auth_users')!;
    expect(insert.values).toEqual(expect.arrayContaining([TARGET_EMAIL, 'super_admin', PENDING_HASH, SECRET, true]));
    expect(boundOverwritableRoles()).toEqual(['contributor', 'admin', 'super_admin']);
    expectEnrolled(outcome, userId);
  });

  it('never reports a database failure as an enrolment, and logs no bound parameter', async () => {
    stageInvite();
    redemptionDb.locked = [delegatedIssuer()];
    // What postgres.js raises: the SQLSTATE, plus the statement and its bound
    // values (here the pending hash and TOTP secret) on the error object.
    redemptionDb.failOn = 'INSERT INTO auth_users';
    redemptionDb.failWith = Object.assign(new Error('deadlock detected'), {
      code: '40P01',
      query: 'INSERT INTO auth_users ...',
      parameters: [TARGET_EMAIL, 'admin', PENDING_HASH, SECRET, false],
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const outcome = await redeem();

      expect(outcome.redirectedTo, 'a failure must never redirect as a success').toBeNull();
      expect(outcome.state?.step).toBe('confirm');
      expect(outcome.state?.error).toMatch(/server error/);
      expect(txStatement('UPDATE auth_sessions')).toBeUndefined();
      expect(txStatement('UPDATE admin_invites')).toBeUndefined();
      expect(auditActions()).not.toContain('admin.invite_accepted');
      const printed = JSON.stringify(logged.mock.calls);
      expect(printed).toContain('40P01');
      for (const secret of [PENDING_HASH, SECRET, TOKEN, sha256Hex(TOKEN)]) {
        expect(printed).not.toContain(secret);
        expect(JSON.stringify(outcome.state)).not.toContain(secret);
      }
    } finally {
      logged.mockRestore();
    }
  });

  it('bounds the dedicated connection, and treats a statement timeout as a failure, not an enrolment', async () => {
    stageInvite();
    redemptionDb.locked = [superIssuer(), account(TARGET_ID, TARGET_EMAIL, 'admin')];
    // What the server raises when the lock read waits past statement_timeout
    // behind another transaction's lock on the issuer row; postgres.js
    // attaches the statement and its bound values to the error.
    redemptionDb.failOn = 'FOR UPDATE';
    redemptionDb.failWith = Object.assign(new Error('canceling statement due to statement timeout'), {
      code: '57014',
      query: 'SELECT ... FOR UPDATE',
      parameters: [ISSUER_ID, TARGET_EMAIL],
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const outcome = await redeem();

      // The one dedicated connection carries the same bound as authClient.ts.
      expect(INVITE_REDEMPTION_STATEMENT_TIMEOUT_MS).toBe(5000);
      expect(redemptionDb.connectionOptions).toHaveLength(1);
      expect(redemptionDb.connectionOptions[0]).toMatchObject({
        max: 1,
        connection: { statement_timeout: INVITE_REDEMPTION_STATEMENT_TIMEOUT_MS },
      });
      expect(outcome.redirectedTo, 'a timeout must never redirect as a success').toBeNull();
      expect(outcome.state?.step).toBe('confirm');
      expect(outcome.state?.error).toMatch(/server error/);
      // Cancelled at the lock read: nothing after it ran, and no audit at all.
      expect(txStatement('INSERT INTO auth_users')).toBeUndefined();
      expect(txStatement('UPDATE auth_sessions')).toBeUndefined();
      expect(txStatement('UPDATE admin_invites')).toBeUndefined();
      expect(auditActions()).toEqual([]);
      const printed = JSON.stringify(logged.mock.calls);
      expect(printed).toContain('57014');
      for (const secret of [PENDING_HASH, SECRET, TOKEN, sha256Hex(TOKEN)]) {
        expect(printed).not.toContain(secret);
        expect(JSON.stringify(outcome.state)).not.toContain(secret);
      }
    } finally {
      logged.mockRestore();
    }
  });

  it('treats a refused row that cannot then be read back as a failure, not an enrolment', async () => {
    stageInvite();
    redemptionDb.locked = [delegatedIssuer()];
    redemptionDb.upsertReturns = [];
    redemptionDb.reread = [];
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const outcome = await redeem();

      expect(outcome.redirectedTo).toBeNull();
      expect(outcome.state?.error).toMatch(/server error/);
      expect(txStatement('UPDATE admin_invites')).toBeUndefined();
      expect(auditActions()).not.toContain('admin.invite_accepted');
    } finally {
      logged.mockRestore();
    }
  });

  it('decides issuer authority by the capability policy and the createInvite grant line', () => {
    const issuer = (
      role: LockedAccountRow['role'], canManageAdmins: boolean, disabledAt: Date | null = null,
    ) => ({ role, canManageAdmins, disabledAt });
    const plainAdmin = { role: 'admin', canManageAdmins: false } as const;
    const superWithDelegation = { role: 'super_admin', canManageAdmins: true } as const;

    expect(issuerAuthorityRefusal(issuer('super_admin', false), superWithDelegation)).toBeNull();
    expect(issuerAuthorityRefusal(issuer('admin', true), plainAdmin)).toBeNull();
    expect(issuerAuthorityRefusal(issuer('admin', true), { role: 'super_admin', canManageAdmins: false }))
      .toBe('grant_exceeds_issuer');
    expect(issuerAuthorityRefusal(issuer('admin', true), { role: 'admin', canManageAdmins: true }))
      .toBe('grant_exceeds_issuer');
    expect(issuerAuthorityRefusal(issuer('admin', false), plainAdmin)).toBe('issuer_not_admin_manager');
    expect(issuerAuthorityRefusal(issuer('contributor', true), plainAdmin)).toBe('issuer_not_admin_manager');
    expect(issuerAuthorityRefusal(issuer('super_admin', false, DEACTIVATED), plainAdmin)).toBe('issuer_deactivated');
    expect(issuerAuthorityRefusal(issuer('admin', true, DEACTIVATED), plainAdmin)).toBe('issuer_deactivated');
    expect(issuerAuthorityRefusal(null, plainAdmin)).toBe('issuer_missing');

    // "May manage admins" is exactly the capability policy's answer for an enabled issuer.
    for (const role of ['contributor', 'admin', 'super_admin'] as const) {
      for (const canManageAdmins of [false, true]) {
        expect(issuerAuthorityRefusal(issuer(role, canManageAdmins), plainAdmin) === null)
          .toBe(hasCapability({ role, canManageAdmins }, 'people.admins.manage'));
      }
    }
  });

  it('decides every target/issuer pair by one rule, which the upsert guard mirrors', () => {
    expect(issuerMayResetAdministrators({ role: 'super_admin', canManageAdmins: false, disabledAt: null })).toBe(true);
    expect(issuerMayResetAdministrators({ role: 'super_admin', canManageAdmins: false, disabledAt: new Date() })).toBe(false);
    expect(issuerMayResetAdministrators({ role: 'admin', canManageAdmins: true, disabledAt: null })).toBe(false);
    expect(issuerMayResetAdministrators(null)).toBe(false);

    const roles = ['contributor', 'admin', 'super_admin'] as const;
    for (const inviteRole of ['admin', 'super_admin'] as const) {
      for (const mayReset of [false, true]) {
        for (const existing of roles) {
          const refusal = overwriteRefusal(existing, inviteRole, mayReset);
          expect(overwritableRoles(inviteRole, mayReset).includes(existing)).toBe(refusal === null);
        }
      }
    }
    // The ladder, spelled out.
    expect(overwriteRefusal('contributor', 'admin', false)).toBeNull();
    expect(overwriteRefusal('admin', 'admin', false)).toBe('target_requires_super_admin');
    expect(overwriteRefusal('admin', 'admin', true)).toBeNull();
    expect(overwriteRefusal('super_admin', 'admin', true)).toBe('outranked');
    expect(overwriteRefusal('super_admin', 'super_admin', false)).toBe('target_requires_super_admin');
    expect(overwriteRefusal('super_admin', 'super_admin', true)).toBeNull();
  });
});

// AFLDB-ISSUE-186 Phase A: a source-contract check, the same convention as
// the ROUTE_GUARD/EQUIVALENT_ROLE_GUARD tables further down this file, for
// the one query this suite cannot otherwise reach without a real database
// and a real password/TOTP pair -- adminLogin() itself. REPO/readSource are
// declared further down the file but are in scope here: module-level
// `const`s are available to every it() closure by the time tests run.
describe('the interactive login predicate excludes the retired contributor role (AFLDB-ISSUE-186)', () => {
  it('src/app/admin/login/actions.ts no longer admits role=contributor', () => {
    const source = readSource(join(REPO, 'src', 'app', 'admin', 'login', 'actions.ts'));
    expect(source).toContain("role IN ('admin', 'super_admin')");
    // The word itself legitimately appears in this file's own explanatory
    // comment (and did before this issue, in the predicate it replaced) --
    // the actual contract is the SQL clause, not the absence of the word.
    expect(source).not.toMatch(/role IN \([^)]*'contributor'[^)]*\)/);
  });
});

// AFLDB-ISSUE-186 Phase A, test C: the UI-level half of "no new contributor
// invite" -- createInvite()'s own refusal (tested above) is the actual
// boundary; this proves the form does not even offer the choice.
describe('the admin invite form no longer offers the retired contributor role (AFLDB-ISSUE-186)', () => {
  it('src/app/admin/admins/InviteManager.tsx has no Contributor <option>', () => {
    const source = readSource(join(ADMIN_ROOT, 'admins', 'InviteManager.tsx'));
    expect(source).not.toMatch(/<option value="contributor">/);
    // The account/history surfaces that must keep LABELLING an existing
    // contributor row are untouched -- this checks the invite FORM only.
    expect(source).toContain('<option value="admin">Admin</option>');
  });
});

describe('adminNavFor', () => {
  const idsFor = (v: AdminNavViewer) => adminNavFor(v).map((g) => g.id);
  const hrefsFor = (v: AdminNavViewer) => adminNavFor(v).flatMap((g) => g.links.map((l) => l.href));

  it('gives a contributor exactly their own password: the retired upload form is not listed (V2 Launch F)', () => {
    const groups = adminNavFor({ role: 'contributor', canManageAdmins: false });
    expect(groups.map((g) => g.links.map((l) => l.href))).toEqual([
      ['/admin/password'],
    ]);
    expect(groups.flatMap((g) => g.links.map((l) => l.label))).not.toContain('Upload a file');
  });

  it('never lists the grid solver: it left the admin area when audience became a setting', () => {
    for (const role of ['admin', 'super_admin'] as const) {
      const hrefs = hrefsFor({ role, canManageAdmins: false });
      expect(hrefs).not.toContain('/grid-solver');
      expect(hrefs).not.toContain('/admin/grid-solver');
    }
  });

  it('omits a group entirely for a viewer with no capability it contains, rather than showing it empty', () => {
    // A plain admin holds no capability in Site, so that group is absent. The
    // Data group holds Brownlow (AFLDB-ISSUE-155 Phase C2: an Admin may read
    // and draft Brownlow votes, §27.8), Coaches (AFLDB-ISSUE-159 Stage 2:
    // data.coaches.read is ADMIN_AND_UP, §8.1), Draft administration
    // (AFLDB-ISSUE-160 D-6: data.draft.read is ADMIN_AND_UP too) and Season
    // lists (AFLDB-ISSUE-161 §16: data.seasonLists.read is ADMIN_AND_UP too)
    // -- an Admin reaches all four but none of their mutating capabilities.
    // Operations appears from AFLDB-ISSUE-157 and holds exactly the audit
    // trail: every other Operations link is still super-admin-only. Fixtures
    // (AFLDB-ISSUE-162 §23: data.fixtures.read is ADMIN_AND_UP too) joins the
    // same four, and Awards & honours (AFLDB-ISSUE-165 §7: data.awards.read is
    // ADMIN_AND_UP too) joins the same five.
    //
    // AFLDB V2 Stage 5 (plan D9) DELIBERATELY retires the "Legacy file intake" link, which was the
    // only Acquisition link a plain admin held (the other, Current season, is super-admin only),
    // so a plain admin now has no Acquisition group at all.
    const groups = adminNavFor({ role: 'admin', canManageAdmins: false });
    expect(groups.map((g) => g.id)).toEqual([
      'overview', 'data', 'people', 'operations', 'account',
    ]);
    expect(groups.find((g) => g.id === 'data')?.links.map((l) => l.href)).toEqual(['/admin/brownlow', '/admin/coaches', '/admin/draft', '/admin/season-lists', '/admin/fixtures', '/admin/awards', '/admin/records']);
    expect(groups.find((g) => g.id === 'operations')?.links.map((l) => l.href)).toEqual(['/admin/audit']);
  });

  it('lists the audit trail last in Operations for a super admin, and never for a contributor (AFLDB-ISSUE-157)', () => {
    // Gated on operations.audit.read, the capability the route's
    // requireCapability guard enforces; the link is furniture, the guard is
    // the boundary.
    const operations = adminNavFor({ role: 'super_admin', canManageAdmins: false })
      .find((g) => g.id === 'operations');
    expect(operations?.links.at(-1)).toMatchObject({ href: '/admin/audit', label: 'Audit trail' });
    expect(hrefsFor({ role: 'admin', canManageAdmins: false })).toContain('/admin/audit');
    expect(hrefsFor({ role: 'contributor', canManageAdmins: false })).not.toContain('/admin/audit');
  });

  it('gives a super admin every group, in the runbook\'s section order', () => {
    expect(idsFor({ role: 'super_admin', canManageAdmins: false })).toEqual([
      'overview', 'data', 'acquisition', 'people', 'site', 'operations', 'account',
    ]);
  });

  it('shows the Brownlow link to every staff role above contributor, and never to a contributor', () => {
    // Gated on data.brownlow.read (ADMIN_AND_UP), the same capability the
    // route's requireCapability guard enforces.
    expect(hrefsFor({ role: 'admin', canManageAdmins: false })).toContain('/admin/brownlow');
    expect(hrefsFor({ role: 'super_admin', canManageAdmins: false })).toContain('/admin/brownlow');
    expect(hrefsFor({ role: 'contributor', canManageAdmins: false })).not.toContain('/admin/brownlow');
  });

  it('keeps the Data group in section order: data editor, Brownlow, player links, coaches, draft, season lists, fixtures, awards, special records', () => {
    const data = adminNavFor({ role: 'super_admin', canManageAdmins: false }).find((g) => g.id === 'data');
    expect(data?.links.map((l) => l.href)).toEqual([
      '/admin/data-editor', '/admin/brownlow', '/admin/player-links', '/admin/coaches', '/admin/draft', '/admin/season-lists', '/admin/fixtures', '/admin/awards', '/admin/records',
    ]);
  });

  it('shows Special records to an admin and never to a contributor (AFLDB-ISSUE-167 §9)', () => {
    // ONE Data entry for both families, not two: /admin/records carries the
    // domain cards, and first-kick goal and after-the-siren are subroutes
    // (§10.1). Gated on data.specialRecords.read, the same capability all
    // five routes enforce on arrival -- the link is furniture, the guard is
    // the boundary.
    expect(hrefsFor({ role: 'admin', canManageAdmins: false })).toContain('/admin/records');
    expect(hrefsFor({ role: 'super_admin', canManageAdmins: false })).toContain('/admin/records');
    expect(hrefsFor({ role: 'contributor', canManageAdmins: false })).not.toContain('/admin/records');
    const hrefs = hrefsFor({ role: 'super_admin', canManageAdmins: false });
    for (const family of ['/admin/records/first-kick-goal', '/admin/records/after-the-siren']) {
      expect(hrefs, 'the two families are subroutes, never their own nav entries').not.toContain(family);
    }
  });

  it('shows Awards & honours to an admin and never to a contributor (AFLDB-ISSUE-165 §5.2)', () => {
    // data.awards.read is ADMIN_AND_UP, the same capability /admin/awards
    // enforces on arrival. An Admin browses; only a Super Admin can mutate,
    // and that is enforced per action, not by hiding the link.
    expect(hrefsFor({ role: 'admin', canManageAdmins: false })).toContain('/admin/awards');
    expect(hrefsFor({ role: 'super_admin', canManageAdmins: false })).toContain('/admin/awards');
    expect(hrefsFor({ role: 'contributor', canManageAdmins: false })).not.toContain('/admin/awards');
  });

  it('lists only current-season acquisition for a super admin: the legacy file intake link is retired (AFLDB V2 Stage 5)', () => {
    const groups = adminNavFor({ role: 'super_admin', canManageAdmins: false });
    const acquisition = groups.find((g) => g.id === 'acquisition');
    expect(acquisition?.links.map((l) => l.href)).toEqual(['/admin/current-season']);
  });

  it('lists the operations centre right after the dashboard for an admin and a super admin, and never legacy file intake (AFLDB V2 Stage 5)', () => {
    for (const role of ['admin', 'super_admin'] as const) {
      const groups = adminNavFor({ role, canManageAdmins: false });
      expect(groups.find((g) => g.id === 'overview')?.links).toEqual([
        { href: '/admin', label: 'Dashboard', exact: true },
        { href: '/admin/operations', label: 'Operations centre', exact: undefined },
      ]);
      const hrefs = hrefsFor({ role, canManageAdmins: false });
      expect(hrefs, role).toContain('/admin/operations');
      expect(hrefs, role).not.toContain('/admin/upload');
      expect(groups.flatMap((g) => g.links.map((l) => l.label)), role).not.toContain('Legacy file intake');
    }
    // Launch F: the contributor branch lists only their own password; the retired upload is gone.
    const contributor = hrefsFor({ role: 'contributor', canManageAdmins: false });
    expect(contributor).toEqual(['/admin/password']);
    expect(contributor).not.toContain('/admin/operations');
  });

  it('always keeps the account group last, for every non-contributor role', () => {
    for (const role of ['admin', 'super_admin'] as const) {
      const groups = adminNavFor({ role, canManageAdmins: false });
      expect(groups.at(-1)).toMatchObject({ id: 'account', links: [{ href: '/admin/password' }] });
    }
  });
});

describe('isCurrentAdminPath', () => {
  it('matches an exact link only at its own pathname, never a nested one', () => {
    const link = { href: '/admin', label: 'Dashboard', exact: true };
    expect(isCurrentAdminPath('/admin', link)).toBe(true);
    expect(isCurrentAdminPath('/admin/upload', link)).toBe(false);
  });

  it('matches a non-exact link at its own path and any path nested under it', () => {
    const link = { href: '/admin/player-links', label: 'Player links' };
    expect(isCurrentAdminPath('/admin/player-links', link)).toBe(true);
    expect(isCurrentAdminPath('/admin/player-links/123', link)).toBe(true);
    expect(isCurrentAdminPath('/admin/data-editor', link)).toBe(false);
  });
});

/**
 * The canonical auth_audit_log writer, in both its forms (AFLDB-ISSUE-119 §8/§9).
 *
 * `audit()` writes on the auth pool and commits on its own connection.
 * The NL telemetry clear cannot use it: §8 requires the deletion and its
 * audit row to commit together or not at all, and a pooled INSERT would
 * happily survive a rolled-back deletion — or be missing from a
 * committed one. `auditInTransaction()` is that form. These tests are
 * DB-free: the transaction handle is a fake tagged template, so what is
 * proven is which handle the row is written on and what lands in it.
 */
describe('auth_audit_log writer', () => {
  /** Stands in for an authSql.begin() handle: records each tagged-template call. */
  function fakeTx(failure?: Error): { tx: postgres.TransactionSql; queries: CapturedQuery[] } {
    const queries: CapturedQuery[] = [];
    const handle = (strings: TemplateStringsArray, ...values: unknown[]) => {
      queries.push({ strings: [...strings], values });
      return failure ? Promise.reject(failure) : Promise.resolve([]);
    };
    handle.json = jsonParameter;
    const tx = handle as unknown as postgres.TransactionSql;
    return { tx, queries };
  }

  const admin = { userId: 9, label: 'super@example.test' };

  beforeEach(() => {
    poolQueries.length = 0;
    requestHeaders.forwardedFor = null;
    requestHeaders.outsideRequestScope = false;
  });

  it('writes the row on the caller\'s transaction and never on the pool', async () => {
    const { tx, queries } = fakeTx();

    await auditInTransaction(tx, 'nl_search.telemetry_cleared', { deletedLogRows: 412 }, admin);

    // The whole point of the variant: one INSERT, on the handle it was
    // given, so it commits with the mutation or rolls back with it.
    expect(queries).toHaveLength(1);
    expect(queries[0].strings.join('?')).toContain('INSERT INTO auth_audit_log');
    expect(poolQueries).toHaveLength(0);
  });

  it('preserves actor id, email label, action, detail and request IP', async () => {
    // One trusted proxy hop: the last X-Forwarded-For entry is Caddy's own
    // observation, and the earlier entry is whatever the client claimed.
    requestHeaders.forwardedFor = '203.0.113.9, 198.51.100.7';
    const { tx, queries } = fakeTx();

    await auditInTransaction(tx, 'nl_search.telemetry_cleared', { deletedLogRows: 412 }, admin);

    expect(queries[0].values).toEqual([
      9,
      'super@example.test',
      'nl_search.telemetry_cleared',
      jsonParameter({ deletedLogRows: 412 }),
      '198.51.100.7',
    ]);
  });

  it('nulls the actor columns, the detail and an unavailable IP, as the pooled form does', async () => {
    requestHeaders.outsideRequestScope = true;
    const { tx, queries } = fakeTx();

    await auditInTransaction(tx, 'admin.logout', null, {});

    // A missing log column must not fail the action it is recording.
    expect(queries[0].values).toEqual([null, null, 'admin.logout', null, null]);
  });

  it('leaves audit() writing on the pool, unchanged', async () => {
    requestHeaders.forwardedFor = '198.51.100.7';
    const { queries } = fakeTx();

    await audit('nl_search.reviewed', { searchLogId: 5 }, admin);

    expect(poolQueries).toHaveLength(1);
    expect(poolQueries[0].values).toEqual([
      9, 'super@example.test', 'nl_search.reviewed', jsonParameter({ searchLogId: 5 }), '198.51.100.7',
    ]);
    expect(queries).toHaveLength(0);
  });

  it('emits identical SQL from both forms, because there is only one INSERT', async () => {
    const { tx, queries } = fakeTx();

    await audit('admin.login', null, admin);
    await auditInTransaction(tx, 'admin.login', null, admin);

    // If these ever diverge, the trail has two writers that disagree about
    // its shape — which is the reason the SQL is not duplicated.
    expect(queries[0].strings).toEqual(poolQueries[0].strings);
    expect(queries[0].values).toEqual(poolQueries[0].values);
  });

  it('binds detail as a jsonb OBJECT, not a jsonb string, on both forms (AFLDB-ISSUE-119)', async () => {
    // The defect this pins: `${JSON.stringify(detail)}` bound a STRING, and
    // postgres.js then applied its own jsonb serializer -- JSON.stringify --
    // to that string, so the row stored a jsonb string scalar. Live evidence
    // was auth_audit_log id 632: jsonb_typeof(detail) = 'string' and
    // detail->>'deletedLogRows' NULL, on a clear that really did delete 4953
    // rows. Migration 048 repaired the same defect in nl_search_log.
    const detail = { deletedLogRows: 4953, retainedLogRows: 0 };
    const { tx, queries } = fakeTx();

    await auditInTransaction(tx, 'nl_search.telemetry_cleared', detail, admin);
    await audit('nl_search.telemetry_cleared', detail, admin);

    for (const bound of [queries[0].values[3], poolQueries[0].values[3]]) {
      const parameter = bound as { type: number; value: unknown };

      // Not a pre-encoded string, and carrying the jsonb OID so the driver
      // encodes it once rather than a second time.
      expect(typeof bound).not.toBe('string');
      expect(parameter.type).toBe(3802);
      expect(parameter.value).toEqual(detail);

      // What actually reaches PostgreSQL is the driver's single
      // JSON.stringify of parameter.value, and that text is what the server
      // parses into the column. Parsing it here is jsonb_typeof(): an object
      // under the fix, the quoted string scalar under the defect.
      const wire = JSON.stringify(parameter.value);
      const parsed = JSON.parse(wire);
      expect(typeof parsed).toBe('object');
      expect(parsed).toEqual(detail);
      expect(parsed.deletedLogRows).toBe(4953);
    }
  });

  it('propagates a failed insert instead of swallowing it, so the caller rolls back', async () => {
    const { tx } = fakeTx(new Error('audit unavailable'));

    // No try/catch, deliberately: the database must not be able to hold
    // the deletion without its audit row.
    await expect(
      auditInTransaction(tx, 'nl_search.telemetry_cleared', { deletedLogRows: 412 }, admin),
    ).rejects.toThrow('audit unavailable');
  });
});

/*
 * ---------------------------------------------------------------------------
 * Capability enforcement source contract (AFLDB-ISSUE-158, ISSUE-156 P2).
 *
 * The capability table in src/lib/auth/capabilities.ts is only authoritative
 * while every admin boundary actually consults it. These tests read the
 * source under src/app/admin and fail on drift: a capability declared but
 * enforced nowhere, an admin page / route handler / Server Action that does
 * something before its guard or has no guard, a role guard kept somewhere
 * policy did not name, or a capability that admits a viewer the role guard
 * it replaced would have turned away.
 * ---------------------------------------------------------------------------
 */

const REPO = process.cwd();
const ADMIN_ROOT = join(REPO, 'src', 'app', 'admin');

/** A repo-relative, forward-slash path, whatever the host's separator. */
const repoPath = (file: string): string => relative(REPO, file).split(sep).join('/');

/** Sources are read as LF whatever the checkout's line endings are. */
const readSource = (file: string): string => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

/** The `Capability` union, read from the file that declares it. */
function declaredCapabilities(): string[] {
  const source = readSource(join(REPO, 'src', 'lib', 'auth', 'capabilities.ts'));
  const union = source.match(/export type Capability =([\s\S]*?);/);
  if (!union) throw new Error('export type Capability not found in capabilities.ts');
  return [...union[1].matchAll(/'([A-Za-z]+(?:\.[A-Za-z]+)+)'/g)].map((m) => m[1]);
}

const DECLARED_CAPABILITIES = declaredCapabilities();

type BoundaryKind = 'page' | 'route' | 'action';
type Boundary = { path: string; kind: BoundaryKind; source: string };

/**
 * Every server boundary under src/app/admin: each page.tsx, each route.ts
 * and each module whose first statement is 'use server'. Components,
 * layouts, loading states and pure models are not boundaries.
 */
function adminBoundaries(): Boundary[] {
  const USE_SERVER = /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*'use server';/;
  return walk(ADMIN_ROOT).flatMap((file): Boundary[] => {
    const name = basename(file);
    if (!/\.tsx?$/.test(name)) return [];
    const source = readSource(file);
    const path = repoPath(file);
    if (name === 'page.tsx') return [{ path, kind: 'page', source }];
    if (name === 'route.ts') return [{ path, kind: 'route', source }];
    if (USE_SERVER.test(source)) return [{ path, kind: 'action', source }];
    return [];
  });
}

const BOUNDARIES = adminBoundaries();
const boundary = (path: string): Boundary | undefined => BOUNDARIES.find((b) => b.path === path);

const CAPABILITY_GUARD = 'requireCapability';
const ROLE_GUARDS = ['requireAdmin', 'requireSuperAdmin', 'requireUploader', 'requireAdminManager', 'requireSignedIn'] as const;
type RoleGuard = (typeof ROLE_GUARDS)[number];
const ROLE_GUARD_CALL = /\bawait\s+(requireAdmin|requireSuperAdmin|requireUploader|requireAdminManager|requireSignedIn)\(/g;

/**
 * Where a role guard is still the boundary, and why. Anything not listed
 * here must be guarded by requireCapability() alone; anything listed here
 * must still call exactly the guards named. Both directions are asserted,
 * so this list can neither grow nor go stale quietly.
 */
const RETAINED_ROLE_GUARDS: Record<string, { guards: RoleGuard[]; because: string }> = {
  'src/app/admin/page.tsx': {
    guards: ['requireAdmin'],
    because: 'the dashboard is every admin\'s landing page; no capability names it',
  },
  'src/app/admin/submissions/[id]/actions.ts': {
    guards: ['requireAdmin', 'requireSuperAdmin'],
    because: 'submission validation (admin) and approval/promotion (super admin) have no capability; '
      + 'acquisition.legacyIntake is ALL_STAFF and would be weaker',
  },
  'src/app/admin/admins/lifecycle-actions.ts': {
    guards: ['requireSuperAdmin'],
    because: 'ISSUE-156 §11 P2 keeps the explicit super-admin boundary and asserts '
      + 'people.admins.lifecycle beside it, not instead of it',
  },
  'src/app/admin/admins/delete-actions.ts': {
    guards: ['requireSuperAdmin'],
    because: 'permanent deletion (ISSUE-452) keeps the same explicit super-admin boundary as the lifecycle '
      + 'actions, with people.admins.lifecycle asserted beside it',
  },
  'src/app/admin/password/page.tsx': {
    guards: ['requireSignedIn'],
    because: 'the one page an account holding a temporary password may reach',
  },
  'src/app/admin/password/actions.ts': {
    guards: ['requireSignedIn'],
    because: 'changeOwnPassword: the action behind that page, same reason',
  },
};

/**
 * Boundaries that run before a staff session exists or that touch nothing:
 * exempt from the guard-first rule, and asserted to stay guard-free so a
 * stale entry here is noticed.
 */
const PRE_AUTH_BOUNDARIES: Record<string, string> = {
  'src/app/admin/login/page.tsx': 'the sign-in form',
  'src/app/admin/login/actions.ts': 'adminLogin creates the session every guard checks',
  'src/app/admin/invite/[token]/page.tsx': 'enrolment by invite token, before an account exists',
  'src/app/admin/invite/[token]/actions.ts': 'beginEnrolment / confirmEnrolment, token-authenticated',
  'src/app/admin/logout-action.ts': 'ends the session; reads it only to name the audit row',
  'src/app/admin/grid-solver/page.tsx': 'a permanent redirect to /grid-solver that reads nothing',
  'src/app/admin/preview-exit-action.ts': 'removes only the caller\'s own preview cookies; must work after the session or claim has ended',
  'src/app/admin/[...missing]/page.tsx': 'answers notFound() for an unmatched staff URL; reads nothing',
};

type TopLevelFn = { name: string; exported: boolean; chunk: string };

/**
 * Every top-level `async function` in a module, exported or not, with the
 * text from its declaration to the first line that is exactly `}` -- its
 * closing brace in formatted source (a props type closing with `}: {` or
 * `}) {` is not). An under-read chunk can only fail the test, never pass
 * it, because the guard has to be the first thing the chunk awaits.
 */
function topLevelAsyncFunctions(source: string): TopLevelFn[] {
  return [...source.matchAll(/^(export\s+)?(?:default\s+)?async\s+function\s+(\w+)/gm)].map((m) => {
    const rest = source.slice(m.index ?? 0);
    const close = rest.search(/\n\}[ \t]*(?:\n|$)/);
    return { name: m[2], exported: Boolean(m[1]), chunk: close === -1 ? rest : rest.slice(0, close) };
  });
}

/**
 * The guard a function reaches before it awaits anything else, or null.
 * Un-awaited calls to anything but a local async function (Number(),
 * formData.get(), parsers) are allowed ahead of it; awaiting Next's async
 * `params` / `searchParams` props is allowed; an un-awaited or awaited call
 * into a local async function is followed, so `return runX(...)` wrappers
 * are judged by what runX does first.
 */
function firstGuard(fn: TopLevelFn, locals: Map<string, TopLevelFn>, depth = 0): string | null {
  if (depth > 3) return null;
  const body = fn.chunk.slice(fn.chunk.indexOf('(') + 1);
  const steps = /\bawait\s+([A-Za-z_$][\w$.]*)\s*(\()?|(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g;
  for (const step of body.matchAll(steps)) {
    if (step[1] !== undefined) {
      const target = step[1];
      const isCall = step[2] === '(';
      if (isCall && (target === CAPABILITY_GUARD || (ROLE_GUARDS as readonly string[]).includes(target))) return target;
      if (isCall && locals.has(target)) return firstGuard(locals.get(target)!, locals, depth + 1);
      if (!isCall && /^(params|searchParams|props\.\w+)$/.test(target)) continue;
      return null;
    }
    const callee = step[3];
    if (locals.has(callee) && callee !== fn.name) return firstGuard(locals.get(callee)!, locals, depth + 1);
  }
  return null;
}

/**
 * The capability literals named by every awaited requireCapability() call
 * in a source. Awaited, so a comment that mentions the call cannot stand in
 * for the code that makes it.
 */
function enforcedCapabilities(source: string): string[] {
  // A capability name is dotted (`group.name[.verb]`); the un-dotted
  // literal in a ternary's condition (`action === 'saveDraft' ? … : …`) is
  // not one.
  return [...source.matchAll(/\bawait\s+requireCapability\(\s*([\s\S]*?)\)/g)]
    .flatMap((call) => [...call[1].matchAll(/'([A-Za-z]+(?:\.[A-Za-z]+)+)'/g)].map((m) => m[1]));
}

describe('capability enforcement contract (AFLDB-ISSUE-158)', () => {
  it('finds the admin boundaries it is about to check', () => {
    // A walker that silently found nothing would make every rule below
    // vacuous, so the shape of the area is pinned first.
    expect(BOUNDARIES.length).toBeGreaterThanOrEqual(40);
    expect(BOUNDARIES.filter((b) => b.kind === 'page').length).toBeGreaterThanOrEqual(20);
    expect(BOUNDARIES.filter((b) => b.kind === 'route').length).toBeGreaterThanOrEqual(4);
    expect(BOUNDARIES.filter((b) => b.kind === 'action').length).toBeGreaterThanOrEqual(15);
    expect(DECLARED_CAPABILITIES.length).toBeGreaterThanOrEqual(18);
  });

  it('enforces every declared capability at a real page, route or action boundary', () => {
    const enforced = new Set(BOUNDARIES.flatMap((b) => enforcedCapabilities(b.source)));
    const unenforced = DECLARED_CAPABILITIES.filter((capability) => !enforced.has(capability));
    expect(unenforced, 'declared in capabilities.ts but no boundary calls requireCapability() with it').toEqual([]);
    const undeclared = [...enforced].filter((capability) => !DECLARED_CAPABILITIES.includes(capability));
    expect(undeclared, 'named by requireCapability() but absent from the Capability union').toEqual([]);
  });

  it('guards every admin page, route handler and Server Action before it awaits anything else', () => {
    const failures: string[] = [];
    for (const b of BOUNDARIES) {
      if (b.path in PRE_AUTH_BOUNDARIES) continue;
      const allowed = new Set<string>([CAPABILITY_GUARD, ...(RETAINED_ROLE_GUARDS[b.path]?.guards ?? [])]);
      const fns = topLevelAsyncFunctions(b.source);
      const locals = new Map(fns.map((fn) => [fn.name, fn]));
      const entryPoints = fns.filter((fn) => fn.exported);
      if (entryPoints.length === 0) failures.push(`${b.path}: no exported async function found`);
      for (const fn of entryPoints) {
        const guard = firstGuard(fn, locals);
        if (guard === null) failures.push(`${b.path}: ${fn.name} awaits something before any guard, or has none`);
        else if (!allowed.has(guard)) failures.push(`${b.path}: ${fn.name} is guarded by ${guard}(), which policy does not retain there`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('keeps a role guard only where policy names it, and every guard policy names', () => {
    const strays: string[] = [];
    for (const b of BOUNDARIES) {
      const used = [...new Set([...b.source.matchAll(ROLE_GUARD_CALL)].map((m) => m[1]))].sort();
      const retained = RETAINED_ROLE_GUARDS[b.path];
      if (retained === undefined) {
        if (used.length > 0) strays.push(`${b.path}: ${used.join(', ')} not retained by policy`);
        continue;
      }
      const expected = [...retained.guards].sort();
      if (used.join() !== expected.join()) {
        strays.push(`${b.path}: calls [${used.join(', ')}], policy retains [${expected.join(', ')}] because ${retained.because}`);
      }
    }
    expect(strays).toEqual([]);
    for (const path of Object.keys(RETAINED_ROLE_GUARDS)) {
      expect(boundary(path), `${path} is listed as retaining a role guard but is not an admin boundary`).toBeDefined();
    }
  });

  it('lists the pre-auth surfaces exactly, and none of them has grown a guard', () => {
    for (const [path, why] of Object.entries(PRE_AUTH_BOUNDARIES)) {
      const b = boundary(path);
      expect(b, `${path} (${why}) is listed as pre-auth but is not an admin boundary`).toBeDefined();
      expect(enforcedCapabilities(b!.source), `${path} now calls requireCapability(); drop it from the pre-auth list`).toEqual([]);
      expect([...b!.source.matchAll(ROLE_GUARD_CALL)].map((m) => m[1]),
        `${path} now calls a role guard; drop it from the pre-auth list`).toEqual([]);
    }
  });

  it('guards the site-design preview start with requireCapability(site.settings) and leaves exit guard-free', () => {
    // AFLDB-ISSUE-388: starting a preview is a publication-adjacent act and
    // is gated like the settings it sits beside; exiting must work after the
    // session or claim has ended, so it is a listed pre-auth boundary.
    const start = boundary('src/app/admin/settings/preview-actions.ts');
    expect(start, 'preview-actions.ts is not an admin boundary').toBeDefined();
    expect(enforcedCapabilities(start!.source)).toEqual(['site.settings']);
    expect(PRE_AUTH_BOUNDARIES).not.toHaveProperty(['src/app/admin/settings/preview-actions.ts']);
    expect(boundary('src/app/admin/preview-exit-action.ts'), 'exit action missing').toBeDefined();
  });

  it('asserts people.admins.lifecycle beside requireSuperAdmin(), never instead of it', () => {
    const b = boundary('src/app/admin/admins/lifecycle-actions.ts');
    expect(b).toBeDefined();
    // The role guard first, then the capability, with nothing but comments
    // between them: ISSUE-156 §11 P2's worked example.
    expect(b!.source).toMatch(
      /await requireSuperAdmin\(\);\n(?:[ \t]*\/\/[^\n]*\n)*[ \t]*await requireCapability\('people\.admins\.lifecycle'\);/,
    );
  });

  it('leaves the shared account-list actions on the door every admin may open', () => {
    // revokeSession decides who-may-revoke-whom per target; the door is the
    // list every admin may read, exactly the boundary requireAdmin() drew.
    expect(boundary('src/app/admin/admins/actions.ts')?.source).toContain("requireCapability('people.admins.read')");
  });

  it('enforces the capabilities the sidebar shows, so a hidden link is never the only gate', () => {
    // Every capability nav-model.ts gates a link on is enforced by the
    // route the link points at; the walker's coverage of every boundary is
    // what makes the sidebar furniture rather than a gate.
    const navModel = readSource(join(ADMIN_ROOT, 'nav-model.ts'));
    const linked = [...navModel.matchAll(/href: '([^']+)'[^\n]*capability: '([A-Za-z.]+)'/g)];
    expect(linked.length).toBeGreaterThanOrEqual(14);
    for (const [, href, capability] of linked) {
      const page = boundary(`src/app${href}/page.tsx`);
      expect(page, `${href} is linked in the nav but has no page.tsx`).toBeDefined();
      expect(enforcedCapabilities(page!.source), `${href} does not enforce ${capability}`).toContain(capability);
    }
  });
});

/**
 * The role guard each capability stands for. Read as: "requireCapability(X)
 * admits exactly the viewers <guard>() admitted". Typed as a Record so a new
 * capability fails the typecheck until it is placed; checked below so no
 * capability is looser OR tighter than the guard the routes used to call.
 */
const EQUIVALENT_ROLE_GUARD: Record<Capability, 'requireUploader' | 'requireAdmin' | 'requireSuperAdmin' | 'requireAdminManager'> = {
  'data.playerLinks': 'requireSuperAdmin',
  'data.dataEditor': 'requireSuperAdmin',
  'data.brownlow.read': 'requireAdmin',
  'data.brownlow.draft': 'requireAdmin',
  'data.brownlow.finalise': 'requireSuperAdmin',
  'data.coaches.read': 'requireAdmin',
  'data.coaches.edit': 'requireSuperAdmin',
  'data.draft.read': 'requireAdmin',
  'data.draft.edit': 'requireSuperAdmin',
  'data.seasonLists.read': 'requireAdmin',
  'data.seasonLists.edit': 'requireSuperAdmin',
  'data.fixtures.read': 'requireAdmin',
  'data.fixtures.edit': 'requireSuperAdmin',
  // AFLDB-ISSUE-165 §7. The three creators this domain takes over from
  // /admin/data-editor were data.dataEditor, itself requireSuperAdmin, so the
  // edit half narrows the surface without widening the population.
  'data.awards.read': 'requireAdmin',
  'data.awards.edit': 'requireSuperAdmin',
  // AFLDB-ISSUE-167 D-4. Reading a curated special record widens nothing: the
  // facts are already public pages. Correcting, suppressing, reinstating,
  // replacing or creating one becomes a public fact immediately with no draft
  // stage, so the edit half is a super admin's -- the same reasoning as
  // data.awards.edit / data.coaches.edit / data.draft.edit.
  'data.specialRecords.read': 'requireAdmin',
  'data.specialRecords.edit': 'requireSuperAdmin',
  'acquisition.legacyIntake': 'requireUploader',
  'acquisition.currentSeason': 'requireSuperAdmin',
  'people.betaAccess': 'requireAdmin',
  'people.admins.read': 'requireAdmin',
  'people.admins.manage': 'requireAdminManager',
  'people.admins.lifecycle': 'requireSuperAdmin',
  'site.content': 'requireSuperAdmin',
  'site.settings': 'requireSuperAdmin',
  'operations.queryBuilder': 'requireSuperAdmin',
  'operations.dbHealth': 'requireSuperAdmin',
  'operations.appHealth': 'requireSuperAdmin',
  'operations.nlTelemetry': 'requireSuperAdmin',
  'operations.audit.read': 'requireAdmin',
  // AFLDB V2 Stage 5 (plan D9): read-only operations centre views, any Admin.
  'operations.centre.read': 'requireAdmin',
};

/** What each role guard in session.ts admits, restated from its source. */
function roleGuardAdmits(guard: (typeof EQUIVALENT_ROLE_GUARD)[Capability], viewer: CapabilityViewer): boolean {
  switch (guard) {
    case 'requireUploader': return true;
    case 'requireAdmin': return viewer.role !== 'contributor';
    case 'requireSuperAdmin': return viewer.role === 'super_admin';
    case 'requireAdminManager':
      return viewer.role !== 'contributor' && (viewer.role === 'super_admin' || viewer.canManageAdmins);
  }
}

const ROLES: CapabilityViewer['role'][] = ['contributor', 'admin', 'super_admin'];
const EVERY_VIEWER: CapabilityViewer[] = ROLES.flatMap((role) => [
  { role, canManageAdmins: false },
  { role, canManageAdmins: true },
]);

describe('capabilities are exactly as strict as the role guards they replaced (AFLDB-ISSUE-158)', () => {
  it('places every declared capability', () => {
    expect(Object.keys(EQUIVALENT_ROLE_GUARD).sort()).toEqual([...DECLARED_CAPABILITIES].sort());
  });

  it.each(Object.entries(EQUIVALENT_ROLE_GUARD))('%s admits the same viewers as %s()', (capability, guard) => {
    for (const viewer of EVERY_VIEWER) {
      expect(
        hasCapability(viewer, capability as Capability),
        `${capability} for ${viewer.role}${viewer.canManageAdmins ? '+can_manage_admins' : ''}`,
      ).toBe(roleGuardAdmits(guard, viewer));
    }
  });
});

/**
 * The guard itself, end to end and without a database: the signed cookie is
 * read, the session row is looked up, the temporary-password rule runs, and
 * the capability table decides -- with the redirect targets the role guards
 * used, so no route that moved from requireAdmin() / requireSuperAdmin() /
 * requireUploader() / requireAdminManager() sends anyone somewhere new.
 */
describe('requireCapability against the real guard (AFLDB-ISSUE-158)', () => {
  const signedIn = async (
    role: CapabilityViewer['role'],
    canManageAdmins = false,
    mustChangePassword = false,
  ) => {
    process.env.AFLDB_SESSION_SECRET = 'x'.repeat(48);
    requestCookie.admin = await signClaim(
      { v: 1, kind: 'admin', sub: '5:opaque-token', exp: Math.floor(Date.now() / 1000) + 60, epoch: 1 },
      process.env.AFLDB_SESSION_SECRET,
    );
    sessionRow.row = { id: 5, email: `${role}@afldb.test`, role, canManageAdmins, mustChangePassword };
  };

  afterEach(() => {
    requestCookie.admin = null;
    sessionRow.row = null;
  });

  it.each(DECLARED_CAPABILITIES)('%s: admits the viewers the table names and bounces the rest where the role guards did', async (capability) => {
    for (const viewer of EVERY_VIEWER) {
      await signedIn(viewer.role, viewer.canManageAdmins);
      const label = `${capability} for ${viewer.role}${viewer.canManageAdmins ? '+can_manage_admins' : ''}`;
      if (hasCapability(viewer, capability as Capability)) {
        await expect(requireCapability(capability as Capability), label).resolves.toMatchObject({ id: 5, role: viewer.role });
      } else if (viewer.role === 'contributor') {
        // requireAdmin()'s bounce: the one route a contributor may reach.
        await expect(requireCapability(capability as Capability), label).rejects.toThrow(/^NEXT_REDIRECT \/admin\/upload$/);
      } else {
        // requireSuperAdmin()'s and requireAdminManager()'s bounce: the dashboard.
        await expect(requireCapability(capability as Capability), label).rejects.toThrow(/^NEXT_REDIRECT \/admin$/);
      }
    }
  });

  it('sends an anonymous caller to the login form, whatever the capability', async () => {
    requestCookie.admin = null;
    sessionRow.row = null;
    await expect(requireCapability('acquisition.legacyIntake')).rejects.toThrow(/^NEXT_REDIRECT \/admin\/login$/);
  });

  it('sends an outstanding temporary password to the change-password page before any capability is consulted', async () => {
    // The widest capability there is, held by a super admin: still bounced,
    // because requireUploader()'s rule runs first exactly as it did under
    // every role guard.
    await signedIn('super_admin', false, true);
    await expect(requireCapability('acquisition.legacyIntake')).rejects.toThrow(/^NEXT_REDIRECT \/admin\/password$/);
  });

  it('turns a delegated contributor away from admin management at the guard, not only in the table', async () => {
    await signedIn('contributor', true);
    await expect(requireCapability('people.admins.manage')).rejects.toThrow(/^NEXT_REDIRECT \/admin\/upload$/);
  });
});

/**
 * AFLDB-ISSUE-345: the configurable-audience guard behind /grid-solver,
 * against the real session guard. Before the fix a super admin holding a
 * temporary password resolved here (the default audience is super_admin)
 * and reached the solver's queries; it must now be sent to /admin/password
 * exactly as every /admin route sends it.
 */
describe('requireAudience against the real guard (AFLDB-ISSUE-345)', () => {
  const signedIn = async (role: 'admin' | 'super_admin', mustChangePassword = false) => {
    process.env.AFLDB_SESSION_SECRET = 'x'.repeat(48);
    requestCookie.admin = await signClaim(
      { v: 1, kind: 'admin', sub: '5:opaque-token', exp: Math.floor(Date.now() / 1000) + 60, epoch: 1 },
      process.env.AFLDB_SESSION_SECRET,
    );
    sessionRow.row = { id: 5, email: `${role}@afldb.test`, role, canManageAdmins: false, mustChangePassword };
  };

  beforeEach(() => { poolQueries.length = 0; });
  afterEach(() => {
    requestCookie.admin = null;
    sessionRow.row = null;
  });

  it('public: admits anyone with no session lookup at all', async () => {
    await signedIn('super_admin', true);
    await expect(requireAudience('public')).resolves.toBeNull();
    expect(poolQueries).toHaveLength(0);
  });

  it('sends a signed-out caller to the login form', async () => {
    await expect(requireAudience('super_admin')).rejects.toThrow(/^NEXT_REDIRECT \/admin\/login$/);
  });

  it('sends a revoked, expired or disabled session (no live row) to the login form', async () => {
    await signedIn('super_admin');
    sessionRow.row = null;
    await expect(requireAudience('admin')).rejects.toThrow(/^NEXT_REDIRECT \/admin\/login$/);
  });

  it('answers an under-ranked session with a 404', async () => {
    await signedIn('admin');
    await expect(requireAudience('super_admin')).rejects.toThrow(/^NEXT_NOT_FOUND$/);
  });

  it('admits a sufficiently ranked normal session', async () => {
    await signedIn('super_admin');
    await expect(requireAudience('super_admin')).resolves.toMatchObject({ id: 5, role: 'super_admin' });
    await signedIn('admin');
    await expect(requireAudience('admin')).resolves.toMatchObject({ id: 5, role: 'admin' });
  });

  it('sends a forced-change account to /admin/password at the default restricted audience', async () => {
    await signedIn('super_admin', true);
    await expect(requireAudience('super_admin')).rejects.toThrow(/^NEXT_REDIRECT \/admin\/password$/);
    await signedIn('admin', true);
    await expect(requireAudience('admin')).rejects.toThrow(/^NEXT_REDIRECT \/admin\/password$/);
  });

  it('runs the forced-change rule before the role comparison', async () => {
    await signedIn('admin', true);
    await expect(requireAudience('super_admin')).rejects.toThrow(/^NEXT_REDIRECT \/admin\/password$/);
  });

  it('the Grid Solver page calls the guard before any solver query', () => {
    const source = readSource(join(REPO, 'src', 'app', 'grid-solver', 'page.tsx'));
    const guard = source.indexOf('await requireAudience(gridAudience);');
    expect(guard).toBeGreaterThan(0);
    for (const query of ['getClubOrganizationOptions()', 'getPlayerNames(', 'solveCellSummary(', 'solveCellRows(']) {
      const at = source.indexOf(query);
      if (at >= 0) expect(at, query).toBeGreaterThan(guard);
    }
    // The audience setting read is the only query allowed ahead of it.
    expect(source.slice(source.indexOf('export default async function'), guard))
      .not.toMatch(/get(Club|Venue|Award|Coach|Player)\w*\(|solveCell/);
  });
});

/**
 * ---------------------------------------------------------------------------
 * Denial must reach the HTTP layer (AFLDB-ISSUE-166).
 *
 * Every guard above denies with `redirect()`, and Next can only turn that
 * into a 307 + Location while the response status is still unsent. A
 * route-level `loading.tsx` is a Suspense boundary: React commits the shell
 * -- status line included -- as soon as the fallback is available, which is
 * BEFORE the page component, and therefore before its guard, has run. The
 * redirect then arrives too late to be a status code, and Next degrades it
 * to `<meta id="__next-page-redirect" http-equiv="refresh" content="1;url=…">`
 * inside a 200 OK body (next/dist/server/app-render/make-get-server-inserted-html.js).
 *
 * A browser obeys that tag, so navigation still denies -- one second later.
 * `fetch()`, curl, a crawler or a monitor obeys nothing and records a denied
 * admin route as a success. Measured on DEV build 77c03e9: a plain admin
 * GETting /admin/settings received 200 with `.admin-main` = "Loading…".
 *
 * No data escaped, and the contract above is why: every boundary guards
 * before it awaits anything else, so the denial path issues no privileged
 * query. That makes this a denial-signalling defect rather than a bypass --
 * but it also removes the framework's status-code safety net, leaving that
 * hand-kept ordering as the only thing between a denial and a disclosure.
 *
 * So the rule is structural: nothing may open a Suspense boundary above an
 * admin guard. Keep pending UI below the guard (an explicit <Suspense>
 * inside a page, after its guard) or on the client (`useLinkStatus`).
 * ---------------------------------------------------------------------------
 */
describe('denial reaches the HTTP layer (AFLDB-ISSUE-166)', () => {
  it('opens no route-level loading boundary at or above any guarded admin page', () => {
    const boundaries = walk(ADMIN_ROOT)
      .filter((file) => basename(file) === 'loading.tsx')
      .map(repoPath);
    expect(
      boundaries,
      'a loading.tsx under src/app/admin commits the 200 shell before the page guard runs, '
      + 'so every redirect() denial beneath it degrades to a meta-refresh inside a 200 body. '
      + 'Put the pending UI below the guard (<Suspense> inside the page) or on the client.',
    ).toEqual([]);

    // The same boundary one segment up would cover /admin just as well.
    const ancestors = readdirSync(join(REPO, 'src', 'app'), { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name === 'loading.tsx')
      .map((entry) => `src/app/${entry.name}`);
    expect(ancestors, 'src/app/loading.tsx sits above /admin and has the same effect').toEqual([]);
  });

  it('wraps no admin layout\'s children in a Suspense boundary', () => {
    // Deleting loading.tsx and re-adding the identical boundary by hand in
    // the layout would restore the defect without restoring the filename.
    const layouts = walk(ADMIN_ROOT).filter((file) => basename(file) === 'layout.tsx');
    expect(layouts.length, 'the admin layout that draws the chrome').toBeGreaterThanOrEqual(1);
    for (const file of layouts) {
      const source = readSource(file);
      expect(
        /<(?:React\.)?Suspense[\s>]/.test(source),
        `${repoPath(file)} opens a Suspense boundary around the page tree; `
        + 'that is the loading.tsx defect under another name',
      ).toBe(false);
    }
  });

  it('still expects the guards themselves to deny by redirect, which only 307s from the shell', () => {
    // If a guard ever stops redirecting, the rule above stops being the
    // thing that matters and this suite should be revisited rather than
    // quietly kept.
    const session = readSource(join(REPO, 'src', 'lib', 'auth', 'session.ts'));
    expect(session).toContain("redirect('/admin/login')");
    expect(session).toMatch(/requireCapability[\s\S]*?redirect\(admin\.role === 'contributor' \? '\/admin\/upload' : '\/admin'\)/);
  });
});

/**
 * AFLDB-ISSUE-430. The gate sent `/seasons/2027/fixtures?club=richmond` to
 * `/beta?from=%2Fseasons%2F2027%2Ffixtures`: only the pathname was carried, so
 * an admitted visitor lost every filter. What `from` may hold is
 * src/lib/return-path.ts (tests/beta-verify.test.ts); this is the door itself.
 */
describe('the beta gate carries the requested URL to /beta (AFLDB-ISSUE-430)', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.AFLDB_BETA_GATE = 'on';
    process.env.AFLDB_SESSION_SECRET = 'issue430-test-secret-0123456789abcdef01234567';
    process.env.AFLDB_BASE_URL = 'https://site.example.test';
    delete process.env.AFLDB_BETA_EPOCH;
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  async function gate(path: string) {
    const { NextRequest } = await import('next/server');
    const { middleware } = await import('@/middleware');
    const res = await middleware(new NextRequest(`http://127.0.0.1:3100${path}`));
    const location = new URL(res.headers.get('location')!);
    return { res, location, from: location.searchParams.get('from') };
  }

  it.each([
    ['a fixture filter', '/seasons/2027/fixtures?club=richmond'],
    ['several parameters', '/match-search?club=richmond&season=2024&page=2'],
    ['a repeated key', '/advanced-search?club=richmond&club=carlton'],
    ['a + and an encoded +, & and =', '/search?q=most+goals&x=a%2Bb%26c%3Dd'],
    ['a percent-encoded non-ASCII value', '/search?q=caf%C3%A9'],
    ['an encoded # and ?', '/search?q=no%231%3F&page=3'],
    ['an encoded space, slash and emoji', '/search?q=a%20b%2Fc%F0%9F%8F%89'],
    ['a search for a URL', '/search?q=//evil.example/a'],
    ['an empty value and a bare name', '/venues/mcg/matches?season=&all'],
    ['a query on the home page', '/?club=richmond'],
    ['an ordinary page', '/players/12-some-player'],
  ])('keeps %s, encoded exactly once', async (_label, path) => {
    const { res, location, from } = await gate(path);
    expect(res.status).toBe(307);
    expect(`${location.origin}${location.pathname}`).toBe('https://site.example.test/beta');
    expect([...location.searchParams.keys()]).toEqual(['from']);
    expect(from).toBe(path);
  });

  it('sends the bare home page to a bare /beta', async () => {
    expect((await gate('/')).location.search).toBe('');
  });

  it('leaves out framework and credential parameters, and keeps the rest', async () => {
    const { from, location } = await gate('/seasons/2027/fixtures?_rsc=1abc2&club=richmond&token=SECRETVALUE');
    expect(from).toBe('/seasons/2027/fixtures?club=richmond');
    expect(location.href).not.toContain('SECRETVALUE');
    expect(location.href).not.toContain('_rsc');
  });

  it('gives up an oversized query before it gives up the page', async () => {
    expect((await gate(`/search?q=${'x'.repeat(4000)}`)).from).toBe('/search');
  });

  it('forbids every cache to keep the redirect for a URL', async () => {
    const { res } = await gate('/seasons/2027/fixtures?club=richmond');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });
});

/**
 * AFLDB-ISSUE-362 SEC-2. The beta gate runs on the edge with no database, so a
 * signed admin claim used to pass it for its whole 12 h TTL with no epoch: a
 * revoked, deactivated or password-reset admin cookie kept public access and
 * AFLDB_BETA_EPOCH (the kill switch) never reached it. Admin claims are now
 * minted at the epoch current at sign-in and held to the same minimum as a
 * beta cookie at this door, and only here.
 */
describe('the beta gate holds admin claims to the beta epoch (AFLDB-ISSUE-362 SEC-2)', () => {
  const SECRET = 'sec2-test-secret-0123456789abcdef0123456789abcd';
  const saved = { ...process.env };

  beforeEach(() => {
    process.env.AFLDB_BETA_GATE = 'on';
    process.env.AFLDB_SESSION_SECRET = SECRET;
    delete process.env.AFLDB_BETA_EPOCH;
    requestCookie.written.length = 0;
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  const inOneHour = () => Math.floor(Date.now() / 1000) + 3600;
  const adminCookie = async (epoch: number) => signClaim(
    { v: 1, kind: 'admin', sub: '42:opaque-session-token', exp: inOneHour(), epoch }, SECRET,
  );

  async function door(path: string, cookie: string) {
    const { NextRequest } = await import('next/server');
    const { middleware } = await import('@/middleware');
    const res = await middleware(new NextRequest(`http://127.0.0.1:3100${path}`, { headers: { cookie } }));
    return { status: res.status, location: res.headers.get('location'), next: res.headers.get('x-middleware-next') };
  }

  it('refuses an admin claim from before the kill switch was bumped, like a beta cookie', async () => {
    process.env.AFLDB_BETA_EPOCH = '5';
    const stale = await door('/players', `afldb_admin=${await adminCookie(1)}`);
    expect(stale.status).toBe(307);
    expect(stale.location).toContain('/beta?from=%2Fplayers');
    expect(stale.next).toBeNull();

    const betaStale = await door('/players', `afldb_beta=${await signClaim(
      { v: 1, kind: 'beta', sub: 'code:1', exp: inOneHour(), epoch: 1 }, SECRET)}`);
    expect(betaStale.status).toBe(307);
  });

  it('still admits an admin claim minted at or after the current epoch', async () => {
    process.env.AFLDB_BETA_EPOCH = '5';
    for (const epoch of [5, 6]) {
      const ok = await door('/players', `afldb_admin=${await adminCookie(epoch)}`);
      expect(ok.status, `epoch ${epoch}`).toBe(200);
      expect(ok.next).toBe('1');
    }
  });

  it('changes nothing while AFLDB_BETA_EPOCH is unset: a legacy epoch-1 admin cookie still passes', async () => {
    const ok = await door('/players', `afldb_admin=${await adminCookie(1)}`);
    expect(ok.status).toBe(200);
    expect(ok.next).toBe('1');
  });

  it('leaves /admin and its sign-in reachable for a legacy cookie, so there is no redirect loop', async () => {
    process.env.AFLDB_BETA_EPOCH = '5';
    const legacy = `afldb_admin=${await adminCookie(1)}`;
    // The admin door never applies minEpoch: the database session decides.
    expect((await door('/admin', legacy)).next).toBe('1');
    // The sign-in form and the beta page the stale claim is bounced to are
    // public paths, so a bounced admin lands somewhere that renders.
    expect((await door('/admin/login', legacy)).next).toBe('1');
    expect((await door('/beta', legacy)).next).toBe('1');
  });

  it('mints new admin claims at the current beta epoch', async () => {
    process.env.AFLDB_BETA_EPOCH = '7';
    const { setAdminSessionCookie } = await import('@/lib/auth/session');
    await setAdminSessionCookie(42, 'opaque-session-token');
    const written = requestCookie.written.find((c) => c.name === 'afldb_admin');
    expect(written).toBeDefined();
    expect(await verifyClaim(written!.value, SECRET, { kind: 'admin', minEpoch: 7 })).not.toBeNull();
    expect(await verifyClaim(written!.value, SECRET, { kind: 'admin', minEpoch: 8 })).toBeNull();
  });

  it('still sets the admin cookie when AFLDB_BETA_EPOCH is malformed, below every valid epoch (review B-01)', async () => {
    process.env.AFLDB_BETA_EPOCH = 'epoch-2';
    const { setAdminSessionCookie } = await import('@/lib/auth/session');
    await expect(setAdminSessionCookie(42, 'opaque-session-token')).resolves.toBeUndefined();
    const written = requestCookie.written.find((c) => c.name === 'afldb_admin');
    expect(written).toBeDefined();
    // /admin applies no minEpoch, so the claim still verifies there ...
    const claim = await verifyClaim(written!.value, SECRET, { kind: 'admin' });
    expect(claim).not.toBeNull();
    // ... but it cannot pass a beta door at any integer epoch, however low.
    for (const minEpoch of [-1_000_000, 0, 1, 2]) {
      expect(await verifyClaim(written!.value, SECRET, { kind: 'admin', minEpoch }), `minEpoch ${minEpoch}`).toBeNull();
    }
    // The public door itself stays fail-closed on the malformed value.
    const blocked = await door('/players', `afldb_admin=${written!.value}`);
    expect(blocked.next).toBeNull();
  });

  /**
   * Review B-05. After a bump a signed-in admin is below the current epoch: the public pages send
   * them to /beta while /admin works, and the sign-in page used to bounce them straight back to
   * /admin. The sign-in page now shows the form (and says why) for exactly that case, and only
   * that case; the form's action is the unchanged password + TOTP check, so nothing is re-minted
   * from the old claim.
   */
  describe('re-authentication of a below-epoch admin (review B-05)', () => {
    const liveAdminRow = { id: 42, email: 'a@example.test', role: 'admin' as const, canManageAdmins: false, mustChangePassword: false };

    afterEach(() => {
      requestCookie.admin = null;
      sessionRow.row = null;
    });

    async function renderLogin(): Promise<string> {
      const { default: AdminLoginPage } = await import('@/app/admin/login/page');
      const { renderToStaticMarkup } = await import('react-dom/server');
      return renderToStaticMarkup(await AdminLoginPage());
    }

    it('flags only a valid admin claim below the current epoch, with the gate on and a valid epoch', async () => {
      const { adminClaimBelowBetaEpoch } = await import('@/lib/auth/session');
      process.env.AFLDB_BETA_EPOCH = '5';

      requestCookie.admin = await adminCookie(1);
      expect(await adminClaimBelowBetaEpoch()).toBe(true);
      requestCookie.admin = await adminCookie(4);
      expect(await adminClaimBelowBetaEpoch()).toBe(true);
      for (const epoch of [5, 6]) {
        requestCookie.admin = await adminCookie(epoch);
        expect(await adminClaimBelowBetaEpoch(), `epoch ${epoch}`).toBe(false);
      }

      // No cookie, a tampered cookie, an expired claim and a beta-kind claim are not an admin claim.
      requestCookie.admin = null;
      expect(await adminClaimBelowBetaEpoch()).toBe(false);
      requestCookie.admin = `${await adminCookie(1)}x`;
      expect(await adminClaimBelowBetaEpoch()).toBe(false);
      requestCookie.admin = await signClaim(
        { v: 1, kind: 'admin', sub: '42:t', exp: Math.floor(Date.now() / 1000) - 5, epoch: 1 }, SECRET);
      expect(await adminClaimBelowBetaEpoch()).toBe(false);
      requestCookie.admin = await signClaim(
        { v: 1, kind: 'beta', sub: 'code:1', exp: inOneHour(), epoch: 1 }, SECRET);
      expect(await adminClaimBelowBetaEpoch()).toBe(false);
    });

    it('offers nothing when the gate is off or the epoch is malformed (the epoch is not what is wrong)', async () => {
      const { adminClaimBelowBetaEpoch } = await import('@/lib/auth/session');
      requestCookie.admin = await adminCookie(1);

      process.env.AFLDB_BETA_EPOCH = '5';
      process.env.AFLDB_BETA_GATE = 'off';
      expect(await adminClaimBelowBetaEpoch()).toBe(false);

      process.env.AFLDB_BETA_GATE = 'on';
      process.env.AFLDB_BETA_EPOCH = 'epoch-2';
      expect(await adminClaimBelowBetaEpoch()).toBe(false);
    });

    it('shows the sign-in form with the reason, instead of redirecting, to a signed-in admin below the epoch', async () => {
      process.env.AFLDB_BETA_EPOCH = '5';
      requestCookie.admin = await adminCookie(1);
      sessionRow.row = liveAdminRow;

      const html = await renderLogin();
      expect(html).toContain('data-testid="admin-reauth-notice"');
      expect(html).toContain('Sign in again to refresh it');
      expect(html).toContain('name="email"');
      expect(html).toContain('name="totp"');
      expect(html).toContain('href="/admin"');
    });

    it('still redirects a signed-in admin at the current epoch to /admin, and shows a signed-out visitor the plain form', async () => {
      process.env.AFLDB_BETA_EPOCH = '5';
      requestCookie.admin = await adminCookie(5);
      sessionRow.row = liveAdminRow;
      await expect(renderLogin()).rejects.toThrow('NEXT_REDIRECT /admin');

      // Gate off, or the epoch never bumped: an epoch-1 claim is current, so /admin as before.
      delete process.env.AFLDB_BETA_EPOCH;
      requestCookie.admin = await adminCookie(1);
      await expect(renderLogin()).rejects.toThrow('NEXT_REDIRECT /admin');

      // A below-epoch claim whose database session is gone/revoked is not a signed-in admin: no
      // "you are still signed in" notice, just the plain form.
      process.env.AFLDB_BETA_EPOCH = '5';
      sessionRow.row = null;
      const html = await renderLogin();
      expect(html).not.toContain('admin-reauth-notice');
      expect(html).toContain('name="password"');
    });

    it('keeps the re-authentication path a full credential check that mints at the current epoch, never from the old claim', async () => {
      const actions = readSource(join(REPO, 'src', 'app', 'admin', 'login', 'actions.ts'));
      expect(actions).toMatch(/verifyPassword\(/);
      expect(actions).toMatch(/verifyTotpStep\(/);
      expect(actions).toMatch(/issueLoginSessionInTransaction\(/);
      expect(actions).toMatch(/setAdminSessionCookie\(user\.id, pending\.token\)/);
      // The page itself imports no signing or minting function.
      const page = readSource(join(REPO, 'src', 'app', 'admin', 'login', 'page.tsx'));
      expect(page).not.toMatch(/signClaim|setAdminSessionCookie|prepareAdminSession/);
    });
  });

  it('mints at epoch 1 when AFLDB_BETA_EPOCH is unset, as before', async () => {
    const { setAdminSessionCookie } = await import('@/lib/auth/session');
    await setAdminSessionCookie(42, 'opaque-session-token');
    const written = requestCookie.written.find((c) => c.name === 'afldb_admin');
    const claim = await verifyClaim(written!.value, SECRET, { kind: 'admin' });
    expect(claim?.epoch).toBe(1);
  });
});

describe('the invite page sends its address nowhere (AFLDB-ISSUE-430)', () => {
  // 'no-referrer' would make an unscripted form post say `Origin: null`, which Next refuses for a server action.
  it('puts only the origin in a referrer, in the page and in the response header, as the e-mailed sign-in page does', async () => {
    const { metadata: verifyPageMetadata } = await import('../src/app/beta/verify/page');
    const { default: config } = await import('../next.config');
    expect([invitePageMetadata.referrer, verifyPageMetadata.referrer]).toEqual(['strict-origin', 'strict-origin']);
    const rules = await config('phase-development-server').headers!();
    expect(rules[0].source).toBe('/:path*');
    expect(rules.slice(1)).toEqual(['/admin/invite/:path*', '/beta/verify'].map((source) => (
      { source, headers: [{ key: 'Referrer-Policy', value: 'strict-origin' }] })));
  });
});
