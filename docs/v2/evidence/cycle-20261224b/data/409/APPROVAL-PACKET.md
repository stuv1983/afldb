# AFLDB-ISSUE-409: approval packet for the shared DEV correction

> **Update, 26 December 2026: approved by the owner and run once, `COMMITTED_VERIFIED`.** Record: [cycle-20261226/409](../../../cycle-20261226/409/README.md). The text below is as prepared.

**Prepared and rehearsed; NOT approved and NOT run.** The command blocks below were run in order, taken from this text, on a private copy
([`results/packet-rehearsal.txt`](results/packet-rehearsal.txt)); the `sudo`, `systemctl` and `curl` lines were not. It writes to `afldb_dev` only: 436 `match_coaches` rows (season 2026) and 1 `import_batches` row, in
one transaction. No existing row changes. Production is not involved (it has had these rows since 4 Nov 2026).

## Approval sentence

> I approve the ISSUE-409 correction of the shared DEV database `afldb_dev`: 436 new 2026 `match_coaches` rows and one `import_batches` row, with new-rows
> digest `4e7ca699128b60afb6969f9f0d503ac118dd6a216a1d622755ba13a2cf12e808`, using the three scripts pinned by SHA-256 in this packet and the ceremony code at
> `5ef8bff7963cba1c97b2c1dedf727fb336c2be3e`. If verification fails I approve the exact rollback in this packet.

The whole-database restore at the end is **not** covered by this sentence: it needs its own approval.

The plan **digest** cannot be approved in advance: a plan expires after 24 hours and is tied to its own backup. The **new-rows digest** is what stays the
same, and it fixes exactly which coach goes to which side of which match. `plan`, `approve` and `apply` themselves refuse any other new-rows digest.

## Pins

| | |
|---|---|
| Packet scripts | commit `cf34d81222581b3c060bce804164c5f9a2846006` (in the history of `main` once this branch is merged) |
| `i409-dev.sh` | SHA-256 `fbb19d681efc85b4e31be668155197086728375ffcadf0c6079bf4b31f489657` |
| `i409-rollback.py` | SHA-256 `bcc58a9d8b450a724a818b320078c50ff7534582d9e53ffe495a43edaf54df6c` (`rollback` refuses any other) |
| `dev-restore.sh` | SHA-256 `94f49224de022209bbdfadbb8af01f5d1e4d434c05c4e39f7c1a6e4724f53e83` (`capture` refuses any other) |
| Ceremony code (what writes) | `5ef8bff7963cba1c97b2c1dedf727fb336c2be3e`, checked out clean by `prep` and checked at every phase |
| `core.tar` | `9a989fdcf7177cff24bbedcd0ee4559b772ebc452c05dab331e128859e4db080`, at `/mnt/ssd/afldb/workspaces/afldb-issue333-o2-20261104/in/core.tar` |
| Target | `afldb_dev`, OID 202860, system identifier 7673872117032104869, cluster `16/main`, ledger 120 (`120_data_issue_adjudications.sql`) |
| Expected plan | `NEW-ROWS 436 MATCHES 218`, new-rows digest as above, `REHEARSAL False`; stored `match_coaches` 32045, `coaches` 386, `matches2026` 218, `coachOverrides` 17 |
| Per coach | Beveridge 25, Carr 23, Clarkson 23, Cox 25, Fagan 27, Fraser 16, Hardwick 23, King 24, Kingsley 23, Longmuir 27, Lyon 23, McQualter 23, McRae 24, Mitchell 25, Nicks 25, B. Scott 11, C. Scott 25, Solomon 12, Voss 9, Yze 23 |

## Preconditions

1. The approval above, in writing.
2. No deployment, migration, restore or other DEV writer in progress. Host time outside 02:30 to 05:44 (the script refuses inside it) and no pending reboot
   (`ls /var/run/reboot-required` must fail) if the run could reach 15:45Z.
3. **The serving release is not pinned.** `capture` and `apply` print it: record it. Any release may be serving, so a deployment before the run changes
   nothing here, provided the ledger is still 120 and the database is the one pinned above (both checked). A deployment between `capture` and `apply` is fine
   too, if it ran no migration.
4. If the ledger, OID or a stored count above differs, the script or the reader stops: the packet must be re-made, not adjusted.

## Commands (on streamanator, as `arm`, in one shell; one phase at a time)

```bash
# 1. the pinned scripts
O=/mnt/ssd/afldb-409-dev; export I409_OPS=$O
install -d -m 700 $O && git clone -q --no-checkout https://github.com/stuv1983/afldb.git $O/packet && git -C $O/packet checkout -q --detach cf34d81222581b3c060bce804164c5f9a2846006
S=$O/packet/docs/v2/evidence/cycle-20261224b/data; E=$O/evidence-${I409_PROFILE:-dev}; B=$O/backup-${I409_PROFILE:-dev}
sha256sum -c <<EOF
fbb19d681efc85b4e31be668155197086728375ffcadf0c6079bf4b31f489657  $S/409/scripts/i409-dev.sh
bcc58a9d8b450a724a818b320078c50ff7534582d9e53ffe495a43edaf54df6c  $S/409/scripts/i409-rollback.py
94f49224de022209bbdfadbb8af01f5d1e4d434c05c4e39f7c1a6e4724f53e83  $S/dev-restore/scripts/dev-restore.sh
EOF
# PASS: three "OK" lines
bash $S/409/scripts/i409-dev.sh prep /mnt/ssd/afldb/workspaces/afldb-issue333-o2-20261104/in/core.tar       # PASS: PREP-OK
```

