/**
 * The database roles are the last line of defence, so they are tested.
 *
 * The security model rests on afldb_app — the role every public page
 * runs as — holding SELECT and nothing else. That is what makes a SQL
 * injection in a public query a disclosure bug rather than a data-loss
 * one, and what keeps the auth and submission tables invisible to the
 * side of the app that faces the internet.
 *
 * Until now that invariant was asserted only in migration comments. The
 * integration suite connects as afldb_owner, so a regression that
 * widened afldb_app's grants — a stray `GRANT ALL`, a table created by a
 * later migration without a considered grant, a default-privileges
 * change — would have passed CI unnoticed and shipped.
 *
 * These tests interrogate the catalogue rather than connecting as
 * afldb_app, so they need no second password: has_table_privilege and
 * friends answer for any role when asked by the owner. That also means
 * they cover privileges the role holds but has not exercised, which a
 * "try a write and expect it to fail" test would miss.
 */
import './guard';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sql } from '@/db/client';
import { OPERATIONAL_TABLES } from '@/db/queries/db-health';

afterAll(async () => {
  await sql.end();
});

/** The role the website runs as. */
const APP_ROLE = 'afldb_app';

/** The role that owns the auth, beta and admin-content tables. */
const AUTH_ROLE = 'afldb_auth';

/** The ETL role. Writes the statistical tables; nothing else. */
const IMPORT_ROLE = 'afldb_import';

/** Schemas holding statistical data the public site reads. */
const DATA_SCHEMAS = ['public', 'aflw'];

/*
 * OPERATIONAL_TABLES is imported rather than restated. It used to be a
 * hand-copy of the list in db-health.ts, and the two silently diverged
 * the first time one of them was updated on its own.
 *
 * Listing a table there does not protect it, and this file no longer
 * relies on the list to notice a leak. Migration 039 inverted the
 * schema-wide default privilege that granted afldb_app SELECT on
 * everything afldb_owner created -- the mechanism that leaked the auth
 * tables in 023 and site_media in 037, both times past a header saying
 * no grant was intended. The database now carries the positive list
 * (afldb_meta.app_readable_tables), and "reads exactly what the registry
 * allows" below is the assertion that catches an unclassified table,
 * whether or not anyone remembered to add it here.
 */

beforeAll(async () => {
  const [role] = await sql<{ rolname: string }[]>`
    SELECT rolname FROM pg_roles WHERE rolname = ${APP_ROLE}
  `;
  if (!role) {
    throw new Error(
      `Role ${APP_ROLE} does not exist in this cluster, so the read-only `
      + 'invariant cannot be verified. Create it (tools/db install script) '
      + 'rather than skipping: an unverifiable invariant is not a passing one.',
    );
  }
});

describe(`${APP_ROLE} is read-only`, () => {
  it('is an unprivileged login role', async () => {
    const [role] = await sql<{
      rolsuper: boolean; rolbypassrls: boolean; rolcreatedb: boolean; rolcreaterole: boolean;
    }[]>`
      SELECT rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
        FROM pg_roles WHERE rolname = ${APP_ROLE}
    `;
    // A superuser bypasses every grant below, so these four make the rest
    // of this file meaningful rather than decorative.
    expect(role).toMatchObject({
      rolsuper: false,
      rolbypassrls: false,
      rolcreatedb: false,
      rolcreaterole: false,
    });
  });

  it('is not a member of a writing role', async () => {
    // Membership would inherit the writer's grants without any of them
    // appearing against afldb_app in the checks below.
    const rows = await sql<{ writer: string }[]>`
      SELECT r.rolname AS writer
        FROM pg_roles r
       WHERE r.rolname IN ('afldb_owner', 'afldb_import', 'afldb_auth', 'postgres')
         AND pg_has_role(${APP_ROLE}, r.oid, 'USAGE')
    `;
    expect(rows.map((r) => r.writer)).toEqual([]);
  });

  it('holds no write privilege on any table or view', async () => {
    // has_any_column_privilege, not has_table_privilege, because INSERT
    // and UPDATE can be granted per column: a column-scoped grant is a
    // write the table-level check would report as absent.
    const rows = await sql<{ schema: string; name: string; privilege: string }[]>`
      SELECT n.nspname AS schema, c.relname AS name, p.privilege
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       CROSS JOIN LATERAL (VALUES ('INSERT'), ('UPDATE')) AS p(privilege)
       WHERE n.nspname::text = ANY(${DATA_SCHEMAS})
         AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
         AND has_any_column_privilege(${APP_ROLE}, c.oid, p.privilege)
      UNION ALL
      SELECT n.nspname, c.relname, p.privilege
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       CROSS JOIN LATERAL (VALUES ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS p(privilege)
       WHERE n.nspname::text = ANY(${DATA_SCHEMAS})
         AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
         AND has_table_privilege(${APP_ROLE}, c.oid, p.privilege)
       ORDER BY 1, 2, 3
    `;
    expect(rows).toEqual([]);
  });

  it('cannot advance a sequence', async () => {
    // USAGE or UPDATE on a sequence is a write, and it is what an INSERT
    // into an identity column needs. Granting it to the read-only role
    // has no legitimate purpose.
    const rows = await sql<{ name: string; privilege: string }[]>`
      SELECT c.relname AS name, p.privilege
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       CROSS JOIN LATERAL (VALUES ('USAGE'), ('UPDATE')) AS p(privilege)
       WHERE n.nspname::text = ANY(${DATA_SCHEMAS})
         AND c.relkind = 'S'
         AND has_sequence_privilege(${APP_ROLE}, c.oid, p.privilege)
       ORDER BY 1, 2
    `;
    expect(rows).toEqual([]);
  });

  it('cannot create objects in the data schemas', async () => {
    // PostgreSQL 16 no longer grants CREATE on schema public to PUBLIC
    // (that changed in 15), so this asserts a deliberate grant rather
    // than fighting a server default.
    const rows = await sql<{ schema: string }[]>`
      SELECT n.nspname AS schema
        FROM pg_namespace n
       WHERE n.nspname::text = ANY(${DATA_SCHEMAS})
         AND has_schema_privilege(${APP_ROLE}, n.oid, 'CREATE')
    `;
    expect(rows).toEqual([]);
  });

  it('cannot read the auth or submission tables at all', async () => {
    // Not merely "cannot write": a session token hash or a hashed access
    // code has no business being reachable from the public pool, so the
    // absence of SELECT is the assertion.
    //
    // The existence check first, because this query joins pg_class: a
    // table missing from the database under test -- a stale test DB that
    // stopped at an earlier migration -- matches no row, and the SELECT
    // assertion would pass green having inspected nothing at all.
    const missing = await sql<{ name: string }[]>`
      SELECT t.name
        FROM unnest(${OPERATIONAL_TABLES}::text[]) AS t(name)
       WHERE to_regclass('public.' || quote_ident(t.name)) IS NULL
       ORDER BY 1
    `;
    expect(
      missing.map((r) => r.name),
      'operational tables absent from this database; run npm run db:migrate:test',
    ).toEqual([]);

    const rows = await sql<{ name: string }[]>`
      SELECT c.relname AS name
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public'
         AND c.relname::text = ANY(${OPERATIONAL_TABLES})
         AND has_any_column_privilege(${APP_ROLE}, c.oid, 'SELECT')
       ORDER BY 1
    `;
    expect(rows.map((r) => r.name)).toEqual([]);
  });

  it('reads exactly the tables the registry allows, and no others', async () => {
    // The assertion that does not depend on anyone maintaining a list of
    // known-bad names. Every table in `public` is compared against
    // afldb_meta.app_readable_tables (migration 039): registered means it
    // must be readable, unregistered means it must not be.
    //
    // A future migration that creates a table and says nothing about
    // privileges fails HERE, whichever kind of table it is -- which is
    // the property the old known-bad-names check could not have, because
    // a table nobody thought to add to the list was filtered out of the
    // query and passed by default.
    const rows = await sql<{ name: string; registered: boolean; readable: boolean }[]>`
      SELECT c.relname AS name,
             (r.name IS NOT NULL) AS registered,
             has_any_column_privilege(${APP_ROLE}, c.oid, 'SELECT') AS readable
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        LEFT JOIN afldb_meta.app_readable_tables r ON r.name = c.relname
       WHERE n.nspname = 'public'
         AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
       ORDER BY 1
    `;
    expect(rows.length).toBeGreaterThan(0);

    const drift = rows
      .filter((r) => r.registered !== r.readable)
      .map((r) => `${r.name}: ${r.registered ? 'registered but unreadable'
        : 'READABLE BUT NOT REGISTERED'}`);
    expect(
      drift,
      'run npm run db:privileges, or register the table with '
      + "SELECT afldb_meta.grant_app_read('<table>') in its migration",
    ).toEqual([]);
  });

  it('has no default privilege that would grant it a future table', async () => {
    // The root cause of both leaks, asserted directly. While a default
    // privilege on `public` grants afldb_app SELECT, every test above is
    // a snapshot: correct today and silently wrong the moment the next
    // migration runs. Migration 039 removed it.
    //
    // Scoped to `public`: staging, staging_aflw and aflw keep theirs
    // (migrations 014/025/026) and hold no operational table.
    const rows = await sql<{ privilege: string }[]>`
      SELECT a.privilege_type AS privilege
        FROM pg_default_acl d
        JOIN pg_namespace n ON n.oid = d.defaclnamespace
       CROSS JOIN LATERAL aclexplode(d.defaclacl) AS a
        JOIN pg_roles g ON g.oid = a.grantee
       WHERE n.nspname = 'public'
         AND d.defaclobjtype = 'r'
         AND g.rolname = ${APP_ROLE}
       ORDER BY 1
    `;
    expect(rows.map((r) => r.privilege)).toEqual([]);
  });

  it('still reads the statistical tables it serves', async () => {
    // The counterweight: a role with no privileges at all would pass
    // every test above and serve a blank site.
    //
    // site_settings (migration 034) is in this list rather than in
    // OPERATIONAL_TABLES on purpose: it is the one operational table the
    // public role is MEANT to read, because the home page renders the
    // layout and record choices stored in it. It holds no secret, and the
    // write side of it is afldb_auth's alone — which the "holds no write
    // privilege on any table" test above already enforces for this role.
    const rows = await sql<{ name: string; readable: boolean }[]>`
      SELECT t.name, has_table_privilege(${APP_ROLE}, t.name, 'SELECT') AS readable
        FROM unnest(ARRAY['players', 'clubs', 'matches', 'seasons',
                          'player_career_stats', 'player_match_stats',
                          'site_settings']) AS t(name)
    `;
    expect(rows.every((r) => r.readable)).toBe(true);
  });

  it('reads every table the DraftGuru DEV gate reads (AFLDB-ISSUE-385)', async () => {
    // bridge_import_gate.py --target dev runs as afldb_app (AFLDB_DEV_DATABASE_URL).
    // player_link_resolutions and data_overrides were registered by migration 119.
    const rows = await sql<{ name: string; readable: boolean }[]>`
      SELECT t.name, has_table_privilege(${APP_ROLE}, t.name, 'SELECT') AS readable
        FROM unnest(ARRAY['sources', 'clubs', 'players', 'external_identities',
                          'draft_persons', 'draft_picks', 'import_batches',
                          'player_career_stats', 'player_link_resolutions',
                          'data_overrides']) AS t(name)
       ORDER BY 1
    `;
    expect(rows.filter((r) => !r.readable).map((r) => r.name)).toEqual([]);
  });
});

