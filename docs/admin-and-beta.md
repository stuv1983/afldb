# AFLDB — Administration, beta access and vetted data uploads

How data gets into AFLDB after the bulk migration, and who gets into AFLDB
before public launch. One access model serves both.

## 1. Roles: who may write what

| Role | Used by | May write |
|---|---|---|
| `afldb_app` | the public site | **nothing** (read-only, verified by test) |
| `afldb_auth` | login, beta gate, uploads | only the migration-023 operational tables |
| `afldb_import` | ETL tools **and submission promotion** | statistical tables |
| `afldb_owner` | migrations | schema |

The public site cannot write statistics; the auth path cannot write
statistics; a vetted submission is promoted by the same import role, with
the same import-batch bookkeeping, as the bulk migration. There is one
way into the statistical tables.

**`afldb_app` must not be able to *read* the operational tables either.**
That used to take more than never granting it: `public` carried a
schema-wide default privilege (set during role setup) that handed
`afldb_app` `SELECT` on every table `afldb_owner` created, statistical or
not. Migration 023 assumed omission was enough and was wrong (fixed by
031); migration 037 read 031's warning, reasoned about it, and made the
same mistake with `site_media` (fixed by 038).

Twice was enough. **Migration 039 inverted the default**, so the rule is
now the opposite of what it was:

- A new table in `public` is **unreadable** by `afldb_app` until someone
  says otherwise. Forgetting denies access; it no longer grants it.
- A statistical table opts in with one line in its own migration:
  `SELECT afldb_meta.grant_app_read('my_table');`, which registers it in
  `afldb_meta.app_readable_tables` and grants the `SELECT` together.
- An operational table does nothing at all and is safe.
- `tests/integration/privileges.test.ts` asserts that what `afldb_app`
  can read is exactly what the registry lists, so an unclassified table
  fails CI whichever kind it is — and separately asserts that no default
  privilege has crept back.

The registry is a table rather than a list in a script because a
`pg_restore` runs with `--no-privileges`: the dump carries the registry,
so `npm run db:privileges` can rebuild the entire grant model from the
backup. See `docs/backup-restore.md` §6.

**`afldb_import` is confined the same way — but only since migration
045.** 039 revoked the ETL role's access to the eleven operational tables
that existed that day and left the mechanism running, so the *next*
operational table was still fully writable and `TRUNCATE`-able by it from
the moment its migration ran. 045 finished the job with the same shape:

- A new table in `public` is **unwritable** by `afldb_import` until
  someone says otherwise.
- A statistical table opts in with `SELECT
  afldb_meta.grant_import_write('my_table');`, which registers it in
  `afldb_meta.import_writable_tables` and grants the DML, `TRUNCATE` and
  the table's own sequences together.
- The same test file asserts write access matches that registry exactly,
  and that no default privilege has crept back for this role either.

So **a new statistical table's migration calls two one-liners** —
`grant_app_read` if a public page reads it, `grant_import_write` if the
ETL reloads it — and an operational table calls neither.

045 also closed two narrower gaps. 039 revoked the operational *tables*
from `afldb_import` and not their identity **sequences**, while migration
011 had granted `UPDATE` on every sequence in `public`; `UPDATE` on a
sequence is what `setval()` needs, so the ETL role could reset
`auth_users_id_seq` and make every subsequent insert fail on a duplicate
key. And `afldb_auth`'s schema-wide sequence grant (023, 030) is narrowed
to the sequences behind the tables it actually writes.

`site_settings` (migration 034) is the deliberate exception on both
sides. The public role is *meant* to read it, because the home page
renders the layout and record-of-the-week choices stored there; it holds
no secret and never should. The ETL role, by contrast, has no business in
it at all — and until 045 it had `DELETE` and `TRUNCATE` there, because
the reconciler inferred "operational" as the complement of what
`afldb_app` may read and this table is deliberately readable. Two
registries instead of one inference. It is registered in
`afldb_meta.app_readable_tables`, absent from
`afldb_meta.import_writable_tables`, and listed in the test's positive
read check rather than in `OPERATIONAL_TABLES`.

### One-time setup on the server

```bash
sudo bash ~/projects/afldb/tools/maintenance/02_add_auth_role.sh   # creates afldb_auth, updates .env
npm run db:migrate                                                 # migration 023 (order with the script doesn't matter)
sudo systemctl restart afldb
```

The script APPENDS to `.env` (`AFLDB_AUTH_DATABASE_URL`,
`AFLDB_SESSION_SECRET`); it never rewrites it, unlike the full installer.

## 2. Administrators

Three roles: `admin`, `super_admin` and `contributor`. A super admin may
always invite and manage other admins; a plain admin may only if a super
admin has ticked `can_manage_admins` for their account — a delegated
power, independent of role, granted per account rather than by promoting
someone outright.

