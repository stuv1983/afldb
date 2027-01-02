# When the writer guard lasts longer than the sitting (D-R5, review finding A11)

ISSUE-351, C8 r13, 2 January 2027 (first version: C8 r9). What 6 hours, a day, two days and a week mean, and the attended checklist: [decision paper](../cycle-20261230e/351/ROLLBACK-DECISION-PAPER.md). **A proposal. Neither the guard nor anything here is approved for production.** Commands and blocks: [RUNBOOK](RUNBOOK.md) §4d.

## The rule in short

* The guard may be cleared by its own command in two states only: **nothing was migrated** (ledger 118, `7d92042f` serving), or **CAND serves and was accepted** (ledger 119).
* In every other state the clear refuses, and that is intended: the database is at 119 while the older release serves.
* Nothing ends the guard by time, by a reboot or by a lost session.
* So imports and admin edits can stay refused for longer than a sitting. That must be **decided**, not discovered: the owner writes a decision in the sitting record **before the sitting is closed, and
  at the latest at 18:00 of the same day**, before the first nightly job.

## What works and what does not while the guard is set

| | While the guard is set |
|---|---|
| Public pages, search, sign-in, telemetry | work (roles `afldb_app`, `afldb_auth`) |
| Backups, the off-host copy, row N | work (`afldb_backup`). A dump does not carry the guard |
| Migrations | work (`afldb_owner`) |
| Nightly AFL API import, the Brownlow settle (AFL Tables is retired: its unit ends without doing anything) | **refused at the login**; nothing is half written |
| E-mail intake | files are still received and stored. **Promotion is refused.** Files of match results and of player statistics get a validation error ("authority … could not be read") and must be validated again afterwards |
| Admin edits of statistics, matches, draft, awards, links and similar | **refused**; the page shows an error and saves nothing |
| GAP-029 stages, from any checkout | refused at the login, if they use the connection of `afldb_import` |

**Backlog, not loss.** Each AFL API run reads the whole season from its source, so one good run after the clear brings the data up to date. What is really lost is what only the source shows at
one moment (a value that is later overwritten there) and the time of the editors. Outside the season that is close to nothing; in the season a missed match night is visible on the site the next day.

## The eight cases

"Clear" is the guard's own command. "Interruption" is a **proposal**: the longest time before the owner must have decided again.

| Case | Application / database / role | Clear permitted? | What to do | Owner decides | Interruption |
|---|---|---|---|---|---|
| **A** ended before the migration | 7d92042f / 118 / suspended | yes, `clear aborted` | if row 5a had begun: first the refs (RUNBOOK §4a, "5a bracket": A1 again, or `m119-refs`), because A1 needs the guard. Then `G state`, `G clear aborted <TOKEN>`, row 15w, reconciliation list | nothing | the sitting only |
| **B** migration tried, rolled back | 7d92042f / 118 / suspended | yes, `clear aborted`, after `G state` shows ledger 118 | as A. The migration is one transaction: it is there or it is not. If the ledger cannot be read, wait | whether to try again today | the sitting only |
| **C** 119 is in, the new release was not activated (build, host gate or promote failed) | 7d92042f / 119 / suspended | **no** | best: finish the same sitting (rows 6 to 9). Otherwise the guard stays; section "Longer than one night" | go on, or stop with a date for the next sitting | until 18:00 the same day, then a decision |
| **D** the new release serves, acceptance failed | CAND / 119 / suspended | **no**: the evidence cannot be made | repair and repeat the row before the `decide-by` time (RUNBOOK §4a), or roll back: case E. Application and ledger agree here, so the data risk of D-R5 is not present; but an unaccepted release may still be rolled back, and then it is | keep or roll back | the `decide-by` time |
| **E** application rolled back | 7d92042f / 119 / suspended | **no** | the guard was set **before** the rollback (RUNBOOK row Rg; the rollback refuses otherwise) and stays. After an emergency rollback without a database: `G set 119` the moment it answers. Section "Longer than one night" | the date of the next sitting; whether jobs must run before it | until 18:00 the same day, then a decision |
| **F** the operator's session was lost | as it was / unknown until read / suspended | first read | new session, `adm-vars`, `guard-stage`, `G state`. Its line names one of the cases A to E. The token is printed by `G state`, so a lost record does not block the clear | nothing by itself | as the case found |
| **G** the host restarted | the release that `current` names / as it was / **still suspended** | first read | the service must answer first; then as F. The access hold is gone: no row goes on without a new hold and a repeated row 7r | go on or stop | as the case found |
| **H** the next release is days or weeks away | 7d92042f / 119 / suspended | **no** | section "Longer than one night" | which of the three ways, in writing, with an end date | 24 hours in the season, 7 days outside it; then decide again |

