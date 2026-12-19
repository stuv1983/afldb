<!-- DOC: ISSUE-388 P6 cleanup inventory (DEV host and workstation), proposal only, 19 Dec 2026 -->
<!-- UPDATED: 2026-12-19 -->
# ISSUE-388 P6 cleanup inventory (19 December 2026)

**Inventory only. Nothing has been deleted, moved or changed.** Read-only listing of the DEV host (`streamanator`, 10.0.40.100) at
about 01:40Z on 19 Dec and of this workstation. Every removal needs separate owner approval.

## Current state that cleanup must not touch

- DEV service: `afldb.service` on 127.0.0.1:3100 (pid 305032) runs `/home/arm/afldb-releases/current` →
  `releases/8cac2953a4a6-lGt3nUklaZtsbW2xsln5s` (Classic). `previous` → `releases/3208d9297130-xT7plZUB6SQmhSgDQYl_E` (the rollback
  target). Live checkout `/home/arm/projects/afldb` on `dev-v2-main` at `8cac2953`.
- **No process, listener, browser or test runner references any ISSUE-388 workspace** (only :3100 listens; no chromium or
  playwright process; no isolated PostgreSQL running).
- Admin 21: disabled, 0 sessions (census 01:22:25Z). Not a cleanup item: the owner's P6 decision 2 forbids deleting it in P6.
- Tagged search rows: 0. Health rows 63-68: KEEP (owner, 17 Dec). Nothing to delete in the database.
- Disk: `/mnt/ssd` 482 GB used of 938 GB (55%); `/` 71%.

## A. DEV host workspaces (`/mnt/ssd`)

Every build and DEV workspace holds a 0600 copy of the live DEV `.env` (database credentials). The two DEV workspaces also hold a
stopped PostgreSQL data directory restored from a backup (a full `afldb_dev` copy, about 815 MB each). Removal should overwrite the
`.env` copies first, as the kit's `shred` does.

| # | Path | Size | Purpose | Status | Safe to remove? | Backup / copy of what matters | Dependencies | Recommended action |
|---|---|---|---|---|---|---|---|---|
| A1 | `/mnt/ssd/afldb-i388-p6-dev-20261218T2005Z` (+ `.log`) | 2.6 GB | C1 DEV deploy (18 Dec) and the signed-in preview window (19 Dec): checkout at `8cac2953`, `.env` copy, kit copy, `out/` originals, restore-check database, `extra/c1dev-sd-cue.cjs` | Idle | Not yet: the exit census (alternative criterion LA5) and any further DEV-cluster read uses its `co/.env` and kit | Evidence committed in `cfd27c9b` (`p6/results/c1dev-*`, `c1dev-sd-preview-20261219/`); the driver log `…T2005Z.log` (76 KB) is **not** in the repository | None outside itself | **Keep until the P6 exit census**, then copy the `.log` into the evidence folder and remove (shred `.env`) |
| A2 | `/mnt/ssd/afldb-i388-p6-dev-20261217T1610Z` (+ 5 logs) | 2.6 GB | E8 window on `3208d929` (18 Dec) | Idle, superseded by A1 | Yes | E8 evidence committed (`p6/results/e8-dev-20261218/`); the five logs (about 110 KB) are not in the repository | None | **Remove** (after copying the 5 logs into the evidence folder; shred `.env`) |
| A3 | `/mnt/ssd/afldb-i388-p6-base-20261216T2150Z` | 3.8 GB | Classic comparison base, `220a5859` (E1 base) | Idle, no server | Yes, once no further loopback comparison is needed | Results committed in earlier P6 records | E1 re-runs; LA2 if re-run | **Keep until the readiness and LA2 decisions**, then remove |
| A4 | `/mnt/ssd/afldb-i388-p6-cand-20261217T1340Z` | 6.1 GB | Final Classic candidate build, `11eabb7a` | Idle | As A3 | As A3 | As A3 | As A3 |
| A5 | `/mnt/ssd/afldb-i388-p6-fr-20261217T1340Z` | 6.1 GB | Final Footy Record build, `11eabb7a` | Idle | As A3 | As A3 | FR LA2 / E7 re-run if required | As A3 |
| A6 | `/mnt/ssd/afldb-i388-p6-ca-20261217T1340Z` | 6.4 GB | Final Club Archive build, `11eabb7a` | Idle | As A3 | As A3 | CA LA2 / E7 re-run if required | As A3 |
| A7 | `/mnt/ssd/afldb-i388-p6-sd-20261217T1340Z` | 6.7 GB | Stats Desk build before C1, `11eabb7a` (the "before" of C1) | Idle | Yes (superseded by A9) | C1 before/after results committed | None after C1 | **Remove** with A3-A6, or now |
| A8 | `/mnt/ssd/afldb-i388-p6-cand-20261218T0829Z` | 5.1 GB | Classic candidate at `a557e41b` (C1) | Idle | As A3 | C1 Classic comparison committed | As A3 | As A3 |
| A9 | `/mnt/ssd/afldb-i388-p6-sd-20261218T0829Z` | 6.9 GB | Stats Desk build at `a557e41b` (C1) | Idle | As A3 | As A3 | SD LA2 / E7 re-run if required | As A3 |
| A10 | `/mnt/ssd/afldb-i388-p6-vrpack-20261218T0623Z` | 68 MB | Stats Desk visual review pack captures (18 Dec) | Idle | Yes, after checking the local pack (D3) is complete | Pack on the workstation (gitignored, D3) | None | **Remove** after D3 is archived |
| A11 | `/mnt/ssd/afldb-i388-p6-kit` | 1.1 GB | Evidence kit used by every host run: tools, 13 Git bundles of P6 heads (`p6-0f22d085.bundle` … `c1-20261218T0829Z.bundle`; the ten heads named by SHA are ancestors of `origin/main`, checked 19 Dec; `p6-r3`, `p6-r10`, `p6-r11` not checked), run logs | Idle | Not yet | Tools are in the repository (`p6/tools/`); the logs are not | A1 and any further host check | **Keep until the P6 exit**, then remove |

