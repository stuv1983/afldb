# ISSUE-387 option B: live install handoff (PENDING; not run)

Written 8 Dec 2026, 17:00 AEDT, before the pull it depends on. Nothing in this file has been executed on the live kit.
The operator runs it on or after Wed 9 Dec 2026, once the 03:10 AEDT pull has ended, with the owner available to confirm the
alarm email.

## 0. Authority

Owner, 8 Dec 2026 (verbatim):

> I approve ISSUE-387 option B using the revised installer at docs/v2/evidence/owner-packet-20261208/i387-install.sh from commit
> 0da4fe66, SHA-256 435e7245a73b5ca839eb8a032a015ef5edbbfa3df2c46b1584feb12e7357abff. This replaces the previous installer
> approval. I approve its built-in restoration of the verified old kit if the replacement check or deliberate test fails.

Owner conditions for the run (same message, summarised; the message is quoted in full in [README.md](README.md) §1):

- the Wed 9 Dec 2026 03:10 AEDT pull ended `rc=0`; the gate file hashes to `50f27a21…` and prints `VERDICT GO`; not in minutes :15–:19;
- the installed old kit and the replacement match their full reviewed hashes;
- `I387_REHEARSAL_DIR` and `I387_REHEARSAL_FROM` are cleared; the target is `~/afldb-ops`; the first output line names no rehearsal;
- the installer runs **once**. If it is interrupted or its result is unclear: inspect, keep the backup, no blind retry
  (the one exception, a minute-only refusal, is in §0a);
- the fault harness (`review-fixes-20261208/i387/install-test-*.sh`) is **not** run (re-review R-03: its case S14 aims at the real directory);
- record the pull result, the gate verdict, the installer exit code, the final installed hash and the deliberate-test result.

### 0a. Owner instruction of 8 Dec 2026 (late): one retry after a minute-only refusal