An application rollback never takes migration 119 back, and nothing in this procedure restores a database.

## Longer than one night: the three ways

**1. Finish the release.** A new sitting starts at 119: row 5a says `ALREADY APPLIED`, and rows 6 to 15 end in a normal clear. This is the only way that ends the state itself. Prefer it.

**2. Keep the guard.** Safe, with the cost in the table above. The failing timers report each night: that is expected; read them all the same, because another fault looks similar.

**3. Emergency lift: jobs and editors work again, and the protection is gone.** GAP-029 stages could then run in a state D-R5 forbids. The procedure is below. It needs the owner's own recorded decision each
time, and a file that only the owner writes; the script then lifts once.

### Can the jobs run while only GAP-029 stays blocked?

Not with what exists. The jobs, the editors and the GAP-029 tools share one role. What would separate them:

| Way | What it needs | What is known |
|---|---|---|
| **A mark on the database.** The tools compare the database's own comment with "none" when they prove their target, so any comment makes every existing plan and the wrapper's profile refuse, while the jobs do not look at it | one statement, `COMMENT ON DATABASE …`, in the same transaction as an emergency lift. No new candidate, no new role | **read in the code only, not tried.** It is a second line, not a wall: a new plan that names the comment passes. To be rehearsed and reviewed before it is offered |
| **A second login role** for the jobs and the site, with the rights of `afldb_import`, while `afldb_import` stays suspended | a new production role with the same rights and its own password, a changed `.env`, a restart. The guard then has to accept that role, because today it refuses to be set while another writer exists | not built. It adds a writer, which weakens the present guard's own check. The tool for event labels does not check who its writer is, so it would accept the new role |
| **A role of its own for GAP-029** (option 2 of the design) | a migration for its rights, a new credential channel in `prod-stage.sh`, a changed user check in all nine tools, and that check added to the label tool. **A new candidate** | the lasting answer; for the release after this one |

**Recommendation:** way 1, and a short distance between two sittings. The second login role is not worth its risk for one release.

## When neither set nor clear works

`G` refuses rather than guess. These are the states it does not leave by itself. Each needs the owner; none is an emergency for the data, because the guard is set or the releases agree, except the second.