A `contributor` is upload-only: they sign in the same way (password +
TOTP) but every guard in `src/lib/auth/session.ts` redirects that role to
`/admin/upload` rather than admitting it unless the route's capability is
open to all staff, so every admin page and action is closed to a
contributor without needing its own check. Since AFLDB-ISSUE-158 the guard
each admin page, route handler and Server Action calls is
`requireCapability('<name>')`, with the name and its role list declared
once in `src/lib/auth/capabilities.ts`; `acquisition.legacyIntake` is the
one capability open to a contributor (the upload page/action and the
submission-status page, which additionally checks the submission belongs
to that contributor). The role guards `requireAdmin()` /
`requireSuperAdmin()` / `requireSignedIn()` remain only on the dashboard,
the submission review actions, the change-password page and (beside the
capability, by policy) the administrator account lifecycle;
`tests/auth.test.ts` reads the source and fails if that list drifts.

### The first super admin

There is no invitation without an existing super admin to send one, so the
very first account is always minted from the server shell:

```bash
AFLDB_ADMIN_PASSWORD='a-long-password' npx tsx tools/admin/create-admin.ts you@example.com super_admin
```

The tool prints a TOTP secret and `otpauth://` URI **once**. Enter it
into an authenticator app immediately: sign-in at `/admin/login` always
requires the password **and** a current 6-digit code. Re-running the tool
for the same email resets the password, role and secret, and revokes every
live session for that account. Omit the role (or pass `admin`) for a plain
admin created the same way.

### Every subsequent admin: invited from the web

A super admin (or a delegated admin manager) creates an invite at
`/admin/admins` — see "Inviting a new admin" below. The invitee sets their
own password and scans a QR code to enrol MFA; nobody but them ever sees
their TOTP secret, which the CLI path above cannot say. The CLI remains
available for break-glass account recovery.

### Inviting a new admin

`/admin/admins` shows an "Invite an admin" form to anyone with admin-
management access. Only an actual `super_admin` may set the invited
role to `super_admin` or tick "can also invite/manage admins" — a
delegated admin manager can invite a plain `admin` only, never a peer or
better, so delegation can never compound. Nobody issues a
`contributor`-role invite any more: that role is retired
(AFLDB-ISSUE-186), `createInvite` refuses one for every issuer
(`admin.invite_refused`, reason `contributor_retired`), and acceptance
refuses any such invite row issued before that change.

Issuing an invite and redeeming it are different things. Every invite
issued is for an `admin` or `super_admin`; what differs is the address
it is redeemed at. Redeemed at a free address, it creates a new
administrator. Redeemed at an address that already belongs to a
contributor account, it converts that account into the invited
administrator — new role, password and TOTP secret, sessions revoked —
which is why the rules below treat redemption over an existing account
as a credential reset.

Creating an invite writes a row to `admin_invites` (only the token's
sha256, exactly like `beta_login_tokens`) with a 7-day expiry, and
returns the link **once**, in the page, for the inviting admin to copy
and send however they like — there is no email sending, matching the
beta-access codes above.

Because accepting an invite upserts on email (see below), an invite aimed
at an address that already has an account is a **credential reset** for
it, not just a new account — so the same "never a peer or better" line is
drawn over the target as over the role. A delegated admin manager may
only issue an (admin-role) invite to an address that is free or belongs
to a contributor account;
`createInvite` refuses one that already belongs to an admin or super
admin and audits the refusal as `admin.invite_refused`. Acceptance checks
again, and independently, at the account write itself
(`src/db/queries/admin-invites.ts`, AFLDB-ISSUE-270), against the issuer's
account (`admin_invites.invited_by`) locked inside the same transaction:

- **The issuer must still be able to grant the invite**, whatever is at
  the address (operator decision D-270-2). An enabled super admin may
  grant `admin` or `super_admin`, with or without the manage-admins
  delegation; an enabled admin holding the delegation may grant an
  ordinary admin only; a missing or deactivated issuer, a contributor, or
  an admin without the delegation authorises nothing. An outstanding
  invite therefore stops working once its issuer loses that authority — it
  is not revoked, it is refused when used.
- **The account at the address is protected.** `confirmEnrolment` refuses
  to overwrite an account whose current role outranks what the invite
  grants, and refuses to overwrite any existing `admin` or `super_admin`
  unless the issuer is, at that moment, an enabled `super_admin`.

Every refusal is audited as `admin.invite_rejected` with a `reason`
(`issuer_missing`, `issuer_deactivated`, `issuer_not_admin_manager`,
`grant_exceeds_issuer`, `outranked` or `target_requires_super_admin`) and
changes nothing: no account is created, an existing account and its
sessions stay as they were, and the invite stays unused. This is what
covers an invite issued before the target was promoted, a delegated
manager's spare invite for an address that has since become an
administrator (including one created at the same moment — the upsert's
own conflict clause enforces the target rule), and an issuer who has
since been demoted, deactivated or stripped of the delegation. An issuer
with current authority still enrols an existing contributor or a free
address as before. Between them, an invite can never be the route by
which someone is demoted, locked out or taken over, nor outlive the
authority of whoever issued it. A database failure while accepting is
shown as a server error, never as a completed enrolment. That includes a
timeout: the accepting transaction runs on its own connection with the
same 5-second `statement_timeout` as the pooled auth connections
(`src/db/authClient.ts`), so an acceptance stuck behind another
transaction's lock on the issuer's or target's account row is cancelled
and rolled back — no account change, no session revoked, the invite left
unused, no `admin.invite_accepted` — and the invitee is told to try again.

