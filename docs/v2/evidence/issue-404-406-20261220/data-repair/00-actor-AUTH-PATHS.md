# AFLDB-ISSUE-404: data-corrections attribution actor, authentication and recovery paths

Status: DEV/rehearsal artefacts written and rehearsed; **nothing has been run on `afldb_dev` and nothing on production**.
Owner decision 21 Dec 2026 (Option 1): a dedicated, disabled, attribution-only actor, following the ISSUE-235/237 pattern.

## 1. The identity

| Item | Value |
|---|---|
| Email | `system-data-corrections@afldb.com` (fixed by the owner/orchestrator brief; see finding F-A1 below) |
| Purpose | "AFLDB automated data corrections (attribution only; cannot sign in)" |
| Role | `super_admin` |
| State at creation | `password_hash` NULL, `totp_secret` NULL, `disabled_at` = now(), every other column at its schema default (`totp_last_step` NULL, `must_change_password` false, `password_changed_at` NULL, `can_manage_admins` false); no sessions; no invite |
| `auth_users.id` | **Not yet assigned on DEV** (nothing created there). Rehearsal databases got id 40 / 41 / 42, which is meaningless for DEV. The id is recorded in `00-actor-DEV-RESULT` after the operator runs `00-actor-apply.sql` on DEV. |
| Created by | `tools/migration/ensure_issue404_data_corrections_actor.ts` (`npm run db:issue404:ensure-corrections-actor -- --target afldb_dev`) or the SQL twin `00-actor-apply.sql`; both mirror `insertAttributionOnlyActor` (`tools/migration/rebuild_manual_registrations.ts:561-568`) and never update an existing row |

### Why `super_admin` (the minimum the existing implementation permits)
The writes this actor is named on are `SUPER_ADMIN_ONLY` capabilities: `data.awards.edit` (`src/lib/auth/capabilities.ts:136-137`),
`data.coaches.edit` (`:95-96`) and `data.dataEditor` (`:81`). Nothing in the database constrains the role of an override author
(`data_overrides.admin_user_id` is only `NOT NULL REFERENCES auth_users`, migration 073; no triggers exist on `auth_users`,
`data_overrides`, `data_edits`, `hall_of_fame` or `player_link_resolutions`), and the import replay never joins `auth_users`
(`tools/migration/common.py` ~3339-3559, called at `import_awards.py:2332`), so a disabled actor does not break replay.
`contributor` was rejected, not merely unnecessary: `overwritableRoles` always includes contributor, and a non-super delegated
manager may invite an existing contributor address (`src/app/admin/admins/invite-actions.ts:58-70`), so a contributor actor is
the easiest of the three roles to hijack. An existing `admin`/`super_admin` address can be overwritten only by a super_admin issuer
(`overwriteRefusal`, `src/db/queries/admin-invites.ts:165`).

## 2. Every path that could enable or credential the account, and the control that stops it

"Enable" = clear `disabled_at`. "Credential" = give it a password hash and a TOTP secret. Signing in needs **both**, plus `disabled_at IS NULL`.

| # | Path | What it can do to this actor | Control that stops it (file:line) | Needs a further deliberate admin act? |
|---|---|---|---|---|
| 1 | Admin login form | nothing: it cannot authenticate | `src/app/admin/login/actions.ts:44-63` selects only `role IN ('admin','super_admin') AND disabled_at IS NULL`, then requires a verified password **and** a TOTP step; a dummy-hash compare runs when the user is absent | n/a (no write) |
| 2 | Per-request session resolution | nothing: a session for a disabled user is dead | `getAdminUser`, `src/lib/auth/session.ts:303-316` re-reads `disabled_at IS NULL` and role on every request | n/a |
| 3 | Issue a login session | refuses a row that cannot sign in | `issueLoginSessionInTransaction`, `src/db/queries/admin-credentials.ts:138-150`, gated by `maySignIn` (`:63`) | n/a |
| 4 | Lifecycle "reactivate" (admin UI) | clears `disabled_at` **only** | `src/db/queries/admin-users.ts:289-297` (`disabled_at = NULL`, guarded `AND disabled_at IS NOT NULL`); needs an enabled, enrolled super_admin actor (`:176-398` lifecycle steps). Does not set password or TOTP, so the account still cannot sign in (path 1) | **Yes**: a super_admin must click reactivate |
| 5 | Temporary password (admin UI) | sets `password_hash` and `must_change_password=true` **only**; no TOTP | `issueTemporaryPasswordInTransaction`, `admin-credentials.ts:238-275`: the issuer must be a super_admin able to sign in (`maySignIn(actor)`, `:255`); it never writes `totp_secret`, so the account still cannot sign in | **Yes** (and still insufficient alone) |
| 6 | Own-password change | n/a | `changeOwnPasswordInTransaction`, `admin-credentials.ts:190-214`, requires a live session and `maySignIn(row)` (`:198`); the actor has neither | n/a |
| 7 | **Invite redemption** (the one path that writes both factors and clears `disabled_at`) | enable + credential + may change role | `redeemInviteInTransaction`, `src/db/queries/admin-invites.ts:234-323`, upsert at `:280-295` (`ON CONFLICT (email) DO UPDATE ... disabled_at = NULL`). Requires (a) a live invite token created by a `people.admins.manage` holder (`src/app/admin/admins/invite-actions.ts:23`), (b) a live issuer authority (`issuerAuthorityRefusal`, `admin-invites.ts:136`), (c) `overwriteRefusal` (`:165`) allowing the overwrite: a super_admin target can only be overwritten by a super_admin issuer, and the invite link is shown once to the issuer, never emailed | **Yes**: a super_admin must create the invite and someone must hold and redeem the link |
| 8 | Operator CLI `tools/admin/create-admin.ts` | enable + credential (`ON CONFLICT (email) DO UPDATE`, `disabled_at = NULL`) | `tools/admin/create-admin.ts:164-180`; needs the auth owner DSN (`AFLDB_AUTH_DATABASE_URL`) on the host and a shell | **Yes**: an operator must run it for this exact address |
| 9 | Self-service forgot/reset password | none exists | No such route or action exists for `auth_users`; the beta tables (`beta_*`) are a separate store and do not read or write `auth_users` | n/a |
| 10 | Creation tool / SQL re-run | could "repair" an enabled row | **Refused**: `ensure_issue404_data_corrections_actor.ts` `ensureCorrectionsActor` and `00-actor-apply.sql` never UPDATE; any deviation (enabled, wrong role, password, TOTP, TOTP counter, temp-password flag, password-changed stamp, `can_manage_admins`, any session) STOPs, and an **open invite for the address STOPs creation** (accepting one would re-enable it). Rehearsed negative tests in `01-hof-REHEARSAL.md` §6 | n/a |
| 11 | Import / replay / rebuild | none | Replay never reads `auth_users`; the rebuild's actor remap (`rebuild_afl_api_adjudications.ts` `remapActors`) only inserts missing attribution actors and never updates a row; the only DB-side viability check, migration 105 `assert_viable_super_admin_actor`, is called solely by one-off production registration tools and **refuses** a disabled actor, it does not enable one | n/a |
| 12 | Database role grants | the app reads/writes `auth_users` | Out of scope of this change; the existing role split (owner DSN vs app DSN) is unchanged | n/a |

