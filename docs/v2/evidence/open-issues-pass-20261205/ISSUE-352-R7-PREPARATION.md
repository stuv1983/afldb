# ISSUE-352 D-HO-7 (R7): preparation for the stale-database drop (PREPARED 5 Dec 2026; nothing run; earliest Thu 7 Jan 2027)

This adds only the two pieces the records require and do not yet hold. **Neither source below is disposal authority: both were written under Q5, which the owner set aside on 5 Dec 2026, and each now carries a SUPERSEDED notice at the disposal step. They supply names, sizes and command form only; the gate is §1 item 2 and §3 of this file.** The steps themselves are unchanged and come from two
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
2. **A fresh written disposal decision from the owner, given for R7 (§3). Q5 is NOT that decision and cannot be
   confirmed as it.** The owner decided this on 5 Dec 2026 (§5 item 1): all five databases are retained until the attended
   R7 sitting, and nothing may be dropped on the strength of Q5. An operator who holds only Q5 holds no disposal authority.
   *History, superseded, not an instruction:* Q5 (22 Nov) approved "drop the five stale databases after the first verified
   off-host copy" (`issues.md`, ISSUE-352 entry); later records kept them "pending a separate disposal decision"
   (`r6-kernel-check-20261122/README.md:128`; `DECISIONS-20261122d.md:65`); until 5 Dec this item offered the owner a choice
   between confirming Q5 and giving a new decision. That choice is closed.
3. **At least one verified off-host copy after A2.** Met: the scheduled copy was verified at G0 on 24 Nov, and the weekly
   verification restores of 25 Nov and 2 Dec were captured with their backups and 03:10 pulls (closeout
   `docs/v2/evidence/closeout-20261204/README.md` §6; `issues.md` ISSUE-352).
4. **A per-database record before any drop: size, owner, last activity, no connections.** The packet's probe
   (`OWNER-PACKET.md:248`) returns only size and `numbackends`. §2 is the missing record query.

The five databases are `afldb_prod_auth_recovery`, `afldb_prod_candidate_20260926-213225`, `afldb_prod_candidate_20260927-142540`,
`afldb_prod_pre_rebuild_20260907-234124` and `afldb_prod_pre_rebuild_20260928-101642`. Never touch `afldb_prod` or
`afldb_restore_test`.

## 2. Per-database record (read-only; the owner runs it on production at the sitting, before any drop)

**Update, 26 December 2026: executed on a disposable PostgreSQL 16, not on production: 10 of 10 checks passed ([record](../cycle-20261226/351/REHEARSALS.md), section 5).** Expect an empty `stats_reset`,
and so a HOLD, for any database whose statistics were never reset. The paragraph below is as written on 5 December.

**Status of this SQL: inspected, never executed.** It has been read statically (here and in review against PostgreSQL 16) but
has not been run on production, DEV or any other server, so its output shape is unconfirmed until the sitting.

Run it as `postgres`, because `pg_ls_dir` and `pg_stat_file` need superuser:

```sh
sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d postgres -P pager=off -c "
SELECT d.datname,
       d.oid,
       pg_get_userbyid(d.datdba)              AS owner,
       pg_database_size(d.oid)                AS bytes,
       s.numbackends                          AS connections,
       s.sessions,
       s.xact_commit,
       s.stats_reset,
       d.dattablespace,
       (SELECT max((pg_stat_file('base/' || d.oid || '/' || f, true)).modification)
          FROM pg_ls_dir('base/' || d.oid, true, false) AS f) AS last_file_write_base,
       d.datallowconn
  FROM pg_database d
  JOIN pg_stat_database s ON s.datid = d.oid
 WHERE left(d.datname::text, 10) = 'afldb_prod' OR d.datname = 'afldb_restore_test'
 ORDER BY d.datname;
SELECT oid, spcname, pg_tablespace_location(oid) AS location FROM pg_tablespace ORDER BY oid;"
```

The name filter is a literal prefix (`left(…, 10) = 'afldb_prod'`), not `LIKE`, because `_` in a `LIKE` pattern matches any
character. It lists `afldb_prod` itself as well as the five, which is expected; the acceptance check (§4) uses the same filter.

The owner pastes both outputs into the sitting record.

