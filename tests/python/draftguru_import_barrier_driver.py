#!/usr/bin/env python3
"""AFLDB-ISSUE-439 -- runs the REAL DraftGuru importer with one deterministic pause.

Used only by "administrator decisions made while an import runs" in
``tests/integration/draftguru-import.test.ts``; a helper, not a suite.

    python draftguru_import_barrier_driver.py {lock_draft_persons|apply_authority|replay_admin_overrides|sync_backlog_issues} KEY
                                              -- <importer argv>

Before the named importer function runs, the importer's own session asks for the shared advisory lock
``(780439, KEY)``. The test holds it exclusively, sees the importer waiting in ``pg_locks``, does what it needs to do and
releases it: no sleep decides the order. ``lock_draft_persons`` is after the first reload guard and before any lock
(AFLDB-ISSUE-443; ``draftguru_reload_guard_db_driver.py --pause`` uses it too); ``apply_authority`` is after the live decisions were read and before anything is
written; ``replay_admin_overrides`` is after every source row was written; ``sync_backlog_issues`` is after every link write and before the commit. Nothing else is changed.

Never run against a database that is not an isolated ``_test`` copy.
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools" / "rebuild" / "draftguru"))
sys.path.insert(0, str(ROOT / "tools" / "migration"))

import common                                       # noqa: E402
import import_draftguru as imp                      # noqa: E402

BARRIER_NAMESPACE = 780439
POINTS = {"lock_draft_persons": imp, "apply_authority": imp, "replay_admin_overrides": common, "sync_backlog_issues": imp}


def pause_before(point: str, key: int) -> None:
    if point not in POINTS:
        raise SystemExit(f"unknown pause point {point}")
    original = getattr(POINTS[point], point)

    def paused(cur, *args, **kwargs):               # a cursor or a connection; both execute()
        cur.execute("SELECT pg_advisory_xact_lock_shared(%s, %s)", (BARRIER_NAMESPACE, key))
        return original(cur, *args, **kwargs)

    setattr(POINTS[point], point, paused)


def main(argv: list[str]) -> int:
    if len(argv) < 3 or argv[0] not in POINTS or argv[2] != "--":
        raise SystemExit(f"usage: {{{'|'.join(POINTS)}}} KEY -- <importer argv>")
    pause_before(argv[0], int(argv[1]))
    return imp.main(argv[3:])


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