| `G state` says | How it came about | The way out |
|---|---|---|
| `INCONSISTENT`, "other attributes changed since the guard was set" | somebody changed the role (connection limit, expiry, a setting, a membership) while it was suspended | find out who and why. Compare the line "its other attributes now" with the same line in the transcript of `G set`, undo exactly that change, then `G state` must say `SUSPENDED` |
| `INCONSISTENT`, "somebody lifted it by hand" | `ALTER ROLE … LOGIN` without this procedure | writers were open, so the old suspension is over and nothing accepted under it counts. At once `G set 119` (at ledger 118: `G set 118 <HOLD_ID>`): one transaction suspends the role and gives it a new token. At 118 it stops, and the role **stays open**, while an import session is open or no hold is active: let the session end or take a new hold, and repeat at once. No SQL by hand: `NOLOGIN` alone would bring the old token back. Then find out who. Rows 10 to 15 count from the new token; read the reconciliation list |
| `WG HELD`, "the state is not clean", after `G set 119` | another way to write exists: the PROBLEM line names it. The role itself is suspended; the rollback waits | **a member of `afldb_import`:** find its user, then `REVOKE afldb_import FROM <member>;`. **A prepared transaction:** whoever prepared it ends it, or the owner decides `COMMIT PREPARED` or `ROLLBACK PREPARED`. **Another login that can write `matches`:** find its user, then `ALTER ROLE <name> NOLOGIN;` or `REVOKE` that right, and wait for its sessions. Each is the owner's own step as the database administrator, written down with its way back. Then `G set 119` again. There is no exception: while the database answers, the older release does not go current beside an open writer |
| `INCONSISTENT`, "carries no marker" or "a comment that is not this procedure's" | another person or another procedure | never enable it from here. Its author decides |
| `SUSPENDED`, 119 with the new release serving, and the evidence can no longer be made (a restart after acceptance, files older than four hours) | acceptance was true once, but not for this start | with an access hold again (rows 1 and 7r), rows 10 to 15 once more, then the normal clear. Without that: the emergency lift below, whose risk is smaller here, because application and ledger agree. It leaves its own comment on the role: `G state` ends with exit 4 and no clear takes it. Closed by `G set 119`, rows 10 to 15 again and a normal clear |
| the role is suspended by **this** release and a **later candidate** is to be released | its script knows only its own release and the one predecessor its packet names | `takeover`, next section. This packet's own script **cannot clear once a later candidate serves**, and it never will |
| `WG DANGER … cut` after a clear or lift | the run was killed after its change, before it could look again | `G set 119` at once, then rows 10 to 15 again |

## A later candidate takes the suspension over

Built and rehearsed on an isolated database (C8 r9, r10); **not approved, and not usable with this packet, which names no predecessor.** A later packet sets two constants, its own release and the one release it may follow, and is reviewed with them.
If it brings a migration of its own, it also pins that ledger. Then, as root, with that packet's script:

`takeover <TOKEN> <PREDECESSOR> <SUCCESSOR> <DECISION>`

| Rule | How |
|---|---|
| no general acceptance | only the predecessor in the constants; both names are typed as well and must match |
| the first suspension stays recognisable | token, time and stored attributes of the marker are kept; `from=`, `taken=` and `decision=` are added |
| checked under the lock, in one transaction | cluster, database, role, attributes, ledger 119, the marker as it was read, no session, no migration running |
| the two releases | the old release or a build of the predecessor must be **serving**: the link names it, and the active service runs from its directory without an automatic restart (C8 r10). The successor is the script's own constant |
| the service is stopped, failed, or runs from elsewhere | refused; the role stays suspended. **There is no takeover for an outage.** First make the old release or the predecessor's build serve (row R), then take over |
| the service changes during the takeover | `WG HELD taken over …`: suspended in the successor's name; run `G state` before anything else |
| the role is never enabled | the transaction changes the marker only |
| interrupted, or the answer lost | the marker is the old one or the new one; the role is suspended in both. Repeating the command says `ALREADY` |
| no clear by itself, no end by time | the clear needs the successor serving, rows 10 to 15 **after the takeover**, and the owner's own command |
| the successor fails | roll back (row Rg, row R): the suspension stays, now in the successor's name |

## The label tool


`apply-gap029-match-events-production.ts` of `3439bb3f` proves the identity of its reading connection only. Its writing connection may belong to any role that can update `matches`; with `afldb_owner` it writes although the guard is set.
The correction exists on a local branch and **cannot protect this candidate**, which is frozen. It is not independently verified and not released.

**The prohibition for this release (required by the external review, part 2).** Copy it into the sitting record; it is part of the release restrictions, not of one evening:

```text
apply-gap029-match-events-production.ts of 3439bb3f is not started by anybody, in any mode (baseline, plan, apply), by hand or from any script, timer or agent,
from before the guard is set, through deployment, rollback, recovery and normal operation, until a release with an independently verified correction serves.
The 64 labels applied in November stay as they are. No GAP-029 tool is started with the connection of afldb_owner or of a superuser.
The tools for rookie selections and for the pre-draft selections of ISSUE-336 are not used either, until they are qualified or one named operation is reviewed.
```