describe('afldb_auth is confined to the operational tables', () => {
  it('still holds the grants the admin pages depend on', async () => {
    // The counterweight to every revoke in this file, and the one that
    // was missing: nothing asserted that the role which MUST read these
    // tables still can. An over-broad revoke -- `REVOKE ALL ON site_media
    // FROM PUBLIC`, or afldb_auth typed where afldb_app was meant --
    // satisfies all of the negative assertions above and takes
    // /admin/content and Publish down in production instead of in CI.
    //
    // These are the grants migrations 023/024/030/032/034/037 make, each
    // inside an `IF EXISTS (afldb_auth)` guard that is skipped when the
    // role is created after the migrations run. That ordering is exactly
    // how site_media ended up readable by no role at all once 038 landed.
    const rows = await sql<{ name: string; privilege: string; held: boolean }[]>`
      SELECT t.name, t.privilege,
             has_table_privilege(${AUTH_ROLE}, t.name, t.privilege) AS held
        FROM (VALUES
                ('auth_users',           'SELECT'),
                ('auth_users',           'UPDATE'),
                ('auth_sessions',        'INSERT'),
                ('auth_audit_log',       'INSERT'),
                ('beta_access_codes',    'SELECT'),
                -- Permanent deletion of a RETIRED code (091,
                -- AFLDB-ISSUE-117). The role holds no DELETE without
                -- it and the admin action fails closed; the
                -- revoked-or-spent rule is enforced by the statement's
                -- WHERE clause, not by this grant.
                ('beta_access_codes',    'DELETE'),
                ('beta_login_tokens',    'INSERT'),
                ('beta_join_requests',   'SELECT'),
                ('admin_invites',        'INSERT'),
                ('data_submissions',     'UPDATE'),
                ('data_submission_rows', 'DELETE'),
                ('site_settings',        'UPDATE'),
                ('site_media',           'SELECT'),
                ('site_media',           'INSERT'),
                ('site_media',           'DELETE'),
                ('matches',              'SELECT'),
                -- The natural-language surfaces (046, 047, 049). Named here
                -- because the reconciler's afldb_auth section is SUBTRACTIVE:
                -- a table the feature ships without adding to that spec keeps
                -- working until the next restore silently revokes it, and the
                -- public write path swallows the permission error by design.
                ('nl_search_log',        'INSERT'),
                ('nl_search_review',     'UPDATE'),
                ('nl_search_feedback',   'SELECT'),
                ('nl_search_feedback',   'INSERT'),
                -- Player-link review (056): the public suggestion form and
                -- the admin queue both run as afldb_auth.
                ('player_link_suggestions', 'SELECT'),
                ('player_link_suggestions', 'INSERT'),
                ('player_link_resolutions', 'SELECT'),
                ('player_link_resolutions', 'INSERT'),
                -- Manual-edit audit (057).
                ('data_edits',              'SELECT'),
                ('data_edits',              'INSERT'),
                -- Reviewed promotion (074): the super-admin review screen
                -- reads the ledger and appends one decision row per review.
                -- The ledger is deliberately NOT import-writable, so this
                -- grant is the only write path it has.
                ('promotion_decisions',     'SELECT'),
                ('promotion_decisions',     'INSERT'),
                -- Automatic canonical mutation ledger (083, AFLDB-ISSUE-122):
                -- read-only to the admin surface; afldb_import is its only
                -- writer, asserted in its own section below.
                ('canonical_applications',  'SELECT')
             ) AS t(name, privilege)
       ORDER BY 1, 2
    `;
    const lost = rows.filter((r) => !r.held).map((r) => `${r.name}.${r.privilege}`);
    expect(
      lost,
      'run tools/maintenance/privileges.sql against this database',
    ).toEqual([]);
  });

  it('cannot rewrite what a reader said', async () => {
    // nl_search_feedback and nl_search_log are append-only, and the ABSENT
    // grant is what enforces that rather than everyone remembering it. A
    // reader having pressed "no" at 8:04pm is a fact that happened; an
    // admin who disagrees records that in nl_search_review, which is the
    // one of the three that is meant to be mutable.
    // player_link_resolutions (056) and data_edits (057) are append-only
    // the same way: a wrong decision gets a new row, never an edit.
    // promotion_decisions (074) is the third of that family and the one
    // most exposed to drift: its migration explains that registering it as
    // import-writable would have handed out UPDATE, DELETE and TRUNCATE
    // through a registry the reconciler regenerates from, so append-only
    // there rests entirely on the grant this test reads back.
    const rows = await sql<{ name: string; privilege: string }[]>`
      SELECT t.name, p.privilege
        FROM unnest(ARRAY['nl_search_feedback', 'nl_search_log',
                          'player_link_resolutions', 'data_edits',
                          'promotion_decisions']) AS t(name)
       CROSS JOIN LATERAL (VALUES ('UPDATE'), ('DELETE'), ('TRUNCATE')) AS p(privilege)
       WHERE has_table_privilege(${AUTH_ROLE}, t.name, p.privilege)
       ORDER BY 1, 2
    `;
    expect(rows).toEqual([]);
  });

  it('can move a link suggestion through the workflow but never edit its words', async () => {
    // Migration 056's column-scoped UPDATE: the workflow fields are
    // mutable, the reader's own text is not, and the grant is what
    // enforces the split. has_table_privilege stays false because no
    // table-wide UPDATE exists -- the same shape as afldb_import's
    // data_submissions grant asserted below.
    const [privileges] = await sql<{
      tableUpdate: boolean; statusUpdate: boolean; nameUpdate: boolean;
      noteUpdate: boolean; deletes: boolean;
    }[]>`
      SELECT has_table_privilege(${AUTH_ROLE}, 'player_link_suggestions', 'UPDATE')
               AS "tableUpdate",
             has_column_privilege(${AUTH_ROLE}, 'player_link_suggestions', 'status', 'UPDATE')
               AS "statusUpdate",
             has_column_privilege(${AUTH_ROLE}, 'player_link_suggestions', 'suggested_name', 'UPDATE')
               AS "nameUpdate",
             has_column_privilege(${AUTH_ROLE}, 'player_link_suggestions', 'note', 'UPDATE')
               AS "noteUpdate",
             has_table_privilege(${AUTH_ROLE}, 'player_link_suggestions', 'DELETE')
               AS deletes
    `;
    expect(privileges).toEqual({
      tableUpdate: false,
      statusUpdate: true,
      nameUpdate: false,
      noteUpdate: false,
      deletes: false,
    });
  });

  it('advances only the sequences behind the tables it writes', async () => {
    // Migrations 023 and 030 grant `USAGE, SELECT ON ALL SEQUENCES IN
    // SCHEMA public`, which is nextval on every statistical sequence for
    // a role whose table grants are an enumerated two dozen and which
    // inserts into none of them. Migration 045 narrows it to the
    // sequences behind its own tables.
    const rows = await sql<{ sequence: string; privilege: string }[]>`
      SELECT s.name AS sequence, p.privilege
        FROM unnest(ARRAY['players', 'matches', 'clubs', 'import_batches',
                          'player_match_stats']) AS t(name)
       CROSS JOIN LATERAL afldb_meta.owned_sequences(t.name) AS s(name)
       CROSS JOIN LATERAL (VALUES ('USAGE'), ('SELECT'), ('UPDATE')) AS p(privilege)
       WHERE has_sequence_privilege(${AUTH_ROLE}, 'public.' || quote_ident(s.name), p.privilege)
       ORDER BY 1, 2
    `;
    expect(rows).toEqual([]);

    // The counterweight: the sequence it does need, or no admin can be
    // invited and nobody can log in.
    const [own] = await sql<{ held: boolean }[]>`
      SELECT has_sequence_privilege(${AUTH_ROLE}, 'public.' || quote_ident(s.name), 'USAGE') AS held
        FROM afldb_meta.owned_sequences('auth_users') AS s(name)
    `;
    expect(own?.held).toBe(true);
  });

  it('holds nothing at all on a statistical table outside its list', async () => {
    // The reconciler used to be additive for this role: it re-granted the
    // enumerated list and never revoked, so a hand-typed grant made during
    // an incident, or one left by an abandoned migration, survived every
    // run of the script that claims to reconcile privileges.
    //
    // These are statistical tables that appear in no afldb_auth grant
    // in any migration, so the role must hold no privilege on them --
    // not even SELECT, which the validation reads are scoped away from.
    //
    // The last two are the migration-094 Brownlow workflow tables. They
    // carry auth_users foreign keys, which is exactly the shape that
    // tempts a grant to the login role; §27.16 gives it nothing, and the
    // admin read model reaches them on the app pool like every other read.
    const rows = await sql<{ name: string; privilege: string }[]>`
      SELECT c.relname AS name, p.privilege
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       CROSS JOIN LATERAL (VALUES ('SELECT'), ('INSERT'), ('UPDATE')) AS p(privilege)
       WHERE n.nspname = 'public'
         AND c.relname IN ('player_match_stats', 'brownlow_season_votes',
                           'draft_picks', 'club_seasons', 'data_issues',
                           'brownlow_vote_entry_state', 'brownlow_season_authority')
         AND has_any_column_privilege(${AUTH_ROLE}, c.oid, p.privilege)
       ORDER BY 1, 2
    `;
    expect(
      rows,
      'run tools/maintenance/privileges.sql: its afldb_auth section now revokes '
      + 'everything outside the enumerated spec',
    ).toEqual([]);
  });

  it('holds no write privilege on the statistical tables', async () => {
    const [role] = await sql<{ rolname: string }[]>`
      SELECT rolname FROM pg_roles WHERE rolname = 'afldb_auth'
    `;
    if (!role) {
      throw new Error(
        'Role afldb_auth does not exist; run tools/maintenance/02_add_auth_role.sh '
        + 'against this cluster so the confinement can be verified.',
      );
    }

    // Migration 023 grants afldb_auth SELECT on the statistical tables
    // that validation resolves names against, and write on nothing there.
    // Promotion is the import role's job precisely so a compromise of the
    // login path cannot rewrite history.
    const rows = await sql<{ name: string; privilege: string }[]>`
      SELECT c.relname AS name, p.privilege
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       CROSS JOIN LATERAL (VALUES ('INSERT'), ('UPDATE')) AS p(privilege)
       WHERE n.nspname = 'public'
         AND c.relkind IN ('r', 'p')
         AND c.relname IN ('players', 'clubs', 'matches', 'seasons',
                           'player_career_stats', 'player_match_stats',
                           'award_winners', 'award_nominations')
         AND has_any_column_privilege('afldb_auth', c.oid, p.privilege)
       ORDER BY 1, 2
    `;
    expect(rows).toEqual([]);
  });
});

/*
 * AFLDB-ISSUE-119 — the telemetry-clear capability boundary.
 *
 * Migration 081 hands afldb_auth exactly one way to delete NL telemetry:
 * EXECUTE on public.nl_search_telemetry_clear(), a SECURITY DEFINER
 * function owned by afldb_owner with a pinned search_path. The whole
 * design collapses if any single property drifts — a superuser owner is a
 * wider capability than designed, a NULL ACL after pg_restore
 * --no-privileges silently reverts to EXECUTE-to-PUBLIC, and a direct
 * DELETE grant on the tables makes the function pointless — so each is
 * asserted from the applied catalogue, not the migration text.
 */
