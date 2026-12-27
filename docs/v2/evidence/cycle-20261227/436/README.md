# AFLDB-ISSUE-436: promotion procedure (27 December 2026)

The 26 December measurements ([record](../../cycle-20261226/436/README.md)) were reviewed, not repeated. The procedure is `docs/production-promotion.md` section 7.6, marked as an
owner choice that has not been made: **A** no step (recommended), **B** a read-only look, **C** always `ANALYZE`. A is today's behaviour. No promotion was run.

- **Consistent with ISSUE-440:** as `afldb_import` the importers never refreshed statistics, so nothing in the runbook relied on them. In section 8 `rebuild_derived.py` runs as the import role; after such imports autovacuum
  finished in 16 to 17 s on an isolated copy with `fsync` off (5 of 5).
- **Commands checked** on a rebuilt database without statistics, not on a `pg_restore`d candidate: B listed 36 of 36 tables over 50 rows; after C it listed none.
- **Correction to the 26 December proposal:** its query read `reltuples`, which stays -1 for a table without an index until it is analyzed, so it could miss one. Section 7.6 uses the row counters.
- **Still open for A:** production's autovacuum setting has not been read. Section 7.6 now gives the owner a read-only command for it.
