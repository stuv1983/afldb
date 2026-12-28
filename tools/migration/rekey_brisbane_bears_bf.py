#!/usr/bin/env python3
"""AFLDB-ISSUE-383 -- id-preserving, in-place re-key of the Brisbane Bears club B&F rows.

Owner decisions (7 Dec 2026): "ISSUE-383: A, a separate award "Brisbane Bears Club Champion" for
1987-1996" and "ISSUE-383: option 1, id-preserving re-key in place". The tracked manifests now
carry ``bf-brisbane-bears`` (1987-1996) beside ``bf-brisbane`` (Merrett-Murray Medal, 1997-2025),
and the 11 Bears-era winner rows carry ``bf-brisbane-bears:<season>:<row_no>`` instead of
``bf-brisbane:<season>:<row_no>`` (same season, same row number).

Why this step exists. The club_bf reload keys winners on ``(source_id, source_record_id)``. Run
over a database still holding the old keys, it would DELETE the 11 rows and INSERT them again
with new ids, so every ``player_link_resolutions`` decision on them (keyed by row id) raises
LinkDecisionLoss and every ``data_overrides`` row keyed ``draftguru:bf-brisbane:...`` no longer
names a row. This tool moves the stored rows first, so the reload then matches every key in place.

What ``apply`` writes, in ONE transaction, and nothing else:
  * ``awards``: inserts ``bf-brisbane-bears`` from the tracked definitions manifest if absent
    (club resolved season-aware exactly as the club_bf group does), and sets ``bf-brisbane``
    ``first_season`` to the manifest's 1997;
  * ``award_winners``: for each of the 11 rows, ``award_id`` and ``source_record_id`` (and
    ``updated_at``). The row id, player link, club, status and every other column are untouched,
    so link decisions (keyed by row id) carry over unchanged;
  * ``data_overrides``: ``entity_key`` (and ``updated_at``) of every award_winners override keyed
    on one of the 11 old keys, active or not. Override ids, payloads, authors and created_at are
    untouched;
  * one ``import_batches`` audit row whose ``notes`` hold the old -> new mapping and the moved ids.

It refuses, writing nothing, on any state it was not built for: a mix of moved and unmoved rows,
a row whose award or season disagrees, an occupied target key, another row under bf-brisbane
before 1997, a ``record`` override on these keys, a manual record override, award proposal or
derived projection that names the Bears era of bf-brisbane, or a bf-brisbane-bears definition that
disagrees with the manifest. ``data_edits``, ``auth_audit_log`` and ``import_rejections`` are
append-only history and are not rewritten; ``data_edits`` binds by row id, which does not change.

States: ``pending`` (all 11 under the old keys), ``done`` (all 11 under the new keys and the
definitions agree), ``not-loaded`` (no bf-brisbane award and none of the 22 keys: a database the
club_bf group has never loaded; the reload creates everything). Rerunning ``apply`` on ``done`` or
``not-loaded`` writes nothing and exits 0.

Subcommands (DSN from ``AFLDB_OWNER_DATABASE_URL``, never printed; the owner role is required
because ``afldb_import`` holds no UPDATE on ``data_overrides.entity_key``, migration 078):
  check    --expect-database DB            read-only; prints the state, the counts and the plan
  apply    --expect-database DB [--dry-run]
  verify   --expect-database DB            read-only; exit 0 only in state ``done``
  rollback --expect-database DB [--dry-run]  the inverse, from ``done`` back to ``pending`` (keys,
           award, overrides and the bf-brisbane span; ``updated_at`` stays the rollback's time and
           one more ``import_batches`` row records it),
           and only while bf-brisbane-bears holds exactly the 11 rows; it pairs with rolling the
           code back to the pre-ISSUE-383 manifests, never with the new ones.

Exit codes: 0 success or nothing to do, 2 refused (nothing written), 3 ``verify`` not done.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from club_best_and_fairest import (  # noqa: E402
    load_club_best_and_fairest,
    load_club_best_and_fairest_definitions,
    validate_family,
)

TOOL = "rekey_brisbane_bears_bf.py"
ISSUE = "AFLDB-ISSUE-383"
SOURCE_KEY = "draftguru"
OLD_SLUG, NEW_SLUG = "bf-brisbane", "bf-brisbane-bears"
EXPECTED_ROWS = 11
DSN_ENV = "AFLDB_OWNER_DATABASE_URL"
BEARS_CLUB_SLUG = "brisbane-bears"


class RekeyRefused(RuntimeError):
    """The step refused. Nothing has been written."""


def manifest() -> dict:
    """The mapping and both definitions, from the tracked manifests only."""
    definitions = load_club_best_and_fairest_definitions()
    winners = load_club_best_and_fairest()
    validate_family(winners, definitions)
    defs = {d.slug: d for d in definitions}
    bears, lions = defs[NEW_SLUG], defs[OLD_SLUG]
    pairs = []
    for w in winners:
        if w.award_slug != NEW_SLUG:
            continue
        suffix = w.source_key[len(NEW_SLUG):]
        pairs.append({"old": OLD_SLUG + suffix, "new": w.source_key, "season": w.season})
    if len(pairs) != EXPECTED_ROWS:
        raise RekeyRefused(f"the manifest carries {len(pairs)} {NEW_SLUG} rows, expected {EXPECTED_ROWS}")
    if (bears.first_season, bears.last_season) != (1987, 1996) or lions.first_season != 1997:
        raise RekeyRefused("the manifest spans are not bf-brisbane-bears 1987-1996 / bf-brisbane 1997-")
    return {"pairs": pairs, "bears": bears, "lions": lions}


def assert_database(cur, expected: str) -> dict:
    cur.execute("SELECT current_database(), current_user, inet_server_port()")
    db, user, port = cur.fetchone()
    if db != expected:
        raise RekeyRefused(f"connected to {db!r}, expected {expected!r}; nothing was read")
    return {"database": db, "user": user, "port": port}


def table_exists(cur, name: str) -> bool:
    cur.execute("SELECT to_regclass(%s) IS NOT NULL", (f"public.{name}",))
    return cur.fetchone()[0]


def inspect(pg, m: dict, *, lock: bool) -> dict:
    """Classify the stored state. Every problem is collected; a non-empty list is a refusal."""
    pairs = m["pairs"]
    old_keys = [p["old"] for p in pairs]
    new_keys = [p["new"] for p in pairs]
    old_ek = [f"{SOURCE_KEY}:{k}" for k in old_keys]
    new_ek = [f"{SOURCE_KEY}:{k}" for k in new_keys]
    for_update = " FOR UPDATE" if lock else ""
    problems: list[str] = []
    with pg.cursor() as cur:
        cur.execute("SELECT id FROM sources WHERE key = %s", (SOURCE_KEY,))
        row = cur.fetchone()
        if row is None:
            raise RekeyRefused(f"source {SOURCE_KEY!r} is not in this database")
        source_id = row[0]

        if lock:                        # the winners before the award definitions (lock order: common.py)
            cur.execute("SELECT id FROM award_winners WHERE source_id = %s AND source_record_id = ANY(%s) "
                        "ORDER BY id FOR UPDATE", (source_id, old_keys + new_keys))

        cur.execute(
            "SELECT slug, id, name, category, competition, club_id, description, first_season, "
            "last_season FROM awards WHERE slug = ANY(%s)" + for_update, ([OLD_SLUG, NEW_SLUG],))
        awards = {r[0]: dict(zip(("slug", "id", "name", "category", "competition", "club_id",
                                  "description", "first_season", "last_season"), r))
                  for r in cur.fetchall()}
        old_award = awards.get(OLD_SLUG)
        new_award = awards.get(NEW_SLUG)

        cur.execute(
            "SELECT id, award_id, season, source_record_id FROM award_winners "
            "WHERE source_id = %s AND source_record_id = ANY(%s) ORDER BY id" + for_update,
            (source_id, old_keys + new_keys))
        stored = {r[3]: {"id": r[0], "award_id": r[1], "season": r[2]} for r in cur.fetchall()}

        cur.execute("SELECT id FROM clubs WHERE slug = %s", (BEARS_CLUB_SLUG,))
        row = cur.fetchone()
        bears_club_id = row[0] if row else None

        cur.execute(
            "SELECT id, entity_key, field_group, is_active FROM data_overrides "
            "WHERE entity_type = 'award_winners' AND entity_key = ANY(%s) ORDER BY id" + for_update,
            (old_ek + new_ek,))
        overrides = [dict(zip(("id", "entity_key", "field_group", "is_active"), r))
                     for r in cur.fetchall()]

        cur.execute(
            "SELECT count(*) FROM data_overrides WHERE entity_type = 'award_winners' "
            "AND field_group = 'record' AND override_values->>'award_slug' = %s "
            "AND CASE WHEN COALESCE(override_values->>'season', '') ~ '^[0-9]{4}$' "
            "THEN (override_values->>'season')::int < 1997 ELSE false END", (OLD_SLUG,))
        record_bears_era = cur.fetchone()[0]

        stray = 0
        if old_award:
            cur.execute(
                "SELECT count(*) FROM award_winners WHERE award_id = %s AND season < 1997 "
                "AND NOT (source_id = %s AND source_record_id = ANY(%s))",
                (old_award["id"], source_id, old_keys))
            stray = cur.fetchone()[0]
        foreign_new = 0
        if new_award:
            cur.execute(
                "SELECT count(*) FROM award_winners WHERE award_id = %s "
                "AND NOT (source_id = %s AND source_record_id = ANY(%s))",
                (new_award["id"], source_id, new_keys))
            foreign_new = cur.fetchone()[0]

        proposals = projections = 0
        if table_exists(cur, "award_proposals"):
            cur.execute(
                "SELECT count(*) FROM award_proposals WHERE (award_slug = %s AND season < 1997) "
                "OR approved_entity_key = ANY(%s)", (OLD_SLUG, old_ek))
            proposals = cur.fetchone()[0]
        if table_exists(cur, "derived_award_projections"):
            cur.execute(
                "SELECT count(*) FROM derived_award_projections WHERE award_slug = ANY(%s) "
                "OR EXISTS (SELECT 1 FROM jsonb_array_elements(actions) a "
                "WHERE a->>'entityKey' = ANY(%s))", ([OLD_SLUG, NEW_SLUG], old_ek))
            projections = cur.fetchone()[0]

        row_ids = [v["id"] for v in stored.values()]
        cur.execute(
            "SELECT count(*) FROM player_link_resolutions WHERE target_table = 'award_winners' "
            "AND target_id = ANY(%s)", (row_ids,))
        decisions = cur.fetchone()[0]

    moved, unmoved = [], []
    for p in pairs:
        o, n = stored.get(p["old"]), stored.get(p["new"])
        if o and n:
            problems.append(f"{p['old']} (id {o['id']}) and {p['new']} (id {n['id']}) are both stored")
        elif o:
            if not old_award or o["award_id"] != old_award["id"] or o["season"] != p["season"]:
                problems.append(f"{p['old']} (id {o['id']}) is not under {OLD_SLUG} season {p['season']}")
            unmoved.append({**p, "id": o["id"]})
        elif n:
            if not new_award or n["award_id"] != new_award["id"] or n["season"] != p["season"]:
                problems.append(f"{p['new']} (id {n['id']}) is not under {NEW_SLUG} season {p['season']}")
            moved.append({**p, "id": n["id"]})

    ov_old = [o for o in overrides if o["entity_key"] in old_ek]
    ov_new = [o for o in overrides if o["entity_key"] in new_ek]
    for o in overrides:
        if o["field_group"] == "record":
            problems.append(f"data_overrides id {o['id']} ({o['entity_key']}) is a record override "
                            "on a source-owned row")
    new_pairs = {(o["entity_key"], o["field_group"]) for o in ov_new}
    for o in ov_old:
        target = f"{SOURCE_KEY}:{NEW_SLUG}" + o["entity_key"][len(f"{SOURCE_KEY}:{OLD_SLUG}"):]
        if (target, o["field_group"]) in new_pairs:
            problems.append(f"data_overrides already holds {target} / {o['field_group']}")
    if record_bears_era:
        problems.append(f"{record_bears_era} manual record override(s) name {OLD_SLUG} before 1997")
    if stray:
        problems.append(f"{stray} other award_winners row(s) sit under {OLD_SLUG} before 1997")
    if foreign_new:
        problems.append(f"{foreign_new} row(s) under {NEW_SLUG} are not the 11 manifest rows")
    if proposals:
        problems.append(f"{proposals} award_proposals row(s) name the Bears era of {OLD_SLUG}")
    if projections:
        problems.append(f"{projections} derived_award_projections row(s) name these awards or keys")
    if bears_club_id is None:
        problems.append(f"club {BEARS_CLUB_SLUG!r} is not in this database")

    bears = m["bears"]
    want_bears = {"name": bears.name, "category": bears.category, "competition": None,
                  "club_id": bears_club_id, "description": None,
                  "first_season": bears.first_season, "last_season": bears.last_season}
    if new_award:
        diff = {k: new_award[k] for k, v in want_bears.items() if new_award[k] != v}
        if diff:
            problems.append(f"the stored {NEW_SLUG} definition disagrees with the manifest: {diff}")

    if not old_award and not stored and not overrides:
        state = "not-loaded"
    elif len(unmoved) == EXPECTED_ROWS and not moved:
        state = "pending"
        if ov_new:
            problems.append(f"{len(ov_new)} override(s) already carry new keys while no row is moved")
        if old_award and old_award["first_season"] not in (1987, 1997):
            problems.append(f"{OLD_SLUG} first_season is {old_award['first_season']}, not 1987 or 1997")
    elif len(moved) == EXPECTED_ROWS and not unmoved:
        state = "done"
        if ov_old:
            problems.append(f"{len(ov_old)} override(s) still carry old keys while every row is moved")
        if not old_award or old_award["first_season"] != m["lions"].first_season:
            problems.append(f"{OLD_SLUG} first_season is not {m['lions'].first_season}")
    else:
        state = "mixed"
        problems.append(f"{len(unmoved)} row(s) under old keys, {len(moved)} under new keys, "
                        f"{EXPECTED_ROWS - len(unmoved) - len(moved)} absent: expected 11 and 0 or 0 and 11")

    return {
        "state": state, "problems": problems, "source_id": source_id,
        "old_award": old_award, "new_award": new_award, "want_bears": want_bears,
        "rows": sorted(unmoved or moved, key=lambda r: r["season"]),
        "overrides": overrides, "link_decisions": decisions,
        "counts": {"rows_old_keys": len(unmoved), "rows_new_keys": len(moved),
                   "overrides_old_keys": len(ov_old), "overrides_new_keys": len(ov_new),
                   "overrides_active": sum(1 for o in overrides if o["is_active"]),
                   "link_decisions": decisions},
    }


def report(ident: dict, st: dict) -> None:
    out = {"database": ident["database"], "user": ident["user"], "state": st["state"],
           "counts": st["counts"], "problems": st["problems"],
           "rows": [{"id": r["id"], "season": r["season"], "old": r["old"], "new": r["new"]}
                    for r in st["rows"]],
           "overrides": [{"id": o["id"], "entity_key": o["entity_key"],
                          "field_group": o["field_group"], "is_active": o["is_active"]}
                         for o in st["overrides"]],
           "awards": {s: (a and {"id": a["id"], "first_season": a["first_season"],
                                 "last_season": a["last_season"], "club_id": a["club_id"]})
                      for s, a in ((OLD_SLUG, st["old_award"]), (NEW_SLUG, st["new_award"]))}}
    print(json.dumps(out, indent=2, sort_keys=True, default=str))


def connect():
    from common import connect_pg, require_env
    return connect_pg(require_env(DSN_ENV))


def move(pg, m: dict, st: dict, *, forward: bool) -> dict:
    """Apply the move inside the caller's transaction. Returns what was written."""
    src, dst = ("old", "new") if forward else ("new", "old")
    src_slug, dst_slug = (OLD_SLUG, NEW_SLUG) if forward else (NEW_SLUG, OLD_SLUG)
    written = {"awards": [], "award_winners": [], "data_overrides": []}
    with pg.cursor() as cur:
        if forward:
            if st["new_award"] is None:
                w = st["want_bears"]
                cur.execute(
                    "INSERT INTO awards (slug, name, category, competition, club_id, description, "
                    "first_season, last_season) VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING id",
                    (NEW_SLUG, w["name"], w["category"], w["competition"], w["club_id"],
                     w["description"], w["first_season"], w["last_season"]))
                new_id = cur.fetchone()[0]
                written["awards"].append({"slug": NEW_SLUG, "id": new_id, "action": "inserted"})
            else:
                new_id = st["new_award"]["id"]
            cur.execute("UPDATE awards SET first_season = %s WHERE id = %s",
                        (m["lions"].first_season, st["old_award"]["id"]))
            written["awards"].append({"slug": OLD_SLUG, "id": st["old_award"]["id"],
                                      "first_season": m["lions"].first_season})
            dst_award = new_id
        else:
            dst_award = st["old_award"]["id"]
            cur.execute("UPDATE awards SET first_season = %s WHERE id = %s",
                        (m["bears"].first_season, dst_award))
            written["awards"].append({"slug": OLD_SLUG, "id": dst_award,
                                      "first_season": m["bears"].first_season})

        for r in st["rows"]:
            cur.execute(
                "UPDATE award_winners SET award_id = %s, source_record_id = %s, updated_at = now() "
                "WHERE id = %s AND source_id = %s AND source_record_id = %s",
                (dst_award, r[dst], r["id"], st["source_id"], r[src]))
            if cur.rowcount != 1:
                raise RekeyRefused(f"award_winners id {r['id']} changed underneath the step")
            written["award_winners"].append({"id": r["id"], "from": r[src], "to": r[dst]})

        prefix_src, prefix_dst = f"{SOURCE_KEY}:{src_slug}", f"{SOURCE_KEY}:{dst_slug}"
        for o in st["overrides"]:
            if not o["entity_key"].startswith(prefix_src + ":"):
                continue
            target = prefix_dst + o["entity_key"][len(prefix_src):]
            cur.execute(
                "UPDATE data_overrides SET entity_key = %s, updated_at = now() "
                "WHERE id = %s AND entity_type = 'award_winners' AND entity_key = %s",
                (target, o["id"], o["entity_key"]))
            if cur.rowcount != 1:
                raise RekeyRefused(f"data_overrides id {o['id']} changed underneath the step")
            written["data_overrides"].append({"id": o["id"], "from": o["entity_key"], "to": target})

        if not forward:
            cur.execute("SELECT count(*) FROM award_winners WHERE award_id = %s",
                        (st["new_award"]["id"],))
            if cur.fetchone()[0] != 0:
                raise RekeyRefused(f"{NEW_SLUG} still holds winners; it cannot be removed")
            cur.execute("DELETE FROM awards WHERE id = %s AND slug = %s",
                        (st["new_award"]["id"], NEW_SLUG))
            written["awards"].append({"slug": NEW_SLUG, "id": st["new_award"]["id"],
                                      "action": "deleted"})
    return written


