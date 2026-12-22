# RD round 2: `claude/on-411` at `c9e85eda` (AFLDB-ISSUE-411)

- **Subject:** `git diff 88821e6f c9e85eda` (3 commits: `2e3695f9` fixes, `bad69f7a` scripts, `c9e85eda` recapture).
  `88821e6f` is the clean merge of origin/main `921feecd`; the branch now contains main, so it merges by fast-forward.
- **Method:** read-only, as round 1. Source and doc diff read in full; every writer of `fixtures.status_reason` and
  `fixtures.source_id` traced; 3 of the 32 recapture images viewed (Classic 1440 light status crop, Stats Desk 390
  dark status crop, Club Archive 1440 dark status crop) plus one `review-checks.json`. No test or build run by me; the
  author's round-2 counts (3,279/0/0 unit, 99/0/0 integration) are not re-run.

## Verdict: MERGE

No CRIT, HIGH or MED remains. Three LOW items stay open as recorded follow-ups, by declared decision. Three owner
questions (D-411-10, D-411-11, D-411-12) are open and none blocks the merge. One new INFO.

## Per-finding status

| Finding | Status | Basis |
|---|---|---|
| **M-1** provider reason published | **CLOSED** | `publicStatusReason` (`src/lib/fixtures/public.ts`) returns a reason only for `status = 'cancelled'`, `sourceKey === 'manual_admin_edit'`, and text with no provider wording or `abandoned:` marker. See "M-1 leak analysis" below. |
| **M-2** settle fan-out against D-232-3 | **CLOSED** | `tools/current-season/settle-afl-api-fixture-schedule.ts` has no diff against origin/main `921feecd` (`git diff --quiet` exit 0). A test pins the absence. Deploy doc corrected. |
| **M-3** club-panel freshness overstated | **CLOSED (wording)** | Comments in `clubs/[slug]/page.tsx`, `seasons/[year]/fixtures/page.tsx` and `revalidate-season/route.ts`, the deploy doc and D-411-2/7 now state the 24 h bound and that AFL API settles post nothing. Acceptance is owner question D-411-11. |
| **L-1** "Result recorded" precedence | **CLOSED** | `fixtureState`: own single result (played) > cancelled > own ambiguous result > unconfirmed > scheduled. The round-wide `roundResultCount` lateral and the label rule are removed. Unit and integration tests cover each step. |
| **L-2** source-string settle test | **CLOSED (moot)** | The call is gone; the remaining test asserts its absence, which is the right shape for a prohibition. |
| **L-3** undated dropped fixture stays upcoming | **OPEN, recorded** | No code change; in the ledger proposal's follow-ups. Acceptable. |
| **L-4** cosmetic limits | **OPEN, recorded** | Confirmed again, with one addition from the recapture (below). Acceptable. |
| **L-5** fan-out expires every club page | **OPEN, declared** | Unchanged; owner question stays in D-411-7. Acceptable. |

## The specific checks requested

### Settle file and D-232-3

- **Byte identity:** `settle-afl-api-fixture-schedule.ts` at `c9e85eda` is identical to origin/main.
- **Everywhere else:** the only `revalidateSeason`/`readRevalidateConfig` callers are the ones that existed before this
  branch (`settle-afltables.ts`, `tools/maintenance/revalidate-season.ts`, the Brownlow action, the award fan-out) plus
  the new `fixture-season-fanout.ts`, which is reached only from the capability-guarded admin route handler. No deploy
  script or unit changed. Both AFL API units still unset `AFLDB_REVALIDATE_SECRET`. D-232-3 is respected.

### M-1 leak analysis: can provider text ever be published?

Writers of `fixtures.status_reason` and `fixtures.source_id`, all of them:

