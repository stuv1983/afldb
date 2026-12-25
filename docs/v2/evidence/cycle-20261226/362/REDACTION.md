# Redaction of 26 Dec 2026 (AFLDB-ISSUE-362, owner instruction of 26 Dec 2026, section 2)

No value is repeated here. The tools are those of the earlier cycle, `docs/v2/evidence/cycle-20261224b/362/redaction/`.

## Result

| Approved item | What is in it | Done |
|---|---|---|
| `issue-404-406-20261220/data-repair/01-hof-REHEARSAL-transcript.txt`, lines 87 and 277 | One value, on both lines: the DEV digest of `auth_sessions` (150 rows) | **Redacted**, 2 lines |
| `local-repository-lint.json`, `local-repository-lint-complete.json`, `remediation-20261114/qualification/broad-a119a999/eslint.json.gz` | No confirmed sensitive value | **Not changed**: the owner's condition is not met |

## The transcript

- The digest covers only the row id and the user id of each session. It holds no token, token hash, address or IP. It is sensitive because
  the input is guessable, so someone could confirm a guess of which accounts had sessions.
- The marker keeps the result: 150 rows, equal before the apply (line 87) and after it (line 277). No other byte of the file changed.
- No checksum manifest covers this file. `issue-404-406-20261220/REDACTED.txt` lists the two lines.
- The value is now in no tracked file. Git history and the production candidate `3439bb3f` (8 files) keep it. Other DEV digests (tier B5) stay
  in the tree: not approved (REMAINING-EXPOSURE.md).

## The three lint reports

Each is one ESLint JSON line holding the full source of the linted files. Everything the checker reports in them is source text of tests and
two tools:

| Class | In each `local-repository-lint*.json` | In `eslint.json.gz` | Finding |
|---|---:|---:|---|
| Webmail address | 1 | 1 | **Not personal.** See below |
| Other addresses | 12 | 9 | 8 are the other examples in the same test (one a project role mailbox); the rest are fixtures (4 are DSN text, not addresses; 1 is on a rehearsal domain) |
| DSN passwords, distinct texts | 31 | 1 | Test literals; none has the shape of a generated secret |
| Private addresses | 2 lines | 2 lines | Test fixtures |
| Real webmail addresses removed elsewhere, commit author addresses, authentication digests | 0 | 0 | Absent |

**Correction.** The records of 24 Dec 2026 call the webmail address "personal". It is an invented example: its local part is an
ordinary placeholder word, in a list of sample addresses in `tests/db-promotion-check.test.ts`. At `5ef8bff7` it occurs in that test and copies of its source, and
nowhere else. It is not a commit author. The earlier cycle also redacted it in four
ISSUE-316 copies of the test. That does no harm and is left as it is.

So the counts, messages, outcomes and checksums of the three reports stay as recorded, `qualification/SHA256SUMS` still matches, and no
baseline entry is needed for them. Their existing pins stay: tier B6, synthetic.

## Checks

`targets.json` also declares the code and documentation files of this branch ("alsoChanged"), so `--verify` does not report them.

| Check | Result |
|---|---|
| `redact.mjs --apply`, then a dry run | 1 file, 2 lines; then 0 |
| `redact.mjs --verify` against `95ccc05f` | PASS |
| `residue.mjs` | PASS; B5 falls from 42 files and 64 lines to 41 and 62 |
| Baseline | 2 pinned findings removed (one entry), none added: `baseline-subset.mjs` PASS |
