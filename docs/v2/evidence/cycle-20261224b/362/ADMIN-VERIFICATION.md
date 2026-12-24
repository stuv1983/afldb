# Administrative verification for the owner (D-362-5)

Nothing here was tested, changed or rotated. No password may be tried or guessed to answer any question below. The value found in history
is deliberately not repeated.

## 1. The DEV `postgres` password question

Two commits of 20 and 21 Aug 2026 carried connection strings with a default-pattern password, one for the DEV `postgres` role. The files
are gone from the tree; history keeps them. Whether the password was ever real is unknown.

Seen without privileges on 24 Dec 2026: PostgreSQL on the DEV host listens on loopback only (`ss -ltn`), so the network cannot reach it.
The rest needs the owner's `sudo` on the DEV host:

    sudo -u postgres psql -Atc "SHOW listen_addresses"
    sudo -u postgres psql -Atc "SELECT type, database, user_name, address, auth_method FROM pg_hba_file_rules ORDER BY line_number"
    sudo -u postgres psql -Atc "SELECT rolname, rolpassword IS NOT NULL AS has_password, rolvaliduntil FROM pg_authid WHERE rolsuper"

| Result | Meaning | Action |
|---|---|---|
| `has_password` is `f` for `postgres` | No password can work, whatever history says | None. **Closed** |
| `t`, and every rule that can match `postgres` is `peer` or `reject` | A password exists but no rule accepts it | Remove it: `ALTER ROLE postgres PASSWORD NULL` |
| `t`, and a `scram-sha-256`, `md5` or `password` rule can match `postgres` (including user `all`) | Password login is possible from that address | Remove the password the same way. If something needs it, set a new one with `\password postgres` |
| Any rule with `trust` | No password is asked at all | Fix this first |

Report only the yes/no answers and the auth methods, never `rolpassword` itself. Removing the password is recommended in every `t` case:
the install scripts use `sudo -u postgres` (peer), which does not need one. First check that no job connects as `postgres` with a password.

## 2. The published admin login address

An address in public history is, or was, a production admin login. It is an identifier, not a credential: admin sign-in also needs the
password and a one-time code (`src/app/admin/login/actions.ts:56-63`). The risk is targeted phishing and password guessing.

| Step | How to confirm without a credential test | Recommendation |
|---|---|---|
| Is a published address still an enabled admin login? | The owner looks at the admin account list in the application | If yes, invite a new, unpublished address as `super_admin`, sign in with it, then disable the old account. No credential changes for anyone else |
| Every enabled admin has a password and TOTP | `SELECT count(*) FILTER (WHERE totp_secret IS NULL OR password_hash IS NULL) FROM auth_users WHERE disabled_at IS NULL AND role IN ('admin','super_admin')`: expect 0 | An account without TOTP cannot sign in; a non-zero count is an unfinished enrolment to disable or complete |
| MFA on the mailbox behind the login, and on GitHub | The provider's own security page | Turn on MFA for both; prefer a passkey or an authenticator to SMS |
| Password reuse | The owner knows; do not test | If the admin password was ever used elsewhere, change it |

## 3. Watching the audit log

Counts only; `actor_label` and `detail` hold addresses, so never select them into evidence:

    SELECT date_trunc('day', at) AS day, action, count(*), count(DISTINCT ip) AS addresses
      FROM auth_audit_log
     WHERE action IN ('admin.login_failed', 'admin.login_totp_replay', 'admin.login_credentials_changed', 'admin.password_change_failed')
       AND at > now() - interval '30 days'
     GROUP BY 1, 2 ORDER BY 1, 2;

Look closer (on the host, not in a transcript) at any day with more than 10 failures, and at any `admin.login_totp_replay`: that one means
the password was right. The threshold is a suggestion. Running this on production needs the owner's approval.

## Commit identity (recorded)

The coordinator set `user.email` for this repository only to the owner's GitHub no-reply address, taken from merge commits GitHub itself
made. Global Git configuration and all history are unchanged. All commits on this branch use it.

The gates only WARN when a branch commit carries another personal address. **Owner option, not implemented:** make it a FAIL in
`merge:ready` for new commits. Recommended, because a WARN is easy to miss and a pushed address cannot be withdrawn. The cost: a new clone
without the setting must amend its unpushed commits.