def run_change(args, *, forward: bool) -> int:
    m = manifest()
    from_state, to_state = ("pending", "done") if forward else ("done", "pending")
    verb = "APPLY" if forward else "ROLLBACK"
    pg = connect()
    try:
        # Read-only first: import_batch() commits its audit row on entry, so nothing may be
        # recorded before the state is known to need (and permit) a change.
        with pg.cursor() as cur:
            cur.execute("SET TRANSACTION READ ONLY")
            ident = assert_database(cur, args.expect_database)
        st = inspect(pg, m, lock=False)
        pg.rollback()
        report(ident, st)
        if st["problems"]:
            raise RekeyRefused("; ".join(st["problems"]))
        if st["state"] in (to_state, "not-loaded"):
            print(f"{verb}: state is {st['state']}; nothing to do, nothing written")
            return 0
        if st["state"] != from_state:
            raise RekeyRefused(f"state is {st['state']}, {verb.lower()} needs {from_state}")

        def do(pg_) -> dict:
            with pg_.cursor() as cur:
                assert_database(cur, args.expect_database)
            locked = inspect(pg_, m, lock=True)
            if locked["problems"] or locked["state"] != from_state:
                raise RekeyRefused(f"state changed to {locked['state']} before the write: "
                                   + "; ".join(locked["problems"]))
            written = move(pg_, m, locked, forward=forward)
            after = inspect(pg_, m, lock=False)
            if after["problems"] or after["state"] != to_state:
                raise RekeyRefused(f"post-check failed ({after['state']}): "
                                   + "; ".join(after["problems"]))
            return written

        if args.dry_run:
            written = do(pg)
            pg.rollback()
            print(json.dumps({"dry_run": True, "would_write": written}, indent=2, default=str))
            print(f"{verb}: DRY RUN, rolled back; nothing written")
            return 0

        from common import import_batch
        note = json.dumps({"issue": ISSUE, "tool": TOOL, "direction": "forward" if forward
                           else "rollback", "database": ident["database"]}, sort_keys=True)
        with import_batch(pg, SOURCE_KEY, TOOL, "award_winners", notes=note) as batch:
            written = do(pg)
            batch.records_read = len(written["award_winners"])
            batch.records_updated = len(written["award_winners"]) + len(written["data_overrides"])
            with pg.cursor() as cur:
                cur.execute("UPDATE import_batches SET notes = %s WHERE id = %s",
                            (json.dumps({"issue": ISSUE, "tool": TOOL,
                                         "direction": "forward" if forward else "rollback",
                                         "database": ident["database"], "written": written},
                                        sort_keys=True, default=str), batch.id))
            batch_id = batch.id
        print(json.dumps({"written": written}, indent=2, default=str))
        print(f"{verb}: COMMITTED {len(written['award_winners'])} rows, "
              f"{len(written['data_overrides'])} override(s); import_batches.id = {batch_id}")
        return 0
    finally:
        pg.close()


