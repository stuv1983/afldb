# ISSUE-351, cycle 23 Dec 2026 (b) evening (Stream R): OD-12 decision, migration 120 vs CAND-M, blocker refresh

Branch `claude/c23b-351` from `main` `79c755ae`. **Records only.** CAND-M `3439bb3f` and its tag are untouched; no packet,
migration or verifier byte changed; no production contact; no owner decision recorded as made (OD-12 is not accepted).
Read-only DEV access (as `afldb_app`, aggregates only) and DB-free tooling runs in `/mnt/ssd/afldb-cycle-20261223b/R` on
streamanator, both authorised for this cycle.

| File | What |
|---|---|
| `OD-12-DECISION.md` | the owner decision on migration 119's grant to production `afldb_app`: original justification (ISSUE-385/379 F-002, owner "Approve 119"), whether CAND-M needs it (application no; release mechanics yes), the exact columns, sensitivity on DEV, consumers on CAND-M and `main` (ISSUE-419, migration 120), six options with their release consequences (119's bytes cannot change; narrowing = a later migration, no new candidate), recommendation, signature text |
| `DEV-CHARACTERISATION.md`, `dev-readonly/` | how DEV's two tables were characterised as `afldb_app`, read-only: queries, wrapper and outputs (one token masked after capture, stated) |
| `MIGRATION-120-VS-CANDM.md`, `repro/` | **HIGH: migration 120 on `main` makes RUNBOOK row 5a STOP** (the F-001 inventory guard), reproduced DB-free on streamanator; fix A′ for the dated revision; every other release check, pin and rollback step shown unaffected |
| `RELEASE-BLOCKERS-20261223b.md` | the blocker list refreshed for the evening instruction: what it decides, the new items N1–N4, the 30/31 Dec reading |

Also on this branch: commit `2a075c44` applies review RR2's LOW-1..LOW-3 (and I-1, I-2) wording corrections to
`../../cycle-20261223/351/` and regenerates its `SHA256SUMS`.

Citations are `file:line` at CAND-M `3439bb3f` unless marked `main` (`79c755ae`). The packet's `scripts/` tree `7eacd2bc` is
identical at `SREV4` `bb6bcb24` and `main`.
