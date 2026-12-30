# D-R5: a mechanical guard for the GAP-029 tools (the design the owner decided on)

> **Later on 30 December:** the owner approved **building and rehearsing** option 1. It is built: `r1-writer-guard.sh`, RUNBOOK §4d, and [RECOVERY-DR5](../../release-18a018d6-successor-20261201/RECOVERY-DR5.md).
> Its use on production is not approved. Two statements below were wrong and are corrected in the text: e-mail intake as a whole does not fail, and not every tool checks its role.

ISSUE-351, 30 December 2026. It answers finding A11 of the external review, part 1. CAND-M is not changed.

## The state to guard

The database is at 119 and `7d92042f` serves. That happens when row 5a has applied 119 and rows 6 to 8 refuse, when the sitting is cut off in between, and after a rollback. D-R5 says: no GAP-029 stage
runs then. Today that is a printed rule. CAND-M's wrapper would pass its own ledger check, because it compares the live ledger with its own profile only.

## The routes that can write

1. `prod-stage.sh` of any pinned checkout under the operations root, with any revision's profile.
2. The nine stage tools directly (`tools/v2/*-production.*`), from any checkout, also from the production checkout itself once P2 has moved it to CAND-M. They take two connection strings from the
   environment and need neither the wrapper nor its directories.

A file guard at the operations root (a root-owned, read-only directory in its place) stops route 1 only. Two facts cover both routes: every tool is given, for its write, the connection of the database role
`afldb_import` (eight of the nine also check it; the tool for the event labels does not), and nothing in the release scripts writes with that role. So the guard belongs in the database, at that role.

## Option 1 (recommended): suspend the writer role for the window

An owner block, run in an administrator session, in three forms:

* **set**, before row 5a A2 and only at ledger 118: `ALTER ROLE afldb_import NOLOGIN`, then a check that no session of the role is left (a session that is already open is not ended by it: the block
  refuses while one exists), then a read-back from `pg_roles`. Row 5a A2 runs only after `DR5 GUARD SET`.
* **state**: read-only; prints whether the role can log in, the live ledger head and the head that the serving release records.
* **clear**: refuses unless the serving release's recorded migration head equals the live ledger head, both read at that moment. After a rollback that is not so, and the guard stays.

Why it fits the condition: a role that cannot log in stops both routes, whatever revision or shell starts them. It is stored in the database cluster, so it survives a lost session, a cut-off sitting and
a reboot. No candidate byte changes.

**What it costs.** The role is shared. While it is suspended these fail too: the nightly settle jobs (AFL Tables, AFL API, Brownlow), the promotion of e-mailed files (receiving them goes on), and the data edits of the admin pages that use the
import connection. In a normal sitting that is about an hour in the daytime. After a rollback it lasts until the next release, or until the owner ends it with a named decision. Their timers
would report failures each night in that time; the public site only reads and is not affected.

**It is not a wall against the owner.** An administrator can always lift it by hand. It stops launches that are independent, unattended or mistaken, which is what the finding asks for.

## Option 2: a separate role for the GAP-029 tools

The narrow and lasting form: the stages get a role of their own, `afldb_import` loses nothing at night, and the guard suspends only the new role. It needs a migration for the role's rights, a changed
credential channel in the wrapper, and a change to the tools' own check of the user name. So it needs a new candidate. Suitable for the release after this one.

## Option 3: the check inside the wrapper

The wrapper compares `current/release.json`'s migration head with the live one. It needs a new candidate too, and it does not cover route 2. Not enough on its own.

## Not suitable

* A lock held by a session: gone after a disconnect or a reboot.
* A trigger on the tables: a schema change outside the migrations, copied into every backup.
* Read-only by default for the role: a tool can switch it off in its own transaction.

## What the owner decides

1. Option 1 for this release, with its cost after a rollback; or option 2 or 3 with a new candidate; or another guard.
2. For option 1: who ends the guard after a rollback, and on what evidence, if nightly data must run before the next release.

**Done on 30 December 2026 for option 1:** the owner approved building and rehearsing it, not its use on production. Result and limits: [response, A11](RESPONSE-PART1.md).