Space recoverable by A2-A10: about 50 GB; by A1 and A11 at exit: about 3.7 GB more.

## B. DEV host backups (`/home/arm/backups`)

Each holds a full `afldb_dev` dump (including the auth tables): treat as sensitive.

| # | Path | Size | Purpose | Verified | Safe to remove? | Recommended action |
|---|---|---|---|---|---|---|
| B1 | `afldb-i388-p6-dev-20261218T201327Z` (13 files, `VERIFIED.txt`) | 38 MB | Verified backup taken before the C1 deploy: the database state for rolling back to `3208d929` | Yes (restore check, 13 hashes equal) | **No.** It is the newest verified DEV backup | **Keep** until a newer verified DEV backup exists |
| B2 | `afldb-i388-p6-dev-20261217T161136Z` (11 files) | 38 MB | Before the `3208d929` deploy | Yes (at the time) | Yes, superseded by B1 | Remove at P6 closure (owner: keep P5 and P6 backups until P6 closure) |
| B3 | `afldb-i388-p6-dev-20261217T042928Z` (11 files) | 38 MB | Before the `b5974982` deploy | Yes | As B2 | As B2 |
| B4 | `afldb-i388-p6-dev-20261216T101025Z` (11 files) | 38 MB | Before the `220a5859` deploy | Yes | As B2 | As B2 |
| B5 | `afldb-i388-p5-dev-20261214T073613Z` (12 files) | 38 MB | P5 deploy backup | Yes | As B2 | As B2 |

## C. DEV host releases and live checkout (owned by the release tool, not P6)

`/home/arm/afldb-releases/releases/` holds 11 releases (current `8cac2953`, previous `3208d929`, and nine older ones back to
`0878299f`); `builds/` holds 6 build directories. **Not proposed for P6 cleanup**: pruning belongs to the release tool's own
retention, as a separate decision. `current` and `previous` must never be removed. The live checkout's old local branches
(`admin/player-links-perf`, `codex/issue-155-admin-overhaul`, `fwab/next-16` and others) predate ISSUE-388 and are out of scope.

## D. Workstation

| # | Path | Purpose | Status | Safe to remove? | Dependencies | Recommended action |
|---|---|---|---|---|---|---|
| D1 | Worktree `D:\dev\afldb-issue-388`, branch `claude/issue-388-p6` (at `bb38b992`, merged as `cfd27c9b`) | P6 working tree | Clean apart from the five untracked `.codex/` files (exception PX-1: never touched) and the three uncommitted proposal documents of 19 Dec | **No**: holds D2-D3 (gitignored evidence) and the uncommitted proposals | D2, D3 | Keep until the P6 exit records are merged and D2-D3 are archived; then remove the worktree |
| D2 | Branch `origin/claude/issue-388-p6` | P6 branch on GitHub | Merged (PR #77) | After the last P6 records PR | None | Delete after the P6 exit PR |
| D3 | `reports/ui-evidence/*388*` in D1 (gitignored): 50 folders from `2026-12-08-issue388-p10` to `2026-12-19-issue388-p6-c1-dev`, about 13 GB (largest: `p6-s4v` 1.8 GB, `p4` 1.3 GB, `p6-s7` 842 MB) | Screenshots and contact sheets behind every phase's acceptance (P1.0-P6, incl. the 19 Dec signed-in preview frames and the 18 Dec visual review pack) | **Not in Git**: removing D1 would destroy it | **No** | ISSUE-388 audit trail | **Archive first** (a dated tar with SHA-256 to a durable location the owner names), then it can go with D1 |
| D4 | `.phaneslight/returns/issue388-p6-20261215/` in D1 (gitignored, 1.1 MB) | Agent briefs and returns, ownership ledger | **Not in Git** | No | Audit trail | Archive with D3 |
| D6 | `issues/open/AFLDB-ISSUE-388-evidence/` (tracked, 112 MB) | Committed evidence | In Git (`origin/main` `cfd27c9b`) | Not a cleanup item | — | Keep; moves to `issues/closed/` when ISSUE-388 closes (CLAUDE.md section 5) |
| D5 | `D:\dev\afldb-main` (local `main` at `033347cb`, stale) and 29 other worktrees | Other issues | Outside ISSUE-388 | Not assessed | — | **Out of scope** (listed only because `merge:ready` reads `afldb-main`) |

## E. Order proposed (each step its own approval)

1. Now (safe, nothing needed afterwards): A2 (after copying its logs), A7, A10 (after D3 is archived).
2. After the readiness assessment and the LA2 decision: A3-A6, A8, A9.
3. At the P6 exit (after the LA5 census): A1 (after copying its log), A11; B2-B5 (owner's "until P6 closure"); D3 archive, D1, D2.
4. Keep: B1 (until a newer verified backup), the release tree (C), admin 21 (not deleted in P6).