Accepting an invite at `/admin/invite/<token>` is two steps, and nothing
sensitive ever round-trips through the browser between them:

1. **Choose a password.** The server hashes it and mints a fresh TOTP
   secret, storing both on the invite row (`pending_password_hash`,
   `pending_totp_secret`) — the `auth_users` row does not exist yet.
2. **Scan the QR code and confirm a live code.** The secret is rendered
   as a scannable QR (`qrcode`'s `toDataURL`, the same library the CLI
   already depends on) with the raw key available only as a "can't scan
   it?" fallback. Only once a real 6-digit code from that secret
   verifies does the server create (or update, on a re-invited email)
   the `auth_users` row, revoke any sessions the email already had, and
   mark the invite used. Whether the enrolment code's step is burned
   depends on which of those happened, and the two paths currently
   differ:
   - **Update of an existing account** (a contributor being converted, or
     an administrator a super admin's invite resets): the update writes
     the matched step to `totp_last_step`, so that code cannot also be
     used to sign in.
   - **Insert of a new account** (a free address): the insert does not
     set `totp_last_step`, so the code just used to enrol is not burned
     and could still be accepted at the first sign-in within its ±1-step
     window. This is a known gap, recorded on AFLDB-ISSUE-270 as a
     follow-up and deliberately not changed in that issue.

An invite that is never finished leaves no account behind — only a dead
row in `admin_invites` with a password hash and secret nobody can reach
without also holding the one-time link. `/admin/invite/*` is reachable
without a session (the unguessable token in the path is the gate, same
trust model as `/beta/verify`); every write it triggers still goes
through `afldb_auth`, same as everything else in this document.

Passwords are scrypt-hashed (N=2¹⁵, r=8, p=1); TOTP is RFC 6238 with ±1
step of drift; both are implemented on Node's own crypto with no
third-party auth dependency. Each code is accepted **once**: the step it
matched is recorded in `auth_users.totp_last_step` by the same statement
that tests it, so the next sign-in needs a code from a later step and a
code read over your shoulder is dead as soon as you have used it. A
consequence worth knowing at the terminal: signing in twice inside the
same 30-second window means waiting for the authenticator to roll.

Admin sessions are database rows (sha256 of the cookie token),
individually revocable, 12-hour TTL. Everything an administrator does
lands in `auth_audit_log`, which the app role can only INSERT into.

### Resetting a forgotten password

Until migration 040 the only mechanism was to re-issue an invite, and
because acceptance re-enrols **both** factors that made a forgotten
password cost the authenticator too — delete the entry from your phone,
scan a new QR code, for a factor that never went wrong.

`/admin/admins` now has **Reset password** beside each account, open to
anyone with admin-management access under the same rank rules as invites:
a super admin may reset anyone, a delegated manager may reset a
contributor and no one better (`admin.password_reset_refused`). Nobody
may reset their own account through it — that is what "Change password"
in the sidebar is for.

The server generates the temporary password; it is never typed by the
admin issuing it. It is shown **once**, stored only as an scrypt hash,
and **cannot be read back** — a lost one is re-issued, not looked up. It
is drawn from an alphabet with `I l 1` and `O 0 o` removed, because it is
dictated over a phone as often as it is copied.

What a temporary password can do is deliberately almost nothing:

- **It signs the account out everywhere.** Issuing one revokes every live
  session, which is the point when the reason for the reset is that
  somebody else got in.
- **It grants exactly one ability: replacing itself.** `auth_users
  .must_change_password` is honoured by `requireUploader()` — the guard
  every admin route already funnels through — so every page redirects to
  `/admin/password` until a new password is chosen. This is not a prompt
  on the login form; a prompt is skipped by typing another URL.
- **It does not touch the authenticator.** Signing in with it still needs
  the account's existing TOTP code. An admin who could reset a password
  *and* disarm the second factor would be the weakest door in the
  building. A lost authenticator is still the invite flow's job, which
  re-enrols both factors together and proves the new one with a live code.

Changing a password — by either route — revokes every session including
the caller's own and immediately mints a fresh one, so a session opened
while the old password was live never outlives it.
`auth_users.password_changed_at` is shown per account at `/admin/admins`,
which is how anyone notices a reset that was issued and never used.
Audited as `admin.password_reset`, `admin.password_changed` and
`admin.password_change_failed`.

### Deleting an administrator permanently

Since AFLDB-ISSUE-452 (migration 121) a super admin can delete any other account on `/admin/admins`, active or deactivated. It is not
deactivation: it cannot be undone. Use **Deactivate** to stop access and keep the account.

**How.** "Delete permanently…" on the account's card shows how many historical records name it. Type its address, your own password and a new
authenticator code. A code already used, at sign-in or for another deletion, is refused: wait for the next one. Five wrong attempts in fifteen
minutes (per worker process) stop further attempts.

**Refused:** your own account; the last super admin who can sign in (deactivated or unenrolled ones do not count); a page that is out of date; an actor
whose session, role or credentials changed meanwhile. A refusal changes nothing and is audited as `admin.delete_refused`.

| | What | Why |
|---|---|---|
| **Removed** | The `auth_users` row: address, role, delegation, password hash, authenticator secret | This is the account |
| **Removed** | Every `auth_sessions` row of it, with IP address and browser | Belongs to the account; the sessions stop at once |
| **Revoked** | Open invitations to the address or sent by the account; half-finished enrolment passwords and secrets are wiped | They could bring the account back |
| **Kept** | `auth_actors`: the account's number, when it was created, when it was deleted. Nothing else | Every record that names the account points at it |
| **Kept, unchanged** | Every edit, override, ruling, submission, publication, invitation and audit row | Football data and its history never depend on who still has an account |
| **Kept, unchanged** | Addresses that older audit rows and invitations recorded at the time | The audit log is append-only. This includes the deleted person's address |

- History shows "Deleted account #N". The award and Coleman views of the Operations centre show "user #N", for every account, deleted or not. The audit row `admin.deleted` holds the number, the role, whether it was active, and counts. It does not hold the address.
- The number is never used again, and the address can be invited again. That is a new account: new number, no history, only the role of the new invitation.
- The beta door does not read the database. A deleted administrator's browser may still pass it for up to 12 hours, as after a deactivation; `/admin`
  is closed at once. A beta access code or an address on the beta list is separate: remove it under Beta access.
- Backups made before the deletion still contain the account. Restoring one brings it back: delete it again.
- A rebuild of a test database names a deleted author `deleted-account-<N>@deleted.invalid`, disabled and without credentials.

### Moving an administrator to a new address

An account's address cannot be edited, on purpose: portable records (manual registrations, identity decisions) name their author by address,
and a rebuild re-creates a disabled account for an address it no longer finds. So a move is **a second account, then a deactivation**, with
the screens above. The old account keeps its id, its edits and its audit history, and can be reactivated. Needs a super admin session.
Once the new account works, the old one can also be deleted permanently (above); its records then name "Deleted account #N", and a rebuild
no longer knows its address.

1. **Check who you are.** On `/admin/admins`, confirm which account is yours and that another active super admin exists or will (the new account).
2. **Invite the new address** with the same role (and delegation). Open the link yourself at once, in a private window: choose a new password
   and enrol a new authenticator entry. A used link is dead.
3. **Sign in with the new account in the private window**, open `/admin/admins`, and keep the old session open until this works. Until step 4
   both accounts work, so nothing can be locked out.
4. **From the new account, deactivate the old one.** It asks for the old address and a reason; write "moved to account <new id>". This signs
   the old account out everywhere. Do not demote it: a replay expects the role it had. (Its browser may still pass the beta gate for up to 12 hours; `/admin` is closed at once.)
5. **Check:** the old address can no longer sign in; the audit page shows `admin.invited`, `admin.invite_accepted`, `admin.deactivated`.

**Rollback:** from the new account, reactivate the old one (its password and authenticator still work), sign in with it, and deactivate the new
one. **Recovery if neither works:** `tools/admin/create-admin.ts` from the server shell (above); it writes no audit row, so note the use.

Do each environment separately: accounts are not shared. Afterwards use the new address wherever a tool asks for `--actor-email`, and never
in a commit, an evidence file or a screenshot: `npm run evidence:check` refuses it in text, not in an image. Rehearsed with synthetic accounts:
`docs/v2/evidence/cycle-20261227/430/README.md`.

### Getting around the admin area

Navigation is a sidebar (`src/app/admin/AdminNav.tsx`), grouped Overview /
Data / People / Site / Account, with the current page marked. It collapses
to a rail, and the choice is remembered in `localStorage` rather than a
cookie — it is a display preference that never needs to reach the server,
and a cookie would make every admin response vary on it. On a narrow
screen it defaults to collapsed and expands into a grid above the page.

Which links appear is derived from the role in `src/app/admin/nav-model.ts`.
That file is **furniture, never a gate**: every page still calls its own
`requireCapability()` (or, where policy retains one, a role guard), and a
link omitted there is not a link that is protected. The link and the guard
read the same capability table, and `tests/auth.test.ts` checks that every
capability a link is gated on is enforced by the page it points at.

The long forms — `/admin/content` and `/admin/settings` — are built from
`AdminSection`, a `<details>` block that remembers whether it is open, one
key per section. `<details>` rather than a conditional render for a reason
that matters inside a form: the fields stay in the DOM while the section is
shut, so they still submit. A React-conditional section would silently
discard everything typed into it.

### Site settings (`/admin/settings`, super admin only)

The handful of choices that used to be hard-coded, stored one jsonb row
per key in `site_settings` (migration 034) and audited as
`settings.saved`:

| Key | Controls |
|---|---|
| `home.sections` | Which of the four home-page blocks are shown, and in what order. Applies to `/` and `/aflw` alike — the two pages carry the same layout, so one setting drives both. |
| `home.record_of_the_week` | Which career record the AFL front page leads with. Limited to the five categories the career leaderboard can answer. |
| `home.aflw_leaders` | The AFLW counterpart, ranked off `aflw.player_careers`. |
| `grid_solver.audience` | Who may reach `/grid-solver`: super admins (default), admins, any signed-in staff account, or everyone. |
| `site.footer` | The colophon under **every** page of the site and under the apex coming-soon page. Edited at `/admin/content`, not here. |
| `apex.content` | The whole coming-soon page: copy, images, cards, search metadata. Edited at `/admin/content`. Excluded from the settings read on public pages — it is kilobytes of prose that nothing on the site renders. |

Not open to a plain admin, delegated or not: what the front page shows
and who may reach the grid solver are publication decisions, the same
line the super-admin-only `site.settings` capability draws here and
`operations.queryBuilder` draws for the query builder.

Every value is re-parsed on the way in through the same functions the
read path uses (`src/lib/site-settings.ts`), so a hand-posted form field
lands on the default rather than in the database. On the way out, a row
that names a section this build no longer has is dropped and a new one is
appended, which is what lets a settings row survive a deploy in either
direction. Saving revalidates both home pages, which are otherwise
ISR-cached for an hour.

### Page content (`/admin/content`, super admin only)

The text and images of the two pages a super admin writes rather than
codes: the coming-soon page at `afldb.com`, and the footer every page
carries. Audited as `content.saved`, `content.published`,
`content.media_uploaded` and `content.media_deleted`.

The footer is one document shared by both renderers — the root layout
draws it under every application page, and the publisher writes the same
lines into the static apex page — so the two colophons cannot drift
apart. The apex omits the "About this data" link, having no `/about` of
its own to point at.

Saving also **publishes**: the apex page is rendered and written to
`AFLDB_APEX_DIR`, where Caddy serves it as static files. The application
is that page's publisher, never its server, which is what preserves the
reliability argument in `docs/apex-coming-soon.md` §1. The database is
written first and the files second, so a failed publish costs the publish
alone and **Republish** is the whole retry. Full details in
`docs/apex-coming-soon.md` §8.

Uploaded images live in `site_media` (migration 037; readable by
`afldb_auth` only, which 038 had to revoke and 039 made the default), not
on disk: the
nightly dump then covers them, the published directory stays derived, and
the service needs no second writable path. An upload is identified by its
**magic bytes** — `src/lib/image-probe.ts` — so neither the file name nor
the declared `Content-Type` decides what gets written into a directory a
web server publishes.

## 3. Beta gate

```
AFLDB_BETA_GATE=on     # in .env, then restart
```

While on, every page except `/beta`, `/beta/verify`, `/admin/login`,
`/api/health` and `/robots.txt` redirects to `/beta`, and robots.txt
serves disallow-all. Two ways in, both managed at `/admin/access`:

* **Access codes** — created with a label ("Dave from the footy forum"),
  a use limit and an expiry. The clear text is shown once at creation;
  only its sha256 is stored. Redemption is atomic, so a code cannot be
  double-spent. Revoking a code stops new admissions.

  Ticking **Unlimited** stores a NULL `max_uses` (migration 036), which
  the redeem query reads the same way it already reads a NULL
  `expires_at`: no cap. That is the right shape for a standing code held
  by a small group of trusted testers, where an arbitrary number would
  only run out at an inconvenient moment. It still expires, `use_count`
  still counts, and revoking still stops it — unlimited means uncapped,
  not unrevocable. Everything else stays single-use by default, and the
  uncapped case cannot be reached by fumbling the form: the checkbox has
  to be ticked deliberately.
* **Allowlisted emails** — the visitor requests a single-use, 30-minute
  magic link on `/beta`. The response never reveals whether the address
  was on the list. The emailed link opens a one-button confirmation page
  (`/beta/verify`); **pressing the button** spends the token and admits the
  reader. A plain GET of the link reads no table and spends nothing, so a
  mail provider that pre-fetches links for safety scanning (Outlook
  SafeLinks, corporate URL rewriters) cannot burn it (AFLDB-ISSUE-280). Configure an SMTP relay (`AFLDB_SMTP_*`, see
  [apex-coming-soon.md](apex-coming-soon.md) §6) and the link is
  delivered; without one it is written to the service log instead:
  `journalctl -u afldb | grep magic`. Revoking the email wins even
  against an already-issued, unclicked link.
* **Early access requests** — a visitor with neither can ask, either on
  `/beta` or through the form on `afldb.com`. Both queue a pending row
  for review here; neither admits anybody. The apex form's questions are
  configured at `/admin/settings`.

Admission sets a signed 90-day cookie carrying a **revocation epoch**.
Bumping `AFLDB_BETA_EPOCH` invalidates every outstanding admission at
once — the kill switch. Admin sessions pass the beta gate, held to the same
epoch: an admin cookie is minted at the epoch current at sign-in, so a bump
also retires admin cookies issued before it at the beta gate (AFLDB-ISSUE-362).
An admin holding a pre-bump cookie keeps `/admin` (the database session is
what decides there) but is sent to `/beta` on public pages until they sign in
again (`/admin/login` shows the sign-in form, with a notice, to a signed-in admin
whose cookie is below the current epoch; the sign-in itself is the unchanged
password, TOTP and new-session path), or redeem a beta code.

Middleware verifies signatures only (edge runtime, no database); admin
pages re-check their session against the database on every request. The
residual: within one epoch the beta gate cannot see an individual admin
revocation, so a revoked, deactivated or password-reset admin's cookie still
opens the public pages (nothing under `/admin`) until it expires, at most 12 h.
To cut that short bump `AFLDB_BETA_EPOCH` (also drops every beta admission) or
rotate `AFLDB_SESSION_SECRET` (drops every cookie, including `/admin` doors).

## 4. Vetted data uploads

`/admin/upload` accepts a CSV (≤5 MB) for a registered dataset and walks
it through:

```
staged  ->  validated  ->  approved  ->  promoted
                     \->  rejected        \->  failed (rolled back)
```

* **Staged** — the file is stored byte-for-byte (`data_submissions.content`)
  with its sha256, and parsed into per-row JSON. Malformed CSV, missing
  columns or an oversized file are refused with the reason.
* **Validated** — every row gets `ok` / `warning` / `error` with reasons:
  unknown seasons and duplicate keys are errors; a player or club the
  resolver cannot confidently identify is a **warning**, because
  importing the source spelling unlinked is AFLDB's standard treatment,
  not a failure. Player resolution uses name + season + club stint and
  never guesses between candidates.
* **Approved** — a human read the report. The transition is guarded in
  SQL: a file with error rows cannot be approved.
* **Promoted** — applied in ONE transaction under `afldb_import`,
  recorded as an import batch (`tool = 'admin-upload'`), upserting by
  `(award_id, source_record_id)` so re-promoting a corrected file
  updates rather than duplicates. Any failure rolls the whole thing back
  and marks the submission `failed` with the error.
* **Promotions and the nightly settles (AFLDB-ISSUE-265)** — the datasets
  that write match rows (`match_results`, `player_match_stats` and
  `match_attendance`) take a transaction-level advisory lock `(717275, 4)`
  exclusively before they lock any match, and the AFL Tables and AFL API
  settles take the same lock shared before they write anything, so the two
  never overlap. A promotion that starts while a settle is running, or while
  another match-writing promotion is in flight, waits up to 5 s and is then
  refused with "Another operation … is holding a match this file writes to.
  Nothing was promoted; promote this submission again in a moment." The
  submission is marked `failed`, nothing is written, and promoting it again
  works once the other operation has finished. A settle that finds a promotion
  in flight waits up to 300 s at its start and then fails before writing
  anything, with a message naming the legacy promotion; run it again once
  that promotion has finished. `player_bio` and the award datasets do not
  take the lock.

### Registered datasets

| Key | Feeds | Layout |
|---|---|---|
| `rising_star` | `award_nominations` | FootyWire export (`source_key, season, round_number, player, club`, stats…) |
| `all_australian` | `award_winners` | DraftGuru export (`Player, Club, Position, Captain, Year`) |
| `match_results` | `matches` | One row per match: `season, round_code, match_date, venue, home_club, away_club, home_score, away_score`, optional goals/behinds/attendance |
| `player_match_stats` | `player_match_stats` | One row per player per match: `season, round_code, home_club, away_club, player, club`, plus the box score (kicks, disposals, goals, …) |

A sample CSV for every registered dataset is linked from `/admin/upload`
itself (`public/samples/<dataset-key-with-dashes>.csv`) — a format
template with placeholder rows, not real data to promote as-is.

Adding a dataset is one `DatasetSpec` in `src/lib/ingest/datasets.ts`
(columns, file key, per-row validator, per-row upsert); the UI and
pipeline are generic. `awardSlug` is optional on a spec — set it only
for datasets that feed the `awards` tables; `match_results` and
`player_match_stats` feed their fact tables directly and leave it unset.

**Match/player-stat datasets differ from the award ones in one
important way**: `matches.home_club_id`/`away_club_id` and
`player_match_stats.player_id` are all `NOT NULL`, so unlike an
unmatched player on an award row (a warning, imported unlinked with the
source spelling), an unmatched club or player on these two datasets is
a hard **error** — there is no unlinked representation the schema can
hold for a match or a player-game row. `player_match_stats` also
requires its match to already exist (upload `match_results` first);
`resolveMatch()` looks it up by season, round and the two clubs.

Promoting either of these two datasets changes source-of-truth fact
tables that `player_career_stats` (and Advanced Search) are derived
from. Run `tools/migration/rebuild_derived.py` afterward — the
submission page does not trigger this automatically.

## 5. Email-in CSV intake

A second channel into the same pipeline, for an admin who would rather
email a file than open the browser. `tools/email_intake/
fetch_and_stage.py` polls a mailbox on a systemd timer; for each unseen
message it finds with a CSV attachment, it reads the **subject line as
the dataset key** (`match_results`, `player_match_stats`,
`rising_star`, `all_australian` — spaces become underscores, so
"match results" also works) and POSTs the attachment to
`POST /api/admin/email-intake`.

**This route is authenticated by a shared secret
(`AFLDB_EMAIL_INTAKE_SECRET`), never a session** — the poller runs
unattended on the server, machine to machine. The secret proves the
*caller* is the trusted poller; it says nothing about who *sent* the
email, so the route independently re-resolves the claimed `From`
address against `auth_users` itself and refuses anything that is not a
known, enabled account. Nothing the poller or the email claims is
trusted beyond that.

The secret travels over loopback. The poller POSTs to
`http://127.0.0.1:$PORT` — the app is on the same host by construction
(the unit is ordered `After=afldb.service`), so the request never
reaches the network or the proxy. `AFLDB_INTAKE_URL` overrides it for a
genuinely separate host; it is deliberately not `AFLDB_BASE_URL`, which
is the site's *public* address and would send the secret out and back.

**A `From` address is a claim, not a credential.** Re-resolving it
against `auth_users` establishes that the address belongs to someone
allowed to submit — not that they are the one who sent it, which
anyone can write. So before forwarding anything, the poller requires
that the *receiving* mail server verified the sender (AFLDB-ISSUE-266):

- The message has exactly one `From` header holding exactly one plain
  mailbox. That parsed address is the one forwarded as `senderEmail`.
- The **topmost** `Authentication-Results` header names the configured
  `AFLDB_INTAKE_AUTHSERV_ID` exactly. Each hop prepends its own header,
  so the topmost is the receiving server's and a spoofer's sits
  underneath. If the topmost header is from another server or does not
  parse, the message is refused; lower headers are never consulted.
- That header holds exactly one `dmarc` result. It is `pass`, and its
  single `header.from` equals the From mailbox's domain.

The header is parsed per RFC 8601, not searched as text. A result counts
only where the grammar puts one, so `dmarc=pass` inside a comment, a
quoted value or an envelope address never counts. Malformed headers and
missing, duplicate or conflicting `dmarc` results are refused. SPF and
DKIM passes are not accepted on their own, aligned or not: they vouch
for the envelope sender and the signing domain, and the sender picks
both.

**DMARC authenticates the domain, not the person.** A pass shows the
message came through the From domain's own authenticated mail system.
Whether that system stops one of its users sending as another is up to
the domain. This is not proof of the individual sender. A sender whose
domain publishes no DMARC record gets `dmarc=none` and is refused; a
`p=none` record is enough for properly signed mail to pass. The web
upload form is unaffected.

`AFLDB_INTAKE_AUTHSERV_ID` is **required** while
`AFLDB_INTAKE_REQUIRE_AUTH` is on, which is the default. If it is
missing or invalid, or `AFLDB_INTAKE_REQUIRE_AUTH` is neither true nor
false, the poller exits 78 (EX_CONFIG) before connecting to the
mailbox, so nothing is read, filed or marked. Before enabling the timer
on a host:

1. Find the receiving server's real authserv-id: the name at the start
   of the `Authentication-Results` header on a legitimate message, as
   delivered to the intake mailbox.
2. Check that this server **adds** its header above any existing ones,
   and **removes** inbound headers that already carry its authserv-id
   (RFC 8601 §5). The second check is what stops a sender forging the
   top header.
3. Check that the dmarc result is in that topmost header, with an
   authserv-id. Some stacks write SPF, DKIM and DMARC into separate
   headers. Microsoft 365 writes no authserv-id at all and is therefore
   unsupported.

`AFLDB_INTAKE_REQUIRE_AUTH=false` turns the check off, and should only
be set where something upstream already guarantees it.

Contributors count as senders here, the same as they do at
`/admin/upload`: this is that form's email counterpart, submitting data
is the whole reason the role exists, and an emailed file reaches exactly
as far as a web upload does — staged and validated, with an admin still
reviewing before promotion.

**The script never touches PostgreSQL directly** and carries no
database credential — it calls `stageSubmission` then
`validateSubmission` through the HTTP route, the exact same two pipeline
functions `/admin/upload`'s form calls. Deliberately **not**
`promoteSubmission`: an emailed file reaches `staged`/`validated` only,
exactly like a web upload, so a human still reviews the report and
approves/promotes at `/admin/submissions/<id>`. "Processed by a
script" means *validated*, not auto-applied — nothing about this
channel is allowed to bypass the human-approval step the web path has.

The script never deletes mail. A message it has **finished with** — 
staged, or rejected for a reason that will not change (unrecognised
subject, unverified sender, no CSV attached, a file the route refused
with a 4xx) — is copied to a `Processed` or `Errors` IMAP folder
(created automatically) and marked `\Seen` so it is not picked up
again; the original always stays in the mailbox as a record.

A message whose outcome is **unknown** is treated differently: left
unread, on purpose. If the app was restarting, the request timed out,
or the reply was unreadable, the file may or may not have been staged,
and the only safe answer is to ask again on the next poll. That is safe
to do because `stageSubmission` deduplicates on the file's SHA-256 —
the same bytes resolve to the submission they already made rather than
a second copy of it (`duplicate: true` in the reply). The same
protection covers a double-click on `/admin/upload`.

Exit codes: `0` all clear, `1` something was rejected and needs a
human, `75` (`EX_TEMPFAIL`) nothing was rejected but something is being
retried. A single 75 during a deploy is expected; a run of them means
the app is not answering. `78` (`EX_CONFIG`) means the authentication
settings are missing or invalid; the mailbox was not opened.

### One-time server setup

```bash
# .env: AFLDB_EMAIL_INTAKE_SECRET, AFLDB_INTAKE_IMAP_* and AFLDB_INTAKE_AUTHSERV_ID
# (see .env.example; establish the authserv-id with the three checks above first)
sudo cp deploy/afldb-email-intake.service deploy/afldb-email-intake.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now afldb-email-intake.timer
```

Polls every 5 minutes (`OnUnitActiveSec=5min` in the timer unit).
`journalctl -u afldb-email-intake` shows each run. Dry-run without
touching the mailbox or the app: `python3 tools/email_intake/
fetch_and_stage.py --dry-run` — it reads with `BODY.PEEK[]`, so
listing what is waiting does not mark anything read, and it needs no
secret because it contacts nothing.

The poller's own checks — which senders count as verified, which
attachments count as CSVs, which failures are worth retrying — run
without pytest or a mailbox: `python3 tools/email_intake/
test_fetch_and_stage.py`.

## 6. Bulk award history (Phase 3b)

The historical award load remains a Python importer, run on the server:

```bash
.venv/bin/python tools/migration/import_awards.py            # idempotent full reload
.venv/bin/python tools/migration/import_awards.py --groups under_22  # scoped 22under22 refresh
.venv/bin/python tools/migration/import_awards.py --list-groups
```

It fills `awards` (40 definitions), `award_winners` (3,298 rows: 1,810
DraftGuru awards + 1,158 All-Australian selections from two sources + 330
AFLPA 22 Under 22 selections from the committed 2012–2026 Wikipedia extract),
`award_nominations` (766 Rising Star), `hall_of_fame` (343),
`honour_team_members` (113) and `captaincies` (1,375). Groups that share
tables (`awards`, `all_australian`, `under_22`, `rising_star`) are pulled in
together automatically when a destructive legacy reload needs them, so it
cannot cascade-empty another group's rows. `under_22` itself is a scoped,
non-destructive upsert and can run alone without the legacy SQLite database.

The 22 Under 22 loader reads `data/awards/22-under-22.csv`, records the
dedicated `wikipedia_22under22` provenance and preserves the source spelling
and 1–22 formation order for every player and club. A player link is trusted only when an exact canonical
name or recorded alias is corroborated by that season's match history for the
source club; ambiguous,
unmatched and implausible names remain visible but unlinked. The supplied
"Most Selections" CSV is deliberately not loaded because it is derivable from
the annual teams and contains known omissions.

Any `ambiguous`, `unmatched` or `implausible` selection appears in the
super-admin `/admin/player-links` queue under **Award winners**. The
**22Under22** preset isolates those rows; linking uses the normal audited
numeric-player workflow, and a later scoped `under_22` refresh preserves the
manual resolution. Linked selections are eligible for the Grid Solver's fixed
**Selected in AFLPA 22Under22 team** criterion.

Club references resolve through the identity of the era (a 1980 Charles
Sutton Medal reads **Footscray**), and names the sources could not link
to a player are imported unlinked with the source spelling preserved —
95 Hall of Fame inductees and the pre-1979 All-Australians are
state-league figures with no VFL/AFL record, and that is stated on the
pages rather than hidden.
