# Forward redaction of tiers B1, B2 and B3 (D-362-2) and of five later items

148 files (477 lines) no longer show the values. **The values are not gone from the repository:** some of the same ones remain in files the
approval does not cover (table "What is left"), and git history, the production candidate `3439bb3f` and existing clones hold all of them
([HISTORY-REMEDIATION.md](HISTORY-REMEDIATION.md)).

**Later change (26 Dec 2026).** The owner approved lines 87 and 277 of the 01-hof transcript; they are redacted, so the totals are now 479
lines, and B5 residue is 41 files and 62 lines. The three lint reports were examined and hold no confirmed sensitive value: the address
called personal below is an invented example. See
[cycle-20261226/362/REDACTION.md](../../cycle-20261226/362/REDACTION.md). The rest of this record is as written on 24 Dec 2026.

## Result

| | Files | Lines |
|---|---:|---:|
| Listed in `cycle-20261224/362/REMEDIATION-OPTIONS.md` Appendix A (B1, B2, B3) | 131 | 237 |
| Added: production snapshot cluster P5 (B1), not in Appendix A | 13 | 229 |
| Owner instruction 2, section 2: two checksum reports (8 lines), three DEV digest lines | 4 | 11 |
| **Total** | **148** | **477** |

The first two rows were merged in PR #143 (`3a40d882`).

Baseline against `5ef8bff7`: 2,546 to 2,298 pinned findings (`auth-digest` -179, `email` -69), 1,705 to 1,518 entries, none added or raised.
Owner instruction 2 accounts for 2,301 to 2,298.

## Owner instruction 2 (24 Dec 2026, section 2)

The owner approved two more items. Nothing else in B4, B5 or the lint reports was changed.

| File | Lines | What was replaced | What the marker keeps |
|---|---|---|---|
| `remediation-20261114/run6r/checksums/verify-at-15aa89cb.tsv` | 6033, 6035, 6036, 6037 | start of a production-derived `auth_users` digest, quoted twice per row | table, 4 users, and whether it is value A or B; B differs from A. B is the value as `run4/fixup/README.md` quotes it; it does not match the raw logs. The raw after value also differs from A, so the result stands |
| `.../verify-at-9a68ad52.tsv` | 6009, 6011, 6012, 6013 | the same | the same |
| `issue-404-406-20261220/data-repair/01-hof-REHEARSAL-transcript.txt` | 82, 272 | low-entropy DEV `auth_users` digest | 5 rows; equal before and after the apply |
| `.../01-hof-REHEARSAL.md` | 26 | the start of it, and the start of the `auth_sessions` digest on the same line | each equal to the before run |

The `auth_sessions` value on line 26 was not named in the question to the owner. It is redacted because the approval covers the line, and
because leaving it would have needed a new baseline entry for the changed line. The marker stands before the two table names, so that the
checker does not tie the `data_edits` prefix just before it, which is not sensitive and stays, to `auth_users`. The `auth_sessions` value itself
stays in the transcript, lines 87
and 277 (B5).

Why: the first pair repeated values that B1 had removed elsewhere. The second held the value that B3 had removed elsewhere, which someone could
use to confirm a guessed account list.

**Superseded checksum.** `run6r/SHA256SUMS` line 8 covers `verify-at-9a68ad52.tsv` and no longer matches it. The manifest is historical
evidence and was not regenerated: a check there now gives 20 OK and 1 FAILED. `run6r/checksums/REDACTED.txt` explains this, gives the checksums
of the redacted files and names the other records of the earlier bytes. No manifest covers the other three files.

**Limit.** Unedited historical checksums still describe the original files, so redacting short values lowers casual exposure and is not a
guarantee of secrecy. The originals are also in the published history.

## Additions to Appendix A

The owner approved tier B1 "as listed". These 13 files are not in the list. The coordinator ruled that the approval covers them, because they
hold `auth_users` digests of the same 4 Nov production snapshot, inside the same cluster (`remediation-20261114/run4/`).

| Files | Lines | Why the inventory missed them |
|---|---:|---|
| `leaks/raw/fp-*snap*.tsv` (8) | 220 | shortened values; the checker has no rule for them |
| `fixup/raw/m2snap/vitest.log` | 2 | full digests with no table name on the line |
| `shared/raw/dev/mech-b4-siren/` (4: `digest.0.tsv`, `digest.cumulative.diff`, `digest.last.tsv`, `run.log`) | 6 | wrongly classed, see below |

One more line, `fixup/README.md:84`, is in a file that Appendix A does list.

**Correction to the inventory of 24 Dec 2026.** `cycle-20261224/362/INVENTORY.md` (row X3 and its `mech-*` rows) calls `mech-b4-siren` a
synthetic rebuild, class S0. It is not: line 1 of its `run.log` says the database was created from the production snapshot template, with 4
accounts. It is cluster P5, tier B1. That record is left as written. The other X3 paths were checked again: the `*rb*` runs start from the
rebuild template or from an empty `auth_users`, so their class S0 stands.

