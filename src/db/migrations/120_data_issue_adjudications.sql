-- =====================================================================
-- AFLDB 120 -- data_issue_adjudications: the durable ledger of human
-- discrepancy decisions (AFLDB-ISSUE-421, AFLDB-ISSUE-419)
-- =====================================================================
-- data_issues is import-writable (migration 001, registered by 045), so a
-- promotion keeps the REBUILT copy (tools/db/promotion-inventory.ts,
-- docs/production-promotion.md section 1). The rebuilt writers file every
-- player discrepancy open again, so before this migration every human
-- resolution of one (an AFLDB-ISSUE-419 acceptance, or an operator-SQL
-- adjudication) came back open after a rebuild and promotion, and
-- players.dob_disputed was set again, with nothing reporting the loss
-- (AFLDB-ISSUE-421, independent review RE MED-1).
--
-- This table is the durable authority for those decisions. It follows the
-- shape of the existing human ledgers that already survive a promotion
-- (afl_api_identity_adjudications, migration 104; award_proposals, 111):
--
--   * production-owned, NOT import-writable: it is reinstated from the
--     pre-cutover backup (promotion-inventory.ts entry), and a post-
--     promotion replay (tools/migration/replay_data_issue_adjudications.ts)
--     re-applies each standing acceptance to the rebuilt data_issues row;
--   * keyed on STABLE identities only, never on a database-generated id
--     into rebuilt data, so it reinstates with no lineage remap:
--       unlinked_player_with_games  subject_key = the writer's own
--                                   issue_key, 'draftguru-person:' ||
--                                   draft_persons.player_url (the durable
--                                   DraftGuru source key, migration 069);
--       dob_conflict                subject_key = the player's durable
--                                   identity (src/db/queries/player-
--                                   identity.ts resolvePlayerIdentity):
--                                   'afltables:<profile path>' or
--                                   'manual_admin_edit:<token>';
--   * bound to the exact EVIDENCE the administrator adjudicated (the
--     reported games; or every assertion, with its source record key, and
--     the stored date kept), with a fingerprint, so an unchanged rebuild
--     re-applies it and a material source change does not;
--   * append-only: a new acceptance or an audited reopen is a NEW row that
--     names the row it supersedes, in the same subject. Nothing is ever
--     updated or deleted, so a superseded acceptance stays in the history.
--
-- An adjudication never links, unlinks or creates a player and never
-- writes a date of birth: it records a data-quality decision only.
--
-- Written by afldb_import in the SAME transaction as the data_issues row it
-- resolves (the migration-066/AFLDB-ISSUE-027 pattern): an audit failure
-- rolls the decision back. Grants: SELECT, INSERT and sequence USAGE to
-- afldb_import; SELECT to afldb_app through grant_app_read() (the review
-- page reads the history; the same reason text is already app-readable in
-- data_issues.details). No role gets UPDATE, DELETE or TRUNCATE.
-- Mirrored in tools/maintenance/privileges.sql.
--
-- Deployment order (the ISSUE-027 lesson): this migration and
-- db:privileges land BEFORE the application code that writes the table,
-- or every acceptance fails closed with no write.
-- =====================================================================

CREATE TABLE data_issue_adjudications (
  id                    bigint       PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  issue_type            text         NOT NULL
                                     CHECK (issue_type IN ('unlinked_player_with_games', 'dob_conflict')),
  subject_key           text         NOT NULL,
  decision              text         NOT NULL CHECK (decision IN ('accepted', 'reopened')),
  -- The administrator's reason, as entered (trimmed and bounded by the application, 10 to 1,000 characters).
  reason                text         NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 1000),
  -- The adjudicated evidence, reduced form (see the header). Canonical jsonb, so the fingerprint is stable.
  evidence              jsonb        NOT NULL CHECK (jsonb_typeof(evidence) = 'object'),
  evidence_fingerprint  text         NOT NULL,
  -- The previous decision for the SAME subject (the composite foreign key below), or NULL for the first.
  supersedes_id         bigint,
  admin_user_id         integer      NOT NULL REFERENCES auth_users(id),
  workflow              text         NOT NULL CHECK (btrim(workflow) <> ''),
  created_at            timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT data_issue_adjudications_subject_ck CHECK (
       (issue_type = 'unlinked_player_with_games' AND subject_key ~ '^draftguru-person:.+$')
    OR (issue_type = 'dob_conflict' AND subject_key ~ '^(afltables:.+|manual_admin_edit:.+)$')),
  CONSTRAINT data_issue_adjudications_fingerprint_ck CHECK (evidence_fingerprint = md5(evidence::text)),
  CONSTRAINT data_issue_adjudications_reopen_ck CHECK (decision <> 'reopened' OR supersedes_id IS NOT NULL),
  CONSTRAINT data_issue_adjudications_subject_uq UNIQUE (id, issue_type, subject_key),
  CONSTRAINT data_issue_adjudications_supersedes_fk
    FOREIGN KEY (supersedes_id, issue_type, subject_key)
    REFERENCES data_issue_adjudications (id, issue_type, subject_key)
);

