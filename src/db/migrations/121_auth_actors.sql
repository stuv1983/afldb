-- =====================================================================
-- AFLDB 121 -- auth_actors: permanent, anonymous actor identities, so an
-- administrator account can really be deleted (AFLDB-ISSUE-452)
-- =====================================================================
-- Until this migration every attribution column (data_edits.admin_user_id,
-- data_overrides.admin_user_id, auth_audit_log.actor_user_id, the Brownlow,
-- award, adjudication and media ledgers, ...) was a NO ACTION foreign key
-- into auth_users, and afldb_auth held no DELETE. An account that had ever
-- done anything could therefore only be deactivated: its email, password
-- hash and TOTP secret stayed in the database for good.
--
-- This migration separates the two things auth_users was:
--
--   auth_users   the ACCOUNT: email, role, credentials. Deletable.
--   auth_actors  the ACTOR: an id, when it was created and when its account
--                was deleted. No email, name, role, credential or any other
--                personal data. Permanent: every attribution points here.
--
-- Every foreign key into auth_users is repointed at auth_actors EXCEPT
-- auth_sessions.user_id, which belongs to the account and keeps its
-- ON DELETE CASCADE. No row of any ledger is read, rewritten or renumbered:
-- an actor has the id its account has, so each stored id stays true. The
-- append-only ledgers' triggers see nothing, because no row changes.
--
-- An id is never reused. Inserting an account under the id of a DELETED
-- actor is refused, so a restored sequence can never hand a new person the
-- history of a former one (and a reused EMAIL gets a new id, so it inherits
-- neither history nor privilege).
--
-- Kept in step by two triggers on auth_users, so that no writer of accounts
-- (the application, tools/admin, rebuild and promotion tools, a data-only
-- restore of a dump taken before this migration) has to know the table:
--   AFTER INSERT  registers the actor. AFTER, not BEFORE: an
--                 INSERT ... ON CONFLICT DO UPDATE fires BEFORE INSERT
--                 triggers for a row it then does not insert, which would
--                 leave an actor for every re-accepted invitation.
--   AFTER DELETE  stamps deleted_at.
-- auth_users.id -> auth_actors(id) is DEFERRABLE INITIALLY DEFERRED because
-- the actor is registered after the account row exists.
--
-- Privileges: afldb_auth gains DELETE on auth_users (the deletion is decided
-- and audited in src/db/queries/admin-deletion.ts) and SELECT on
-- auth_actors. Nobody but the owner may write auth_actors; the triggers do
-- it as SECURITY DEFINER. afldb_app and afldb_import get nothing. Mirrored
-- in tools/maintenance/privileges.sql.
--
-- Locks: ACCESS EXCLUSIVE on every table with an author, held to the end of
-- the transaction. lock_timeout below makes a busy table end the migration
-- with nothing changed, instead of queueing every reader behind it: run it
-- with the writers stopped, and run it again if it was refused.
--
-- Deployment order: this migration and db:privileges BEFORE the code that
-- deletes accounts. The code before it works unchanged on this schema.
-- Rollback: possible only while no actor is deleted, by repointing the
-- constraints back; afterwards the ledgers hold ids auth_users lacks.
-- =====================================================================

SET LOCAL lock_timeout = '10s';

