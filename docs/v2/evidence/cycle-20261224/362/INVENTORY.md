# AFLDB-ISSUE-362: sensitive-evidence inventory (cycle of 24 Dec 2026, stream P)

**This file contains no sensitive value.** Every finding is named by path, line and kind only. It records
no digest, no prefix of one, no e-mail address, no credential and no private address. Do not add any: the
repository is public, and `npm run evidence:check` rejects them.

- **Revision inventoried:** `main` at `4930000b` (tracked tree, 21,579 files; **not every file was read: see
  §1a for what the first pass skipped and the second pass added**), plus a sweep of every commit's added lines
  in `main`'s history (section 8) and of the two deleted cycle-23b branches.
- **Tool:** `tools/dev/evidence-check.mjs` (this branch), `--all --show-baselined --format tsv`. Each auth
  finding was then classified from the file itself (row count, empty-table constant or not, which table) and
  traced to its generating script. No value was recovered or attempted to be recovered from any digest.
- **Reproduce:** `npm run evidence:check -- --all --show-baselined` (paths and lines only).

## 1. Summary

| Kind | Lines | Files | Notes |
|---|---:|---:|---|
| `auth-digest` (auth/beta/admin/session table digests) | 1,308 | 325 | 948 lines are digests of EMPTY tables (the public `md5('')`-type constant: no information); **356 lines are digests of non-empty tables** |
| `email` | 279 | (see §5) | 4 distinct personal webmail addresses (about 90 lines), 4 project role addresses, 1 project system actor, 22 addresses at non-reserved fixture domains |
| `dsn-credential` | 447 | (see §6) | almost all synthetic test passwords in tests, issue text and lint/test reports; none is a known real credential (§6) |
| `private-address` | 28 | | RFC 1918 addresses other than the already-public DEV host |
| `cookie-value` | 4 | | probe scripts carrying a session-cookie value shape (§6) |
| password hashes, private keys, API tokens, TOTP secrets | 0 | 0 | none found |

The 1,308 `auth-digest` lines are 948 (empty tables) + 356 (non-empty tables) + **4 tier-P synthetic lines**
(ISSUE-412 `rebuild-tier-p` output over placeholder accounts, class S0), which belong to neither figure.

ISSUE-362 recorded "127 committed evidence files in six evidence directories". The full-tree scan finds auth
digests in **325 files**. Most of the difference is empty-table digests (S0) and synthetic/isolated runs; the
non-empty ones are in 173 files, 87 of them derived from production (P1-P5 in §2).

### 1a. Coverage (corrected after review RP, round 2)

The first pass (the counts above) **did not read 2,327 tracked files**: the checker then treated a file with a
NUL in its first 8 KB, or over 8 MiB, as binary and skipped it silently. Skipped were: 522 `.gz`/`.tgz` files,
2 git bundles, 4 UTF-16LE logs (`issues/closed/AFLDB-ISSUE-139-ui-query-handoff-output.txt`,
`issues/open/AFLDB-ISSUE-316-activation-separation-20261025/FINAL-VITEST.log`,
`issues/open/AFLDB-ISSUE-316-u3-correction-20261024/fresh-precheck-20261024T1126Z.{stdout,stderr}.log`), 2 JSON
files over 8 MiB in `docs/rebuild-manifests/draftguru/`, `tests/site-content.test.ts` (one NUL), and images and
fonts.

The round-2 checker decodes UTF-16 (BOM), Latin-1, `.gz` and `.tgz` members, reads text up to 64 MiB, and
lists every file it does not read. Its whole-tree pass of this branch (21,582 files) reads all of the above
except:

| Not scanned | Files | Why |
|---|---:|---|
| PNG / WebP images, WOFF2 fonts | 1,796 | binary |
| `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/bundles/{proposed-BC,source-P}.bundle` | 2 | git bundles hold arbitrary objects. **Not examined in this cycle** (unbundle into a scratch repository and run `--range` over it to examine them). |

What the newly read files hold (path:kind only, no value):

- **The 4 UTF-16LE logs, the 2 large DraftGuru JSON files and `tests/site-content.test.ts`: no finding.**
- **15 compressed files** (all `docs/v2/evidence/remediation-20261114/...` except the last), **no `auth-digest`**:

| File (member `!` = the inflated stream) | Findings |
|---|---|
| `qualification/broad-a119a999/eslint.json.gz!` | email 1 (**includes one personal webmail address**), dsn-credential 1, credential-literal 1, private-address 1 |
| `qualification/broad-a119a999/unit.json.gz!` | email 1, dsn-credential 1 |
| `qualification/broad-a119a999/unit-verbose.log.gz!` | dsn-credential 1 |
| `qualification/final-6c8b02cd/unit.json.gz!` | email 1 |
| `run2/qualification-2/unit-{allfix,fix,nofix}.json.gz!` | email 1 and dsn-credential 1 each |
| `run3/qualification-3/unit-{allfix,fix,nofix}.json.gz!` | email 1 and dsn-credential 1 each |
| `run3/qualification-3/unit-{fix,nofix}.log.gz!` | dsn-credential 9 each |
| `run4/fixloop/raw/unit-all{,2}.json.gz!` | email 1 and dsn-credential 1 each |
| `run4/qualification-4/unit/unit-allfix.json.gz!` | email 1, dsn-credential 1 |
| `issues/closed/AFLDB-ISSUE-412-evidence/final-r2/windows-source/win-final2-nodb.json.gz!` | email 1, dsn-credential 1 |

  Each `email` line in the test-report JSON is one long line holding project-domain and reserved fixture
  addresses; only the ESLint report holds a personal one (an ESLint report, like the uncompressed
  `local-repository-lint*.json` lines in §5; which of the four addresses it is was not recorded). The DSN lines are test-fixture passwords (§6).

