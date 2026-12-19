# ISSUE-388 P6: fourth owner checkpoint, decisions (18 December 2026)

Recorded by the main session from the owner's message. Wording kept as given.

## Owner decisions

1. C1: ACCEPTED.
2. C2: NOT AUTHORISED.
3. C3: DEFERRED.
4. /draft/2024 excessive row heights: GRADED LOW, non-blocking.
5. Footy Record: APPROVED READY.
6. Club Archive: APPROVED READY.
7. Stats Desk: APPROVED READY, conditional on C1 being promoted to DEV and passing final verification.
8. Classic: REMAINS LIVE.

## Next work, as authorised

Proceed with the controlled promotion of C1. Before pushing: verify the exact branch and commit ancestry; confirm a clean
working tree or explicitly account for every outstanding change; preserve the separate E8 evidence and `isr-proof.cjs` changes;
confirm `a557e41b` and `dbbfd32e` are the intended commits; do not include unrelated or uncommitted files.

Then: push the authorised branch; create or update the PR; obtain the required merge checks; merge the approved C1 changes;
prepare a DEV deployment; **stop before deploying and request the owner's confirmation.**

Required verification after the DEV deployment: all four workers serve the intended commit; Stats Desk edge indicators work
correctly; no new MEDIUM findings; regression tests pass; Classic comparison remains clean; Footy Record and Club Archive remain
unaffected; Classic remains LIVE; no design becomes LIVE; production remains untouched.

Not authorised: C2, C3, further cosmetic remediation, any production deployment.

## Done under this authority (18 December 2026)

- Branch `claude/issue-388-p6` pushed `b0697008..dbbfd32e` (commits `a557e41b`, `dbbfd32e` only).
- PR #76 opened and merged by one head-guarded API call (sha `dbbfd32e`): `origin/main` = `8cac2953a4a6f1b7acdc9803f43cfde3e8f8f09d`,
  parents `51818f4b` + `dbbfd32e`, tree `38a007ee` = PR head tree.
- DEV not deployed. Stopped for the owner's deploy confirmation.

## Later steps (19 December 2026)

- C1 DEV deploy, owner-confirmed: DEV serves `8cac2953a4a6-lGt3nUklaZtsbW2xsln5s` (Classic) after a verified backup; rollback
  `3208d9297130-xT7plZUB6SQmhSgDQYl_E`. Evidence `results/c1dev-*`.
- Decision 7's condition: signed-in Stats Desk preview on DEV, ALL PASS (`results/c1dev-sd-preview-20261219/README.md`); admin 21
  deactivated by the owner and verified.
- Final readiness decision: `OWNER-DECISIONS-20261219-READINESS.md` (Footy Record, Club Archive and Stats Desk READY; Classic the only
  LIVE design).
