# AFLDB-ISSUE-452 — Permanent deletion of administrator accounts

Owner requirement of 1 January 2027: remove old, unused admin and super admin accounts for good, in the administration interface. Until now an
account could only be deactivated: every attribution was a foreign key into `auth_users`, and `afldb_auth` held no `DELETE`.

## Design

| Decision | Reason |
|---|---|
| Split the account (`auth_users`) from the actor (`auth_actors`: number, created, deleted) | The account can really go while history keeps a true, permanent author |
| All attribution keys point at `auth_actors`; only `auth_sessions` still points at `auth_users` | No cascade into data, no blanked or reassigned author, no disabled constraint |
| Triggers register and retire actors; a retired number is refused | No writer of accounts has to know the table; a restored sequence cannot give a new person an old history |
| `auth_users.id → auth_actors.id` is deferred | The actor is registered after the account row; `ON CONFLICT DO UPDATE` must not leave stray actors |
| One transaction under the existing lifecycle lock | A deletion and a demotion cannot together remove the last super admin |
| Password and authenticator code again, compared with the locked row; the code is spent | A stolen session or an open browser cannot delete anybody |
| Closing the invitation is part of the enrolment's own transaction | An enrolment in flight cannot bring the account back |
| Audit row without the address, in the same transaction | No row, no deletion; no unnecessary personal data |

What is removed and kept, for the operator: `docs/admin-and-beta.md`, "Deleting an administrator permanently".

Files: `src/db/migrations/121_auth_actors.sql`, `src/db/queries/admin-deletion.ts`, `src/app/admin/admins/delete-actions.ts` and
`DeleteAccount.tsx`, `src/lib/auth/admin-lifecycle.ts`, `tools/maintenance/privileges.sql`, `tools/db/promotion-inventory.ts`.

## Publication

The release rule of ISSUE-351 forbids a migration numbered 121 or above on any `origin` branch until its row N closes. On 2 January 2027 the owner made one exception: this branch may stand on `origin` as a draft pull
request, for review only. No merge, no application of migration 121 to DEV or production, no change of the release candidate. Before the release freeze the branch leaves `origin` again. The order with the migrations of ISSUE-425, 426 and 432:
`docs/v2/evidence/cycle-20270102/MIGRATION-ORDER.md`.

## Deployment, when approved

1. Backup. 2. Stop the writers (timers, imports). 3. Migration 121: exclusive locks on every table with an author until it ends, and every existing row is checked. If a lock is not free within 10 s it ends with nothing changed; run it again.
4. `db:privileges`. 5. The application, then the writers.

**Going back.** The application before this change runs on the new schema. Once an account has been deleted it has gaps: its lists of invitations and submissions join `auth_users`, so entries of a deleted account are missing there and that submission
page finds no row (the data is not touched), and it lacks the check that stops an enrolment whose invitation was closed meanwhile. Its rebuild capture refuses when a deleted account wrote an entry of the identity ledger. The schema itself can go back only while nothing has been deleted.

## Validation

1 and 2 January 2027, with synthetic accounts only. DEV means a private folder and a PostgreSQL 16 of its own on that host; no shared database was touched.

| Check | Revision | Result |
|---|---|---|
| Full integration set, 11 profiles | `49a57a86f` | 8,376 passed, 0 failed, 13 skipped |
| Tests without a database | `49a57a86f` | 15,633 passed, 0 failed, 24 skipped |
| Browser suite on a production build, 320 to 1440 px | `7457adff1` | 10 of 10 |
| Typecheck; lint gate | `7457adff1` | clean; passed |
| PostgreSQL suites of accounts, sign-in, grants and keys, with four races | `f496c0d73` | 198 of 198 |
| Lock limit of migration 121, with the real runner against a held lock | `f496c0d73` or later | ends after 10.4 s with nothing changed; the second run works |
| Full integration set before the review corrections | `f416dbaf8` | 8,368 passed, 0 failed, 13 skipped |

`49a57a86f` differs from `7457adff1` by changelog lines only. The 13 skipped tests are not about accounts: they need comparison files or a mode that this run does not have.

Independent reviews: 1 January, one medium and seven low findings; 2 January, five low; then at `f416dbaf8` one medium and five low, at `2b89891ce` one low, at `49a57a86f` none. All corrected, or named in the pull
request. Not done: a real screen reader, a browser other than Chromium, DEV itself, production.