-- One history per subject, and it is a line: one first decision, and no decision superseded twice.
CREATE UNIQUE INDEX uq_data_issue_adjudications_first
  ON data_issue_adjudications (issue_type, subject_key) WHERE supersedes_id IS NULL;
CREATE UNIQUE INDEX uq_data_issue_adjudications_supersedes
  ON data_issue_adjudications (supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX ix_data_issue_adjudications_subject
  ON data_issue_adjudications (issue_type, subject_key, id);
CREATE INDEX ix_data_issue_adjudications_admin_user_id
  ON data_issue_adjudications (admin_user_id);

COMMENT ON TABLE data_issue_adjudications IS
  'AFLDB-ISSUE-421: append-only ledger of human decisions on player discrepancies (AFLDB-ISSUE-419 acceptances and audited reopens). Production-owned and reinstated on promotion; keyed on stable identities (subject_key) plus the adjudicated evidence and its fingerprint, never on a data_issues or players id. A post-promotion replay re-applies each standing acceptance whose evidence is unchanged. No role gets UPDATE, DELETE or TRUNCATE, and a trigger refuses UPDATE and DELETE even to the owner.';
COMMENT ON COLUMN data_issue_adjudications.subject_key IS
  'Stable identity of what was adjudicated: the backlog writer''s issue_key (draftguru-person:<player_url>), or the player''s durable identity (afltables:<profile path> or manual_admin_edit:<token>) for a birth-date discrepancy.';
COMMENT ON COLUMN data_issue_adjudications.evidence IS
  'The evidence the decision covers: {"reported_games": n} for the backlog; {"assertions": [{pass_key, external_id, asserted, existing_at_detection}, ...], "stored_dob": "YYYY-MM-DD" or null} for a birth date. A replay applies an acceptance only where the current issue presents this same evidence for the same subject.';
COMMENT ON COLUMN data_issue_adjudications.supersedes_id IS
  'The previous decision for the same subject: a reopen names the acceptance it reverses; a later acceptance names the decision before it. The superseded row is kept.';

-- Review RP LOW-3: append-only for EVERY role, the owner included, as migration 116 does for the Brownlow receipts.
-- UPDATE and DELETE are refused by a statement trigger. TRUNCATE is NOT refused: the promotion empties the rebuilt
-- candidate's copy in its one TRUNCATE statement before the production rows are reinstated (promotion-truncate.sql),
-- and no role but the owner holds TRUNCATE. Rollback of this migration drops the table, which drops both triggers;
-- drop the two functions after it.
CREATE FUNCTION refuse_data_issue_adjudication_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'data_issue_adjudications is append-only (AFLDB-ISSUE-421): record a new decision instead'; END $$;
CREATE TRIGGER data_issue_adjudications_append_only BEFORE UPDATE OR DELETE
  ON data_issue_adjudications FOR EACH STATEMENT EXECUTE FUNCTION refuse_data_issue_adjudication_mutation();

-- A reopen reverses an ACCEPTANCE: the decision it supersedes must be an `accepted` one (the composite foreign key
-- already holds it to the same subject). AFTER ROW, so it fires at the end of the statement, like the foreign key, and
-- a data-only restore (COPY) in any row order is checked against the complete table. The table is schema-qualified and
-- the search_path pinned: pg_restore runs with an EMPTY search_path, so an unqualified name fails the promotion's
-- data-only reinstatement of this table (found by the stream P end-to-end run, cycle 23 Dec 2026).
CREATE FUNCTION check_data_issue_adjudication_reopen() RETURNS trigger LANGUAGE plpgsql
  SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.decision = 'reopened' AND NOT EXISTS (
       SELECT 1 FROM public.data_issue_adjudications s WHERE s.id = NEW.supersedes_id AND s.decision = 'accepted') THEN
    RAISE EXCEPTION 'data_issue_adjudications % reopens decision %, which is not an acceptance (AFLDB-ISSUE-421)',
      NEW.id, NEW.supersedes_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER data_issue_adjudications_reopen_supersedes_acceptance AFTER INSERT
  ON data_issue_adjudications FOR EACH ROW EXECUTE FUNCTION check_data_issue_adjudication_reopen();

SELECT afldb_meta.grant_app_read('data_issue_adjudications');

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'afldb_import') THEN
    GRANT SELECT, INSERT ON data_issue_adjudications TO afldb_import;
    GRANT USAGE ON SEQUENCE data_issue_adjudications_id_seq TO afldb_import;
  END IF;
END
$$;
