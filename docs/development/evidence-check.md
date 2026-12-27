# Sensitive-evidence check (`npm run evidence:check`)

AFLDB-ISSUE-362. **The repository is public.** Committed evidence must not carry digests or fingerprints of
authentication, beta-access, admin-invite, session or credential tables, nor e-mail addresses, credentials,
private addresses or session cookies. A digest of a small table is not safe to publish just because it is a
digest: for a table whose other columns are guessable it is a confirmation oracle, and equal digests across
files link states over time.

The checker is `tools/dev/evidence-check.mjs`. It has no dependencies and works in any checkout with Node 22
or later. **It never prints a matched value**: every finding is `path:line: rule` only, so its output is safe
to paste into evidence, issues and messages.

## Commands

```bash
npm run evidence:check                                   # staged changes (what the pre-commit hook runs)
npm run evidence:check -- --range origin/main..HEAD      # every commit of a branch, plus its messages
npm run evidence:check -- --all                          # the whole working tree, against the baseline
npm run evidence:check -- --files path/a path/b          # named files
node tools/dev/evidence-check.mjs --repo <checkout> --range <base>..HEAD   # another checkout, this policy
```

Exit 0 means no new finding, 1 means at least one, 2 means refused (bad range, bad baseline, usage).
`--format tsv|json` gives machine-readable output (still without values); `--show-baselined` also lists the
pinned findings.

`--range` and `--staged` make two passes:

1. **Added lines**, each non-merge commit on its own, with the post-image file as context, plus every commit
   message. A finding on an added line is **new whatever the baseline holds**, unless the identical line was
   removed in the same commit (a move, a rename, a line-ending change); only such a carried line is matched
   against the baseline, under the path it was removed from. Editing a line that carries a pinned finding
   therefore fails: remove the value while you are there. A value added in one commit and removed in a later
   one still fails: once pushed, the intermediate commit is public, and the PR merge brings it onto `main`.
2. **Changed files whole**: every file changed across `A...B` (or staged) is scanned at the tip and matched
   against the baseline by count, so one more copy of a pinned line fails even when it arrives in a merge
   commit (pass 1 skips merges).

`merge:ready` runs `--range main..HEAD`; `preflight --mode implementation` runs the same range plus the staged
diff, and `preflight --mode merge` (operator work on `main`) runs `origin/main..HEAD`, what would be pushed. A
finding or a refusal is a `FAIL`/BLOCKED line in their report. The gates also report:

