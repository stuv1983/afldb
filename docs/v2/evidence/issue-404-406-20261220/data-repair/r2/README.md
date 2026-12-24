# ISSUE-408 verify step, packet revision 2

Status: written and rehearsed on synthetic data, 24 Dec 2026 (AFLDB-ISSUE-362 D-362-3). NOT run against DEV or production. It needs an
independent review before use, and running it on production needs the owner's approval like the rest of the packet.

Why: the first revision printed md5 fingerprints, some of them over `auth_users` and `auth_sessions` rows, into transcripts that were
then committed. Revision 2 keeps the same comparisons and never shows a fingerprint.

| File | Role |
|---|---|
| `i408-verify.sh` | runs the SQL, keeps the baseline, prints counts and EQUAL / DIFFER, decides the verdict |
| `01-hof-verify-r2.sql` | `../01-hof-verify.sql` with fingerprints sent to a host-only file |
| `02-coach-verify-r2.sql` | `../02-coach-verify.sql` with the same change |
| `SHA256SUMS` | pins these three and the six unchanged `../*-PROD-*.sql` files; the script checks it on every run |

The six apply and rollback files have the SHA-256 recorded on 23 Dec 2026
(`docs/v2/evidence/cycle-20261223b/open-issues/release-data-rehearsal/ev/00-pin.txt`). The two old verify files stay byte-identical.

## What changed in the SQL

- Every fingerprint expression, column list, filter and ordering is unchanged (`diff ../01-hof-verify.sql 01-hof-verify-r2.sql`).
- The HOF file also counts whether the repair is in place: target rows holding the values the repair recorded (10), its active overrides
  (6) and its link decision (1). The first version of r2 lacked this and passed when nothing had been applied.
- The actor's id and state are still shown; the address is not. The script reads the address from `../00-actor-PROD-apply.sql`.
- The coach file now stops on a wrong database. Before, it only printed `false`.
- Either file stops if run by hand without the host-only output file.

## Before use

- r2 is not in the production candidate `3439bb3f`. Copy the whole `data-repair/` directory from the `main` commit that merged it, name that
  commit in the sitting record, and run `sha256sum -c SHA256SUMS` in `r2/` on the host (9 OK).
- The headers of `../01-hof-PROD-apply.sql` and `../01-hof-PROD-rollback.sql` still tell the operator to run `01-hof-verify.sql`. That comment
  is superseded; the files are unedited because their hashes are pinned. Do not run either old verify file on production.

## Use (on the database host, as `afldb_owner`, PG* environment)

    bash i408-verify.sh baseline hof   --db afldb_prod --state-dir /absolute/dir      # before the HOF apply
    bash i408-verify.sh compare  hof   --db afldb_prod --state-dir /absolute/dir --expect applied
    bash i408-verify.sh baseline coach --db afldb_prod --state-dir /absolute/dir      # after HOF is verified, actor present
    bash i408-verify.sh compare  coach --db afldb_prod --state-dir /absolute/dir --expect applied

After a rollback use `--expect unchanged`. The directory is created 0700 if absent and must be outside any Git work tree.

| Exit | Meaning |
|---|---|
| 0 | PASS, or baseline taken |
| 1 | FAIL: a comparison is not as required |
| 2 | wrong arguments |
| 3 | NOT COMPARED: missing, stale (over 12 hours; `--max-age-min`), foreign, damaged or badly protected baseline; SQL error; wrong database. Never a pass |

What PASS proves:

| Command | PASS means |
|---|---|
| `compare hof --expect applied` | The repair is in place (0 to 10 rows, 0 to 6 overrides, 0 to 1 link decision) and no row outside its targets changed |
| `compare coach --expect applied` | The five tables the repair writes to changed, and only on target rows |
| either, `--expect unchanged` | Nothing compared has changed since the baseline |

The HOF check compares each row with the repair's own audit record. The intended values themselves are asserted by the apply file; read the ten
printed rows against the effect table as well.

## Limits

- Order matters. The coach apply changes tables the HOF comparison covers, so finish `compare hof` first.
- `auth_sessions (all)` and `auth_users` DIFFER if anyone signs in or an account changes between baseline and compare. That was already so.
  Explain it before going on; do not retake the baseline to get past it.
- The baseline file holds fingerprints. Delete it on the host after the packet closes. Never copy or commit it.
- The checksum in the baseline finds damage, not a deliberate forgery by the same host user.

Rehearsal: `docs/v2/evidence/cycle-20261224b/362/packet-r2/`.
