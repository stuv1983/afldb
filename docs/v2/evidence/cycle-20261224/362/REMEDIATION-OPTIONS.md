# AFLDB-ISSUE-362: remediation options (cycle of 24 Dec 2026, stream P)

**This file contains no sensitive value.** Findings are named by path, line and kind only. The inventory
is in `INVENTORY.md` in this directory. Nothing described here was executed except **A (prevention)**. No
history was rewritten, nothing was force-pushed, no evidence was deleted or redacted, GitHub Support was not
contacted and no credential was rotated. Each of those needs an explicit owner decision.

Base: `main` `4930000b`. CAND-M `3439bb3f` (tree `2a75e8b5`) is frozen and was not touched.

## Where things stand

- **Non-empty authentication-table digests on `main`**: 356 lines in 173 files. 87 files are derived from
  production. P1 and P3 are live `afldb_prod`; P2, P4 and P5 are copies of production dumps. The rest are DEV
  or DEV-dump copies (S1/S2) and synthetic runs (S0). The full-column digests cannot be inverted, because
  they cover random scrypt salts and hashes, TOTP secrets and token hashes. Their harm is that
  production-derived credential-table material is published, and that equal values show when the production
  account set did not change. One DEV construction is low-entropy and works as a confirmation oracle (S2).
- **Clear-text personal webmail**: 4 distinct addresses on about 92 lines. They include a production admin
  login identity in the ISSUE-316 u3 production logs. This is the most directly useful item to an attacker,
  although it is an identifier, not a credential.
- **The same personal address is commit metadata** (review RP, H-3): it is the author or committer address of
  **2,558 of the 2,685 commits** of public `main`, and appears in 38 tracked files (INVENTORY §5). Commit
  metadata is outside every file-level option below: forward redaction (B) does not remove it, and a
  `--replace-text` rewrite (C) does not rewrite it.
- **No password hash, private key, token or TOTP secret** is in the tree or in `main`'s history. Two early
  commits (August 2026) carried default-pattern DSN passwords (password = user name), one for the DEV host's
  `postgres` role (INVENTORY §6, §8).
- **Exposure duration**: the first personal-webmail line entered `main` on 22 Aug 2026 (`e3944db2`). The first
  production-derived digest entered on 25 Oct 2026 (`def67651`, the ISSUE-316 u3 logs). The repository is
  public, so all of it should be assumed copied already.

## Options

### A. Prevention (DONE on `claude/c24-362`, no owner approval needed beyond OWNER-INSTRUCTION §4)

- `npm run evidence:check` (`tools/dev/evidence-check.mjs`): staged, range (every commit and every message,
  so a value added and removed inside a branch still fails), whole-tree, files, message modes. Output is
  path:line:rule only.
- The baseline pins the existing findings (2,546 under the round-2 rules, INVENTORY §1a) by path, rule and
  masked-line fingerprint, with no value. **Pinning is not acceptance.** In the diff modes a pinned line
  passes only where it already is (or moved verbatim); a new copy, or an edited line still carrying the value,
  fails.
