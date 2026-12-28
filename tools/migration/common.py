"""Shared infrastructure for AFLDB migration and import tooling.

Provides connection handling, import-batch tracking and bulk-load
helpers used by every importer.

Design notes
------------
* The legacy SQLite database is opened strictly read-only. AFLDB never
  writes to Sports Data Lab data.
* Every import runs inside an ``ImportBatch``, which records counts and
  status even when the import fails. A batch that raises is marked
  ``failed`` with the error text rather than disappearing.
* Rejected rows are written to ``import_rejections``; they are never
  silently dropped.
"""

from __future__ import annotations

import json
import os
import re
import sqlite3
import sys
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable, Iterator, Sequence

import psycopg

# --------------------------------------------------------------------------
# Environment
# --------------------------------------------------------------------------


def load_env(env_path: Path | None = None) -> None:
    """Load KEY=VALUE pairs from .env into os.environ (no overwrite).

    AFLDB-ISSUE-381: honours ``AFLDB_SKIP_DOTENV=1`` exactly as the Node
    loader does (``tools/current-season/load-env.ts``, AFLDB-ISSUE-244 F029).
    A systemd wrapper exports it after the unit's UnsetEnvironment= has
    narrowed the environment, so the file is never opened and a stripped
    credential cannot come back in-process. Manual runs are unchanged.
    """
    if os.environ.get("AFLDB_SKIP_DOTENV") == "1":
        return
    path = env_path or Path(__file__).resolve().parents[2] / ".env"
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip())


def require_env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        sys.exit(f"ERROR: required environment variable {name} is not set.")
    return value


def safe_dsn(dsn: str) -> str:
    """Connection string with the password removed, safe to log."""
    try:
        from urllib.parse import urlparse

        u = urlparse(dsn)
        return f"{u.username}@{u.hostname}:{u.port}{u.path}"
    except Exception:
        return "<connection>"


# --------------------------------------------------------------------------
# Connections
# --------------------------------------------------------------------------


def connect_legacy(path: str | None = None) -> sqlite3.Connection:
    """Open the legacy AFL SQLite database read-only."""
    db_path = path or require_env("AFLDB_LEGACY_SQLITE")
    if not Path(db_path).exists():
        sys.exit(f"ERROR: legacy database not found: {db_path}")
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    return con


def connect_pg(dsn: str | None = None) -> psycopg.Connection:
    return psycopg.connect(dsn or require_env("AFLDB_IMPORT_DATABASE_URL"))


# --------------------------------------------------------------------------
# Value coercion
# --------------------------------------------------------------------------


def to_int(value: Any) -> int | None:
    """Coerce a legacy REAL/TEXT counter to int, preserving NULL.

    The legacy schema stores integral counters as REAL and some numeric
    fields as TEXT. NULL must survive as None: a missing statistic means
    "not recorded", never zero.
    """
    if value is None or value == "":
        return None
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return None


def to_bool(value: Any) -> bool:
    return bool(value) and value not in (0, "0", "", "false", "False")


