# Forward redaction of tiers B1, B2 and B3 (D-362-2)

The current tree no longer shows the listed values. Git history, the production candidate `3439bb3f` and existing clones still hold them;
only the options in [HISTORY-REMEDIATION.md](HISTORY-REMEDIATION.md) touch those.

## Result

| | Files | Lines | Commit |
|---|---:|---:|---|
| Listed in `cycle-20261224/362/REMEDIATION-OPTIONS.md` Appendix A (B1, B2, B3) | 131 | 237 | `949f1b6f` |
| Added: same tier B1 values the checker had missed | 11 more | 231 | `9ca08caf` |
| **Total** | **142** | **468** | |

Baseline: 2,546 to 2,307 pinned findings (`auth-digest` -170, `email` -69), 1,705 to 1,525 entries, none added or raised (`3a506171`).

**The added set.** Searching the tree for the redacted values found the same production-derived `auth_users` digests, cut to 8 characters
and without a table name on the line, in 8 `run4/leaks/raw/fp-*snap*.tsv` files, `run4/fixup/README.md:84`,
`run4/fixup/raw/m2snap/vitest.log` and two `run6r/checksums/verify-at-*.tsv` reports (all under `remediation-20261114/`). Leaving them
would have defeated the redaction next to them. They are in a separate commit so that a reviewer can reject them alone.

## Method and proof

`redaction/redact.mjs` replaces values with `REDACTED (ISSUE-362)` on the lines named in `redaction/targets.json` (paths, line numbers and
kinds; no value). It has a dry run, `--apply`, and `--verify BASE`, which rebuilds each file from BASE and compares bytes.

- `--verify 5ef8bff7`: PASS. Only the replaced values differ; row counts, line counts and line endings are kept.
- Every other path that existed at `5ef8bff7` is byte-identical, except those named in `alsoChanged` (this directory, the baseline, the
  ISSUE-408 packet documents and the `REDACTED.txt` notes).
- A second `--apply` and a dry run change nothing.
- No frozen manifest was edited. Each of the 11 `REDACTED.txt` notes lists the changed lines and the older manifests whose recorded hash no
  longer matches.
- No test, tool, deploy script or CAND-M packet script reads or hashes a changed file. The ISSUE-316 `run.cjs` v2 to v5 check their own
  manifests, so they now refuse to run. ISSUE-316 is resolved; that is intended.

In line 1155 of four dp-proposal files five addresses were replaced, one personal and four fixtures at real domains, because the check
judges a changed line as a whole.

## Exceptions: still present, with reason

| Where | Finding | Why it stays |
|---|---|---|
| `docs/v2/evidence/local-repository-lint.json:1`, `local-repository-lint-complete.json:1` | personal address | Each file is one line of about 5 MB that also holds tier B6 findings. Changing the line makes all of them new, which would need new baseline entries. Owner option: replace both files by a short summary |
| `docs/v2/evidence/remediation-20261114/` `qualification/broad-a119a999/eslint.json.gz` | personal address, compressed | Not in Appendix A; editing means repacking a hashed archive. Same owner option |
| `docs/v2/evidence/issue-404-406-20261220/dev-deploy/DEV-APPLY.md:88` | `auth-digest` | False positive: the prefix belongs to `player_link_resolutions`. Appendix A meant line 89, which is redacted |
| `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/bundles/` | see below | A Git bundle cannot be edited without changing its commit ids and the approved package hashes |
| Tiers B4 and B5 | ledgers, closed issues, code, tests; DEV full-column digests | Not approved. The same DEV low-entropy value as in B3 remains in `data-repair/01-hof-REHEARSAL-transcript.txt` (82, 87, 272, 277) and short DEV prefixes in `issue-404-406-20261220/validation/VALIDATION.md` (56, 57) |

**The two bundles** (examined in a scratch clone, counts only):

| Bundle | Commits | On `main` | Findings in added lines |
|---|---:|---|---|
| `source-P.bundle` | 1 (`def67651`) | yes, already an ancestor | `email` 62, `auth-digest` 3, `dsn-credential` 5, in 30 paths. All are in `main`'s history already |
| `proposed-BC.bundle` | 3 | no | 0; author addresses use a reserved `.invalid` domain |

Deleting `source-P.bundle` would remove nothing that history does not still hold.

## Checker gap (not changed)

`evidence:check` does not see a short digest prefix on a line that names no table. A rule for it would match ordinary commit prefixes,
so it is an owner option, not a recommendation.
