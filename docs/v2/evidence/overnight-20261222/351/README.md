# ISSUE-351 overnight preparation, 22–23 Dec 2026 (Stream A)

Branch `claude/on-351` from `origin/main` `4c39faa9`. Records only: no `src/`, `tools/`, `deploy/`, `tests/` or packet byte changed;
CAND-M `3439bb3f` untouched. No production contact by this stream (the production facts cited come from the coordinator's read-only
check, `D:\tmp\overnight-20261222\coord\PROD-LEDGER.md`, 22 Dec 22:27 AEDT). One read-only inspection of streamanator.

| File | What |
|---|---|
| `CHECKLIST.md` | every release item, classified (done / implementable / owner / production / scheduled / blocker) |
| `D-R2-OPTIONS.md` | endpoint options, controls vs Q1–Q5, threat scenarios, residual risks, owner-operated steps (not executed), decision texts |
| `RELEASE-PACK.md` | candidate identity re-derived, 118→119, rollback, backup, acceptance, Classic preservation, 410/367/376/383/384/404/408, placeholders |
| `SCHEDULE.md` | provisional 29/30/31 Dec schedules worked back from the deadline; the Wed 30 Dec owner procedure (not executed) |
| `OWNER-DECISIONS.md` | the owner questions (OD-1 to OD-14; OD-5 satisfied by the consolidated review) with options and recommendations |
| `STREAMANATOR-INSPECT-20261222.txt` | trimmed output of the read-only inspection (full copy on streamanator under `/mnt/ssd/afldb-overnight-20261222/A/`) |

Key findings: (0) the consolidated independent CAND-M review (coordinator, 23 Dec: READY-WITH-CONDITIONS, 0 CRIT/HIGH/MED, 11 LOW) satisfies RUNBOOK §5 item 8a; its five sitting conditions are folded in (CHECKLIST A16–A21, RELEASE-PACK §6a, OWNER-DECISIONS OD-12 to OD-14); (1) G0 acceptance needs production **Phase 4**, not only Phases 0–3; (2) streamanator's installed pull is the r9
version, so it cannot give G0 evidence even if its refusal were lifted; (3) no streamanator control satisfies Q1, Q2 or Q4, and a new
independent endpoint is not slower than any streamanator route; (4) the review tag still peels to `0ace82f6`, so §0a STOPs until it
is moved; (5) earliest genuinely achievable window: Wed 30 Dec 20:00–22:00 AEDT, only if the owner's production Phases 0–3 and the
endpoint are done by Sat 26 Dec.