CREATE TABLE auth_actors (
  id         integer     PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

COMMENT ON TABLE auth_actors IS
  'AFLDB-ISSUE-452: the permanent identity every administrative attribution points at. One row per account that ever existed, with the account''s own id. Holds no personal data and no credential. deleted_at is set when the account''s auth_users row is deleted; the id is never used again.';
COMMENT ON COLUMN auth_actors.deleted_at IS
  'When the account was permanently deleted. NULL while the auth_users row exists.';

INSERT INTO auth_actors (id, created_at) SELECT id, created_at FROM auth_users;

-- search_path is pinned and every relation qualified: SECURITY DEFINER, and
-- pg_restore runs with an empty search_path (the migration 120 lesson).
CREATE FUNCTION public.register_auth_actor() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  INSERT INTO public.auth_actors (id, created_at) VALUES (NEW.id, NEW.created_at)
  ON CONFLICT (id) DO NOTHING;
  IF NOT FOUND AND EXISTS (
       SELECT 1 FROM public.auth_actors a WHERE a.id = NEW.id AND a.deleted_at IS NOT NULL) THEN
    RAISE EXCEPTION 'auth_users.id % belonged to a deleted account and is never reused (AFLDB-ISSUE-452)', NEW.id
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER auth_users_register_actor AFTER INSERT ON auth_users
  FOR EACH ROW EXECUTE FUNCTION public.register_auth_actor();

CREATE FUNCTION public.retire_auth_actor() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  UPDATE public.auth_actors SET deleted_at = now() WHERE id = OLD.id;
  RETURN NULL;
END $$;
CREATE TRIGGER auth_users_retire_actor AFTER DELETE ON auth_users
  FOR EACH ROW EXECUTE FUNCTION public.retire_auth_actor();

-- The one legitimate change of an actor is NULL -> deleted_at. Refused for
-- every role, the owner included: a renumbered or revived actor would
-- silently reassign history.
CREATE FUNCTION public.guard_auth_actor() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR OLD.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'auth_actors is permanent: actor % can only be marked deleted, once (AFLDB-ISSUE-452)', OLD.id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER auth_actors_permanent BEFORE UPDATE ON auth_actors
  FOR EACH ROW EXECUTE FUNCTION public.guard_auth_actor();

REVOKE ALL ON FUNCTION public.register_auth_actor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.retire_auth_actor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.guard_auth_actor() FROM PUBLIC;

-- ---------------------------------------------------------------------
-- Repoint every attribution, read from the catalogue rather than from a
-- typed list, so none can be missed. Name, columns and ON DELETE/UPDATE
-- behaviour are kept; ADD CONSTRAINT validates every existing row.
-- ---------------------------------------------------------------------
DO $$
DECLARE
  fk record;
  definition text;
  moved int := 0;
BEGIN
  FOR fk IN
    SELECT con.oid, con.conname, con.conrelid::regclass AS child
      FROM pg_constraint con
     WHERE con.contype = 'f' AND con.conparentid = 0
       AND con.confrelid = 'public.auth_users'::regclass
       AND con.conrelid <> 'public.auth_sessions'::regclass
     ORDER BY con.conrelid::regclass::text, con.conname
  LOOP
    definition := regexp_replace(pg_get_constraintdef(fk.oid),
                                 ' REFERENCES (public\.)?auth_users\(', ' REFERENCES public.auth_actors(');
    IF definition !~ ' REFERENCES public\.auth_actors\(id\)' THEN
      RAISE EXCEPTION 'cannot repoint %.%: %', fk.child, fk.conname, pg_get_constraintdef(fk.oid);
    END IF;
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I, ADD CONSTRAINT %I %s',
                   fk.child, fk.conname, fk.conname, definition);
    moved := moved + 1;
  END LOOP;
  IF moved = 0 THEN
    RAISE EXCEPTION 'no attribution foreign key into auth_users was found';
  END IF;
  IF (SELECT count(*) FROM pg_constraint
       WHERE contype = 'f' AND confrelid = 'public.auth_users'::regclass) <> 1 THEN
    RAISE EXCEPTION 'auth_users must be referenced by auth_sessions alone';
  END IF;
END
$$;

ALTER TABLE auth_users ADD CONSTRAINT auth_users_actor_fkey
  FOREIGN KEY (id) REFERENCES auth_actors(id) DEFERRABLE INITIALLY DEFERRED;

-- ---------------------------------------------------------------------
-- What an account is referenced by, for the confirmation page
-- ---------------------------------------------------------------------
-- Counts only, from the catalogue, so a table added later is counted
-- without an edit here. SECURITY DEFINER because afldb_auth may not read
-- every ledger; it learns how many rows name one actor and nothing else.
-- The only dynamic parts are identifiers taken from pg_constraint and
-- quoted by format(%I); the actor id is bound.
CREATE FUNCTION public.auth_actor_reference_counts(p_actor_id integer)
RETURNS TABLE (table_name text, column_name text, row_count bigint)
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
DECLARE
  ref record;
BEGIN
  FOR ref IN
    SELECT n.nspname, c.relname, a.attname
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = con.conkey[1]
     WHERE con.contype = 'f' AND con.conparentid = 0
       AND con.confrelid = 'public.auth_actors'::regclass
       AND con.conrelid <> 'public.auth_users'::regclass
     ORDER BY c.relname, a.attname
  LOOP
    table_name := ref.relname;
    column_name := ref.attname;
    EXECUTE format('SELECT count(*) FROM %I.%I WHERE %I = $1', ref.nspname, ref.relname, ref.attname)
      INTO row_count USING p_actor_id;
    IF row_count > 0 THEN RETURN NEXT; END IF;
  END LOOP;
END
$fn$;
COMMENT ON FUNCTION public.auth_actor_reference_counts(integer) IS
  'AFLDB-ISSUE-452: how many rows of each table are attributed to one actor. Counts only; shown before an account is deleted.';
REVOKE ALL ON FUNCTION public.auth_actor_reference_counts(integer) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_auth') THEN
    GRANT SELECT ON auth_actors TO afldb_auth;
    GRANT DELETE ON auth_users TO afldb_auth;
    GRANT EXECUTE ON FUNCTION public.auth_actor_reference_counts(integer) TO afldb_auth;
  END IF;
END
$$;
