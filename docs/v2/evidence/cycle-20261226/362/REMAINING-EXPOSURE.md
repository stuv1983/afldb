# Remaining credential and session exposure: owner actions (AFLDB-ISSUE-362, 26 Dec 2026)

Nothing below was rotated, tested, rewritten or reported to GitHub. **Historical exposure is not remediated.** Redaction changes only the
current files; assume that everything ever pushed has been copied. No usable session or token was found. Items 1 and 2 are for the owner to check.

DEV was read with `default_transaction_read_only=on`, as counts and EQUAL/DIFFER only. Production was not contacted, so every production
state below is **unknown**. GitHub reports 0 forks (26 Dec 2026); clones and caches cannot be counted.

## In order of urgency

| # | What | Where | Live or dead | Owner action | If deferred |
|---|---|---|---|---|---|
| 1 | Default-pattern password in an old connection string ([ADMIN-VERIFICATION.md](../../cycle-20261224b/362/ADMIN-VERIFICATION.md) section 1) | History only, so also in clones; gone from the tree and from CAND-M | **Unknown**, not tested | Run the queries in that section, and follow its result table | The question stays open |
| 2 | Personal address in commit metadata and files (ADMIN-VERIFICATION section 2) | Author or committer of 2,642 commits on `main`; tier B4 files in the tree; history; CAND-M; clones | An identifier, not a credential. Sign-in also needs the password and a one-time code | If a published address is still an enabled login: follow ADMIN-VERIFICATION section 2 | If it is enabled: targeted phishing and password guessing stay possible |
| 3 | DEV digests of session, invite and beta tables, and of `auth_users` | Tree: 41 files, 62 lines (tier B5, not approved); history; CAND-M; clones | **Dead as sessions.** See the next table. A digest cannot be used to sign in | Optional: approve B5 for redaction | Low: they show only when a table changed |
| 4 | Digests of production authentication tables | Redacted in the tree; in history, CAND-M and clones | Cannot be turned back into passwords or tokens (random salts and tokens). Not checked against production | None now. Decide on history (D-362-4) after the production release | Low |
| 5 | Personal addresses in 11 current files | Tier B4, not approved | Identifiers | Optional: approve B4. One file is a pinned contract, so its hash would change | Same as item 2: the main address is in commit metadata anyway |
| 6 | Two deleted commits that GitHub may still serve by id | GitHub caches; this clone | Same kinds of digest as items 3 and 4 | None now (D-362-4) | Low |

Test passwords, sample cookies and private addresses in tests and evidence (tier B6) are invented values. They need no action.

## Session evidence from DEV

| Check | Result |
|---|---|
| The `auth_sessions` digest redacted on lines 87 and 277, against the first 150 rows today | EQUAL: it is genuine DEV data |
| Sessions created before 22 Dec 2026 | 151, of which 0 are unexpired and unrevoked |
| All sessions | 152, of which 0 are unexpired and unrevoked. Admin sessions last 12 hours |
| Beta login tokens, admin invites | 1 and 2, none unexpired |
| Beta access codes | 2, none open |

The digest is built from row ids and user ids only, so not even its input contains a session secret. Beta cookies are signed claims that are not
stored in a table, last up to 90 days, and are not covered by these counts. No real one was found in the repository: the four cookie-shaped
values are test probes (`cycle-20261224/362/INVENTORY.md`, section 6).

## New commits

The new commit-identity gate stops further commits from adding to item 2 once they reach `preflight` or `merge:ready`. It changes nothing
already published. Two options for the owner, neither done here:

- Turn on GitHub's setting that blocks pushes exposing a private address (Settings, Emails). It is the only control outside this clone.
- Run `npm run hooks:install`. The hook refuses such a commit before it exists, except a `git merge` commit or one made with `--no-verify`; the
  gate still catches those. It changes the shared configuration of this clone.
