#!/usr/bin/env python3
"""AFLDB-ISSUE-379 S4 -- one-off repair of stored DraftGuru 'Brisbane' rows under D-379-1.

Until D-379-1 the importer wrote ``club_id`` NULL for every row whose DraftGuru club label is
'Brisbane' (contract ``club_resolution.deliberate_null``). The owner's D-379-1 ruling
(6 Dec 2026) is now that entry's ``era_resolution``: Bears to 1995, Lions from 1997, the eight
named 1996 Foundation rows Lions, and the 1996 National Draft picks 3 (Hilton) and 26 (Notting)
left NULL. A future full reload derives the same values; this tool brings rows that are ALREADY
stored into line without a reload, so ``--link-only`` targets (afldb_test, afldb_dev) and,
later, production get the rule without re-importing.

One rule, two writers: every target here comes from ``import_draftguru.resolve_club_slug``
over the rules ``import_draftguru.load_club_rules`` reads from the tracked contract. This file
holds no mapping of its own.

What it writes, and only when ``apply`` is run with the reviewed plan digest:
  * ``draft_picks.club_id`` on DraftGuru-owned rows whose ``club_name_raw`` is 'Brisbane',
    whose stored ``club_id`` IS NULL, and whose rule target is a club. Nothing else: not
    ``club_name_raw`` (a preserved source fact), no link column, no other row, no other table
    except one ``import_batches`` audit row (status, counts, the plan digest in ``notes``).
  * It never overwrites a non-NULL ``club_id``, never touches a row the rule leaves NULL, and
    refuses when an active ``data_overrides`` entry covers a row's club (the override, not the
    source, decides that row).

Subcommands (DSN from ``AFLDB_IMPORT_DATABASE_URL``; never printed):
  plan     --expect-database DB [--out FILE]       read-only; prints the plan and its sha256
  apply    --expect-database DB --expect-plan-sha256 SHA [--dry-run]
  verify   --expect-database DB                     read-only; exit 0 only if every row agrees
  rollback --expect-database DB --plan FILE --expect-plan-sha256 SHA [--dry-run]

Rerunning ``apply`` after a successful apply finds nothing to change and exits 0 without writing
(no batch row). ``rollback`` sets ``club_id`` back to NULL for exactly the plan's updated ids,
and only where each still holds the club the plan gave it.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

TOOL_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOL_DIR))

import import_draftguru as imp  # noqa: E402  (the single club rule; also sets tools/migration on sys.path)

PLAN_FORMAT = "afldb-issue379-brisbane-club-repair-plan/1"
TOOL = "repair_brisbane_clubs.py"
# DraftGuru prints the one 'brisbane' slug with the label 'Brisbane' (contract
# club_resolution.deliberate_null, measured 422/422 on annual-html-20260826). The stored row
# keeps the label in club_name_raw and not the slug, so the label selects the population.
LABEL, SLUG = "Brisbane", "brisbane"


class RepairRefused(RuntimeError):
    """The repair refused. Nothing has been written."""


def canonical(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def rule_entry(contract: dict) -> dict:
    for entry in contract["club_resolution"]["deliberate_null"]:
        if entry["club_slug"] == SLUG:
            return entry
    raise RepairRefused(f"the contract carries no deliberate_null entry for {SLUG!r}")


def assert_database(cur, expected: str) -> dict:
    cur.execute("SELECT current_database(), current_user, inet_server_port(), "
                "current_setting('server_version')")
    db, user, port, version = cur.fetchone()
    if db != expected:
        raise RepairRefused(f"connected to {db!r}, expected {expected!r}; nothing was read or written")
    return {"database": db, "user": user, "port": port, "server_version": version}


def build_plan(cur, *, lock: bool) -> dict:
    """The full plan, read with SELECT statements (FOR UPDATE when ``lock``)."""
    contract = imp.parser_mod.load_contract()
    club_slugs, deliberate_null = imp.load_club_rules(contract)
    entry = rule_entry(contract)
    if deliberate_null.get(SLUG) is None:
        raise RepairRefused(f"the contract gives {SLUG!r} no era_resolution; there is no rule to apply")

    source_id = imp.resolve_source_id(cur, imp.SOURCE_KEY)
    cur.execute("SELECT slug, id FROM clubs WHERE slug = ANY(%s)",
                (sorted({s for s in club_slugs}),))
    club_ids = dict(cur.fetchall())

    cur.execute(
        "SELECT id, player_url, draft_year, draft_kind, club_id FROM draft_picks "
        "WHERE source_id = %s AND club_name_raw = %s ORDER BY id"
        + (" FOR UPDATE" if lock else ""),
        (source_id, LABEL))
    rows = cur.fetchall()

    cur.execute("SELECT entity_key, override_values FROM data_overrides "
                "WHERE entity_type = 'draft_picks' AND is_active = true")
    club_overrides = {key for key, values in cur.fetchall()
                      if isinstance(values, dict) and values.get("club_slug") is not None}
    cur.execute("SELECT count(*) FROM data_edits WHERE table_name = 'draft_picks' "
                "AND row_id = ANY(%s)", ([r[0] for r in rows],))
    data_edits = cur.fetchone()[0]

    updates, unchanged, kept_null, problems = [], [], [], []
    matched: dict[tuple, int] = {}
    by_target: dict[str, int] = {}
    for pid, url, year, kind, stored in rows:
        key = (url, year, kind)
        if key in deliberate_null[SLUG]["keys"]:
            matched[key] = matched.get(key, 0) + 1
        try:
            target_slug = imp.resolve_club_slug(
                SLUG, draft_year=year, player_url=url, draft_kind=kind,
                club_slugs=club_slugs, deliberate_null=deliberate_null, where=f"draft_picks.id={pid}")
        except imp.ImportFailure as exc:
            problems.append(str(exc))
            continue
        if target_slug is not None and target_slug not in club_ids:
            problems.append(f"draft_picks.id={pid}: club {target_slug!r} is not in this database's clubs")
            continue
        target = club_ids.get(target_slug) if target_slug else None
        by_target[target_slug or "<NULL>"] = by_target.get(target_slug or "<NULL>", 0) + 1
        if f"{source_id}|{url}|{year}|{kind}" in club_overrides:
            problems.append(f"draft_picks.id={pid}: an active data_overrides entry sets this row's club")
            continue
        record = [pid, url, year, kind, target_slug, target]
        if stored == target:
            (kept_null if target is None else unchanged).append(record)
        elif stored is None:
            updates.append(record)
        else:
            problems.append(f"draft_picks.id={pid}: stored club_id {stored} differs from the rule's "
                            f"{target!r}; the repair never overwrites a stored club")
    try:
        imp.check_era_keys_matched({SLUG: deliberate_null[SLUG]}, matched)
    except imp.ImportFailure as exc:
        problems.append(str(exc))

    core = {
        "format": PLAN_FORMAT,
        "rule_sha256": sha256(canonical(entry)),
        "source_id": source_id,
        "clubs": {s: club_ids[s] for s in ("brisbane-bears", "brisbane-lions") if s in club_ids},
        "updates": updates,
        "kept_null": kept_null,
        "unchanged_ids": [r[0] for r in unchanged],
    }
    return {
        **core,
        "plan_sha256": sha256(canonical(core)),
        "population": len(rows),
        "by_rule_target": dict(sorted(by_target.items())),
        "updates_by_target": {s: sum(1 for u in updates if u[4] == s)
                              for s in sorted({u[4] for u in updates})},
        "data_edits_on_population": data_edits,
        "problems": problems,
    }


def describe(plan: dict, ident: dict) -> None:
    print(f"  target           : {ident['database']} as {ident['user']} (port {ident['port']}, "
          f"PostgreSQL {ident['server_version']})")
    print(f"  rule sha256      : {plan['rule_sha256']}")
    print(f"  population       : {plan['population']} DraftGuru rows labelled {LABEL!r}")
    print(f"  by rule target   : {plan['by_rule_target']}")
    print(f"  to update        : {len(plan['updates'])} {plan['updates_by_target']}")
    print(f"  already correct  : {len(plan['unchanged_ids'])}")
    print(f"  left NULL by rule: {len(plan['kept_null'])} "
          f"{[(r[0], r[1].rsplit('/', 2)[-2], r[2], r[3]) for r in plan['kept_null']]}")
    print(f"  data_edits rows on the population: {plan['data_edits_on_population']} (information)")
    for label, slug in (("Bears", "brisbane-bears"), ("Lions", "brisbane-lions")):
        ids = [u[0] for u in plan["updates"] if u[4] == slug]
        if ids:
            print(f"  {label} ids ({len(ids)}): {ids}")
    print(f"  plan sha256      : {plan['plan_sha256']}")
    for p in plan["problems"]:
        print(f"  PROBLEM: {p}")


def connect():
    from common import connect_pg, require_env
    return connect_pg(require_env("AFLDB_IMPORT_DATABASE_URL"))


def cmd_plan(args) -> int:
    pg = connect()
    try:
        with pg.cursor() as cur:
            cur.execute("SET TRANSACTION READ ONLY")
            ident = assert_database(cur, args.expect_database)
            plan = build_plan(cur, lock=False)
    finally:
        pg.rollback()
        pg.close()
    describe(plan, ident)
    if args.out:
        with open(args.out, "x", encoding="utf-8") as handle:
            handle.write(json.dumps({**plan, "target": ident}, indent=1, ensure_ascii=False) + "\n")
        print(f"  plan written     : {args.out}")
    print("PLAN: " + ("REFUSED" if plan["problems"] else "OK"))
    return 1 if plan["problems"] else 0


def apply_updates(cur, plan: dict) -> int:
    total = 0
    for slug in sorted({u[4] for u in plan["updates"]}):
        ids = [u[0] for u in plan["updates"] if u[4] == slug]
        club_id = plan["updates"][[u[4] for u in plan["updates"]].index(slug)][5]
        cur.execute(
            "UPDATE draft_picks SET club_id = %s WHERE id = ANY(%s) AND club_id IS NULL "
            "AND source_id = %s AND club_name_raw = %s",
            (club_id, ids, plan["source_id"], LABEL))
        if cur.rowcount != len(ids):
            raise RepairRefused(f"{slug}: updated {cur.rowcount} rows, planned {len(ids)}")
        total += cur.rowcount
    return total


def cmd_apply(args) -> int:
    pg = connect()
    try:
        with pg.cursor() as cur:                    # pre-check: read-only, no batch row yet
            cur.execute("SET TRANSACTION READ ONLY")
            ident = assert_database(cur, args.expect_database)
            plan = build_plan(cur, lock=False)
        pg.rollback()
        describe(plan, ident)
        if plan["problems"]:
            print("APPLY: REFUSED (plan problems; nothing written)")
            return 1
        if not plan["updates"]:
            print("APPLY: NOTHING TO APPLY (every row already agrees with the rule; nothing written)")
            return 0
        if plan["plan_sha256"] != args.expect_plan_sha256:
            print("APPLY: REFUSED (the current plan is not the reviewed plan; nothing written)")
            return 2

        if args.dry_run:
            with pg.cursor() as cur:
                locked = build_plan(cur, lock=True)
                if locked["plan_sha256"] != plan["plan_sha256"]:
                    raise RepairRefused("the plan changed between the check and the lock")
                n = apply_updates(cur, locked)
                after = build_plan(cur, lock=False)
            pg.rollback()
            print(f"DRY RUN: {n} rows would change; after-state to update = {len(after['updates'])}, "
                  f"problems = {len(after['problems'])}; rolled back, nothing written")
            return 0 if not after["updates"] and not after["problems"] else 1

        from common import import_batch
        note = (f"AFLDB-ISSUE-379 S4 (D-379-1) Brisbane club repair; plan sha256 "
                f"{plan['plan_sha256']}; rule sha256 {plan['rule_sha256']}")
        with import_batch(pg, imp.SOURCE_KEY, TOOL, "draft_picks", notes=note) as batch:
            with pg.cursor() as cur:
                assert_database(cur, args.expect_database)
                locked = build_plan(cur, lock=True)
                if locked["plan_sha256"] != plan["plan_sha256"] or locked["problems"]:
                    raise RepairRefused("the plan changed between the check and the lock")
                batch.records_read = locked["population"]
                batch.records_updated = apply_updates(cur, locked)
                after = build_plan(cur, lock=False)
                if after["updates"] or after["problems"]:
                    raise RepairRefused("the after-state does not agree with the rule")
            batch_id, updated = batch.id, batch.records_updated
        print(f"APPLY: COMMITTED {updated} rows; import_batches.id = {batch_id}")
        return 0
    except RepairRefused as exc:
        pg.rollback()
        print(f"APPLY: REFUSED ({exc})")
        return 1
    finally:
        pg.close()


def cmd_verify(args) -> int:
    pg = connect()
    try:
        with pg.cursor() as cur:
            cur.execute("SET TRANSACTION READ ONLY")
            ident = assert_database(cur, args.expect_database)
            plan = build_plan(cur, lock=False)
    finally:
        pg.rollback()
        pg.close()
    describe(plan, ident)
    ok = not plan["updates"] and not plan["problems"]
    print("VERIFY: " + ("RULE-CONSISTENT" if ok else "NOT CONSISTENT"))
    return 0 if ok else 1


def cmd_rollback(args) -> int:
    text = Path(args.plan).read_text(encoding="utf-8")
    plan = json.loads(text)
    if plan.get("format") != PLAN_FORMAT or plan.get("plan_sha256") != args.expect_plan_sha256:
        print("ROLLBACK: REFUSED (not the reviewed plan file)")
        return 2
    core = {k: plan[k] for k in ("format", "rule_sha256", "source_id", "clubs", "updates",
                                 "kept_null", "unchanged_ids")}
    if sha256(canonical(core)) != plan["plan_sha256"]:
        print("ROLLBACK: REFUSED (the plan file does not hash to its own plan_sha256)")
        return 2
    pg = connect()
    try:
        from common import import_batch

        # Identity first, read-only: import_batch() commits its audit row on entry, so the
        # assertion inside undo() alone would let a wrong DSN receive that row before refusing.
        with pg.cursor() as cur:
            cur.execute("SET TRANSACTION READ ONLY")
            assert_database(cur, args.expect_database)
        pg.rollback()

        def undo(cur) -> int:
            assert_database(cur, args.expect_database)
            ids = [u[0] for u in plan["updates"]]
            cur.execute("SELECT id, club_id FROM draft_picks WHERE id = ANY(%s) ORDER BY id FOR UPDATE", (ids,))
            stored = dict(cur.fetchall())
            wrong = [u[0] for u in plan["updates"] if stored.get(u[0]) != u[5]]
            if wrong:
                raise RepairRefused(f"{len(wrong)} planned rows no longer hold the planned club "
                                    f"(first: {wrong[:5]}); rollback would not be exact")
            n = 0
            for u in plan["updates"]:
                cur.execute("UPDATE draft_picks SET club_id = NULL WHERE id = %s AND club_id = %s "
                            "AND source_id = %s AND club_name_raw = %s",
                            (u[0], u[5], plan["source_id"], LABEL))
                n += cur.rowcount
            if n != len(ids):
                raise RepairRefused(f"rolled back {n} rows, planned {len(ids)}")
            return n

        if args.dry_run:
            with pg.cursor() as cur:
                n = undo(cur)
            pg.rollback()
            print(f"ROLLBACK DRY RUN: {n} rows would return to NULL; rolled back, nothing written")
            return 0
        note = f"AFLDB-ISSUE-379 S4 rollback of plan sha256 {plan['plan_sha256']}"
        with import_batch(pg, imp.SOURCE_KEY, TOOL, "draft_picks", notes=note) as batch:
            with pg.cursor() as cur:
                batch.records_read = len(plan["updates"])
                batch.records_updated = undo(cur)
            batch_id, n = batch.id, batch.records_updated
        print(f"ROLLBACK: COMMITTED {n} rows back to NULL; import_batches.id = {batch_id}")
        return 0
    except RepairRefused as exc:
        pg.rollback()
        print(f"ROLLBACK: REFUSED ({exc})")
        return 1
    finally:
        pg.close()


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("plan", "apply", "verify", "rollback"):
        p = sub.add_parser(name)
        p.add_argument("--expect-database", required=True)
        if name == "plan":
            p.add_argument("--out")
        if name in ("apply", "rollback"):
            p.add_argument("--expect-plan-sha256", required=True)
            p.add_argument("--dry-run", action="store_true")
        if name == "rollback":
            p.add_argument("--plan", required=True)
    args = ap.parse_args(argv)
    print(f"AFLDB-ISSUE-379 S4 Brisbane club repair: {args.cmd}")
    try:
        return {"plan": cmd_plan, "apply": cmd_apply, "verify": cmd_verify,
                "rollback": cmd_rollback}[args.cmd](args)
    except (RepairRefused, imp.ImportFailure) as exc:
        print(f"REFUSED: {exc}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
