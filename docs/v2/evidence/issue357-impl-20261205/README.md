# ISSUE-357 implementation evidence, 5 Dec 2026 (DEV only; nothing installed; the beta gate stays on)

Scope: the repository work of the owner-approved operating proposal P1–P11
(`docs/v2/evidence/open-issues-pass-20261205/ISSUE-357-OPERATING-PROPOSAL.md` §4, records PR #15) and its §5 item 2 timed
cleanup trial. No production contact. DEV contact was limited to a disposable workspace
`/home/arm/afldb-i357-trial-20261205` on streamanator (as `arm`, no sudo) and three trial user units named `i357-*`; the
running DEV app, its `.next` and its database were not touched. The workspace and units were removed afterwards.
Install steps for the owner: `INSTALL-KIT.md`.

## 1. P1–P11 to files

| Item | Where |
|---|---|
| P1 account `arm` | `deploy/afldb-isr-prune.service` `User=arm`/`Group=arm` |
| P2 running release, refuse if inactive | `deploy/afldb-isr-prune.sh` §1: `systemctl show afldb.service` ActiveState/MainPID, release = `/proc/<MainPID>/cwd`; exit 6 otherwise |
| P3 pinned copy + sha256 check every run | wrapper §2 (exit 5); default path `/home/arm/afldb-ops-prod/prune-not-found.sh`. **Pin changed**, see §3 |
| P4 oneshot, Nice, idle I/O, identifier, `flock -n`, timer | unit (`Type=oneshot`, `Nice=10`, `IOSchedulingClass=idle`, `SyslogIdentifier=afldb-isr-prune`); wrapper §3 (exit 75, `SuccessExitStatus=75`); `deploy/afldb-isr-prune.timer` |
| P5 `OnCalendar=*:07/15`, `Persistent=false`, 30-min gate | timer; wrapper passes `--min-age-minutes 30` |
| P6/P7 Phase A dry run / Phase B delete | unit ships `AFLDB_ISR_PRUNE_MODE=dry-run`; Phase B = drop-in `deploy/afldb-isr-prune.service.d/phase-b-delete.conf` |
| P8 last line only, prune's own exit status | wrapper §4–5: output captured to a file, status captured directly (no pipe), one journal line `mode= rc= elapsed_s= target= \| <last line>` |
| P9 read-only forced-command status, hourly :47 pull, R2 alarm | `deploy/afldb-disk-status.sh` (one `AFLDB_DISK_STATUS OK\|LOW …` line); `deploy/afldb-disk-check.sh` (streamanator, one SSH, `AFLDB_ALARM_CMD`) |
| P10 thresholds 20 GiB / 30,000 files / 2 GiB / failed / > 2 h | status script defaults (env-overridable); plus a stalled run (> 15 min active) |
| P11 rollback | `INSTALL-KIT.md` §6 |

Tests: `tests/prune-not-found.test.ts` (the proposal's named suite), 23 cases, 23 passed on DEV Linux (vitest 4.1.10, Node
22.23.2) with the final files.

## 2. Real entry points (trial user units; `raw/stage1-batched.log`, `raw/stage5.log`)

The shipped unit was run as a **user** unit with only `User=`/`Group=`, the workspace paths and the hardening block
changed (a user manager cannot apply the sandbox: first attempt `218/CAPABILITIES`, `raw/stage1-attempt1-218.log`). The
"web service" was a transient user unit `sleep infinity` started with `--working-directory=<fx>/current`.

| Check | Result |
|---|---|
| (b) promote before restart: `current` → r2 while the app runs in r1 | run targeted r1 (r1 eligible 3→0, r2 stays 3); after the app restart, r2 (3→0) |
| (a) prune exit 4 (unreadable `.meta`) | `systemctl start` rc 1, unit `Result=exit-code ExecMainStatus=4`, journal `rc=4 … STOP cannot read …` |
| (a) tampered pin / app inactive | `ExecMainStatus=5` / `6`, unit failed |
| (c) failed run → status → pull | `AFLDB_DISK_STATUS LOW … prune_result=exit-code/4 … reasons=prune-failed`, pull rc 1, alarm in the stub sink |
| (c) stalled run (wrapper blocked on a FIFO lock, still `activating`) | at real time OK `prune_result=running`; at now+16 min `LOW … reasons=prune-stalled>15min`, pull rc 1, alarm |
| (c) timeout (`TimeoutStartSec` trial drop-in 150 s) | `Result=timeout ExecMainStatus=15`, status `LOW … prune_result=timeout/15 … reasons=prune-failed` |
| recovery with the timer active | status OK, pull rc 0 (file cap raised to 100,000 for the 54,220 survivor files; with P10's 30,000 it reads `LOW reasons=files>30000`, as it should) |

The pull's `ssh` was a stub running the status script locally (a forced-command stand-in); no email was sent. Real
delivery is §5 item 5, at installation.

## 3. Timed cleanup trial (§5 item 2), streamanator, 24 cores, ext4 on LVM, warm page cache (no sudo to drop it)

Seed (`scripts/seed.py`): 138,000 eligible entries aged 2 h, each the 7 files of a real persisted 404/308
(`.html .meta .rsc` + three `.segments/*.segment.rsc` + `__PAGE__.segment.rsc`, ~50 KB, compact page metas) — players
95,000×404 + 10,000×308, clubs 10,000, venues 10,000, honour-teams 8,000, matches 2,000, seasons 1,500, brownlow 500 — plus
1,000 sitemap route entries with pretty-printed `"status": 404` metas. Survivors that must stay: 5,000 + 100 + 130 prebuilt
200s, 2,000 young 404s (< 30 min), 500 aged 404s under the unmanaged `awards/`, 20 sitemap `"status": 200`, 10
`"status":4040`. Total 1,015,220 files, 12 GB. Each pass ran through the real unit (`systemctl --user start`).

| Run | Script | Seeded eligible | Pass | Elapsed (wrapper / wall) | Exit | Removed | Remaining files | Re-run eligible |
|---|---|---|---|---|---|---|---|---|
| A0 | PR #11 `15a97b6a…` | 138,000 | dry run | 514 s / 514.4 s | 0 | 0 | 1,015,220 | — |
| T1 | PR #11 `15a97b6a…` | 138,000 | `--delete` | **1,139 s / 1,139.0 s** | 0 | 138,000 (11,516,000 KiB) | 54,220 | 0 (re-run 0 s, exit 0) |
| A1 | batched `04e0c6a0…` | 138,000 | dry run | 70 s / 72.6 s | 0 | 0 | 1,015,220 | — |
| T2 | batched `04e0c6a0…` | 138,000 | `--delete` | **136 s / 136.3 s** | 0 | 138,000 (11,516,000 KiB) | 54,220 | **0** (re-run 0 s, exit 0) |

After each `--delete`: an independent `find`+`grep` count of aged 404/307/308 metas = 0; survivors intact (7,010 player
metas = 5,000 + 2,000 + 10; clubs 100; seasons 130; sitemap 20; awards 500); 0 `.html` without a `.meta`.

**Verdict:** the PR #11 script FAILS the owner's threshold (1,139 s > 300 s; one `du` and three `rm` processes per entry).
The batched script PASSES: exit 0 in 136 s (45% of the 300 s threshold), immediate re-run 0 eligible. Output format and
totals are identical (same `disk_KiB`).

## 4. Deviation from the proposal

`tools/maintenance/prune-not-found.sh` is **changed** (the proposal said it would be unchanged and pinned `15a97b6a…`).
The listing phase and every refusal (exit 2/3/4) are as before; per-entry work is builtins only; sizing is one
`du --files0-from`; deletion runs in chunks of 500 entries (siblings, `.segments`, then `.meta` last); a path outside the
root now refuses before the first deletion. New sha256 `04e0c6a07e0aef2a8fd8c0098e07b458554da08bb47c88756e267de502d99fe2`,
pinned in the wrapper. The PR #11 review covered the old loop; the new deletion phase needs its own review before install.

## 5. Raw

`raw/stage1-attempt1-218.log` (sandbox refused under a user manager), `raw/stage1.log` (E1/E2, PR #11 script),
`raw/stage3-original-script.log` (E3 first attempt + A0/T1), `raw/stage5.log` (reseed, A1/T2, stall E3b),
`raw/stage1-batched.log` (E1/E2 with the final files). Scripts: `scripts/`. In stage 3's E3 the 20 s trial timeout fired
while the status script was still counting 1M files (~20 s), so it recorded the timeout, not the running state; stage 4
repeated it with a FIFO-blocked wrapper and a 150 s timeout.

## 6. Review fixes after Astra's review of `d2efbcf1` (5 Dec 2026; FAIL, 3 HIGH, 5 MED, 2 LOW on this PR)

**Status of these fixes (commit `d4c33509`):** the test file passes on DEV Linux, 30 of 30 (vitest 4.1.10, Node 22.23.2,
as `arm`), and the timed trial below passes. Not done: any run through a systemd unit, the unit sandbox, production.

| Run | Script | Seeded eligible | Pass | Elapsed (wrapper / wall) | Exit | Removed | Remaining files | Re-run eligible |
|---|---|---|---|---|---|---|---|---|
| A2 | held-directory `f4ebfb73…` | 138,000 | dry run | 52 s / 52.0 s | 0 | 0 | 1,015,220 | — |
| T3 | held-directory `f4ebfb73…` | 138,000 | `--delete` | **106 s / 106.2 s** | 0 | 138,000 (11,516,000 KiB) | 54,220 | **0** (re-run 0.27 s, exit 0) |

Same seed (`scripts/seed.py`: 1,015,220 files, 138,000 eligible, 7,760 survivors) and the same independent checks as §3:
eligible after = 0; survivors intact (player metas 7,010, clubs 100, seasons 130, sitemap 20, awards 500); 0 `.html`
without a `.meta`. Threshold 300 s: PASS. Driver `scripts/review-fix-trial.sh`, output `raw/review-fix-trial.log`.

**How this trial differs from §3, so the two times are not a like-for-like comparison:** it ran the real wrapper
directly with a file-backed `systemctl` stub and a real process as the "web service" (the test suite's arrangement), not
through a systemd user unit, so `Nice=10` and `IOSchedulingClass=idle` did not apply; the workspace was on `/mnt/ssd`
(ext4), not the home volume; and the tree had just been seeded (warm cache), as in §3. The trial's closing status line is
`LOW … reasons=files>30000` because the seed's 54,220 surviving files exceed the default threshold, as they did in §3.

| Finding | Change | Where |
|---|---|---|
| HIGH 1: a parent directory changed after the check could redirect deletion | Each prefix directory is opened once and held; the script enters it by descriptor, checks its physical path, and lists, sizes and deletes `./name` operands relative to it. No pathname through the prefix is resolved again. | `tools/maintenance/prune-not-found.sh`; test "a prefix swapped for a symlink after listing…" |
| HIGH 2: a retained Phase B drop-in made the first Phase A run destructive | The kit proves the effective mode before the first start on every install and reinstall; rollback and "back to Phase A" remove the drop-in. | `INSTALL-KIT.md` §3, §5, §6; unit and drop-in comments |
| HIGH 3: OK after skipped work; LOW after a successful run | The wrapper records each **completed** prune (`isr-prune.last`); the status script ages and grades that record and no longer uses the service start time or the timer trigger for it. | `deploy/afldb-isr-prune.sh`, `deploy/afldb-disk-status.sh` |
| MED 7: partial `find`/`du` accepted | A measurement is accepted only when `find`/`du` exited 0; otherwise `unknown`, which is LOW. | `deploy/afldb-disk-status.sh` |
| MED 8: hourly poll misses replaced failures; 15 min 59 s rounded to 15 | The wrapper records the last problem (`isr-prune.event`: failed, refused, terminated, interrupted, slow); the status is LOW for 75 min after it. The stall bound is compared in seconds. One alarm per sampling pull, not per event (limits in the status script header and kit §4). | same two scripts |
| MED 9: hashed one open, executed another | The wrapper copies the pinned script once to a private temp file, hashes the copy and executes the copy. | `deploy/afldb-isr-prune.sh` |
| MED 10: tests could not detect `.meta`-first or a failed delete chunk | New test fails a chunk's `.segments` removal and checks the chunk's `.meta` files remain, its siblings are gone, the exit is 123 and no `deleted:` line is printed. | `tests/prune-not-found.test.ts` |
| MED 11: P3 names different bytes | Not something this PR can settle. The kit now refuses installation until the owner accepts the hash in writing. **Owner decision required.** | `INSTALL-KIT.md` |
| LOW: `deleted:` lines printed only after all chunks; render window "milliseconds" | Header corrected to say what the script does; a failed chunk now prints a STOP line saying entries were removed and are not listed. | prune script header |

New prune script sha256 `f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb`, pinned in the wrapper and the
test. Behaviour changes a reviewer should check: deletion now runs per prefix (chunks of 500 within a prefix), a failed
chunk stops later prefixes, and the script needs Linux `/proc/self/fd`.

**Still required:** the owner's written acceptance of the P3 hash `f4ebfb73…` (finding 11) before any installation. The
unit sandbox and delivery of a real alarm email remain installation acceptance steps (`INSTALL-KIT.md` §3, §4).


## 7. Second review round: Astra's re-review of `cf460e92` (5 Dec 2026; FAIL, 2 HIGH, 3 MED, 1 LOW on this PR)

**Status of these changes (commit `ef3d2a01`): run on DEV Linux (streamanator, as `arm`, uid 1000, disposable workspace
`/mnt/ssd/afldb-i357-r2-20261205` holding a `git archive` of that commit; removed afterwards).** Vitest: 35 of 35
passed, exit 0, transcript `raw/rereview-vitest.log` (Node v22.23.2, Vitest 4.1.10, the command, the file hashes and
every case line; `node_modules` was a symlink to an existing DEV workspace's install). Timed trial repeated with the
changed wrapper and status script, driver `scripts/rereview-trial.sh`, output `raw/rereview-trial.log`: 138,000
eligible; dry run 51.22 s; `--delete` 105.93 s, exit 0, 11,516,000 KiB; re-run 0.27 s, 0 eligible; 54,220 files left;
survivor counts as in §6; closing status `LOW reasons=files>30000`, as expected for that seed. As in §6 the wrapper was
run directly with a stub `systemctl`, not through a systemd unit, on `/mnt/ssd` with a warm cache. Not done: any
systemd unit, the unit sandbox, production. `tools/maintenance/prune-not-found.sh` is **unchanged** (`f4ebfb73…540eb`
in both logs); the wrapper is now `f8fc2f1f…` and the status script `b6c50240…`.

| Finding | Disposition | Where |
|---|---|---|
| HIGH 1: deletion follows the validated directory object, not the pathname | **Stated, not changed, in the prune script.** The boundary is directory identity: see the paragraph in `INSTALL-KIT.md` before the file table, repeated in the wrapper header. A pathname-containment guarantee during deletion is not offered: re-checking the path before each chunk would narrow the window, not close it, and would change the P3 bytes. Added in the wrapper (not the pinned script): the serving tree is resolved once and refused (exit 6) unless its physical path lies inside the running release. **Owner decision, 5 Dec 2026 (verbatim): "accept the identity boundary".** No per-chunk re-check is added and the prune script bytes stay as they are. This is the boundary decision only; it is not the written acceptance of the P3 hash (MED 5), which stays open. | `INSTALL-KIT.md`; `deploy/afldb-isr-prune.sh` §1; test "refuses (6) a serving tree that a link takes outside…" |
| HIGH 2: reinstall and rollback can overlap a deleting run | The kit stops the timer **and** the service and requires proof that no prune process remains before any file is replaced (§2), again before the first start (§3), on the return from Phase B (§5) and in the rollback (§6). | `INSTALL-KIT.md` §2, §3, §5, §6 |
| MED 3: status OK after a refusal or an interruption | The status script itself now reports a start marker with no run in progress (`prune-interrupted`) and a state directory that is missing or not writable (`prune-state-unwritable`); neither waits for a later wrapper run. An event that cannot be written is said on the journal line. Residual, unchanged: a wrapper refusal on a state directory that is unwritable only inside the unit sandbox shows as the unit's failed result while it lasts; one alarm per sampling pull. | `deploy/afldb-disk-status.sh`, `deploy/afldb-isr-prune.sh`; three new tests |
| MED 4: the 30/30 Vitest result has no transcript | The 30/30 figure in §6 remains the author's report of a run whose output was not kept. The suite at `ef3d2a01` (35 cases, 5 added here) was run non-root on DEV and its full output is committed: 35 passed. | `raw/rereview-vitest.log`, `scripts/rereview-vitest.sh` |
| MED 5: written acceptance of the P3 hash | **Open, owner.** Unchanged by this round because the bytes are unchanged. *(Accepted 6 Dec 2026, see §8.)* | `INSTALL-KIT.md` |
| LOW 6: the hash-copy test would miss a return of the original race | New test: a `sha256sum` stub replaces the installed file as soon as the hash is taken; the run must still execute the hashed bytes. | `tests/prune-not-found.test.ts` |

What §6's trial did and did not check, for the record: its survivor checks are **counts** (files remaining, metas per
prefix, `.html` without `.meta`), not a byte-for-byte comparison of the surviving files.

**Still required before any installation:** the owner's written acceptance of `f4ebfb73…` (the boundary in
finding 1 was accepted on 5 Dec 2026); and the installation acceptance steps (unit sandbox, alarm email).

## 8. Third review round: Astra's review of `f19c4fc5` (6 Dec 2026; FAIL, 1 HIGH, 2 MED, 1 LOW on this PR)

Astra accepted the §7 timing result (the five file hashes in `raw/rereview-vitest.log` match the reviewed revision;
35/35 non-root; 138,000 entries deleted in 105.93 s, exit 0, zero eligible on the repeat, 54,220 files left).

**Status of these changes (commit `be777fd4`): run on DEV Linux (streamanator, as `arm`, uid 1000, disposable workspace
`/mnt/ssd/afldb-i357-r3-20261206` holding a `git archive` of that commit; removed afterwards).** Vitest: **37 of 37
passed**, exit 0, transcript `raw/thirdreview-vitest.log` (driver `scripts/thirdreview-vitest.sh`; Node v22.23.2,
Vitest 4.1.10; `node_modules` a symlink to an existing DEV workspace's install). `tools/maintenance/prune-not-found.sh`
is again **unchanged** (`f4ebfb73…540eb`), so the §7 timing stays valid; the timed trial was not repeated. The wrapper
is now `d8f9bedabe90993f…`, the status script `94fa63ae…`, the test file `fea70407…` (full hashes in the
transcript). Not done: any systemd unit, the unit sandbox, alarm delivery, production.

**Owner decision, 6 Dec 2026: P3 hash accepted.** Asked for five items, item 5 being "Give written acceptance of the P3
hash `f4ebfb73…`", the owner replied (verbatim): "Authorised all 5". The prune script to install is
`f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb`. This is not approval to install: installation,
Phase B and retiring the beta gate remain separate owner decisions, and Astra's review of this round is still due.

| Finding | Disposition | Where |
|---|---|---|
| HIGH: the wrapper validates one serving directory and hands the prune a pathname that may resolve to another | The wrapper now opens the serving tree once (descriptor 7), checks the physical path **of that open directory** against the running release, and passes the prune `/proc/self/fd/7`; the prune script derives its root from that descriptor (`cd` + `pwd -P`), so a component of the serving path moved between the check and the prune's **start** does not change where it starts. The prune script is unchanged. The identity boundary the owner accepted is unchanged: the validated directory, moved after the check, is pruned where it now is. **Corrected in §9 (fourth review, MED):** this row first claimed more than that. The prune turns the descriptor into a pathname string and opens each prefix by `$ROOT/<prefix>`, so a real directory put at a component of that path while earlier prefixes are listed receives the remaining prefixes; the residual is stated in §9. | `deploy/afldb-isr-prune.sh` §1; new test "hands the prune the validated serving directory, not its pathname…" (a `sha256sum` stub swaps the release's `.next` for a decoy after the check: the moved original is pruned, the decoy is untouched) |
| MED: the disk monitor can count and size a serving-path symlink alone | The status script resolves the serving tree to its physical path exactly as the wrapper does and measures that; a tree that resolves outside the running release is not measured and is LOW (`app-tree-outside-release`). | `deploy/afldb-disk-status.sh`; new test "measures the physical serving tree when the serving path is a symlink…" |
| MED: a reboot during reinstall can restart deletion under the old Phase B configuration | The kit now **disables** the timer (`disable --now`) at §2 and on the return from Phase B, requires `is-enabled` = `disabled`, and enables it only after §3's Phase A mode proof (`enable --now`, unchanged). | `INSTALL-KIT.md` §2, §3, §5 |
| LOW: the kit still said the revised scripts await Linux testing | The kit now cites the §7 DEV run (35/35, 105.93 s) and names what is still unproven on any host: the unit sandbox and alarm delivery. (This row first also said this round's changes were not yet run; they were, 37/37 above. Corrected in §9.) | `INSTALL-KIT.md` (opening paragraphs) |

## 9. Fourth review round: Astra's review of `db6f19ff` (6 Dec 2026; FAIL, 1 MED, 2 LOW on this PR)

The FAIL rests on the MED: the wrapper and the records claimed a stronger directory-identity guarantee than the pinned
prune script gives. **`tools/maintenance/prune-not-found.sh` is unchanged** (`f4ebfb73…540eb`, verified before and
after this round), so the §7 timing stays valid and **the timed trial was not repeated**.

**What the job guarantees (corrected).** Every pruned route-prefix directory was, when the prune opened it, physically
at `<ROOT>/<prefix>`, where `ROOT` is the physical path of the validated directory when the prune started. After that
open the prefix is held and deleted inside. **Residual (not closed):** the prune turns the wrapper's `/proc/self/fd/7`
into a pathname string (`prune-not-found.sh:84`) and opens each prefix by `$ROOT/<prefix>` (`:85`, `:99-102`), listing
each before opening the next. If a component of that path is replaced by a **real directory** during that window
(seconds on a large tree), the remaining prefixes are opened in the replacement, pass the `here == dir` check and are
pruned. A **symlink** swap is refused (exit 3, nothing deleted). The job does **not** guarantee that every pruned
prefix belongs to the directory object the wrapper validated. Closing that needs a change to the pinned bytes (enter
the root by descriptor and open `./<prefix>` relative to it), hence a new hash, a new owner acceptance and a repeat of
the timed trial.

**Status of these changes (commit `3f3b8da0`): run on DEV Linux (streamanator, as `arm`, uid 1000, disposable workspace
`/mnt/ssd/afldb-i357-r4-20261206` holding a `git archive` of that commit; removed afterwards).** Vitest: **39 of 39
passed**, exit 0, transcript `raw/fourthreview-vitest.log` (driver `scripts/fourthreview-vitest.sh`; Node v22.23.2,
Vitest 4.1.10; `node_modules` a symlink to an existing DEV workspace's install). The two residual tests observed
exactly the behaviour stated above. File hashes (as in the transcript):

| File | sha256 |
|---|---|
| `tools/maintenance/prune-not-found.sh` | `f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb` (unchanged) |
| `deploy/afldb-isr-prune.sh` | `b86b185bae3c6ed20ec7d7ea5899d744fb41386b59a227460b7b4dd875882618` |
| `deploy/afldb-disk-status.sh` | `c8b4a0213d8e32895d64f3d84f43264046396882848a32dfcbc0a0375d2cdae0` |
| `deploy/afldb-disk-check.sh` | `e6aa676ae64ecae5948a96d635325914b7939172d54427918bb42da634958971` (unchanged) |
| `tests/prune-not-found.test.ts` | `55487b67021a4a5159d3bc2cabf63036930a96edec852b6f213a001b9398ddfc` |

Not done: any systemd unit, the unit sandbox, alarm delivery, production.

| Finding | Disposition | Where |
|---|---|---|
| MED: the directory-identity guarantee is overstated (the prune opens each prefix by pathname under a ROOT string, so a real directory put at a component of ROOT during listing receives the remaining prefixes) | Not fixed in code (the prune bytes are pinned and accepted). Every overstating statement corrected to the guarantee above, with the residual stated plainly; two tests pin it as a **documented limit, not a guarantee**: a `find` stub swaps the release's `.next` on the prune's first listing call (after ROOT was derived, `players` held) for a real decoy: `players` is pruned in the validated tree, `seasons` in the decoy, the validated tree's `seasons` entry survives; the symlink variant exits 3 with nothing deleted in either tree. The §8 swap test is renamed to say it covers a swap **before the prune starts**. | `deploy/afldb-isr-prune.sh` header step 1 and the descriptor-7 comment; `INSTALL-KIT.md` "What the prune script protects" and "Residual"; §8 HIGH row; `tests/prune-not-found.test.ts` "DOCUMENTED LIMIT…" (two) |
| LOW: the status script measured an unresolvable serving symlink (a link to a directory the user can stat but not enter) as the link alone, and could report OK | Fail closed: the `''` case now clears the target, so `files-unknown,size-unknown` are raised. | `deploy/afldb-disk-status.sh`; the §8 symlink status test extended with this case (skipped as root) |
| LOW: stale wording (§8 LOW row said this round's changes were not yet run; the kit said the hash was still required; the wrapper said installing needs the owner's acceptance of the hash) | Corrected: the hash was accepted on 6 Dec 2026; "acceptance of the hash is not approval to install" kept wherever it appears. | §8 LOW row; `INSTALL-KIT.md` boundary paragraph; `deploy/afldb-isr-prune.sh` AFLDB_ISR_PRUNE_SHA256 note |

**Owner decision, 6 Dec 2026: the residual is ACCEPTED.** Offered two options, (1) accept the residual with the drafted
text or (2) a code fix (enter the root by descriptor and open `./<prefix>` relative to it, with a new hash, a new
written acceptance and a repeat of the timed trial), the owner chose (1) and wrote (verbatim):
"I accept that the scheduled prune opens each route-prefix directory by its physical pathname after the serving directory was validated, so a real directory put at that pathname during a run can be pruned in its place; symlink replacements are refused. Hash f4ebfb73… unchanged."
The prune script to install stays `f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb`; the code fix is
not taken. This acceptance covers exactly the residual stated above (a real directory at a component of ROOT during a run
can be pruned in its place; a symlink is refused) and nothing wider. It is **not** approval to install: installation,
Phase B and retiring the beta gate remain separate owner decisions, and the independent re-review of this round is
still due first.