def clean_text(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


# --------------------------------------------------------------------------
# Population reconciliation safety (AFLDB-ISSUE-092 Sec 4)
# --------------------------------------------------------------------------

# Legitimate run-to-run turnover of an effectively append-only external
# population (the AFL Tables register) should be far below this.
POPULATION_DROP_THRESHOLD = 0.10


class PopulationDropRefused(RuntimeError):
    """An authoritative reconciliation delete was refused fail-closed."""


def check_population_drop(
    *,
    stored_count: int,
    asserted_count: int,
    candidate_delete_count: int,
    label: str,
    acknowledged: bool = False,
    reporter: Any = None,
    threshold: float = POPULATION_DROP_THRESHOLD,
) -> None:
    """Fail-closed population-sanity gate for authoritative reconciliation
    deletes (AFLDB-ISSUE-092 Sec 4).

    A reconciliation pass that deletes stored rows absent from its input is
    correct only if that input is the complete current population. Callers
    must invoke this before the delete, with counts read before this run's
    writes:

    * stored_count            existing rows in the owned population
    * asserted_count          rows this run asserts as the population
    * candidate_delete_count  stored rows the delete would remove

    Check 1: asserting an empty population against existing rows is never
    legitimate and is refused unconditionally (not bypassable). Check 2: a
    drop of more than ``threshold`` of the stored population is refused
    unless ``acknowledged`` (the caller's explicit per-invocation
    ``--acknowledge-population-drop``), in which case the drop is reported
    via ``reporter.warn`` so its use is visible in run output.
    """
    if stored_count <= 0:
        return
    if asserted_count == 0:
        raise PopulationDropRefused(
            f"{label}: this run asserts an EMPTY population against "
            f"{stored_count} stored rows. Refusing the authoritative delete: "
            "the supplied source cannot be the complete population. "
            "This check is not bypassable."
        )
    if candidate_delete_count / stored_count > threshold:
        if not acknowledged:
            raise PopulationDropRefused(
                f"{label}: this run would delete {candidate_delete_count} of "
                f"{stored_count} stored rows "
                f"({candidate_delete_count / stored_count:.1%}), above the "
                f"{threshold:.0%} population-drop threshold. Refusing: the "
                "supplied source is not proven complete. Re-run with "
                "--acknowledge-population-drop only if this drop is genuinely "
                "intended."
            )
        if reporter is not None:
            reporter.warn(
                f"{label}: acknowledged population drop of "
                f"{candidate_delete_count} of {stored_count} stored rows "
                f"({candidate_delete_count / stored_count:.1%}) via "
                "--acknowledge-population-drop"
            )


# --------------------------------------------------------------------------
# Import batch tracking
# --------------------------------------------------------------------------


@dataclass
class ImportBatch:
    """Tracks one import run in ``import_batches``."""

    conn: psycopg.Connection
    source_key: str
    tool: str
    target_table: str | None = None
    notes: str | None = None

    id: int = field(init=False, default=0)
    records_read: int = field(init=False, default=0)
    records_inserted: int = field(init=False, default=0)
    records_updated: int = field(init=False, default=0)
    _rejections: list[tuple[str | None, str, str | None]] = field(
        init=False, default_factory=list
    )

    def __post_init__(self) -> None:
        with self.conn.cursor() as cur:
            cur.execute("SELECT id FROM sources WHERE key = %s", (self.source_key,))
            row = cur.fetchone()
            if row is None:
                raise ValueError(f"unknown source key: {self.source_key!r}")
            source_id = row[0]
            cur.execute(
                """INSERT INTO import_batches (source_id, tool, target_table, notes)
                   VALUES (%s, %s, %s, %s) RETURNING id""",
                (source_id, self.tool, self.target_table, self.notes),
            )
            self.id = cur.fetchone()[0]
        self.conn.commit()

    def reject(self, source_record_id: str | None, reason: str, payload: Any = None) -> None:
        """Record a row that could not be imported."""
        self._rejections.append(
            (source_record_id, reason, json.dumps(payload, default=str) if payload else None)
        )

    def finish(self, status: str = "completed", error: str | None = None,
               validation: dict[str, Any] | None = None) -> None:
        with self.conn.cursor() as cur:
            if self._rejections:
                cur.executemany(
                    """INSERT INTO import_rejections
                         (import_batch_id, source_record_id, reason, payload)
                       VALUES (%s, %s, %s, %s)""",
                    [(self.id, sid, reason, payload) for sid, reason, payload in self._rejections],
                )
            cur.execute(
                """UPDATE import_batches
                      SET completed_at = now(), status = %s,
                          records_read = %s, records_inserted = %s,
                          records_updated = %s, records_rejected = %s,
                          validation_result = %s, error = %s
                    WHERE id = %s""",
                (
                    status,
                    self.records_read,
                    self.records_inserted,
                    self.records_updated,
                    len(self._rejections),
                    json.dumps(validation) if validation else None,
                    error,
                    self.id,
                ),
            )
        self.conn.commit()


@contextmanager
def import_batch(conn: psycopg.Connection, source_key: str, tool: str,
                 target_table: str | None = None,
                 notes: str | None = None) -> Iterator[ImportBatch]:
    """Run a block as a tracked import batch.

    On success the batch is marked ``completed``; on exception it is
    marked ``failed`` with the error recorded, and the exception
    propagates.

    ``notes`` is written verbatim onto the ``import_batches`` row by
    ``ImportBatch.__post_init__`` (the column has existed since migration
    001). It defaults to ``None``, which is exactly what every caller that
    does not pass it already stored, so no existing importer's audit row
    changes. AFLDB-ISSUE-222 uses it to record a run's MODE, so a
    link-only run cannot be mistaken for a full source reload when the
    audit trail is read back later.
    """
    batch = ImportBatch(conn=conn, source_key=source_key, tool=tool, target_table=target_table,
                        notes=notes)
    try:
        yield batch
    except Exception as exc:  # noqa: BLE001 - recorded then re-raised
        conn.rollback()
        batch.finish(status="failed", error=f"{type(exc).__name__}: {exc}")
        raise
    else:
        batch.finish(status="completed")


# --------------------------------------------------------------------------
# Bulk loading
# --------------------------------------------------------------------------


def copy_rows(conn: psycopg.Connection, table: str, columns: Sequence[str],
              rows: Iterable[Sequence[Any]], batch: ImportBatch | None = None) -> int:
    """Bulk-load rows with COPY. Returns the number of rows written."""
    collist = ", ".join(columns)
    count = 0
    with conn.cursor() as cur:
        with cur.copy(f"COPY {table} ({collist}) FROM STDIN") as copy:
            for row in rows:
                copy.write_row(row)
                count += 1
    if batch is not None:
        batch.records_inserted += count
    return count


# --------------------------------------------------------------------------
# Keyed reload (AFLDB-ISSUE-044)
# --------------------------------------------------------------------------
# A repeatable source can be reloaded in two ways. TRUNCATE-and-COPY is the
# simplest, and it is what every honours loader used to do — but it throws the
# target rows away, and with them their surrogate ids. Those ids are not
# private bookkeeping: player_link_resolutions.target_id points at them, so a
# reload discarded every manual identity decision an admin had recorded and
# left its audit row pointing at an id that no longer exists.
#
# reload_keyed() reloads the same source by its own key instead. Matched rows
# are UPDATEd in place, so ``id`` survives; new keys are inserted; keys the
# source no longer carries are deleted. Human decisions recorded in
# player_link_resolutions are then re-applied on top of the refreshed source
# facts, because the honours row itself cannot tell a human link from an
# import-derived one — both end up as player_id + 'resolved'.
#
# Nothing is written until every decision has been classified. A decision that
# cannot be carried safely — because the source name changed under the key, or
# the key disappeared entirely — aborts the reload before the first UPDATE, so
# the caller's transaction rolls back with the target table untouched.
#
# LOCK ORDER (AFLDB-ISSUE-442, -443, -444). Every import and administrator action
# that writes a player link, a draft pick or an honours row takes its locks in
# this order; an action skips the steps it does not need:
#
#   1. advisory locks: LINK_IMPORT_LOCK_KEY (this file) or the DraftGuru import
#      lock, then the honour-team identity lock, then the AFL API identity locks;
#   2. the draft_persons row;
#   3. the target rows, ascending id (award_winners, award_nominations,
#      hall_of_fame, honour_team_members, captaincies, player_achievements,
#      after_siren_kicks, draft_picks);
#   4. the awards definition row;
#   5. the players row, and only then the players table lock.
#
# A page's decision locks its target row FOR UPDATE and re-reads it before it
# writes, so an import that holds the rows from before it reads the decisions
# until it commits either sees a decision or makes the page wait and check again.


# The 0xAF1DB (717275) advisory namespace, key 6; keys 1-5 are listed in
# src/db/queries/admin-fixtures.ts. tools/records/import-first-kick-goal.ts
# takes the same key.
LINK_IMPORT_LOCK_KEY = (717275, 6)


def lock_link_imports(conn: psycopg.Connection) -> None:
    """One awards, honours or special-record import at a time.

    Session-level, so it spans the commits between groups; it ends with the
    connection. A second import waits here holding nothing else.
    """
    with conn.cursor() as cur:
        cur.execute("SELECT pg_try_advisory_lock(%s, %s)", LINK_IMPORT_LOCK_KEY)
        row = cur.fetchone()
        if row is None or row[0] is not True:
            print("  waiting for another awards or records import to finish", flush=True)
            cur.execute("SELECT pg_advisory_lock(%s, %s)", LINK_IMPORT_LOCK_KEY)


def lock_link_targets(conn: psycopg.Connection, table: str) -> None:
    """Hold every row of a link-bearing table, ascending id, to commit or rollback.

    The whole table, not the reload's scope: replay_admin_overrides() rewrites
    rows outside it. NO KEY UPDATE is the weakest lock that conflicts with the
    FOR UPDATE every page takes. The next statement's snapshot is newer than the
    wait, so it sees every decision committed before this returned.
    """
    with conn.cursor() as cur:
        cur.execute(f"SELECT e.id FROM public.{table} e ORDER BY e.id FOR NO KEY UPDATE")


def read_link_decisions(cur, target_table: str,
                        target_ids: Sequence[int]) -> dict[int, tuple[str, int | None]]:
    """The operative (latest) human decision on each of ``target_ids``."""
    cur.execute(
        """SELECT DISTINCT ON (target_id) target_id, action, player_id
             FROM player_link_resolutions
            WHERE target_table = %s AND target_id = ANY(%s::bigint[])
            ORDER BY target_id, created_at DESC, id DESC""",
        (target_table, list(target_ids)),
    )
    return {row[0]: (row[1], row[2]) for row in cur.fetchall()}


class LinkDecisionLoss(RuntimeError):
    """A reload would discard or reattribute a human identity decision."""


class ReloadOwnershipCollision(RuntimeError):
    """An incoming reload key is already held by a row this loader does not own.

    A scoped reload's INSERT suppression test only sees in-scope rows, so an
    incoming key held by an out-of-scope row would reach INSERT and fail a
    unique constraint — or, on a table without a total constraint, silently
    duplicate the fact (AFLDB-ISSUE-080). Refusing before any write names the
    colliding rows instead of leaving a raw constraint error.
    """


@dataclass
class DiscardedDecision:
    """One human decision a reload cannot carry across, and why."""

    table: str
    target_id: int
    key: str
    name: str | None
    reason: str
    action: str
    player_id: int | None

    def describe(self) -> str:
        who = f"player {self.player_id}" if self.player_id is not None else "no player"
        return (
            f"{self.table} id={self.target_id} key=[{self.key}] "
            f"name={self.name!r} decision={self.action} ({who}): {self.reason}"
        )


def refuse_new_link_decisions(cur, table: str, target_table: str, target_ids: Sequence[int],
                              applied: dict[int, tuple[str, int | None]]) -> None:
    """Refuse when a decision on ``target_ids`` is not the one this run applied.

    The row locks already make every page wait. This covers a writer that does not
    take them, and the rows the reload has just deleted.
    """
    now = read_link_decisions(cur, target_table, target_ids)
    changed = sorted(i for i, decision in now.items() if applied.get(i) != decision)
    if changed:
        raise LinkDecisionLoss(
            f"{len(changed)} human identity decision(s) on {table} were recorded while this "
            f"reload ran (row id {', '.join(map(str, changed[:10]))}); the reload is rolled "
            f"back and nothing has been written. Run it again.")


@dataclass
class ReloadStats:
    """What a keyed reload actually did, for the run report."""

    inserted: int = 0
    updated: int = 0
    deleted: int = 0
    preserved: int = 0
    disagreements: list[str] = field(default_factory=list)
    discarded: list[DiscardedDecision] = field(default_factory=list)


_INCOMING = "_afldb_incoming"
_DECISIONS = "_afldb_decisions"


def _scope_clause(
    alias: str,
    scopes: Sequence[tuple[str, Sequence[Any], bool]],
) -> tuple[str, list[Any]]:
    """Conjunction of predicates limiting a reload to the rows this loader owns.

    Each ``(column, values, exclude)`` entry becomes one predicate; entries are
    AND-joined so a domain predicate and a provenance predicate compose rather
    than replace each other (AFLDB-ISSUE-080). An empty value list is resolved
    here rather than sent to PostgreSQL: an empty Python list adapts to an
    untyped ``'{}'``, which cannot be compared with an integer column.
    """
    parts: list[str] = []
    params: list[Any] = []
    for column, values, exclude in scopes:
        values = list(values)
        if not values:
            parts.append("TRUE" if exclude else "FALSE")
            continue
        operator = "<> ALL" if exclude else "= ANY"
        parts.append(f"{alias}.{column} {operator}(%s)")
        params.append(values)
    if not parts:
        return "TRUE", []
    return " AND ".join(parts), params


def _key_match(left: str, right: str, key_columns: Sequence[str]) -> str:
    """NULL-safe key equality: hall_of_fame keys on a nullable year."""
    return " AND ".join(
        f"{left}.{col} IS NOT DISTINCT FROM {right}.{col}" for col in key_columns
    )


def reload_keyed(
    conn: psycopg.Connection,
    table: str,
    key_columns: Sequence[str],
    columns: Sequence[str],
    rows: Iterable[Sequence[Any]],
    batch: ImportBatch | None = None,
    *,
    target_table: str | None = None,
    link_columns: Sequence[str] | None = ("player_id", "link_status_value"),
    name_column: str | None = "player_name_raw",
    scope_column: str | None = None,
    scope_values: Sequence[Any] = (),
    scope_exclude: bool = False,
    scopes: Sequence[tuple[str, Sequence[Any], bool]] = (),
    refuse_out_of_scope_key: bool = False,
    lifecycle_column: str | None = None,
    allow_link_loss: bool = False,
    delete_missing: bool = True,
) -> ReloadStats:
    """Reload ``table`` from ``rows`` by key, preserving ids and decisions.

    ``target_table`` is the player_link_resolutions vocabulary name for this
    table. Passing ``link_columns=None`` — as ``awards`` does — means the table
    bears no player link at all: no resolution is read and no link column is
    referenced, so the helper is usable for plain reference data too.

    ``scope_column``/``scope_values``/``scope_exclude`` is the single-predicate
    shorthand; ``scopes`` adds further ``(column, values, exclude)`` predicates,
    AND-joined with it, for loaders whose ownership is a conjunction of domain
    and provenance (AFLDB-ISSUE-080).

    ``refuse_out_of_scope_key=True`` (opt-in) refuses before any write when an
    incoming reload key is already held by an out-of-scope row, which the
    scoped INSERT suppression test cannot see. Only opt in where the reload key
    really is globally unique real-world identity — hall_of_fame's
    (name, inducted_year) qualifies; honour_team_members' raw name does not
    (migration 059 stopped treating raw name as identity). The check reads the
    table's ``source_id`` column to name the colliding row's owner.

    ``lifecycle_column`` names a ``'active'``/``'void'`` column (migration 101)
    and narrows that same check to rows that are not void. A VOIDED row does
    not hold its key any more -- migration 101 made hall_of_fame's and
    honour_team_members' identity indexes active-row-only precisely so a wrong
    row can be replaced -- so refusing the whole awards import over one would
    let an ordinary, correct administrative decision brick the importer. An
    ACTIVE out-of-scope row still refuses, unchanged: it genuinely holds the
    key, and AFLDB-ISSUE-080's answer to that is still curator review.

    ``delete_missing=False`` upserts without removing vanished keys. A parent
    whose children are reconciled by a later call needs this: draft_persons is
    referenced by draft_picks under a NO ACTION foreign key, so a person can
    only be deleted once its picks have been, which is a different statement's
    job (AFLDB-ISSUE-078).

    With ``target_table`` the table's rows are locked before the decisions are
    read, and the decisions are read again after the last write: a decision that
    was not applied refuses the reload, ``allow_link_loss`` included, because
    nobody has reviewed it (AFLDB-ISSUE-442).
    """
    key_columns = list(key_columns)
    columns = list(columns)
    link_columns = list(link_columns or [])
    if not link_columns:
        target_table = None
        name_column = None
    missing = [c for c in (*key_columns, *link_columns) if c not in columns]
    if missing:
        raise ValueError(f"{table}: key/link columns not loaded: {', '.join(missing)}")

    all_scopes: list[tuple[str, Sequence[Any], bool]] = []
    if scope_column is not None:
        all_scopes.append((scope_column, list(scope_values), scope_exclude))
    all_scopes.extend(scopes)
    scope_e, scope_params = _scope_clause("e", all_scopes)
    collist = ", ".join(columns)
    stats = ReloadStats()

    with conn.cursor() as cur:
        cur.execute(f"DROP TABLE IF EXISTS {_INCOMING}")
        cur.execute(
            f"CREATE TEMP TABLE {_INCOMING} AS "
            f"SELECT {collist} FROM public.{table} WITH NO DATA"
        )

    copy_rows(conn, _INCOMING, columns, rows)

    with conn.cursor() as cur:
        # The reload key must actually be a key. migration 059 replaced
        # honour_team_uq with two partial indexes, so a duplicated source key
        # there would no longer be caught by a constraint: it would make the
        # UPDATE pick an arbitrary source row and the INSERT double the row.
        # Fail loudly instead, which is what migration 042 set out to buy.
        cur.execute(
            f"""SELECT {', '.join(f'{c}::text' for c in key_columns)}, count(*)
                  FROM {_INCOMING}
                 GROUP BY {', '.join(str(n) for n in range(1, len(key_columns) + 1))}
                HAVING count(*) > 1
                 LIMIT 5"""
        )
        duplicates = cur.fetchall()
        if duplicates:
            listed = "; ".join(
                f"[{' | '.join(str(v) for v in row[:-1])}] x{row[-1]}"
                for row in duplicates
            )
            raise RuntimeError(
                f"{table}: the source supplied duplicate reload keys "
                f"({', '.join(key_columns)}): {listed}. Nothing has been written."
            )

        if target_table is not None:
            cur.execute("SELECT pg_advisory_xact_lock(%s, %s)", LINK_IMPORT_LOCK_KEY)
            lock_link_targets(conn, table)

        if refuse_out_of_scope_key:
            # AFLDB-ISSUE-080 check 1: an incoming key held by a row outside
            # the ownership scope would reach the scoped INSERT below and fail
            # its unique constraint with a raw error naming neither row. Key
            # equality is _key_match's, so this cannot disagree with the
            # UPDATE/INSERT/DELETE steps about what "the same key" means.
            # ``IS NOT TRUE`` is the scope's exact complement: a NULL-source
            # row makes ``source_id = ANY(...)`` evaluate NULL, not FALSE, and
            # such rows are precisely the ones this check exists to find.
            live = (
                f" AND e.{lifecycle_column} <> 'void'" if lifecycle_column else ""
            )
            cur.execute(
                f"""SELECT e.id, e.source_id,
                           {', '.join(f'i.{c}::text' for c in key_columns)}
                      FROM {_INCOMING} i
                      JOIN public.{table} e
                        ON {_key_match('e', 'i', key_columns)}
                     WHERE ({scope_e}) IS NOT TRUE{live}
                     ORDER BY e.id
                     LIMIT 5""",
                tuple(scope_params),
            )
            collisions = cur.fetchall()
            if collisions:
                listed = "; ".join(
                    f"row id={row[0]} source_id={row[1]} "
                    f"key=[{' | '.join(str(v) for v in row[2:])}]"
                    for row in collisions
                )
                raise ReloadOwnershipCollision(
                    f"{table}: the incoming source supplies reload key(s) "
                    f"({', '.join(key_columns)}) already held by row(s) this "
                    f"loader does not own: {listed}. Nothing has been written. "
                    f"A curator must reconcile each pair — merge the records "
                    f"or correct the existing row's provenance — before this "
                    f"reload can run."
                )

        if target_table is not None:
            cur.execute(f"DROP TABLE IF EXISTS {_DECISIONS}")
            # The latest decision per target is the operative one: the audit
            # trail is append-only, so a corrected decision is a newer row.
            cur.execute(
                f"""CREATE TEMP TABLE {_DECISIONS} AS
                    SELECT DISTINCT ON (target_id)
                           target_id, action, player_id
                      FROM player_link_resolutions
                     WHERE target_table = %s
                     ORDER BY target_id, created_at DESC, id DESC""",
                (target_table,),
            )

            cur.execute(f"SELECT e.id FROM public.{table} e WHERE {scope_e}",
                        tuple(scope_params))
            scoped_ids = [row[0] for row in cur.fetchall()]
            cur.execute(f"SELECT target_id, action, player_id FROM {_DECISIONS}"
                        " WHERE target_id = ANY(%s::bigint[])", (scoped_ids,))
            applied = {row[0]: (row[1], row[2]) for row in cur.fetchall()}

            # ----------------------------------------------------------------
            # Classify every decision BEFORE anything is written.
            # ----------------------------------------------------------------
            key_expr = ", ".join(f"e.{col}::text" for col in key_columns)
            name_expr = f"e.{name_column}" if name_column else "NULL::text"
            incoming_name = f"i.{name_column}" if name_column else "NULL::text"
            cur.execute(
                f"""SELECT e.id,
                           concat_ws(' | ', {key_expr}) AS key_text,
                           {name_expr} AS existing_name,
                           d.action, d.player_id AS decided_player,
                           i.ctid IS NOT NULL AS matched,
                           {incoming_name} AS incoming_name,
                           i.player_id AS incoming_player
                      FROM public.{table} e
                      JOIN {_DECISIONS} d ON d.target_id = e.id
                      LEFT JOIN {_INCOMING} i
                             ON {_key_match('e', 'i', key_columns)}
                     WHERE {scope_e}""",
                tuple(scope_params),
            )
            for (row_id, key_text, existing_name, action, decided_player,
                 matched, incoming_name_value, incoming_player) in cur.fetchall():
                if not matched:
                    stats.discarded.append(DiscardedDecision(
                        table, row_id, key_text, existing_name,
                        "the source no longer carries this key",
                        action, decided_player,
                    ))
                    continue
                if name_column and existing_name != incoming_name_value:
                    stats.discarded.append(DiscardedDecision(
                        table, row_id, key_text, existing_name,
                        f"the source name changed to {incoming_name_value!r}",
                        action, decided_player,
                    ))
                    continue
                stats.preserved += 1
                if (action == "linked" and incoming_player is not None
                        and incoming_player != decided_player):
                    stats.disagreements.append(
                        f"{table} id={row_id} [{key_text}] {existing_name!r}: the "
                        f"source now links player {incoming_player}, an admin "
                        f"linked player {decided_player}; keeping the admin's "
                        f"decision — review it"
                    )
                elif action == "confirmed_unlinked" and incoming_player is not None:
                    stats.disagreements.append(
                        f"{table} id={row_id} [{key_text}] {existing_name!r}: the "
                        f"source now links player {incoming_player}, an admin "
                        f"confirmed this row is genuinely unlinked; keeping it "
                        f"unlinked — review it"
                    )

            if stats.discarded and not allow_link_loss:
                raise LinkDecisionLoss(
                    f"{len(stats.discarded)} human identity decision(s) cannot "
                    f"survive this {table} reload; nothing has been written:\n  "
                    + "\n  ".join(d.describe() for d in stats.discarded)
                    + "\nReview them in /admin/player-links, or rerun with "
                      "--allow-link-loss to discard them deliberately."
                )

            # Carry each decision onto its incoming row so the UPDATE below is
            # a plain two-table join rather than a per-row correlated lookup.
            name_guard = (
                f"e.{name_column} = i.{name_column}" if name_column else "TRUE"
            )
            cur.execute(
                f"""ALTER TABLE {_INCOMING}
                      ADD COLUMN _dec_action text,
                      ADD COLUMN _dec_player integer,
                      ADD COLUMN _dec_status text"""
            )
            cur.execute(
                f"""UPDATE {_INCOMING} i
                       SET _dec_action = d.action,
                           _dec_player = d.player_id,
                           _dec_status = CASE WHEN e.link_status_value::text IN ('unique', 'resolved')
                                              THEN 'unmatched' ELSE e.link_status_value::text END
                      FROM public.{table} e
                      JOIN {_DECISIONS} d ON d.target_id = e.id
                     WHERE {scope_e}
                       AND {_key_match('e', 'i', key_columns)}
                       AND {name_guard}""",
                tuple(scope_params),
            )

        # --------------------------------------------------------------------
        # Write. Matched rows keep their id; only their columns change.
        # --------------------------------------------------------------------
        plain = [c for c in columns if c not in key_columns and c not in link_columns]
        assignments = [f"{c} = i.{c}" for c in plain]
        if link_columns and target_table is not None:
            assignments += [
                "player_id = CASE i._dec_action"
                " WHEN 'linked' THEN i._dec_player"
                " WHEN 'confirmed_unlinked' THEN NULL"
                " ELSE i.player_id END",
                "link_status_value = CASE i._dec_action"
                " WHEN 'linked' THEN 'resolved'::link_status"
                " WHEN 'confirmed_unlinked' THEN i._dec_status::link_status"
                " ELSE i.link_status_value END",
            ]
        else:
            assignments += [f"{c} = i.{c}" for c in link_columns]

        cur.execute(
            f"""UPDATE public.{table} e
                   SET {', '.join(assignments)}
                  FROM {_INCOMING} i
                 WHERE {scope_e}
                   AND {_key_match('e', 'i', key_columns)}""",
            tuple(scope_params),
        )
        stats.updated = cur.rowcount

        cur.execute(
            f"""INSERT INTO public.{table} ({collist})
                SELECT {', '.join('i.' + c for c in columns)}
                  FROM {_INCOMING} i
                 WHERE NOT EXISTS (
                         SELECT 1 FROM public.{table} e
                          WHERE {scope_e}
                            AND {_key_match('e', 'i', key_columns)})""",
            tuple(scope_params),
        )
        stats.inserted = cur.rowcount

        if delete_missing:
            cur.execute(
                f"""DELETE FROM public.{table} e
                     WHERE {scope_e}
                       AND NOT EXISTS (
                             SELECT 1 FROM {_INCOMING} i
                              WHERE {_key_match('e', 'i', key_columns)})""",
                tuple(scope_params),
            )
            stats.deleted = cur.rowcount

        if target_table is not None:
            refuse_new_link_decisions(cur, table, target_table, scoped_ids, applied)

        cur.execute(f"DROP TABLE IF EXISTS {_INCOMING}")
        if target_table is not None:
            cur.execute(f"DROP TABLE IF EXISTS {_DECISIONS}")

    if batch is not None:
        batch.records_inserted += stats.inserted
        batch.records_updated += stats.updated

    return stats


def report_reload(rep: Any, label: str, stats: ReloadStats) -> None:
    """Print a keyed reload's decision outcome. Loss is always itemised."""
    if stats.preserved:
        rep.result(f"  {label} decisions preserved", stats.preserved)
    for message in stats.disagreements:
        rep.warn(message)
    if stats.discarded:
        rep.warn(
            f"--allow-link-loss: DISCARDING {len(stats.discarded)} human "
            f"identity decision(s) on {label}:"
        )
        for discarded in stats.discarded:
            rep.warn(f"  {discarded.describe()}")


# Tables the current run undertakes to rebuild. None means "everything":
# a full reload repopulates whatever CASCADE empties, so there is nothing
# to protect against. A partial run sets this to the tables its selected
# groups actually write, and truncate() then refuses to empty anything
# outside it.
_reload_scope: set[str] | None = None


def set_reload_scope(tables: Iterable[str] | None) -> None:
    """Declare which tables this run will rebuild.

    A partial reload is the dangerous case: TRUNCATE ... CASCADE reaches
    every table with a foreign key onto the one being emptied, so
    reloading only the reference group would silently take the match and
    statistics tables with it and then finish, reporting success, with
    the database missing 700K rows.
    """
    global _reload_scope
    _reload_scope = None if tables is None else {normalise_table(t) for t in tables}


def normalise_table(name: str) -> str:
    """Compare table names without the public schema qualifier."""
    lowered = name.strip().lower().replace('"', "")
    return lowered[len("public."):] if lowered.startswith("public.") else lowered


def cascade_dependents(conn: psycopg.Connection, tables: Sequence[str]) -> set[str]:
    """Tables TRUNCATE ... CASCADE would also empty, transitively."""
    with conn.cursor() as cur:
        cur.execute(
            """
            WITH RECURSIVE fk AS (
              SELECT c.conrelid::regclass::text  AS child,
                     c.confrelid::regclass::text AS parent
                FROM pg_constraint c
               WHERE c.contype = 'f' AND c.conrelid <> c.confrelid
            ),
            seed AS (
              SELECT unnest(%s::text[])::regclass::text AS t
            ),
            reached AS (
              SELECT fk.child FROM fk JOIN seed ON fk.parent = seed.t
              UNION
              SELECT fk.child FROM fk JOIN reached r ON fk.parent = r.child
            )
            SELECT DISTINCT child FROM reached
            """,
            (list(tables),),
        )
        return {normalise_table(r[0]) for r in cur.fetchall()}


def selectable(conn: psycopg.Connection, tables: Sequence[str]) -> set[str]:
    """Of `tables`, the ones the CURRENT role may SELECT.

    AFLDB-ISSUE-093 §H12. Asked of the catalogue, not of the tables:
    has_table_privilege() needs no privilege on its argument, so this can
    classify a relation the caller is forbidden to read without provoking
    the InsufficientPrivilege error it exists to avoid. One round trip,
    whatever the size of the list.

    A caller that instead probed each table with `SELECT count(*)` would
    fail on the first revoked relation -- which is precisely how the first
    clean rebuild died at the REFERENCE stage.
    """
    if not tables:
        return set()
    with conn.cursor() as cur:
        cur.execute(
            "SELECT t FROM unnest(%s::text[]) AS t WHERE has_table_privilege(t, 'SELECT')",
            (list(tables),),
        )
        return {normalise_table(r[0]) for r in cur.fetchall()}


def any_rows(conn: psycopg.Connection, tables: Sequence[str]) -> list[str]:
    """Of `tables`, the ones that currently hold at least one row.

    EXISTS, not count(*): the question is only ever "is this empty", and on
    a large table the count is wasted work. The caller must have SELECT on
    every table it passes -- use selectable() first.
    """
    populated: list[str] = []
    for table in tables:
        if scalar(conn, f"SELECT EXISTS (SELECT 1 FROM {table})"):
            populated.append(table)
    return populated


def truncate(conn: psycopg.Connection, *tables: str) -> None:
    """Truncate tables, making reruns idempotent.

    RESTART IDENTITY is deliberately not used: it requires ownership of
    the underlying sequence, and the import role owns no schema objects.
    Tables whose ids must stay stable across reloads (players, matches)
    are loaded with explicit ids and have their sequence fast-forwarded
    with setval() afterwards.

    CASCADE is required — the dependants must go for the parent to be
    replaceable — but it is only safe when this run rebuilds them. See
    set_reload_scope().
    """
    if not tables:
        return

    if _reload_scope is not None:
        dependents = cascade_dependents(conn, list(tables))
        unrebuilt = sorted(dependents - _reload_scope - {normalise_table(t) for t in tables})
        if unrebuilt:
            raise RuntimeError(
                "refusing to TRUNCATE "
                + ", ".join(tables)
                + ": CASCADE would also empty "
                + ", ".join(unrebuilt)
                + ", which this run does not rebuild.\n"
                "Run the full import, add the groups that rebuild those tables, "
                "or pass --allow-cascade if emptying them is genuinely intended."
            )

    with conn.cursor() as cur:
        cur.execute(f"TRUNCATE {', '.join(tables)} CASCADE")


def scalar(conn: psycopg.Connection, sql: str, params: Sequence[Any] = ()) -> Any:
    with conn.cursor() as cur:
        cur.execute(sql, params)
        row = cur.fetchone()
        return row[0] if row else None


# Planner statistics (AFLDB-ISSUE-440): no importer issues ANALYZE on an application table. They
# connect as afldb_import, which owns none of them, and PostgreSQL 16 then skips the table with
# only a warning. (Only `db:test:rebuild --allow-owner-import-dsn` connects them as the table owner;
# nothing relies on immediate statistics there either.) Autovacuum owns statistics; a test base gets one VACUUM (ANALYZE) as the owner
# (docs/testing.md section 4). A temporary table is the session's own, so ANALYZE works there.


# --------------------------------------------------------------------------
# Reporting
# --------------------------------------------------------------------------


class Reporter:
    """Consistent, quiet-by-default progress output."""

    def __init__(self, verbose: bool = True) -> None:
        self.verbose = verbose

    def step(self, message: str) -> None:
        if self.verbose:
            print(f"  {message}", flush=True)

    def result(self, label: str, count: int, detail: str = "") -> None:
        """Report a NUMERIC result. ``count`` is rendered with a thousands separator, so a
        string raises ``ValueError: Cannot specify ',' with 's'``. That refusal is the
        contract, not a defect: this is the count column. Report a string with ``value()``
        (AFLDB-ISSUE-222, whose first link-only DEV dry run passed ``mode`` through here)."""
        if self.verbose:
            suffix = f"  {detail}" if detail else ""
            print(f"    {label:<34} {count:>9,}{suffix}", flush=True)

    def value(self, label: str, value: str, detail: str = "") -> None:
        """Report a STRING result in the same column as ``result()``, without the thousands
        separator a non-number cannot carry. Used for a run's mode and for the label of the
        snapshot a run asserts but does not rewrite."""
        if self.verbose:
            suffix = f"  {detail}" if detail else ""
            print(f"    {label:<34} {value:>9}{suffix}", flush=True)

    def warn(self, message: str) -> None:
        print(f"    WARNING: {message}", flush=True)

# The frozen DraftGuru event-kind enumeration (migration 069). The ONE authority
# is data/reference/draftguru-event-kinds.json; this copy exists because the
# replay must fail closed WITHOUT reading a repository file at import time, and
# tests/data-overrides-source-contract.test.ts asserts the two are equal so they
# cannot drift. draft_kind is an enumeration and is NEVER derived from
# draft_type -- the 1981/1982/1987 pages carry no Draft column at all, and those
# 113 rows are ('National Draft', 'national') while every other national row is
# ('National', 'national').
MANUAL_DRAFT_KINDS = (
    "free_agency",
    "midseason",
    "mini_draft",
    "national",
    "post_draft",
    "pre_draft",
    "preseason",
    "rookie",
    "trade",
    "training_squad_selection",
)

# The season_list_members.origin enumeration (migration 096, AFLDB-ISSUE-161).
# The ONE authority is the CHECK constraint in that migration; this copy exists
# because the replay must fail closed WITHOUT reading the database schema, and
# tests/data-overrides-source-contract.test.ts asserts the two are equal so they
# cannot drift. There is deliberately no appearance-derived origin: D-2 forbids
# promoting match appearances into authoritative membership, so a player picked
# out of the non-authoritative appearances review panel is an ordinary 'added'
# row whose payload records candidate_source as evidence only.
SEASON_LIST_ORIGINS = (
    "added",
    "copied_list",
    "transferred",
    "imported",
)

# The fixtures.status enumeration (migration 097, AFLDB-ISSUE-162 D-2) and the
# round_type enum as migrations 003 and 084 leave it. The ONE authority for each
# is the database itself; these copies exist because the replay must fail closed
# WITHOUT reading the schema, and tests/data-overrides-source-contract.test.ts
# asserts they agree with the migrations so they cannot drift.
#
# 'cancelled' (a real scheduled event that did not happen) and 'void' (a row
# entered in error that was never a real event) are deliberately distinct and
# neither is a DELETE: a fixture row persists forever so its data_edits audit
# rows stay resolvable at the next promotion lineage remap.
FIXTURE_STATUSES = (
    "scheduled",
    "cancelled",
    "void",
)

FIXTURE_ROUND_TYPES = (
    "home_and_away",
    "wildcard_final",
    "elimination_final",
    "qualifying_final",
    "semi_final",
    "preliminary_final",
    "grand_final",
)

# The club_leadership.role and .status enumerations (migration 098,
# AFLDB-ISSUE-163 D-2/D-3). The ONE authority for each is the CHECK constraint
# in that migration; these copies exist because the replay must fail closed
# WITHOUT reading the database schema, and
# tests/data-overrides-source-contract.test.ts asserts they agree with the
# migration so they cannot drift.
#
# There is deliberately no 'co_captain': the AFL office is "captain" and
# co-captaincy is two or more concurrent active 'captain' appointments, which is
# how the existing captaincies data already models it. 'ended' (a valid
# appointment that ceased) and 'void' (a row entered in error that was never
# valid) are distinct and neither is a DELETE: a leadership row persists forever
# so its data_edits audit rows stay resolvable at the next promotion lineage
# remap.
LEADERSHIP_ROLES = (
    "captain",
    "vice_captain",
)

LEADERSHIP_STATUSES = (
    "active",
    "ended",
    "void",
)

# The award_winners / hall_of_fame / honour_team_members lifecycle
# enumeration (migration 101, AFLDB-ISSUE-165). The ONE authority is the three
# identical CHECK constraints in that migration; this copy exists because the
# replay must fail closed WITHOUT reading the database schema, and
# tests/data-overrides-source-contract.test.ts asserts it agrees with the
# migration and with src/db/queries/admin-awards.ts so the three cannot drift.
#
# TWO states, not three. There is deliberately no club_leadership-style
# 'ended': an award result, a Hall of Fame induction or a team selection does
# not CEASE the way an office does, so the only honest distinction is between a
# record that is true ('active') and one that was entered in error ('void').
#
# 'void' is NOT hall_of_fame.removed_year. removed_year says a real inductee
# was later formally removed from the Hall of Fame -- a rare historical event
# that leaves the row completely valid. 'void' says the AFLDB ROW should never
# have existed. Neither is a DELETE: a voided row persists so its data_edits
# rows stay resolvable at the next promotion lineage remap.
HONOUR_LIFECYCLE_STATUSES = (
    "active",
    "void",
)

# The three data_overrides field groups AFLDB-ISSUE-165 writes, and the reason
# the three replay differently (§6.2, D-9):
#
#   'lifecycle'   status + status_reason + replacement linkage. Unconditionally
#                 re-applied. A MISSING target WARNS AND RETAINS the override:
#                 a source manifest that stopped carrying a row is not a reason
#                 to silently discard a human decision that the row was wrong.
#   'correction'  a DELTA over a source-owned row's safely-correctable
#                 metadata, keyed on jsonb_exists -- absent key leaves the
#                 source value, explicit JSON null clears it. A missing target
#                 FAILS CLOSED.
#   'record'      the whole durable row of a manual_admin_edit creation, which
#                 a destructive rebuild removes entirely. Re-created and then
#                 restored. A payload that cannot be reconstructed or resolved
#                 FAILS CLOSED.
HONOUR_FIELD_GROUPS = (
    "lifecycle",
    "correction",
    "record",
)


def _warn_retained_lifecycle(table: str, keys: Sequence[str]) -> None:
    """AFLDB-ISSUE-165 D-9: a lifecycle override whose row is absent is KEPT.

    The row may be absent because the source manifest stopped carrying it, or
    because a group this run did not touch has not been reloaded yet. Neither
    is evidence that the human decision was wrong, and deleting the override --
    or refusing the whole reload over it, as a correction or a record override
    does -- would discard lifecycle history that nothing else in AFLDB holds.
    So it is reported, loudly and by key, and left in place to be re-applied by
    the next run that does find its row.
    """
    for key in keys:
        print(
            f"    WARNING: replay_admin_overrides({table}): lifecycle override "
            f"{key!r} names no row in this database; the override is RETAINED, "
            f"not discarded (AFLDB-ISSUE-165 D-9)",
            flush=True,
        )


# AFLDB-ISSUE-167 Stage 4 (D-3, 2026-09-13). The special-record families share
# the honours vocabulary above -- three groups, two statuses -- because the three
# replay semantics are genuinely the same three. What differs is the KEY: both
# after_siren_kicks and player_achievements already carry a real tracked
# source_record_id on every row, so the durable key is simply
#
#     '<sources.key>:<source_record_id>'
#
# split on the FIRST colon. That is materially simpler than hall_of_fame's
# '<source key>:<name>|<inducted_year>', and it is the direct payoff of the
# identity discipline migrations 053 and 089 established.
#
# THIS IS ONE OF TWO ADAPTERS OVER ONE AUTHORITY. after_siren_kicks replays
# here, in Python, inside after_siren.py's load transaction. player_achievements
# replays in tools/records/special-records-replay.ts, inside
# import-first-kick-goal.ts's own sql.begin -- because that importer is
# TypeScript and has no access to this module, and D-3 refused the alternative
# of porting it to Python merely to share this function. data_overrides remains
# the SOLE durable authority; two adapters over one authority is not two
# authorities, PROVIDED the semantics are pinned. They are, by
# tests/special-records-replay-parity.test.ts, which drives BOTH from the one
# language-neutral corpus at tests/fixtures/special-records-replay-parity.json.
# Any change to the semantics here must be made there too, or that suite fails.
SPECIAL_RECORD_FIELD_GROUPS = HONOUR_FIELD_GROUPS
SPECIAL_RECORD_STATUSES = HONOUR_LIFECYCLE_STATUSES

# AFLDB-ISSUE-167 §3.4's amendable classification for after_siren_kicks, and
# NOTHING wider. The identity columns (source_id, source_record_id), the link
# columns (player_id, club_id, opponent_club_id, match_id) and the derived
# columns (link_status_value, candidate_count, the provenance quartet) are all
# absent by design -- §3.4.1 proved the three apparently-manual ones are
# genuinely derived, which is why P4 is a designed correction surface and not a
# generic field editor.
#
# The third element is the column's NOT NULL disposition, and it is what makes a
# `record` payload reconstructable or not:
#   'required'   NOT NULL with no default -- a payload omitting it FAILS CLOSED
#   'optional'   nullable
#   anything else  the SQL default expression, used when the payload omits it
AFTER_SIREN_COLUMNS = (
    ("player_name_raw", "", "required"),
    ("player_name_clean", "", "required"),
    ("club_name_raw", "", "required"),
    ("opponent_name_raw", "", "required"),
    ("competition", "", "required"),
    ("premiership_season", "::boolean", "required"),
    ("season", "::smallint", "required"),
    ("round_raw", "", "required"),
    ("kick_scored", "::after_siren_score", "required"),
    ("kick_effect", "::after_siren_effect", "required"),
    ("kicker_result", "::after_siren_result", "required"),
    ("kicker_score_raw", "", "required"),
    ("opponent_score_raw", "", "required"),
    ("kicker_points", "::smallint", "required"),
    ("opponent_points", "::smallint", "required"),
    ("siren", "::after_siren_siren", "'final'::after_siren_siren"),
    ("supergoal_scoring", "::boolean", "false"),
    ("cited", "::boolean", "true"),
    ("shot_detail", "", "optional"),
    ("source_annotation", "", "optional"),
    ("notes", "", "optional"),
)


def _special_payload_expr(column: str, cast: str, disposition: str) -> str:
    """(t.v->>'col')::cast, or the column's default when the payload omits it."""
    read = f"(t.v->>'{column}'){cast}"
    if disposition in ("required", "optional"):
        return read
    return f"COALESCE({read}, {disposition})"


def _special_delta_expr(column: str, cast: str, disposition: str) -> str:
    """A correction DELTA. Key presence is the semantics, the migration 086
    discipline: an absent key leaves the source value, an explicit JSON null
    clears it."""
    return (f"CASE WHEN jsonb_exists(t.v, '{column}') "
            f"THEN {_special_payload_expr(column, cast, disposition)} "
            f"ELSE x.{column} END")


# --------------------------------------------------------------------------
# AFLDB-ISSUE-257 Slice 5 -- durable Match Sheet authority replay
# --------------------------------------------------------------------------
# The Python twin of src/lib/acquisition/match-sheet-authority.ts (key, payload
# parsers, interpretKeyAuthority) and of resolveStoredIdentityToPlayer (D-257-9).
# The decision half (pms_preflight) is PURE -- rows in, problems and a plan out --
# so tests/current-season-import.test.ts can pin TS/Python agreement without a
# database. Any change to these semantics must be made in the TypeScript model
# too, or that parity corpus fails.
PMS_ENTITY = "player_match_stats"
PMS_MATCH_SHEET_GROUP = "match_sheet"
PMS_LINEUP_GROUP = "lineup"
# Payload key -> player_match_stats column. This tuple IS the allowlist: no
# payload text ever reaches SQL as an identifier.
PMS_FIELD_COLUMNS = (
    ("club_slug", "club_id"), ("jumper_number", "jumper_number"),
    ("goals", "goals"), ("behinds", "behinds"), ("kicks", "kicks"),
    ("handballs", "handballs"), ("disposals", "disposals"), ("marks", "marks"),
    ("tackles", "tackles"), ("hitouts", "hitouts"),
    ("frees_for", "frees_for"), ("frees_against", "frees_against"),
)
PMS_COUPLED = ("kicks", "handballs", "disposals")
_PMS_SMALLINT_MAX = 32767
_PMS_SOURCE_KEYS = ("afltables", "manual_admin_edit")
_PMS_MATCH_KEY_SEASON = re.compile(r"\d{4}\|[^\n\r  ]", re.ASCII)


def pms_parse_identity(identity: str) -> tuple[str, str] | None:
    """`afltables:<path>` / `manual_admin_edit:<token>` -> (source key, external id)."""
    at = identity.find(":")
    if at <= 0:
        return None
    source_key, external_id = identity[:at], identity[at + 1:]
    if external_id == "" or "|" in external_id or source_key not in _PMS_SOURCE_KEYS:
        return None
    return source_key, external_id


def pms_decode_key(entity_key: str) -> dict | None:
    """`<match_key>|<identity>` decoded at the LAST '|', or None."""
    at = entity_key.rfind("|")
    if at <= 0:
        return None
    match_key, identity = entity_key[:at], entity_key[at + 1:]
    parts = pms_parse_identity(identity)
    if _PMS_MATCH_KEY_SEASON.match(match_key) is None or parts is None:
        return None
    return {"match_key": match_key, "identity": identity,
            "source_key": parts[0], "external_id": parts[1]}


def _pms_is_int(value: Any) -> bool:
    if isinstance(value, bool):
        return False
    if isinstance(value, int):
        return True
    # JSON 3.0 parses to a float here and to the integer 3 in JavaScript.
    return isinstance(value, float) and value.is_integer()


def pms_parse_match_sheet(raw: Any) -> tuple[dict | None, str | None]:
    """(delta, None) or (None, why). Strict, exactly as parseMatchSheetPayload."""
    if not isinstance(raw, dict):
        return None, "match_sheet payload is not an object"
    if not raw:
        return None, "match_sheet payload is empty"
    known = {key for key, _ in PMS_FIELD_COLUMNS}
    delta: dict = {}
    for key, value in raw.items():
        if key not in known:
            return None, f"unknown match_sheet key {json.dumps(key)}"
        if key == "club_slug":
            if not isinstance(value, str) or value == "":
                return None, "club_slug must be a non-empty string"
        elif key == "jumper_number":
            if value is not None and (not isinstance(value, str) or value == "" or len(value) > 4):
                return None, "jumper_number must be null or a 1-4 character string"
        elif value is not None and (not _pms_is_int(value) or value < 0 or value > _PMS_SMALLINT_MAX):
            return None, f"{key} must be null or a non-negative integer"
        delta[key] = int(value) if _pms_is_int(value) and key not in ("club_slug", "jumper_number") else value
    present = [key for key in PMS_COUPLED if key in delta]
    if present and len(present) != len(PMS_COUPLED):
        return None, "kicks, handballs and disposals must be recorded together"
    kicks, handballs, disposals = (delta.get(key) for key in PMS_COUPLED)
    if (isinstance(kicks, int) and isinstance(handballs, int) and isinstance(disposals, int)
            and disposals != kicks + handballs):
        return None, "disposals does not equal kicks plus handballs"
    return delta, None


def pms_parse_lineup(raw: Any) -> tuple[bool | None, str | None]:
    """(present, None) or (None, why): exactly {"present": boolean}."""
    if not isinstance(raw, dict):
        return None, "lineup payload is not an object"
    if list(raw.keys()) != ["present"] or not isinstance(raw["present"], bool):
        return None, 'lineup payload must be exactly {"present": boolean}'
    return raw["present"], None


def pms_interpret_key(records: Sequence[dict]) -> dict:
    """interpretKeyAuthority: {"ok", "fields", "presence"} or {"ok": False, "detail"}.

    An inactive record is no authority and is not even parsed; an ACTIVE record in an
    unknown or duplicated field group, or with an unreadable payload, makes the key
    unreadable."""
    fields: dict | None = None
    presence: str | None = None
    seen: set[str] = set()
    for record in records:
        group = record["field_group"]
        if group in seen:
            return {"ok": False, "detail": f"duplicate_field_group: {group}"}
        seen.add(group)
        if not record["is_active"]:
            continue
        if group == PMS_MATCH_SHEET_GROUP:
            parsed, why = pms_parse_match_sheet(record["override_values"])
            if why is not None:
                return {"ok": False, "detail": f"payload_unreadable: {why}"}
            fields = parsed
        elif group == PMS_LINEUP_GROUP:
            present, why = pms_parse_lineup(record["override_values"])
            if why is not None:
                return {"ok": False, "detail": f"payload_unreadable: {why}"}
            presence = "present" if present else "removed"
        else:
            return {"ok": False, "detail": f"unknown_field_group: {group}"}
    return {"ok": True, "fields": fields, "presence": presence}


def pms_continuity_pairs(rules: Sequence[dict] | None = None) -> list[tuple[str, str]] | None:
    """(continuing_url, renumbered_url) per tracked rule, or None when the contract is
    unreadable or malformed (fail closed). The ONE validator is
    import_fitzroy_core.load_profile_continuity_rules; it is imported lazily because
    that module imports this one. `rules` lets a caller hand in already-loaded rules."""
    if rules is None:
        try:
            from import_fitzroy_core import load_profile_continuity_rules  # noqa: PLC0415
            rules = load_profile_continuity_rules()
        except Exception:  # noqa: BLE001 - any unreadable contract fails closed
            return None
    try:
        return [(rule["continuing_url"], rule["renumbered_url"]) for rule in rules]
    except (KeyError, TypeError):
        return None


def pms_partners_of(path: str, pairs: Sequence[tuple[str, str]]) -> list[str]:
    """The other side of every tracked rule naming `path`."""
    partners = set()
    for continuing, renumbered in pairs:
        if path == continuing:
            partners.add(renumbered)
        elif path == renumbered:
            partners.add(continuing)
    return sorted(partners)


def pms_resolve_identity(identity: str, players_by_identity: dict,
                         pairs: Sequence[tuple[str, str]] | None) -> tuple[int | None, str | None]:
    """resolveStoredIdentityToPlayer: (player_id, None) or (None, reason).

    A manual token, or an AFL Tables path in no tracked rule, resolves iff exactly one
    distinct player holds it. A path on EITHER side of a tracked rule resolves only if
    both sides each resolve to exactly one player and it is the SAME player."""
    if pairs is None:
        return None, "continuity_contract_invalid"
    parts = pms_parse_identity(identity)
    if parts is None:
        return None, "invalid_identity"
    own = set(players_by_identity.get(identity, ()))
    if not own:
        return None, "unresolved"
    if len(own) > 1:
        return None, "ambiguous"
    player_id = next(iter(own))
    if parts[0] == "manual_admin_edit":
        return player_id, None
    for partner in pms_partners_of(parts[1], pairs):
        other = set(players_by_identity.get(f"afltables:{partner}", ()))
        if not other:
            return None, "partner_missing"
        if len(other) > 1:
            return None, "ambiguous"
        if next(iter(other)) != player_id:
            return None, "split"
    return player_id, None


def pms_preflight(records: Sequence[dict], matches_by_key: dict, players_by_identity: dict,
                  club_id_by_slug: dict, pairs: Sequence[tuple[str, str]] | None,
                  existing_pairs: set | None = None) -> tuple[list[tuple[str, str]], list[dict]]:
    """The whole decision, pure. `records` are the ACTIVE data_overrides rows
    ({entity_key, field_group, is_active, override_values}); matches_by_key maps
    match_key -> {id, home_club_id, away_club_id}; players_by_identity maps the full
    identity string -> distinct player ids; club_id_by_slug maps slug -> club id.

    Returns (problems, plan): problems is [(entity_key, why)] naming EVERY offender
    (D-257-4); plan is one dict per key that carries authority. `existing_pairs`
    (a set of (match_id, player_id)) enables the row-existence check; None skips it
    (the reload preflight runs before the rows exist, and re-checks afterwards)."""
    problems: list[tuple[str, str]] = []
    by_key: dict[str, list[dict]] = {}
    for record in records:
        by_key.setdefault(record["entity_key"], []).append(record)

    plan: list[dict] = []
    owner_of_pair: dict[tuple[int, int], str] = {}
    for entity_key in sorted(by_key):
        decoded = pms_decode_key(entity_key)
        if decoded is None:
            problems.append((entity_key, "entity_key does not decode as <match_key>|<identity>"))
            continue
        interpreted = pms_interpret_key(by_key[entity_key])
        if not interpreted["ok"]:
            problems.append((entity_key, interpreted["detail"]))
            continue
        fields, presence = interpreted["fields"], interpreted["presence"]
        if fields is None and presence is None:
            continue  # no authority
        if pairs is None:
            problems.append((entity_key, "the fitzRoy profile-continuity contract is unreadable"))
            continue
        match = matches_by_key.get(decoded["match_key"])
        if match is None:
            problems.append((entity_key, "match_key does not resolve to exactly one match"))
            continue
        player_id, why = pms_resolve_identity(decoded["identity"], players_by_identity, pairs)
        if why is not None:
            problems.append((entity_key, f"identity does not resolve to exactly one player ({why})"))
            continue
        club_id = None
        if fields is not None and "club_slug" in fields:
            club_id = club_id_by_slug.get(fields["club_slug"])
            if club_id is None or club_id not in (match["home_club_id"], match["away_club_id"]):
                problems.append((entity_key, "club_slug is not exactly the match's home or away club"))
                continue
        pair = (match["id"], player_id)
        if pair in owner_of_pair:
            problems.append((entity_key, f"resolves to the same (match, player) as {owner_of_pair[pair]}"))
            continue
        owner_of_pair[pair] = entity_key
        if existing_pairs is not None and presence != "removed" and pair not in existing_pairs:
            if presence != "present":
                problems.append((entity_key, "field record has no player_match_stats row "
                                             "and no durable addition behind it"))
                continue
            if fields is None or club_id is None:
                problems.append((entity_key, "durable addition has no row and its match_sheet "
                                             "record carries no club_slug to create one with"))
                continue
        plan.append({"entity_key": entity_key, "match_id": match["id"], "player_id": player_id,
                     "club_id": club_id, "fields": fields, "presence": presence})
    return problems, plan


def _pms_plan_from_database(cur, check_rows: bool,
                            continuity_rules: Sequence[dict] | None) -> list[dict]:
    """Read the active set and its resolution inputs, run pms_preflight, and raise ONE
    RuntimeError naming every offender. Read-only."""
    cur.execute("""
        SELECT entity_key, field_group, is_active, override_values
          FROM data_overrides
         WHERE entity_type = %s AND is_active
         ORDER BY entity_key, field_group
    """, (PMS_ENTITY,))
    records = [{"entity_key": k, "field_group": g, "is_active": a, "override_values": v}
               for k, g, a, v in cur.fetchall()]
    if not records:
        return []  # the old CHECK admits none: a clean no-op

    pairs = pms_continuity_pairs(continuity_rules)
    match_keys: set[str] = set()
    external_ids: set[str] = set()
    for record in records:
        decoded = pms_decode_key(record["entity_key"])
        if decoded is None:
            continue
        match_keys.add(decoded["match_key"])
        external_ids.add(decoded["external_id"])
        if decoded["source_key"] == "afltables" and pairs is not None:
            external_ids.update(pms_partners_of(decoded["external_id"], pairs))

    cur.execute("""
        SELECT match_key, id, home_club_id, away_club_id FROM matches
         WHERE match_key = ANY(%s)
    """, (sorted(match_keys),))
    matches_by_key = {k: {"id": i, "home_club_id": h, "away_club_id": a}
                      for k, i, h, a in cur.fetchall()}
    cur.execute("""
        SELECT s.key, e.external_id, e.match_method, e.player_id
          FROM external_identities e
          JOIN sources s ON s.id = e.source_id
         WHERE s.key IN ('afltables', 'manual_admin_edit')
           AND e.external_id = ANY(%s)
           AND e.status IN ('unique', 'resolved')
           AND e.player_id IS NOT NULL
    """, (sorted(external_ids),))
    players_by_identity: dict[str, set] = {}
    for source_key, external_id, match_method, player_id in cur.fetchall():
        if source_key == "afltables" and match_method != "afltables_profile_url":
            continue
        players_by_identity.setdefault(f"{source_key}:{external_id}", set()).add(player_id)
    cur.execute("SELECT slug, id FROM clubs")
    club_id_by_slug = dict(cur.fetchall())

    existing_pairs = None
    if check_rows and matches_by_key:
        cur.execute("""
            SELECT match_id, player_id FROM player_match_stats WHERE match_id = ANY(%s)
        """, ([m["id"] for m in matches_by_key.values()],))
        existing_pairs = {(m, p) for m, p in cur.fetchall()}

    problems, plan = pms_preflight(records, matches_by_key, players_by_identity,
                                   club_id_by_slug, pairs, existing_pairs)
    if problems:
        raise RuntimeError(
            "replay_admin_overrides(player_match_stats): refusing to commit, "
            + str(len(problems)) + " active override key(s) do not resolve: "
            + "; ".join(f"{key} -- {why}" for key, why in problems))
    return plan


def preflight_player_match_stats_authority(conn: psycopg.Connection,
                                           continuity_rules: Sequence[dict] | None = None) -> None:
    """Read-only. Raise, naming every unresolvable key, BEFORE a reload writes anything.
    Row existence cannot be judged yet (the reload is about to replace the rows), so
    the post-COPY replay re-checks it."""
    with conn.cursor() as cur:
        _pms_plan_from_database(cur, False, continuity_rules)


def _pms_apply(cur, plan: Sequence[dict]) -> None:
    # b. A durable removal deletes the row (a source-created row after a reload too).
    for item in plan:
        if item["presence"] == "removed":
            cur.execute("DELETE FROM player_match_stats WHERE match_id = %s AND player_id = %s",
                        (item["match_id"], item["player_id"]))
    # c. A durable addition creates its row when absent: the saveMatchSheet column set,
    #    source_id NULL (an unowned row; ownership is not changed by this slice).
    for item in plan:
        if item["presence"] != "present":
            continue
        values = item["fields"] or {}
        cur.execute("""
            INSERT INTO player_match_stats
                  (player_id, match_id, club_id, jumper_number, goals, behinds, kicks,
                   handballs, disposals, marks, tackles, hitouts, frees_for, frees_against)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (player_id, match_id) DO NOTHING
        """, (item["player_id"], item["match_id"], item["club_id"],
              values.get("jumper_number"), values.get("goals"), values.get("behinds"),
              values.get("kicks"), values.get("handballs"), values.get("disposals"),
              values.get("marks"), values.get("tackles"), values.get("hitouts"),
              values.get("frees_for"), values.get("frees_against")))
    # d. Key presence is authority: only the keys the payload carries are written; an
    #    explicit JSON null clears (not recorded), an absent key leaves the source value.
    for item in plan:
        if item["presence"] == "removed" or not item["fields"]:
            continue
        sets, params = [], []
        for key, column in PMS_FIELD_COLUMNS:
            if key not in item["fields"]:
                continue
            sets.append(f"{column} = %s")
            params.append(item["club_id"] if key == "club_slug" else item["fields"][key])
        cur.execute("UPDATE player_match_stats SET " + ", ".join(sets)
                    + " WHERE match_id = %s AND player_id = %s",
                    (*params, item["match_id"], item["player_id"]))


def replay_admin_overrides(conn: psycopg.Connection, table: str, *,
                           continuity_rules: Sequence[dict] | None = None) -> None:
    """Replay durable admin overrides for the given table over newly imported rows.

    For DraftGuru integration (AFLDB-ISSUE-093), this helper can be called
    directly by the new draft importer without redesign. The canonical DraftGuru importer
    usage here is retained for historical compatibility on this branch.

    ``continuity_rules`` is consulted only by ``player_match_stats`` (AFLDB-ISSUE-257
    D-257-9): already-loaded profile-continuity rules, for a caller that has them;
    otherwise the tracked contract is loaded and an unreadable one fails closed.
    """
    with conn.cursor() as cur:
        if table == "players":
            # AFLDB-ISSUE-160 §8.1. Two key shapes share entity_type 'players':
            #
            #   'afltables:players/S/Some_Player0.html'  a source-owned player whose
            #                                            fields a human corrected
            #   'manual_admin_edit:<token>'              an admin-CREATED player, whose
            #                                            canonical row this replay is
            #                                            what re-creates after a
            #                                            destructive reload or a
            #                                            promotion
            #
            # The manual branch is the only place in the players replay that INSERTs a
            # canonical row, and it must be: players is rebuilt on promotion, so without
            # it an admin-created footballer does not survive the swap, and their
            # data_edits rows resolve to nothing and STOP the promotion (DEF-4a).
            #
            # Identity is never name-derived. The token is a randomUUID minted once by
            # createPlayerInTransaction() and never edited.
            #
            # Fail closed FIRST, over the whole active manual set, before anything is
            # written. An override whose payload cannot re-create a row is a human
            # decision this reload cannot honour, and a reload that silently drops one
            # is worse than a reload that stops.
            cur.execute("""
                SELECT o.entity_key,
                       CASE
                           WHEN o.override_values->>'display_name' IS NULL
                               THEN 'manual player override carries no display_name to re-create the row with'
                           WHEN length(substring(o.entity_key from position(':' in o.entity_key) + 1)) = 0
                               THEN 'entity_key carries no token'
                           WHEN o.override_values->>'dob' IS NOT NULL
                                 AND COALESCE(o.override_values->>'dob_confidence', 'unknown') = 'unknown'
                               THEN 'manual player override carries a dob with no dob_confidence '
                                    '(players_dob_confidence_ck, migration 018)'
                           WHEN jsonb_exists(o.override_values, 'afltables_profile_path')
                                 AND o.override_values->>'afltables_profile_path' IS NOT NULL
                                 AND (SELECT count(DISTINCT e.player_id)
                                        FROM external_identities e
                                        JOIN sources s ON s.id = e.source_id
                                       WHERE s.key = 'afltables'
                                         AND e.match_method = 'afltables_profile_url'
                                         AND e.status IN ('unique', 'resolved')
                                         AND e.player_id IS NOT NULL
                                         AND e.external_id = o.override_values->>'afltables_profile_path') > 1
                               THEN 'afltables_profile_path resolves to more than one player'
                       END AS problem
                  FROM data_overrides o
                 WHERE o.entity_type = 'players' AND o.is_active = true
                   AND split_part(o.entity_key, ':', 1) = 'manual_admin_edit'
            """)
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(players): refusing to commit, "
                    + str(len(unresolvable)) + " active manual override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            # Every manual override whose token names no identity in THIS database --
            # i.e. the player is missing, which is exactly the state a rebuilt candidate
            # is in. Guarded by NOT EXISTS rather than ON CONFLICT: players has no
            # natural unique key for a conflict target to name.
            cur.execute("""
                SELECT substring(o.entity_key from position(':' in o.entity_key) + 1) AS token,
                       o.override_values,
                       (SELECT min(e.player_id)
                          FROM external_identities e
                          JOIN sources s ON s.id = e.source_id
                         WHERE s.key = 'afltables'
                           AND e.match_method = 'afltables_profile_url'
                           AND e.status IN ('unique', 'resolved')
                           AND e.player_id IS NOT NULL
                           AND e.external_id = o.override_values->>'afltables_profile_path')
                           AS bound_player_id
                  FROM data_overrides o
                 WHERE o.entity_type = 'players' AND o.is_active = true
                   AND split_part(o.entity_key, ':', 1) = 'manual_admin_edit'
                   AND NOT EXISTS (
                         SELECT 1 FROM external_identities e
                           JOIN sources s ON s.id = e.source_id
                          WHERE s.key = 'manual_admin_edit'
                            AND e.external_id = substring(o.entity_key from position(':' in o.entity_key) + 1)
                            AND e.player_id IS NOT NULL)
                 ORDER BY o.entity_key
            """)
            pending_manual_players = cur.fetchall()

            for token, payload, bound_player_id in pending_manual_players:
                if bound_player_id is not None:
                    # The player ALREADY exists in this database under their AFL Tables
                    # profile, because they debuted and the rebuild created them from the
                    # source. Bind the token onto that row instead of creating a twin.
                    # This is what makes a promotion AFTER the debut produce one player,
                    # not two -- and it must happen before the data_edits remap, which is
                    # why the ordering players -> draft_picks is binding.
                    player_id = bound_player_id
                else:
                    # search_name, slug and sort_name are derived by the SAME expressions
                    # import_fitzroy_core.import_players() and createPlayerInTransaction()
                    # use, so a replayed twin is byte-identical to the row the admin typed.
                    cur.execute("""
                        INSERT INTO players
                              (display_name, given_name, surname, sort_name, search_name, slug,
                               dob, dob_confidence, birth_year, birth_year_confidence,
                               height_cm, weight_kg, notes)
                        SELECT %(display_name)s, %(given_name)s, %(surname)s,
                               CASE
                                   WHEN %(surname)s::text IS NULL THEN %(display_name)s::text
                                   WHEN %(given_name)s::text IS NULL THEN %(surname)s::text
                                   ELSE %(surname)s::text || ', ' || %(given_name)s::text
                               END,
                               afldb_normalise_name(%(display_name)s),
                               regexp_replace(afldb_normalise_name(%(display_name)s), '\\s+', '-', 'g'),
                               %(dob)s::date,
                               COALESCE(%(dob_confidence)s::value_confidence, 'unknown'),
                               %(birth_year)s::smallint,
                               COALESCE(%(dob_confidence)s::value_confidence, 'unknown'),
                               %(height_cm)s::smallint, %(weight_kg)s::smallint, %(notes)s
                        RETURNING id
                    """, {
                        "display_name": payload.get("display_name"),
                        "given_name": payload.get("given_name"),
                        "surname": payload.get("surname"),
                        "dob": payload.get("dob"),
                        "dob_confidence": payload.get("dob_confidence"),
                        "birth_year": payload.get("birth_year"),
                        "height_cm": payload.get("height_cm"),
                        "weight_kg": payload.get("weight_kg"),
                        "notes": payload.get("notes"),
                    })
                    player_id = cur.fetchone()[0]
                    # The derived rebuild regenerates the real figures; this is the same
                    # zero row createPlayerInTransaction() seeds.
                    cur.execute("""
                        INSERT INTO player_career_stats
                              (player_id, games, goals, finals, premierships, wins, draws, losses,
                               brownlow_votes, brownlow_medals, clubs_played, seasons_played,
                               behinds_recorded_games, kicks_recorded_games, handballs_recorded_games,
                               disposals_recorded_games, marks_recorded_games, tackles_recorded_games,
                               hitouts_recorded_games)
                        VALUES (%s, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
                        ON CONFLICT (player_id) DO NOTHING
                    """, (player_id,))

                cur.execute("""
                    INSERT INTO external_identities
                          (source_id, external_id, external_name, player_id,
                           status, candidate_count, match_method, notes)
                    VALUES ((SELECT id FROM sources WHERE key = 'manual_admin_edit'),
                            %s, %s, %s, 'resolved', 0, 'manual_admin_edit',
                            'Re-created from the durable admin record (AFLDB-ISSUE-160 §8.1).')
                    ON CONFLICT (source_id, external_id) DO NOTHING
                """, (token, payload.get("display_name"), player_id))

                # An attached AFL Tables path is a human decision too, and a rebuilt
                # candidate that lacks it would leave the player unreachable by the
                # source on the next import. Registered only when no other player
                # already holds it -- the pre-check proved at most one does.
                afl_path = payload.get("afltables_profile_path")
                if afl_path and bound_player_id is None:
                    cur.execute("""
                        INSERT INTO external_identities
                              (source_id, external_id, external_name, external_url, player_id,
                               status, candidate_count, match_method, notes)
                        SELECT (SELECT id FROM sources WHERE key = 'afltables'),
                               %(path)s, %(name)s,
                               'https://afltables.com/afl/stats/' || %(path)s, %(player_id)s,
                               'resolved', 0, 'afltables_profile_url',
                               'Re-created from the durable admin record (AFLDB-ISSUE-160 §8.1).'
                         WHERE NOT EXISTS (
                                 SELECT 1 FROM external_identities e
                                   JOIN sources s ON s.id = e.source_id
                                  WHERE s.key = 'afltables' AND e.external_id = %(path)s)
                    """, {"path": afl_path, "name": payload.get("display_name"),
                          "player_id": player_id})

            # AFLDB-ISSUE-224 §21.3.2 (A3). ONE canonical player can carry SEVERAL active
            # override rows: UNIQUE is (entity_type, entity_key, field_group), so the same
            # person legitimately has
            #
            #   'manual_admin_edit:<token>' / 'identity'   the CREATION RECORD, written once
            #                                              by createPlayerInTransaction and
            #                                              never re-typed, whose job is to
            #                                              re-create a destroyed row
            #   'afltables:<path>' / 'name'                a LATER CORRECTION, typed by a
            #   'afltables:<path>' / 'dob'                 human against the live row through
            #   ...                                        the data editor, one row per field
            #                                              group
            #
            # all resolving to the same player_id. Before this, every one of them was a
            # separate row in `active_overrides` and `UPDATE ... FROM` chose ONE arbitrarily
            # (PostgreSQL leaves the multi-match case unspecified), so a player with two
            # active overrides silently lost all but one of them -- and where the two
            # disagreed on a field, a rebuilt or promoted database restored an arbitrary
            # answer. That is not a property of any particular player: it is reachable by any
            # admin-created player who is later name-edited, and by any source-owned player
            # edited in two field groups.
            #
            # The rows are therefore MERGED per player, per key, with a deterministic total
            # order, so the FROM side produces exactly one row per player:
            #
            #   authority_rank DESC   a source-keyed correction (1) beats the creation record
            #                         (0). NOT `updated_at`: attachAflTablesIdentityInTransaction
            #                         stamps the creation record with now() when it merges
            #                         afltables_profile_path into it, which would make a stale
            #                         name in that record outrank the correction that replaced
            #                         it. Authority here is what the row IS, not when it was
            #                         last touched.
            #   entity_key, field_group   the remaining tie-break. UNIQUE (entity_type,
            #                         entity_key, field_group) makes the whole ORDER BY a total
            #                         order, so no scan order is ever consulted.
            #
            # Key presence still carries the jsonb_exists semantics below: a key absent from
            # EVERY contributing payload stays absent, and an explicit JSON null still clears.
            cur.execute("""
                WITH contributing AS (
                    SELECT e.player_id, o.entity_key, o.field_group, o.override_values,
                           CASE WHEN split_part(o.entity_key, ':', 1) = 'manual_admin_edit'
                                THEN 0 ELSE 1 END AS authority_rank
                      FROM data_overrides o
                      JOIN sources s ON s.key = split_part(o.entity_key, ':', 1)
                      JOIN external_identities e ON e.external_id = substring(o.entity_key from position(':' in o.entity_key) + 1)
                                                AND e.source_id = s.id
                                                AND e.status IN ('unique', 'resolved')
                     WHERE o.entity_type = 'players' AND o.is_active = true
                )
                SELECT c.player_id, f.key, count(DISTINCT f.value) AS distinct_values,
                       string_agg(DISTINCT c.entity_key || '/' || c.field_group, ', '
                                  ORDER BY c.entity_key || '/' || c.field_group) AS rows_in_conflict
                  FROM contributing c
                  CROSS JOIN LATERAL jsonb_each(c.override_values) AS f(key, value)
                 GROUP BY c.player_id, f.key, c.authority_rank
                HAVING count(DISTINCT f.value) > 1
                 ORDER BY c.player_id, f.key
            """)
            equal_authority_conflicts = cur.fetchall()
            if equal_authority_conflicts:
                # Two overrides of the SAME authority disagreeing about the same field is not
                # something precedence can settle -- there is no honest winner, and picking one
                # is the very behaviour this change removes. Refuse, exactly as the
                # ManualAuthorityProvider refuses an override it cannot map
                # (src/lib/acquisition/manual-authority.ts): unreadable authority is not absent
                # authority.
                raise RuntimeError(
                    "replay_admin_overrides(players): refusing to commit, "
                    + str(len(equal_authority_conflicts))
                    + " field(s) are claimed by equal-authority overrides that disagree: "
                    + "; ".join(
                        f"player {player_id} field {key!r} -- {rows_in_conflict}"
                        for player_id, key, _distinct, rows_in_conflict
                        in equal_authority_conflicts[:10]))

            # display_name is NOT NULL (explicit NULL forbidden), so COALESCE is safe.
            # given_name, surname, dob, height_cm, weight_kg, notes are nullable (explicit NULL permitted),
            # so they must use jsonb_exists to distinguish absent vs explicit JSON null.
            cur.execute("""
                WITH contributing AS (
                    SELECT e.player_id, o.entity_key, o.field_group, o.override_values,
                           CASE WHEN split_part(o.entity_key, ':', 1) = 'manual_admin_edit'
                                THEN 0 ELSE 1 END AS authority_rank
                      FROM data_overrides o
                      JOIN sources s ON s.key = split_part(o.entity_key, ':', 1)
                      JOIN external_identities e ON e.external_id = substring(o.entity_key from position(':' in o.entity_key) + 1)
                                                AND e.source_id = s.id
                                                AND e.status IN ('unique', 'resolved')
                     WHERE o.entity_type = 'players' AND o.is_active = true
                ),
                winning_fields AS (
                    SELECT DISTINCT ON (c.player_id, f.key) c.player_id, f.key, f.value
                      FROM contributing c
                      CROSS JOIN LATERAL jsonb_each(c.override_values) AS f(key, value)
                     ORDER BY c.player_id, f.key, c.authority_rank DESC, c.entity_key, c.field_group
                ),
                active_overrides AS (
                    SELECT player_id, jsonb_object_agg(key, value) AS override_values
                      FROM winning_fields
                     GROUP BY player_id
                )
                UPDATE players p
                   SET display_name = COALESCE(o.override_values->>'display_name', p.display_name),
                       given_name = CASE WHEN jsonb_exists(o.override_values, 'given_name') THEN o.override_values->>'given_name' ELSE p.given_name END,
                       surname = CASE WHEN jsonb_exists(o.override_values, 'surname') THEN o.override_values->>'surname' ELSE p.surname END,
                       dob = CASE WHEN jsonb_exists(o.override_values, 'dob') THEN (o.override_values->>'dob')::date ELSE p.dob END,
                       dob_confidence = COALESCE((o.override_values->>'dob_confidence')::value_confidence, p.dob_confidence),
                       birth_year = CASE WHEN jsonb_exists(o.override_values, 'birth_year') THEN (o.override_values->>'birth_year')::smallint ELSE p.birth_year END,
                       birth_year_min = CASE WHEN jsonb_exists(o.override_values, 'birth_year_min') THEN (o.override_values->>'birth_year_min')::smallint ELSE p.birth_year_min END,
                       birth_year_max = CASE WHEN jsonb_exists(o.override_values, 'birth_year_max') THEN (o.override_values->>'birth_year_max')::smallint ELSE p.birth_year_max END,
                       birth_year_confidence = COALESCE((o.override_values->>'birth_year_confidence')::value_confidence, p.birth_year_confidence),
                       height_cm = CASE WHEN jsonb_exists(o.override_values, 'height_cm') THEN (o.override_values->>'height_cm')::smallint ELSE p.height_cm END,
                       weight_kg = CASE WHEN jsonb_exists(o.override_values, 'weight_kg') THEN (o.override_values->>'weight_kg')::smallint ELSE p.weight_kg END,
                       notes = CASE WHEN jsonb_exists(o.override_values, 'notes') THEN o.override_values->>'notes' ELSE p.notes END
                  FROM active_overrides o
                 WHERE p.id = o.player_id
            """)
            cur.execute("""
                UPDATE players
                   SET search_name = afldb_normalise_name(display_name),
                       sort_name = CASE
                           WHEN surname IS NULL THEN display_name
                           WHEN given_name IS NULL THEN surname
                           ELSE surname || ', ' || given_name
                       END
                 WHERE id IN (
                    SELECT e.player_id
                      FROM data_overrides o
                      JOIN sources s ON s.key = split_part(o.entity_key, ':', 1)
                      JOIN external_identities e ON e.external_id = substring(o.entity_key from position(':' in o.entity_key) + 1)
                                                AND e.source_id = s.id
                                                AND e.status IN ('unique', 'resolved')
                     WHERE o.entity_type = 'players' AND o.is_active = true
                 )
            """)

        elif table == "player_match_stats":
            # AFLDB-ISSUE-257 Slice 5. Preflight over the WHOLE active set first, so
            # one raised error names every unresolvable key before anything is
            # written; then removals, additions, field deltas. Binding order: after
            # players (identities) and matches (match keys, clubs).
            _pms_apply(cur, _pms_plan_from_database(cur, True, continuity_rules))

        elif table == "matches":
            # AFLDB-ISSUE-269. The Data Editor keeps one row per (entity_type, entity_key,
            # field_group), so a match corrected in two groups (attendance AND score, say)
            # carries two active rows. A bare `UPDATE ... FROM data_overrides` uses ONE joined
            # row per target and PostgreSQL leaves which one unspecified, so every other group
            # was silently not re-applied. The rows are therefore MERGED into one object per
            # match_key first, as the players branch does (AFLDB-ISSUE-224 §21.3.2).
            #
            # Every matches override is keyed by match_key alone, so every row has the same
            # authority: there is no creation record to rank below a correction. Two rows that
            # disagree about the same field have no honest winner and are REFUSED below; rows
            # that agree merge to that value, and the ORDER BY field_group tie-break only makes
            # the choice between identical values deterministic. Inactive rows never contribute.
            # Only keys that resolve to a match are considered, the rows the UPDATE can apply.
            merged_overrides_cte = """
                merged_overrides AS (
                    SELECT w.match_key, jsonb_object_agg(w.key, w.value) AS override_values
                      FROM (SELECT DISTINCT ON (o.entity_key, f.key)
                                   o.entity_key AS match_key, f.key, f.value
                              FROM data_overrides o
                              JOIN matches m ON m.match_key = o.entity_key
                              CROSS JOIN LATERAL jsonb_each(o.override_values) AS f(key, value)
                             WHERE o.entity_type = 'matches' AND o.is_active = true
                             ORDER BY o.entity_key, f.key, o.field_group) w
                     GROUP BY w.match_key
                )
            """
            # The final-period rule is unchanged: a match whose key holds an active `score` row.
            score_override_keys = """
                SELECT entity_key FROM data_overrides
                 WHERE entity_type = 'matches' AND field_group = 'score' AND is_active = true
            """

            # Fail closed FIRST, over the whole active set, before anything is written.
            cur.execute("""
                SELECT o.entity_key, f.key,
                       string_agg(o.field_group || '=' || f.value::text, ', ' ORDER BY o.field_group)
                           AS rows_in_conflict
                  FROM data_overrides o
                  JOIN matches m ON m.match_key = o.entity_key
                  CROSS JOIN LATERAL jsonb_each(o.override_values) AS f(key, value)
                 WHERE o.entity_type = 'matches' AND o.is_active = true
                 GROUP BY o.entity_key, f.key
                HAVING count(DISTINCT f.value) > 1
                 ORDER BY o.entity_key, f.key
            """)
            equal_authority_conflicts = cur.fetchall()
            if equal_authority_conflicts:
                raise RuntimeError(
                    "replay_admin_overrides(matches): refusing to commit, "
                    + str(len(equal_authority_conflicts))
                    + " field(s) are claimed by equal-authority overrides that disagree: "
                    + "; ".join(
                        f"match {match_key} field {key!r} -- {rows_in_conflict}"
                        for match_key, key, rows_in_conflict in equal_authority_conflicts[:10]))

            # A score-overridden match is re-derived from all four components, exactly as the
            # editor derives it. A component that is still NULL after the merge (the source does
            # not record it and no override supplies it) cannot be derived without inventing a
            # zero, so it is refused rather than guessed. This is not a new refusal: the previous
            # code's separate derived-score UPDATE computed home_score/away_score/margin as NULL for
            # the same match and failed on their NOT NULL (migration 003). Merging only ADDS
            # values, so every match refused here also failed before, whichever single row the
            # old join picked. Census section 4 (issues/closed/AFLDB-ISSUE-267-269-override-census.sql)
            # runs this same evaluation; keep the two in step.
            cur.execute("WITH " + merged_overrides_cte + """
                SELECT m.match_key,
                       array_to_string(array_remove(ARRAY[
                           CASE WHEN COALESCE((o.override_values->>'home_goals')::smallint, m.home_goals) IS NULL THEN 'home_goals' END,
                           CASE WHEN COALESCE((o.override_values->>'home_behinds')::smallint, m.home_behinds) IS NULL THEN 'home_behinds' END,
                           CASE WHEN COALESCE((o.override_values->>'away_goals')::smallint, m.away_goals) IS NULL THEN 'away_goals' END,
                           CASE WHEN COALESCE((o.override_values->>'away_behinds')::smallint, m.away_behinds) IS NULL THEN 'away_behinds' END
                       ], NULL), ', ') AS missing
                  FROM matches m
                  LEFT JOIN merged_overrides o ON o.match_key = m.match_key
                 WHERE m.match_key IN (""" + score_override_keys + """)
                 ORDER BY m.match_key
            """)
            underivable = [(key, missing) for key, missing in cur.fetchall() if missing]
            if underivable:
                raise RuntimeError(
                    "replay_admin_overrides(matches): refusing to commit, "
                    + str(len(underivable))
                    + " score-overridden match(es) lack a score component the override does not supply: "
                    + "; ".join(f"match {key} -- {missing}" for key, missing in underivable[:10]))

            # ONE statement writes the components AND everything derived from them. Applying the
            # components first and re-deriving in a second UPDATE left a row between the two whose
            # corrected goals no longer reconciled with its stored total, and
            # matches_score_components_ck (migration 022) rejects that row at once (SQLSTATE
            # 23514; operator run 2026-10-09, `2081|issue267-one-field` as 16.10 with
            # home_score 100). SET expressions all read the OLD row, so the derived columns cannot
            # read the new components from `m`: the `effective` CTE computes the components
            # first, and every SET reads them from there.
            #
            # attendance and the four score components are nullable (migrations 003, 022). An
            # absent key leaves the column as loaded; an explicit JSON null clears attendance,
            # match_time, match_event and notes, but never a score component (COALESCE).
            #
            # `rederive` is the unchanged score-override rule: only a match whose key holds an
            # active `score` row has its totals, margin, result and winner re-derived; every other
            # match keeps them exactly as loaded, as before. The underivable preflight above has
            # already proved all four effective components non-NULL for every rederive row.
            # A score-overridden match whose override rows merge to no key at all (an empty
            # object) is still re-derived, from its loaded components, as the old second UPDATE
            # did.
            cur.execute("WITH " + merged_overrides_cte + """,
                effective AS (
                    SELECT m.id,
                           COALESCE(o.override_values, '{}'::jsonb) AS override_values,
                           COALESCE((o.override_values->>'home_goals')::smallint, m.home_goals) AS hg,
                           COALESCE((o.override_values->>'home_behinds')::smallint, m.home_behinds) AS hb,
                           COALESCE((o.override_values->>'away_goals')::smallint, m.away_goals) AS ag,
                           COALESCE((o.override_values->>'away_behinds')::smallint, m.away_behinds) AS ab,
                           COALESCE(m.match_key IN (""" + score_override_keys + """), false) AS rederive
                      FROM matches m
                      LEFT JOIN merged_overrides o ON o.match_key = m.match_key
                     WHERE o.match_key IS NOT NULL
                        OR m.match_key IN (""" + score_override_keys + """)
                ),
                derived AS (
                    SELECT e.*, (e.hg * 6 + e.hb) AS home_total, (e.ag * 6 + e.ab) AS away_total
                      FROM effective e
                )
                UPDATE matches m
                   SET attendance = CASE WHEN jsonb_exists(d.override_values, 'attendance') THEN (d.override_values->>'attendance')::integer ELSE m.attendance END,
                       attendance_status = CASE
                           WHEN jsonb_exists(d.override_values, 'attendance') THEN
                               CASE WHEN (d.override_values->>'attendance') IS NULL THEN 'not_collected'::coverage_status ELSE 'complete'::coverage_status END
                           ELSE m.attendance_status
                       END,
                       attendance_source_id = CASE
                           WHEN jsonb_exists(d.override_values, 'attendance') THEN
                               CASE WHEN (d.override_values->>'attendance') IS NULL THEN NULL ELSE (SELECT id FROM sources WHERE key = 'manual_admin_edit') END
                           ELSE m.attendance_source_id
                       END,
                       match_time = CASE WHEN jsonb_exists(d.override_values, 'match_time') THEN d.override_values->>'match_time' ELSE m.match_time END,
                       match_event = CASE WHEN jsonb_exists(d.override_values, 'match_event') THEN d.override_values->>'match_event' ELSE m.match_event END,
                       notes = CASE WHEN jsonb_exists(d.override_values, 'notes') THEN d.override_values->>'notes' ELSE m.notes END,
                       home_goals = d.hg,
                       home_behinds = d.hb,
                       away_goals = d.ag,
                       away_behinds = d.ab,
                       home_score = CASE WHEN d.rederive THEN d.home_total::smallint ELSE m.home_score END,
                       away_score = CASE WHEN d.rederive THEN d.away_total::smallint ELSE m.away_score END,
                       margin = CASE WHEN d.rederive THEN abs(d.home_total - d.away_total)::smallint ELSE m.margin END,
                       result = CASE
                           WHEN NOT d.rederive THEN m.result
                           WHEN d.home_total > d.away_total THEN 'home_win'::match_result
                           WHEN d.home_total < d.away_total THEN 'away_win'::match_result
                           ELSE 'draw'::match_result
                       END,
                       winner_club_id = CASE
                           WHEN NOT d.rederive THEN m.winner_club_id
                           WHEN d.home_total > d.away_total THEN m.home_club_id
                           WHEN d.home_total < d.away_total THEN m.away_club_id
                           ELSE NULL
                       END
                  FROM derived d
                 WHERE d.id = m.id
            """)
            # AFLDB-ISSUE-267. The final-period rows are cumulative and must equal the corrected
            # totals, so both clubs' rows are written from the UPDATED matches row, never from
            # the payload: the editor stores only the components that changed, and reading an
            # absent one from the payload wrote NULL over a recorded figure. Points are derived
            # as the editor derives them (applyMatchEdit, src/db/queries/data-edits.ts). The
            # final period is the editor's rule too: 4 unless extra-time rows (5+) already exist.
            cur.execute("""
                WITH synced AS (
                    SELECT m.id AS match_id, m.home_club_id, m.away_club_id,
                           m.home_goals AS hg, m.home_behinds AS hb,
                           m.away_goals AS ag, m.away_behinds AS ab,
                           (SELECT GREATEST(COALESCE(max(period), 4), 4)::int FROM match_period_scores WHERE match_id = m.id) AS final_period
                      FROM matches m
                     WHERE m.match_key IN (""" + score_override_keys + """)
                )
                INSERT INTO match_period_scores (match_id, club_id, period, goals, behinds, points)
                SELECT match_id, home_club_id, final_period, hg, hb, (hg * 6 + hb) FROM synced
                UNION ALL
                SELECT match_id, away_club_id, final_period, ag, ab, (ag * 6 + ab) FROM synced
                ON CONFLICT (match_id, club_id, period) DO UPDATE SET
                  goals = EXCLUDED.goals,
                  behinds = EXCLUDED.behinds,
                  points = EXCLUDED.points
            """)

        elif table == "draft_picks":
            # AFLDB-ISSUE-160 §8.2. Two key shapes share entity_type 'draft_picks':
            #
            #   '<source_id>|<player_url>|<year>|<kind>'  a source-owned DraftGuru
            #                                             selection a human corrected
            #                                             (migration 069's reload key,
            #                                             unchanged -- R-7)
            #   'manual_admin_edit:<token>'               an admin-CREATED selection,
            #                                             whose canonical row this
            #                                             replay is what re-creates
            #
            # draft_picks is rebuilt on promotion, so without the manual branch an
            # admin-recorded selection simply does not exist in the promoted database
            # (DEF-4b). The manual row carries player_url = 'manual:<token>', which the
            # DraftGuru URL contract regex cannot match, so it lives inside 069's
            # partial unique index without ever colliding with a source row.
            #
            # ORDERING IS BINDING: replay_admin_overrides(players) runs FIRST, because a
            # manual selection's payload names its player by IDENTITY -- a token or an
            # AFL Tables path -- and that identity has to exist before this can resolve it.
            #
            # Fail closed FIRST, over the whole active manual set.
            cur.execute("""
                SELECT o.entity_key,
                       CASE
                           WHEN length(substring(o.entity_key from position(':' in o.entity_key) + 1)) = 0
                               THEN 'entity_key carries no token'
                           WHEN o.override_values->>'player_identity' IS NULL
                               THEN 'manual selection override names no player identity'
                           WHEN o.override_values->>'club_slug' IS NULL
                               THEN 'manual selection override names no club'
                           WHEN (SELECT count(*) FROM clubs c
                                  WHERE c.slug = o.override_values->>'club_slug') <> 1
                               THEN 'club_slug does not resolve to exactly one club'
                           WHEN o.override_values->>'draft_year' IS NULL
                                 OR o.override_values->>'draft_kind' IS NULL
                                 OR o.override_values->>'draft_type' IS NULL
                               THEN 'manual selection override is missing draft_year, draft_kind or draft_type'
                           WHEN NOT (o.override_values->>'draft_kind' = ANY(%(kinds)s))
                               THEN 'draft_kind is not one of the frozen draft event kinds'
                           WHEN (SELECT count(DISTINCT e.player_id)
                                   FROM external_identities e
                                   JOIN sources s ON s.id = e.source_id
                                  WHERE e.status IN ('unique', 'resolved')
                                    AND e.player_id IS NOT NULL
                                    AND s.key = split_part(o.override_values->>'player_identity', ':', 1)
                                    AND e.external_id = substring(o.override_values->>'player_identity'
                                                                  from position(':' in o.override_values->>'player_identity') + 1)
                                 ) <> 1
                               THEN 'player_identity does not resolve to exactly one player'
                       END AS problem
                  FROM data_overrides o
                 WHERE o.entity_type = 'draft_picks' AND o.is_active = true
                   AND split_part(o.entity_key, ':', 1) = 'manual_admin_edit'
            """, {"kinds": list(MANUAL_DRAFT_KINDS)})
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(draft_picks): refusing to commit, "
                    + str(len(unresolvable)) + " active manual override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            # The manual set, decoded once: the identity resolution and the two writes
            # below must never be able to disagree about what a key means.
            manual_decoded = """
                manual AS (
                    SELECT substring(o.entity_key from position(':' in o.entity_key) + 1) AS token,
                           o.override_values AS v,
                           (SELECT DISTINCT e.player_id
                              FROM external_identities e
                              JOIN sources s ON s.id = e.source_id
                             WHERE e.status IN ('unique', 'resolved')
                               AND e.player_id IS NOT NULL
                               AND s.key = split_part(o.override_values->>'player_identity', ':', 1)
                               AND e.external_id = substring(o.override_values->>'player_identity'
                                                             from position(':' in o.override_values->>'player_identity') + 1)
                           ) AS player_id,
                           (SELECT c.id FROM clubs c WHERE c.slug = o.override_values->>'club_slug') AS club_id,
                           (SELECT c.name FROM clubs c WHERE c.slug = o.override_values->>'club_slug') AS club_name
                      FROM data_overrides o
                     WHERE o.entity_type = 'draft_picks' AND o.is_active = true
                       AND split_part(o.entity_key, ':', 1) = 'manual_admin_edit'
                )
            """

            # 1. Re-create every admin-created selection the reload removed or that a
            #    rebuilt database never had.
            cur.execute("WITH " + manual_decoded + """
                INSERT INTO draft_picks
                      (draft_year, draft_type, draft_kind, pick_number, pick_note,
                       player_id, player_name_raw, link_status_value, candidate_count, match_method,
                       club_id, club_name_raw, original_club_raw,
                       draft_age, height_cm, weight_kg, detail,
                       source_id, source_record_id, player_url)
                SELECT (m.v->>'draft_year')::smallint, m.v->>'draft_type', m.v->>'draft_kind',
                       (m.v->>'pick_number')::smallint, m.v->>'pick_note',
                       m.player_id, COALESCE(m.v->>'player_name_raw', p.display_name),
                       'resolved', 0, 'manual_admin_edit',
                       m.club_id, m.club_name, m.v->>'original_club_raw',
                       (m.v->>'draft_age')::smallint, (m.v->>'height_cm')::smallint,
                       (m.v->>'weight_kg')::smallint, m.v->>'detail',
                       (SELECT id FROM sources WHERE key = 'manual_admin_edit'),
                       m.token, 'manual:' || m.token
                  FROM manual m
                  JOIN players p ON p.id = m.player_id
                 WHERE NOT EXISTS (
                         SELECT 1 FROM draft_picks d
                           JOIN sources s ON s.id = d.source_id
                          WHERE s.key = 'manual_admin_edit'
                            AND d.player_url = 'manual:' || m.token)
            """)

            # 2. Apply the payload to every manual row, so a corrected year, kind, pick,
            #    club or player link replays too. The override IS the row for a manual
            #    selection -- unlike a source-owned correction, which is a delta -- so
            #    this is an unconditional whole-row UPDATE, not a jsonb_exists patch.
            cur.execute("WITH " + manual_decoded + """
                UPDATE draft_picks d
                   SET draft_year = (m.v->>'draft_year')::smallint,
                       draft_type = m.v->>'draft_type',
                       draft_kind = m.v->>'draft_kind',
                       pick_number = (m.v->>'pick_number')::smallint,
                       pick_note = m.v->>'pick_note',
                       player_id = m.player_id,
                       player_name_raw = COALESCE(m.v->>'player_name_raw', d.player_name_raw),
                       link_status_value = 'resolved',
                       club_id = m.club_id,
                       club_name_raw = m.club_name,
                       original_club_raw = m.v->>'original_club_raw',
                       draft_age = (m.v->>'draft_age')::smallint,
                       height_cm = (m.v->>'height_cm')::smallint,
                       weight_kg = (m.v->>'weight_kg')::smallint,
                       detail = m.v->>'detail'
                  FROM manual m
                 WHERE d.player_url = 'manual:' || m.token
                   AND d.source_id = (SELECT id FROM sources WHERE key = 'manual_admin_edit')
            """)

            # 3. The source-owned patch, unchanged in shape and extended with the
            #    selection_facts group (pick_number, club) ISSUE-160 added to the editor
            #    spec. Every field is nullable, so absent-vs-explicit-null is preserved
            #    by jsonb_exists -- the migration-086 discipline. player_name_raw is
            #    NOT NULL, so it COALESCEs.
            cur.execute("""
                UPDATE draft_picks d
                   SET player_name_raw = COALESCE(o.override_values->>'player_name_raw', d.player_name_raw),
                       original_club_raw = CASE WHEN jsonb_exists(o.override_values, 'original_club_raw') THEN o.override_values->>'original_club_raw' ELSE d.original_club_raw END,
                       draft_age = CASE WHEN jsonb_exists(o.override_values, 'draft_age') THEN (o.override_values->>'draft_age')::integer ELSE d.draft_age END,
                       height_cm = CASE WHEN jsonb_exists(o.override_values, 'height_cm') THEN (o.override_values->>'height_cm')::integer ELSE d.height_cm END,
                       weight_kg = CASE WHEN jsonb_exists(o.override_values, 'weight_kg') THEN (o.override_values->>'weight_kg')::integer ELSE d.weight_kg END,
                       pick_note = CASE WHEN jsonb_exists(o.override_values, 'pick_note') THEN o.override_values->>'pick_note' ELSE d.pick_note END,
                       detail = CASE WHEN jsonb_exists(o.override_values, 'detail') THEN o.override_values->>'detail' ELSE d.detail END,
                       pick_number = CASE WHEN jsonb_exists(o.override_values, 'pick_number') THEN (o.override_values->>'pick_number')::smallint ELSE d.pick_number END,
                       club_id = CASE
                           WHEN jsonb_exists(o.override_values, 'club_slug')
                                AND o.override_values->>'club_slug' IS NOT NULL
                               THEN COALESCE((SELECT c.id FROM clubs c WHERE c.slug = o.override_values->>'club_slug'), d.club_id)
                           ELSE d.club_id END,
                       club_name_raw = CASE
                           WHEN jsonb_exists(o.override_values, 'club_slug')
                                AND o.override_values->>'club_slug' IS NOT NULL
                               THEN COALESCE((SELECT c.name FROM clubs c WHERE c.slug = o.override_values->>'club_slug'), d.club_name_raw)
                           ELSE d.club_name_raw END
                  FROM data_overrides o
                 WHERE o.entity_type = 'draft_picks'
                   AND o.entity_key = d.source_id::text || '|' || d.player_url || '|' || d.draft_year::text || '|' || d.draft_kind
                   AND o.is_active = true
            """)

        elif table == "coaches":
            # AFLDB-ISSUE-159 §6.1. Two key shapes, one entity_type:
            #
            #   'afltables:coaches/Chris_Fagan0.html'  a source-owned coach whose
            #                                          fields a human corrected
            #   'manual_admin_edit:<token>'            an admin-CREATED coach, whose
            #                                          canonical row this replay is
            #                                          what re-creates after a
            #                                          destructive reload or a promotion
            #
            # The manual branch is the only place in this function that INSERTs a
            # canonical row, and it must be: coaches is rebuilt on promotion, so
            # without it a manually created coach does not survive the swap.
            #
            # Identity is never name-derived. A manual coach's path and name_key are
            # both 'manual:' || <the token from the entity_key>, which migration 095's
            # coaches_path_namespace_ck / coaches_manual_identity_ck enforce.

            # Fail closed FIRST, on the whole active set, before anything is written.
            # An override whose key does not resolve is not skipped: it is a human
            # decision this reload cannot honour, and a reload that silently drops one
            # is worse than a reload that stops.
            cur.execute("""
                SELECT o.entity_key,
                       CASE
                           WHEN split_part(o.entity_key, ':', 1) NOT IN ('afltables', 'manual_admin_edit')
                               THEN 'entity_key does not name a known source'
                           WHEN position(':' in o.entity_key) = 0
                                 OR length(substring(o.entity_key from position(':' in o.entity_key) + 1)) = 0
                               THEN 'entity_key carries no external id'
                           WHEN split_part(o.entity_key, ':', 1) = 'afltables'
                                 AND NOT EXISTS (
                                     SELECT 1 FROM coaches c
                                      WHERE c.afltables_coach_path
                                            = substring(o.entity_key from position(':' in o.entity_key) + 1)
                                 )
                               THEN 'no coaches row carries that AFL Tables path'
                           WHEN split_part(o.entity_key, ':', 1) = 'manual_admin_edit'
                                 AND o.override_values->>'display_name' IS NULL
                               THEN 'manual coach override carries no display_name to re-create the row with'
                           WHEN jsonb_exists(o.override_values, 'player_id_identity')
                                 AND o.override_values->>'player_id_identity' IS NOT NULL
                                 AND (SELECT count(DISTINCT e.player_id)
                                        FROM external_identities e
                                        JOIN sources s ON s.id = e.source_id
                                       WHERE s.key = 'afltables'
                                         AND e.status IN ('unique', 'resolved')
                                         AND e.player_id IS NOT NULL
                                         AND e.external_id = o.override_values->>'player_id_identity') <> 1
                               THEN 'player_id_identity does not resolve to exactly one player'
                       END AS problem
                  FROM data_overrides o
                 WHERE o.entity_type = 'coaches' AND o.is_active = true
            """)
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(coaches): refusing to commit, "
                    + str(len(unresolvable)) + " active override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            # 1. Re-create every admin-created coach that the reload removed or that a
            #    rebuilt database never had. display_name is NOT NULL, so it is required
            #    rather than COALESCEd; everything else is nullable and absent-vs-explicit-
            #    null is preserved by jsonb_exists on the UPDATE arm.
            cur.execute("""
                INSERT INTO coaches (afltables_coach_path, name_key, display_name, given_name, surname, dob,
                                     source_id, source_record_id, notes)
                SELECT 'manual:' || substring(o.entity_key from position(':' in o.entity_key) + 1),
                       'manual:' || substring(o.entity_key from position(':' in o.entity_key) + 1),
                       o.override_values->>'display_name',
                       o.override_values->>'given_name',
                       o.override_values->>'surname',
                       (o.override_values->>'dob')::date,
                       (SELECT id FROM sources WHERE key = 'manual_admin_edit'),
                       substring(o.entity_key from position(':' in o.entity_key) + 1),
                       o.override_values->>'notes'
                  FROM data_overrides o
                 WHERE o.entity_type = 'coaches' AND o.is_active = true
                   AND split_part(o.entity_key, ':', 1) = 'manual_admin_edit'
                ON CONFLICT (afltables_coach_path) DO NOTHING
            """)

            # 2. Apply the overridden fields to both shapes. afltables_coach_path and
            #    name_key are identity and are never in override_values: the WHERE is
            #    what binds a decision to a row, so an override cannot move one.
            #    display_name is NOT NULL (COALESCE); the rest are nullable, so an
            #    explicit JSON null must clear the column and an ABSENT key must leave
            #    it alone -- the migration-086 discipline, jsonb_exists.
            cur.execute("""
                WITH active_overrides AS (
                    SELECT c.id AS coach_id, o.override_values
                      FROM data_overrides o
                      JOIN coaches c
                        ON c.afltables_coach_path = CASE split_part(o.entity_key, ':', 1)
                               WHEN 'manual_admin_edit'
                                   THEN 'manual:' || substring(o.entity_key from position(':' in o.entity_key) + 1)
                               ELSE substring(o.entity_key from position(':' in o.entity_key) + 1)
                           END
                     WHERE o.entity_type = 'coaches' AND o.is_active = true
                )
                UPDATE coaches c
                   SET display_name = COALESCE(o.override_values->>'display_name', c.display_name),
                       given_name = CASE WHEN jsonb_exists(o.override_values, 'given_name') THEN o.override_values->>'given_name' ELSE c.given_name END,
                       surname = CASE WHEN jsonb_exists(o.override_values, 'surname') THEN o.override_values->>'surname' ELSE c.surname END,
                       dob = CASE WHEN jsonb_exists(o.override_values, 'dob') THEN (o.override_values->>'dob')::date ELSE c.dob END,
                       notes = CASE WHEN jsonb_exists(o.override_values, 'notes') THEN o.override_values->>'notes' ELSE c.notes END,
                       -- Linkage moves as one fact or not at all: coaches_link_ck admits
                       -- only (player_id, 'unique') or (NULL, <> 'unique'), and
                       -- coaches_profile_link_ck requires a profile path alongside a
                       -- player. The decision is stored as the profile PATH, never a
                       -- player id -- player ids are rebuilt on promotion, paths are not.
                       player_id = CASE
                           WHEN NOT jsonb_exists(o.override_values, 'player_id_identity') THEN c.player_id
                           WHEN o.override_values->>'player_id_identity' IS NULL THEN NULL
                           -- Exactly one player, proven by the refusal above; no LIMIT,
                           -- so a second one would raise rather than be picked silently.
                           ELSE (SELECT DISTINCT e.player_id
                                   FROM external_identities e
                                   JOIN sources s ON s.id = e.source_id
                                  WHERE s.key = 'afltables'
                                    AND e.status IN ('unique', 'resolved')
                                    AND e.player_id IS NOT NULL
                                    AND e.external_id = o.override_values->>'player_id_identity')
                       END,
                       link_status_value = CASE
                           WHEN NOT jsonb_exists(o.override_values, 'player_id_identity') THEN c.link_status_value
                           WHEN o.override_values->>'player_id_identity' IS NULL THEN 'unmatched'::link_status
                           ELSE 'unique'::link_status
                       END,
                       afltables_profile_path = CASE
                           WHEN NOT jsonb_exists(o.override_values, 'player_id_identity') THEN c.afltables_profile_path
                           WHEN o.override_values->>'player_id_identity' IS NULL THEN NULL
                           ELSE o.override_values->>'player_id_identity'
                       END
                  FROM active_overrides o
                 WHERE c.id = o.coach_id
            """)

        elif table == "match_coaches":
            # AFLDB-ISSUE-159 §6.1 / D-4. entity_key is '<match_key>|<club slug>' and
            # override_values.coach_identity is an afltables_coach_path (a real one or a
            # 'manual:<token>' one) -- never a coach id, which a rebuild renumbers.
            #
            # This replay runs AFTER the source's own assignment upsert
            # (import_match_coaches.py §6.2) precisely so the human decision wins: the
            # (match_id, club_id) primary key carries no source, so the snapshot WILL
            # overwrite a manual assignment on a team-match the source later covers.
            # Replaying afterwards restores it, visibly and durably.
            #
            # DECODING THE COMPOSITE KEY. matches.match_key is ITSELF pipe-delimited --
            # 'season|round|date|home|away' (migration 003) -- so '<match_key>|<club
            # slug>' carries five delimiters, not one, and the club slug is the segment
            # after the LAST of them. split_part(entity_key, '|', 1) / (..., 2) reads
            # '1902' and '1' out of '1902|1|1902-05-03|Carlton|Geelong|carlton', which
            # resolves to nothing and refuses a perfectly good override.
            #
            # clubs.slug carries no '|', so the last delimiter is the only unambiguous
            # split point. The decode lives HERE, once, and both statements below read
            # it from the CTE: the refusal check and the write must never be able to
            # disagree about what a key means.
            decoded_overrides = """
                decoded AS (
                    SELECT o.entity_key,
                           o.override_values,
                           strpos(reverse(o.entity_key), '|')                          AS tail,
                           left(o.entity_key,
                                length(o.entity_key) - strpos(reverse(o.entity_key), '|')) AS match_key,
                           right(o.entity_key, strpos(reverse(o.entity_key), '|') - 1) AS club_slug
                      FROM data_overrides o
                     WHERE o.entity_type = 'match_coaches' AND o.is_active = true
                )
            """
            cur.execute("WITH " + decoded_overrides + """
                SELECT d.entity_key,
                       CASE
                           -- No final delimiter at all: the key is not a composite key,
                           -- so there is no club slug to read and nothing to resolve.
                           WHEN d.tail = 0
                               THEN 'entity_key is not <match_key>|<club slug>'
                           WHEN d.club_slug = ''
                               THEN 'entity_key ends in the delimiter and names no club'
                           WHEN NOT EXISTS (SELECT 1 FROM matches m WHERE m.match_key = d.match_key)
                               THEN 'no match carries that match_key'
                           WHEN NOT EXISTS (SELECT 1 FROM clubs cl WHERE cl.slug = d.club_slug)
                               THEN 'no club carries that slug'
                           WHEN NOT jsonb_exists(d.override_values, 'coach_identity')
                                 OR d.override_values->>'coach_identity' IS NULL
                               THEN 'override carries no coach_identity'
                           WHEN NOT EXISTS (SELECT 1 FROM coaches c
                                             WHERE c.afltables_coach_path = d.override_values->>'coach_identity')
                               THEN 'coach_identity resolves to no coach'
                       END AS problem
                  FROM decoded d
            """)
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(match_coaches): refusing to commit, "
                    + str(len(unresolvable)) + " active override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            # Every column of match_coaches is a key or provenance, so there is no
            # absent-vs-explicit-null field here: the one mutable fact is WHICH coach,
            # and it is required above. source_id names manual_admin_edit, which is also
            # what keeps the importer's stale-delete (scoped to the afltables source)
            # from ever removing a human assignment.
            cur.execute("WITH " + decoded_overrides + """
                INSERT INTO match_coaches (match_id, club_id, coach_id, source_id, source_record_id, import_batch_id)
                SELECT m.id, cl.id, c.id,
                       (SELECT id FROM sources WHERE key = 'manual_admin_edit'),
                       d.entity_key,
                       NULL
                  FROM decoded d
                  JOIN matches m ON m.match_key = d.match_key
                  JOIN clubs cl ON cl.slug = d.club_slug
                  JOIN coaches c ON c.afltables_coach_path = d.override_values->>'coach_identity'
                ON CONFLICT (match_id, club_id) DO UPDATE SET
                  coach_id = EXCLUDED.coach_id,
                  source_id = EXCLUDED.source_id,
                  source_record_id = EXCLUDED.source_record_id,
                  import_batch_id = EXCLUDED.import_batch_id
            """)

        elif table == "season_list_members":
            # AFLDB-ISSUE-161 §19. ONE key shape, and it is NATURAL rather than a
            # minted token:
            #
            #   '<club_slug>|<season>|<player identity>'
            #
            #      richmond|2027|afltables:players/D/Dustin_Martin0.html
            #      gold-coast|2027|manual_admin_edit:2f6c...
            #
            # A membership HAS a natural key, so minting one per row would let the
            # same player be recorded twice under two tokens and would make
            # copy-forward non-idempotent. Because the key is natural, re-adding a
            # removed player reactivates the SAME record instead of creating a
            # second one.
            #
            # season_list_members is an import-writable registry table: a promotion
            # rebuilds it and a destructive reload can empty it, so without this
            # branch an admin-authored playing list simply does not exist in the
            # promoted or rebuilt database. This is the only thing that puts it
            # back, and the list is not derivable from anything else -- "listed" is
            # not "played", and no source publishes historical lists.
            #
            # ORDERING IS BINDING: replay_admin_overrides(players) runs FIRST,
            # because a membership names its player by IDENTITY -- an AFL Tables
            # profile path or a manual_admin_edit token -- and that identity has to
            # exist before this can resolve it. It is independent of draft_picks,
            # coaches and match_coaches, and it needs no matches, no fixture and no
            # club_seasons row for the season: a list is administrative intent
            # about a season that may not have been played yet (§9.4).
            #
            # TOMBSTONES. Unlike every other branch in this function, this one acts
            # on INACTIVE overrides too. An inactive membership override is not an
            # absence of a decision -- it is the decision "this player is
            # deliberately NOT on that list", and it outranks every source (§7
            # precedence rule 1). So the replay DELETES any row it finds for a
            # tombstoned key, including one a future importer wrote, and it does so
            # BEFORE the active inserts: a stale row for the same (season, player)
            # at the club the player was moved away from would otherwise collide
            # with the UNIQUE and abort a reload that was about to become correct.
            membership_decoded = """
                raw AS (
                    SELECT o.is_active,
                           o.override_values AS v,
                           regexp_match(o.entity_key, '^([^|]+)\\|([0-9]{4})\\|(.+)$') AS parts,
                           o.entity_key
                      FROM data_overrides o
                     WHERE o.entity_type = 'season_list_members'
                ),
                -- The eligible identities per season, taken from the ONE rule the
                -- writers use (migration 096). LATERAL against a preceding FROM
                -- item, so the set-returning function is never called with an
                -- outer reference. A club renamed between the dump and the replay
                -- therefore resolves to the identity that is era-correct NOW.
                seasons_in_play AS (
                    SELECT DISTINCT (parts)[2]::smallint AS season FROM raw WHERE parts IS NOT NULL
                ),
                eligible AS (
                    SELECT sp.season, e.id, e.organization_id
                      FROM seasons_in_play sp, LATERAL afldb_season_list_clubs(sp.season) e
                ),
                membership AS (
                    SELECT r.entity_key, r.is_active, r.v, r.parts,
                           (r.parts)[2]::smallint AS season,
                           src.id AS source_club_id,
                           el.id AS club_id,
                           (SELECT count(DISTINCT ei.player_id)
                              FROM external_identities ei
                              JOIN sources s ON s.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND s.key = split_part((r.parts)[3], ':', 1)
                               AND ei.external_id = substring((r.parts)[3]
                                                              from position(':' in (r.parts)[3]) + 1)
                           ) AS identity_matches,
                           -- min(), not SELECT DISTINCT: the refusal above has
                           -- already proven there is exactly one, and min() cannot
                           -- raise a cardinality error that would be reported as a
                           -- crash instead of as the refusal it really is.
                           (SELECT min(ei.player_id)
                              FROM external_identities ei
                              JOIN sources s ON s.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND s.key = split_part((r.parts)[3], ':', 1)
                               AND ei.external_id = substring((r.parts)[3]
                                                              from position(':' in (r.parts)[3]) + 1)
                           ) AS player_id
                      FROM raw r
                      LEFT JOIN clubs src ON src.slug = (r.parts)[1]
                      LEFT JOIN eligible el ON el.season = (r.parts)[2]::smallint
                                           AND el.organization_id = src.organization_id
                )
            """

            # Fail closed FIRST, over EVERY override -- active AND inactive -- and
            # before anything is written. An override whose key does not resolve is
            # not skipped: it is a human decision this reload cannot honour, and a
            # reload that silently drops one is worse than a reload that stops.
            # A tombstone that cannot be resolved is just as serious as a membership
            # that cannot: failing to apply it RESURRECTS a player somebody
            # deliberately removed.
            cur.execute("WITH " + membership_decoded + """
                SELECT d.entity_key,
                       CASE
                           WHEN d.parts IS NULL
                               THEN 'entity_key is not <club_slug>|<season>|<player identity>'
                           WHEN d.season NOT BETWEEN 1897 AND 2100
                               THEN 'entity_key names a season outside the supported range'
                           WHEN d.source_club_id IS NULL
                               THEN 'club_slug does not resolve to exactly one club'
                           WHEN d.club_id IS NULL
                               THEN 'no club identity of that organisation is eligible in that season'
                           WHEN d.v->>'origin' IS NULL
                                 OR NOT (d.v->>'origin' = ANY(%(origins)s))
                               THEN 'membership override carries no valid origin'
                           WHEN d.identity_matches <> 1
                               THEN 'player_identity does not resolve to exactly one player'
                       END AS problem
                  FROM membership d
            """, {"origins": list(SEASON_LIST_ORIGINS)})
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(season_list_members): refusing to commit, "
                    + str(len(unresolvable)) + " override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            # 1. Tombstones win, and win first. Any row for an intentionally removed
            #    key goes -- whoever wrote it.
            cur.execute("WITH " + membership_decoded + """
                DELETE FROM season_list_members m
                 USING membership d
                 WHERE d.is_active = false
                   AND m.season = d.season
                   AND m.club_id = d.club_id
                   AND m.player_id = d.player_id
            """)

            # 2. Re-create every membership the reload removed, or that a rebuilt
            #    database never had. Guarded by NOT EXISTS on the (season, club,
            #    player) triple rather than ON CONFLICT: the UNIQUE is on (season,
            #    player), so a row for the SAME player at a DIFFERENT club is not a
            #    conflict to swallow -- it is a contradiction between two durable
            #    records, and it must surface as the error it is instead of being
            #    silently skipped.
            cur.execute("WITH " + membership_decoded + """
                INSERT INTO season_list_members
                      (season, club_id, player_id, source_id, origin, copied_from_season, note)
                SELECT d.season, d.club_id, d.player_id,
                       (SELECT id FROM sources WHERE key = 'manual_admin_edit'),
                       d.v->>'origin',
                       (d.v->>'copied_from_season')::smallint,
                       d.v->>'note'
                  FROM membership d
                 WHERE d.is_active = true
                   AND NOT EXISTS (
                         SELECT 1 FROM season_list_members m
                          WHERE m.season = d.season
                            AND m.club_id = d.club_id
                            AND m.player_id = d.player_id)
            """)

            # 3. The override IS the row for a membership -- there is no
            #    source-owned delta to preserve -- so this is an unconditional
            #    whole-row UPDATE of the three carried fields, not a jsonb_exists
            #    patch. A corrected origin or note replays too.
            cur.execute("WITH " + membership_decoded + """
                UPDATE season_list_members m
                   SET origin = d.v->>'origin',
                       copied_from_season = (d.v->>'copied_from_season')::smallint,
                       note = d.v->>'note',
                       updated_at = now()
                  FROM membership d
                 WHERE d.is_active = true
                   AND m.season = d.season
                   AND m.club_id = d.club_id
                   AND m.player_id = d.player_id
            """)

        elif table == "fixtures":
            # AFLDB-ISSUE-162 §20. ONE key shape, and it is a MINTED TOKEN
            # rather than a natural key:
            #
            #   'manual_admin_edit:<fixture_key>'
            #
            #      manual_admin_edit:3f8c2b1e-....-9d2a
            #
            # That is the OPPOSITE of the season_list_members choice above, and
            # for the opposite reason. A membership HAS a natural key (club,
            # season, player) that no edit can change. Every candidate natural
            # key for a fixture -- the date, the venue, even the round and the
            # club pair -- is a fact an administrator is EXPECTED to correct,
            # so a natural key would change identity on a reschedule, which is
            # exactly what fixture_key exists to prevent. The token is minted
            # once by createFixture() and never edited, and a played-match
            # association never replaces it with a match_key (the operator
            # constraint of 2026-09-11): fixtures carries no match_key and no
            # match_id column, and nothing in this branch renders, copies or
            # compares one.
            #
            # fixtures is an import-writable registry table: a promotion
            # rebuilds it and a destructive reload can empty it, so without
            # this branch an administered schedule simply does not exist in the
            # promoted or rebuilt database. This is the only thing that puts it
            # back, and it is not derivable from anything else -- a fixture is
            # what was SCHEDULED, matches holds what was PLAYED, and no source
            # publishes AFLDB-normalised historical schedules.
            #
            # ORDERING IS NOT BINDING. A fixture names its clubs by SLUG and
            # its venue by SLUG -- both tracked reference data loaded long
            # before any replay -- and it names no player, no match and no
            # draft selection. It therefore depends on no other replay branch
            # and may run anywhere in the loop. It is grouped with 'matches' at
            # the call site only to keep every match-shaped thing together.
            #
            # NO TOMBSTONES. Unlike season_list_members, every fixture override
            # is ACTIVE: the lifecycle lives in the payload's status, because a
            # cancelled or void fixture must be RE-CREATED here, not suppressed.
            # A fixture is never deleted (§16) precisely so that its data_edits
            # rows stay resolvable at the next promotion lineage remap, and a
            # replay that dropped the void rows would break that the moment it
            # ran.
            fixture_decoded = """
                raw AS (
                    SELECT o.entity_key,
                           o.override_values AS v,
                           split_part(o.entity_key, ':', 1) AS namespace,
                           substring(o.entity_key from position(':' in o.entity_key) + 1) AS token
                      FROM data_overrides o
                     WHERE o.entity_type = 'fixtures'
                       AND o.field_group = 'fixture'
                ),
                -- The season is decoded ONCE, guarded, before anything joins on
                -- it: an unparseable season must be reported as the refusal it
                -- is, not crash the replay with a cast error that names no key.
                decoded AS (
                    SELECT r.entity_key, r.v, r.namespace, r.token,
                           CASE WHEN (r.v->>'season') ~ '^[0-9]{4}$'
                                THEN (r.v->>'season')::smallint END AS season,
                           count(*) OVER (PARTITION BY r.token) AS token_count
                      FROM raw r
                ),
                -- The eligible identities per season, taken from the ONE rule
                -- the writers use (migration 096, AFLDB-ISSUE-161). LATERAL
                -- against a preceding FROM item, so the set-returning function
                -- is never called with an outer reference. A club renamed
                -- between the dump and the replay therefore resolves to the
                -- identity that is era-correct NOW.
                seasons_in_play AS (
                    SELECT DISTINCT season FROM decoded WHERE season IS NOT NULL
                ),
                eligible AS (
                    SELECT sp.season, e.id, e.organization_id
                      FROM seasons_in_play sp, LATERAL afldb_season_list_clubs(sp.season) e
                ),
                fixture AS (
                    SELECT d.entity_key, d.v, d.namespace, d.token, d.season, d.token_count,
                           hsrc.id AS home_source_club_id,
                           asrc.id AS away_source_club_id,
                           hel.id  AS home_club_id,
                           ael.id  AS away_club_id,
                           -- Venue is ENRICHMENT, not identity (003:74-75): an
                           -- unresolved slug degrades to the stored name and is
                           -- REPORTED, never fatal. A promotion is not stopped
                           -- by a venue rename.
                           ven.id  AS venue_id,
                           ven.canonical_name AS venue_canonical_name
                      FROM decoded d
                      LEFT JOIN clubs hsrc ON hsrc.slug = d.v->>'home_club_slug'
                      LEFT JOIN clubs asrc ON asrc.slug = d.v->>'away_club_slug'
                      LEFT JOIN eligible hel ON hel.season = d.season
                                            AND hel.organization_id = hsrc.organization_id
                      LEFT JOIN eligible ael ON ael.season = d.season
                                            AND ael.organization_id = asrc.organization_id
                      LEFT JOIN venues ven ON ven.slug = d.v->>'venue_slug'
                )
            """

            # Fail closed FIRST, over EVERY override, and before anything is
            # written. An override whose payload cannot re-create a row is a
            # human decision this reload cannot honour, and a reload that
            # silently drops one is worse than a reload that stops. There is no
            # fuzzy fallback anywhere: no name matching, no date tolerance and
            # no "nearest round".
            cur.execute("WITH " + fixture_decoded + """
                SELECT f.entity_key,
                       CASE
                           WHEN f.namespace <> 'manual_admin_edit' OR length(f.token) = 0
                               THEN 'entity_key is not manual_admin_edit:<token>'
                           WHEN f.token_count > 1
                               THEN 'more than one durable record claims this fixture_key'
                           WHEN f.v->>'fixture_key' IS DISTINCT FROM f.token
                               THEN 'payload fixture_key does not match the entity_key token'
                           WHEN f.season IS NULL OR f.season NOT BETWEEN 1897 AND 2100
                               THEN 'payload names no season in the supported range'
                           WHEN f.v->>'round_type' IS NULL
                                 OR NOT (f.v->>'round_type' = ANY(%(round_types)s))
                               THEN 'payload carries no valid round_type'
                           WHEN COALESCE(f.v->>'round_code', '') = ''
                               THEN 'payload carries no round_code'
                           WHEN f.v->>'round_type' = 'home_and_away'
                                 AND (f.v->>'round_number' IS NULL
                                      OR f.v->>'round_number' !~ '^[0-9]+$'
                                      OR f.v->>'round_code' <> f.v->>'round_number')
                               THEN 'a home-and-away fixture needs a round_number whose text is the round_code'
                           WHEN f.v->>'round_type' <> 'home_and_away'
                                 AND f.v->>'round_number' IS NOT NULL
                               THEN 'a finals fixture carries no round_number'
                           WHEN f.v->>'status' IS NULL
                                 OR NOT (f.v->>'status' = ANY(%(statuses)s))
                               THEN 'payload carries no valid status'
                           WHEN f.v->>'status' <> 'scheduled'
                                 AND COALESCE(f.v->>'status_reason', '') = ''
                               THEN 'a cancelled or void fixture needs a status_reason'
                           WHEN f.v->>'match_date' IS NOT NULL
                                 AND f.v->>'match_date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
                               THEN 'match_date is not YYYY-MM-DD'
                           WHEN f.v->>'match_time' IS NOT NULL AND f.v->>'match_date' IS NULL
                               THEN 'a start time cannot be stored without a date'
                           WHEN f.home_source_club_id IS NULL
                               THEN 'home_club_slug does not resolve to exactly one club'
                           WHEN f.away_source_club_id IS NULL
                               THEN 'away_club_slug does not resolve to exactly one club'
                           WHEN f.home_club_id IS NULL
                               THEN 'no home club identity is eligible in that season'
                           WHEN f.away_club_id IS NULL
                               THEN 'no away club identity is eligible in that season'
                           WHEN f.home_club_id = f.away_club_id
                               THEN 'both club slugs resolve to the same identity'
                       END AS problem
                  FROM fixture f
            """, {
                "round_types": list(FIXTURE_ROUND_TYPES),
                "statuses": list(FIXTURE_STATUSES),
            })
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(fixtures): refusing to commit, "
                    + str(len(unresolvable)) + " override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            # Venue degrades LOUDLY rather than silently: the fixture is still
            # re-created and its name still renders, and the count says how many
            # need a venue mapping in this database.
            cur.execute("WITH " + fixture_decoded + """
                SELECT count(*) FROM fixture f
                 WHERE f.v->>'venue_slug' IS NOT NULL AND f.venue_id IS NULL
            """)
            degraded = cur.fetchone()[0]
            if degraded:
                print("    WARNING: replay_admin_overrides(fixtures): "
                      + f"{degraded:,} fixture(s) name a venue slug this database does not "
                      + "have; kept as an unmapped venue name (venue_id NULL).", flush=True)

            # 1. Re-create every fixture the reload removed, or that a rebuilt
            #    database never had. Guarded by NOT EXISTS on fixture_key rather
            #    than ON CONFLICT so that a contradiction between two durable
            #    records surfaces through the uniqueness constraint as the error
            #    it is, instead of being silently swallowed.
            cur.execute("WITH " + fixture_decoded + """
                INSERT INTO fixtures
                      (fixture_key, season, round_code, round_number, round_type,
                       match_date, match_time, venue_id, venue_raw,
                       home_club_id, away_club_id, status, status_reason, notes,
                       source_id, source_record_id)
                SELECT f.token, f.season, f.v->>'round_code',
                       (f.v->>'round_number')::smallint,
                       (f.v->>'round_type')::round_type,
                       (f.v->>'match_date')::date,
                       f.v->>'match_time',
                       f.venue_id,
                       CASE WHEN f.venue_id IS NOT NULL THEN f.venue_canonical_name
                            ELSE f.v->>'venue_raw' END,
                       f.home_club_id, f.away_club_id,
                       f.v->>'status', f.v->>'status_reason', f.v->>'notes',
                       (SELECT id FROM sources WHERE key = 'manual_admin_edit'),
                       f.token
                  FROM fixture f
                 WHERE NOT EXISTS (
                         SELECT 1 FROM fixtures x WHERE x.fixture_key = f.token)
            """)

            # 2. The override IS the row for a fixture -- there is no
            #    source-owned delta to preserve -- so this is an unconditional
            #    whole-row UPDATE, not a jsonb_exists patch. It makes the replay
            #    idempotent, and it is what carries a reschedule, a venue
            #    change, a round correction, a club correction, a cancellation
            #    and a voiding across a rebuild. fixture_key is never in the SET
            #    list: the identity is the one thing a replay may not move.
            cur.execute("WITH " + fixture_decoded + """
                UPDATE fixtures x
                   SET season = f.season,
                       round_code = f.v->>'round_code',
                       round_number = (f.v->>'round_number')::smallint,
                       round_type = (f.v->>'round_type')::round_type,
                       match_date = (f.v->>'match_date')::date,
                       match_time = f.v->>'match_time',
                       venue_id = f.venue_id,
                       venue_raw = CASE WHEN f.venue_id IS NOT NULL THEN f.venue_canonical_name
                                        ELSE f.v->>'venue_raw' END,
                       home_club_id = f.home_club_id,
                       away_club_id = f.away_club_id,
                       status = f.v->>'status',
                       status_reason = f.v->>'status_reason',
                       notes = f.v->>'notes',
                       updated_at = now()
                  FROM fixture f
                 WHERE x.fixture_key = f.token
            """)

        elif table == "club_leadership":
            # AFLDB-ISSUE-163 §19. ONE key shape, and it is a MINTED TOKEN, the
            # AFLDB-ISSUE-162 choice for the AFLDB-ISSUE-162 reason:
            #
            #   'manual_admin_edit:<appointment_key>'
            #
            # A season_list_members key is natural (club, season, player)
            # because a membership has no history and no edit can move it. An
            # appointment has both: the same (club, season, player, role) tuple
            # RECURS when a player is re-appointed later in the same season --
            # genuinely a second appointment -- and every other candidate
            # component (the dates, the status, the reason, the note) is a fact
            # an administrator is expected to correct. The token is minted once
            # by appointLeader()/replaceLeader() and never edited.
            #
            # club_leadership is an import-writable registry table: a promotion
            # rebuilds it and a destructive reload can empty it, so without this
            # branch every administered captain and vice-captain simply does not
            # exist in the promoted or rebuilt database. This is the only thing
            # that puts them back, and they are not derivable from anything
            # else: captaincies is a curated Wikipedia import that stops at
            # 2026, and no source publishes AFLDB-normalised leadership.
            #
            # ORDERING IS BINDING AFTER players, and after nothing else. An
            # appointment names its player by IDENTITY -- an AFL Tables profile
            # path or a manual_admin_edit token -- so replay_admin_overrides
            # (players) must have run. It names its club by SLUG (tracked
            # reference data) and names no match, no fixture and no draft
            # selection. It is grouped after season_list_members at the call
            # site for reading order only; it does NOT depend on that branch,
            # and there is therefore no ordering cycle between the two.
            #
            # MEMBERSHIP IS DELIBERATELY NOT RE-CHECKED (§9, D-5). Holding the
            # club's season-list place is a precondition of MAKING an
            # appointment, enforced in the writer's transaction under FOR KEY
            # SHARE. It is not a property of a RECORDED one: a player may later
            # be removed from the list or transferred, and the appointment
            # remains the true record that they held the office. A replay that
            # re-checked membership would silently destroy valid leadership
            # history on any database where a list was corrected afterwards --
            # and would make AFLDB-ISSUE-161's removal destructive, which its
            # contract forbids. Nothing in this branch reads
            # season_list_members.
            #
            # NO TOMBSTONES, and NO DELETE. Every leadership override is ACTIVE:
            # the lifecycle lives in the payload's status, because an ENDED or
            # VOID appointment must be RE-CREATED here, not suppressed. A row is
            # never deleted (§12) precisely so its data_edits rows stay
            # resolvable at the next promotion lineage remap, and a replay that
            # dropped the void rows would break that the moment it ran.
            leadership_decoded = """
                raw AS (
                    SELECT o.entity_key,
                           o.override_values AS v,
                           split_part(o.entity_key, ':', 1) AS namespace,
                           substring(o.entity_key from position(':' in o.entity_key) + 1) AS token
                      FROM data_overrides o
                     WHERE o.entity_type = 'club_leadership'
                       AND o.field_group = 'appointment'
                ),
                -- The season is decoded ONCE, guarded, before anything joins on
                -- it: an unparseable season must be reported as the refusal it
                -- is, not crash the replay with a cast error that names no key.
                decoded AS (
                    SELECT r.entity_key, r.v, r.namespace, r.token,
                           CASE WHEN (r.v->>'season') ~ '^[0-9]{4}$'
                                THEN (r.v->>'season')::smallint END AS season,
                           r.v->>'player_identity' AS identity,
                           count(*) OVER (PARTITION BY r.token) AS token_count
                      FROM raw r
                ),
                -- The eligible identities per season, taken from the ONE rule
                -- the writers use (migration 096, AFLDB-ISSUE-161). LATERAL
                -- against a preceding FROM item, so the set-returning function
                -- is never called with an outer reference. A club renamed
                -- between the dump and the replay therefore resolves to the
                -- identity that is era-correct NOW.
                seasons_in_play AS (
                    SELECT DISTINCT season FROM decoded WHERE season IS NOT NULL
                ),
                eligible AS (
                    SELECT sp.season, e.id, e.organization_id
                      FROM seasons_in_play sp, LATERAL afldb_season_list_clubs(sp.season) e
                ),
                appointment AS (
                    SELECT d.entity_key, d.v, d.namespace, d.token, d.season, d.token_count,
                           d.identity,
                           src.id AS source_club_id,
                           el.id AS club_id,
                           (SELECT count(DISTINCT ei.player_id)
                              FROM external_identities ei
                              JOIN sources s ON s.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND s.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS identity_matches,
                           -- min(), not SELECT DISTINCT: the refusal below has
                           -- already proven there is exactly one, and min()
                           -- cannot raise a cardinality error that would be
                           -- reported as a crash instead of as the refusal it
                           -- really is.
                           (SELECT min(ei.player_id)
                              FROM external_identities ei
                              JOIN sources s ON s.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND s.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS player_id
                      FROM decoded d
                      LEFT JOIN clubs src ON src.slug = d.v->>'club_slug'
                      LEFT JOIN eligible el ON el.season = d.season
                                           AND el.organization_id = src.organization_id
                )
            """

            # Fail closed FIRST, over EVERY override, and before anything is
            # written. An override whose payload cannot re-create a row is a
            # human decision this reload cannot honour, and a reload that
            # silently drops one is worse than a reload that stops. There is no
            # fuzzy fallback anywhere: an identity that resolves to zero players
            # or to more than one is a REFUSAL, never an attachment to the
            # closest or the first, and no display name is read at all.
            cur.execute("WITH " + leadership_decoded + """
                SELECT a.entity_key,
                       CASE
                           WHEN a.namespace <> 'manual_admin_edit' OR length(a.token) = 0
                               THEN 'entity_key is not manual_admin_edit:<token>'
                           WHEN a.token_count > 1
                               THEN 'more than one durable record claims this appointment_key'
                           WHEN a.v->>'appointment_key' IS DISTINCT FROM a.token
                               THEN 'payload appointment_key does not match the entity_key token'
                           WHEN a.season IS NULL OR a.season NOT BETWEEN 1897 AND 2100
                               THEN 'payload names no season in the supported range'
                           WHEN a.v->>'role' IS NULL
                                 OR NOT (a.v->>'role' = ANY(%(roles)s))
                               THEN 'payload carries no valid role'
                           WHEN a.v->>'status' IS NULL
                                 OR NOT (a.v->>'status' = ANY(%(statuses)s))
                               THEN 'payload carries no valid status'
                           WHEN a.v->>'status' = 'void'
                                 AND COALESCE(a.v->>'status_reason', '') = ''
                               THEN 'a void appointment needs a status_reason'
                           WHEN a.v->>'started_on' IS NOT NULL
                                 AND a.v->>'started_on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
                               THEN 'started_on is not YYYY-MM-DD'
                           WHEN a.v->>'ended_on' IS NOT NULL
                                 AND a.v->>'ended_on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
                               THEN 'ended_on is not YYYY-MM-DD'
                           WHEN a.v->>'started_on' IS NOT NULL AND a.v->>'ended_on' IS NOT NULL
                                 AND a.v->>'ended_on' < a.v->>'started_on'
                               THEN 'the appointment ends before it starts'
                           WHEN a.v->>'status' = 'active' AND a.v->>'ended_on' IS NOT NULL
                               THEN 'an active appointment cannot carry an end date'
                           WHEN a.source_club_id IS NULL
                               THEN 'club_slug does not resolve to exactly one club'
                           WHEN a.club_id IS NULL
                               THEN 'no club identity of that organisation is eligible in that season'
                           WHEN a.identity IS NULL OR length(a.identity) = 0
                               THEN 'payload carries no player_identity'
                           WHEN a.identity_matches <> 1
                               THEN 'player_identity does not resolve to exactly one player'
                       END AS problem
                  FROM appointment a
            """, {
                "roles": list(LEADERSHIP_ROLES),
                "statuses": list(LEADERSHIP_STATUSES),
            })
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(club_leadership): refusing to commit, "
                    + str(len(unresolvable)) + " override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            # 1. Re-create every appointment the reload removed, or that a
            #    rebuilt database never had -- ACTIVE, ENDED AND VOID alike.
            #    Guarded by NOT EXISTS on appointment_key rather than ON
            #    CONFLICT so that a contradiction between two durable records --
            #    two active payloads naming one player in one season -- surfaces
            #    through ux_club_leadership_active_player as the error it is,
            #    instead of being silently swallowed.
            cur.execute("WITH " + leadership_decoded + """
                INSERT INTO club_leadership
                      (appointment_key, season, club_id, player_id, role, status,
                       status_reason, started_on, ended_on, note,
                       source_id, source_record_id)
                SELECT a.token, a.season, a.club_id, a.player_id,
                       a.v->>'role', a.v->>'status', a.v->>'status_reason',
                       (a.v->>'started_on')::date, (a.v->>'ended_on')::date,
                       a.v->>'note',
                       (SELECT id FROM sources WHERE key = 'manual_admin_edit'),
                       a.token
                  FROM appointment a
                 WHERE NOT EXISTS (
                         SELECT 1 FROM club_leadership x WHERE x.appointment_key = a.token)
            """)

            # 2. The override IS the row for an appointment -- there is no
            #    source-owned delta to preserve -- so this is an unconditional
            #    whole-row UPDATE, not a jsonb_exists patch. It makes the replay
            #    idempotent, and it is what carries a date correction, an end, a
            #    reinstatement and a voiding across a rebuild.
            #    appointment_key is never in the SET list: the identity is the
            #    one thing a replay may not move.
            cur.execute("WITH " + leadership_decoded + """
                UPDATE club_leadership x
                   SET season = a.season,
                       club_id = a.club_id,
                       player_id = a.player_id,
                       role = a.v->>'role',
                       status = a.v->>'status',
                       status_reason = a.v->>'status_reason',
                       started_on = (a.v->>'started_on')::date,
                       ended_on = (a.v->>'ended_on')::date,
                       note = a.v->>'note',
                       updated_at = now()
                  FROM appointment a
                 WHERE x.appointment_key = a.token
            """)

        elif table == "award_winners":
            # AFLDB-ISSUE-165 §6.2. THREE field groups over ONE key shape:
            #
            #   '<sources.key>:<source_record_id>'
            #
            # award_winners_source_uq UNIQUE NULLS NOT DISTINCT (source_id,
            # source_record_id) (migration 042) makes that pair the row's
            # identity, and it is written with the source KEY rather than the
            # per-database sources.id so it denotes the same row on every
            # database. A manual row's record id is the minted
            # 'award_winner:<uuid>' createAwardWinner() writes, which can never
            # collide with a source's own record id by construction.
            #
            # A row with NO durable key -- source_id or source_record_id NULL
            # -- cannot be named here at all. src/db/queries/admin-awards.ts
            # refuses to correct or void one for exactly that reason, so the
            # refusal is stated twice: once where the decision is made, and
            # once here where it would otherwise be silently unreplayable.
            #
            # The three groups do NOT replay alike, and the difference is the
            # whole point (D-9): a lifecycle decision outlives its row, a
            # correction and a manual record do not.
            awards_decoded = """
                raw AS (
                    SELECT o.entity_key, o.field_group, o.override_values AS v,
                           split_part(o.entity_key, ':', 1) AS namespace,
                           substring(o.entity_key from position(':' in o.entity_key) + 1)
                               AS record_id
                      FROM data_overrides o
                     WHERE o.entity_type = 'award_winners'
                       AND o.is_active = true
                ),
                decoded AS (
                    SELECT r.entity_key, r.field_group, r.v, r.namespace, r.record_id,
                           s.id AS source_id,
                           r.v->>'player_identity' AS identity
                      FROM raw r
                      LEFT JOIN sources s ON s.key = r.namespace
                ),
                winner AS (
                    SELECT d.entity_key, d.field_group, d.v, d.namespace, d.record_id,
                           d.source_id, d.identity,
                           w.id AS winner_id,
                           (SELECT a.id FROM awards a WHERE a.slug = d.v->>'award_slug')
                               AS award_id,
                           (SELECT c.id FROM clubs c WHERE c.slug = d.v->>'club_slug')
                               AS club_id,
                           -- Exactly one player or none: no fuzzy fallback, no
                           -- display-name lookup, and min() rather than
                           -- DISTINCT so an ambiguous identity is reported as
                           -- the refusal it is instead of crashing with a
                           -- cardinality error that names no key.
                           (SELECT count(DISTINCT ei.player_id)
                              FROM external_identities ei
                              JOIN sources ps ON ps.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND d.identity IS NOT NULL
                               AND ps.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS identity_matches,
                           (SELECT min(ei.player_id)
                              FROM external_identities ei
                              JOIN sources ps ON ps.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND d.identity IS NOT NULL
                               AND ps.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS player_id
                      FROM decoded d
                      LEFT JOIN award_winners w
                        ON w.source_id = d.source_id
                       AND w.source_record_id = d.record_id
                )
            """

            # Fail closed FIRST, over every override, before anything is
            # written. The one deliberate exception is a LIFECYCLE override
            # whose row is absent: D-9 warns and retains it rather than
            # refusing, because a source that stopped carrying a row is not
            # evidence that voiding it was wrong.
            cur.execute("WITH " + awards_decoded + """
                SELECT w.entity_key,
                       CASE
                           WHEN position(':' in w.entity_key) = 0
                                 OR length(w.namespace) = 0 OR length(w.record_id) = 0
                               THEN 'entity_key is not <source key>:<source_record_id>'
                           WHEN w.source_id IS NULL
                               THEN 'entity_key names no source in this database'
                           WHEN NOT (w.field_group = ANY(%(groups)s))
                               THEN 'unknown field_group'
                           WHEN w.field_group <> 'correction'
                                 AND (w.v->>'status' IS NULL
                                      OR NOT (w.v->>'status' = ANY(%(statuses)s)))
                               THEN 'payload carries no valid status'
                           WHEN w.field_group <> 'correction'
                                 AND w.v->>'status' = 'void'
                                 AND COALESCE(w.v->>'status_reason', '') = ''
                               THEN 'a void row needs a status_reason'
                           WHEN w.field_group = 'correction' AND w.winner_id IS NULL
                               THEN 'correction target row does not exist'
                           WHEN w.field_group = 'record' AND w.v->>'award_slug' IS NULL
                               THEN 'record override carries no award_slug'
                           WHEN w.field_group = 'record' AND w.award_id IS NULL
                               THEN 'award_slug does not resolve to an award'
                           WHEN w.field_group = 'record'
                                 AND COALESCE(w.v->>'season', '') !~ '^[0-9]{4}$'
                               THEN 'record override carries no season'
                           WHEN w.field_group = 'record'
                                 AND COALESCE(w.v->>'player_name_raw', '') = ''
                               THEN 'record override carries no player_name_raw'
                           WHEN w.field_group = 'record' AND w.identity IS NOT NULL
                                 AND w.identity_matches <> 1
                               THEN 'player_identity does not resolve to exactly one player'
                           WHEN w.field_group = 'record' AND w.v->>'club_slug' IS NOT NULL
                                 AND w.club_id IS NULL
                               THEN 'club_slug does not resolve to a club'
                       END AS problem
                  FROM winner w
            """, {
                "groups": list(HONOUR_FIELD_GROUPS),
                "statuses": list(HONOUR_LIFECYCLE_STATUSES),
            })
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(award_winners): refusing to commit, "
                    + str(len(unresolvable)) + " override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            cur.execute("WITH " + awards_decoded + """
                SELECT w.entity_key FROM winner w
                 WHERE w.field_group = 'lifecycle' AND w.winner_id IS NULL
                 ORDER BY w.entity_key
            """)
            _warn_retained_lifecycle("award_winners", [row[0] for row in cur.fetchall()])

            # 1. Re-create every manual row a destructive rebuild removed.
            #    player_id and link_status_value are set HERE and nowhere else:
            #    the linkage of an award row belongs to /admin/player-links,
            #    not to this issue, so a replay must not undo a link decision
            #    made after the row was created (AFLDB-ISSUE-165 §5.1).
            cur.execute("WITH " + awards_decoded + """
                INSERT INTO award_winners
                      (award_id, season, player_id, player_name_raw, link_status_value,
                       candidate_count, club_id, club_name_raw, votes, position,
                       is_captain, is_vice_captain, note, sort_order,
                       status, status_reason, source_id, source_record_id)
                SELECT w.award_id, (w.v->>'season')::smallint, w.player_id,
                       w.v->>'player_name_raw',
                       (CASE WHEN w.player_id IS NOT NULL THEN 'resolved'
                             ELSE 'unmatched' END)::link_status,
                       COALESCE((w.v->>'candidate_count')::smallint, 0),
                       w.club_id, w.v->>'club_name_raw',
                       (w.v->>'votes')::numeric, w.v->>'position',
                       COALESCE((w.v->>'is_captain')::boolean, false),
                       COALESCE((w.v->>'is_vice_captain')::boolean, false),
                       w.v->>'note', (w.v->>'sort_order')::smallint,
                       w.v->>'status', w.v->>'status_reason',
                       w.source_id, w.record_id
                  FROM winner w
                 WHERE w.field_group = 'record' AND w.winner_id IS NULL
            """)

            # 2. Restore a manual row's whole payload. The override IS the row
            #    for a manual creation, so this is unconditional rather than a
            #    jsonb_exists patch -- which is also what makes the replay
            #    idempotent. source_id and source_record_id are never in the
            #    SET list: the identity is the one thing a replay may not move.
            cur.execute("WITH " + awards_decoded + """
                UPDATE award_winners x
                   SET award_id = w.award_id,
                       season = (w.v->>'season')::smallint,
                       player_name_raw = w.v->>'player_name_raw',
                       candidate_count = COALESCE((w.v->>'candidate_count')::smallint, 0),
                       club_id = w.club_id,
                       club_name_raw = w.v->>'club_name_raw',
                       votes = (w.v->>'votes')::numeric,
                       position = w.v->>'position',
                       is_captain = COALESCE((w.v->>'is_captain')::boolean, false),
                       is_vice_captain = COALESCE((w.v->>'is_vice_captain')::boolean, false),
                       note = w.v->>'note',
                       sort_order = (w.v->>'sort_order')::smallint,
                       status = w.v->>'status',
                       status_reason = w.v->>'status_reason',
                       updated_at = now()
                  FROM winner w
                 WHERE w.field_group = 'record'
                   AND x.source_id = w.source_id
                   AND x.source_record_id = w.record_id
            """)

            # 3. The correction DELTA over a source-owned row. Key presence is
            #    the semantics -- the migration-086 discipline: an ABSENT key
            #    leaves whatever the source just loaded, an explicit JSON null
            #    CLEARS the column. award_id, season, the recipient identity
            #    and the provenance columns are absent by construction: each of
            #    them changes WHAT the row asserts, so a wrong one is a void
            #    plus a replacement, never a quiet rewrite (R-1).
            cur.execute("WITH " + awards_decoded + """
                UPDATE award_winners x
                   SET votes = CASE WHEN jsonb_exists(w.v, 'votes')
                                    THEN (w.v->>'votes')::numeric ELSE x.votes END,
                       position = CASE WHEN jsonb_exists(w.v, 'position')
                                       THEN w.v->>'position' ELSE x.position END,
                       is_captain = CASE WHEN jsonb_exists(w.v, 'is_captain')
                                         THEN (w.v->>'is_captain')::boolean
                                         ELSE x.is_captain END,
                       is_vice_captain = CASE WHEN jsonb_exists(w.v, 'is_vice_captain')
                                              THEN (w.v->>'is_vice_captain')::boolean
                                              ELSE x.is_vice_captain END,
                       note = CASE WHEN jsonb_exists(w.v, 'note')
                                   THEN w.v->>'note' ELSE x.note END,
                       sort_order = CASE WHEN jsonb_exists(w.v, 'sort_order')
                                         THEN (w.v->>'sort_order')::smallint
                                         ELSE x.sort_order END,
                       candidate_count = CASE WHEN jsonb_exists(w.v, 'candidate_count')
                                              THEN COALESCE((w.v->>'candidate_count')::smallint, 0)
                                              ELSE x.candidate_count END,
                       -- The club moves as ONE fact or not at all: a club id
                       -- without its raw name, or the reverse, is half a
                       -- correction. The decision is stored as the SLUG,
                       -- because ids are renumbered by a rebuild and a
                       -- promotion and slugs are tracked reference data.
                       club_id = CASE WHEN jsonb_exists(w.v, 'club_slug')
                                      THEN w.club_id ELSE x.club_id END,
                       club_name_raw = CASE WHEN jsonb_exists(w.v, 'club_slug')
                                            THEN w.v->>'club_name_raw' ELSE x.club_name_raw END,
                       updated_at = now()
                  FROM winner w
                 WHERE w.field_group = 'correction'
                   AND x.source_id = w.source_id
                   AND x.source_record_id = w.record_id
            """)

            # 4. The lifecycle decision, applied LAST so it wins over both of
            #    the above, and unconditionally: status and status_reason are
            #    the whole content of the group.
            cur.execute("WITH " + awards_decoded + """
                UPDATE award_winners x
                   SET status = w.v->>'status',
                       status_reason = w.v->>'status_reason',
                       updated_at = now()
                  FROM winner w
                 WHERE w.field_group = 'lifecycle'
                   AND x.source_id = w.source_id
                   AND x.source_record_id = w.record_id
            """)

        elif table == "hall_of_fame":
            # AFLDB-ISSUE-165 §6.2. hall_of_fame has NO source_record_id
            # column at all, so migration 042's natural key carries the
            # identity and the durable key is
            #
            #   '<sources.key>:<name>|<inducted_year>'
            #
            # The LAST '|' separates the two halves: an induction year never
            # contains one, and src/db/queries/admin-awards.ts refuses a name
            # that does. An empty year half means NULL -- 45 of the 343
            # inductees genuinely carry no induction year, and NULLS NOT
            # DISTINCT is what keeps them inside the key rather than exempt
            # from it.
            #
            # removed_year is ORDINARY CORRECTABLE METADATA here and appears
            # in the correction group like category or state. It is NOT
            # lifecycle: a person inducted and later formally removed from the
            # Hall of Fame is a true historical fact about a valid row, and
            # 'void' says the row should never have existed. Conflating them
            # would destroy the only record of which one happened.
            hof_decoded = """
                raw AS (
                    SELECT o.entity_key, o.field_group, o.override_values AS v,
                           split_part(o.entity_key, ':', 1) AS namespace,
                           substring(o.entity_key from position(':' in o.entity_key) + 1)
                               AS natural_key
                      FROM data_overrides o
                     WHERE o.entity_type = 'hall_of_fame'
                       AND o.is_active = true
                ),
                decoded AS (
                    SELECT r.entity_key, r.field_group, r.v, r.namespace, r.natural_key,
                           s.id AS source_id,
                           CASE WHEN position('|' in r.natural_key) = 0 THEN NULL
                                ELSE left(r.natural_key,
                                          length(r.natural_key)
                                          - position('|' in reverse(r.natural_key)))
                           END AS hof_name,
                           CASE WHEN position('|' in r.natural_key) = 0 THEN NULL
                                ELSE right(r.natural_key,
                                           position('|' in reverse(r.natural_key)) - 1)
                           END AS year_text,
                           r.v->>'player_identity' AS identity
                      FROM raw r
                      LEFT JOIN sources s ON s.key = r.namespace
                ),
                inductee AS (
                    SELECT d.entity_key, d.field_group, d.v, d.namespace, d.natural_key,
                           d.source_id, d.hof_name, d.year_text, d.identity,
                           CASE WHEN d.year_text ~ '^[0-9]{4}$'
                                THEN d.year_text::smallint END AS inducted_year,
                           (SELECT count(*)
                              FROM hall_of_fame h
                             WHERE h.source_id = d.source_id
                               AND h.name = d.hof_name
                               AND h.inducted_year IS NOT DISTINCT FROM
                                   (CASE WHEN d.year_text ~ '^[0-9]{4}$'
                                         THEN d.year_text::smallint END)
                           ) AS row_matches,
                           (SELECT min(h.id)
                              FROM hall_of_fame h
                             WHERE h.source_id = d.source_id
                               AND h.name = d.hof_name
                               AND h.inducted_year IS NOT DISTINCT FROM
                                   (CASE WHEN d.year_text ~ '^[0-9]{4}$'
                                         THEN d.year_text::smallint END)
                           ) AS hof_id,
                           (SELECT count(DISTINCT ei.player_id)
                              FROM external_identities ei
                              JOIN sources ps ON ps.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND d.identity IS NOT NULL
                               AND ps.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS identity_matches,
                           (SELECT min(ei.player_id)
                              FROM external_identities ei
                              JOIN sources ps ON ps.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND d.identity IS NOT NULL
                               AND ps.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS player_id
                      FROM decoded d
                )
            """

            cur.execute("WITH " + hof_decoded + """
                SELECT h.entity_key,
                       CASE
                           WHEN position(':' in h.entity_key) = 0 OR length(h.namespace) = 0
                               THEN 'entity_key is not <source key>:<name>|<inducted_year>'
                           WHEN h.source_id IS NULL
                               THEN 'entity_key names no source in this database'
                           WHEN h.hof_name IS NULL OR length(h.hof_name) = 0
                               THEN 'entity_key carries no inductee name'
                           WHEN h.year_text <> '' AND h.inducted_year IS NULL
                               THEN 'entity_key carries an induction year that is not four digits'
                           WHEN NOT (h.field_group = ANY(%(groups)s))
                               THEN 'unknown field_group'
                           WHEN h.field_group <> 'correction'
                                 AND (h.v->>'status' IS NULL
                                      OR NOT (h.v->>'status' = ANY(%(statuses)s)))
                               THEN 'payload carries no valid status'
                           WHEN h.field_group <> 'correction'
                                 AND h.v->>'status' = 'void'
                                 AND COALESCE(h.v->>'status_reason', '') = ''
                               THEN 'a void row needs a status_reason'
                           WHEN h.row_matches > 1
                               THEN 'more than one row of that source holds this name and year'
                           WHEN h.field_group = 'correction' AND h.hof_id IS NULL
                               THEN 'correction target row does not exist'
                           WHEN h.field_group = 'record' AND h.identity IS NOT NULL
                                 AND h.identity_matches <> 1
                               THEN 'player_identity does not resolve to exactly one player'
                       END AS problem
                  FROM inductee h
            """, {
                "groups": list(HONOUR_FIELD_GROUPS),
                "statuses": list(HONOUR_LIFECYCLE_STATUSES),
            })
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(hall_of_fame): refusing to commit, "
                    + str(len(unresolvable)) + " override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            cur.execute("WITH " + hof_decoded + """
                SELECT h.entity_key FROM inductee h
                 WHERE h.field_group = 'lifecycle' AND h.hof_id IS NULL
                 ORDER BY h.entity_key
            """)
            _warn_retained_lifecycle("hall_of_fame", [row[0] for row in cur.fetchall()])

            # 1. Re-create the manual rows a destructive rebuild removed. name
            #    and inducted_year come from the KEY, never from the payload:
            #    the key is what binds the decision to a row, so a payload
            #    cannot move one.
            cur.execute("WITH " + hof_decoded + """
                INSERT INTO hall_of_fame
                      (name, player_id, link_status_value, category, inducted_year,
                       is_legend, legend_year, club_name_raw, state, playing_career,
                       removed_year, notes, status, status_reason, source_id)
                SELECT h.hof_name, h.player_id,
                       (CASE WHEN h.player_id IS NOT NULL THEN 'resolved'
                             ELSE 'unmatched' END)::link_status,
                       h.v->>'category', h.inducted_year,
                       COALESCE((h.v->>'is_legend')::boolean, false),
                       (h.v->>'legend_year')::smallint, h.v->>'club_name_raw',
                       h.v->>'state', h.v->>'playing_career',
                       (h.v->>'removed_year')::smallint, h.v->>'notes',
                       h.v->>'status', h.v->>'status_reason', h.source_id
                  FROM inductee h
                 WHERE h.field_group = 'record' AND h.hof_id IS NULL
            """)

            # 2. Restore a manual row's whole payload.
            cur.execute("WITH " + hof_decoded + """
                UPDATE hall_of_fame x
                   SET category = h.v->>'category',
                       is_legend = COALESCE((h.v->>'is_legend')::boolean, false),
                       legend_year = (h.v->>'legend_year')::smallint,
                       club_name_raw = h.v->>'club_name_raw',
                       state = h.v->>'state',
                       playing_career = h.v->>'playing_career',
                       removed_year = (h.v->>'removed_year')::smallint,
                       notes = h.v->>'notes',
                       status = h.v->>'status',
                       status_reason = h.v->>'status_reason',
                       updated_at = now()
                  FROM inductee h
                 WHERE h.field_group = 'record' AND x.id = h.hof_id
            """)

            # 3. The correction DELTA over a source-owned row. name and
            #    inducted_year are absent by construction: both are
            #    identity-bearing under migration 042's key, so a wrong one is
            #    a void plus a replacement.
            cur.execute("WITH " + hof_decoded + """
                UPDATE hall_of_fame x
                   SET category = CASE WHEN jsonb_exists(h.v, 'category')
                                       THEN h.v->>'category' ELSE x.category END,
                       is_legend = CASE WHEN jsonb_exists(h.v, 'is_legend')
                                        THEN COALESCE((h.v->>'is_legend')::boolean, false)
                                        ELSE x.is_legend END,
                       legend_year = CASE WHEN jsonb_exists(h.v, 'legend_year')
                                          THEN (h.v->>'legend_year')::smallint
                                          ELSE x.legend_year END,
                       club_name_raw = CASE WHEN jsonb_exists(h.v, 'club_name_raw')
                                            THEN h.v->>'club_name_raw' ELSE x.club_name_raw END,
                       state = CASE WHEN jsonb_exists(h.v, 'state')
                                    THEN h.v->>'state' ELSE x.state END,
                       playing_career = CASE WHEN jsonb_exists(h.v, 'playing_career')
                                             THEN h.v->>'playing_career'
                                             ELSE x.playing_career END,
                       -- A genuine historical fact about the Hall of Fame,
                       -- corrected like any other field. Never lifecycle.
                       removed_year = CASE WHEN jsonb_exists(h.v, 'removed_year')
                                           THEN (h.v->>'removed_year')::smallint
                                           ELSE x.removed_year END,
                       notes = CASE WHEN jsonb_exists(h.v, 'notes')
                                    THEN h.v->>'notes' ELSE x.notes END,
                       updated_at = now()
                  FROM inductee h
                 WHERE h.field_group = 'correction' AND x.id = h.hof_id
            """)

            # 4. The lifecycle decision, last and unconditional.
            cur.execute("WITH " + hof_decoded + """
                UPDATE hall_of_fame x
                   SET status = h.v->>'status',
                       status_reason = h.v->>'status_reason',
                       updated_at = now()
                  FROM inductee h
                 WHERE h.field_group = 'lifecycle' AND x.id = h.hof_id
            """)

        elif table == "honour_team_members":
            # AFLDB-ISSUE-165 §6.2. Migration 059 gave this table TWO identity
            # axes -- a linked row is keyed by (team_name, player_id), an
            # unlinked one by (team_name, player_name_raw) -- because a name is
            # not an identity (AFLDB-ISSUE-025). The durable key carries the
            # same distinction:
            #
            #   '<sources.key>:<team_name>|<player identity>'
            #
            # where <player identity> is 'afltables:players/...' or
            # 'manual_admin_edit:<token>' for a LINKED row and
            # 'name:<player_name_raw>' for an unlinked one. The FIRST '|'
            # separates the halves: a team name never contains one, and
            # src/db/queries/admin-awards.ts refuses one that does.
            #
            # A 'name:' key matches on the raw name WITHOUT requiring the row
            # to still be unlinked. That is deliberate: linking a row is
            # /admin/player-links' business and happens after the override was
            # written, and a replay that insisted on the original link state
            # would fail closed on an ordinary, correct administrative action.
            # Ambiguity is still refused -- migration 059 permits a linked and
            # an unlinked row to share a display name in one team, so a 'name:'
            # key that matches two rows is reported, never guessed at.
            honour_decoded = """
                raw AS (
                    SELECT o.entity_key, o.field_group, o.override_values AS v,
                           split_part(o.entity_key, ':', 1) AS namespace,
                           substring(o.entity_key from position(':' in o.entity_key) + 1)
                               AS natural_key
                      FROM data_overrides o
                     WHERE o.entity_type = 'honour_team_members'
                       AND o.is_active = true
                ),
                decoded AS (
                    SELECT r.entity_key, r.field_group, r.v, r.namespace, r.natural_key,
                           s.id AS source_id,
                           CASE WHEN position('|' in r.natural_key) = 0 THEN NULL
                                ELSE left(r.natural_key, position('|' in r.natural_key) - 1)
                           END AS team_name,
                           CASE WHEN position('|' in r.natural_key) = 0 THEN NULL
                                ELSE substring(r.natural_key
                                               from position('|' in r.natural_key) + 1)
                           END AS identity
                      FROM raw r
                      LEFT JOIN sources s ON s.key = r.namespace
                ),
                subject AS (
                    SELECT d.entity_key, d.field_group, d.v, d.namespace, d.natural_key,
                           d.source_id, d.team_name, d.identity,
                           split_part(d.identity, ':', 1) = 'name' AS by_name,
                           CASE WHEN split_part(d.identity, ':', 1) = 'name'
                                THEN substring(d.identity from position(':' in d.identity) + 1)
                           END AS raw_name,
                           (SELECT count(DISTINCT ei.player_id)
                              FROM external_identities ei
                              JOIN sources ps ON ps.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND d.identity IS NOT NULL
                               AND split_part(d.identity, ':', 1) <> 'name'
                               AND ps.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS identity_matches,
                           (SELECT min(ei.player_id)
                              FROM external_identities ei
                              JOIN sources ps ON ps.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND d.identity IS NOT NULL
                               AND split_part(d.identity, ':', 1) <> 'name'
                               AND ps.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS player_id
                      FROM decoded d
                ),
                member AS (
                    SELECT sj.*,
                           (SELECT count(*)
                              FROM honour_team_members m
                             WHERE m.source_id = sj.source_id
                               AND m.team_name = sj.team_name
                               AND ((sj.by_name AND m.player_name_raw = sj.raw_name)
                                    OR (NOT sj.by_name AND sj.player_id IS NOT NULL
                                        AND m.player_id = sj.player_id))
                           ) AS row_matches,
                           (SELECT min(m.id)
                              FROM honour_team_members m
                             WHERE m.source_id = sj.source_id
                               AND m.team_name = sj.team_name
                               AND ((sj.by_name AND m.player_name_raw = sj.raw_name)
                                    OR (NOT sj.by_name AND sj.player_id IS NOT NULL
                                        AND m.player_id = sj.player_id))
                           ) AS member_id
                      FROM subject sj
                )
            """

            cur.execute("WITH " + honour_decoded + """
                SELECT m.entity_key,
                       CASE
                           WHEN position(':' in m.entity_key) = 0 OR length(m.namespace) = 0
                               THEN 'entity_key is not <source key>:<team_name>|<player identity>'
                           WHEN m.source_id IS NULL
                               THEN 'entity_key names no source in this database'
                           WHEN m.team_name IS NULL OR length(m.team_name) = 0
                               THEN 'entity_key carries no team_name'
                           WHEN m.identity IS NULL OR length(m.identity) = 0
                               THEN 'entity_key carries no player identity'
                           WHEN m.by_name AND COALESCE(m.raw_name, '') = ''
                               THEN 'a name: identity carries no name'
                           WHEN NOT m.by_name AND m.identity_matches <> 1
                               THEN 'player identity does not resolve to exactly one player'
                           WHEN NOT (m.field_group = ANY(%(groups)s))
                               THEN 'unknown field_group'
                           WHEN m.field_group <> 'correction'
                                 AND (m.v->>'status' IS NULL
                                      OR NOT (m.v->>'status' = ANY(%(statuses)s)))
                               THEN 'payload carries no valid status'
                           WHEN m.field_group <> 'correction'
                                 AND m.v->>'status' = 'void'
                                 AND COALESCE(m.v->>'status_reason', '') = ''
                               THEN 'a void row needs a status_reason'
                           WHEN m.row_matches > 1
                               THEN 'more than one row of that source matches this team and identity'
                           WHEN m.field_group = 'correction' AND m.member_id IS NULL
                               THEN 'correction target row does not exist'
                           WHEN m.field_group = 'record'
                                 AND COALESCE(m.v->>'player_name_raw', '') = ''
                               THEN 'record override carries no player_name_raw'
                       END AS problem
                  FROM member m
            """, {
                "groups": list(HONOUR_FIELD_GROUPS),
                "statuses": list(HONOUR_LIFECYCLE_STATUSES),
            })
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(honour_team_members): refusing to commit, "
                    + str(len(unresolvable)) + " override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            cur.execute("WITH " + honour_decoded + """
                SELECT m.entity_key FROM member m
                 WHERE m.field_group = 'lifecycle' AND m.member_id IS NULL
                 ORDER BY m.entity_key
            """)
            _warn_retained_lifecycle("honour_team_members", [row[0] for row in cur.fetchall()])

            # 1. Re-create the manual rows a destructive rebuild removed.
            #    team_name and the player identity come from the KEY.
            cur.execute("WITH " + honour_decoded + """
                INSERT INTO honour_team_members
                      (team_name, player_id, player_name_raw, link_status_value,
                       position, role, club_name_raw, sort_order, note,
                       status, status_reason, source_id)
                SELECT m.team_name, m.player_id, m.v->>'player_name_raw',
                       (CASE WHEN m.player_id IS NOT NULL THEN 'resolved'
                             ELSE 'unmatched' END)::link_status,
                       m.v->>'position', m.v->>'role', m.v->>'club_name_raw',
                       COALESCE((m.v->>'sort_order')::smallint, 0), m.v->>'note',
                       m.v->>'status', m.v->>'status_reason', m.source_id
                  FROM member m
                 WHERE m.field_group = 'record' AND m.member_id IS NULL
            """)

            # 2. Restore a manual row's whole payload.
            cur.execute("WITH " + honour_decoded + """
                UPDATE honour_team_members x
                   SET player_name_raw = m.v->>'player_name_raw',
                       position = m.v->>'position',
                       role = m.v->>'role',
                       club_name_raw = m.v->>'club_name_raw',
                       sort_order = COALESCE((m.v->>'sort_order')::smallint, 0),
                       note = m.v->>'note',
                       status = m.v->>'status',
                       status_reason = m.v->>'status_reason',
                       updated_at = now()
                  FROM member m
                 WHERE m.field_group = 'record' AND x.id = m.member_id
            """)

            # 3. The correction DELTA over a source-owned row. team_name and
            #    the recipient identity are absent by construction.
            cur.execute("WITH " + honour_decoded + """
                UPDATE honour_team_members x
                   SET position = CASE WHEN jsonb_exists(m.v, 'position')
                                       THEN m.v->>'position' ELSE x.position END,
                       role = CASE WHEN jsonb_exists(m.v, 'role')
                                   THEN m.v->>'role' ELSE x.role END,
                       club_name_raw = CASE WHEN jsonb_exists(m.v, 'club_name_raw')
                                            THEN m.v->>'club_name_raw' ELSE x.club_name_raw END,
                       sort_order = CASE WHEN jsonb_exists(m.v, 'sort_order')
                                         THEN COALESCE((m.v->>'sort_order')::smallint, 0)
                                         ELSE x.sort_order END,
                       note = CASE WHEN jsonb_exists(m.v, 'note')
                                   THEN m.v->>'note' ELSE x.note END,
                       updated_at = now()
                  FROM member m
                 WHERE m.field_group = 'correction' AND x.id = m.member_id
            """)

            # 4. The lifecycle decision, last and unconditional.
            cur.execute("WITH " + honour_decoded + """
                UPDATE honour_team_members x
                   SET status = m.v->>'status',
                       status_reason = m.v->>'status_reason',
                       updated_at = now()
                  FROM member m
                 WHERE m.field_group = 'lifecycle' AND x.id = m.member_id
            """)

        elif table == "after_siren_kicks":
            # AFLDB-ISSUE-167 §8.1 / D-3. The straightforward half of P4: one
            # table, one key shape, no natural-key decomposition, because
            # migration 089 gave every row the artefact's own event_key in
            # source_record_id. Measured on afldb_test 2026-09-13: 126 of 126
            # rows carry one and none contains a colon.
            #
            # THE PARSE RULE IS FIRST-COLON, the same rule
            # src/lib/special-records/identity.ts and the TypeScript adapter
            # use. It is what lets a minted manual id carry its own family
            # prefix -- 'after_siren:<uuid>' -- without a second separator, and
            # it locates the one refusal that really matters: a colon in the
            # SOURCE KEY would steal the split point and make the two halves
            # unrecoverable.
            #
            # `cited` IS NOT LIFECYCLE and must never be treated as one
            # (AFLDB-ISSUE-167 gate G-3). Migration 089 defines it as an
            # evidence gap on a kick that really happened; 'void' says the ROW
            # should never have existed. It appears below as ordinary amendable
            # metadata, in the correction group, exactly like shot_detail.
            as_columns = AFTER_SIREN_COLUMNS
            as_required = [c for c, _, d in as_columns if d == "required"]
            as_payload = ", ".join(_special_payload_expr(*c) for c in as_columns)
            as_names = ", ".join(c for c, _, _ in as_columns)
            as_set_record = ", ".join(
                f"{c} = {_special_payload_expr(c, cast, disp)}" for c, cast, disp in as_columns)
            as_set_delta = ", ".join(
                f"{c} = {_special_delta_expr(c, cast, disp)}" for c, cast, disp in as_columns)
            as_delta = ", ".join(_special_delta_expr(*c) for c in as_columns)
            as_current = ", ".join(f"x.{c}" for c, _, _ in as_columns)

            as_decoded = """
                raw AS (
                    SELECT o.entity_key, o.field_group, o.override_values AS v,
                           split_part(o.entity_key, ':', 1) AS source_key,
                           CASE WHEN position(':' in o.entity_key) = 0 THEN NULL
                                ELSE substring(o.entity_key
                                               from position(':' in o.entity_key) + 1)
                           END AS record_id
                      FROM data_overrides o
                     WHERE o.entity_type = 'after_siren_kicks'
                       AND o.is_active = true
                ),
                decoded AS (
                    SELECT r.entity_key, r.field_group, r.v, r.source_key, r.record_id,
                           s.id AS source_id,
                           r.v->>'player_identity' AS identity,
                           r.v->>'match_key'       AS match_key,
                           (SELECT count(*) FROM raw r2
                             WHERE r2.entity_key = r.entity_key) AS key_overrides,
                           (SELECT count(*) FROM raw r2
                             WHERE r2.entity_key = r.entity_key
                               AND r2.field_group = 'record') AS record_overrides
                      FROM raw r
                      LEFT JOIN sources s ON s.key = r.source_key
                ),
                target AS (
                    SELECT d.*,
                           (SELECT count(*) FROM after_siren_kicks x
                             WHERE x.source_id = d.source_id
                               AND x.source_record_id = d.record_id) AS row_matches,
                           (SELECT min(x.id) FROM after_siren_kicks x
                             WHERE x.source_id = d.source_id
                               AND x.source_record_id = d.record_id) AS row_id,
                           (SELECT count(DISTINCT ei.player_id)
                              FROM external_identities ei
                              JOIN sources ps ON ps.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND d.identity IS NOT NULL
                               AND ps.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS identity_matches,
                           (SELECT min(ei.player_id)
                              FROM external_identities ei
                              JOIN sources ps ON ps.id = ei.source_id
                             WHERE ei.status IN ('unique', 'resolved')
                               AND ei.player_id IS NOT NULL
                               AND d.identity IS NOT NULL
                               AND ps.key = split_part(d.identity, ':', 1)
                               AND ei.external_id = substring(d.identity
                                                              from position(':' in d.identity) + 1)
                           ) AS resolved_player_id,
                           (SELECT count(*) FROM matches m
                             WHERE d.match_key IS NOT NULL
                               AND m.match_key = d.match_key) AS match_matches,
                           (SELECT min(m.id) FROM matches m
                             WHERE d.match_key IS NOT NULL
                               AND m.match_key = d.match_key) AS resolved_match_id
                      FROM decoded d
                )
            """

            # 0. Refuse the whole run before writing anything. One report, every
            #    unresolvable override named, bounded at ten.
            cur.execute("WITH " + as_decoded + f"""
                SELECT t.entity_key,
                       CASE
                           WHEN position(':' in t.entity_key) = 0 OR length(t.source_key) = 0
                               THEN 'entity_key is not ''<source key>:<source record id>'''
                           WHEN t.record_id IS NULL OR length(t.record_id) = 0
                               THEN 'entity_key carries no source record id'
                           WHEN t.source_id IS NULL
                               THEN 'entity_key names no source in this database'
                           WHEN NOT (t.field_group = ANY(%(groups)s))
                               THEN 'unknown field_group'
                           -- A 'record' override owns the WHOLE durable row,
                           -- its status included, so a second authority over
                           -- the same row makes the outcome order-dependent.
                           -- 'correction' + 'lifecycle' is NOT a collision:
                           -- disjoint fields, defined order.
                           WHEN t.record_overrides > 0 AND t.key_overrides > 1
                               THEN 'more than one active override resolves to this row'
                           WHEN t.row_matches > 1
                               THEN 'more than one row carries this source record id'
                           WHEN t.field_group <> 'correction'
                                 AND (t.v->>'status' IS NULL
                                      OR NOT (t.v->>'status' = ANY(%(statuses)s)))
                               THEN 'payload carries no valid status'
                           WHEN t.field_group <> 'correction'
                                 AND t.v->>'status' = 'void'
                                 AND COALESCE(t.v->>'status_reason', '') = ''
                               THEN 'a void row needs a status_reason'
                           WHEN t.field_group = 'correction' AND t.row_id IS NULL
                               THEN 'correction target row does not exist'
                           WHEN t.field_group = 'record' AND t.row_id IS NULL
                                 AND EXISTS (SELECT 1 FROM unnest(%(required)s::text[]) k
                                              WHERE t.v->>k IS NULL)
                               THEN 'record payload is missing a required field'
                           WHEN t.field_group = 'record' AND t.identity IS NOT NULL
                                 AND t.identity_matches <> 1
                               THEN 'player_identity does not resolve to exactly one player'
                           WHEN t.field_group = 'record' AND t.match_key IS NOT NULL
                                 AND t.match_matches <> 1
                               THEN 'match_key does not resolve to exactly one match'
                       END AS problem
                  FROM target t
                 ORDER BY t.entity_key, t.field_group
            """, {
                "groups": list(SPECIAL_RECORD_FIELD_GROUPS),
                "statuses": list(SPECIAL_RECORD_STATUSES),
                "required": as_required,
            })
            unresolvable = [(key, problem) for key, problem in cur.fetchall() if problem]
            if unresolvable:
                raise RuntimeError(
                    "replay_admin_overrides(after_siren_kicks): refusing to commit, "
                    + str(len(unresolvable)) + " override(s) do not resolve: "
                    + "; ".join(f"{key} -- {problem}" for key, problem in unresolvable[:10]))

            cur.execute("WITH " + as_decoded + """
                SELECT t.entity_key FROM target t
                 WHERE t.field_group = 'lifecycle' AND t.row_id IS NULL
                 ORDER BY t.entity_key
            """)
            _warn_retained_lifecycle("after_siren_kicks", [row[0] for row in cur.fetchall()])

            # 1. Re-create the manual rows a destructive rebuild removed.
            #    source_id and source_record_id come from the KEY, never from
            #    the payload: the key is what binds the decision to a row, so a
            #    payload cannot move one.
            cur.execute("WITH " + as_decoded + f"""
                INSERT INTO after_siren_kicks
                      ({as_names}, status, status_reason,
                       source_id, source_record_id, player_id, link_status_value, match_id)
                SELECT {as_payload}, t.v->>'status', t.v->>'status_reason',
                       t.source_id, t.record_id, t.resolved_player_id,
                       (CASE WHEN t.resolved_player_id IS NOT NULL THEN 'resolved'
                             ELSE 'unmatched' END)::link_status,
                       t.resolved_match_id
                  FROM target t
                 WHERE t.field_group = 'record' AND t.row_id IS NULL
            """)

            # 2. Restore a manual row's whole payload. Link columns are
            #    deliberately NOT restored: linkage is /admin/player-links'
            #    business, and after-siren has no queue at all (D-2).
            cur.execute("WITH " + as_decoded + f"""
                UPDATE after_siren_kicks x
                   SET {as_set_record},
                       status = t.v->>'status', status_reason = t.v->>'status_reason',
                       updated_at = now()
                  FROM target t
                 WHERE t.field_group = 'record' AND x.id = t.row_id
                   AND ({as_current}, x.status, x.status_reason)
                       IS DISTINCT FROM
                       ({as_payload}, t.v->>'status', t.v->>'status_reason')
            """)

            # 3. The correction DELTA over a source-owned row.
            cur.execute("WITH " + as_decoded + f"""
                UPDATE after_siren_kicks x
                   SET {as_set_delta},
                       updated_at = now()
                  FROM target t
                 WHERE t.field_group = 'correction' AND x.id = t.row_id
                   AND ({as_current}) IS DISTINCT FROM ({as_delta})
            """)

            # 4. The lifecycle decision, last and unconditional -- but guarded
            #    by IS DISTINCT FROM for one reason that matters: on an ORDINARY
            #    reload the lifecycle columns already carry this decision (they
            #    are Layer 1 and this loader never writes them), so an unguarded
            #    UPDATE would bump updated_at on every override-bearing row on
            #    every run and invalidate a concurrent administrator's
            #    compare-and-swap for no actual change. The same discipline
            #    after_siren.py:586-588 already applies to its own upsert.
            cur.execute("WITH " + as_decoded + """
                UPDATE after_siren_kicks x
                   SET status = t.v->>'status', status_reason = t.v->>'status_reason',
                       updated_at = now()
                  FROM target t
                 WHERE t.field_group = 'lifecycle' AND x.id = t.row_id
                   AND (x.status, x.status_reason)
                       IS DISTINCT FROM (t.v->>'status', t.v->>'status_reason')
            """)
