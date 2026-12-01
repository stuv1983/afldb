# Traced operator commands and re-derived pins for the D4 successor packet (1 Dec 2026)

Every value below was derived with read-only Git from Git objects (`git rev-parse <rev>:<path>` for the blob id,
`git show <rev>:<path> | sha256sum` for the bytes), never from a working tree. The same commands reproduce the old 17822b29 pins
exactly (`DELTA` `a5a86e97…`, `DELTA_EXEC` `519f54c5…`, `TREE_APP` `a8c3623f…`), which validates the method.

Roles: **CAND** `18a018d6c0862f4bf4c24e3f352ece3607bfff65` (the release candidate); **BASE** `dbbfc524f1c6436d58d902229042a0b72a977972`
(`main` and the peeled `afldb-gate-reviewed`, 1 Dec; PREP); **OLD** `17822b29e6de2b6248cd7ada4221800fd81e0003` (stale candidate);
**SERVE** `7d92042fd11010eaa20966e2f49ae7a93e286568` (serving, rollback target); **TESTED** `6953898083f184e9624996dc97b74884e5262250`
(Astra's reviewed application); **REV** `b83a71307e53f82ba92d1d113ea10cfb1c84df9d` (installed-bundle revision); **SREV4** = the tested
commit of this directory's `scripts/` (RUNBOOK §0).

Pin classes: **C** candidate-dependent (re-derived here); **W** date/window (PENDING owner input); **L** live production state
(cannot be verified without production; checked by P1/P2 on the day); **I** invariant (byte-identical at REV, CAND and BASE).

## 1. Commands the operator actually runs, and what each selects

| # | Session | Command (as printed) | Selects | Class |
|---|---|---|---|---|
| 1 | WS | OP §A `ws-vars` | pin table `REV`, `P_*` (OP:95-101) | I |
| 2 | WS | OP §A `ws-kh` | `PROD_ADDR`, `PROD_FP` (owner inputs), `$KH` | L |
| 3 | WS | OP §A `ws-stage`, `ws-send` | `git archive REV` of `$R7/backup`, `$R7/verify`, `$R8/owner-checks`, `$R10/phase4`, `tools/maintenance/backup.sh` | I |
| 4 | ADM-ROOT | OP §A `adm-vars`, `adm-stage`, `adm-backup-stage`, `adm-verify-stage`, `ws-sendkey` | the staged bytes vs the pin table | I |
| 5 | WS | OP §A `ws-v7` with `PINREV=<qualification pin commit>` | `git archive PINREV` of `$R7/verify` and `$R9/offhost` (QUALIFIED-ENDPOINT: **absent**) | I + **W** (endpoint PENDING) |
| 6 | WS | OP §A `ws-4.6`, `ws-gate-g0` with `G0DATE=<date>` | `$V7/afldb-verify-call.sh g0 <date>` → installed `g0-core.sh` (accepts 2026-11-24..29 only, :18; wrapper :378, `AEDT` :91) | **W** (expired) |
| 7 | WS | OP §A `ws-accept` | `$CK/$R9/accept/afldb-gate-accept.sh` (D2 limits :163-166); authority: `main` = tag = `CK` | I + L (authority) |
| 8 | ADM-ROOT | OP §A `adm-hold`, later `adm-use-restart` | `$P4/afldb-phase4.sh` (`P_PHASE4`) | I |
| 9 | WS | RUNBOOK §0 `SREV4` block | `git archive SREV4 SD4`, manifest pin, 12 entries | C (new) |
| 10–21 | arm via `$S` / WS | RUNBOOK §4 rows P1, rawhead, P2, P3, P3b, P4, P5, rawhead, P6, S9, browser, rollback | `"$SUCC4/<script>"`; on the host P2–P5 run `deploy/release.mjs` and checkout tools **of CAND** after P2 | C, W (P4), L |
| — | arm | inside P3/P4: `node deploy/release.mjs build/host-gate/promote` from the checkout (= CAND after P2) | CAND `deploy/release.mjs` blob `7b192a9a` | C |
| — | arm | inside P5/rollback: `tools/maintenance/revalidate-season.ts`, `deploy/post-install-check.sh` from the checkout | CAND blobs (§2) | C |

## 2. Candidate-dependent pins at CAND (class C)

| Path | OLD blob / sha256 | CAND blob / sha256 |
|---|---|---|
| `deploy/release.mjs` | `a0c82aa2cd8b6aacb0a194cfeceb98e5ce7178ed` / `a6b9ecca4df71914fdda4307a6c5d07a7ed867f68871605342076a588a7cdbf0` | `7b192a9a362ffe0be467567d7e0b86bffc88f891` / `9b810a012cc6d5917941f518e7fba2eb4b2471813f2a6b1a81419e2912840182` |
| `tests/deploy-release.test.ts` | `0291e59a…` / `41885321…` | `e3b52ced246c0f891da7368dbd6855d2c498b7ed` / `6e0ff8df8aacc6616143ff2d91d2152cb03a8c1f9cdb2d654c0874bb77966525` |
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
| `DELTA` | `cd6b45a2969d9e3c2cb2414596c1caf13928e5ca632961c0613206dde9586a53` (2460 paths) | `git -c core.quotepath=true diff --raw --no-abbrev --no-renames SERVE CAND`, `printf '%s\n' \| sha256sum` |
| `DELTA_EXEC` | `8baefef40801008b11e0c97253cb3e7f2b2fdcb5fe3ca8f55871224837e77756` (40 lines) | the same, `awk -F'\t' -v r="$REC" '$2 !~ r'` |
| `D4_DELTA` | `fa15ea41db94c52a0ae0668f25f98562463223ba20f9e8b21f3581138774747d` (6 lines) | `diff --raw … OLD CAND`, non-records |
| `TREE_APP` | `a8c3623f918ec01b913520329aa952d7e7d2b6409784ec6ed821c03af8c2ab7c` (OLD = TESTED) | `git ls-tree -r <rev>`, minus REC and `tests/python/` |
| `TREE_APP_D4` | `70807dd4a656c0d0c23fdb279a9e18474c4b07864d5289217eb7cd25bb63663d` (CAND = TESTED) | the same, minus the six |
| Ancestry | TESTED ⊂ OLD ⊂ CAND ⊂ BASE; SERVE ⊂ OLD | `git merge-base --is-ancestor` |
| Migrations, packages, Next config, unit, drop-in | no change SERVE..CAND | `git diff --name-only SERVE CAND -- …` (0 paths) |

## 3. Invariant pins (class I): byte-identical at REV `b83a7130`, CAND and BASE

| Pin | sha256 of the manifest | Path |
|---|---|---|
| `P_ACCEPT` | `9e57adfef973b4dc7eca8fa8e2c8f995e23b215f4fa0843eca4e01a9e28eebc5` (checker blob `44394298`) | `review-fixes-r9-20261128/accept/SHA256SUMS` |
| `P_VERIFY` | `60650b37cd07427d0850003cf3db6577ef9a771f9ea3f2dcda2b8ece0ab8dd5f` | `review-fixes-r7-20261128/verify/SHA256SUMS` |
| `P_BUNDLE` | `059f2ad445825757873d77b8329fd6be668d2da6bf5e816d599b55b396f20cba` | `review-fixes-r7-20261128/verify/bundle/SHA256SUMS` |
| `P_PHASE4` | `d08e6ab0e5a3c0129ac9d73acbbbfe3a6b652f77445aaafba7d104f6cc272f80` | `review-fixes-r10-20261128/phase4/SHA256SUMS` |
| `P_BACKUP` | `e3a68821c6f97ec7a5775cbf845b4018198556f44d29e89ceb6ff0c4e2672e7d` | `review-fixes-r7-20261128/backup/SHA256SUMS` |
| `P_OWNERCHECKS` | `70d05b10b4b1898e978550e113c9fefa06dd873c585e7d3445bf73b0fb8b648f` | `review-fixes-r8-20261128/owner-checks/SHA256SUMS` |
| historical successor manifest | `55944fa3b2b460059767543500b48edac586da8c033045137c0a6fc3af5ee383` (17822b29 scripts; superseded for future use) | `review-fixes-r12-20261129/successor/SHA256SUMS` |

## 4. Date/window and live-state dependencies (classes W and L)

| Where | What | Disposition |
|---|---|---|
| `scripts/r1-p4-gate-promote.sh` `CUTOFF_LOCAL`, `RESTART_BY_LOCAL` | sitting cutoff and restart deadline | `PENDING` literals; STOP (RUNBOOK §2) |
| `verify/bundle/g0-core.sh`:18, `verify/afldb-verify-call.sh`:91, :378 | G0 accepts 2026-11-24..29; fixed AEDT offset | expired; needs a re-dated verify packet (RUNBOOK §5.2) |
| `verify/bundle/a2-core.sh`:174, `r6-pre-verify.sh` | R6 A-2 on 2026-11-25 | R6 NO-GO |
| `review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` | qualified off-host endpoint | absent = fail closed (RUNBOOK §5.3) |
| OP §A `ws-gate-g0` `G0DATE=` | the gate date | owner input on the day |
| P1/P2/P4/P5/rollback `CUR`, `PREV`, start HEAD | `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`, `c8d4202a4cb3-…`, HEAD ∈ {7d92042f, 17822b29, CAND} | L: as recorded 24 Nov; P1 re-checks |
| `ws-accept` authority | `main` = `afldb-gate-reviewed` = `CK` | L: owner moves the tag after any merge |

## 5. The new packet's own pins

`SREV4` and the `scripts/SHA256SUMS` digest are in RUNBOOK §0 at the pin commit; each member's sha256 is in `scripts/SHA256SUMS`.
`PREDECESSOR.diff` shows each member against its predecessor at CAND (`review-fixes-r12-20261129/successor/` for P2–P5,
`release-17822b29-20261124/scripts/` for the rest).