**Round-2 rules change the other counts, not the auth figures.** The round-2 checker no longer treats a bare
word (`password`, `secret`, `pw`, `x`) as a placeholder, no longer exempts a literal because it contains
`+`, `# AFLDB-ISSUE-362: sensitive-evidence inventory (cycle of 24 Dec 2026, stream P)

**This file contains no sensitive value.** Every finding is named by path, line and kind only. It records
no digest, no prefix of one, no e-mail address, no credential and no private address. Do not add any: the
repository is public, and `npm run evidence:check` rejects them.

- **Revision inventoried:** `main` at `4930000b` (tracked tree, 21,579 files; **not every file was read: see
  §1a for what the first pass skipped and the second pass added**), plus a sweep of every commit's added lines
  in `main`'s history (section 8) and of the two deleted cycle-23b branches.
- **Tool:** `tools/dev/evidence-check.mjs` (this branch), `--all --show-baselined --format tsv`. Each auth
  finding was then classified from the file itself (row count, empty-table constant or not, which table) and
  traced to its generating script. No value was recovered or attempted to be recovered from any digest.
- **Reproduce:** `npm run evidence:check -- --all --show-baselined` (paths and lines only).

## 1. Summary

| Kind | Lines | Files | Notes |
|---|---:|---:|---|
| `auth-digest` (auth/beta/admin/session table digests) | 1,308 | 325 | 948 lines are digests of EMPTY tables (the public `md5('')`-type constant: no information); **356 lines are digests of non-empty tables** |
| `email` | 279 | (see §5) | 4 distinct personal webmail addresses (about 90 lines), 4 project role addresses, 1 project system actor, 22 addresses at non-reserved fixture domains |
| `dsn-credential` | 447 | (see §6) | almost all synthetic test passwords in tests, issue text and lint/test reports; none is a known real credential (§6) |
| `private-address` | 28 | | RFC 1918 addresses other than the already-public DEV host |
| `cookie-value` | 4 | | probe scripts carrying a session-cookie value shape (§6) |
| password hashes, private keys, API tokens, TOTP secrets | 0 | 0 | none found |

The 1,308 `auth-digest` lines are 948 (empty tables) + 356 (non-empty tables) + **4 tier-P synthetic lines**
(ISSUE-412 `rebuild-tier-p` output over placeholder accounts, class S0), which belong to neither figure.

ISSUE-362 recorded "127 committed evidence files in six evidence directories". The full-tree scan finds auth
digests in **325 files**. Most of the difference is empty-table digests (S0) and synthetic/isolated runs; the
non-empty ones are in 173 files, 87 of them derived from production (P1-P5 in §2).

 or brackets, and adds `credential-literal` (conninfo `password=`, `ROLE ... PASSWORD`, `*_SECRET=`).
Its baseline (this branch) therefore holds **2,561 findings in 578 files**: `auth-digest` 1,308 (unchanged:
the new multi-line, record and encoded-digest rules found **no further auth digest on `main`**), `dsn-credential`
880, `email` 292 (279 + 13 compressed), `credential-literal` 48, `private-address` 29 (28 + 1 compressed),
`cookie-value` 4. The new DSN and literal findings are test fixtures and their copies (bare-word and
one-character fixture passwords in `tests/` and the ISSUE-316 dp-proposal restatements), plus one
example in `docs/admin-and-beta.md:127`; none is a known real credential. The classification in §§2-6 is
otherwise unchanged.

### Sensitivity classes used here

| Class | Meaning |
|---|---|
| **S0** | No information about a real account: a digest of an empty table, or of synthetic placeholder accounts only. |
| **S1** | Digest of a non-empty DEV table (or a copy of a DEV dump). The construction covers every column, including the random scrypt salt and hash, TOTP secrets and token hashes, so it cannot be inverted or brute-forced. What it does reveal is linkability: equal digests in two files show "no change" between two dates. |
| **S2** | As S1, but a **low-entropy construction**: `01-hof-verify.sql:88-91` digests only `id, email, role` and five boolean terms of `auth_users` (excluding one actor). For a small table, someone who can guess the account list can confirm the guess offline. A confirmation oracle, feasible in principle. |
| **S2-prod** | A non-empty digest derived from **production** credential tables, either live `afldb_prod` or a copy of a production dump. The full-column constructions are not invertible (same reasoning as S1). They are still production-derived credential-table material in a public repository, against the project's own rule. Equal digests across files also reveal when the production account set did or did not change. |
| **S3** | Clear-text sensitive values. Only e-mail addresses fall here (§5). |

No full-digest equality was found between any production-derived file and any DEV file: the clusters are
disjoint.

## 2. Clusters of non-empty authentication digests

| # | Cluster | Source environment | Generating tool | Construction | Files / lines | Class | What depends on it |
|---|---|---|---|---|---|---|---|
| P1 | `docs/v2/evidence/block-b-prep-20261102/06-…live-melbourne-session.txt:22`, `08-…live-utc-session.txt:22` | **LIVE production `afldb_prod`**, read-only session, 2 Nov 2026 (`docs/v2/block-b-b0-preparation-2026-11-02.md:41-46`) | `block-b-prep-20261102/per-table-hash-diagnostic.sql`, generated by `mk-per-table-hash-sql.mjs` | count plus md5 of the sorted per-row md5 of `to_jsonb(auth_users)`, all columns | 2 / 2 | S2-prod | Block B B0 time-zone diagnosis (done) |
| P2 | `…/block-b-prep-20261102/07-…restored-utc-session.txt:30` | copy of a production backup restored into a disposable database | as P1 | as P1 | 1 / 1 | S2-prod | as P1 |
| P3 | `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/execution/stdout.log:8,25`; `…/prerequisite-20261024T212647Z/prerequisite.stdout.log:8` | **LIVE production `afldb_prod`** (identity lines 3-4 of the same log) | `metadata-repair-v5/snapshot.sql:13,35-43` | count plus sha256 of the sorted per-row sha256 (all columns) of `auth_audit_log` | 2 / 3 | S2-prod | ISSUE-316 u3 v5 protected-table equality. Each file is pinned in its `EVIDENCE-HASHES.json`. **The same logs carry the production repair actor's e-mail in clear (§5).** |
| P4 | `docs/v2/evidence/issue350-readiness-20261221/logs/iso/*/hist-*.txt:5`, `run-facts.log:31`, `run-nightly.log:73,75,143,145,222,224,301,303` | **copy of a production dump** (off-host `afldb_prod-20261221-022501.dump`, the readiness README) restored into isolated `_test` clusters | `issue350-readiness-20261221/scripts/hist-digest.sql:14-19`, driven by `scripts/i350-iso.sh` | md5 of `string_agg(x::text)` over `auth_users` (and non-sensitive tables) | 10 / 17 | S2-prod | ISSUE-350 "historical digest identical" checks (2027 opened 21 Dec; done) |
| P5 | `docs/v2/evidence/remediation-20261114/run4/{fixup,leaks,shared}/…` (`*snap*` paths, `fixup/raw/batch{1,2,3}.out`, `fixup/README.md:55,77`) | **copy of a production dump**: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` ("snap" base, 4 real accounts). `batch*.out` and `README.md` mix it with the rebuild base. | `run4/fixup/scripts/{batch1,batch3,h4}.sh`, `run4/leaks/scripts/*`, `run4/shared` digest kit | count plus whole-table md5 of `auth_users` before/after/seeded; README.md carries **truncated prefixes** in a table | 72 / 117 | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed). Listed in `run4/{fixup,leaks,shared}/SHA256SUMS`. |
| D1 | `docs/v2/evidence/cycle-20261222-dev-deploy{,-r2}/{logs,results}/…`, `cycle-20261223/dev-deploy/{logs,out}/…` | DEV `afldb_dev` (live, read-only) | `cycle-20261222-dev-deploy/kit/c1222-dev.sh:142` (`fp`), copied as `cycle-20261223/dev-deploy/kit/c1223-dev.sh` | whole-table md5 of `auth_users`, `auth_sessions`, `admin_invites` | 11 / 33 | S1 | DEV deploy before/after equality (done). Superseded by the count-only c23b kit (`cycle-20261223b/mig120/scripts/devro.sh`). Listed in the two `cycle-20261222-dev-deploy*/SHA256SUMS`. |
| D2 | `docs/v2/evidence/issue-404-406-20261220/dev-deploy/…` | DEV `afldb_dev` (live, read-only) | `dev-deploy/kit/i404-dev.sh` fp; `data-repair/01-hof-verify.sql:88-92`, `02-coach-verify.sql:97` | full-column md5, **and** the low-entropy `01-hof-verify.sql` construction | 9 / 21 | S2 | ISSUE-404 DEV apply checks (resolved). **The same verify scripts are part of the ISSUE-408 production packets** (`01-hof-PROD-PACKET.md:22,33`, `02-coach-PROD-PACKET.md:29`): run as written on production, they would print production digests (§7). |
| D3 | `…/issue-404-406-20261220/validation/results/{rehearsal-main,rehearsal-importer-copy,rerehearsal-02-20261221}/…`, `data-repair/0{1,2}-*-REHEARSAL*` | copies of a read-only DEV dump in a private cluster (`validation/VALIDATION.md:8,159-175`) | as D2 | as D2 | 42 / 125 | S1 (S2 for the `verify-hof-*` lines) | ISSUE-404 rehearsals (resolved) |
| X1 | `docs/v2/evidence/candidate-visual-20261029-{dagger,leaderboard}/preservation.txt` | isolated V2 databases with synthetic staff (`owner-visual-review-2026-10-29.md:104`) | `tools/v2/visual-db-fingerprint.mjs` (**fixed on this branch**) | whole-table md5 of `auth_users` | 2 / 11 | S0 | visual preservation proof (done) |
| X2 | `backlog-20261121/issue363-tierp/runs/p{1,2}_out_tier-p-report.json:103`, `issues/closed/AFLDB-ISSUE-412-evidence/final/{fp-s2-after.txt:11,tier-p-report.json:103}` | tier P: synthetic placeholder accounts only (`tools/v2/rebuild-tier-p.ts:13-19` refuses a target that holds accounts) | `tools/v2/rebuild-tier-p.ts:218-251` (`contentFingerprint`) | count plus a sum of 64-bit `hashtextextended` per row (decimal) | 4 / 4 (decimal) | S0 | tier-P reproducibility (ISSUE-412/415, resolved) |
| X3 | `remediation-20261114/run4/{fixup,leaks,shared}/…` rebuild-base (`*rb*`, `mech-*`) paths | isolated accepted rebuild (0 accounts, or 1 test-seeded synthetic account) | as P5 | as P5 | 20 / 24 | S0 | as P5 |
| E | `open-issues-closure-20261108/ev343/*` (112 files, 896 lines); `remediation-20261114/run4/qualification-4/p1/digest.{q,r3}.tsv`; the empty lines of the clusters above | isolated `_test` databases; every auth/beta table empty | `ev343/harness/q343run.sh.txt:31-37` (`fp()`), `qualification-4/scripts/digest.mjs` | whole-table md5 of an empty table | 948 lines | S0 | ISSUE-343 A/B (closed), run-4 qualification (closed) |

False positive: `docs/v2/block-c-c3-outcome-2026-11-02.md:34` is the Brownlow runner baseline digest, a
composite over 22 production tables named in prose next to `auth_audit_log`. It is not a digest of an auth
table. It stays pinned because the rule cannot tell the two apart; class "none".

## 3. Per-file detail

Generated from the scan. `…/` means `docs/v2/evidence/`. Line ranges are inclusive. "(n empty-table)" counts
the lines in that file that are digests of empty tables.

| Group | Files | Lines | Kind | Source | Generator | Sensitivity | Depended on by |
|---|---|---|---|---|---|---|---|
| `…/open-issues-closure-20261108/ev343/*.{pre,post}.{A,B}` | 112 | 896 (8 per file: admin_invites, auth_audit_log, auth_sessions, auth_users, beta_access_codes, beta_allowed_emails, beta_join_requests, beta_login_tokens) | auth-digest, all of EMPTY tables (rows=0) | synthetic: isolated afldb_v2_i343a/b_test (0 rows in every auth/beta table) | harness/q343run.sh.txt:31-37 `fp()` | S0 | ISSUE-343 A/B before/after (closed) |
| `…/remediation-20261114/run4/qualification-4/p1/digest.{q,r3}.tsv` | 2 | 16 | auth-digest, all of EMPTY tables | isolated rebuild copies (0 accounts) | run4/qualification-4/scripts/digest.mjs | S0 | run-4 qualification digest compare (closed) |

Per file (`…/` = `docs/v2/evidence/`):

| Path | Line(s) | Kind | Source environment | Generating tool | Sensitivity | Depended on by |
|---|---|---|---|---|---|---|
| `docs/v2/block-c-c3-outcome-2026-11-02.md` | 34 | auth-digest | prose | - | none (false positive) | - |
| `…/backlog-20261121/issue363-tierp/runs/p1_out_tier-p-report.json` | 103 | auth-digest | tier P (synthetic placeholder accounts only; tools/v2/rebuild-tier-p.ts:13-19 refuses a target holding accounts) | tools/v2/rebuild-tier-p.ts:218-251 contentFingerprint | S0 (synthetic accounts) | tier-P reproducibility (ISSUE-412/415, resolved) |
| `…/backlog-20261121/issue363-tierp/runs/p2_out_tier-p-report.json` | 103 | auth-digest | tier P (synthetic placeholder accounts only; tools/v2/rebuild-tier-p.ts:13-19 refuses a target holding accounts) | tools/v2/rebuild-tier-p.ts:218-251 contentFingerprint | S0 (synthetic accounts) | tier-P reproducibility (ISSUE-412/415, resolved) |
| `…/block-b-prep-20261102/06-per-table-hashes-live-melbourne-session.txt` | 22 | auth-digest | LIVE PRODUCTION `afldb_prod`, read-only session (block-b-b0-preparation-2026-11-02.md:41-46) | per-table-hash-diagnostic.sql (generated by mk-per-table-hash-sql.mjs) | S2-prod | Block B B0 time-zone diagnosis (done 2 Nov) |
| `…/block-b-prep-20261102/07-per-table-hashes-restored-utc-session.txt` | 30 | auth-digest | COPY OF A PRODUCTION BACKUP restored into a disposable database | per-table-hash-diagnostic.sql | S2-prod | Block B B0 (done) |
| `…/block-b-prep-20261102/08-per-table-hashes-live-utc-session.txt` | 22 | auth-digest | LIVE PRODUCTION `afldb_prod`, read-only session (block-b-b0-preparation-2026-11-02.md:41-46) | per-table-hash-diagnostic.sql (generated by mk-per-table-hash-sql.mjs) | S2-prod | Block B B0 time-zone diagnosis (done 2 Nov) |
| `…/candidate-visual-20261029-dagger/preservation.txt` | 30, 61, 92, 123, 154, 185 | auth-digest | isolated V2 databases with synthetic staff (owner-visual-review-2026-10-29.md:104) | tools/v2/visual-db-fingerprint.mjs (FIXED in this branch) | S0 (synthetic accounts) | visual preservation proof (done) |
| `…/candidate-visual-20261029-leaderboard/preservation.txt` | 28, 59, 90, 121, 152 | auth-digest | isolated V2 databases with synthetic staff (owner-visual-review-2026-10-29.md:104) | tools/v2/visual-db-fingerprint.mjs (FIXED in this branch) | S0 (synthetic accounts) | visual preservation proof (done) |
| `…/cycle-20261222-dev-deploy-r2/logs/05-before-checks.log` | 119-121 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1222-dev.sh:142 (fp) | S1 | DEV deploy before/after equality (done; superseded by the c23b count-only kit) |
| `…/cycle-20261222-dev-deploy-r2/logs/11-after-checks.log` | 45-47 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1222-dev.sh:142 (fp) | S1 | DEV deploy before/after equality (done; superseded by the c23b count-only kit) |
| `…/cycle-20261222-dev-deploy-r2/results/fp-post.txt` | 13-15 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1222-dev.sh:142 (fp) | S1 | DEV deploy before/after equality (done; superseded by the c23b count-only kit) |
| `…/cycle-20261222-dev-deploy-r2/results/fp-pre.txt` | 13-15 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1222-dev.sh:142 (fp) | S1 | DEV deploy before/after equality (done; superseded by the c23b count-only kit) |
| `…/cycle-20261222-dev-deploy/logs/05-before-checks.log` | 124-126 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1222-dev.sh:142 (fp) | S1 | DEV deploy before/after equality (done; superseded by the c23b count-only kit) |
| `…/cycle-20261222-dev-deploy/results/fp-post-stop.txt` | 13-15 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1222-dev.sh:142 (fp) | S1 | DEV deploy before/after equality (done; superseded by the c23b count-only kit) |
| `…/cycle-20261222-dev-deploy/results/fp-pre.txt` | 13-15 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1222-dev.sh:142 (fp) | S1 | DEV deploy before/after equality (done; superseded by the c23b count-only kit) |
| `…/cycle-20261223/dev-deploy/logs/04-fp-pre.log` | 13-15 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1223-dev.sh (copy of c1222 fp) | S1 | DEV deploy 23 Dec (done) |
| `…/cycle-20261223/dev-deploy/logs/06-fp.log` | 13-15 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1223-dev.sh (copy of c1222 fp) | S1 | DEV deploy 23 Dec (done) |
| `…/cycle-20261223/dev-deploy/out/fp-post.txt` | 13-15 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1223-dev.sh (copy of c1222 fp) | S1 | DEV deploy 23 Dec (done) |
| `…/cycle-20261223/dev-deploy/out/fp-pre.txt` | 13-15 | auth-digest | DEV `afldb_dev` (live, read-only) | kit/c1223-dev.sh (copy of c1222 fp) | S1 | DEV deploy 23 Dec (done) |
| `…/issue-404-406-20261220/data-repair/01-hof-REHEARSAL-transcript.txt` | 82, 87, 272, 277 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/data-repair/01-hof-REHEARSAL.md` | 26 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/data-repair/02-coach-REHEARSAL-transcript.txt` | 65, 102 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/data-repair/02-coach-REHEARSAL.md` | 33 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/dev-deploy/DEV-APPLY.md` | 88 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/fp-final.txt` | 1, 3, 5 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/fp-post-apply.txt` | 1, 3, 5 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/fp-post-repeat.txt` | 1, 3, 5 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/fp-pre-apply.txt` | 1, 4, 6 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/fp-pre-deploy.txt` | 1, 4, 6 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/sql-verify-coach-post.txt` | 61 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/sql-verify-coach-pre.txt` | 60 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/sql-verify-hof-post.txt` | 96, 101 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/dev-deploy/results/sql-verify-hof-pre.txt` | 81, 86 | auth-digest | DEV `afldb_dev` (live, read-only) | dev-deploy/kit/i404-dev.sh fp; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S2 | ISSUE-404 DEV apply checks (resolved); the same verify scripts are in the ISSUE-408 production packets |
| `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/fp-afterimport.txt` | 1, 3-4, 9-10 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/fp-post.txt` | 1, 3-4, 9-10 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/fp-pre.txt` | 1, 3-4, 9-10 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/verify-coach-afterimport.txt` | 61 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/verify-coach-pre.txt` | 61 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/verify-hof-afterimport.txt` | 96, 101 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-importer-copy/verify-hof-pre.txt` | 96, 101 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-applied.txt` | 1, 3-4, 7, 9 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-c2-applied.txt` | 1, 3-4, 9-10 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-c2-post.txt` | 1, 3-4, 9-10 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-post.txt` | 1, 3-4, 9-10 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-pre.txt` | 1, 3-4, 9, 12 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/fp-reapplied.txt` | 1, 3-4, 9-10 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/verify-coach-post.txt` | 61 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/verify-coach-pre.txt` | 60 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/verify-hof-post.txt` | 96, 101 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rehearsal-main/verify-hof-pre.txt` | 81, 86 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/c-verify-post.txt` | 61 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/c-verify-pre.txt` | 61 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-applied.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-base02.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-after.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-after2.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-before.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-rb-after.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-neg-rb-before.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-applied.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-base02.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-base02b.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-pre.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-rb.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-p-reapplied.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-post.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-pre.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-reapplied.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-reapplied3.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-rolledback.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue-404-406-20261220/validation/results/rerehearsal-02-20261221/fp-rolledback2.txt` | 1-2, 5 | auth-digest | copies of a read-only DEV dump in a private cluster (validation/VALIDATION.md:8,159-175) | validation fp kit; data-repair/01-hof-verify.sql:88-92, 02-coach-verify.sql:97 | S1 | ISSUE-404 rehearsals (resolved) |
| `…/issue350-readiness-20261221/logs/iso/a-baseline/hist-template.txt` | 5 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/c-open/hist-after.txt` | 5 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/c-open/hist-before.txt` | 5 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/d-repeat/hist-after.txt` | 5 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/d-repeat/hist-before.txt` | 5 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/f-nightly/hist-after-nightly.txt` | 5 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/f-nightly/hist-before-nightly.txt` | 5 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/g-reverse/hist-after-reverse.txt` | 5 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/run-facts.log` | 31 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/issue350-readiness-20261221/logs/iso/run-nightly.log` | 73, 75, 143, 145, 222, 224, 301, 303 | auth-digest | COPY OF A PRODUCTION DUMP: off-host `afldb_prod-20261221-022501.dump` (README.md:13) | scripts/hist-digest.sql:14-19 via scripts/i350-iso.sh | S2-prod | ISSUE-350 "historical digest identical" checks (ISSUE-350 opened 21 Dec; done) |
| `…/remediation-20261114/run4/fixup/README.md` | 55, 77 | auth-digest | MIXED: mostly the 4 Nov 2026 PRODUCTION snapshot copy (count=4 real accounts), some rebuild runs (count 1/5 = test-seeded synthetic account added) | run4/fixup/scripts/batch1.sh, batch3.sh, h4.sh | S2-prod (mixed) | ISSUE-363 run-4 fixup (closed) |
| `…/remediation-20261114/run4/fixup/raw/batch1.out` | 24, 32, 41, 49, 62, 80, 84, 93, 148, 162, 171, 185 | auth-digest | MIXED: mostly the 4 Nov 2026 PRODUCTION snapshot copy (count=4 real accounts), some rebuild runs (count 1/5 = test-seeded synthetic account added) | run4/fixup/scripts/batch1.sh, batch3.sh, h4.sh | S2-prod (mixed) | ISSUE-363 run-4 fixup (closed) |
| `…/remediation-20261114/run4/fixup/raw/batch2.out` | 41, 49, 58, 66, 104, 109, 122, 160, 165, 178, 232, 240 | auth-digest | MIXED: mostly the 4 Nov 2026 PRODUCTION snapshot copy (count=4 real accounts), some rebuild runs (count 1/5 = test-seeded synthetic account added) | run4/fixup/scripts/batch1.sh, batch3.sh, h4.sh | S2-prod (mixed) | ISSUE-363 run-4 fixup (closed) |
| `…/remediation-20261114/run4/fixup/raw/batch3.out` | 23, 32, 46, 58, 68 | auth-digest | MIXED: mostly the 4 Nov 2026 PRODUCTION snapshot copy (count=4 real accounts), some rebuild runs (count 1/5 = test-seeded synthetic account added) | run4/fixup/scripts/batch1.sh, batch3.sh, h4.sh | S2-prod (mixed) | ISSUE-363 run-4 fixup (closed) |
| `…/remediation-20261114/run4/fixup/raw/c1snap/summary.txt` | 6, 14 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/c2snap/summary.txt` | 6, 14 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/g1snap/summary.txt` | 6, 14 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/g2snap/summary.txt` | 6, 14 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/leftrb/summary.txt` | 10 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/fixup/raw/leftsnap/summary.txt` | 6, 10, 19 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/m1rb/summary.txt` | 20 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/fixup/raw/m1snap/summary.txt` | 6, 20 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/m2snap/summary.txt` | 6, 16 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/mctlsnap/summary.txt` | 6, 14 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/mnewsnap/summary.txt` | 6, 11, 24 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/moldsnap/summary.txt` | 6, 11, 24 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/ordsafirstsnap/summary.txt` | 6, 20 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/fixup/raw/ordsbfirstsnap/summary.txt` | 6, 20 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.chaingreenrb` | 1 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.chainredrb` | 1 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.greenrb` | 1 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.greensnap` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.redrb` | 1 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.redsnap` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.snapdg` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.snapgreen` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.snapgreen2` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.snapgreen3` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.snapred` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpa.snapred2` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.chaingreenrb` | 1 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.chainredrb` | 1 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.greenrb` | 1 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.greensnap` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.redrb` | 1 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.redsnap` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.snapdg` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.snapgreen` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.snapgreen2` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.snapgreen3` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.snapred` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/leaks/raw/.fpb.snapred2` | 1 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-rb-fixtures/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-rb-fixtures/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-rb-nl-alone/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-rb-nl-alone/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-rb-siren/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-rb-siren/digest.cumulative.diff` | 3, 6 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-rb-siren/digest.last.tsv` | 2 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-rb-siren/run.log` | 8, 21 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-snap-fixtures/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-snap-fixtures/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-snap-nl-alone/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-snap-nl-alone/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-snap-siren/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-snap-siren/digest.cumulative.diff` | 3, 6 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-snap-siren/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/b4-snap-siren/run.log` | 8, 21 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/ctl-b4-snap-data-editor/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/ctl-b4-snap-data-editor/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/ctl-b4-snap-gridley/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/ctl-b4-snap-gridley/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/fam-snap-reversed/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/fam-snap-reversed/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/fam-snap-shuffled/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/fam-snap-shuffled/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/mech-b4-siren/digest.0.tsv` | 2 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/mech-b4-siren/digest.cumulative.diff` | 3, 6 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/mech-b4-siren/digest.last.tsv` | 2 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/mech-b4-siren/run.log` | 8, 13 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-rb-fixtures/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-rb-fixtures/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-rb-siren/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-rb-siren/digest.cumulative.diff` | 3, 6 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-rb-siren/digest.last.tsv` | 2 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-rb-siren/run.log` | 8, 21 | auth-digest | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (synthetic accounts) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-snap-fixtures/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-snap-fixtures/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-snap-siren/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-snap-siren/digest.cumulative.diff` | 3, 6 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-snap-siren/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s1-snap-siren/run.log` | 8, 21 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-rb-fixtures/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-rb-fixtures/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-rb-siren/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-rb-siren/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-snap-fixtures/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-snap-fixtures/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-snap-mutation/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-snap-mutation/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-snap-siren/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s2-snap-siren/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-rb-mutation-season/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-rb-mutation-season/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-rb-nl-alone/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-rb-nl-alone/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-rb-siren/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-rb-siren/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-snap-mutation-season/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-snap-mutation-season/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-snap-nl-alone/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-snap-nl-alone/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-snap-siren/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/dev/s3-snap-siren/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-data-editor/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-data-editor/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-grid-solver/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-grid-solver/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-gridley/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-gridley/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-special-records-lifecycle/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-special-records-lifecycle/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-sprs/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/ctl-rb-sprs/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/fam-rb-reversed/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/fam-rb-reversed/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/fam-rb-shuffled/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/fam-rb-shuffled/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/fam-snap-reversed/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/final/fam-snap-reversed/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/final/fam-snap-shuffled/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/final/fam-snap-shuffled/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/final/final-rb-shared/digest.0.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/final-rb-shared/digest.last.tsv` | 2 | auth-digest (1 empty-table) | isolated accepted rebuild (0 accounts; 1 test-seeded synthetic account) or mixed snap/rebuild log | run4 shared/leaks/fixup scripts | S0 (empty-table constant) | ISSUE-363 run 4 (closed) |
| `…/remediation-20261114/run4/shared/raw/final/final-snap-shared/digest.0.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `…/remediation-20261114/run4/shared/raw/final/final-snap-shared/digest.last.tsv` | 2 | auth-digest | COPY OF A PRODUCTION DUMP: the 4 Nov 2026 snapshot `afldb_prod-20261104T021037Z.dump` (4 real accounts) | run4 shared/leaks/fixup scripts (`leaks/scripts/leaks-lib.sh`, `fixup/scripts/batch*.sh`) | S2-prod | ISSUE-363 run-4 shared-mode leak attribution (closed) |
| `issues/closed/AFLDB-ISSUE-412-evidence/final/fp-s2-after.txt` | 11 | auth-digest | tier P (synthetic placeholder accounts only; tools/v2/rebuild-tier-p.ts:13-19 refuses a target holding accounts) | tools/v2/rebuild-tier-p.ts:218-251 contentFingerprint | S0 (synthetic accounts) | tier-P reproducibility (ISSUE-412/415, resolved) |
| `issues/closed/AFLDB-ISSUE-412-evidence/final/tier-p-report.json` | 103 | auth-digest | tier P (synthetic placeholder accounts only; tools/v2/rebuild-tier-p.ts:13-19 refuses a target holding accounts) | tools/v2/rebuild-tier-p.ts:218-251 contentFingerprint | S0 (synthetic accounts) | tier-P reproducibility (ISSUE-412/415, resolved) |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/execution/stdout.log` | 8, 25 | auth-digest | LIVE PRODUCTION `afldb_prod` (execution/stdout.log:3-4 identity lines) | metadata-repair-v5/snapshot.sql:13,35-43 | S2-prod | ISSUE-316 u3 v5 protected-table equality; EVIDENCE-HASHES.json pins these files |
| `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/metadata-repair-v5/prerequisite-20261024T212647Z/prerequisite.stdout.log` | 8 | auth-digest | LIVE PRODUCTION `afldb_prod` (execution/stdout.log:3-4 identity lines) | metadata-repair-v5/snapshot.sql:13,35-43 | S2-prod | ISSUE-316 u3 v5 protected-table equality; EVIDENCE-HASHES.json pins these files |

## 4. Notes on construction and sensitivity

- **What fed the digests.** Every full-column construction (`to_jsonb(t)`, `t::text`, `row_to_json`) covers
  `auth_users.password_hash`. That column holds `scrypt$N$r$p$salt$hash`, with a random salt per account
  (migration 023), and `totp_secret`. The `auth_sessions` and `admin_invites` digests cover `token_hash` and
  invite tokens. With random high-entropy inputs like these, the digest cannot be inverted and the row content
  cannot be guessed and confirmed. The exception is the **low-entropy** `01-hof-verify.sql` construction
  (`id, email, role`, five boolean terms).
- **Linkability.** The equality groups (identical digests in several files) show only that a table did not
  change between two runs. Within the production clusters they show the production account set unchanged
  across the 4 Nov snapshot runs (P5), within the 21 Dec dump runs (P4) and between the two 2 Nov sessions
  (P1). No production group equals a DEV group.
- **Empty tables.** 948 lines are the digest of an empty input, which is a public constant. They carry no
  information, but they look the same as the others to a reader, which is why the checker pins them too.

## 5. E-mail addresses (no address is reproduced here)

| Class | Distinct | Lines | Where (line counts) | Sensitivity |
|---|---:|---:|---|---|
| Personal webmail | 4 | about 92 | `issues/open/AFLDB-ISSUE-316-u3-correction-20261024/` (62, including the production repair actor in `metadata-repair-v5/execution/stdout.log` and `prerequisite…/prerequisite.stdout.log`), `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/` (4), `issues/closed/AFLDB-ISSUE-{122,127,273,280,280-308-279-DEV-ACCEPTANCE}.md` (8), `issues.md` (5), `CHANGELOG.md` (2), `IssuesIndex.md` (1), `docs/v2/evidence/gap029-{block-l-20261102,hardening-20261103}/` (3), `docs/v2/evidence/local-repository-lint{,-complete}.json` (2), `tests/db-promotion-check.test.ts` (1), `tools/migration/acquire_gridley_boards.py` (1), `tools/rebuild/draftguru/draftguru-contract.json` (1) | **S3**: at least one is a production admin login identity (the ISSUE-316 u3 repair actor). Publishing an admin login name helps a credential-stuffing or phishing attempt. It is not a credential. |
| Project role mailboxes at the project domain | 4 | about 23 | `.env.example`, `deploy/coming-soon`, `docs/apex-coming-soon.md`, `src/lib`, `issues/{open,closed}`, tests | Low: public-facing role mailboxes (allowlisting them is an owner decision) |
| Project system actor at the project domain | 1 | about 96 | `issue-404-406-20261220/` (74), `cycle-20261223b/` (18), tests, tools, `issues.md` | Low: an attribution-only, disabled account with no credential (ISSUE-404/408 actor design) |
| Non-reserved fixture domains | 22 | about 68 | test fixtures and their copies in issue evidence (`issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/` 45, `tests/*` 17, local test reports) | None as data; they should move to reserved test domains when next edited |

Add one compressed occurrence (§1a, `qualification/broad-a119a999/eslint.json.gz!`).

**Commit metadata (added after review RP, H-3).** One of the four personal webmail addresses is also the
**author or committer address of 2,558 of the 2,685 commits** of public `main` (counted by class, not
printed). It is the same address that appears in the ISSUE-316 u3 production logs as the repair actor, and it
appears in 38 tracked files. Consequences:

- It is published by every clone, fork and `git log` of the repository, independently of file content.
  **No forward redaction of files (B2/B4) removes it**, and a history rewrite with `--replace-text` (option C)
  does not touch author or committer fields: that needs a mailmap or e-mail callback, over every commit.
- The only mitigation that does not depend on rewriting history is account-side: a production admin login that
  is not a published address (REMEDIATION-OPTIONS F).
- Until this cycle nothing checked the author address of new commits. The round-2 gates (`merge:ready`,
  `preflight`) now report a `WARN` with a count of branch commits whose author or committer address is outside
  the allowlist and the reserved/noreply domains; they do not change any git configuration.

The allowlist (`tools/dev/evidence-check-allowlist.json`) admits only the public footer contact, the commit
co-author trailer and the GitHub SSH user.

## 6. Credentials, addresses and cookies

- **`dsn-credential` (447 lines):** `issues/open/AFLDB-ISSUE-316-dp-proposal-20261025/` (235: copies of test
  fixtures), `tests/` (164), `.env.example` (15, the documented placeholder password), local test and lint
  reports, and a few evidence harness scripts. By shape, every literal is a short test or fixture value
  (1-18 characters, test-like words, `remote.invalid`/`db.internal`/`h` hosts). None looks like a generated
  secret. Kits that derive `PGPASSWORD` from a DSN at run time are code, not literals, and are not flagged.
  Some `printf '…%s…'` templates are still flagged (false positives, pinned).
- **History-only credentials (§8):** two early commits (20-21 Aug 2026) carried DSNs whose password equals the
  PostgreSQL user name (the default pattern). One of them was for the `postgres` superuser on the DEV host.
  Whether that was ever the real DEV password is not known here and was not tested (§9 of the brief).
- **`private-address` (28 lines):** RFC 1918 addresses other than the already-public DEV host, in tests (17)
  and issue text. None is a production address. (The production droplet's public address is not private
  and not in scope.)
- **`cookie-value` (4 lines):** `release-17822b29-20261124/rehearsal/stub-server.cjs:16`,
  `remediation-20261114/auth/probes/caddy-redaction-probe.sh:72`,
  `remediation-20261114/run2/caddy357/scripts/special.sh:32`, `tests/deploy-release.test.ts:177`. These are
  probe and fixture values built to test log redaction, not captured session cookies.

## 7. Generators

| Tool | Status |
|---|---|
| `tools/v2/visual-db-fingerprint.mjs` | **Fixed on this branch**: sensitive tables print `rows host-only`; digest to a `0600` `*.host-only` file (`AFLDB_FP_HOST_ONLY`); compare with `cmp` → EQUAL/DIFFER |
| `tools/v2/rollback-fingerprint.ts` | **Fixed on this branch**: `auth_users` and `auth_audit_log` stored as `{rows, digest: "host-only"}`; sidecar `<out>.host-only.json` (0600); `--compare` reports EQUAL/DIFFER for them |
| `tools/v2/rebuild-tier-p.ts` (`contentFingerprint`) | Unchanged: tier P targets hold synthetic placeholder accounts only (it refuses a target with accounts). Output is S0. Proposed follow-up: emit `count-only` for sensitive tables anyway, for uniformity. |
| `tools/v2/brownlow-isolated-e2e.mts` | Already compliant: compares in-process, prints only EQUAL/table names |
| `cycle-20261223b/mig120/scripts/devro.sh` | Already compliant (count-only, RQ HIGH-1) |
| **ISSUE-408 production packets**: `issue-404-406-20261220/data-repair/01-hof-verify.sql:88-92`, `02-coach-verify.sql:97`, `02-coach-PROD-apply.sql:254` | **Frozen packet; not changed.** `01-hof-verify.sql` and `02-coach-verify.sql` print `auth_users`/`auth_sessions` digests (the first a low-entropy one). The production packets tell the operator to run them on `afldb_prod`. `02-coach-PROD-apply.sql:254` computes an `auth_users` digest in a variable for an in-transaction equality check and does not print it. **Proposed change (owner decision, REMEDIATION-OPTIONS §2.4):** before the ISSUE-408 sitting, output a count and keep the digest host-only (`\o` to a 0600 file), and record EQUAL/DIFFER only. |
| Historical evidence-directory kits (`c1222-dev.sh`, `c1223-dev.sh`, `i404-dev.sh`, `hist-digest.sql`, `q343run.sh.txt`, i316 `snapshot.sql`, block-b `mk-per-table-hash-sql.mjs`, run-4 kits) | Not edited: they are evidence of what ran. Superseded by the pattern in `docs/development/evidence-check.md`; reusing them now fails the check |

## 8. History

- **`main` history** (`e31dc07b..4930000b`, 2,411 non-merge commits, each commit's added lines checked
  separately, plus every commit message; 4.5 min): 30 added lines are no longer at the tip in the same masked
  form. 18 are e-mail lines: personal webmail in `issues.md`, `IssuesIndex.md` and issue files later moved or
  reworded (ISSUE-122/127/273/280); project-domain addresses in ISSUE-090/126, `scratch-players.html`, the
  ISSUE-404 `00-actor-AUTH-PATHS.md` and **one commit message** (`5f52d13b`, a project-domain address). 9 are
  DSN credentials: the two early default-password DSNs above (`tools/scratch_check.mjs`, `db_test.ts`,
  both removed since), `.env.example` placeholder, test fixtures. 1 is a private address. 2 are the ISSUE-412
  tier-P (S0) lines before their move to `issues/closed`. **No production-derived digest was added and later
  removed on `main`**: every production cluster is still at the tip (P1-P5).
- **Commit metadata** is not file content and was not part of this sweep: see §5 for the author/committer
  address on 2,558 of 2,685 commits.
- Method note: the history sweep compares masked lines. An older value at the same place (for example an
  earlier digest in the same `fp-*.txt` line) is covered by the tip row for that place. A history rewrite
  must therefore act on every historical version of each listed path, not only the tip bytes.
- **Deleted branches (pushed, then deleted on the remote by the cycle-23b coordinator; still present locally
  and as unreferenced objects on GitHub):**
  - `claude/c23b-open` at `c50bf3f7` (from `79c755ae`): 12 `auth-digest` lines in
    `cycle-20261223b/open-issues/release-data-rehearsal/ev/50-i408-pre.txt` (3), `51-i408-00-01.txt` (2),
    `52-i408-02.txt` (1) and `rel-steps.log.txt` (6). Source: a copy of a **production dump** (the CAND-M
    release-data rehearsal), so S2-prod. Its 18 e-mail lines are all the project system actor, and the same
    lines are on `main` in the redone rehearsal (pinned).
  - `claude/c23b-419` at `28aa190e` (from `79c755ae`): 93 `auth-digest` lines. `cycle-20261223b/mig120/dev/`
    (DEV `afldb_dev`, read-only): `admins-*.txt` (6 files, 1 line each) and `fp-*.txt` (4 files, 7 lines each,
    64-bit decimal fingerprints), so S1. `mig120/iso/afldb_v2_q120reh_test/` (isolated rehearsal):
    `admins-*.txt` (3) and `fp-*.txt` (6 x 7), plus `mig120/reh.txt` (7). The rehearsal base was a DEV-derived
    copy, so S1.
  - Neither commit is a pull-request head (`refs/pull/*/head`, 124 refs, checked by `git ls-remote`), so no PR
    ref keeps them reachable.
