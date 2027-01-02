# Traced operator commands and re-derived pins for the D4 successor packet (1 Dec 2026; re-pinned 2 Dec 2026 for D4 amended; re-pinned 8 Dec 2026 for CAND5; re-pinned 22 Dec 2026 for CAND-M)

**CAND-M re-pin (22 Dec 2026; owner decision D-R1b).** CAND is now `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` (tree `2a75e8b5`); the packet is
UNDATED. Section 2c holds the new class C pins, each re-derived on 22 Dec from Git objects
(`docs/v2/evidence/issue351-candm-repin-20261222/S1-identity.txt` holds the commands and output). Sections 2, 2a and 2b are history where
they name an earlier CAND. The owner-path pins of section 3 (`P_ACCEPT`, `P_PHASE4`, `P_BACKUP`, `P_OWNERCHECKS`, `P_VERIFY` `f0b2da80…`,
`P_BUNDLE` `a3682630…`) are unchanged at CAND-M and at `main` `210ebdc6` (re-checked 22 Dec).

### 2c. CAND-M pins (22 Dec 2026), as P1, P2, P3b, the m119 block and P5/rollback use them

`SV=7d92042f…`, `PC=a21eeb05…`, `C5=24a21815…`, `CM=3439bb3f…`, `REC='^(docs/|documentation/|issues/|[^/]+[.]md$)'`.