What starts it by itself: nothing in `3439bb3f`. `prod-stage.sh` has no stage for it, no unit or timer in `deploy/` names it, and in the repository only a rehearsal on an isolated database calls it (read from the source on 31 December).
Whether production has a unit, a cron line or a private script that does was **not** read: an item for the timer inventory of row 0r. The rule binds people; no program enforces it.

## Emergency lift (NOT APPROVED; a separate, written owner decision for each use)

**What ends a lift (C8 r11, review R10-03).** Not the script and not the time in the decision. The time after `until=` means: no new lift, and none that the database still sees as running at its last look is completed. That last look is the last statement before `COMMIT`. **Between it and the completion of the commit there is an interval that nothing closes** (C8 r12, review R11-02).
**A lift that was made leaves the role open until the owner runs `G set 119`.** If nobody does, the writers stay open past the decision; `G state` then says `OVERDUE`, to whoever runs it. No timer, service or alarm does or says it.
So the guarantee is a person: before the lift the owner names who sets the guard again, at what time, and who checks it. This design was chosen because an automatic end would need a new root timer on production, which would itself
need an approval, a way to fail safely and a rehearsal. **The owner has not accepted this risk. Until that acceptance is written, no lift may be used on production.**

Only in case C, E or H, or in the state "evidence can no longer be made" above, when jobs or edits must run before the next sitting. The times in this document (6 hours, 24 hours, 48 hours, 7 days) are times to **decide again**.
None of them lifts anything, permits anything, or renews an earlier permission. Nobody is running or preparing a GAP-029 stage.

1. `G state`: it prints the token of the present suspension.
2. **The owner** writes the decision into the sitting record, and the one line below into a file as root. No script writes it and an agent must not:

```text
I LIFT release=3439bb3f3c5e token=<TOKEN> ledger=119 serving=<the release that G state names> decision=<ID> until=<UTC time, 2027-01-31T06:00:00Z, at most 7 days ahead>
```

```bash
# BLOCK guard-lift [ADM-ROOT] (NOT APPROVED)
ID='<ID>'; TOK='<TOKEN>'
( umask 077; set -o noclobber; cat > /root/afldb-r1-guard/lift-$ID.txt ) && G lift "$TOK" "$ID"    # paste the one line, then Ctrl+D
```

**What the script checks at that moment,** under the lock that also stops a promotion, a rollback and a clear: the role is suspended by this release and its attributes are unchanged; the token is this suspension's; cluster, database and
ledger; no migration running; the serving release is a known one, **and the active service runs from it (C8 r10)**; the file is root's, not dated in the future, less than an hour old, and names exactly this release, token, ledger, serving release and id. The ledger, marker, login **and the end of the decision** are checked again inside the
transaction, the end by the database server's clock. If the decision ends before the last look, which is the last statement before `COMMIT`, nothing is changed. **If it ends after that look, while the commit is still completing, the change is made all the same:** normally a matter of moments, longer if the server or its disk stalls there.
The same run compares the time once more afterwards and suspends the role again. **If that run is killed or loses the host before it has done so, the role stays open** (`OVERDUE`), and the owner sets it. The file is used up before the change, so one decision lifts once.

### An answer that was lost (C8 r13, review R12-02; it holds for a lift and for a clear)

`WG STOP` means that the script refused, or that the database itself said no: nothing was changed. **`WG UNKNOWN`, exit 4,** means that the change was sent and no answer came. **That the role reads as suspended proves nothing then, however often and however long it
is looked at:** the transaction can still be open in the server, and be committed after any number of looks. The limits for a single statement do not bound a whole transaction. C8 r12 took two looks half a minute apart for an end. That was wrong.

**What counts as the end is one thing only: `G set 119` that ends with `WG RESULT SET`.** It makes one transaction that gives the suspension a new token, and a line `WG SETTLED` says so. Why that is proof:
- It takes a lock on the migration ledger that every set, clear and lift of this script takes and keeps until its transaction is over. So it cannot be committed while the earlier one is open: it waits five seconds, is refused, and nothing is settled.
- It changes the marker. A lift or clear that reaches the database later was made for the old marker, and the database refuses it.
- If the earlier one was committed first, the role is open or carries another marker. Then the set is refused too, and `G state` shows what arrived.

