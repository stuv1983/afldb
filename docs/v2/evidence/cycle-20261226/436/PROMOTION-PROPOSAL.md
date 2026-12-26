# Proposal for the promotion runbook (not applied)

`docs/production-promotion.md` is unchanged. This is an owner decision.

**Measured** (isolated restore of a DEV dump, 7 repeats, [README](README.md) section 3.1): straight after `pg_restore` no table has planner statistics. One of 39 workload
items is then materially slower (matching a batch of 24 names, 1,073 against 56 ms), some pages take 30 to 50 ms longer, and 7 to 10 of 98
validation tests fail on time limits. Autovacuum removed that in 10 to 34 s without help (48 s in one further restore, R10). **Not measured:** production's hardware, its
autovacuum settings and its timing. The runbook has several operator steps between the candidate restore (section 6) and the swap (section 8).

**How firm this is:** read literally, the rule registered before the measurement gives "justified, as `ANALYZE`", because one cold query timed out in 2 of 7
blocks after autovacuum and in none after `ANALYZE`. The conclusion "not justified as a requirement" uses amendments A6 and A7, which were
written after part of the data had been seen. The repeat they call for (R10, 10 rounds) did not confirm the difference. See
[README](README.md) section 3.4.

| Option | What | Consequence |
|---|---|---|
| **A (recommended)** | No new step | Relies on autovacuum being on and finishing before the swap, as measured here |
| B | One read-only look at the candidate before the swap (below); run `ANALYZE` as the owner role only if it lists a table | Seconds. Turns the assumption in A into a check, but adds a runbook step |
| C | Always `ANALYZE` the candidate after section 7 | About 3 s of CPU here. A standing step that the measurement does not justify |

`VACUUM` is not proposed: it showed no material gain over `ANALYZE` on a restored copy, because `pg_restore` builds the indexes after the load.

The look for option B, run as `afldb_owner` (tables of more than 50 rows without statistics; checked on a small disposable database, not on a promotion
candidate):

```sql
SELECT c.relname, c.reltuples FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.reltuples > 50
  AND NOT EXISTS (SELECT 1 FROM pg_stats s WHERE s.schemaname = n.nspname AND s.tablename = c.relname);
```

If the decision is deferred, nothing changes: option A is the behaviour today.