def cmd_check(args, *, verify: bool) -> int:
    m = manifest()
    pg = connect()
    try:
        with pg.cursor() as cur:
            cur.execute("SET TRANSACTION READ ONLY")
            ident = assert_database(cur, args.expect_database)
        st = inspect(pg, m, lock=False)
        pg.rollback()
        report(ident, st)
        if verify:
            ok = st["state"] == "done" and not st["problems"]
            print("VERIFY: " + ("PASS" if ok else f"FAIL (state {st['state']})"))
            return 0 if ok else 3
        return 2 if st["problems"] else 0
    finally:
        pg.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    sub = parser.add_subparsers(dest="cmd", required=True)
    for name in ("check", "apply", "verify", "rollback"):
        p = sub.add_parser(name)
        p.add_argument("--expect-database", required=True)
        if name in ("apply", "rollback"):
            p.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)
    try:
        if args.cmd == "check":
            return cmd_check(args, verify=False)
        if args.cmd == "verify":
            return cmd_check(args, verify=True)
        return run_change(args, forward=args.cmd == "apply")
    except RekeyRefused as exc:
        # No data row was changed. A refusal raised after import_batch() opened (a state change
        # between the read-only check and the locked re-check) leaves one 'failed' audit row.
        print(f"REFUSED: {exc}. No data was changed.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
