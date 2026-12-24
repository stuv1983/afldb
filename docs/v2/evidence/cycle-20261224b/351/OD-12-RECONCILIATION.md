# OD-12: migration 119's production grant, reconciled with ISSUE-425 and the frozen candidate

24 Dec 2026, cycle c24b stream 351. **OD-12 is PENDING. Nothing here accepts it**, and CAND-M `3439bb3f` is not modified. Production's
table contents have never been read for this question. Sources: [OD-12-DECISION](../../cycle-20261223b/351/OD-12-DECISION.md) (§2 facts, §5
owner texts, still valid), `MINIMUM-ACCESS.md` of the archived branch `claude/c24-425` (`f8290d19`; deleted from `origin`, so only in the owner's private bundle; the parts used are restated here), and re-checks at CAND-M today.

## 1. What `afldb_app` can read after migration 119 on CAND-M

Table-level `SELECT` on two more tables (`app_readable_tables` 55 to 57), including any column added later. No write, no other role.

| Table | Columns | Sensitive part |
|---|---|---|
| `player_link_resolutions` | `id, target_table, target_id, action, player_id, previous_status, admin_user_id, note, created_at, match_method, match_score, algorithm_version` | `note` (curator free text, up to 2,000 characters); `admin_user_id` (an integer; names and e-mail stay unreadable) |
| `data_overrides` | `id, entity_type, entity_key, field_group, override_values, is_active, admin_user_id, created_at, updated_at` | `override_values`, active and **retired**; `admin_user_id` |

On DEV (23 Dec, aggregates) the notes were operator provenance text with five unexplained name-like pairs, and one retired coach override held a
date of birth and an unpublished display name. **Production may differ; it is unread.**

## 2. Who can reach it

| Route | Reaches the two tables through `afldb_app`? | New because of 119? |
|---|---|---|
| Public visitor or signed-in admin using CAND-M normally | No. Every CAND-M read of either table in `src/` runs as `afldb_import` or `afldb_auth` (`READERS-CANDM.tsv`) | no |
| SQL injection in a query on the app pool | Yes | **Yes. This is the added exposure** |
| Someone holding only the `afldb_app` credential, with a route to PostgreSQL | Yes | **Yes** (the DSNs name `localhost`; production's listen settings were not re-read) |
| Compromise of the application process, or of `arm` on the host | Yes, but the same `.env` (`deploy/afldb.service`:33) already carries the import and auth credentials, which could read both tables before 119 | no material change |

## 3. What ISSUE-425 changes, and where

| Part | State | Effect on CAND-M |
|---|---|---|
| (b) the discrepancy page reads curator decisions on the auth pool (PR #132, `78b9ee1f`) | on `main` and DEV; **not in CAND-M** | none: CAND-M does not contain that page. (b) removes the only `afldb_app` readers on `main`, so a later revoke breaks nothing there |
| (a) `afldb_gate`, a DEV/test login for the DraftGuru gate | archived schema branch, unmerged | none |
| (c) the migration revoking both grants (provisional 121) | archived, unmerged; rehearsed (32/32 negative checks, rollback equal) | none. **It must not reach any origin branch before row N** (B21) |

So 425 does not reduce CAND-M's exposure. It makes the exposure removable in the release after CAND-M.

## 4. Residual risk if 119 is accepted for CAND-M

From row 5a until a later release revokes it, a successful SQL injection on the public site, or theft of the `afldb_app` credential alone, could
also read curators' notes, current and retired correction payloads and admin ids. It could not change data or read administrators' names,
e-mail, credentials or sessions. A rollback does not remove the grant. Likelihood was not measured; the unknown is what production's
notes and retired payloads contain.

## 5. The alternative: a replacement candidate

119's bytes cannot change (applied checksums are enforced) and CAND-M's release checks require its grants, so declining 119 means a new candidate.

| | Keep CAND-M | Replacement candidate from `main` |
|---|---|---|
| Content | `7d92042f` + CAND-M; ledger 118 to 119 | everything on `main` `5ef8bff7` (42 first-parent merges and 172 non-record files beyond CAND-M, migration 120, a changed `package-lock.json` (one development dependency, `@axe-core/playwright`), `next.config.ts` and `release.mjs`), plus 425 (a) and (c) as a renumbered migration |
| Production exposure | as section 4, until the next release | 119 and the revoke apply in one sitting, so no lasting grant on the two tables. Migration 120 adds its own app-readable table (`data_issue_adjudications`), a separate acceptance |
| Gains | nothing to redo | fix A′ and its ref bracket are no longer needed; the reboot-aware host gate ships |
| Must be redone | nothing | every candidate pin; P2's class rule; the row 5a state block for three migrations; the GAP-029 profile; build, lifecycle and rollback rehearsal; all packet harnesses; an independent release review of the larger delta; Astra's review from the start; the owner's candidate decision (D-R1b) |
| Time | none | **estimate, not measured:** the CAND-M re-pin and its reviews took 22 to 23 Dec for a smaller change; allow at least 3 to 5 working days before Astra, whose turnaround is unknown |
| Effect on the date | none | none only if it finishes before the endpoint chain does. The endpoint is not purchased, so the two could run in parallel |

OD-11 removes one earlier objection: a replacement no longer costs the 1 January date, because that date is already deferred.

## 6. Recommendation (one; the owner decides)

**Keep CAND-M and accept 119 for it, with ISSUE-425 (a) and (c) required in the following release.** The added exposure needs a second
failure (an injection or a stolen credential) and is read-only, while a replacement puts a larger change through a release path that has not yet
completed once. That change's parts were each reviewed as pull requests; what it lacks is a review as one release, which CAND-M has had. Two things would change this advice: a policy of no unneeded grant on the public role at any time, or the
endpoint decision slipping far enough that a replacement could be fully reviewed without delaying the release.

**If deferred:** CAND-M cannot pass CHECKLIST A18, so no approval, tag move or sitting. Nothing else is blocked today. The texts to sign are
OD-12-DECISION §5, unchanged.