**Result.** No path enables or credentials the account without a further, deliberate, visible admin or operator act. The strongest
single path is #7: a super_admin creating an invite for this exact address and a person redeeming it. That is an explicit act that
leaves an `admin_invites` row and an audit trail, and the creation SQL/tool now STOPs on a pending invite. Nothing here is graded
as a finding that "enables with no further admin action".

## 3. Findings

| ID | Grade | Where | Summary |
|---|---|---|---|
| F-A1 | **MED, escalated to the orchestrator** | `tools/db/promotion-check.ts:961-1006` (`gateFixtureIdentities`, `TEST_FIXTURE_EMAIL_SQL`); `EMAIL_BEARING_TABLES` includes `auth_users` (`promotion-inventory.ts:2622-2663`) | The fixed address (as first briefed) `system-data-corrections@afldb.invalid` sits in the reserved fixture domain `.invalid`. The promotion check **fails** pre-cutover/candidate/production phases with "A reserved-domain identity can never be a production identity. REFUSED." on a database that holds it (the `--allow-fixture-identities` escape exists for DEV only). DEV is unaffected (admin 21 already uses `example.invalid`). A production packet that creates this actor would therefore block the next production promotion gate until the row is removed or renamed. `assert_viable_super_admin_actor` (migration 105) also refuses `.invalid`, but it is not on this path. **Not changed by me**: the address is a brief-fixed constant. Both the tool (`--email`) and the SQL (`-v actor_email=...`) accept an alternative, so adopting e.g. `system-data-corrections@afldb.com` needs no code change. Owner decision needed before any production use. |
| F-A2 | INFO | `admin-invites.ts:280-295` | Invite redemption is the one path that can fully enable the account; it needs a deliberate super_admin invite. Mitigated at creation by the open-invite STOP; there is no standing control after creation other than the admin-list visibility of a disabled super_admin. |
| F-A3 | INFO | `tools/migration/ensure_issue237_recovery_actor.ts` | `readActorState` is not exported there, so the 404 tool duplicates that one query. The 237 tool is untouched and stays hard-wired to `afldb_test`. |

## 4. How it is created (operator commands; nothing here has been run on DEV)

DEV, SQL twin (one transaction, prints `ACTOR CREATED` or `ACTOR VERIFIED, UNCHANGED`; refuses unless `current_database() = 'afldb_dev'`):

    PGOPTIONS='-c statement_timeout=30000' psql -X -v ON_ERROR_STOP=1 -f 00-actor-apply.sql   # PG* env or a 0600 service file; no DSN on argv

DEV, Node tool (same contract): `npm run db:issue404:ensure-corrections-actor -- --target afldb_dev` with `AFLDB_OWNER_DATABASE_URL` set.

Production: `00-actor-PROD-apply.sql` (refuses unless `current_database() = 'afldb_prod'` **and** `-v production_packet_approved=yes`). **NOT EXECUTED.** Do not run until F-A1 is decided.


**F-A1 disposition (orchestrator, 21 Dec 2026).** Resolved without an owner round-trip (MED, orchestrator-owned): the actor email is `system-data-corrections@afldb.com` in every packet, the actor tool constant and its test (DEV and production alike, one reusable identity). Reason: `.invalid` is refused by the production promotion identity gate (`tools/db/promotion-check.ts:961-1006`), which would block every later production promotion; `afldb.com` is the project's own domain, no mailbox is intended for that local part (not verified against the domain's mail configuration), and per section 1 of `00-actor-AUTH-PATHS.md` mail delivery grants no access (the only enabling path is a deliberate super_admin invite, which the creation guard refuses while open). Rehearsal transcripts recorded before this change still show the earlier `.invalid` address; the SQL logic is unchanged apart from the address literal. Any precondition above asking for an F-A1 decision is satisfied by this note.