```bash
# 2. backup, restore fingerprint (facts.txt), restore check, plan. Read-only on DEV
bash $S/409/scripts/i409-dev.sh capture                                      # PASS: CAPTURE-OK, after two FACTS-OK lines
bash $S/409/scripts/i409-dev.sh verify                                       # PASS: VERIFY-OK (private cluster on 55990)
bash $S/409/scripts/i409-dev.sh plan                                         # PASS: PLAN-OK and every "Expected plan" figure above
PLAN=$(ls $E/plan-*.json | tail -1)
bash $S/409/scripts/i409-dev.sh state "$PLAN" baseline                       # PASS: VERDICT-OK baseline
```

```bash
# 3. approval and the write
REF="<where the owner's approval is recorded>"; EXP=$(date -u -d '+3 hours' +%FT%TZ)
bash $S/409/scripts/i409-dev.sh approve "$PLAN" "$REF" "$EXP"                # PASS: APPROVAL-OK
bash $S/409/scripts/i409-dev.sh apply "$PLAN"                                # THE WRITE. PASS: OUTCOME COMMITTED_VERIFIED (exit 0)
bash $S/409/scripts/i409-dev.sh state "$PLAN" present                        # PASS: VERDICT-OK present
bash $S/409/scripts/i409-dev.sh stop-verify
```

`capture` takes the fingerprint before and after the dump and refuses if they differ, because then something wrote to DEV in between (the Brownlow settle runs
every 5 minutes). Set a new `I409_BDIR` (and `B` to the same path) and run it again. The timers need not be stopped for this.

`stop-verify` may print "server does not shut down" after a minute (seen in the rehearsal). It concerns the private verification cluster only and finishes by itself;
`ss -ltn | grep 55990` then prints nothing.

## STOP rules

- Any phase that does not print its PASS line: stop there. Everything before `apply` has written nothing to DEV.
- Another new-rows digest is refused by the script (exit 6). If any other expected figure differs: do not approve the plan.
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
# 4. exact rollback
DIGEST=$(bash $S/409/scripts/i409-dev.sh show "$PLAN" | sed -n 's/^PLAN-DIGEST //p')
bash $S/409/scripts/i409-dev.sh rollback "$PLAN" "$DIGEST" "$REF"            # check only: always rolls back. PASS: ROLLBACK CHECK OK (nothing written)
bash $S/409/scripts/i409-dev.sh rollback "$PLAN" "$DIGEST" "$REF" --commit   # PASS: ROLLBACK COMMITTED
bash $S/409/scripts/i409-dev.sh state "$PLAN" baseline                       # PASS: VERDICT-OK baseline
```

It deletes exactly the batch and its 436 rows, and refuses if the stored state is anything other than exactly this plan's result. So it stops being available
once somebody edits a 2026 assignment, or a nightly settle changes a 2026 match, a coach or a coach override or adds an `import_rejections` row: decide soon
after the write. Exit 3 means the connection failed during the commit: run `state` first. It needs the plan file, so keep `/mnt/ssd/afldb-409-dev`.

### Last resort: whole-database restore (own approval; only if the exact rollback refuses)

**Everything written to `afldb_dev` after `capture` is lost**, by anyone: administrator edits and decisions, sessions, audit rows, settled results. The site is
down from the first line to the last. Read [`../dev-restore/README.md`](../dev-restore/README.md) first.

**Not rehearsed, know this before approving it:** `candidate` and `swap` call `sudo -u postgres psql` inside the script. In the rehearsal those calls went to the private
copy's own superuser, so the sudo path itself has never been run. Neither have the `sudo systemctl` and `systemctl` lines or the `curl` health check.

```bash
# 5. restore the dump that capture made
DR=$S/dev-restore/scripts/dev-restore.sh; DUMP=$(ls $B/afldb_dev-*.dump); SHA=$(sed -n 's/  afldb_dev-.*\.dump$//p' $B/SHA256SUMS)
sudo systemctl stop afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer afldb.service
systemctl is-active afldb.service afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service    # PASS: inactive three times
bash $DR candidate $DUMP $SHA $B/facts.txt                                   # PASS: CANDIDATE-OK <stamp> (fingerprint equal, … lines)
STAMP=$(ls $B/facts.txt.*.diff | tail -1 | grep -oE '[0-9]{8}t[0-9]{6}')
bash $DR swap $STAMP                                                         # PASS: SWAP-OK
bash $DR facts afldb_dev $B/facts-restored.txt && cmp $B/facts.txt $B/facts-restored.txt    # PASS: FACTS-OK, and no output from cmp
sudo systemctl start afldb.service && curl -s http://127.0.0.1:3100/api/health                 # PASS: "status":"ok","database":"ok"
sudo systemctl start afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer
```

If `candidate` or `swap` does not print its PASS line, do not go on: `afldb_dev` is unchanged, so start the service and timers again (last two lines), unless
`swap` printed the "NO afldb_dev" message; then run the command it names first. The old plan is refused on the restored database (new OID).

## If it is not approved

DEV keeps showing 2026 coaches as not recorded. Nothing else depends on it, and a later rebuild from the pinned baseline would fill them.