- a **policy change** (the baseline, the allowlist or the checker itself) in `base...HEAD`: see below;
- **commits whose author or committer address** is outside the allowlist and the reserved/noreply domains, as
  a `WARN` with a count (never the address). Commit metadata is published with the branch; it is not file
  content, so no redaction of files removes it (AFLDB-ISSUE-362, REMEDIATION-OPTIONS). The gates also run the
  stricter `npm run identity:check`, which FAILS on such a commit when it is not on `origin/main`
  ([WORKFLOW.md, Commit identity](WORKFLOW.md#commit-identity)).

### What is scanned, and what is not

Scanned: tracked text files up to 64 MiB, as UTF-8, UTF-16 with a BOM, or Latin-1 (a non-UTF-8 log); a file
with a few NUL bytes is still text. A `.gz` file is inflated (up to 256 MiB) and scanned as `<path>!`; a
`.tgz`/`.tar.gz` is inflated and each text member is scanned as `<path>!<member>`.

**Not scanned, and listed as `NOT SCANNED <path>: <reason>` (a count by reason under `--all`; every path in
`--format tsv|json`):** binary files (images, fonts), files over 64 MiB, git bundles (they hold arbitrary
objects: unbundle and scan the result), zip/xz/bzip2 archives, and binary tar members. A NOTE is not a pass
for those files.

Shapes the rules do not cover (review them by hand): a digest written in words or split across lines; a
digest more than one record away from the table name with neither a delimiter, a short space-separated
record nor the multi-line context below; an unlabelled 40-hex in a longer prose line (it reads as a commit id); generic table names (`admins`, `sessions`, a digest of an `email` column; the schema has no such
table today); credentials in other formats (a `.pgpass` line, YAML `PGPASSWORD:`/`password:` keys, opaque
bearer tokens, passlib-style scrypt, PuTTY keys); URL-encoded e-mail addresses; IPv6 unique-local
addresses; anything inside a binary format.

## Rules

| Rule | Rejects |
|---|---|
| `auth-digest` | a digest-shaped value (hex md5/sha224/sha256/sha384/sha512, sha1 where attributed, `0x`/`\x` prefixed hex, padded base64, a truncated `abcd1234…`, a labelled `md5=` value, or a 64-bit decimal fingerprint) attributed to an `auth_*`, `beta_*`, `admin_invites`, `password_hash`, `token_hash`, `totp_secret`, `code_hash` (and similar, camelCase included) name: (a) the value starts within 96 characters after the name with no sentence break between, or ends just before it; (b) a `\|`, tab or comma record has one field naming the table and another that is wholly a digest, at any distance; (c) it sits in a Markdown table column whose header names the table; or (d) it is a bare digest line (psql aligned or expanded output, `md5 \| …`, a JSON `"digest": …`) within 6 lines after a line naming the table, until two consecutive blank lines (one blank line keeps the context), a section header, a Markdown row of another table or a line about another table; or (e) a short space-separated record of at most 6 fields (`auth_users 6 <digest>`, 40-hex included) whose other fields are numbers or label words |
| `auth-derived-digest` | a digest next to a file named after such a table (`auth_users.tsv`) |
| `email` | an address outside the reserved test domains (`.test`, `.invalid`, `.localhost`, `.example`, `example.com/net/org`) and the allowlist |
| `dsn-credential` | `scheme://user:<password>@host`, or a `PGPASSWORD=` literal, whatever characters it holds. Accepted (a **closed list**, `EXACT_PLACEHOLDERS` in the checker): the published placeholders this repository uses (`CHANGE_ME`, `CHANGE_ME_TO_32_RANDOM_CHARACTERS`, `CHANGE_ME_TO_48_RANDOM_CHARACTERS`, `REDACTED`); template syntax that is not a value (an angle slot `<password>`, a printf slot `%s`, a template expression `${...}`, an UPPER_CASE variable `$PW`, a double-quoted shell variable `"$pw"` in an assignment); the masks `***`, `...`, `…`; a value that is wholly code (`$(cat file)`, `"+q(u.password)+"`), and the documentation notation `scheme://user:password@host` when every part is the generic name of the part. Nothing else is a placeholder: not a bare word (`password`, `secret`, `pw`, `x`, `changeme`), not a look-alike (`YOUR_…`, `SET_…`, `change-me`, `xxx`), not `{…}`, `[…]`, `%PW%` or a lower/mixed-case `$word` outside quotes: a real password can be any of those. A new published placeholder is added to the list by a reviewed checker change |
| `credential-literal` | a libpq/query-string `password=` literal, `ALTER\|CREATE ROLE\|USER ... PASSWORD '...'`, or an env-style `*_PASSWORD=`, `*_SECRET=`, `*_TOKEN=`, `*API_KEY=` literal, with the same placeholder exemptions; a value that reads a variable, calls a function, or holds template, regex or escape syntax is code, not a literal |
| `private-key`, `token`, `password-hash`, `totp-secret` | PEM private keys; GitHub/AWS/Slack/OpenAI-style tokens and JWTs; bcrypt/argon2/scrypt/crypt/pbkdf2 hashes; `otpauth://` secrets |
| `cookie-value` | `afldb_admin`, `afldb_beta` or `nl_sid` carrying a value |
| `private-address` | an RFC 1918 IPv4 address outside the allowlist |
| `host-only-file` | a committed file named `*.host-only` or `*.host-only.<ext>` |

Names inside paths and migration file names (`023_auth_submissions.sql` and its ledger checksum) are not
attributions; a count, `count-only` or `host-only` is not a digest.

## How to fingerprint a sensitive table instead

Record the **count** in evidence, keep the digest **on the host**, and record only the comparison result:

```bash
AFLDB_FP_HOST_ONLY=/mnt/ssd/<run>/fp-pre.host-only.txt node tools/v2/visual-db-fingerprint.mjs > fp-pre.txt
# ... later ...
cmp -s fp-pre.host-only.txt fp-post.host-only.txt && echo EQUAL || echo DIFFER   # commit this line only
```

`tools/v2/visual-db-fingerprint.mjs` and `tools/v2/rollback-fingerprint.ts` do this already: sensitive tables
print as `rows host-only`, the digest goes to a `0600` `*.host-only` sidecar that the checker refuses to
commit (and `.gitignore` ignores), and `--compare` reports EQUAL/DIFFER. When the sidecars are missing,
`rollback-fingerprint.ts --compare` reports NOT COMPARED with exit 3, never IDENTICAL, unless
`--allow-missing-host-only` is given, and then the verdict names the tables not compared. The visual kit says
`NOT RETAINED and NOT COMPARED` when `AFLDB_FP_HOST_ONLY` is unset, and refuses a target inside the checkout. New kits should follow the same pattern (count plus host-only
EQUAL/DIFFER) and import `isSensitiveTable` from `tools/dev/evidence-check.mjs` rather than keep a list.

## Baseline and allowlist (owner approval required)

- `tools/dev/evidence-check-baseline.json` pins the findings that were already on `main` when the check was
  introduced (`4930000b`, cycle of 24 Dec 2026). Each entry is `path`, `rule`, a 16-hex fingerprint of the
  line **with every sensitive-shaped value masked**, and a count. It holds no value and no function of a
  value. A pinned line passes where it is. In the diff modes a finding on an added line fails unless the
  identical line was removed in the same commit (a move or rename keeps its pin); in every mode one more
  copy of a pinned line in the same file, or the same line in another file, fails. The fingerprint masks
  every sensitive-shaped value (digests, addresses, DSN and `PGPASSWORD`/cookie/`password=` values of any
  length), so the baseline file holds no value. A redaction or history rewrite that removes a value must
  also regenerate the baseline (its paths and line fingerprints describe the evidence that existed).
- **Pinning is not acceptance.** Every pinned finding stays an open owner decision under AFLDB-ISSUE-362
  (`docs/v2/evidence/cycle-20261224/362/INVENTORY.md`, `REMEDIATION-OPTIONS.md`).
- `tools/dev/evidence-check-allowlist.json` lists the few public values that are allowed everywhere (the
  public footer contact, the commit co-author trailer, the GitHub SSH user, the already-public DEV host
  address). Every entry needs a non-empty `reason`.

**A change to either file, or to `tools/dev/evidence-check.mjs`, is itself a finding.** In `merge:ready` and
`preflight`, the commit on the branch that last changes each of those files, or any later commit (an empty
`git commit --allow-empty` will do), must carry a trailer

```text
Evidence-Policy-Approval: <owner approval reference, e.g. owner instruction 24 Dec 2026 §4 for the initial pin>
```

A value starting `PENDING` records that approval is still awaited and is **not** an approval. Without an approval
for every changed policy file the gate is a `FAIL` (BLOCKED), and the check runs with the **base ref's**
baseline and allowlist (`--policy-ref REV` runs the CLI with the policy committed at REV).

**The trailer is an audit trail, not authentication.** Anyone who can commit can write any reference in it; the
gate does not and cannot verify that the owner gave it. What it does is make the policy change and the quoted
reference visible: with a trailer present the gate reports a `WARN` that quotes it. **Before merging, a
reviewer must check the quoted reference against the owner's actual instruction or decision**, and treat a
reference that does not match as a FAIL. What a trailer can and cannot let through:

- it **cannot admit a new finding**: an added line with a finding fails the range pass whatever the baseline
  says (only a line moved verbatim keeps its pin);
- it **can** let a new allowlist entry, or a change to the checker itself (a weaker rule), through with only a
  `WARN`. That is why the reviewer check above is required, and why such a change should be its own commit.

To change either file:

1. Get the owner's explicit approval for the exact entries (an owner decision under AFLDB-ISSUE-362).
2. For the baseline, regenerate it rather than hand-editing:
   `node tools/dev/evidence-check.mjs --all --write-baseline --approval "<owner decision reference>"`.
   That records the approval text in the file. Review the diff: it must only add or remove the approved
   entries.
3. Commit it on its own with the `Evidence-Policy-Approval:` trailer (the owner's reference), and record it in
   the ISSUE-362 entry.

**An owner-approved new finding cannot be pinned through the gates: this fails closed by design.** The range
pass treats every added finding as new, so a branch that adds a line the owner has approved keeping, plus a
baseline entry for it, still fails `merge:ready` and `preflight`. There is no override flag. If the owner
approves committing such a line anyway, the route is explicit and outside the gate: the operator merges with
the gate's FAIL on record and the owner's approval cited in the PR and in the ISSUE-362 entry, then
regenerates the baseline on `main` (`--all --write-baseline`, trailer citing the approval) so that `--all` and
later branches pass. Prefer not to need it: record a count, or a host-only EQUAL/DIFFER, instead of the value.

Redacting a pinned finding needs no baseline change: the pin simply stops matching. Regenerate the baseline
afterwards (with the redaction's owner approval as the reference) so stale pins do not accumulate.

## Hooks (optional)

`.githooks/pre-commit` refuses a personal commit identity, then runs the staged check, and `.githooks/commit-msg` checks the message.
`.githooks/pre-merge-commit` and `.githooks/pre-push` run the identity check only ([WORKFLOW.md](WORKFLOW.md#commit-identity)). Enable them with

```bash
npm run hooks:install        # git config core.hooksPath .githooks   (repository config, never global)
```

`core.hooksPath` is stored in the repository's shared config, so it applies to **every worktree of that
clone**. The hooks are POSIX `sh` and need `node` on the PATH. `git commit --no-verify` bypasses them, which
is why `merge:ready` and `preflight` run the same check.