describe('nl_search_telemetry_clear() is the only NL deletion capability (AFLDB-ISSUE-119)', () => {
  const CLEAR_FN = 'public.nl_search_telemetry_clear()';
  const NL_TABLES = ['nl_search_log', 'nl_search_review', 'nl_search_feedback'];

  beforeAll(async () => {
    const [fn] = await sql<{ present: boolean }[]>`
      SELECT to_regprocedure(${CLEAR_FN}) IS NOT NULL AS present
    `;
    if (!fn?.present) {
      throw new Error(
        `${CLEAR_FN} is absent from this database, so the ISSUE-119 capability `
        + 'boundary cannot be verified. Run npm run db:migrate:test rather than '
        + 'skipping: an unverifiable invariant is not a passing one.',
      );
    }
  });

  it('is SECURITY DEFINER, owned by afldb_owner, with the pinned safe search_path', async () => {
    const [fn] = await sql<{
      owner: string; definer: boolean; volatility: string; config: string[] | null; args: number;
    }[]>`
      SELECT pg_get_userbyid(p.proowner) AS owner,
             p.prosecdef                 AS definer,
             p.provolatile               AS volatility,
             p.proconfig                 AS config,
             p.pronargs::int             AS args
        FROM pg_proc p
       WHERE p.oid = to_regprocedure(${CLEAR_FN})
    `;
    // The owner IS the security boundary: SECURITY DEFINER executes as
    // it, so a function left owned by the migrating superuser is a far
    // wider capability than the one migration 081 describes.
    expect(fn, 'run tools/maintenance/privileges.sql to reconcile owner and ACL').toEqual({
      owner: 'afldb_owner',
      definer: true,
      volatility: 'v',
      // pg_temp last so a temp object can shadow nothing; public absent
      // so an unqualified name fails loudly instead of resolving.
      config: ['search_path=pg_catalog, pg_temp'],
      // No parameters: there is no input to subvert.
      args: 0,
    });
  });

  it('may be executed by afldb_auth and by no other application role', async () => {
    const [held] = await sql<{ auth: boolean; app: boolean; imp: boolean }[]>`
      SELECT has_function_privilege(${AUTH_ROLE},   to_regprocedure(${CLEAR_FN}), 'EXECUTE') AS auth,
             has_function_privilege(${APP_ROLE},    to_regprocedure(${CLEAR_FN}), 'EXECUTE') AS app,
             has_function_privilege(${IMPORT_ROLE}, to_regprocedure(${CLEAR_FN}), 'EXECUTE') AS imp
    `;
    // app/import false also proves PUBLIC lost EXECUTE: neither role is
    // granted anything here directly, so a PUBLIC grant is the only way
    // either could answer true.
    expect(held, 'run tools/maintenance/privileges.sql').toEqual({
      auth: true,
      app: false,
      imp: false,
    });

    // afldb_backup exists only on hosts that take backups; asserted when
    // present rather than invented when not.
    const [backup] = await sql<{ rolname: string }[]>`
      SELECT rolname FROM pg_roles WHERE rolname = 'afldb_backup'
    `;
    if (backup) {
      const [b] = await sql<{ held: boolean }[]>`
        SELECT has_function_privilege('afldb_backup', to_regprocedure(${CLEAR_FN}), 'EXECUTE') AS held
      `;
      expect(b.held, 'afldb_backup must not execute the clear').toBe(false);
    }

    // The grantee list outright, because the boolean checks above cannot
    // distinguish "PUBLIC revoked" from "ACL is NULL" -- and a NULL
    // function ACL (pg_restore --no-privileges) IS EXECUTE-to-PUBLIC.
    const grantees = await sql<{ grantee: string; privilege: string }[]>`
      SELECT CASE WHEN a.grantee = 0 THEN 'PUBLIC'
                  ELSE pg_get_userbyid(a.grantee) END AS grantee,
             a.privilege_type AS privilege
        FROM pg_proc p
       CROSS JOIN LATERAL aclexplode(p.proacl) AS a
       WHERE p.oid = to_regprocedure(${CLEAR_FN})
       ORDER BY 1
    `;
    expect(
      grantees,
      'exactly the owner and afldb_auth; an empty list means a NULL ACL, which '
      + 'grants EXECUTE to PUBLIC -- run tools/maintenance/privileges.sql',
    ).toEqual([
      { grantee: 'afldb_auth', privilege: 'EXECUTE' },
      { grantee: 'afldb_owner', privilege: 'EXECUTE' },
    ]);
  });

  it('contains no dynamic SQL, no CASCADE, no TRUNCATE and no unqualified relation', async () => {
    const [{ src }] = await sql<{ src: string }[]>`
      SELECT p.prosrc AS src FROM pg_proc p WHERE p.oid = to_regprocedure(${CLEAR_FN})
    `;
    // Comments are prose and may mention anything; the executable text is
    // what the reviewed contract (runbook §13) constrains.
    const executable = src
      .split('\n')
      .map((line) => line.replace(/--.*$/, ''))
      .join('\n');
    expect(executable).not.toMatch(/\bEXECUTE\b/i);
    expect(executable).not.toMatch(/\bCASCADE\b/i);
    expect(executable).not.toMatch(/\bTRUNCATE\b/i);
    // Every relation reference must be public.-qualified: with public
    // absent from search_path, an unqualified name would not merely
    // resolve somewhere unintended -- it would fail at runtime.
    expect(executable).not.toMatch(
      /(?<!public\.)\b(nl_search_log|nl_search_review|nl_search_feedback|app_health_events)\b/,
    );
  });

  it('leaves afldb_auth without DELETE or TRUNCATE on any NL table', async () => {
    // nl_search_log and nl_search_feedback are asserted above with the
    // rest of the append-only family; nl_search_review is legitimately
    // UPDATE-able, so its DELETE/TRUNCATE absence is only enforced here.
    // This is the negative half of the ISSUE-119 boundary: were any of
    // these held, the function would not be the ONLY deletion capability.
    const rows = await sql<{ name: string; privilege: string }[]>`
      SELECT t.name, p.privilege
        FROM unnest(${NL_TABLES}::text[]) AS t(name)
       CROSS JOIN LATERAL (VALUES ('DELETE'), ('TRUNCATE')) AS p(privilege)
       WHERE has_table_privilege(${AUTH_ROLE}, t.name, p.privilege)
       ORDER BY 1, 2
    `;
    expect(
      rows,
      'run tools/maintenance/privileges.sql: its ISSUE-119 section revokes exactly this',
    ).toEqual([]);
  });
});

