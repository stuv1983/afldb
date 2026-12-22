# Stream RC review, round 2: deltas on ISSUE-417 and ISSUE-418

Reviewer: independent, read-only. Round 1 is `REVIEW.md` in this directory.

| Branch | Delta reviewed | Verdict | New CRIT | New HIGH | New MED | New LOW | New INFO |
|---|---|---|---|---|---|---|---|
| `claude/on-417` | `6b58275b..5ff1de99` (fix `68208d21`) | **MERGE** | 0 | 0 | 0 | 0 | 2 |
| `claude/on-418` | `bb64c991..f3ac490f` (fix `9902506d`) | **MERGE** | 0 | 0 | 0 | 0 | 1 |

Method: I read both deltas, grepped every advisory lock in `src`, `tools` and `deploy`, and read the committed
review-fix evidence. I ran no tests; the Linux results quoted are the author's. Both worktrees were clean at the
stated heads. I did not read the Next.js 16 docs; the one framework point (the `key` in `page.tsx`) rests on plain
React key semantics, stated below.

## Per-finding status

| Finding | Status | Basis |
|---|---|---|
| B-M1 (MED) | CLOSED | `tests/fitzroy-acquisition.test.ts:424` is now `it.skipIf(!bytesPresent)`. Author's Linux run without bytes: 24 passed, 1 skipped; with bytes: 25 passed. With bytes the case asserts exit 0, all four section 8 checks and the absence of the SKIP line. The bytes-free case still asserts exit 0, "All checks passed.", no FAIL line and the five derived checks. |
| B-L1 | CLOSED | `ladder-source-labels.json:3` no longer contradicts itself and names the path: one reviewed commit that updates `clubs.json`, re-runs the probe, rewrites the file and moves the section 2 pins. Data rows unchanged. |
| B-L2 | CLOSED | All four section 8 strings are matched as `PASS  <full name>` (`tests/fitzroy-acquisition.test.ts:427`–`:433`). |
| A-L1 | CLOSED | `actions.ts:253` takes `pg_advisory_xact_lock` on the transaction handle, as the first statement inside `authSql.begin`, before the read. Details below. |
| A-L2 | CLOSED | `page.tsx:59` keys the section by `settings.frontendDesign`; `actions.ts:235` echoes `prior.selected` only when `isSiteDesign` accepts it. Details below. |
| A-L3 | CLOSED | `actions.ts:134` is `… ORDER BY key FOR UPDATE`; asserted at `tests/admin-settings-actions.test.ts:285`. |
| A-L4 | OPEN, recorded | No change, as agreed. Candidate for a separate Low issue. |
| A-L5 | PARTIAL, acceptable | The signout project now depends on `site-design-save` when the flag is set. The database-marker half is not done; see below. |

## Specific checks requested

**Advisory lock key.** The key is `hashtextextended('afldb:site_settings:site.frontend_design', 0)`, a bigint.
- The only other bigint-keyed advisory locks in the repository hash strings prefixed `afl_api_identity:provider:` and
  `afl_api_identity:player:` (`src/db/queries/afl-api-player-links.ts:650`–`:661`,
  `tools/migration/correct_afl_api_identity.ts:405`). The strings differ, so a clash needs a 64-bit hash collision.
- Every other advisory lock uses the two-integer form (`717275, 3`, `717275, 4`, fixture and lifecycle namespaces,
  `hashtext(ns), season`). PostgreSQL keeps that key space separate from the single-bigint one, so they cannot clash.
- The same SQL shape already runs in production code at `afl-api-player-links.ts:660`.

**Same transaction, before the read.** Yes. The lock is on `tx`, so it is held until commit or rollback. The unit
test at `tests/admin-settings-actions.test.ts:585` asserts the order lock, select, upsert in one transaction; `:608`
simulates another administrator's first save committing during the wait and asserts a refusal with nothing written.

**No deadlock with the row locks.** `saveSiteDesign` takes the advisory lock, then one row (`site.frontend_design`).
`saveSiteSettings` takes neither: its 15 keys exclude that row and it never takes this advisory key. Nothing else in
the repository takes this key. There is no pair of locks taken in opposite orders. Waits are bounded by the auth
pool's 5 s `statement_timeout`, and a timeout surfaces as an error, never as success.

**Echoed `selected`.** It is echoed only on the three refusals that read nothing, only if it is one of the four
design names, and it is used only for display. In the real form `prior.selected` is the server's own last answer.
A forged prior state changes only the forger's own page, and that person is already an authorised super admin; the
stale guard still refuses any conflicting save. The test at `:626` covers the echo and the rejection of an unknown name.

**`key` in `page.tsx`.** It is `settings.frontendDesign`, the same server-read value passed as `selectedDesign`. A
key is not rendered to the DOM, and the server and client use the same value, so there is no hydration mismatch. The
section remounts only when a revalidation brings a different stored design, which is the intended reset. The one
visible effect is that a "Saved" notice in the design form disappears when a later settings save revalidates; that is
harmless. This is React key behaviour, not verified in a browser at this revision.

**A-L5 partial.** Acceptable. The spec exists only under the opt-in flag, refuses a non-loopback URL, and the run
script starts the server and the spec against the same isolated database. A page-visible database marker would mean
a UI hook added for a test. The residual risk is an operator hand-running the spec against a loopback server that
points at a shared database; it stays LOW and needs no action before merge.

## New findings

**R2-I1 (INFO, 417) — the advisory lock has not run against real PostgreSQL.** The browser check was not repeated at
`68208d21`; the lock is covered by a mocked pool only. The risk is small because the identical statement form is
already in production code. Recommend re-running the opt-in browser spec once in merge validation.

**R2-I2 (INFO, 417) — the `key` remount has no automated test.** Author-disclosed. The same browser re-run could
cover it by saving a design and then the settings form.

**R2-I3 (INFO, 418) `tests/fitzroy-acquisition.test.ts:424` — the title says "[blocked: witness bytes not staged]"
even when the bytes are staged and the case passes.** The verbose with-bytes output shows a passing line carrying
that prefix. Cosmetic; if wanted, build the title conditionally.

## Verdicts

- **`claude/on-417` at `5ff1de99`: MERGE.**
- **`claude/on-418` at `f3ac490f`: MERGE.**

Carried to merge validation, unchanged from round 1: the full DB-free suite on both branches, and for 418 with and
without the witness bytes staged.