**Activity evidence is partial; record it, do not infer from it.**

- `last_file_write_base` is the newest modification time of a file under `base/<oid>`. It sees **writes only**: a read-only
  session leaves it unchanged. It also sees only the default-tablespace directory: if the second query lists any tablespace other
  than `pg_default` and `pg_global`, a database may hold relations there that this column cannot see. A NULL means `base/<oid>`
  is absent or unreadable and says nothing about where the files are. Autovacuum can also move it on an idle database.
- `sessions` (PostgreSQL 14 and later) counts sessions established to the database since `stats_reset`, read-only ones included,
  and `xact_commit` counts committed transactions over the same span. Both are meaningful only relative to `stats_reset`.
- `connections` is a point-in-time reading at the moment of the query, not a history.
- The second query is a **server-wide** tablespace inventory. It shows which tablespaces exist and where, not which database
  holds relations in them. Only `pg_default` and `pg_global` present means every database's files are under `base/` (or
  `global/`), so `last_file_write_base` covers them; any other tablespace means it may not, for any of the five.
- **Sessions the checks themselves create.** This query and the R0 probe connect only to `postgres`, so they add nothing to the
  five's `sessions`. Anything that connects to one of the five does: the optional `pg_dump -Fc` archive (§3), a `psql -d <name>`
  check, or a per-database query to find which tablespace its relations use. Run §2 first, before any of those; if one is run,
  record its database, time and purpose in the sitting record as a known cause.

Proceed only if, for each of the five:

- `connections` is 0;
- the name is exact;
- the size is close to the 21 Nov R0 probe figures (`R0-prod-probe-20261121T155246Z.txt:200-204`, repeated in `KITS-20261122.md:111-114`). Any large change is a STOP;
- the owner has recorded in writing that the activity evidence is resolved. **HOLD** (no drop) until then whenever any of these
  holds: `last_file_write_base` is NULL; the second query lists a tablespace other than `pg_default` and `pg_global`;
  `stats_reset` is NULL or later than the 21 Nov R0 probe; or `sessions` is non-zero with no known cause. The owner resolves a
  HOLD in writing, per database, by one of: an explanation that names the cause (for example a recorded check from the list
  above, a located directory for a NULL, or a per-database check, itself recorded, showing no relation outside `pg_default`);
  or an explicit acceptance of the shorter evidence window after a `stats_reset`; or by not dropping that database. Name, size
  and zero connections alone never establish that a database is unused. The disposal decision itself (D-HO-7) stays pending (§5).

## 3. Approval text (missing for R7; R5 and R6 have theirs at `OWNER-PACKET.md:421` and `:479`)

"I confirm D-HO-7 as the written disposal decision for the five stale production databases named in OWNER-PACKET §R7
[optionally: after one encrypted `pg_dump -Fc` archive of each, kept at ________]. I approve dropping them at an attended sitting
on ________, after the per-database record (ISSUE-352 R7 preparation §2) shows no connections and the expected names and sizes, and after I have resolved in writing any activity HOLD it raises."

## 4. Acceptance

As `OWNER-PACKET.md:490`: the probe lists only `afldb_prod` and `afldb_restore_test`. Run it with the literal-prefix filter of §2
(`left(datname::text, 10) = 'afldb_prod' OR datname = 'afldb_restore_test'`) rather than the packet's `LIKE 'afldb_prod%'`
(`OWNER-PACKET.md:248`), so an unrelated name such as `afldbXprod…` cannot fail the check. D-HO-7 is ISSUE-352's only unmet
criterion, so this acceptance allows the issue to be resolved.

## 5. Ambiguities for the owner (D-HO-7 stays pending)

**Item 1 decided 5 Dec 2026 (owner):** Q5 is **not** the D-HO-7 disposal decision; a fresh written disposal decision is
required. All five databases are retained until the attended R7 sitting, where the §2 evidence is reviewed, and any database
whose activity remains unexplained is retained. Items 2 and 3 (R7 after R6; archive first) are not decided, and D-HO-7 stays
pending. Record: `README.md`, "Owner decisions, 5 Dec 2026".

1. **Is Q5 the written disposal decision?** *Answered 5 Dec 2026: no (above). The points below are the dated history of the question, not an option.*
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