| Pin | Value | Command |
|---|---|---|
| `DELTA` | `2ff8ae9da6aa9de6d9f3808e51e858ab168982504cdbbe11b4e602716bf558b2` (8191 paths) | `git -c core.quotepath=true diff --raw --no-abbrev --no-renames $SV $CM \| sha256sum` |
| `DELTA_EXEC` | `7eaab014c8d08f245576429e90161489de860066764b64255e9c71b3bb315fff` (724) | the same `\| awk -F'\t' -v r="$REC" '$2 !~ r' \| sha256sum` |
| `NEW_DELTA` | `7d774ec513a34a456e6a0fe4386d10b7b50c0db9672e799939ca4f453d060613` (692; NOT independently reviewed as a release delta) | `… diff --raw … $PC $CM \| awk … \| sha256sum` |
| `TREE_APP_CAND` (replaces `TREE_APP_DEV`) | `c29ee99ee36011384906b3c266a3dd738965e7d4a39f54ebd9ba5f16636e6119` (CAND's own application tree; no DEV identity) | `git ls-tree -r $CM \| awk -F'\t' -v r="$REC" '$2 !~ r && $2 !~ /^tests\/python\//' \| sha256sum` |
| class change (exactly five) | `M deploy/afldb.service.d/release-route.conf` `f2e0672f…` (comment lines only; non-comment lines = SERVE's), `M next.config.ts` `9856b4167898985bce9ee4300896c05c3b7994a547c3216c39b8e3bff51dd60d`, `M package-lock.json` `b00efd0cd7ad6abd513016c5f8527a8ac41473ce487ce7fbd713c616939d702d`, `M package.json` `a80915f43dab33996fc0c9ad56a085265508ca25234a9b800d3fad7179d365d4`, `A src/db/migrations/119_draftguru_gate_app_read.sql` `506dc73e…` | `git diff --name-status --no-renames $SV $CM -- src/db/migrations package.json package-lock.json next.config.ts deploy/afldb.service deploy/afldb.service.d`; `git cat-file blob $CM:<path> \| sha256sum` |
| dependency set | identical SERVE..CAND-M (package.json dependency, devDependency, optional, peer, overrides; 553 lock package entries apart from the root `engines`) | node deep comparison, S1 |
| `LOCK_SHA` | `b00efd0c…` (was `984b4422…`; root `engines` only) | `git cat-file blob $CM:package-lock.json \| sha256sum` |
| `SUP_NEW` | `4e8ea9b5…` (unchanged) | `git cat-file blob $CM:deploy/server-cluster.mjs \| sha256sum` |
| `ROUTE_SHA` (P1, the INSTALLED drop-in) | `14942fc5…` (unchanged: the release installs no drop-in) | live, P1 |
| m119 state names digests | 118 state `e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b`; 119 state `e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf` (= the profile's `RELEASE_BASE_LEDGER_NAMES_DIGEST` and `EXPECT_LEDGER_NAMES_DIGEST`) | `git ls-tree --name-only $CM src/db/migrations/` names, `COLLATE "C"` order, one per line plus `\n`, `sha256sum`; the SQL form is `prod-stage.sh`:133 |
| `R1_TOOLS_PINS` | `deploy/release.mjs` `06d79995eb289f40bd62bd9e88ecf37fdc48afbdf1279d473c34e0e201e06228` and `package.json` `a80915f4…` (changed); `env-in-standalone.mjs` `99ed47c6…`, `post-install-check.sh` `4cdb7d9a…`, `revalidate-season.ts` `20ee3b45…`, `season-revalidation.ts` `bd88c915…`, `tsconfig.json` `5aba1478…` (unchanged) | `git cat-file blob $CM:<path> \| sha256sum` |
| P2 tail files | CHANGED vs SERVE and vs CAND5: `deploy/release.mjs` only; CHANGED vs SERVE, same as CAND5: `scheduled-backup.sh`, `backup.sh`, `revalidate-season.ts`, `season-revalidation.ts`, `post-install-check.sh`, `offhost-pull.sh`, `tools/db/migrate.ts`; same as SERVE: `restore-test.sh`, both settle scripts, `Caddyfile.production`, both host-policy files, `migration-safety.ts` | S1 |

**CAND5 re-pin (8 Dec 2026; owner decision D-R1).** CAND is now `24a21815706dbff29991bb2bdd32cab253f498db`; the packet is UNDATED.
Section 2b holds the new class C pins, each re-derived on 8 Dec from Git objects with the commands shown (and re-checked with the exact
awk forms P2 uses). Everything in sections 2 and 2a that names "CAND" was true of `a21eeb05`; section 2b says which values still hold
at `24a21815`. The sections below 2b are history where they name the dated revision.

**D4 amended (2 Dec).** CAND is now `a21eeb05c18f9885bb7fc7605e056a92201f23de` and BASE/PREP `1175f212491f92d5bf81b080a00a683646839cbd`.
Every class C value below was re-derived on 2 Dec from Git objects with the commands shown; the 1 Dec values that changed are kept
in brackets as history. `18a018d6` (the 1 Dec CAND) is superseded and is not a start state.

**Dated packet (2 Dec, prepared from `main` = `d28d716007e681a3d13329fa27672fd068416b9c`, the merge of PR #7).** BASE/PREP is **no
longer a pinned value**: it is class **L** (live), read on the day by RUNBOOK §0a from one `git ls-remote` of the authority remote
(`refs/heads/main` = peeled `afldb-gate-reviewed` = the owner's clone `origin/main` and `HEAD`, with `SREV4` and CAND ancestors and the
scripts manifest at it equal to the §0 pin). `1175f212` and then `d28d7160` were `main` on 2 Dec; neither is a literal in any member.
The candidate-dependent pins below do not depend on PREP (P2 derives them from SERVE, OLD and CAND), so they are unchanged.

Every value below was derived with read-only Git from Git objects (`git rev-parse <rev>:<path>` for the blob id,
`git show <rev>:<path> | sha256sum` for the bytes), never from a working tree. The same commands reproduce the old 17822b29 pins
exactly (`DELTA` `a5a86e97…`, `DELTA_EXEC` `519f54c5…`, `TREE_APP` `a8c3623f…`), which validates the method.

(History, as of D4 amended on 2 Dec: this paragraph and the tables of sections 1, 2 and 2a name `a21eeb05` as CAND. The current CAND is `24a21815` and its values are in the opening paragraph and section 2b; review finding B-07.)
Roles: **CAND** `a21eeb05c18f9885bb7fc7605e056a92201f23de` (the release candidate; was `18a018d6c0862f4bf4c24e3f352ece3607bfff65`); **BASE**
`1175f212491f92d5bf81b080a00a683646839cbd` (`main` and the peeled `afldb-gate-reviewed`, tag object `a9cbdb93`, 2 Dec; was `dbbfc524`, tag object `bab01eb0`; history only: in the dated packet PREP is class L, read on the day by RUNBOOK §0a, never a literal); **OLD** `17822b29e6de2b6248cd7ada4221800fd81e0003` (stale candidate);
**SERVE** `7d92042fd11010eaa20966e2f49ae7a93e286568` (serving, rollback target); **TESTED** `6953898083f184e9624996dc97b74884e5262250`
(Astra's reviewed application); **REV** `3ba4f3eac1373cfbc518ba3af644bb8da317d19f` (installed-bundle revision, dated packet; was `b83a71307e53f82ba92d1d113ea10cfb1c84df9d`, superseded); **SREV4** = the tested
commit of this directory's `scripts/` (RUNBOOK §0). **Dated packet (2 Dec):** `REV` moved to `3ba4f3eac1373cfbc518ba3af644bb8da317d19f`, the same commit as
`SREV4`, because the re-dated G0 verify packet changed with the dated scripts in one commit (F-007); the roles stay distinct.

Pin classes: **C** candidate-dependent (re-derived here); **W** date/window (owner input; dated 2 Dec: 2026-12-02, 21:00–23:00, cutoff 22:00, restart 22:05; the 2 Dec sitting is NO-GO, RUNBOOK §2); **L** live production state
(cannot be verified without production; checked by P1/P2 on the day); **I** invariant (byte-identical at REV, CAND and BASE).

## 1. Commands the operator actually runs, and what each selects

| # | Session | Command (as printed) | Selects | Class |
|---|---|---|---|---|
| 1 | WS | OP §A `ws-vars` | pin table `REV`, `P_*` (OP:95-101) | I |
| 2 | WS | OP §A `ws-kh` | `PROD_ADDR`, `PROD_FP` (owner inputs), `$KH` | L |
| 3 | WS | OP §A `ws-stage`, `ws-send` | `git archive REV` of `$R7/backup`, `$R7/verify`, `$R8/owner-checks`, `$R10/phase4`, `tools/maintenance/backup.sh` | I |
| 4 | ADM-ROOT | OP §A `adm-vars`, `adm-stage`, `adm-backup-stage`, `adm-verify-stage`, `ws-sendkey` | the staged bytes vs the pin table | I |
| 5 | WS | OP §A `ws-v7` with `PINREV=<qualification pin commit>` | `git archive PINREV` of `$R7/verify` and `$R9/offhost` (QUALIFIED-ENDPOINT: **absent**) | I + **W** (endpoint PENDING) |
| 6 | WS | OP §A `ws-4.6`, `ws-gate-g0` with `G0DATE=<date>` | `$V7/afldb-verify-call.sh g0 <date>` → installed `g0-core.sh` (accepts 2026-12-02 and 2026-12-03 only, :18; wrapper :378, `AEDT` :91; re-dated in place 2 Dec, not yet reinstalled) | **W** (dated) |
| 7 | WS | OP §A `ws-accept` | `$CK/$R9/accept/afldb-gate-accept.sh` (D2 limits :163-166); authority: `main` = tag = `CK` | I + L (authority) |
| 8 | ADM-ROOT | OP §A `adm-hold`, later `adm-use-restart` | `$P4/afldb-phase4.sh` (`P_PHASE4`) | I |
| 0 | WS | RUNBOOK §4 row 0 `r1-ready.sh` | the staged scripts and Git objects of the owner's clone; no network | C, W |
| 9 | WS | RUNBOOK §0 `SREV4` block | `git archive SREV4 SD4`, manifest pin, 14 entries (was 12) | C (new) |
| 9a | WS | RUNBOOK §0a PREP block (dated packet) | one `git ls-remote` of the authority remote; the clone's `origin/main`, `HEAD`, ancestry and `PREP:SD4/SHA256SUMS`; sets `PREP` for rows 0, 3 and 5 | L |
| 10–21 | arm via `$S` / WS | RUNBOOK §4 rows P1, rawhead, P2, P3, P3b, P4, P5, rawhead, P6, S9, browser, N, rollback | `"$SUCC4/<script>"`; on the host P1, P2–P4 and P6 run `deploy/release.mjs` of the checkout (P1 after its start-checkout gate; P2–P4 = CAND after P2, checked by `r1_at_cand`, P3b before its first `verify` since re-pin r2; P6 reads `status` only and has no checkout check, R2-006 LOW, recorded); P5 and rollback run the **bound** tools (§2a) | C, W (P1, P2, P3, rawhead, P4), L |
| — | arm | inside P3/P4: `node deploy/release.mjs build/host-gate/promote` from the checkout (= CAND after P2) | CAND `deploy/release.mjs` blob `7b192a9a` | C |
| — | arm | inside P5/rollback: `deploy/release.mjs`, `tools/maintenance/revalidate-season.ts`, `deploy/post-install-check.sh` from a private `git archive` of CAND out of the checkout's object database, never its working tree (D4 amended, finding (b)) | the seven pins of §2a | C |

## 2. Candidate-dependent pins at CAND (class C)

| Path | OLD blob / sha256 | CAND blob / sha256 |
|---|---|---|
| `deploy/release.mjs` | `a0c82aa2cd8b6aacb0a194cfeceb98e5ce7178ed` / `a6b9ecca4df71914fdda4307a6c5d07a7ed867f68871605342076a588a7cdbf0` | `7b192a9a362ffe0be467567d7e0b86bffc88f891` / `9b810a012cc6d5917941f518e7fba2eb4b2471813f2a6b1a81419e2912840182` |
| `tests/deploy-release.test.ts` | `0291e59a…` / `41885321…` | `082ef080293f4d65337f4700986fd65bb41187ae` / `4b9fc7b30a9e4df9e6257cc04e5aa87c68c8e6ee78e78be0c330dd5e2a449acd` (the ISSUE-378 fix; was `e3b52ced…` / `6e0ff8df…` at 18a018d6) |
| `deploy/post-install-check.sh` | `151b4d73…` / `3d0bb2a9…` | `07f70e190fea323f5da4f732c4a1b592a193da9f` / `4cdb7d9a812b012ed0b4b0f806eac61114ac949903cc107dcf99d6f87b629972` |
| `tools/maintenance/scheduled-backup.sh` | `3e389366…` / `234fca6a…` | `72d80f4adae5b39320bd906ab660615060820e3c` / `7e2b470aed441208b990204115f892b3c0c4e9c402800a4c038aadc386105903` |
| `tools/maintenance/offhost-pull.sh` | `1fcf9704…` / `a3775aea…` | `64294960fa239e563e4e1d4ab04dfb20d7be1293` / `d9544e2638865e2acc8b1e5cc2effc2d08413395fc1e1eff4769b2c3229649f8` |
| `tests/deploy-web-unit.test.ts` | `0f9b26d7…` / `888725ad…` | `5a37202261bce8b0bddd00562fa686b234d1802d` / `9ee7e79f32d971860a4b6af9364cfe9aa031721cfb0de8e27a84527d7ca2e57a` |
| `deploy/server-cluster.mjs` (SUP_NEW) | `c365d465…` / `4e8ea9b5…` | unchanged: `c365d465b607a03d3558a12c9ab02fabd2dc5a4b` / `4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17` |
| `deploy/afldb.service` | | unchanged: `9144cf89…` / `a3444840e0bd5f94ea05ea4b01508e0e8209d65ae452be665c1049c6b34e149a` |
| `deploy/afldb.service.d/release-route.conf` | | unchanged: `8b15384e…` / `14942fc53421ff60eddb738b338e7a3db38a22429839fb4eabd8978edea1f5ff` |
| `tools/maintenance/backup.sh` | | unchanged: `82eea6df…` / `df609046a6a322db3f651d9d2c9cf1820fdb9ca0d0d4d9ae9f67c3dede1be3be` |
| `package-lock.json` | `984b4422…` | unchanged: `984b44221f8f72560c7b58f1f8642427cc6ece03d30623a7e2e45d1df23d8e86` |

P2's basis pins (REC = `^(docs/|documentation/|issues/|[^/]+[.]md$)`; the six = the six paths above that change):

| Pin | Value | Command |
|---|---|---|
| `DELTA` | `46e62d7bea52e6210baf79f837e2a3e57ad9779693fcdd5e70344f2f089bf47f` (2460 paths; was `cd6b45a2…`) | `git -c core.quotepath=true diff --raw --no-abbrev --no-renames SERVE CAND`, `printf '%s\n' \| sha256sum` |
| `DELTA_EXEC` | `d25f6b26eace867ef849456283573c2cc41991b3d94c39415fbbcf6c868d6f52` (40 lines; was `8baefef4…`) | the same, `awk -F'\t' -v r="$REC" '$2 !~ r'` |
| `D4_DELTA` | `37bfa08a1159fe9b4a11bbd2bf3c6170f8b6e0a547c131330249d98008ff69d8` (6 lines; was `fa15ea41…`) | `diff --raw … OLD CAND`, non-records |
| `TREE_APP` | `a8c3623f918ec01b913520329aa952d7e7d2b6409784ec6ed821c03af8c2ab7c` (OLD = TESTED) | `git ls-tree -r <rev>`, minus REC and `tests/python/` |
| `TREE_APP_D4` | `70807dd4a656c0d0c23fdb279a9e18474c4b07864d5289217eb7cd25bb63663d` (CAND = TESTED; unchanged, the six are excluded) | the same, minus the six |
| Ancestry | TESTED ⊂ OLD ⊂ 18a018d6 ⊂ dbbfc524 ⊂ CAND ⊂ BASE; SERVE ⊂ OLD | `git merge-base --is-ancestor` |
| Migrations, packages, Next config, unit, drop-in | no change SERVE..CAND | `git diff --name-only SERVE CAND -- …` (0 paths) |

### 2a. Bound tools of P5 and rollback (D4 amended, finding (b))

`R1_TOOLS_REV` = CAND in `r1-p5-accept.sh` and `r1-rollback.sh` (the block is byte-identical in both). `r1_bind_tools` takes these
paths with `git archive CAND` from the checkout's object database into a fresh `mktemp -d` directory, requires each sha256 to equal
its pin (`sha256sum -c --strict`), links `.env` and `node_modules` from the checkout, and runs from there; the EXIT trap removes it.
Each value = `git show a21eeb05:<path> | sha256sum` (re-derived 2 Dec):

| Path | sha256 at CAND |
|---|---|
| `deploy/release.mjs` | `9b810a012cc6d5917941f518e7fba2eb4b2471813f2a6b1a81419e2912840182` |
| `tools/build/env-in-standalone.mjs` (imported by release.mjs) | `99ed47c6d673e6dd1f9c789097be202e704162edcc98623e7182bac9d58635c2` |
| `deploy/post-install-check.sh` | `4cdb7d9a812b012ed0b4b0f806eac61114ac949903cc107dcf99d6f87b629972` |
| `tools/maintenance/revalidate-season.ts` | `20ee3b452da9cb025a938a75c3200f44101fb094c1ad4662e70673df3d96b14e` |
| `src/lib/acquisition/season-revalidation.ts` (its only non-node import) | `bd88c915c2643fc1bc8ec005c5c6825d43af0742b33ca83f0461e9348414dbc9` |
| `tsconfig.json` | `5aba1478ee44dd0c6e48585777ebf0066cf2a97c529b0e4445c7c7d3e9958d6d` |
| `package.json` | `f6234a14546918dca76727a533dd4ae39b52e748ee26065b5eeef0024f1bf56f` |

### 2b. CAND5 pins (8 Dec 2026), as P2 (`p2_checks`), P4/`r1-m119-migrate.sh` and P5/rollback use them

Commands (Git Bash, any clone holding the commits; `REC='^(docs/|documentation/|issues/|[^/]+[.]md$)'`, `SV=7d92042f…`, `PC=a21eeb05…`,
`C5=24a21815…`, `D5=0fed73d17e1283675751c162d1f31ee872113543`):

| Pin | Value | Command |
|---|---|---|
| `DELTA` | `c3b3a9393c137ac692bbf07f8c9db42d8519bfe35652ce6df3d5808d17da6431` (2959 paths) | `git -c core.quotepath=true diff --raw --no-abbrev --no-renames $SV $C5 \| sha256sum` |
| `DELTA_EXEC` | `ef58ae59d0c4b702eba4a4e68a49cd10ae5e50daecb96293948d4c625c007dd8` (105) | the same `\| awk -F'\t' -v r="$REC" '$2 !~ r' \| sha256sum` |
| `NEW_DELTA` | `04ef00d068c41ab771a04f024257dba2c83d040dd4c4da78b786e235f42724ce` (69; NOT independently reviewed) | `git -c core.quotepath=true diff --raw --no-abbrev --no-renames $PC $C5 \| awk -F'\t' -v r="$REC" '$2 !~ r' \| sha256sum` |
| `TREE_APP_DEV` | `9e24b7b2fb5689cbe37f19e4a4fc5dbe932b662ce01ade980509575f633c4a5a` (equal at `$C5` and `$D5`) | `git ls-tree -r <c> \| awk -F'\t' -v r="$REC" '$2 !~ r && $2 !~ /^tests\/python\// && $2 !~ /^(deploy\/afldb-settle-check[.]sh\|tests\/afl-api-ingestion-safety[.]test[.]ts)$/' \| sha256sum` |
| class change | exactly `A\tsrc/db/migrations/119_draftguru_gate_app_read.sql` | `git diff --name-status --no-renames $SV $C5 -- src/db/migrations package.json package-lock.json next.config.ts deploy/afldb.service deploy/afldb.service.d` |
| `MIG_SHA` = `M119_SHA` | `506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a` (LF only, so also the runner's canonical-LF checksum) | `git cat-file blob $C5:src/db/migrations/119_draftguru_gate_app_read.sql \| sha256sum` |
| `SUP_NEW` | `4e8ea9b5be9cda02a6d1e7251a68ab95887be9a2bf055e67ed03703d1ff81a17` (unchanged) | `git cat-file blob $C5:deploy/server-cluster.mjs \| sha256sum` |
| `TREE_APP` | `a8c3623f…` (unchanged: OLD = TESTED) | as section 2 |
| `LOCK_SHA` | `984b44221f8f72560c7b58f1f8642427cc6ece03d30623a7e2e45d1df23d8e86` (unchanged; `package-lock.json` blob `53b7f105` at `a21eeb05` and `$C5`) | `git cat-file blob $C5:package-lock.json \| sha256sum` |

Section 2a's seven bound-tool sha256 values are **unchanged at `24a21815`** (each re-derived 8 Dec with `git cat-file blob $C5:<path> \| sha256sum`
and found once in `r1-p5-accept.sh`); only `R1_TOOLS_REV` moved to `24a21815` in `r1-p5-accept.sh` and `r1-rollback.sh`. The same blobs at
`a21eeb05` and `$C5`: `deploy/release.mjs` `7b192a9a`, `deploy/post-install-check.sh` `07f70e19`, `tools/maintenance/revalidate-season.ts`
`be7d78ad`, `src/lib/acquisition/season-revalidation.ts` `dd646857`, `deploy/server-cluster.mjs` `c365d465`, `tools/db/migrate.ts` `279ea2a6`,
`tools/db/migration-safety.ts` `f08e0530`, `tools/maintenance/backup.sh` `82eea6df`. The migration 119 state (`r1-m119-migrate.sh` and P4, one
identical block): the 118 state is ledger 118 with head `118_fixtures_unconfirmed_participants.sql`, no 119 row, `app_readable_tables` 55 without
the two tables, `afldb_app` without `SELECT` on either; the 119 state is ledger 119 with the 119 checksum = `M119_SHA`, 57 with both, `SELECT`
on both (observed on the restored 7 Dec production dump before and after the runner, evidence/repin-cand5-20261208/README.md).

## 3. Owner-path pins at REV `3ba4f3ea` (dated packet, 2 Dec)

**CAND5 (8 Dec):** `P_ACCEPT`, `P_PHASE4`, `P_BACKUP` and `P_OWNERCHECKS` are byte-identical at `3ba4f3ea`, `24a21815`, `9b4931dd` and the
CAND5 re-pin `SREV4` `95cb6bb4` (re-checked 8 Dec; the review-fix `SREV4` `0da4fe66` changes only `scripts/r1-m119-migrate.sh`, its manifest and one harness, so these four are identical there too). The verify packet is NOT touched by this re-pin: at `24a21815` and after, its manifests hash to
`P_VERIFY` `f0b2da80…` and `P_BUNDLE` `a3682630…` (the 4 Dec qualify-before-sitting form, RUNBOOK §5 item 2), which is what
`OWNER-PROCEDURE.md` names; the table below is the 2 Dec dated state.

Class I (byte-identical at the old REV `b83a7130`, CAND, BASE and the dated `REV`): `P_ACCEPT`, `P_PHASE4`, `P_BACKUP`, `P_OWNERCHECKS`. Re-pinned
by the re-dated verify packet (RUNBOOK §5 item 2): `P_VERIFY` and `P_BUNDLE`, derived with `git show 3ba4f3ea:<path> | sha256sum` and
checked by the F-005 acceptance checks (evidence README, "Dated packet"). Superseded, never to be used: `REV` `b83a71307e53f82ba92d1d113ea10cfb1c84df9d`,
`P_VERIFY` `60650b37cd07427d0850003cf3db6577ef9a771f9ea3f2dcda2b8ece0ab8dd5f`, `P_BUNDLE` `059f2ad445825757873d77b8329fd6be668d2da6bf5e816d599b55b396f20cba` (they accept only 24–29 Nov).

| Pin | sha256 of the manifest | Path |
|---|---|---|
| `P_ACCEPT` | `9e57adfef973b4dc7eca8fa8e2c8f995e23b215f4fa0843eca4e01a9e28eebc5` (checker blob `44394298`) | `review-fixes-r9-20261128/accept/SHA256SUMS` |
| `P_VERIFY` | `1064e0166e3abc38f952ee37449b8ba04c47665984d789a93f0b68fa3b0d5be7` (re-dated 2 Dec) | `review-fixes-r7-20261128/verify/SHA256SUMS` |
| `P_BUNDLE` | `4f80528ebd6087b18ab4f29f47a40b8d8c6776a4b27f82015ea09f35b9b5c820` (re-dated 2 Dec; = the wrapper's `BUNDLE_SHA`) | `review-fixes-r7-20261128/verify/bundle/SHA256SUMS` |
| `P_PHASE4` | `d08e6ab0e5a3c0129ac9d73acbbbfe3a6b652f77445aaafba7d104f6cc272f80` | `review-fixes-r10-20261128/phase4/SHA256SUMS` |
| `P_BACKUP` | `e3a68821c6f97ec7a5775cbf845b4018198556f44d29e89ceb6ff0c4e2672e7d` | `review-fixes-r7-20261128/backup/SHA256SUMS` |
| `P_OWNERCHECKS` | `70d05b10b4b1898e978550e113c9fefa06dd873c585e7d3445bf73b0fb8b648f` | `review-fixes-r8-20261128/owner-checks/SHA256SUMS` |
| historical successor manifest | `55944fa3b2b460059767543500b48edac586da8c033045137c0a6fc3af5ee383` (17822b29 scripts; superseded for future use) | `review-fixes-r12-20261129/successor/SHA256SUMS` |

## 4. Date/window and live-state dependencies (classes W and L)

| Where | What | Disposition |
|---|---|---|
| `scripts/r1-p1-precheck.sh`, `r1-p2-ff.sh`, `r1-p3-build.sh`, `r1-rawhead.sh`, `r1-m119-migrate.sh` `SITTING_DATE` | the sitting date | `'PENDING'` (CAND5 re-pin, 8 Dec; was `'2026-12-02'` in the dated revision); STOP before any lease, node call or checkout change (RUNBOOK §2) |
| `scripts/r1-p4-gate-promote.sh` `CUTOFF_LOCAL`, `RESTART_BY_LOCAL` | sitting cutoff and restart deadline (at most 30 min apart) | `'PENDING'` and `'PENDING'` (CAND5 re-pin; were `'2026-12-02 22:00'` and `'2026-12-02 22:05'`; RUNBOOK §2) |
| `scripts/r1-p3-build.sh` `TC_EVIDENCE` | the type-check evidence | names CAND `24a21815`, the 8 Dec DEV run `2026-12-08T03:14Z` and `successor-repin-20261208/cand5-check.out` (was `a21eeb05`, run 11) |
| `verify/bundle/g0-core.sh`:18, `verify/afldb-verify-call.sh`:91, :378 | G0 accepts 2026-12-02 and 2026-12-03; fixed AEDT offset (both +11:00, DEV zoneinfo) | re-dated in place 2 Dec (RUNBOOK §5.2); Astra's review and the owner's reinstall pending |
| `verify/bundle/a2-core.sh`:174, `r6-pre-verify.sh` | R6 A-2 on 2026-11-25 | R6 NO-GO |
| `review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` | qualified off-host endpoint | absent = fail closed (RUNBOOK §5.3) |
| OP §A `ws-gate-g0` `G0DATE=` | the gate date | owner input on the day |
| P1/P2/P4/P5/rollback `CUR`, `PREV`, start HEAD | `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, `c8d4202a4cb3-…`, HEAD ∈ {7d92042f, 17822b29, CAND} on `main`, clean | L: as recorded 24 Nov; P1 re-checks (F-012: no further live pin can be taken without production) |
| `ws-accept` authority | `main` = `afldb-gate-reviewed` = `CK` | L: owner moves the tag after any merge |

## 5. The new packet's own pins

**Tested commit, 26 Dec 2026 (cycle c1226):** `40423c0158ff07724b4137e9dfc5c61bf131c45c` (RUNBOOK §4c limits; `reboot-check-test.sh` and `rehearse-d4.sh`). `SREV4`, the manifest and every pin below are unchanged. Results: [REHEARSALS](../cycle-20261226/351/REHEARSALS.md).

**Tested commit, 27 Dec 2026 (cycle c1227):** `cb4b74038612663b8381bb18f95894c18f19ef5b` (one sentence in RUNBOOK §4c). `SREV4`, the manifest and every pin below are unchanged. Results: [REHEARSALS](../cycle-20261227/351/REHEARSALS.md).

**Tested commit, 28 Dec 2026 (cycle c1228):** `e7de7cfd397b89ee3a280f394fd4df4841ef77e4` (one harness file, `d4p4-scen.sh`). `SREV4`, the manifest and every pin below are unchanged. `SUP_NEW` stays: it is the supervisor of CAND-M itself, not of `main`. Results: [REHEARSALS](../cycle-20261228/351/REHEARSALS.md).

**C8 r13 (2 Jan 2027, this revision; PROPOSAL, unmerged, no approval; UNDATED; answers to part 6 of the external review):** `SREV4` = `af36a720f94af68343f776b040023948710c4457` and the `scripts/SHA256SUMS` digest `44bc4679ed5dcd3e26aa9aa6cc2f53ef269c0e3ed0dfb8a7f7f89dfc1e02e628` (16 members, 17 entries). Changed: `r1-writer-guard.sh`. The verification bundle is unchanged, so `REV` in the owner procedure stays.

**C8 r12 (1 Jan 2027, superseded by C8 r13; PROPOSAL, unmerged, no approval; UNDATED; answers to part 5 of the external review):** `SREV4` = `ced657014b98c963dbdd5fac35d33c511ca85f9a` and the `scripts/SHA256SUMS` digest `5cb72dbbde7864b5571b6ab437a693d173f2d26eb22b91a9cfd29e211e8faf27` (16 members, 17 entries). Changed: `r1-rollback.sh`, `r1-writer-guard.sh`. The verification bundle is unchanged, so `REV` in the owner procedure stays.

**C8 r11 (1 Jan 2027, superseded by C8 r12; PROPOSAL, unmerged, no approval; UNDATED; answers to part 4 of the external review):** `SREV4` = `3c8d2fd1f11cadca4a787c11f4717cf945ae8e69` and the `scripts/SHA256SUMS` digest `6aa47ad4c51c61c0be4e2fb07496e5ec4834576396a451f02d94a59804fbeea5` (16 members, 17 entries). Changed: `r1-rollback.sh`, `r1-writer-guard.sh`, `r1-next-morning.sh`. The verification bundle is unchanged, so `REV` in the owner procedure stays.

**C8 r10 (31 Dec 2026, superseded by C8 r11; PROPOSAL, unmerged, no approval; UNDATED; answers to part 3 of the external review):** `SREV4` = `e22ab23a22271c5f5aa77b7efa175f57e68f60c3` and the `scripts/SHA256SUMS` digest `ce817782bf248218a571a8d8c493c607862388c72e6fd752e3606eb77fb8ba59` (16 members, 17 entries). Changed: `r1-rollback.sh`, `r1-writer-guard.sh`, `r1-next-morning.sh`. The verification bundle is unchanged, so `REV` in the owner procedure stays.

**C8 r9 (31 Dec 2026, superseded by C8 r10; PROPOSAL, unmerged, no approval; UNDATED; answers to part 2 of the external review):** `SREV4` = `e8ca2ffbe902f9483216c92ee69874948bf8906c` and the `scripts/SHA256SUMS` digest `aba223f675eb9d5779099bdd31a16e339a86f8f1f392701404ddefc408c04b2d` (16 members, 17 entries). Changed: `r1-writer-guard.sh`, `r1-rollback.sh`, `r1-p4-gate-promote.sh`, `r1-m119-migrate.sh`, `r1-next-morning.sh`. The verification bundle is unchanged, so `REV` in the owner procedure stays.

**C8 r8 (30 Dec 2026, superseded by C8 r9; PROPOSAL, unmerged, no approval; UNDATED; review finding A11):** `SREV4` = `7245b1bc5cc0cd7dda0ccb105919fd78fcc0dc79` and the `scripts/SHA256SUMS` digest `f6dc1736d3b917a3d81c71341a189fbe68c23afde7c50d452bb211f99111b417` (16 members, 17 entries). Changed: `r1-writer-guard.sh` (the clear checks rows 10, 12, 13 and 15 on the host again; the evidence refuses contradictions and reads each run's own start time) and `r1-rawhead.sh` (prints which release and start it looked at). The verification bundle is unchanged byte for byte. `REV` in the owner procedure moves to `d9849d293157`, because the commits named below for C8 r5 to r7 (`06fcb8f0`, `19d62434`, `0fc12741`) were local and are not published; that commit holds their files.

**C8 r7 (30 Dec 2026, superseded by C8 r8; PROPOSAL, unmerged, no approval; UNDATED; review finding A11):** `SREV4` = `0fc12741f7556f5d6dbb166b546184d968211c50` and the `scripts/SHA256SUMS` digest `07099aba9d6db73dce4778bcd2ed7e1073741d9b578ba6b566d13d3cc11ae88c` (16 members, 17 entries). New: `r1-writer-guard.sh`. Changed: `r1-m119-migrate.sh`, `r1-p4-gate-promote.sh`, `r1-rollback.sh`. The verification bundle is unchanged, so `REV` in the owner procedure stays.

**C8 r6 (30 Dec 2026, superseded by C8 r7; PROPOSAL, unmerged, no approval; UNDATED):** `SREV4` = `19d62434fe784c29c4d25afcf053e89af69f4c12` and the `scripts/SHA256SUMS` digest `c89009b575feac8bef20cf680056b6dea29700bbcef6c30307d83a43e302edad` (15 members, 16 entries). Five members changed: `r1-rollback.sh`, `r1-m119-migrate.sh`, `r1-reboot-check.sh`, `r1-ready.sh`, `r1-next-morning.sh`. The verification bundle is unchanged, so `REV` in the owner procedure stays.

**C8 r5 (30 Dec 2026, superseded by C8 r6; PROPOSAL, unmerged, no approval; UNDATED):** `SREV4` = `06fcb8f0a419e18ed3d903a4e0c32a64cb906439` and the `scripts/SHA256SUMS` digest `132ceea6ad7c5a936d7d4bcac85818568c69564a196c044982c4f750d538f868` (15 members, 16 entries). Five members change against C8 r4: `r1-ready.sh`, `r1-next-morning.sh`, `r1-reboot-check.sh`, `r1-p5-accept.sh`, `r1-rollback.sh`. Of the owner-path pins, `REV` = the same commit, `P_VERIFY` = `77e5aa12e242f22b8dd6a02856656e0ba473f0c5fe13f61dcdaa9de440d39d3e` (was `f0b2da80…`) and `P_ACCEPT` = `2eba6ac692cf807ff2289ed654c05d51e72694fcc87d3e408a883d700d928b82` (was `9e57adfe…`) change; `P_BUNDLE`, `P_PHASE4`, `P_BACKUP` and `P_OWNERCHECKS` do not. Class C pins (section 2c) do not change. [C8-r5.diff](../cycle-20261230c/351/C8-r5.diff).

**C8 r4 (superseded by C8 r5 above, never used; 24 Dec 2026; precondition B22; internal review rev-351; UNDATED):** `SREV4` = `f60ee471d1fabd71cad41a65f4c558b7566b8de3` and the `scripts/SHA256SUMS` digest `f47ad693fcbeebf9f1721109740474be205d520fe3b318dfe37c28ea486fe3be` (15 members, 16 entries). Only `r1-reboot-check.sh` changes against C8 r3; the other fourteen are byte-identical to C8 r2. [C8-r4.diff](../cycle-20261224b/351/C8-r4.diff) = `git diff b924365b f60ee471 -- scripts/`. Every other pin is unchanged.

**C8 r3 (superseded by C8 r4 above, never used; 24 Dec 2026; precondition B22):** `SREV4` = `ee9aa209c6e84650cae541267fd7e7c107b26ce4`, manifest `0eacb74a434fc43cb966f7b825b0fa1df32390927f19e3df082a61d21a6ddf03`: a failed read could pass and a cron reboot was not a STOP. Supersedes C8 r2 `b924365b…` / `004d0814…`, which stays intact.

**C8 r2 (superseded by C8 r3 and r4 above; 24 Dec 2026; review RR M-1, L-1, L-3; owner decision OD-R1, remediation and qualification only; UNDATED):** `SREV4` = `b924365b74e92c3d3907be04c87581b750e22299` and the `scripts/SHA256SUMS` digest `004d081482deb3029f070f9294a934dec598cee0547c64feb3021a9520753adb` (14 members, 15 entries). One member differs from C8 r1: `r1-m119-migrate.sh` `407a7bf9…` → `febcfd0e293463d5d878d8198c7d9f8a3479ff344a11ab23263f275c81cd299f` (the bracket's EXIT trap survives a dead session; the bracket is marked open before its transaction; one row 5a at a time). [C8.diff](../cycle-20261224/351/C8.diff) = `git diff bb6bcb24 b924365b -- scripts/`; [C8-r2.diff](../cycle-20261224/351/C8-r2.diff) = `git diff 659f92e3 b924365b -- scripts/`. The excluded-migration pins below and every other pin are unchanged. Supersedes C8 r1 `659f92e3…` / `5fac1590…`, which stays intact.

**C8 r1 (superseded by C8 r2 above):** `SREV4` = `659f92e3371eae2316517a09753122a08d0ca65e` and the `scripts/SHA256SUMS` digest `5fac15907c886d2dbfd47b0ed374b7e5d82e3e32dc0ad3b36f98971c266b267e` (14 members, 15 entries; two members change, `r1-m119-migrate.sh` `407a7bf9…` and `r1-ready.sh` `7db2265a…`; [C8.diff](../cycle-20261224/351/C8.diff) = `git diff bb6bcb24 659f92e3 -- scripts/`). New pins inside those bytes: the excluded migration `120_data_issue_adjudications.sql`, blob `db11d48da3a8aecf12cda86f2fc5fe796e320131`, sha256 `8b28942ea99337c9a753de7f8bf551ef4dd8ce39779619b8129fb207021b4ccf` (re-derived 24 Dec from Git objects at `4930000b`: `git rev-parse 4930000b:src/db/migrations/120_data_issue_adjudications.sql`; `git cat-file blob … | sha256sum`). `P_VERIFY`, `P_BUNDLE`, `REV` and the other owner-path pins are unchanged (the verify packet is not touched). Supersedes `bb6bcb24…` / `f8a32c8b…` below, which stay intact in their commits.

**CAND-M re-pin (22 Dec 2026):** `SREV4` = `bb6bcb24807651aef1110429f5283f6c87b593a4` and the `scripts/SHA256SUMS` digest `f8a32c8b741904637df9d97d6716adeecc571c3ab0ccbc4b6709360f87bd2f36` (14 members, 15 entries; [REPIN.diff](evidence/repin-candm-20261222/REPIN.diff) = `git diff 0da4fe66 bb6bcb24 -- scripts/`). Supersedes the review-fix `0da4fe66…` / `64592b33…` below.

**Review fixes (8 Dec, later):** `SREV4` = `0da4fe661c6d6700753ddcb97b0d1dac35ec1589` and the `scripts/SHA256SUMS` digest `64592b3393afb5a49d548457eb79c674f474104013ea5c56ce2a03134dc1a199` (14 members, 15 entries). Against the re-pin below, one member differs: `r1-m119-migrate.sh` (`512c4080…` → `affbd55a7969f3fcb708cb2d41f71ea0a33658cc760f3ea438802d41462eab73`; findings B-01 and B-02 of the independent review, [review-fixes-20261208](../review-fixes-20261208/README.md)). The other thirteen member hashes, CAND `24a21815` and every class C pin of §2b are unchanged. Superseded: the re-pin pair below.

**CAND5 re-pin (8 Dec):** `SREV4` = `95cb6bb4980220eac8acb96ddd3c1df6d6e04a6e` and the `scripts/SHA256SUMS` digest `71bac8c48c6d13ae8cef99ac7f67800e01e1f35cac3644d057f5b5ccb6d74392`
(14 members, 15 entries; [REPIN.diff](evidence/repin-cand5-20261208/REPIN.diff) shows every member against the dated `3ba4f3ea`). Superseded:
the dated `3ba4f3ea…` / `3549d933…` below (13 members), which named CAND `a21eeb05` and 2 Dec.

`SREV4` = `3ba4f3eac1373cfbc518ba3af644bb8da317d19f` and the `scripts/SHA256SUMS` digest `3549d9331ee3b88c3e51cc3d7acbff0af0bbc8f8bada455c89f1f564cad43b6c`
(13 members, 14 entries; the dated packet, 2 Dec: the six literals and the role comments, [DATED.diff](DATED.diff)) are in RUNBOOK §0; each member's sha256 is
in `scripts/SHA256SUMS`. Superseded: `1ccc333f…` / `834afaa9…` (Astra r1 parser round after the review of `576b0ba2`: row 0 validates the whole approval file as a regular plain-ASCII file, with the fixes from the independent review of `e284bb78`; only `r1-ready.sh` changed) are in RUNBOOK §0; each member's sha256 is in `scripts/SHA256SUMS`.
Superseded: `52ebcced…` / `6f36ea6a…` (2 Dec, the first form of the parser round, tested at `e284bb78`), `b95e0940…` / `88a0eace…` (2 Dec, Astra r1 with the fixes from the independent review of `ad281598`; head `576b0ba2`), `5a52f7cd…` / `02654dfd…` (2 Dec, Astra r1 before its independent review), `59a39c20…` / `9613bd23…` (2 Dec, re-pin r2), `13c176a0…` / `076612e5…` (2 Dec, first D4-amended pin) and the 1 Dec `f83c19cc…` / `fe9431c5…` (11 members).
The approval's verify-packet field is not pinned here: row 0 requires it to equal both the sha256 of `review-fixes-r7-20261128/verify/SHA256SUMS`
and the one `P_VERIFY=` value in `review-fixes-r8-20261128/OWNER-PROCEDURE.md`, both at the owner's clone HEAD (after the dated packet `1064e016…` above,
which accepts only 2026-12-02 and 2026-12-03; any later re-dating changes both, RUNBOOK §5 item 2). `DATED.diff` shows every member at the dated `SREV4`
against `1ccc333f` and the verify packet against `b83a7130`; `AMENDED.diff` shows every member at the Astra r1 `SREV4` against the 1 Dec one.
`PREDECESSOR.diff` shows each member against its predecessor at CAND (`review-fixes-r12-20261129/successor/` for P2–P5,
`release-17822b29-20261124/scripts/` for the rest).
