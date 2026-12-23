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

`--range` checks each non-merge commit's **added lines on their own**, with the post-image file as context,
and every commit message. A value added in one commit and removed in a later one still fails: once pushed,
the intermediate commit is public, and the PR merge brings it onto `main`.

`merge:ready` runs `--range main..HEAD`; `preflight --mode implementation|merge` runs the same range plus the
staged diff. A finding or a refusal is a `FAIL`/BLOCKED line in their report.

## Rules

| Rule | Rejects |
|---|---|
| `auth-digest` | a digest-shaped value (hex md5/sha1/sha256/sha512, a truncated `abcd1234…`, a labelled `md5=` value, or a 64-bit decimal fingerprint) attributed to an `auth_*`, `beta_*`, `admin_invites`, `password_hash`, `token_hash`, `totp_secret`, `code_hash` (and similar) name: the value starts within 96 characters after the name with no sentence break between, or ends just before it; or sits in a Markdown table column whose header names the table |
| `auth-derived-digest` | a digest next to a file named after such a table (`auth_users.tsv`) |
| `email` | an address outside the reserved test domains (`.test`, `.invalid`, `.localhost`, `.example`, `example.com/net/org`) and the allowlist |
| `dsn-credential` | `scheme://user:password@host`, or a `PGPASSWORD=` literal. Placeholders (`<password>`, `${PW}`, `$PW`, `REDACTED`, `***`) and code expressions are accepted |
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
commit, and `--compare` reports EQUAL/DIFFER. New kits should follow the same pattern (count plus host-only
EQUAL/DIFFER) and import `isSensitiveTable` from `tools/dev/evidence-check.mjs` rather than keep a list.

## Baseline and allowlist (owner approval required)

- `tools/dev/evidence-check-baseline.json` pins the findings that were already on `main` when the check was
  introduced (`4930000b`, cycle of 24 Dec 2026). Each entry is `path`, `rule`, a 16-hex fingerprint of the
  line **with every sensitive-shaped value masked**, and a count. It holds no value and no function of a
  value. A pinned line passes; one more copy of the same line, the same line in another file, or any new
  line fails. A rename keeps its pin.
- **Pinning is not acceptance.** Every pinned finding stays an open owner decision under AFLDB-ISSUE-362
  (`docs/v2/evidence/cycle-20261224/362/INVENTORY.md`, `REMEDIATION-OPTIONS.md`).
- `tools/dev/evidence-check-allowlist.json` lists the few public values that are allowed everywhere (the
  public footer contact, the commit co-author trailer, the GitHub SSH user, the already-public DEV host
  address). Every entry needs a non-empty `reason`.

To change either file:

1. Get the owner's explicit approval for the exact entries (an owner decision under AFLDB-ISSUE-362).
2. For the baseline, regenerate it rather than hand-editing:
   `node tools/dev/evidence-check.mjs --all --write-baseline --approval "<owner decision reference>"`.
   That records the approval text in the file. Review the diff: it must only add or remove the approved
   entries.
3. Commit it on its own, citing the approval in the commit message, and record it in the ISSUE-362 entry.

Redacting a pinned finding needs no baseline change: the pin simply stops matching. Regenerate the baseline
afterwards (with the redaction's owner approval as the reference) so stale pins do not accumulate.

## Hooks (optional)

`.githooks/pre-commit` runs the staged check and `.githooks/commit-msg` checks the message. Enable them with

```bash
npm run hooks:install        # git config core.hooksPath .githooks   (repository config, never global)
```

`core.hooksPath` is stored in the repository's shared config, so it applies to **every worktree of that
clone**. The hooks are POSIX `sh` and need `node` on the PATH. `git commit --no-verify` bypasses them, which
is why `merge:ready` and `preflight` run the same check.