| Writer | Source it writes | Reason it writes | Can it leak? |
|---|---|---|---|
| `afl-api-fixture-writer.ts` (insert and update) | `afl_api`; the update is `WHERE … source_id = $12`, so it never touches another source's row | `transitionReason()` strings, or NULL | No: source gate fails. |
| `admin-fixtures.ts` create and batch create | `manual_admin_edit` | none (scheduled) | No. |
| `admin-fixtures.ts` cancel, reinstate, void, and the general update (line 1520) | never changes `source_id` | admin-typed text, or NULL on reinstate | Only the admin's own text. |
| `tools/migration/common.py` promotion replay | re-creates `manual_admin_edit` rows from their override payloads | the admin's stored reason | No provider row is replayed as manual. |
| Migrations 097 and 118 | none | none (118 rewrites no row) | No. |
| AFL Tables | does not write `fixtures` | n/a | n/a |

- **Admin edit of a provider-cancelled row:** impossible. Every admin mutation passes the single owner guard
  (`admin-fixtures.ts:1431-1443`) and is refused with `provider_owned` unless the row's source is
  `manual_admin_edit`. So a provider string cannot be carried forward under the manual source by any edit path.
- **Second layer:** if a row somehow were manual and carried provider wording (a direct SQL repair, a future writer),
  the wording filter (`/AFL API status|provider match/i`, and the `abandoned:` prefix) still withholds it. Tested with
  the real strings under `sourceKey: 'manual_admin_edit'`.
- **Unknown source:** `sourceKey` NULL or any other key returns null (fail closed). Tested.
- **Serialisation:** the raw row never reaches a client component; pages pass only the view (`statusDetail`). The
  author's check found no provider text in the served HTML or RSC payload in any of the four builds.
- **Grant:** the reader now joins `sources`. `sources` is created in `001_foundations.sql` and is in the catalogue-seeded
  `app_readable_tables` of migration 039, and `admin-fixtures.ts` already joins it through the same client. No
  production 500 risk from this join.

### `transitionReason()` export

The only change in `afl-api-fixture-writer.ts` is the `export` keyword and a doc comment. Body, call site and stored
strings are unchanged, so the writer's behaviour is unchanged. `public.ts` does not import the writer; the tests import
it to pin the filter against the real strings.

### `docs/deployment.md`

- **Accuracy:** "what the secret authorises" now lists the three season paths and the `/clubs/[slug]` pattern, names
  `/admin/fixtures/revalidate` as a caller (two seasons per request, matching `MAX_FIXTURE_FANOUT_SEASONS`), and states
  the 1 h and 24 h bounds correctly. The line near 1724 keeps D-232-3.
- **Caddy commands:** `sudo cp …/deploy/Caddyfile.production /etc/caddy/Caddyfile`, `sudo caddy validate --config
  /etc/caddy/Caddyfile`, `sudo systemctl reload caddy` are the same three commands the repository already documents
  (`deploy/Caddyfile.production:3-5`, `docs/apex-coming-soon.md:87-89`). Correct for this layout.
- **Overnight safety:** the block is release documentation. Nothing on the branch executes it, and no script, unit or
  timer changed.

### Screenshots (`screens-review/`)

- Classic 1440 light and Club Archive 1440 dark: the admin row reads "Cancelled (Venue unavailable (synthetic test
  row))", the two provider rows read "Cancelled" and "Abandoned" alone, no provider text, no "Result recorded".
  Matches the README.
- Stats Desk 390 dark, table scrolled to its end: the pinned Home column sits over the Status column, so status words
  are cut ("Schedul", "Cancell", "Abando"). The author declared this in the README and RETURN §8 as part of L-4. It is
  a pre-existing table rule of the three designs, readable at intermediate scroll positions. LOW; a follow-up should
  unpin Home, or put Status before it, on fixture tables below 430 px.

## New in round 2

- **N-1 (INFO).** With the label rule removed, a finals fixture that still carries a provider label after its round
  has been played reads "To be confirmed" until a fixture refresh resolves the label. That is the conservative side of
  L-1 (no false "recorded" claim) and is stated in D-411-5. It adds weight to the refresh-cadence owner question;
  no change needed to merge.

## Operational reminders (unchanged)

- DEV and production each need the updated Caddyfile installed and Caddy reloaded, or `/seasons/<yyyy>/fixtures`
  returns the edge's 404.
- On a release-route host, copy the Caddyfile from a checkout at the released revision, not from an older checkout.