- Wired into `merge:ready` (main..HEAD) and `preflight --mode implementation` (main..HEAD plus staged) and
  `--mode merge` (origin/main..HEAD). A change to the baseline, allowlist or checker is reported and needs an
  `Evidence-Policy-Approval:` trailer (otherwise FAIL, and the base ref's policy is used). Branch commits with
  an author/committer address outside the allowlist are reported as a WARN with a count.
  An optional versioned hook pair (`.githooks/`, `npm run hooks:install` = repository `core.hooksPath`) is
  available.
- Generators fixed: `tools/v2/visual-db-fingerprint.mjs` and `tools/v2/rollback-fingerprint.ts` now emit a
  count, keep the digest in a `0600` `*.host-only` file, and compare EQUAL/DIFFER. Pattern documented in
  `docs/development/evidence-check.md`. `rollback-fingerprint.ts --compare` reports NOT COMPARED (exit 3),
  never IDENTICAL, when a host-only sidecar is missing; the visual kit says when the auth digests were not
  retained; `*.host-only*` is in `.gitignore`.
- Effect on history, CAND-M and pins: **none**.

### B. Forward redaction of the current tree (needs owner approval)

A new commit on a branch that replaces each listed value with `REDACTED (ISSUE-362)`. It keeps row counts, so
the evidence still reads, and adds a `REDACTED.txt` per directory, as cycle 23b did for
`cycle-20261223b/mig120/REDACTED.txt`. History is untouched. The values stay retrievable from every earlier
commit, including CAND-M.

Proposed scope, in priority order. The exact file lists are in Appendix A.

| Tier | What | Files | Recommended |
|---|---|---:|---|
| B1 | **Production-derived digests** (P1-P5) | 87 | yes |
| B2 | **Personal webmail in evidence and logs** (ISSUE-316 u3 `metadata-repair-v2..v5` logs, `ACTOR-EVIDENCE.json`, `binding.json`, `submitted.sql`, `PG-SERVER.log`; ISSUE-316 dp restatement copies; `gap029-*/scripts/probe-*.sh`; the two `local-repository-lint*.json` reports) | 34 | yes |
| B3 | Low-entropy DEV construction (D2 and the `verify-hof-*` lines of D3) | 10 (+ part of D3) | yes |
| B4 | Personal webmail in the ledgers and code (`issues.md`, `IssuesIndex.md`, `CHANGELOG.md`, `issues/closed/AFLDB-ISSUE-{122,127,273,280,280-308-279-DEV-ACCEPTANCE}.md`, `tests/db-promotion-check.test.ts`, `tools/migration/acquire_gridley_boards.py`, `tools/rebuild/draftguru/draftguru-contract.json`) | 11 | owner's choice: the ledgers are owner-edited, and the last two are a scraper contact and a **pinned contract** (changing its bytes changes its contract hash) |
| B5 | DEV full-column digests (D1, D3) | 53 | optional: they cannot be inverted and are DEV only |
| B6 | Non-reserved fixture addresses, test DSN passwords, the 28 private addresses, the 4 cookie probes | many | no: synthetic; move them to reserved domains/placeholders when the files are next edited |

**B2 and B4 do not take the personal address off the public repository.** It stays the author/committer
address of 2,558 commits, shown by every `git log`, clone and fork and in GitHub's commit views. Redacting the
files removes its occurrences as **file content** (including its pairing with the production repair actor in
the ISSUE-316 u3 logs); it does not unpublish the address.

**Any redaction must also regenerate the baseline** (`tools/dev/evidence-check-baseline.json`). Its entries
are fingerprints of masked lines and hold no value, but the round-1 masking did not cover short `PGPASSWORD`
and cookie values (review RP, L-1, fixed in round 2), so the round-1 baseline versions in this branch's
history (`69f2537f`, `2cf9067f`) fingerprint 24 + 2 lines that include such values (all synthetic test or
probe values, INVENTORY §6). A rewrite (C) that covers those lines must cover the baseline file's history too.

**Effect on frozen checksum manifests.** A redacted file no longer matches its recorded sha256. These
manifests list B1/B3/B5 files by exact path (matched by path text; a manifest that pins a directory hash or a
tarball would not be found this way):

| Manifest | Listed files affected |
|---|---:|
| `issues/open/AFLDB-ISSUE-316-activation-separation-20261025/U3-ADMISSION-MANIFEST.json` (`:732-735`, `:792-795`: path, size and sha256 of both ISSUE-316 u3 production logs; added after review RP, M-8) | 2 (B1) |
| `issues/open/AFLDB-ISSUE-316-readiness-prep-20261025/P-SOURCE-HASHES.json` (`:5782`, `:5877`; found by the same round-2 match) | 2 (B1) |
| `docs/v2/evidence/remediation-20261114/run4/shared/SHA256SUMS` | 40 |
| `docs/v2/evidence/remediation-20261114/run4/leaks/SHA256SUMS` | 16 |
| `docs/v2/evidence/remediation-20261114/run4/fixup/SHA256SUMS` | 15 |
| `docs/v2/evidence/cycle-20261222-dev-deploy-r2/SHA256SUMS` | 4 |
| `docs/v2/evidence/cycle-20261222-dev-deploy/SHA256SUMS` | 3 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/execution/EVIDENCE-HASHES.json` | 1 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/prerequisite-20261024T212647Z/EVIDENCE-HASHES.json` | 1 |

Manifests that list **B2** files by exact path (added after review RP, M-8):

| Manifest | B2 files listed |
|---|---:|
| `issues/open/AFLDB-ISSUE-316-readiness-prep-20261025/P-SOURCE-HASHES.json` | 28 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/SHA256SUMS` | 17 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/SHA256SUMS.before-metadata-repair-v4` | 11 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/SHA256SUMS.before-metadata-repair-v3` | 6 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/SHA256SUMS.before-metadata-repair-v2` | 1 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/SHA256SUMS.before-metadata-review` | 1 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v2/MANIFEST.json` | 5 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v3/MANIFEST.json` | 5 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v4/MANIFEST.json` | 5 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/MANIFEST.json` | 4 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/execution/EVIDENCE-HASHES.json` | 2 |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/prerequisite-20261024T212647Z/EVIDENCE-HASHES.json` | 2 |
| `issues/open/AFLDB-ISSUE-316-activation-separation-20261025/U3-ADMISSION-MANIFEST.json` | 4 |
| `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/SHA256SUMS` | 4 |

Recommended handling: **do not edit the manifests**. Each `REDACTED.txt`
states which listed files were redacted after the manifest was written and that the pre-redaction bytes are
at the cited earlier commit. A manifest check over those directories will then report the redacted files as
changed by design. A "post-redaction" manifest may be added beside the original, never in place of it.

**Effect on CAND-M.** None on its bytes: `3439bb3f` and tree `2a75e8b5` are immutable, and 139 of the 150
B1/B3/B5 files are in that tree unchanged. Any check that compares CAND-M paths with a later `main` would see
these files differ after B; none was found in the CAND-M packet scripts during this inventory, but the CAND-M
reviewer should confirm. A release built from CAND-M uses `git archive` of the full tree
(`deploy/release.mjs:1586-1590`). It therefore still contains the unredacted evidence files in its build
workspace on the host. That is not public, but it is a copy (see E).

**B7: the ISSUE-408 production packets.** The frozen packet scripts
`issue-404-406-20261220/data-repair/01-hof-verify.sql:88-92` and `02-coach-verify.sql:97` print
`auth_users`/`auth_sessions` digests, the first of them low-entropy. The packets tell the operator to run
them read-only on `afldb_prod` (`01-hof-PROD-PACKET.md:22,33`, `02-coach-PROD-PACKET.md:29`). If their output
is committed as evidence, it would create new production-derived findings, which the check would now block.
Proposed change, **before** the ISSUE-408 sitting and as a packet revision with its own review:

- print `count(*)` only for the sensitive tables;
- write the digests with `\o` to a `0600` host-only file;
- record `cmp` EQUAL/DIFFER in the evidence.

`02-coach-PROD-apply.sql:254` keeps its digest in a PL/pgSQL variable for an in-transaction equality check
and never prints it, so it needs no change. Not changed here (frozen packet).

### C. History rewrite (needs owner approval; NOT recommended now)

`git filter-repo --replace-text <expressions file>` for the redacted values, run on a fresh mirror clone,
then a force-push of every branch and tag. The expressions file must be built and kept off-repo on the host:
it contains the values. It must cover every historical version of each listed path, not only the tip
bytes. Quantified on `main` `4930000b` (2,685 commits):

| Rewrite scope | First commit rewritten | Commits rewritten (of 2,685) | CAND-M `3439bb3f` rewritten |
|---|---|---:|---|
| B1 only, without P3 (from the 2 Nov Block B prep) | `1fe8bf33` (2 Nov) | 1,399 | yes |
| B1 (all production-derived digests) | `def67651` (25 Oct) | 1,527 | yes |
| B1 + B2 + B4 (personal webmail too) | `e3944db2` (22 Aug) | 2,474 | yes |

What changes:

- **Every rewritten commit gets a new SHA.** That includes CAND-M `3439bb3f` and every pinned DEV and
  production release commit since 25 Oct.
- Tracked files reference 652 distinct full commit SHAs of this repository. A rewrite from `def67651` changes
  424 of them. A further 15,192 Markdown lines carry an 8-hex token; that is an upper bound for short SHA
  pins.
- **CAND-M's tree hash changes**, because 139 affected files are in it. So do the release tarball bytes and
  the sha256 of every packet, review and validation that pins CAND-M, its tree or its tarball. The CAND-M
  review (READY-WITH-CONDITIONS) and the clean validation would have to be re-pinned and re-run, and the
  ISSUE-350/351 runbooks re-issued.
- Every open branch and worktree must be re-created from the rewritten history (no merges from old clones),
  and all 124 GitHub PR refs keep the old history regardless (see D).
- A rewrite does not reach copies that already exist (D, E). Its benefit is limited to new casual readers of
  the default branch history.
- **`--replace-text` does not rewrite author or committer fields.** Removing the personal address from commit
  metadata needs a mailmap or an e-mail callback (`git filter-repo --mailmap` / `--email-callback`), and its
  scope is **every commit carrying it, 2,558 of 2,685** (from the first commit), not the 2,474 of the
  B1 + B2 + B4 row. Every SHA of the repository would change, and every pin with it.

### D. GitHub retained objects (describe only; nothing was contacted)

- The two deleted cycle-23b branches (`c50bf3f7`, `28aa190e`) were pushed and then deleted on the remote.
  Their objects stay on GitHub: no ref is needed to view a commit by SHA, and GitHub does not promptly
  garbage-collect them. Neither is a PR head (checked with `git ls-remote`, 124 `refs/pull/*/head`).
- After a rewrite and force-push, the old commits stay reachable through the read-only
  `refs/pull/<n>/head` refs of every PR that contained them (#1 to #124), through any fork, and through
  cached commit, diff and compare views and the code-search index. Only GitHub Support can purge
  dereferenced objects and cached views, and only on request. This is why C without a Support request
  achieves little, and a Support request without C is not possible.
- Forks: not checked (that needs the GitHub API). For a public repository, assume clones exist.
- The same applies to commit metadata: the author/committer address of 2,558 commits stays in every PR ref,
  fork and cached commit view whatever is done to the files or to `main`'s history.

### E. Existing clones and archives (categories only; nothing was touched)

- Owner workstation: the primary clone and every `D:\dev\afldb-*` worktree (including the read-only CAND-M
  worktree), plus session scratch areas and agent transcripts of earlier sessions, which may have displayed
  values.
- DEV host `streamanator`: every `/mnt/ssd/afldb-*` workspace and clone, cycle stream directories, git
  bundles used for clean-workspace runs, and DEV release build workspaces (`git archive` of the full tree).
- Production host: the deploy checkout and its release build workspaces (full-tree `git archive`, so the
  evidence directories are on disk there).
- Off-host backups of any of the above, and the owner-retained packages.
- Third parties: anyone who cloned, forked or archived the public repository (unknown, uncontrollable).

### F. Credential rotation assessment (recommendation only; nothing rotated)

| Exposure | Assessment | Recommendation |
|---|---|---|
| Production `auth_users` / `auth_audit_log` full-column digests (P1-P5) | Not invertible: the inputs include per-account random scrypt salts and hashes and TOTP secrets. No credential can be derived. | **No rotation needed on this basis.** |
| Production admin login identity in clear (B2, and the author/committer address of 2,558 commits) | An identifier, not a credential. It enables targeted phishing and credential stuffing. Because it is commit metadata, no redaction (B) or text rewrite (C) unpublishes it. | No password rotation needed for this. **The only mitigation that works without rewriting every commit is account-side:** move the production admin login to an address that is not published (an owner account action), keep TOTP enforced, and watch `auth_audit_log` for failed admin logins. Whether to do so is an owner decision (D-362-5). |
| DEV low-entropy digest (S2) | Lets someone confirm a guessed DEV account list. Exposes no credential. | None. |
| Early DSN with a default-pattern password for the DEV host's `postgres` role (Aug 2026, history only) | Unknown whether it was ever the real DEV password. Not tested (testing it would be a credential use). | **Owner to confirm** that DEV PostgreSQL does not accept that password: superuser password auth disabled or the password changed, and `pg_hba.conf` not open to the network. If it ever was the real password, rotate it. |
| Test/fixture DSN passwords, `.env.example` placeholder | Synthetic. | None. Confirm that no real environment uses the documented `.env.example` placeholder. |
| Session cookies, tokens, keys, password hashes | None found. | None. |

## Recommendation

**A (done) + B1 + B2 + B3 + B7 now; B4 at the owner's discretion; B5 optional; no C or D now; and an owner
decision on the account-side step in F.** The production-derived material leaves the published tip and the
documentation, and the personal addresses leave them **as file content**. They do not leave the repository:
one of them remains the author/committer address of 2,558 commits, which only an every-commit metadata
rewrite (C) plus a GitHub purge (D) could change; the account-side step in F is what removes its value as a
login identity. The
ISSUE-408 packets stop printing production digests before they are run. Every pin, CAND-M and its review
and validation stay valid. A history rewrite would change CAND-M and about 1,500 to 2,500 commits, and
without a GitHub Support purge it would leave the same values reachable through PR refs, forks and caches.
That is a large, irreversible cost for little gain, given that the digests cannot be inverted and the
material has been public for one to four months. Revisit C+D only if the owner judges the published admin
identity, or a future finding, to justify a coordinated re-pin.

## Owner decision text

Copy one block into the ISSUE-362 entry, or answer with the letters:

**D-362-2..5 have not been made.** Each of those blocks is a set of choices for the owner; the bracketed parts
are to be filled in. Nothing in this file, the branch or the baseline records any of them as taken. D-362-1 is
not a pending choice: prevention is authorised by the owner's 24 Dec instruction (see its block).

> **D-362-1 (prevention): implemented under owner authority, not a pending decision.** The owner's
> instruction of 24 Dec 2026 §4 authorises implementing preventive controls (evidence allowlists, automated
> pre-commit and evidence-validation checks), and §14 authorises merging validated changes. The
> sensitive-evidence check on `claude/c24-362`, its baseline and its allowlist are therefore implemented under
> §4 and merged by the cycle coordinator, without a further owner decision. The baseline is a **pin** of the
> findings already on `main`, **not an acceptance** of them: every pinned finding stays subject to D-362-2..5.
> The branch records this with the trailer `Evidence-Policy-Approval: owner instruction 24 Dec 2026 §4 ...`.
> Other streams run `npm run evidence:check -- --range origin/main..HEAD` before every push.
>
> **Open owner item under D-362-1:** (a) review the four allowlist entries (public footer contact, commit
> co-author trailer, GitHub SSH user, DEV host address) and confirm or remove each; (b) approve any future
> baseline or allowlist change, recorded with an `Evidence-Policy-Approval: <owner reference>` trailer.
>
> **D-362-2 (forward redaction of files):** [Approve / do not approve] forward redaction of tiers [B1] [B2]
> [B3] [B4] [B5] (each yes/no) as listed in Appendix A, by replacement with `REDACTED (ISSUE-362)`, row counts
> kept, with a `REDACTED.txt` per directory; frozen manifests unedited and annotated by the `REDACTED.txt`;
> CAND-M `3439bb3f` not changed; the baseline regenerated afterwards with this decision as its approval
> reference. **I understand that B2/B4 remove the personal addresses as file content only: one of them stays
> the author/committer address of 2,558 published commits.**
>
> **D-362-3 (ISSUE-408 packets):** [Approve / do not approve] a reviewed revision of the ISSUE-408 production packet verify
> scripts so they print counts only for authentication tables and keep digests host-only (EQUAL/DIFFER),
> before the ISSUE-408 sitting.
>
> **D-362-4 (history and commit metadata):** Choose one: [(a) no history rewrite and no GitHub Support
> request now; revisit on new evidence] or [(b) a rewrite as a separate planned sitting, with a full re-pin
> plan and a GitHub Support purge request, covering: file content from `<first commit>` (C) [and/or] the
> author/committer address on every commit carrying it (2,558 of 2,685; mailmap or e-mail callback)]. Under
> (a) the address stays published as commit metadata; under (b) every SHA changes, CAND-M included, and PR
> refs, forks and caches keep the old objects unless GitHub purges them (D).
>
> **D-362-5 (credentials and the published login identity):** For the digests: [no rotation (recommended,
> F) / rotate <what>]. For the August 2026 history DSN: I [will / will not] confirm that the DEV `postgres`
> role does not accept that default-pattern password. For the production admin login, published as file
> content and as commit metadata: [move it to an unpublished address / keep it, accepting that it is public],
> with TOTP enforced either way.

## Appendix A: redaction file lists (path and line numbers only)

`…/` means `docs/v2/evidence/`.

### A.1 B1: production-derived digests (87 files)

- `…/block-b-prep-20261102/06-per-table-hashes-live-melbourne-session.txt`:22
- `…/block-b-prep-20261102/07-per-table-hashes-restored-utc-session.txt`:30
- `…/block-b-prep-20261102/08-per-table-hashes-live-utc-session.txt`:22
- `…/issue350-readiness-20261221/logs/iso/a-baseline/hist-template.txt`:5
- `…/issue350-readiness-20261221/logs/iso/c-open/hist-after.txt`:5
- `…/issue350-readiness-20261221/logs/iso/c-open/hist-before.txt`:5
- `…/issue350-readiness-20261221/logs/iso/d-repeat/hist-after.txt`:5
- `…/issue350-readiness-20261221/logs/iso/d-repeat/hist-before.txt`:5
- `…/issue350-readiness-20261221/logs/iso/f-nightly/hist-after-nightly.txt`:5
- `…/issue350-readiness-20261221/logs/iso/f-nightly/hist-before-nightly.txt`:5
- `…/issue350-readiness-20261221/logs/iso/g-reverse/hist-after-reverse.txt`:5
- `…/issue350-readiness-20261221/logs/iso/run-facts.log`:31
- `…/issue350-readiness-20261221/logs/iso/run-nightly.log`:73, 75, 143, 145, 222, 224, 301, 303
- `…/remediation-20261114/run4/fixup/README.md`:55, 77
- `…/remediation-20261114/run4/fixup/raw/batch1.out`:24, 32, 41, 49, 62, 80, 84, 93, 148, 162, 171, 185
- `…/remediation-20261114/run4/fixup/raw/batch2.out`:41, 49, 58, 66, 104, 109, 122, 160, 165, 178, 232, 240
- `…/remediation-20261114/run4/fixup/raw/batch3.out`:23, 32, 46, 58, 68
- `…/remediation-20261114/run4/fixup/raw/c1snap/summary.txt`:6, 14
- `…/remediation-20261114/run4/fixup/raw/c2snap/summary.txt`:6, 14
- `…/remediation-20261114/run4/fixup/raw/g1snap/summary.txt`:6, 14
- `…/remediation-20261114/run4/fixup/raw/g2snap/summary.txt`:6, 14
- `…/remediation-20261114/run4/fixup/raw/leftsnap/summary.txt`:6, 10, 19
- `…/remediation-20261114/run4/fixup/raw/m1snap/summary.txt`:6, 20
- `…/remediation-20261114/run4/fixup/raw/m2snap/summary.txt`:6, 16
- `…/remediation-20261114/run4/fixup/raw/mctlsnap/summary.txt`:6, 14
- `…/remediation-20261114/run4/fixup/raw/mnewsnap/summary.txt`:6, 11, 24
- `…/remediation-20261114/run4/fixup/raw/moldsnap/summary.txt`:6, 11, 24
- `…/remediation-20261114/run4/fixup/raw/ordsafirstsnap/summary.txt`:6, 20
- `…/remediation-20261114/run4/fixup/raw/ordsbfirstsnap/summary.txt`:6, 20
- `…/remediation-20261114/run4/leaks/raw/.fpa.greensnap`:1
- `…/remediation-20261114/run4/leaks/raw/.fpa.redsnap`:1
- `…/remediation-20261114/run4/leaks/raw/.fpa.snapdg`:1
- `…/remediation-20261114/run4/leaks/raw/.fpa.snapgreen`:1
- `…/remediation-20261114/run4/leaks/raw/.fpa.snapgreen2`:1
- `…/remediation-20261114/run4/leaks/raw/.fpa.snapgreen3`:1
- `…/remediation-20261114/run4/leaks/raw/.fpa.snapred`:1
- `…/remediation-20261114/run4/leaks/raw/.fpa.snapred2`:1
- `…/remediation-20261114/run4/leaks/raw/.fpb.greensnap`:1
- `…/remediation-20261114/run4/leaks/raw/.fpb.redsnap`:1
- `…/remediation-20261114/run4/leaks/raw/.fpb.snapdg`:1
- `…/remediation-20261114/run4/leaks/raw/.fpb.snapgreen`:1
- `…/remediation-20261114/run4/leaks/raw/.fpb.snapgreen2`:1
- `…/remediation-20261114/run4/leaks/raw/.fpb.snapgreen3`:1
- `…/remediation-20261114/run4/leaks/raw/.fpb.snapred`:1
- `…/remediation-20261114/run4/leaks/raw/.fpb.snapred2`:1
- `…/remediation-20261114/run4/shared/raw/dev/b4-snap-fixtures/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/b4-snap-fixtures/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/b4-snap-nl-alone/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/b4-snap-nl-alone/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/b4-snap-siren/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/b4-snap-siren/digest.cumulative.diff`:3, 6
- `…/remediation-20261114/run4/shared/raw/dev/b4-snap-siren/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/b4-snap-siren/run.log`:8, 21
- `…/remediation-20261114/run4/shared/raw/dev/ctl-b4-snap-data-editor/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/ctl-b4-snap-data-editor/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/ctl-b4-snap-gridley/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/ctl-b4-snap-gridley/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/fam-snap-reversed/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/fam-snap-reversed/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/fam-snap-shuffled/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/fam-snap-shuffled/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s1-snap-fixtures/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s1-snap-fixtures/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s1-snap-siren/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s1-snap-siren/digest.cumulative.diff`:3, 6
- `…/remediation-20261114/run4/shared/raw/dev/s1-snap-siren/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s1-snap-siren/run.log`:8, 21
- `…/remediation-20261114/run4/shared/raw/dev/s2-snap-fixtures/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s2-snap-fixtures/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s2-snap-mutation/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s2-snap-mutation/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s2-snap-siren/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s2-snap-siren/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s3-snap-mutation-season/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s3-snap-mutation-season/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s3-snap-nl-alone/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s3-snap-nl-alone/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s3-snap-siren/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/dev/s3-snap-siren/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/final/fam-snap-reversed/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/final/fam-snap-reversed/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/final/fam-snap-shuffled/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/final/fam-snap-shuffled/digest.last.tsv`:2
- `…/remediation-20261114/run4/shared/raw/final/final-snap-shared/digest.0.tsv`:2
- `…/remediation-20261114/run4/shared/raw/final/final-snap-shared/digest.last.tsv`:2
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/execution/stdout.log`:8, 25
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/prerequisite-20261024T212647Z/prerequisite.stdout.log`:8

### A.2 B2: personal webmail in evidence and logs

- `…/gap029-block-l-20261102/scripts/probe-prod.sh`:70
- `…/gap029-hardening-20261103/scripts/probe-actor-roles-prod.sh`:52,59
- `…/local-repository-lint-complete.json`:1
- `…/local-repository-lint.json`:1
- `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/restatements/state-B/tests/db-promotion-check.test.ts.txt`:1155
- `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/restatements/state-C/tests/db-promotion-check.test.ts.txt`:1155
- `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/validation/restatement-repair/original/state-B/tests/db-promotion-check.test.ts.txt`:1155
- `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/validation/restatement-repair/original/state-C/tests/db-promotion-check.test.ts.txt`:1155
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/browser-inspection.json`:17
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v2/ACTOR-EVIDENCE.json`:7,9
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v2/README.md`:20
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v2/binding.json`:5
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v2/checks.sql`:9
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v2/validate.cjs`:21
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v3/ACTOR-EVIDENCE.json`:7,9
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v3/README.md`:20
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v3/binding.json`:5
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v3/checks.sql`:9
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v3/validate.cjs`:21
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v4-validation-2dLUSk/PG-SERVER.log`:89,415,924,1251,1919,2061
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v4/ACTOR-EVIDENCE.json`:7,9
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v4/README.md`:19
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v4/binding.json`:5
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v4/checks.sql`:9
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v4/validate.cjs`:24
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5-validation-7z6NcG/PG-SERVER.log`:140,516,1086,1463,2324,2526,2739,2941,3238,3451,3653,3855,4057,4270,4472,4674,4889,5115,5330,5545,5760,5975,6188,6391
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/ACTOR-EVIDENCE.json`:7,9
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/binding.json`:5
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/checks.sql`:9
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/execution/stdout.log`:8,25
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/execution/submitted.sql`:2,120,358
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/prerequisite-20261024T212647Z/prerequisite.stdout.log`:8
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/prerequisite-20261024T212647Z/submitted.sql`:2,120
- `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/validate.cjs`:26

### A.3 B3: low-entropy DEV construction (10 files; plus the `verify-hof-*` lines listed in A.5)

- `…/issue-404-406-20261220/dev-deploy/DEV-APPLY.md`:88
- `…/issue-404-406-20261220/dev-deploy/results/fp-final.txt`:1, 3, 5
- `…/issue-404-406-20261220/dev-deploy/results/fp-post-apply.txt`:1, 3, 5
- `…/issue-404-406-20261220/dev-deploy/results/fp-post-repeat.txt`:1, 3, 5
- `…/issue-404-406-20261220/dev-deploy/results/fp-pre-apply.txt`:1, 4, 6
- `…/issue-404-406-20261220/dev-deploy/results/fp-pre-deploy.txt`:1, 4, 6
- `…/issue-404-406-20261220/dev-deploy/results/sql-verify-coach-post.txt`:61
- `…/issue-404-406-20261220/dev-deploy/results/sql-verify-coach-pre.txt`:60
- `…/issue-404-406-20261220/dev-deploy/results/sql-verify-hof-post.txt`:96, 101
- `…/issue-404-406-20261220/dev-deploy/results/sql-verify-hof-pre.txt`:81, 86

### A.4 B4: personal webmail in ledgers and code (owner's choice)

- `CHANGELOG.md`:3049,3056
- `IssuesIndex.md`:604
- `issues.md`:4042,13148,50647,51021,51022
- `issues/closed/AFLDB-ISSUE-122.md`:2792
- `issues/closed/AFLDB-ISSUE-127.md`:393
- `issues/closed/AFLDB-ISSUE-273.md`:640,652
- `issues/closed/AFLDB-ISSUE-280-308-279-DEV-ACCEPTANCE.md`:13,136
- `issues/closed/AFLDB-ISSUE-280.md`:145,153
- `tests/db-promotion-check.test.ts`:1289
- `tools/migration/acquire_gridley_boards.py`:114
- `tools/rebuild/draftguru/draftguru-contract.json`:384

### A.5 B5: DEV full-column digests (optional, 53 files)

- `…/cycle-20261222-dev-deploy-r2/logs/05-before-checks.log`:119-121
- `…/cycle-20261222-dev-deploy-r2/logs/11-after-checks.log`:45-47
- `…/cycle-20261222-dev-deploy-r2/results/fp-post.txt`:13-15
- `…/cycle-20261222-dev-deploy-r2/results/fp-pre.txt`:13-15
- `…/cycle-20261222-dev-deploy/logs/05-before-checks.log`:124-126
- `…/cycle-20261222-dev-deploy/results/fp-post-stop.txt`:13-15
- `…/cycle-20261222-dev-deploy/results/fp-pre.txt`:13-15
- `…/cycle-20261223/dev-deploy/logs/04-fp-pre.log`:13-15
- `…/cycle-20261223/dev-deploy/logs/06-fp.log`:13-15
- `…/cycle-20261223/dev-deploy/out/fp-post.txt`:13-15
- `…/cycle-20261223/dev-deploy/out/fp-pre.txt`:13-15
- `…/issue-404-406-20261220/data-repair/01-hof-REHEARSAL-transcript.txt`:82, 87, 272, 277
- `…/issue-404-406-20261220/data-repair/01-hof-REHEARSAL.md`:26
- `…/issue-404-406-20261220/data-repair/02-coach-REHEARSAL-transcript.txt`:65, 102
- `…/issue-404-406-20261220/data-repair/02-coach-REHEARSAL.md`:33
- `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/fp-afterimport.txt`:1, 3-4, 9-10
- `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/fp-post.txt`:1, 3-4, 9-10
- `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/fp-pre.txt`:1, 3-4, 9-10
- `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/verify-coach-afterimport.txt`:61
- `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/verify-coach-pre.txt`:61
- `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/verify-hof-afterimport.txt`:96, 101
- `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/verify-hof-pre.txt`:96, 101
- `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-applied.txt`:1, 3-4, 7, 9
- `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-c2-applied.txt`:1, 3-4, 9-10
- `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-c2-post.txt`:1, 3-4, 9-10
- `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-post.txt`:1, 3-4, 9-10
- `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-pre.txt`:1, 3-4, 9, 12
- `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-reapplied.txt`:1, 3-4, 9-10
- `…/issue-404-406-20261220/validation/results/rehearsal-main/verify-coach-post.txt`:61
- `…/issue-404-406-20261220/validation/results/rehearsal-main/verify-coach-pre.txt`:60
- `…/issue-404-406-20261220/validation/results/rehearsal-main/verify-hof-post.txt`:96, 101
- `…/issue-404-406-20261220/validation/results/rehearsal-main/verify-hof-pre.txt`:81, 86
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/c-verify-post.txt`:61
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/c-verify-pre.txt`:61
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-applied.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-base02.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-after.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-after2.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-before.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-rb-after.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-rb-before.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-applied.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-base02.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-base02b.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-pre.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-rb.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-reapplied.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-post.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-pre.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-reapplied.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-reapplied3.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-rolledback.txt`:1-2, 5
- `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-rolledback2.txt`:1-2, 5
