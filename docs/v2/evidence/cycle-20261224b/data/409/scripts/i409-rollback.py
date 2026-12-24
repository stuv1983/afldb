#!/usr/bin/env python3
"""AFLDB-ISSUE-409: exact reversal of ONE applied I333 plan. Called by `i409-dev.sh rollback`; DSN in AFLDB_GAP029_WRITE_DSN (afldb_import).

    i409-rollback.py <checkout> <plan.json> <plan digest> <owner reference> [--commit]

It reuses the reviewed writer's own code (read_state, classify, identity proof, write accounting). In one transaction: lock the same three tables; require
the live state to classify as exactly the plan's applied result (so any later change to those rows, to coaches, to coach overrides or to an older batch
refuses); delete the 436 rows that carry this plan's batch id and that batch row; require the state to equal the plan baseline and the transaction to have
written exactly that. Later import_batches rows of other tools are kept. Without --commit it does all of this and rolls back.
Exit: 0 done, 2 refused or rolled back, 3 the connection failed during COMMIT (outcome unknown: run `state`).
"""
import json
import os
import sys
from pathlib import Path

args = [a for a in sys.argv[1:] if a != "--commit"]
commit = "--commit" in sys.argv[1:]
if len(args) != 4 or not args[3].strip():
    sys.exit(__doc__)
checkout, plan_file, digest, reference = args
sys.path.insert(0, str(Path(checkout) / "tools" / "migration"))
import add_match_coaches_2026 as w  # noqa: E402
import issue333_o2_common as oc  # noqa: E402
import psycopg  # noqa: E402

COMMITTING = False
EXPECTED = {"public.import_batches": [0, 0, 1], "public.match_coaches": [0, 0, w.EXPECT_NEW]}


def main() -> int:
    global COMMITTING
    plan = json.loads(Path(plan_file).read_text(encoding="utf-8"))
    w.plan_body_ok(plan)
    if plan["digest"] != digest:
        raise oc.Refused("the digest given is not this plan's")
    conn = psycopg.connect(os.environ["AFLDB_GAP029_WRITE_DSN"], autocommit=False, application_name=w.APP_NAME)
    try:
        with conn.cursor() as cur:
            oc.configure_writer(cur)
            oc.prove_write_identity(cur, plan["target"], w.LOCKED)
            cur.execute("LOCK TABLE public.match_coaches, public.coaches, public.import_batches IN SHARE ROW EXCLUSIVE MODE")
            before = w.read_state(cur)
            seen, problems = w.classify(plan, before)
            if seen != "applied":
                raise oc.Refused(f"the live state is not exactly this plan's applied result ({seen}): {problems[:3]}")
            batch = next(int(r[0]) for r in before["importBatches"] if int(r[0]) > plan["baseline"]["importBatches"]["maxId"] and r[2] == w.TOOL)
            cur.execute("DELETE FROM match_coaches WHERE import_batch_id = %s", (batch,))
            rows = cur.rowcount
            cur.execute("DELETE FROM import_batches WHERE id = %s AND tool = %s", (batch, w.TOOL))
            seen, problems = w.classify(plan, w.read_state(cur))
            writes = oc.transaction_writes(cur)
            if rows != w.EXPECT_NEW or seen != "unchanged" or writes != EXPECTED:
                raise oc.Refused(f"post-state is not the plan baseline: {seen} {problems[:3]}; writes {writes}")
        if commit:
            COMMITTING = True
            conn.commit()
            COMMITTING = False
            print(f"ROLLBACK COMMITTED: batch {batch} and its {rows} match_coaches rows removed; state equals the plan baseline; reference: {reference}")
        else:
            conn.rollback()
            print(f"ROLLBACK CHECK OK (nothing written): would remove batch {batch} and its {rows} match_coaches rows")
        return 0
    finally:
        conn.close()                                   # an open transaction is rolled back


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except oc.Refused as exc:
        print(f"ROLLBACK REFUSED, nothing written: {exc}")
        raise SystemExit(2)
    except Exception as exc:  # noqa: BLE001 -- class only; a driver message may name the host
        if COMMITTING:
            print(f"ROLLBACK OUTCOME UNKNOWN ({type(exc).__name__} during COMMIT): it may or may not have been committed. Run `state` before anything else.")
            raise SystemExit(3)
        print(f"ROLLBACK FAILED ({type(exc).__name__}) before COMMIT: nothing was committed. Run `state` before anything else.")
        raise SystemExit(2)
