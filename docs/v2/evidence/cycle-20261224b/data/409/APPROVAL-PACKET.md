# AFLDB-ISSUE-409: approval packet for the shared DEV correction

**Prepared and rehearsed; NOT approved and NOT run.** It writes to `afldb_dev` only: 436 `match_coaches` rows (season 2026) and 1 `import_batches` row, in
one transaction. No existing row changes. Production is not involved (it has had these rows since 4 Nov 2026).

## Approval sentence

> I approve the ISSUE-409 correction of the shared DEV database `afldb_dev`: 436 new 2026 `match_coaches` rows and one `import_batches` row, using
> `i409-dev.sh` at checkout `5ef8bff7963cba1c97b2c1dedf727fb336c2be3e`, provided the fresh plan reports new-rows digest
> `4e7ca699128b60afb6969f9f0d503ac118dd6a216a1d622755ba13a2cf12e808`. If verification fails I approve the exact rollback in this packet.

The plan **digest** cannot be approved in advance: a plan expires after 24 hours and is tied to its own backup. The **new-rows digest** is what stays the
same, and it fixes exactly which coach goes to which side of which match. Today's plan `de1d4f82…` proves the path; it is not for later use.

## Pins

| | |
|---|---|
| Checkout (code that writes) | `5ef8bff7963cba1c97b2c1dedf727fb336c2be3e` |
| `core.tar` | `9a989fdcf7177cff24bbedcd0ee4559b772ebc452c05dab331e128859e4db080`, at `/mnt/ssd/afldb/workspaces/afldb-issue333-o2-20261104/in/core.tar` |
| Target | `afldb_dev`, OID 202860, system identifier 7673872117032104869, cluster `16/main`, ledger 120 (`120_data_issue_adjudications.sql`) |
| Expected plan | `NEW-ROWS 436 MATCHES 218`, new-rows digest as above, `REHEARSAL False`; stored `match_coaches` 32045, `coaches` 386, `matches2026` 218, `coachOverrides` 17 |
| Per coach | Beveridge 25, Carr 23, Clarkson 23, Cox 25, Fagan 27, Fraser 16, Hardwick 23, King 24, Kingsley 23, Longmuir 27, Lyon 23, McQualter 23, McRae 24, Mitchell 25, Nicks 25, B. Scott 11, C. Scott 25, Solomon 12, Voss 9, Yze 23 |

## Preconditions

1. The approval above, in writing.
2. No deployment, migration, restore or other DEV writer in progress. Host time outside 02:30 to 05:44 (the script refuses inside it) and no pending reboot
   (`ls /var/run/reboot-required` must fail) if the run could reach 15:45Z.
3. If the ledger, OID or a stored count above differs, the script or the reader stops: the packet must be re-made, not adjusted.

## Commands (on streamanator, as `arm`; each phase is one command)

```bash
S=<checkout of the merge carrying this file>/docs/v2/evidence/cycle-20261224b/data/409/scripts
E=/mnt/ssd/afldb-409-dev/evidence-dev
bash $S/i409-dev.sh prep /mnt/ssd/afldb/workspaces/afldb-issue333-o2-20261104/in/core.tar     # PASS: PREP-OK
bash $S/i409-dev.sh capture                                                                # PASS: CAPTURE-OK   (read-only on DEV)
bash $S/i409-dev.sh verify                                                                 # PASS: VERIFY-OK    (private cluster on 55990)
bash $S/i409-dev.sh plan                                                                   # PASS: PLAN-OK and every "Expected plan" figure above
PLAN=$(ls $E/plan-*.json | tail -1)
bash $S/i409-dev.sh state "$PLAN" baseline                                                 # PASS: VERDICT-OK baseline
bash $S/i409-dev.sh approve "$PLAN" "<where the owner's approval is recorded>" <expiry, YYYY-MM-DDTHH:MM:SSZ, before the plan's EXPIRES>
bash $S/i409-dev.sh apply "$PLAN"                                                          # THE WRITE. PASS: OUTCOME COMMITTED_VERIFIED (exit 0)
bash $S/i409-dev.sh state "$PLAN" present                                                  # PASS: VERDICT-OK present
bash $S/i409-dev.sh stop-verify
```

## STOP rules

- Any phase that does not print its PASS line: stop there. Everything before `apply` has written nothing to DEV.
- `NEW-ROWS-DIGEST` or any expected figure differs: do not approve the plan.
- `apply` exit 1 (`REFUSED_BEFORE_MUTATION`) or 2 (`ROLLED_BACK`): nothing was kept. Do not run it again; read the reason.
- `apply` exit 3 to 5, or a lost connection: the outcome is unknown. **Run `state "$PLAN"` first**; it answers BASELINE or PLANNED RESULT PRESENT. Never
  re-run `apply` to find out. If `state` says UNDETERMINED (exit 6), the writer session is still alive: wait and run `state` again.

## Verification after the write

- `state … present` (above) compares every stored row with the plan.
- `/coaches/josh-carr-243` shows 23 games, 7–16–0; `/coaches/josh-fraser-293` shows 16 games, 12–3–1, 1 final. Immediate.
- `/coaches` within 1 hour, `/clubs/port-adelaide` and `/records/coaches` within 24 hours (cached pages), or at once after the next normal deploy. An old
  figure there before that is not a failure.

## Rollback

```bash
DIGEST=<PLAN-DIGEST printed by the plan phase>
bash $S/i409-dev.sh rollback "$PLAN" "$DIGEST" "<reference>"              # check only: always rolls back, prints "nothing written"
bash $S/i409-dev.sh rollback "$PLAN" "$DIGEST" "<reference>" --commit     # PASS: ROLLBACK COMMITTED, then state … baseline
```

It deletes exactly the batch and its 436 rows, and refuses if the stored state is anything other than exactly this plan's result (for example, after an
administrator edits a 2026 assignment). It needs the plan file, so keep `/mnt/ssd/afldb-409-dev`. Last resort, only if this refuses and the owner decides
so: the whole-database restore in [`../dev-restore/README.md`](../dev-restore/README.md), from the dump `capture` made.

## If it is not approved

DEV keeps showing 2026 coaches as not recorded. Nothing else depends on it, and a later rebuild from the pinned baseline would fill them.
