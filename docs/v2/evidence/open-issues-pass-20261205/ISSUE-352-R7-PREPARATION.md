# ISSUE-352 D-HO-7 (R7): preparation for the stale-database drop (PREPARED 5 Dec 2026; nothing run; earliest Thu 7 Jan 2027)

This adds only the two pieces the records require and do not yet hold. The steps themselves are unchanged and come from two
places:

- OWNER-PACKET §R7 (`docs/v2/evidence/backlog-20261121/OWNER-PACKET.md:482-490`), the only R7 section the records have ever held.
  It was added in `35a690ea` on 21 Nov; `git log -S'## R7'` finds no other.
- The D-HO-7 paragraph inside §R3 of `docs/v2/evidence/backlog-20261121/kits/KITS-20261122.md:110-115`, which gives the exact
  names, the sizes and the `dropdb` form.

**Broken reference (dated 22 Nov, left as written):** `r6-kernel-check-20261122/README.md:132` cites "`kits/KITS-20261122.md` §R7".
The kits file has never had an §R7. Read that citation as the two sources above. This preparation relies only on them.

**Authoritative names and sizes:** the R0 read-only probe output
`docs/v2/evidence/backlog-20261121/R0-prod-probe-20261121T155246Z.txt`, lines 190-194 (connections, all 0) and 200-204 (bytes),
taken 2026-11-21T15:52:46Z. The kits sizes match it byte for byte.

## 1. What R7 still requires (from the records)

`r6-kernel-check-20261122/README.md:126-132` lists four prerequisites:

1. **An attended owner sitting on or after Thu 7 Jan 2027.**
2. **The owner's written disposal decision.** Q5 (22 Nov) approved "drop the five stale databases after the first verified
   off-host copy" (`issues.md`, ISSUE-352 entry). Later records keep them "pending a separate disposal decision"
   (`r6-kernel-check-20261122/README.md:128`; `DECISIONS-20261122d.md:65`). The owner must either confirm that Q5 is that written
   decision or give a new one (§3).
3. **At least one verified off-host copy after A2.** Met: the scheduled copy was verified at G0 on 24 Nov, and the weekly
   verification restores of 25 Nov and 2 Dec were captured with their backups and 03:10 pulls (closeout
   `docs/v2/evidence/closeout-20261204/README.md` §6; `issues.md` ISSUE-352).
4. **A per-database record before any drop: size, owner, last activity, no connections.** The packet's probe
   (`OWNER-PACKET.md:248`) returns only size and `numbackends`. §2 is the missing record query.

The five databases are `afldb_prod_auth_recovery`, `afldb_prod_candidate_20260926-213225`, `afldb_prod_candidate_20260927-142540`,
`afldb_prod_pre_rebuild_20260907-234124` and `afldb_prod_pre_rebuild_20260928-101642`. Never touch `afldb_prod` or
`afldb_restore_test`.

## 2. Per-database record (read-only; the owner runs it on production at the sitting, before any drop)

Run it as `postgres`, because `pg_ls_dir` and `pg_stat_file` need superuser:

```sh
sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d postgres -P pager=off -c "
SELECT d.datname,
       d.oid,
       pg_get_userbyid(d.datdba)              AS owner,
       pg_database_size(d.oid)                AS bytes,
       s.numbackends                          AS connections,
       s.xact_commit,
       s.stats_reset,
       (SELECT max((pg_stat_file('base/' || d.oid || '/' || f, true)).modification)
          FROM pg_ls_dir('base/' || d.oid, true, false) AS f) AS last_file_write,
       d.datallowconn
  FROM pg_database d
  JOIN pg_stat_database s ON s.datid = d.oid
 WHERE d.datname LIKE 'afldb_prod%' OR d.datname = 'afldb_restore_test'
 ORDER BY d.datname;"
```

The owner pastes the output into the sitting record. "Last activity" is `last_file_write`, the newest modification time of any
file in the database's directory. It assumes the default tablespace; a NULL means the directory is elsewhere, and that should
be recorded, not guessed.

Proceed only if, for each of the five:

- `connections` is 0;
- the name is exact;
- the size is close to the 21 Nov R0 probe figures (`R0-prod-probe-20261121T155246Z.txt:200-204`, repeated in `KITS-20261122.md:111-114`). Any large change is a STOP.

Autovacuum can touch an idle database's files, so a recent `last_file_write` alone is not a STOP. Record it and judge it.

## 3. Approval text (missing for R7; R5 and R6 have theirs at `OWNER-PACKET.md:421` and `:479`)

"I confirm D-HO-7 as the written disposal decision for the five stale production databases named in OWNER-PACKET §R7
[optionally: after one encrypted `pg_dump -Fc` archive of each, kept at ________]. I approve dropping them at an attended sitting
on ________, after the per-database record (ISSUE-352 R7 preparation §2) shows no connections and the expected names and sizes."

## 4. Acceptance

Unchanged (`OWNER-PACKET.md:490`): the probe lists only `afldb_prod` and `afldb_restore_test`. D-HO-7 is ISSUE-352's only unmet
criterion, so this acceptance allows the issue to be resolved.

## 5. Ambiguities for the owner (D-HO-7 stays pending)

1. **Is Q5 the written disposal decision?**
   - Q5 (22 Nov) said to drop the five databases after the first verified off-host copy, and that condition has been met.
   - The same day's round-2 decision 5 (`DECISIONS-20261122c.md:62-72`) postponed R7 and retained the five "meanwhile".
   - Round 3 (`DECISIONS-20261122d.md:65`; `r6-kernel-check-20261122/README.md:128-130`) made them "pending a separate disposal decision".
2. **Does R7 wait for R6?**
   - `DECISIONS-20261122c.md:70` placed R7 at "the first Tuesday slot after R6", and R6 is NO-GO with no date.
   - The later `r6-kernel-check-20261122/README.md:128-130` gives only "on or after Thu 7 Jan 2027" and does not mention R6.
   - `blockers.md` records no order among the release, R6, R7, the 348 load and the R8 capture.
3. **Archive first?** OWNER-PACKET §R7 offers an optional encrypted `pg_dump -Fc` of each database before the drop, and no record decides it.
4. **Names.**
   - Q5 as asked named two of the databases by wildcard (`afldb_prod_candidate_*`, `afldb_prod_pre_rebuild_*`; `OWNER-PACKET.md:151-152`).
   - The exact five come from the R0 probe and are repeated unchanged in the kits and in `DECISIONS-20261122c.md:71-72`.
   - The R7 commands drop "each exact name the probe printed", so a sixth name matching a wildcard at the sitting would need the owner's explicit word.