The first version of this record said the tree had been searched and was clean. That was wrong: review round 1 found `mech-b4-siren`.

## What is left

`redaction/residue.mjs` takes every removed value from `5ef8bff7`, the last commit that held them all, and searches every tracked file for it, for its shortened forms, and
for the addresses. Anything not declared in `redaction/residue.json` fails. At this revision it searched 22,680 files for 45 digest values and 7 addresses.

| Class | Files | Lines | Why it stays |
|---|---:|---:|---|
| B5: DEV account, session and invite digests | 42 | 64 | not approved |
| B4: addresses in ledgers, closed issues, one test, two tools | 11 | 19 | not approved |
| Lint reports: `docs/v2/evidence/local-repository-lint{,-complete}.json`, `remediation-20261114/qualification/broad-a119a999/eslint.json.gz` | 3 | 3 | see below; **owner decision** |
| Fixture address further down four dp-proposal test copies | 4 | 4 | not personal |
| Digest of one test-made account on an isolated rebuild (`fixup/raw/{leftrb,m1rb}/summary.txt`) | 2 | 2 | no real account |
| **Total** | **62** | **92** | |

- The low-entropy DEV digest and the values in the two checksum reports are no longer in the tree.
- **The lint reports** are single lines of about 5 MB that also hold tier B6 findings. Changing one makes all its findings new, which would
  need new baseline entries. Option: replace the three files by a short summary.
- Images, fonts and the two git bundles were read as raw bytes only, so packed text inside them would not be seen. The bundles were examined
  separately, below.
- `issue-404-406-20261220/dev-deploy/DEV-APPLY.md:88` is still reported by the checker. It is a false positive: its prefix belongs to
  `player_link_resolutions`. Appendix A meant line 89, which is redacted.

| ISSUE-316 dp-proposal bundle | Commits | On `main` | Findings in added lines |
|---|---:|---|---|
| `source-P.bundle` | 1 (`def67651`) | yes, already an ancestor | `email` 62, `auth-digest` 3, `dsn-credential` 5, in 30 paths; all in `main`'s history already |
| `proposed-BC.bundle` | 3 | no | 0 |

A bundle cannot be edited without changing its commit ids and approved hashes, so both stay.

## Method and proof

`redaction/redact.mjs` replaces values with `REDACTED (ISSUE-362)`, in the last 11 lines followed by a short note, on the lines named in `redaction/targets.json` (paths, line numbers, kinds;
no value).

- `--verify BASE`: PASS. It rebuilds each file from the base and compares bytes, checks that no undeclared path changed, and then runs the
  whole-tree search above. BASE is the merge base on a branch, or the first parent of the merge commit after the merge (README.md). On a
  later `main`, run `residue.mjs` alone. That search reports `mech-b4-siren` when run on the reviewed revision `f77fd2dd`.
- A second `--apply` and a dry run change nothing. Counts, line counts and line endings are kept.
- No frozen manifest was edited. Each of the 11 `REDACTED.txt` notes lists the changed lines and the older records that hold a previous hash.
- No test, tool, deploy script or CAND-M packet script reads or hashes a changed file.
- In line 1155 of four dp-proposal files five addresses were replaced, one personal and four fixtures, because the check judges a changed line
  as a whole.

## Checks that no longer pass because of the redaction

All belong to ISSUE-316, resolved on 3 Nov 2026. The hash comparison was repeated at `5ef8bff7` and here; the scripts were not run, because
some can contact production.

| Script or list | Now | Before | Still needed? |
|---|---|---|---|
| u3 `metadata-repair-v2/run.cjs` and `-v3/run.cjs` | refuse in every mode: 5 of their pinned files changed | `verify` could check the package; `execute` was barred (review NO-GO) | No. Rejected drafts |
| u3 `metadata-repair-v4/run.cjs` | refuses: 5 files | `verify` worked; `execute` was not barred by the script (review GO, no attempt recorded) | No. Stopped and replaced by v5. Refusing is safer |
| u3 `metadata-repair-v5/run.cjs` | refuses: 4 files | `verify` worked; `execute` was barred (attempt already used) | No. Run once on 25 Oct 2026, accepted |
| dp-proposal `SHA256SUMS`, `readiness/APPROVED-PACKAGE.sha256` | 4 more files differ | the first matched in full; the second already had 4 differences | No. ISSUE-316 is resolved and nothing reads them |
| dp-proposal `run-repaired-restatements.cjs`, `record-readiness-approval.cjs` | refuse | already refused: later source changes, and the approval is already recorded | No |

ISSUE-332, the open successor, names none of these packages. `validation/fixture-inputs.json`, which `docs/testing.md` and the test preflight
do use, is unchanged and pins none of the changed files. So nothing was excluded from the redaction. To check an old package, use a checkout
of `5ef8bff7`.

## Checker gap (not changed)

`evidence:check` does not see a short digest prefix on a line that names no table. A rule for it would match ordinary commit prefixes, so it
is an owner option, not a recommendation. `residue.mjs` covers the values known here.