Given with the publication approval (PR #38, merged as `088f4333`). It keeps the approval and the attended handoff above, and
it answers the question left open in the Step D exit table. Verbatim:

> Keep the existing ISSUE-387 approval and attended handoff. At the next attended opportunity after the Wednesday 9 December
> 03:10 AEDT pull, verify that pull ended rc=0, record whether it backfilled the 8 December dump for ISSUE-352, and use the
> pinned gate. Proceed only on VERDICT GO and outside minutes :15–:19.
>
> I authorise one later invocation after a minute-only refusal if the handoff evidence shows the installer exited before any
> write or deliberate test, the installed old hash is unchanged, and all gates are rechecked and pass. If execution started or
> its state is uncertain, inspect and report before retrying. Keep ISSUE-387 open until the deliberate test, my confirmation of
> the alarm email and the next scheduled :17 run are recorded.

How it applies here:

- **A minute-only refusal** is installer exit 4 (`STOP … the minute is inside :15-:19` or `… is now inside :15-:19`), or exit 10
  where the gate failed on G6 (minute) alone. Nothing else counts: exits 2, 3, 5 and 6, exit 10 on any other gate (G5 included),
  and exits 7 and 9 are outside this authorisation and go to the owner as the Step D table says.
- **Before the one later invocation, all of these must hold and be recorded:**
  1. `install.log` shows the STOP line, `INSTALLED NOW` naming the OLD kit and `INSTALLER_EXIT=4` (or `10` with G6 the only
     failing gate), and no backup, rename, crontab or deliberate-test line;
  2. the read-only state block under "If the run was interrupted" shows the installed file at
     `c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896`, no `state/afldb-settle-check.sh.pre-387*`, no
     `.afldb-settle-check.sh.i387-*`, no rig left under `/mnt/ssd/afldb/workspaces/i387-install-test-*`, and no installer process;
  3. Step B is run again in full: the pull `END … rc=0` still stands and the gate prints `PASS` on G1 to G6 and `VERDICT GO`;
  4. the three staged files in `$W` still hash to §1 (Step C's `sha256sum` line; `$W` is reused, not recreated). Keep the first
     log: `mv install.log install-refused.log` before the second run.
- **One** later invocation, by Step D, started between :22 and :08. A second refusal of any kind, or any other outcome, is
  reported to the owner; there is no third run.
- **If execution started or the state is uncertain** (anything in item 1 or 2 does not hold, the log is missing or cut short, or
  the first line says `REHEARSAL`): inspect with the read-only block, report, and do not retry.
- ISSUE-387 stays open until the deliberate test, the owner's confirmation of the alarm email and the next scheduled :17 run
  are all recorded (§4).

## 1. Pins (full values)

| File | Source in git | sha256 |
|---|---|---|
| installer, revision 2 | `0da4fe66:docs/v2/evidence/owner-packet-20261208/i387-install.sh` | `435e7245a73b5ca839eb8a032a015ef5edbbfa3df2c46b1584feb12e7357abff` |
| gate | `0da4fe66:docs/v2/evidence/closeout-20261208/i387/install-gate.sh` | `50f27a21b215d36ad973ec0248c4e14d2140b52c7648b8a3635d2a1adc96d6fc` |
| replacement (new script) | `c9edcd15:deploy/afldb-settle-check.sh` | `8e3afb35d384e21e74a10910b80dd8724cf61d88e72d16d2fdec3f83e8954c56` |
| installed old kit | streamanator `/home/arm/afldb-ops/afldb-settle-check.sh` | `c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896` |

All four were re-derived on 8 Dec at 16:50 AEDT (the first three from git objects, the fourth read on the host; README §3).

## 2. Steps

Workstation, Git Bash, in `D:\dev\afldb-i379`. `SSH` is the DEV key form (the `streamanator` alias is broken).

```bash
SSH="ssh -o BatchMode=yes -o ConnectTimeout=15 -i $HOME/.ssh/afldb_dev arm@10.0.40.100"
SCP="scp -o BatchMode=yes -i $HOME/.ssh/afldb_dev"
W=/mnt/ssd/afldb/workspaces/i387-live-20261209
```

### Step A. Take the three files from git objects and check them (workstation; writes only a temp directory)

```bash
S=$(mktemp -d)
git cat-file blob 0da4fe66:docs/v2/evidence/owner-packet-20261208/i387-install.sh      > "$S/i387-install.sh"
git cat-file blob 0da4fe66:docs/v2/evidence/closeout-20261208/i387/install-gate.sh    > "$S/install-gate.sh"
git cat-file blob c9edcd15:deploy/afldb-settle-check.sh                               > "$S/afldb-settle-check.sh"
( cd "$S" && sha256sum -c --strict <<'EOF'
435e7245a73b5ca839eb8a032a015ef5edbbfa3df2c46b1584feb12e7357abff  i387-install.sh
50f27a21b215d36ad973ec0248c4e14d2140b52c7648b8a3635d2a1adc96d6fc  install-gate.sh
8e3afb35d384e21e74a10910b80dd8724cf61d88e72d16d2fdec3f83e8954c56  afldb-settle-check.sh
EOF
)
```

Expected: three `OK` lines. Anything else: STOP.

### Step B. Read the pull result and the gate (streamanator; read-only)

```bash
$SSH 'date "+%F %T %Z"; grep -E "run=2026-12-(08T(1[6-9]|2)|09)" ~/afldb-ops/state/offhost-pull.log | cut -c1-150;
      echo "old kit: $(sha256sum < ~/afldb-ops/afldb-settle-check.sh)"; ls -la ~/afldb-ops/state | grep -c pre-387'
$SSH 'env -u AFLDB_OPS_DIR -u FROM -u AFTER bash -s' < "$S/install-gate.sh"; echo "gate exit $?"
```

Expected:

- the pull lines are one run: `BEGIN run=2026-12-08T16:10:…Z-<pid>`, `OUTPUT … done: N newly verified, 0 pending, 0 failed`,
  a `VERIFIED … dump=afldb_prod-20261209-<hhmmss>.dump …` line and `END run=2026-12-08T16:10:…Z-<pid> rc=0`; no `END` with
  another `rc` after it. (N is 2 if production still holds the 8 Dec dump, which the missed 8 Dec pull never copied; 1 if not. The filter and the
  gate were tried on 8 Dec at 16:52 AEDT: no line yet, and `VERDICT NO-GO` on G2 to G4 as expected,
  [i387/gate-before-pull.out](i387/gate-before-pull.out).)
- `old kit: c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896`; the pre-387 count is `0`;
- gate: `PASS` on G1 to G6, then `VERDICT GO`, `gate exit 0`.

Read the two INFO lines:

- `352: 8 Dec dump backfilled …` or `NOT in the off-host copy`: record it under ISSUE-352 either way. It does not gate 387.
- `alarms.log entries after 2026-12-07T23:33:13Z: N`. On 8 Dec 16:50 AEDT the newest entry was 2026-12-06T02:24:33Z, so N was 0.
  If N is not 0, read those entries (`$SSH 'tail -n 40 ~/afldb-ops/state/alarms.log'`) and understand them before going on.

If the pull has no `rc=0` END, or G2 or G3 fails: **do not install.** The old kit stays; the pull is investigated under ISSUE-352.
A NO-GO only on G6 (minute) or G5 (a settle line over 90 min old just before a :17 run) means wait and read the gate again.

### Step C. Stage the three files (streamanator; a new directory outside `~/afldb-ops`)

```bash
$SSH "test ! -e $W && mkdir $W" && $SCP "$S/i387-install.sh" "$S/install-gate.sh" "$S/afldb-settle-check.sh" arm@10.0.40.100:$W/
$SSH "cd $W && sha256sum i387-install.sh install-gate.sh afldb-settle-check.sh"
```

Expected: the three full hashes of §1. If `$W` already exists, STOP and look at it: it means an earlier attempt.

### Step D. The install: ONE run

Start it when the local minute is between :22 and :08 (the installer refuses :15–:19 itself, twice; this keeps clear of them).

```bash
$SSH "cd $W && env -u I387_REHEARSAL_DIR -u I387_REHEARSAL_FROM nohup bash i387-install.sh afldb-settle-check.sh install-gate.sh > install.log 2>&1; echo \"INSTALLER_EXIT=\$?\" >> install.log; cat install.log"
```

`nohup` and the log file are the re-review's answer to R-01 (the installer has no signal trap): a dropped SSH session cannot kill
the run part-way, and the output survives on the host. They do not change the installer's bytes or its arguments.

Check, in this order:

1. **First line:** `== <UTC> ISSUE-387 install (revision 2), run <TS>, target /home/arm/afldb-ops`, with nothing after the path.
   If it says `REHEARSAL`, this was not the live install: record it, change nothing, and find where the variable came from.
2. **Last lines:** `RESULT …`, `INSTALLED NOW: …`, `BACKUP: …`, `== done <UTC> EXIT <n>`, `INSTALLER_EXIT=<n>`.

| Exit | Meaning | Do |
|---|---|---|
| 0 | `RESULT INSTALLED and tested`; `INSTALLED NOW` says the NEW reviewed script `8e3afb35…`; `BACKUP` is the old kit | Step E |
| 2, 3, 4, 5, 6, 10 | nothing was installed; `INSTALLED NOW` says the OLD kit `c6467ff4…`; this run's own copy, staged file and rig are removed | record the STOP text. Exit 4, or exit 10 on G6 alone (a minute-only refusal): the owner has authorised **one** later invocation under the conditions of §0a. Every other case, G5 included: report to the owner before any further run |
| 7 | the replacement check, the crontab check or the deliberate test failed; **rolled back** to the verified old kit (owner-approved) | no re-run. Keep `state/afldb-settle-check.sh.pre-387` and the rig; report the `ROLLBACK because:` line to the owner |
| 9 | rollback failed or was not attempted; the installed file is **not** a verified old kit | owner now: cron runs the installed file at :17. Read `INSTALLED NOW` and `BACKUP`; restore by hand only from a backup that hashes to `c6467ff4…` |

### If the run was interrupted, or the output is missing or unclear

Do not run the installer again. Read the state first:

```bash
$SSH 'cd ~/afldb-ops && date "+%F %T %Z" && sha256sum afldb-settle-check.sh && stat -c "%U:%G %a" afldb-settle-check.sh;
      ls -la state/afldb-settle-check.sh.pre-387* .afldb-settle-check.sh.i387-* 2>&1;
      sha256sum state/afldb-settle-check.sh.pre-387 2>&1; ls -d /mnt/ssd/afldb/workspaces/i387-install-test-* 2>&1;
      for d in /mnt/ssd/afldb/workspaces/i387-install-test-*/state; do ls -la "$d"; cat "$d/settle-catchup.log" 2>/dev/null; done;
      tail -n 3 state/settle-check.log; pgrep -af i387-install || echo "no installer process"'
$SSH "cat $W/install.log"
```

| Installed hash | pre-387 copy | What happened | Do |
|---|---|---|---|
| `c6467ff4…` (old) | absent | stopped before the backup | report; a fresh run needs the owner's word |
| `c6467ff4…` (old) | present, `c6467ff4…` | stopped between the backup and the rename, or rolled back | **keep the copy**; report. Gate G1 refuses a re-run while it exists; removing it is the owner's decision |
| `8e3afb35…` (new) | present, `c6467ff4…` | installed; the deliberate test may not have run. A rig `settle-catchup.log` with "hourly runs were missed" shows that it did | keep everything; report. Whether to leave the new script in place untested, test it by hand or restore the copy is the owner's decision |
| anything else | any | unknown bytes | owner now; the verified copy, if it hashes to `c6467ff4…`, is the only restore source |

### Step E. After exit 0

1. **Owner receipt:** the owner confirms that one email "AFLDB monitor gap detected at <UTC> (from streamanator)" arrived, with
   "… 180 min ago (limit 120 min): hourly runs were missed" and **no** pull finding. Record the owner's words.
2. **Next :17 run** (read after it):

   ```bash
   $SSH 'cd ~/afldb-ops/state && date "+%F %T %Z" && tail -n 2 settle-check.log && ls -la settle-catchup.log settle-catchup-pull.alarmed 2>&1;
         sha256sum ../afldb-settle-check.sh afldb-settle-check.sh.pre-387; tail -n 3 alarms.log | cut -c1-160'
   ```

   Expected: a new `…:17:0xZ rc=0 AFLDB_SETTLE_STATUS OK` line; no `settle-catchup.log` and no `settle-catchup-pull.alarmed` in
   the live state (neither exists unless a finding was raised); installed `8e3afb35…`; copy `c6467ff4…`.
3. Compare the installer's `== before` and `== after` hash blocks. `alarms.log` should hash the same. If it changed, the real
   `alarm-email.sh` writes to the live log when called (not known from the repository, REVIEW.md §4): record it.
4. **Keep** `state/afldb-settle-check.sh.pre-387`. After the receipt, the rig `…/i387-install-test-<TS>` may be removed (the
   procedure says so); copy `install.log` into `docs/v2/evidence/closeout-20261208b/i387/live/` first. `$W` is 30 KB and can stay
   until the record is committed.

## 3. What to record

In `docs/v2/evidence/closeout-20261208b/i387/live/` and the ISSUE-387 entry:

- the 9 Dec pull lines (START to END) and their `rc`;
- the gate output in full, with `VERDICT GO` and the gate file's hash;
- `install.log` in full: the first line, the installer's exit code, `INSTALLED NOW` (final installed hash), `BACKUP`;
- the deliberate test's exit and the two temp logs the installer prints;
- the owner's receipt of the email, verbatim;
- the next :17 run's line;
- the ISSUE-352 INFO line (8 Dec dump backfilled or not).

## 4. Closing ISSUE-387

Criterion (`issues.md`, ISSUE-387): "the chosen option implemented, reviewed and installed with a deliberate test (for B: a
simulated stale log raises the alarm and the owner confirms receipt)". The procedure adds step 4, the next :17 run.

Resolve only when **all** hold: exit 0; installed hash `8e3afb35…`; the deliberate test exited 1 with the gap finding; the owner
confirmed the email; the next :17 run logged `rc=0` with no catch-up finding. Until the owner's receipt is recorded the issue
stays open, even after a clean install.

Stay visible after closure (not conditions of it): A-02 (marker never cleared; written without an alarm command; reproduced
8 Dec, README §4), R-01 to R-03 (installer and harness, LOW), option A (an outside liveness check, with ISSUE-351's endpoint).

## 5. Prompt for a fresh session

> Run the ISSUE-387 live install on streamanator by `docs/v2/evidence/closeout-20261208b/I387-LIVE-INSTALL-HANDOFF.md` (branch
> `claude/records-20261208`). The owner's approval of installer `435e7245…57abff` is quoted in §0. Do steps A to E in order, stop
> where the file says stop, run the installer once (one later run only under §0a, after a minute-only refusal), do not run the
> fault harness, and record the results listed in §3. I am
> available to confirm the alarm email. Do not push.
