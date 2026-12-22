# ISSUE-351 overnight preparation, 22–23 Dec 2026 (Stream A)

Branch `claude/on-351` from `origin/main` `4c39faa9`. Records only: no `src/`, `tools/`, `deploy/`, `tests/` or packet byte changed;
CAND-M `3439bb3f` untouched. No production contact by this stream (the production facts cited come from the coordinator's read-only
check, `docs/v2/evidence/overnight-20261222/coord/PROD-LEDGER.md`, 22 Dec 22:27 AEDT). One read-only inspection of streamanator.

| File | What |
|---|---|
| `CHECKLIST.md` | every release item, classified (done / implementable / owner / production / scheduled / blocker) |
| `D-R2-OPTIONS.md` | endpoint options, controls vs Q1–Q5, threat scenarios, residual risks, owner-operated steps (not executed), decision texts |
| `RELEASE-PACK.md` | candidate identity re-derived, 118→119, rollback, backup, acceptance, Classic preservation, 410/367/376/383/384/404/408, placeholders |
| `SCHEDULE.md` | provisional 29/30/31 Dec schedules worked back from the deadline; the Wed 30 Dec owner procedure (not executed) |
| `OWNER-DECISIONS.md` | the owner questions (OD-1 to OD-15 and OD-7a; OD-5 satisfied by the consolidated review) with options and recommendations |
| `STREAMANATOR-INSPECT-20261222.txt` | trimmed output of the read-only inspection (full copy on streamanator under `/mnt/ssd/afldb-overnight-20261222/A/`) |

Key findings: (0) the consolidated independent CAND-M review (coordinator, 23 Dec: READY-WITH-CONDITIONS, 0 CRIT/HIGH/MED, 11 LOW) satisfies RUNBOOK §5 item 8a; its five sitting conditions are folded in (CHECKLIST A16–A21, RELEASE-PACK §6a, OWNER-DECISIONS OD-12 to OD-14); (1) G0 acceptance needs production **Phase 4**, not only Phases 0–3; (2) streamanator's installed pull is the r9
version, so it cannot give G0 evidence even if its refusal were lifted; (3) no streamanator control satisfies Q1, Q2 or Q4, and a new
independent endpoint is not slower than any streamanator route; (4) the review tag still peels to `0ace82f6`, so §0a STOPs until it
is moved; (5) earliest achievable window with zero slips: Wed 30 Dec 19:30–22:00 AEDT (cutoff 21:00), only if the owner's production
Phases 0–3 (with the E1 pull switch) and the endpoint are done by Sat 26 Dec evening; the last date that still meets 1 Jan is Mon 28
evening, for Thu 31 13:30 (the one cut-off table: SCHEDULE.md §3.1).

Independent review RA of this pack at `0ae9e48b` (ACCEPT-WITH-FIXES: 0 CRIT, 2 HIGH, 11 MED, 5 LOW): every HIGH, MED and LOW is
applied in the following commit (disposition table in the stream's return). The two HIGH: (H-1) Phase 3 would silently end the only
nightly off-host copy, so the same owner session now switches streamanator's pull to the published directory (SCHEDULE C2, CHECKLIST
B5a); (H-2) a Phase 0 power cycle is in substance the reboot ISSUE-351 holds NO-GO, so OD-4 no longer recommends it. Found while
fixing M-2: CAND-M's build refuses below 6 GB free and 2,100 MB MemAvailable, so the OD-14 floor is now 10 GB / 2,400 MB.