describe('afldb_import is confined to the statistical tables', () => {
  beforeAll(async () => {
    const [role] = await sql<{ rolname: string }[]>`
      SELECT rolname FROM pg_roles WHERE rolname = ${IMPORT_ROLE}
    `;
    if (!role) {
      throw new Error(
        `Role ${IMPORT_ROLE} does not exist in this cluster, so its confinement `
        + 'cannot be verified. Create it (tools/maintenance/00_install_postgres.sh) '
        + 'rather than skipping.',
      );
    }
  });

  it('cannot touch the auth, beta, invite or media tables', async () => {
    // The ETL role was never asserted about at all, and the same default
    // privilege that leaked SELECT to afldb_app had handed this role
    // SELECT/INSERT/UPDATE/DELETE -- and TRUNCATE, from migration 010 --
    // on every operational table the moment each was created. It could
    // rewrite a password hash in auth_users, delete the auth_audit_log
    // rows that would show it, or TRUNCATE site_media, the declared
    // source of truth for the published apex page.
    //
    // data_submissions and data_submission_rows are excluded: migration
    // 023 grants the import role a deliberate, narrow read there for the
    // promotion path, asserted separately below.
    const offLimits = OPERATIONAL_TABLES
      .filter((t) => t !== 'data_submissions' && t !== 'data_submission_rows');

    // Split the same way the afldb_app write test above is: SELECT,
    // INSERT and UPDATE can be granted per column, so the column-aware
    // check is the one that sees them; DELETE and TRUNCATE exist only at
    // table level and has_any_column_privilege rejects them outright.
    const rows = await sql<{ name: string; privilege: string }[]>`
      SELECT c.relname AS name, p.privilege
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       CROSS JOIN LATERAL (VALUES ('SELECT'), ('INSERT'), ('UPDATE')) AS p(privilege)
       WHERE n.nspname = 'public'
         AND c.relname::text = ANY(${offLimits})
         AND has_any_column_privilege(${IMPORT_ROLE}, c.oid, p.privilege)
      UNION ALL
      SELECT c.relname, p.privilege
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       CROSS JOIN LATERAL (VALUES ('DELETE'), ('TRUNCATE')) AS p(privilege)
       WHERE n.nspname = 'public'
         AND c.relname::text = ANY(${offLimits})
         AND has_table_privilege(${IMPORT_ROLE}, c.oid, p.privilege)
       ORDER BY 1, 2
    `;
    expect(rows).toEqual([]);
  });

  it('reads the submission tables at the width migration 023 asked for', async () => {
    // 023 granted SELECT on both plus UPDATE on four columns of
    // data_submissions, and the promotion path in src/lib/ingest does
    // even less than that -- every submission read and write there runs
    // on the auth pool. The full-table UPDATE the default privilege had
    // silently added made 023's column list decorative.
    const [privileges] = await sql<{
      selects: boolean; columnUpdate: boolean; tableUpdate: boolean;
      inserts: boolean; deletes: boolean; truncates: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'data_submissions', 'SELECT')     AS selects,
             has_column_privilege(${IMPORT_ROLE}, 'data_submissions', 'status', 'UPDATE')
                                                                                   AS "columnUpdate",
             has_table_privilege(${IMPORT_ROLE}, 'data_submissions', 'UPDATE')     AS "tableUpdate",
             has_table_privilege(${IMPORT_ROLE}, 'data_submissions', 'INSERT')     AS inserts,
             has_table_privilege(${IMPORT_ROLE}, 'data_submissions', 'DELETE')     AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'data_submissions', 'TRUNCATE')   AS truncates
    `;
    expect(privileges).toEqual({
      selects: true,
      columnUpdate: true,
      tableUpdate: false,
      inserts: false,
      deletes: false,
      truncates: false,
    });
  });

  it('owns no table, so it cannot ANALYZE one and no importer may claim to (AFLDB-ISSUE-440)', async () => {
    // PostgreSQL 16 lets the table owner, the database owner or a superuser analyze a table, and otherwise
    // skips it with a warning only.
    const rows = await sql<{ name: string }[]>`
      SELECT n.nspname || '.' || c.relname AS name
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind IN ('r', 'p', 'm') AND n.nspname <> 'information_schema' AND n.nspname !~ '^pg_'
         AND pg_has_role(${IMPORT_ROLE}, c.relowner, 'USAGE')
       UNION ALL
      SELECT 'database ' || datname FROM pg_database
       WHERE datname = current_database() AND pg_has_role(${IMPORT_ROLE}, datdba, 'USAGE')
    `;
    expect(rows).toEqual([]);
  });

  it('has no default privilege that would grant it a future table', async () => {
    // The afldb_app half of this was migration 039; the ETL role kept the
    // identical mechanism for six more migrations. While a default
    // privilege on `public` grants afldb_import anything, every other test
    // in this describe is a snapshot: correct today, and silently wrong
    // the moment the next migration creates an operational table.
    // Migration 045 removed it, for TABLES and SEQUENCES both.
    const rows = await sql<{ kind: string; privilege: string }[]>`
      SELECT d.defaclobjtype::text AS kind, a.privilege_type AS privilege
        FROM pg_default_acl d
        JOIN pg_namespace n ON n.oid = d.defaclnamespace
       CROSS JOIN LATERAL aclexplode(d.defaclacl) AS a
        JOIN pg_roles g ON g.oid = a.grantee
       WHERE n.nspname = 'public'
         AND d.defaclobjtype IN ('r', 'S')
         AND g.rolname = ${IMPORT_ROLE}
       ORDER BY 1, 2
    `;
    expect(rows).toEqual([]);
  });

  it('writes exactly the tables the registry allows, and no others', async () => {
    // The counterpart of the afldb_app registry assertion, and the reason
    // migration 045 exists: a future migration that creates a table and
    // says nothing about privileges fails HERE rather than shipping an
    // operational table the ETL role can TRUNCATE.
    //
    // INSERT is the probe because it is the privilege the narrow
    // data_submissions grant (SELECT plus four updatable columns)
    // deliberately withholds -- so that table reads as unregistered here,
    // which it is.
    //
    // data_edits and player_link_resolutions are the two table-level
    // exceptions (migration 066, AFLDB-ISSUE-027): the mutation role
    // holds INSERT-only on the audit tables so the required audit row
    // commits inside the mutation transaction. data_overrides is a third,
    // column-scoped exception (migration 078, AFLDB-ISSUE-109), which does
    // not satisfy this table-level INSERT probe. canonical_applications
    // (migration 083, AFLDB-ISSUE-122) is the fourth: the automatic
    // canonical mutation ledger, SELECT + INSERT and nothing else. All
    // four stay out of the registry on purpose -- registering them would
    // grant full DML -- and their exact narrow shapes are asserted below.
    //
    // brownlow_vote_entry_state and brownlow_season_authority (migration
    // 094, AFLDB-ISSUE-155 §27.16) are the fifth and sixth. They are
    // records of administrative decisions, and the registry's loop grants
    // TRUNCATE -- the one power a reload path must never hold over them.
    // They take full row DML minus TRUNCATE, asserted exactly below.
    //
    // external_grids and external_grid_axes (migration 080, AFLDB-ISSUE-118
    // Stage 1) are the seventh and eighth exception, for the same reason:
    // registering them would hand grant_import_write()'s UPDATE, DELETE and
    // TRUNCATE to a corpus whose entire value is that a captured board can
    // never be quietly rewritten. The importer instead holds SELECT,
    // INSERT, and (on external_grids only) UPDATE of the single is_current
    // column that supersedes a revision. Their exact narrow shape is
    // asserted in AFLDB-ISSUE-138's dedicated test below.
    //
    // afl_api_identity_adjudications (migration 104, AFLDB-ISSUE-235) is the
    // ninth: the same append-only-ledger pattern as canonical_applications
    // above -- SELECT + INSERT + sequence USAGE only, deliberately NOT
    // registered import-writable, because the registry loop would hand back
    // UPDATE/DELETE/TRUNCATE and destroy the append-only property. Its exact
    // narrow shape is asserted in AFLDB-ISSUE-235's dedicated test below.
    //
    // award_proposals and award_proposal_decisions (migration 111, AFLDB V2 Stage 4) are the
    // tenth and eleventh: the curated-award proposal table (SELECT, INSERT and a column-scoped
    // UPDATE of the workflow columns) and its append-only decision ledger. Neither is
    // registered import-writable, for the same reason; their exact narrow shape is asserted in
    // the curated-awards test below. NOT RUN on any database from the V2 workstation.
    //
    // derived_award_results (migration 112, AFLDB V2 Stage 4) is the twelfth: the append-only
    // ledger of published derivations (SELECT, INSERT and sequence USAGE only), not registered
    // import-writable for the same reason. Its shape is asserted in the derived-awards test below.
    //
    // brownlow_eligibility_decisions (migration 113, AFLDB V2 Launch F) is the thirteenth: the
    // append-only ledger of administrator Brownlow eligibility decisions (SELECT, INSERT and
    // sequence USAGE only). derived_award_projections (migration 114, AFLDB V2 Launch F) is the
    // fourteenth: the append-only provenance ledger of projecting a published derivation into
    // award_winners (same shape). Neither is registered import-writable, for the same reason;
    // their shapes are asserted in the two Launch F tests below.
    //
    // data_issue_adjudications (migration 120, AFLDB-ISSUE-421) is the fifteenth: the append-only
    // ledger of administrator acceptances and reopens of data_issues (SELECT, INSERT and sequence
    // USAGE only), not registered import-writable for the same reason. Its shape is asserted in the
    // ISSUE-421 test below.
    const rows = await sql<{ name: string; registered: boolean; writable: boolean }[]>`
      SELECT c.relname AS name,
             (w.name IS NOT NULL) AS registered,
             has_table_privilege(${IMPORT_ROLE}, c.oid, 'INSERT') AS writable
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        LEFT JOIN afldb_meta.import_writable_tables w ON w.name = c.relname
       WHERE n.nspname = 'public'
         AND c.relkind IN ('r', 'p')
         AND c.relname NOT IN ('data_edits', 'player_link_resolutions',
                               'canonical_applications',
                               'brownlow_vote_entry_state',
                               'brownlow_season_authority',
                               'external_grids', 'external_grid_axes',
                               'afl_api_identity_adjudications',
                               'award_proposals', 'award_proposal_decisions',
                               'derived_award_results',
                               'brownlow_eligibility_decisions',
                               'derived_award_projections',
                               'data_issue_adjudications')
       ORDER BY 1
    `;
    expect(rows.length).toBeGreaterThan(0);

    const drift = rows
      .filter((r) => r.registered !== r.writable)
      .map((r) => `${r.name}: ${r.registered ? 'registered but not writable'
        : 'WRITABLE BUT NOT REGISTERED'}`);
    expect(
      drift,
      'run npm run db:privileges, or register the table with '
      + "SELECT afldb_meta.grant_import_write('<table>') in its migration",
    ).toEqual([]);
  });

  it('writes the Brownlow workflow tables but can never truncate them (AFLDB-ISSUE-155 §27.16)', async () => {
    // Migration 094 grants these two directly instead of registering them.
    // The registry loop would add TRUNCATE, and these tables are the record
    // of who drafted, finalised, corrected, voided and published a Brownlow
    // vote -- a reload path that can empty them erases administrative
    // decisions silently. The four transactions in admin-brownlow.ts need
    // SELECT (the FOR UPDATE locks of §27.14), INSERT (first draft, absent
    // authority row), UPDATE (every transition) and DELETE (a discarded
    // entry), and nothing else. Neither table owns a sequence: the primary
    // keys are match_id and season, both supplied by the caller.
    const rows = await sql<{
      name: string; selects: boolean; inserts: boolean;
      updates: boolean; deletes: boolean; truncates: boolean;
    }[]>`
      SELECT t.name,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'INSERT')   AS inserts,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'UPDATE')   AS updates,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'TRUNCATE') AS truncates
        FROM (VALUES ('brownlow_vote_entry_state'), ('brownlow_season_authority'))
             AS t(name)
       ORDER BY 1
    `;
    expect(
      rows,
      'run npm run db:privileges: its afldb_import section mirrors the '
      + 'migration-094 grants after the registry loop revokes them',
    ).toEqual([
      { name: 'brownlow_season_authority', selects: true, inserts: true, updates: true, deletes: true, truncates: false },
      { name: 'brownlow_vote_entry_state', selects: true, inserts: true, updates: true, deletes: true, truncates: false },
    ]);

    const [sequences] = await sql<{ count: number }[]>`
      SELECT count(*)::int AS count
        FROM (VALUES ('brownlow_vote_entry_state'), ('brownlow_season_authority')) AS t(name)
       CROSS JOIN LATERAL afldb_meta.owned_sequences(t.name) AS s(name)
    `;
    expect(sequences?.count).toBe(0);
  });

  it('appends captured grid boards but can never rewrite or empty the corpus (AFLDB-ISSUE-138)', async () => {
    // Migration 080 grants these two directly instead of registering them,
    // for the opposite reason to the Brownlow pair above: the registry
    // loop hands out UPDATE, DELETE and TRUNCATE, and this corpus's entire
    // value (ISSUE-118 Stage 1) is that a captured board can never be
    // quietly rewritten. The importer gets read, append, and -- on
    // external_grids only -- UPDATE of the single is_current column that
    // supersedes a revision. Nothing here should ever gain DELETE,
    // TRUNCATE or a table-level UPDATE.
    const [tables] = await sql<{
      gridsSelects: boolean; gridsInserts: boolean; gridsTableUpdate: boolean;
      gridsCurrentUpdate: boolean; gridsDeletes: boolean; gridsTruncates: boolean;
      axesSelects: boolean; axesInserts: boolean; axesTableUpdate: boolean;
      axesDeletes: boolean; axesTruncates: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'external_grids', 'SELECT')   AS "gridsSelects",
             has_table_privilege(${IMPORT_ROLE}, 'external_grids', 'INSERT')   AS "gridsInserts",
             has_table_privilege(${IMPORT_ROLE}, 'external_grids', 'UPDATE')   AS "gridsTableUpdate",
             has_column_privilege(${IMPORT_ROLE}, 'external_grids', 'is_current', 'UPDATE')
                                                                                AS "gridsCurrentUpdate",
             has_table_privilege(${IMPORT_ROLE}, 'external_grids', 'DELETE')   AS "gridsDeletes",
             has_table_privilege(${IMPORT_ROLE}, 'external_grids', 'TRUNCATE') AS "gridsTruncates",
             has_table_privilege(${IMPORT_ROLE}, 'external_grid_axes', 'SELECT')   AS "axesSelects",
             has_table_privilege(${IMPORT_ROLE}, 'external_grid_axes', 'INSERT')   AS "axesInserts",
             has_table_privilege(${IMPORT_ROLE}, 'external_grid_axes', 'UPDATE')   AS "axesTableUpdate",
             has_table_privilege(${IMPORT_ROLE}, 'external_grid_axes', 'DELETE')   AS "axesDeletes",
             has_table_privilege(${IMPORT_ROLE}, 'external_grid_axes', 'TRUNCATE') AS "axesTruncates"
    `;
    expect(
      tables,
      'run npm run db:privileges: its migration-080 block re-grants the '
      + 'narrow external-grid shape after the registry revoke loop',
    ).toEqual({
      gridsSelects: true, gridsInserts: true, gridsTableUpdate: false,
      gridsCurrentUpdate: true, gridsDeletes: false, gridsTruncates: false,
      axesSelects: true, axesInserts: true, axesTableUpdate: false,
      axesDeletes: false, axesTruncates: false,
    });

    const sequences = await sql<{
      name: string; usage: boolean; selects: boolean; updates: boolean;
    }[]>`
      SELECT s.name,
             has_sequence_privilege(${IMPORT_ROLE}, s.name, 'USAGE')  AS usage,
             has_sequence_privilege(${IMPORT_ROLE}, s.name, 'SELECT') AS selects,
             has_sequence_privilege(${IMPORT_ROLE}, s.name, 'UPDATE') AS updates
        FROM (VALUES ('external_grids'), ('external_grid_axes')) AS t(name)
       CROSS JOIN LATERAL afldb_meta.owned_sequences(t.name) AS s(name)
       ORDER BY t.name
    `;
    expect(sequences).toEqual([
      { name: 'external_grid_axes_id_seq', usage: true, selects: true, updates: false },
      { name: 'external_grids_id_seq', usage: true, selects: true, updates: false },
    ]);

    const registered = await sql<{ name: string; registered: boolean }[]>`
      SELECT t.name,
             EXISTS (
               SELECT 1 FROM afldb_meta.import_writable_tables w
                WHERE w.name = t.name
             ) AS registered
        FROM (VALUES ('external_grids'), ('external_grid_axes')) AS t(name)
       ORDER BY t.name
    `;
    expect(registered).toEqual([
      { name: 'external_grid_axes', registered: false },
      { name: 'external_grids', registered: false },
    ]);
  });

  it('appends its own required audit rows and can never rewrite them (AFLDB-ISSUE-027)', async () => {
    // Migration 066: every audited statistical mutation writes its
    // required data_edits / player_link_resolutions row inside its own
    // import-role transaction, so the mutation and its audit commit or
    // roll back together.
    //
    // Migration 068 (AFLDB-ISSUE-044) adds SELECT on
    // player_link_resolutions alone: a repeatable honours reload has to
    // read the human decisions it must not overwrite, and the honours row
    // itself cannot distinguish a manual link from an import-derived one.
    // AFLDB-ISSUE-238 adds SELECT on data_edits the same way: an AFL API
    // identity correction re-plans after its own write (§8.4 Q2) and reads
    // the data_edits audits that can explain a post-correction divergence.
    //
    // The append-only property is unchanged and is what this test still
    // guards: no UPDATE, no DELETE, no TRUNCATE on either table, and no
    // sequence SELECT or UPDATE.
    const tables = await sql<{
      name: string; inserts: boolean; selects: boolean;
      updates: boolean; deletes: boolean; truncates: boolean;
    }[]>`
      SELECT t.name,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'INSERT')   AS inserts,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'UPDATE')   AS updates,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, t.name, 'TRUNCATE') AS truncates
        FROM unnest(ARRAY['data_edits', 'player_link_resolutions']) AS t(name)
       ORDER BY 1
    `;
    expect(tables).toEqual([
      { name: 'data_edits', inserts: true, selects: true, updates: false, deletes: false, truncates: false },
      { name: 'player_link_resolutions', inserts: true, selects: true, updates: false, deletes: false, truncates: false },
    ]);

    const sequences = await sql<{
      name: string; usage: boolean; selects: boolean; updates: boolean;
    }[]>`
      SELECT s.name,
             has_sequence_privilege(${IMPORT_ROLE}, 'public.' || quote_ident(s.name), 'USAGE')  AS usage,
             has_sequence_privilege(${IMPORT_ROLE}, 'public.' || quote_ident(s.name), 'SELECT') AS selects,
             has_sequence_privilege(${IMPORT_ROLE}, 'public.' || quote_ident(s.name), 'UPDATE') AS updates
        FROM unnest(ARRAY['data_edits_id_seq', 'player_link_resolutions_id_seq']) AS s(name)
       ORDER BY 1
    `;
    expect(sequences).toEqual([
      { name: 'data_edits_id_seq', usage: true, selects: false, updates: false },
      { name: 'player_link_resolutions_id_seq', usage: true, selects: false, updates: false },
    ]);
  });

  it('appends the automatic canonical mutation ledger and can never rewrite it (AFLDB-ISSUE-122)', async () => {
    // Migration 083: every canonical row the automatic AFL Tables settle
    // path inserts or updates gets a canonical_applications row in the
    // same savepoint, written as afldb_import. The ledger is append-only
    // BY GRANT -- SELECT and INSERT, USAGE on its identity sequence, and
    // nothing else -- and is deliberately not registered as
    // import-writable, because grant_import_write() would hand back
    // UPDATE, DELETE and TRUNCATE at the next reconcile.
    const [ledger] = await sql<{
      inserts: boolean; selects: boolean; updates: boolean; deletes: boolean;
      truncates: boolean; registered: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'canonical_applications', 'INSERT')   AS inserts,
             has_table_privilege(${IMPORT_ROLE}, 'canonical_applications', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'canonical_applications', 'UPDATE')   AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'canonical_applications', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'canonical_applications', 'TRUNCATE') AS truncates,
             EXISTS (SELECT 1 FROM afldb_meta.import_writable_tables
                      WHERE name = 'canonical_applications') AS registered
    `;
    expect(ledger).toEqual({
      inserts: true, selects: true, updates: false, deletes: false,
      truncates: false, registered: false,
    });

    const [sequence] = await sql<{ usage: boolean; selects: boolean; updates: boolean }[]>`
      SELECT has_sequence_privilege(${IMPORT_ROLE}, 'public.canonical_applications_id_seq', 'USAGE')  AS usage,
             has_sequence_privilege(${IMPORT_ROLE}, 'public.canonical_applications_id_seq', 'SELECT') AS selects,
             has_sequence_privilege(${IMPORT_ROLE}, 'public.canonical_applications_id_seq', 'UPDATE') AS updates
    `;
    expect(sequence).toEqual({ usage: true, selects: false, updates: false });

    // The other two roles: the admin surface reads the ledger and writes
    // nothing; the public app cannot see it at all -- it is not a public
    // read surface and is not registered app-readable.
    const [others] = await sql<{
      authSelect: boolean; authWrites: boolean; appAny: boolean; appRegistered: boolean;
    }[]>`
      SELECT has_table_privilege(${AUTH_ROLE}, 'canonical_applications', 'SELECT') AS "authSelect",
             (has_any_column_privilege(${AUTH_ROLE}, 'canonical_applications', 'INSERT')
              OR has_any_column_privilege(${AUTH_ROLE}, 'canonical_applications', 'UPDATE')
              OR has_table_privilege(${AUTH_ROLE}, 'canonical_applications', 'DELETE')
              OR has_table_privilege(${AUTH_ROLE}, 'canonical_applications', 'TRUNCATE')) AS "authWrites",
             (has_any_column_privilege(${APP_ROLE}, 'canonical_applications', 'SELECT')
              OR has_any_column_privilege(${APP_ROLE}, 'canonical_applications', 'INSERT')
              OR has_any_column_privilege(${APP_ROLE}, 'canonical_applications', 'UPDATE')
              OR has_table_privilege(${APP_ROLE}, 'canonical_applications', 'DELETE')) AS "appAny",
             EXISTS (SELECT 1 FROM afldb_meta.app_readable_tables
                      WHERE name = 'canonical_applications') AS "appRegistered"
    `;
    expect(others).toEqual({
      authSelect: true, authWrites: false, appAny: false, appRegistered: false,
    });

    // No grant was widened alongside it: data_edits is still append-only
    // for afldb_import (066; its SELECT is AFLDB-ISSUE-238's, asserted
    // above), and the human decision ledger is still not import-writable (074).
    const [unchanged] = await sql<{ dataEditsRewrite: boolean; decisionsInsert: boolean }[]>`
      SELECT (has_table_privilege(${IMPORT_ROLE}, 'data_edits', 'UPDATE')
              OR has_table_privilege(${IMPORT_ROLE}, 'data_edits', 'DELETE')) AS "dataEditsRewrite",
             has_table_privilege(${IMPORT_ROLE}, 'promotion_decisions', 'INSERT') AS "decisionsInsert"
    `;
    expect(unchanged).toEqual({ dataEditsRewrite: false, decisionsInsert: false });
  });

  // AFLDB-ISSUE-235 (I11-I13). afl_api_identity_adjudications (migration 104) is the human
  // afl_api identity ledger: written as afldb_import, in the same transaction as the
  // external_identities row it audits (the migration-066/AFLDB-ISSUE-027 pattern), exactly
  // like canonical_applications above. SELECT + INSERT + sequence USAGE only, deliberately
  // NOT registered import-writable (that reconcile loop would hand back UPDATE/DELETE/
  // TRUNCATE and destroy the append-only property). afldb_auth reads the admin history view
  // only; afldb_app has nothing at all.
  it('appends the afl_api human identity ledger and can never rewrite it (AFLDB-ISSUE-235)', async () => {
    const [ledger] = await sql<{
      inserts: boolean; selects: boolean; updates: boolean; deletes: boolean;
      truncates: boolean; registered: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'afl_api_identity_adjudications', 'INSERT')   AS inserts,
             has_table_privilege(${IMPORT_ROLE}, 'afl_api_identity_adjudications', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'afl_api_identity_adjudications', 'UPDATE')   AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'afl_api_identity_adjudications', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'afl_api_identity_adjudications', 'TRUNCATE') AS truncates,
             EXISTS (SELECT 1 FROM afldb_meta.import_writable_tables
                      WHERE name = 'afl_api_identity_adjudications') AS registered
    `;
    // I11.
    expect(ledger).toEqual({
      inserts: true, selects: true, updates: false, deletes: false,
      truncates: false, registered: false,
    });

    const [sequence] = await sql<{ usage: boolean; selects: boolean; updates: boolean }[]>`
      SELECT has_sequence_privilege(${IMPORT_ROLE}, 'public.afl_api_identity_adjudications_id_seq', 'USAGE')  AS usage,
             has_sequence_privilege(${IMPORT_ROLE}, 'public.afl_api_identity_adjudications_id_seq', 'SELECT') AS selects,
             has_sequence_privilege(${IMPORT_ROLE}, 'public.afl_api_identity_adjudications_id_seq', 'UPDATE') AS updates
    `;
    expect(sequence).toEqual({ usage: true, selects: false, updates: false });

    // I12, I13: the admin surface reads the ledger and writes nothing; the public app
    // cannot see it at all -- it is not a public read surface and is not registered
    // app-readable.
    const [others] = await sql<{
      authSelect: boolean; authWrites: boolean; appAny: boolean; appRegistered: boolean;
    }[]>`
      SELECT has_table_privilege(${AUTH_ROLE}, 'afl_api_identity_adjudications', 'SELECT') AS "authSelect",
             (has_any_column_privilege(${AUTH_ROLE}, 'afl_api_identity_adjudications', 'INSERT')
              OR has_any_column_privilege(${AUTH_ROLE}, 'afl_api_identity_adjudications', 'UPDATE')
              OR has_table_privilege(${AUTH_ROLE}, 'afl_api_identity_adjudications', 'DELETE')
              OR has_table_privilege(${AUTH_ROLE}, 'afl_api_identity_adjudications', 'TRUNCATE')) AS "authWrites",
             (has_any_column_privilege(${APP_ROLE}, 'afl_api_identity_adjudications', 'SELECT')
              OR has_any_column_privilege(${APP_ROLE}, 'afl_api_identity_adjudications', 'INSERT')
              OR has_any_column_privilege(${APP_ROLE}, 'afl_api_identity_adjudications', 'UPDATE')
              OR has_table_privilege(${APP_ROLE}, 'afl_api_identity_adjudications', 'DELETE')) AS "appAny",
             EXISTS (SELECT 1 FROM afldb_meta.app_readable_tables
                      WHERE name = 'afl_api_identity_adjudications') AS "appRegistered"
    `;
    // I12.
    expect(others.authSelect).toBe(true);
    expect(others.authWrites).toBe(false);
    // I13.
    expect(others.appAny).toBe(false);
    expect(others.appRegistered).toBe(false);
  });

  // AFLDB V2 Stage 4 (migration 111). The curated-award workflow: award_proposals holds the
  // proposed value (immutable at the grant level) and award_proposal_decisions is the
  // append-only decision ledger. Both are written as afldb_import in the same transaction as
  // the canonical award_winners row an approval creates. NOT RUN from the V2 workstation:
  // this needs a database migrated through 111 and reconciled by db:privileges.
  it('writes the curated-award proposals narrowly and can never rewrite the ledger (migration 111)', async () => {
    const [proposals] = await sql<{
      selects: boolean; inserts: boolean; tableUpdate: boolean; deletes: boolean;
      truncates: boolean; registered: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'award_proposals', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'award_proposals', 'INSERT')   AS inserts,
             has_table_privilege(${IMPORT_ROLE}, 'award_proposals', 'UPDATE')   AS "tableUpdate",
             has_table_privilege(${IMPORT_ROLE}, 'award_proposals', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'award_proposals', 'TRUNCATE') AS truncates,
             EXISTS (SELECT 1 FROM afldb_meta.import_writable_tables
                      WHERE name = 'award_proposals') AS registered
    `;
    // No table-wide UPDATE exists; the workflow columns carry a column-scoped one.
    expect(proposals).toEqual({
      selects: true, inserts: true, tableUpdate: false, deletes: false,
      truncates: false, registered: false,
    });
    const updatable = await sql<{ name: string }[]>`
      SELECT a.attname AS name
        FROM pg_attribute a
       WHERE a.attrelid = 'award_proposals'::regclass AND a.attnum > 0 AND NOT a.attisdropped
         AND has_column_privilege(${IMPORT_ROLE}, 'award_proposals', a.attname, 'UPDATE')
       ORDER BY 1
    `;
    expect(updatable.map((r) => r.name)).toEqual([
      'approved_at', 'approved_entity_key', 'status', 'updated_at', 'validated_at',
      'validation_result',
    ]);

    const [ledger] = await sql<{
      selects: boolean; inserts: boolean; updates: boolean; deletes: boolean;
      truncates: boolean; registered: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'award_proposal_decisions', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'award_proposal_decisions', 'INSERT')   AS inserts,
             (has_table_privilege(${IMPORT_ROLE}, 'award_proposal_decisions', 'UPDATE')
              OR has_any_column_privilege(${IMPORT_ROLE}, 'award_proposal_decisions', 'UPDATE')) AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'award_proposal_decisions', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'award_proposal_decisions', 'TRUNCATE') AS truncates,
             EXISTS (SELECT 1 FROM afldb_meta.import_writable_tables
                      WHERE name = 'award_proposal_decisions') AS registered
    `;
    expect(ledger).toEqual({
      selects: true, inserts: true, updates: false, deletes: false,
      truncates: false, registered: false,
    });

    const [others] = await sql<{
      authSelect: boolean; authWrites: boolean; appAny: boolean; appRegistered: boolean;
    }[]>`
      SELECT (has_table_privilege(${AUTH_ROLE}, 'award_proposals', 'SELECT')
              AND has_table_privilege(${AUTH_ROLE}, 'award_proposal_decisions', 'SELECT')) AS "authSelect",
             (has_any_column_privilege(${AUTH_ROLE}, 'award_proposals', 'INSERT')
              OR has_any_column_privilege(${AUTH_ROLE}, 'award_proposals', 'UPDATE')
              OR has_any_column_privilege(${AUTH_ROLE}, 'award_proposal_decisions', 'INSERT')
              OR has_any_column_privilege(${AUTH_ROLE}, 'award_proposal_decisions', 'UPDATE')
              OR has_table_privilege(${AUTH_ROLE}, 'award_proposals', 'DELETE')
              OR has_table_privilege(${AUTH_ROLE}, 'award_proposal_decisions', 'DELETE')) AS "authWrites",
             (has_any_column_privilege(${APP_ROLE}, 'award_proposals', 'SELECT')
              OR has_any_column_privilege(${APP_ROLE}, 'award_proposal_decisions', 'SELECT')) AS "appAny",
             EXISTS (SELECT 1 FROM afldb_meta.app_readable_tables
                      WHERE name IN ('award_proposals', 'award_proposal_decisions')) AS "appRegistered"
    `;
    expect(others.authSelect).toBe(true);
    expect(others.authWrites).toBe(false);
    // Proposals hold unvetted data: never a public read surface.
    expect(others.appAny).toBe(false);
    expect(others.appRegistered).toBe(false);
  });

  // AFLDB V2 Stage 4 (migration 112). The published-derivation ledger: afldb_import inserts a
  // row per publication (and a new row per supersession) and can never rewrite one. NOT RUN from
  // the V2 workstation: this needs a database migrated through 112 and reconciled by
  // db:privileges (the in-memory PGlite proof in tests/v2-coleman-publication-pglite.test.ts runs
  // the migration's own grants against STUB roles only).
  it('inserts derived award results and can never rewrite or delete one (migration 112)', async () => {
    const [results] = await sql<{
      selects: boolean; inserts: boolean; updates: boolean; deletes: boolean;
      truncates: boolean; registered: boolean; sequenceUsage: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'derived_award_results', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'derived_award_results', 'INSERT')   AS inserts,
             (has_table_privilege(${IMPORT_ROLE}, 'derived_award_results', 'UPDATE')
              OR has_any_column_privilege(${IMPORT_ROLE}, 'derived_award_results', 'UPDATE')) AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'derived_award_results', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'derived_award_results', 'TRUNCATE') AS truncates,
             EXISTS (SELECT 1 FROM afldb_meta.import_writable_tables
                      WHERE name = 'derived_award_results') AS registered,
             has_sequence_privilege(${IMPORT_ROLE}, 'derived_award_results_id_seq', 'USAGE') AS "sequenceUsage"
    `;
    expect(results).toEqual({
      selects: true, inserts: true, updates: false, deletes: false,
      truncates: false, registered: false, sequenceUsage: true,
    });

    const [others] = await sql<{
      authSelect: boolean; authWrites: boolean; appAny: boolean; appRegistered: boolean;
    }[]>`
      SELECT has_table_privilege(${AUTH_ROLE}, 'derived_award_results', 'SELECT') AS "authSelect",
             (has_any_column_privilege(${AUTH_ROLE}, 'derived_award_results', 'INSERT')
              OR has_any_column_privilege(${AUTH_ROLE}, 'derived_award_results', 'UPDATE')
              OR has_table_privilege(${AUTH_ROLE}, 'derived_award_results', 'DELETE')) AS "authWrites",
             has_any_column_privilege(${APP_ROLE}, 'derived_award_results', 'SELECT') AS "appAny",
             EXISTS (SELECT 1 FROM afldb_meta.app_readable_tables
                      WHERE name = 'derived_award_results') AS "appRegistered"
    `;
    expect(others.authSelect).toBe(true);
    expect(others.authWrites).toBe(false);
    expect(others.appAny).toBe(false);
    expect(others.appRegistered).toBe(false);
  });

  // AFLDB V2 Launch F (migration 113). The Brownlow eligibility decision ledger: afldb_import inserts a
  // row per decision (and a new row per reversal) and can never rewrite one. Needs a database migrated through 113
  // and reconciled by db:privileges.
  it('inserts Brownlow eligibility decisions and can never rewrite or delete one (migration 113)', async () => {
    const [results] = await sql<{
      selects: boolean; inserts: boolean; updates: boolean; deletes: boolean;
      truncates: boolean; registered: boolean; sequenceUsage: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'brownlow_eligibility_decisions', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'brownlow_eligibility_decisions', 'INSERT')   AS inserts,
             (has_table_privilege(${IMPORT_ROLE}, 'brownlow_eligibility_decisions', 'UPDATE')
              OR has_any_column_privilege(${IMPORT_ROLE}, 'brownlow_eligibility_decisions', 'UPDATE')) AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'brownlow_eligibility_decisions', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'brownlow_eligibility_decisions', 'TRUNCATE') AS truncates,
             EXISTS (SELECT 1 FROM afldb_meta.import_writable_tables
                      WHERE name = 'brownlow_eligibility_decisions') AS registered,
             has_sequence_privilege(${IMPORT_ROLE}, 'brownlow_eligibility_decisions_id_seq', 'USAGE') AS "sequenceUsage"
    `;
    expect(results).toEqual({
      selects: true, inserts: true, updates: false, deletes: false,
      truncates: false, registered: false, sequenceUsage: true,
    });

    const [others] = await sql<{
      authSelect: boolean; authWrites: boolean; appAny: boolean; appRegistered: boolean;
    }[]>`
      SELECT has_table_privilege(${AUTH_ROLE}, 'brownlow_eligibility_decisions', 'SELECT') AS "authSelect",
             (has_any_column_privilege(${AUTH_ROLE}, 'brownlow_eligibility_decisions', 'INSERT')
              OR has_any_column_privilege(${AUTH_ROLE}, 'brownlow_eligibility_decisions', 'UPDATE')
              OR has_table_privilege(${AUTH_ROLE}, 'brownlow_eligibility_decisions', 'DELETE')) AS "authWrites",
             has_any_column_privilege(${APP_ROLE}, 'brownlow_eligibility_decisions', 'SELECT') AS "appAny",
             EXISTS (SELECT 1 FROM afldb_meta.app_readable_tables
                      WHERE name = 'brownlow_eligibility_decisions') AS "appRegistered"
    `;
    expect(others.authSelect).toBe(true);
    expect(others.authWrites).toBe(false);
    expect(others.appAny).toBe(false);
    expect(others.appRegistered).toBe(false);
  });

  // AFLDB-ISSUE-421 (migration 120). The data_issues adjudication ledger: afldb_import appends an acceptance or a
  // reopen and can never rewrite or delete one; afldb_app reads it (the decision history on the discrepancies page,
  // registered through grant_app_read: app read is fail-closed); afldb_auth holds nothing.
  it('appends data_issues adjudications and can never rewrite or delete one (migration 120)', async () => {
    const [results] = await sql<{
      selects: boolean; inserts: boolean; updates: boolean; deletes: boolean;
      truncates: boolean; registered: boolean; sequenceUsage: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'data_issue_adjudications', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'data_issue_adjudications', 'INSERT')   AS inserts,
             (has_table_privilege(${IMPORT_ROLE}, 'data_issue_adjudications', 'UPDATE')
              OR has_any_column_privilege(${IMPORT_ROLE}, 'data_issue_adjudications', 'UPDATE')) AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'data_issue_adjudications', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'data_issue_adjudications', 'TRUNCATE') AS truncates,
             EXISTS (SELECT 1 FROM afldb_meta.import_writable_tables
                      WHERE name = 'data_issue_adjudications') AS registered,
             has_sequence_privilege(${IMPORT_ROLE}, 'data_issue_adjudications_id_seq', 'USAGE') AS "sequenceUsage"
    `;
    expect(results).toEqual({
      selects: true, inserts: true, updates: false, deletes: false,
      truncates: false, registered: false, sequenceUsage: true,
    });

    const [others] = await sql<{
      appSelect: boolean; appWrites: boolean; appRegistered: boolean; authAny: boolean;
    }[]>`
      SELECT has_table_privilege(${APP_ROLE}, 'data_issue_adjudications', 'SELECT') AS "appSelect",
             (has_any_column_privilege(${APP_ROLE}, 'data_issue_adjudications', 'INSERT')
              OR has_any_column_privilege(${APP_ROLE}, 'data_issue_adjudications', 'UPDATE')
              OR has_table_privilege(${APP_ROLE}, 'data_issue_adjudications', 'DELETE')
              OR has_table_privilege(${APP_ROLE}, 'data_issue_adjudications', 'TRUNCATE')) AS "appWrites",
             EXISTS (SELECT 1 FROM afldb_meta.app_readable_tables
                      WHERE name = 'data_issue_adjudications') AS "appRegistered",
             (has_any_column_privilege(${AUTH_ROLE}, 'data_issue_adjudications', 'SELECT')
              OR has_any_column_privilege(${AUTH_ROLE}, 'data_issue_adjudications', 'INSERT')
              OR has_table_privilege(${AUTH_ROLE}, 'data_issue_adjudications', 'DELETE')) AS "authAny"
    `;
    expect(others).toEqual({ appSelect: true, appWrites: false, appRegistered: true, authAny: false });
  });

  // Review RP LOW-3: append-only for EVERY role, the owner included (migration 116's pattern), and a reopen must reverse
  // an acceptance. TRUNCATE stays possible for the owner: the promotion empties the candidate's copy in its one TRUNCATE.
  it('refuses UPDATE and DELETE on data_issues adjudications even to the owner, and a reopen of a non-acceptance (migration 120)', async () => {
    const triggers = await sql<{ def: string }[]>`
      SELECT pg_get_triggerdef(t.oid) AS def FROM pg_trigger t
       WHERE t.tgrelid = 'public.data_issue_adjudications'::regclass AND NOT t.tgisinternal ORDER BY t.tgname`;
    expect(triggers.map((t) => t.def)).toEqual([
      'CREATE TRIGGER data_issue_adjudications_append_only BEFORE DELETE OR UPDATE ON public.data_issue_adjudications '
        + 'FOR EACH STATEMENT EXECUTE FUNCTION refuse_data_issue_adjudication_mutation()',
      'CREATE TRIGGER data_issue_adjudications_reopen_supersedes_acceptance AFTER INSERT ON public.data_issue_adjudications '
        + 'FOR EACH ROW EXECUTE FUNCTION check_data_issue_adjudication_reopen()',
    ]);

    class Rollback extends Error {}
    const outcomes: Record<string, string> = {};
    try {
      await sql.begin(async (tx) => {
        const [admin] = await tx<{ id: number }[]>`
          INSERT INTO auth_users (email, role) VALUES ('i421-trigger-fixture@example.invalid', 'super_admin') RETURNING id`;
        const insert = (decision: string, supersedes: string | null, subject = 'draftguru-person:/players/i421-trigger') => tx<{ id: string }[]>`
          INSERT INTO data_issue_adjudications
            (issue_type, subject_key, decision, reason, evidence, evidence_fingerprint, supersedes_id, admin_user_id, workflow)
          VALUES ('unlinked_player_with_games', ${subject}, ${decision}, 'Trigger fixture reason (AFLDB-ISSUE-421).',
                  '{"reported_games": 3}'::jsonb, md5('{"reported_games": 3}'::jsonb::text), ${supersedes}::bigint, ${admin.id},
                  'AFLDB-ISSUE-419')
          RETURNING id::text AS id`;
        const refused = async (name: string, run: () => Promise<unknown>) => {
          try {
            await tx.savepoint(async () => { await run(); });
            outcomes[name] = 'allowed';
          } catch (error) {
            outcomes[name] = (error as Error).message;
          }
        };
        const [accepted] = await insert('accepted', null);
        await refused('update', () => tx`UPDATE data_issue_adjudications SET reason = 'Rewritten reason, never allowed.' WHERE id = ${accepted.id}::bigint`);
        await refused('delete', () => tx`DELETE FROM data_issue_adjudications WHERE id = ${accepted.id}::bigint`);
        const [reopened] = await insert('reopened', accepted.id);
        // Reopening the reopen: the CHECK and both unique indexes admit it; only the trigger refuses it.
        await refused('reopen-a-reopen', () => insert('reopened', reopened.id));
        await refused('accept-again', () => insert('accepted', reopened.id));
        // pg_restore (the promotion's data-only reinstatement) runs with an EMPTY search_path: the reopen check must
        // still find its table. A reopen of a fresh acceptance on another subject, inserted the way a restore would.
        await refused('restore-search-path', async () => {
          const subject = 'draftguru-person:/players/i421-trigger-restore';
          const [first] = await insert('accepted', null, subject);
          await tx.unsafe("SELECT set_config('search_path', '', true)");
          await tx`
            INSERT INTO public.data_issue_adjudications
              (issue_type, subject_key, decision, reason, evidence, evidence_fingerprint, supersedes_id, admin_user_id, workflow)
            VALUES ('unlinked_player_with_games', ${subject}, 'reopened', 'Trigger fixture reason (AFLDB-ISSUE-421).',
                    '{"reported_games": 3}'::pg_catalog.jsonb, pg_catalog.md5('{"reported_games": 3}'::pg_catalog.jsonb::pg_catalog.text),
                    ${first.id}::pg_catalog.int8, ${admin.id}, 'AFLDB-ISSUE-419')`;
        });
        throw new Rollback('always rolled back');
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
    expect(outcomes).toEqual({
      update: expect.stringContaining('append-only'),
      delete: expect.stringContaining('append-only'),
      'reopen-a-reopen': expect.stringContaining('which is not an acceptance'),
      'accept-again': 'allowed',                                 // a later acceptance after a reopen is the normal line
      'restore-search-path': 'allowed',
    });
  });

  // AFLDB V2 Launch F (migration 114). The award projection provenance ledger: afldb_import inserts a row per
  // projection and can never rewrite one. Needs a database migrated through 114 and reconciled by db:privileges.
  it('inserts derived award projections and can never rewrite or delete one (migration 114)', async () => {
    const [results] = await sql<{
      selects: boolean; inserts: boolean; updates: boolean; deletes: boolean;
      truncates: boolean; registered: boolean; sequenceUsage: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'derived_award_projections', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'derived_award_projections', 'INSERT')   AS inserts,
             (has_table_privilege(${IMPORT_ROLE}, 'derived_award_projections', 'UPDATE')
              OR has_any_column_privilege(${IMPORT_ROLE}, 'derived_award_projections', 'UPDATE')) AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'derived_award_projections', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'derived_award_projections', 'TRUNCATE') AS truncates,
             EXISTS (SELECT 1 FROM afldb_meta.import_writable_tables
                      WHERE name = 'derived_award_projections') AS registered,
             has_sequence_privilege(${IMPORT_ROLE}, 'derived_award_projections_id_seq', 'USAGE') AS "sequenceUsage"
    `;
    expect(results).toEqual({
      selects: true, inserts: true, updates: false, deletes: false,
      truncates: false, registered: false, sequenceUsage: true,
    });

    const [others] = await sql<{
      authSelect: boolean; authWrites: boolean; appAny: boolean; appRegistered: boolean;
    }[]>`
      SELECT has_table_privilege(${AUTH_ROLE}, 'derived_award_projections', 'SELECT') AS "authSelect",
             (has_any_column_privilege(${AUTH_ROLE}, 'derived_award_projections', 'INSERT')
              OR has_any_column_privilege(${AUTH_ROLE}, 'derived_award_projections', 'UPDATE')
              OR has_table_privilege(${AUTH_ROLE}, 'derived_award_projections', 'DELETE')) AS "authWrites",
             has_any_column_privilege(${APP_ROLE}, 'derived_award_projections', 'SELECT') AS "appAny",
             EXISTS (SELECT 1 FROM afldb_meta.app_readable_tables
                      WHERE name = 'derived_award_projections') AS "appRegistered"
    `;
    expect(others.authSelect).toBe(true);
    expect(others.authWrites).toBe(false);
    expect(others.appAny).toBe(false);
    expect(others.appRegistered).toBe(false);
  });

  it('holds only the Data Editor upsert capability on human overrides (AFLDB-ISSUE-109)', async () => {
    const [table] = await sql<{
      selects: boolean; inserts: boolean; updates: boolean;
      deletes: boolean; truncates: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'data_overrides', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'data_overrides', 'INSERT')   AS inserts,
             has_table_privilege(${IMPORT_ROLE}, 'data_overrides', 'UPDATE')   AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'data_overrides', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'data_overrides', 'TRUNCATE') AS truncates
    `;
    expect(table).toEqual({
      selects: true,
      inserts: false,
      updates: false,
      deletes: false,
      truncates: false,
    });

    const columns = await sql<{
      name: string; inserts: boolean; updates: boolean;
    }[]>`
      SELECT a.attname AS name,
             has_column_privilege(${IMPORT_ROLE}, 'data_overrides', a.attname, 'INSERT') AS inserts,
             has_column_privilege(${IMPORT_ROLE}, 'data_overrides', a.attname, 'UPDATE') AS updates
        FROM pg_attribute a
       WHERE a.attrelid = 'data_overrides'::regclass
         AND a.attnum > 0
         AND NOT a.attisdropped
       ORDER BY a.attnum
    `;
    expect(columns).toEqual([
      { name: 'id', inserts: false, updates: false },
      { name: 'entity_type', inserts: true, updates: false },
      { name: 'entity_key', inserts: true, updates: false },
      { name: 'field_group', inserts: true, updates: false },
      { name: 'override_values', inserts: true, updates: true },
      { name: 'is_active', inserts: true, updates: true },
      { name: 'admin_user_id', inserts: true, updates: true },
      { name: 'created_at', inserts: false, updates: false },
      { name: 'updated_at', inserts: true, updates: true },
    ]);

    const [sequence] = await sql<{
      usage: boolean; selects: boolean; updates: boolean;
    }[]>`
      SELECT has_sequence_privilege(
               ${IMPORT_ROLE}, 'data_overrides_id_seq', 'USAGE'
             ) AS usage,
             has_sequence_privilege(
               ${IMPORT_ROLE}, 'data_overrides_id_seq', 'SELECT'
             ) AS selects,
             has_sequence_privilege(
               ${IMPORT_ROLE}, 'data_overrides_id_seq', 'UPDATE'
             ) AS updates
    `;
    expect(sequence).toEqual({ usage: true, selects: false, updates: false });

    const [registered] = await sql<{ registered: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM afldb_meta.import_writable_tables
         WHERE name = 'data_overrides'
      ) AS registered
    `;
    expect(registered.registered).toBe(false);
  });

  it('reads player period statistics for match deletion but can never write them (AFLDB-ISSUE-253)', async () => {
    // Migration 109: deleteMatch runs as afldb_import and its AFLDB-ISSUE-180
    // pre-check reads player_match_period_stats to refuse a match that still
    // carries them. SELECT alone; the table stays unregistered
    // (AFLDB-ISSUE-142 Decision A), so no write privilege exists.
    const [table] = await sql<{
      selects: boolean; inserts: boolean; updates: boolean;
      deletes: boolean; truncates: boolean; registered: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'player_match_period_stats', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'player_match_period_stats', 'INSERT')   AS inserts,
             has_table_privilege(${IMPORT_ROLE}, 'player_match_period_stats', 'UPDATE')   AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'player_match_period_stats', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'player_match_period_stats', 'TRUNCATE') AS truncates,
             EXISTS (
               SELECT 1 FROM afldb_meta.import_writable_tables
                WHERE name = 'player_match_period_stats'
             ) AS registered
    `;
    expect(
      table,
      'run npm run db:migrate and npm run db:privileges: migration 109 and its '
      + 'privileges.sql mirror grant the read after the registry revoke loop',
    ).toEqual({
      selects: true, inserts: false, updates: false,
      deletes: false, truncates: false, registered: false,
    });

    const sequences = await sql<{ name: string; usage: boolean; updates: boolean }[]>`
      SELECT s.name,
             has_sequence_privilege(${IMPORT_ROLE}, s.name, 'USAGE')  AS usage,
             has_sequence_privilege(${IMPORT_ROLE}, s.name, 'UPDATE') AS updates
        FROM afldb_meta.owned_sequences('player_match_period_stats') AS s(name)
    `;
    expect(sequences.filter((s) => s.usage || s.updates)).toEqual([]);
  });

  it('cannot reset the sequence behind an operational table', async () => {
    // Migration 039 revoked the operational TABLES from this role and left
    // their identity sequences reachable, and migration 011 had granted
    // UPDATE on every sequence in `public`. UPDATE on a sequence is what
    // setval() needs: setval('auth_users_id_seq', 1) makes every
    // subsequent insert fail on a duplicate key, which is a way into the
    // auth path from the ETL role without touching the auth table at all.
    const rows = await sql<{ sequence: string; privilege: string }[]>`
      SELECT s.name AS sequence, p.privilege
        FROM unnest(${OPERATIONAL_TABLES}::text[]) AS t(name)
       CROSS JOIN LATERAL afldb_meta.owned_sequences(t.name) AS s(name)
       CROSS JOIN LATERAL (VALUES ('USAGE'), ('SELECT'), ('UPDATE')) AS p(privilege)
       WHERE has_sequence_privilege(${IMPORT_ROLE}, 'public.' || quote_ident(s.name), p.privilege)
       ORDER BY 1, 2
    `;
    expect(rows).toEqual([]);
  });

  it('can still fast-forward the sequences it bulk-loads', async () => {
    // The counterweight. The importer loads players and matches with the
    // legacy ids so parity checks stay exact, then calls setval() -- which
    // is why UPDATE on these sequences is granted rather than merely USAGE
    // (migration 011).
    const rows = await sql<{ sequence: string; held: boolean }[]>`
      SELECT s.name AS sequence,
             has_sequence_privilege(${IMPORT_ROLE}, 'public.' || quote_ident(s.name), 'UPDATE') AS held
        FROM unnest(ARRAY['players', 'matches', 'import_batches']) AS t(name)
       CROSS JOIN LATERAL afldb_meta.owned_sequences(t.name) AS s(name)
       ORDER BY 1
    `;
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((r) => !r.held).map((r) => r.sequence)).toEqual([]);
  });

  it('cannot write the settings the home page renders', async () => {
    // site_settings is app-readable by design (034), and the reconciler
    // used to infer "operational" as the complement of what afldb_app may
    // read -- so it classed site_settings as a statistical table and
    // handed the ETL role DELETE and TRUNCATE on the site's runtime
    // configuration. Two registries instead of one inference (045).
    const [privileges] = await sql<{
      selects: boolean; inserts: boolean; updates: boolean;
      deletes: boolean; truncates: boolean;
    }[]>`
      SELECT has_table_privilege(${IMPORT_ROLE}, 'site_settings', 'SELECT')   AS selects,
             has_table_privilege(${IMPORT_ROLE}, 'site_settings', 'INSERT')   AS inserts,
             has_table_privilege(${IMPORT_ROLE}, 'site_settings', 'UPDATE')   AS updates,
             has_table_privilege(${IMPORT_ROLE}, 'site_settings', 'DELETE')   AS deletes,
             has_table_privilege(${IMPORT_ROLE}, 'site_settings', 'TRUNCATE') AS truncates
    `;
    expect(privileges).toEqual({
      selects: false,
      inserts: false,
      updates: false,
      deletes: false,
      truncates: false,
    });
  });

  it('still writes the statistical tables it reloads', async () => {
    // The counterweight: the revokes above must not have cost the ETL
    // role the access the nightly import actually runs on.
    const rows = await sql<{ name: string; privilege: string; held: boolean }[]>`
      SELECT t.name, p.privilege,
             has_table_privilege(${IMPORT_ROLE}, t.name, p.privilege) AS held
        FROM unnest(ARRAY['players', 'clubs', 'matches', 'seasons',
                          'player_career_stats', 'player_match_stats',
                          'import_batches']) AS t(name)
       CROSS JOIN LATERAL (VALUES ('SELECT'), ('INSERT'), ('UPDATE'),
                                  ('DELETE'), ('TRUNCATE')) AS p(privilege)
       ORDER BY 1, 2
    `;
    const lost = rows.filter((r) => !r.held).map((r) => `${r.name}.${r.privilege}`);
    expect(lost).toEqual([]);
  });
});

/*
 * AFLDB-ISSUE-099 T5, amendments A9 and A11 — the two staging projections
 * migration 076 created.
 *
 * A9: 076 deliberately did NOT register them in tools/maintenance/privileges.sql,
 * because the reconciler already grants the whole `staging` schema. That was
 * read out of the source; these tests prove it out of the APPLIED catalogue
 * instead, because a privilege claim inferred from a script is exactly the kind
 * that has been wrong before (023 auth tables, 037 site_media, both past a
 * header saying no grant was intended).
 *
 * A11: the importer holds TRUNCATE on both tables. It was granted at CREATE
 * TABLE time by migration 014's staging default privilege, NOT by 076 -- whose
 * four GRANT statements are inert, naming a subset of what the default had
 * already applied. ISSUE-099 accepts that inherited repository-wide staging
 * policy rather than introducing the repository's first per-table staging
 * exception: it does not require TRUNCATE, but these tables hold disposable
 * re-derivable staging data that cannot mutate a canonical fact, afldb_app is
 * read-only on them, and afldb_auth cannot reach the schema at all.
 *
 * That acceptance carries obligation O2, discharged by the second test below:
 * the staging default privilege is asserted EXPLICITLY, so a future widening of
 * the blanket policy fails here instead of silently applying to every staging
 * table, present and future. (O1 -- proving the ISSUE-099 code path never
 * issues TRUNCATE or DELETE against either projection -- belongs to the settle
 * implementation and is asserted there, not in a grant.)
 */
describe('AFL Tables settle projections are privileged like the rest of staging', () => {
  const PROJECTIONS = ['afltables_match', 'afltables_player_match'];

  /** Migration 014's staging policy: DML plus TRUNCATE, and nothing else. */
  const STAGING_IMPORT_GRANTS = ['DELETE', 'INSERT', 'SELECT', 'TRUNCATE', 'UPDATE'];

  it('carries exactly the schema-wide staging grants, and nothing wider', async () => {
    const rows = await sql<{ name: string; privileges: string }[]>`
      SELECT c.relname AS name,
             coalesce(string_agg(p.privilege, ', ' ORDER BY p.privilege)
                      FILTER (WHERE has_table_privilege(${IMPORT_ROLE}, c.oid, p.privilege)),
                      '') AS privileges
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       CROSS JOIN LATERAL (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
                                  ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) AS p(privilege)
       WHERE n.nspname = 'staging'
         AND c.relname = ANY(${[...PROJECTIONS, 'source_payloads']})
       GROUP BY c.relname
       ORDER BY 1
    `;
    const byName = Object.fromEntries(rows.map((r) => [r.name, r.privileges]));
    expect(Object.keys(byName).sort()).toEqual([...PROJECTIONS, 'source_payloads'].sort());
    for (const name of [...PROJECTIONS, 'source_payloads']) {
      // The expected set is stated OUTRIGHT rather than inferred from the
      // comparator, so this asserts the accepted A11 contract rather than
      // merely observing that the new tables resemble an existing one. No
      // REFERENCES, no TRIGGER, nothing beyond DML plus TRUNCATE.
      expect(byName[name].split(', ').sort(), `${name} privileges`)
        .toEqual(STAGING_IMPORT_GRANTS);
    }
  });

  it('inherits that from migration 014, whose default privilege is pinned here', async () => {
    // Obligation O2. The grants above exist because of a DEFAULT privilege
    // attached to (afldb_owner, staging) -- a catalogue rule no source-text
    // check can see, and the reason 076's "grants no TRUNCATE" was true of the
    // migration and false of the applied database. Pinning it means a widening
    // of the blanket staging policy fails HERE, once, instead of silently
    // applying to every staging table that any future migration creates.
    const rows = await sql<{ role: string; acl: string[] }[]>`
      SELECT pg_get_userbyid(d.defaclrole) AS role,
             array_agg(a::text ORDER BY a::text) AS acl
        FROM pg_default_acl d
        JOIN pg_namespace n ON n.oid = d.defaclnamespace
       CROSS JOIN LATERAL unnest(d.defaclacl) AS a
       WHERE n.nspname = 'staging' AND d.defaclobjtype = 'r'
       GROUP BY 1
       ORDER BY 1
    `;
    // One granting role, and exactly the two entries migration 014 declares:
    // the importer's DML+TRUNCATE, and the app's read. `arwdD` is
    // INSERT/SELECT/UPDATE/DELETE/TRUNCATE.
    expect(rows.map((r) => r.role)).toEqual(['afldb_owner']);
    expect(rows[0].acl).toEqual([
      'afldb_app=r/afldb_owner',
      'afldb_import=arwdD/afldb_owner',
    ]);
  });

  it('keeps the app read-only on them and afldb_auth out entirely', async () => {
    const rows = await sql<{
      name: string; appReads: boolean; appWrites: boolean; authUsage: boolean;
    }[]>`
      SELECT c.relname AS name,
             has_table_privilege(${APP_ROLE}, c.oid, 'SELECT') AS "appReads",
             (has_any_column_privilege(${APP_ROLE}, c.oid, 'INSERT')
              OR has_any_column_privilege(${APP_ROLE}, c.oid, 'UPDATE')
              OR has_table_privilege(${APP_ROLE}, c.oid, 'DELETE')
              OR has_table_privilege(${APP_ROLE}, c.oid, 'TRUNCATE')) AS "appWrites",
             has_schema_privilege(${AUTH_ROLE}, 'staging', 'USAGE') AS "authUsage"
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'staging' AND c.relname = ANY(${PROJECTIONS})
       ORDER BY 1
    `;
    expect(rows.map((r) => r.name)).toEqual(PROJECTIONS);
    for (const row of rows) {
      expect(row.appReads, `${row.name} must be app-readable`).toBe(true);
      expect(row.appWrites, `${row.name} must not be app-writable`).toBe(false);
      // afldb_auth never gets USAGE on staging, so it cannot reach these at
      // all. Migration 076 grants it nothing, and must not start to.
      expect(row.authUsage, 'afldb_auth must have no route into staging').toBe(false);
    }
  });

  it('leaves migration 074 append-only ledger boundary untouched', async () => {
    // 076 must not have widened the promotion ledger as a side effect. It is
    // append-only BY GRANT: afldb_auth holds SELECT and INSERT, nothing else,
    // and the importer is deliberately not registered for it at all.
    const [ledger] = await sql<{
      authSelect: boolean; authInsert: boolean; authUpdate: boolean;
      authDelete: boolean; authTruncate: boolean; importInsert: boolean;
    }[]>`
      SELECT has_table_privilege(${AUTH_ROLE}, 'promotion_decisions', 'SELECT')     AS "authSelect",
             has_table_privilege(${AUTH_ROLE}, 'promotion_decisions', 'INSERT')     AS "authInsert",
             has_table_privilege(${AUTH_ROLE}, 'promotion_decisions', 'UPDATE')     AS "authUpdate",
             has_table_privilege(${AUTH_ROLE}, 'promotion_decisions', 'DELETE')     AS "authDelete",
             has_table_privilege(${AUTH_ROLE}, 'promotion_decisions', 'TRUNCATE')   AS "authTruncate",
             has_table_privilege(${IMPORT_ROLE}, 'promotion_decisions', 'INSERT')   AS "importInsert"
    `;
    expect(ledger).toEqual({
      authSelect: true,
      authInsert: true,
      authUpdate: false,
      authDelete: false,
      authTruncate: false,
      importInsert: false,
    });
  });

  it('changed no grant by adding a column to data_issues', async () => {
    // An added column cannot change a table-level grant, but it CAN change a
    // column-scoped one, and data_issues is app-readable. This asserts the
    // whole shape rather than assuming.
    const [issues] = await sql<{
      appSelect: boolean; appWrites: boolean; importInsert: boolean; hasKey: boolean;
    }[]>`
      SELECT has_table_privilege(${APP_ROLE}, 'data_issues', 'SELECT')  AS "appSelect",
             (has_any_column_privilege(${APP_ROLE}, 'data_issues', 'INSERT')
              OR has_any_column_privilege(${APP_ROLE}, 'data_issues', 'UPDATE')
              OR has_table_privilege(${APP_ROLE}, 'data_issues', 'DELETE')) AS "appWrites",
             has_table_privilege(${IMPORT_ROLE}, 'data_issues', 'INSERT') AS "importInsert",
             EXISTS (SELECT 1 FROM information_schema.columns
                      WHERE table_schema = 'public' AND table_name = 'data_issues'
                        AND column_name = 'issue_key') AS "hasKey"
    `;
    expect(issues).toEqual({
      appSelect: true,
      appWrites: false,
      importInsert: true,
      hasKey: true,
    });
  });
});