The script knows that an end is missing from its own history file, in which every clear and lift writes a line before it sends anything. Until a set has settled it, `G state` says **`WG STATE UNRESOLVED`**, exit 4, and a clear, a lift and a takeover refuse. A history that cannot be read counts as "not known", so as
unresolved. The migration, promotion and rollback scripts run without root and cannot read that file: **for them the rule below is a rule for people.** Row Rg sets the guard before a rollback, and that settles it.

Until it is settled the writers count as **possibly open**: no stage, job, edit, promotion or rollback starts. In this order, by the owner, in the root session:

1. `G state`.
2. **`WG STATE EXCEPTION`:** the lift arrived and is in force until its `until=`. Wanted: the person named before sets the guard again by that time. Not wanted: `G set 119` at once, until `WG RESULT SET`. **`WG STATE OPEN`** (after a clear): the clear arrived.
3. **`WG STATE UNRESOLVED`:** `G set 119`. `WG RESULT SET`: settled, the earlier change did not arrive and cannot arrive any more. Write the new token down; an acceptance for the old one does not count.
4. **Any other answer** (`WG UNKNOWN … NOT settled`, none at all, another state): not settled. **Everything stays stopped, for as long as it takes.** Look for the cause: a connection or a database that does not answer, a transaction that is still open. This script ends no session. Then begin again at 1. Nobody runs `ALTER ROLE` by hand.
5. The decision file of a lift is used up in every case. Another lift needs a new written decision.
6. Write into the sitting record: every answer with its time, and from when to when the role may have been open. If it was open at any time: the reconciliation list (RUNBOOK §4d).

**There is no lift for an outage.** If the site is down or its service does not run from the linked release, the script refuses: the decision could not name what serves. A lift in that state would be another form, with its own owner decision, its
own rules and its own rehearsal. None is built, and none is proposed here.

**What stays afterwards.** The role's comment holds the decision id, the time, the end and the token: `G state` says `WG STATE EXCEPTION`, `OVERDUE` after the end, `WG DANGER` while the old release serves, and ends with exit 4. Rows 5a and 8
and the rollback refuse. If the release changed during the lift, the same run suspends the role again. Then row 15w and the reconciliation list.

**Set it again:** `G set 119` by the time in the line, before any sitting, promotion or rollback, and repeat until `WG RESULT SET` (no session is left). The new marker keeps the decision id (`after=`). Nothing does this by itself.

**Never lift it with `ALTER ROLE` alone.** Then the old marker stays, `G state` says `INCONSISTENT`, and neither set nor clear works until the owner has settled it.

## How long is it in a normal sitting?

An estimate from the durations measured on DEV and the fixed waits in the rows; nothing was measured on production:

| Part | Minutes |
|---|---|
| set, backup, migration, ledger check (5g, 5a, 5b) | about 10 to 15 |
| build and its check (6, 7) | about 15 to 25 |
| reboot check, promote, restart, P5 (7r to 10) | about 10 to 15 |
| raw head, P6 (alone 31), S9, browser, journal (11 to 15) | about 40 to 45 |
| **guard set to cleared** | **about 75 to 100** |

**The window.** The nightly times of the shipped timers are 02:20 (backup), 04:30 (AFL Tables, retired), 05:00 (AFL API) with up to 15 minutes more, Wednesday 03:30 (backup check), and every five minutes the
Brownlow settle and the e-mail intake. So:
* set the guard between **09:30 and 13:00 local time**, on Tuesday to Thursday, not on a match day and not in the week of the Brownlow count;
* that leaves the whole afternoon to finish or to decide, before the first nightly job;
* tell the editors beforehand; no approval of submissions in the window;
* the Brownlow settle runs into the guard every five minutes **if it is switched on**. Look on the day. Its failures are expected and stop with the clear;
* the backup alert is not affected. The failure mail of the AFL API import comes only if the guard is still set at 05:00.

Which of these timers are enabled on production has to be read there on the day. It was not read for this document.
