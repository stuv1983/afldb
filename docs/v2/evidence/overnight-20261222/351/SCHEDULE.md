# CAND-M sitting schedules: PROVISIONAL, NOT APPROVED (Stream A, 22–23 Dec 2026; review RA fixes applied)

No date here is chosen or approved. D-R3 (the date) and D-R2 (the endpoint) are the owner's. Deadline: CAND-M serving on
production before **2027-01-01T00:00Z = 11:00 AEDT Fri 1 Jan 2027** (ISSUE-410). Australia/Melbourne is +11:00 throughout
(daylight time ends 4 Apr 2027). Weekdays: Tue 22, Wed 23, Thu 24, **Fri 25 (Christmas)**, **Sat 26 (Boxing Day)**, Sun 27,
**Mon 28 (public holiday in lieu)**, Tue 29, Wed 30, Thu 31 Dec, **Fri 1 Jan (public holiday)**.
**The cut-off dates in §3.1 are the only set in this pack**; OWNER-DECISIONS.md, D-R2-OPTIONS.md, CHECKLIST.md and README.md cite it.

## 1. Fixed timings every window respects

Production: backup 02:20, weekly restore verification Wed 03:30, settles 04:30 and 05:00 (finish about 05:07), ISR prune
:07/:22/:37/:52; no new production connection at :16–:18 (streamanator's hourly settle check at :17). Off-host: the 03:10 pull at the
qualified endpoint. Sitting shape (RUNBOOK §2:228-233): window ≥ 120 min, cutoff ≥ 60 min before the end, restart deadline 1–30 min
after the cutoff, latest rollback start end − 15 min; row 0 enforces only start before end, start before the cutoff and restart-by no
later than the end (RUNBOOK:402-404), so a longer lead before the cutoff is the owner's choice. The 2 Dec shape (60 min to the cutoff)
predates rows 5w, 5a, 5b and the disk read, so this pack recommends **90 minutes before the cutoff** (review RA M-6):
**evening 19:30–22:00, cutoff 21:00, restart-by 21:05, latest rollback 21:45; G0 about 18:49.** The single Thu 31 form
(§3.4): **13:30–16:00, cutoff 15:00, restart-by 15:05, latest rollback 15:45; G0 about 12:49.** `ws-gate-g0` makes the G0 call,
sleeps 61 s and makes the confirm call (OWNER-PROCEDURE:262-265): starting at :49 keeps both calls out of :16–:18.

Measured build time (cited for the P4 "go" in §4): production builds of this route took npm ci 16 s and build 225–248 s
(`gap006-live-acceptance-20261101/d2-build.prod.log`, `d31612-release-execution-20261103/d2-20261103.log`,
`issue334-335-release-execution-20261105/d2-v-20261105.log`, `issue336-337-340-345-release-execution-20261111/output/d2-and-gate-probe-20261111.txt`,
paths relative to `docs/v2/evidence/`); CAND-M's lifecycle build on streamanator took 216 s
(`issue351-candm-repin-20261222/lifecycle/logs/build-n.log`:5). Production's admission lines then read MemAvailable 2,773–2,986 MB
of 3,915 MB and 46.9–53.6 GB free.

## 2. The dependency chain (every endpoint option; D-R2-OPTIONS §9)

| # | Step | Owner of the step | Needs |
|---|---|---|---|
| C1 | D-R2 and D-R3 decisions; Phase 4 approval (removes production `arm`'s sudo); OD-4 (Phase 0 route) | owner | — |
| C2 | Production OWNER-PROCEDURE Phases 0–3 (root console; admin account; owner checks; sealed backup and verifier `--role prod`; Phase 3 creates `/var/lib/afldb-backup/published`, the reviewed pull source). **First schedule risk: it is UNKNOWN whether a console root login exists (OWNER-PROCEDURE:472-480); nothing after C2 starts until it does, and the provider routes reboot production (OWNER-DECISIONS OD-4).** **Same session, owner (an unprivileged edit of production `arm`'s `authorized_keys`, OWNER-PROCEDURE:899; `../../backlog-20261121/r6-20261125/review-fixes-r7-20261128/backup/README.md` §5 step 5):** change the existing streamanator pull key's forced command from `rrsync -ro /home/arm/backups/afldb-scheduled` to `rrsync -ro /var/lib/afldb-backup/published` (the installed wrapper pulls `"$PROD:/"` relative to that root, kit line 4, so streamanator needs no change); add `AFLDB_BACKUP_SEALED_STATE_DIR=/var/lib/afldb-backup/state` to the status probes. **Next morning** the owner confirms on streamanator that the pull log shows END rc=0 and a new `afldb_prod-<that date>-*.dump` (read-only: `tail -n 3 /home/arm/afldb-ops/state/offhost-pull.log; ls -lt /mnt/ssd/afldb-offhost-prod \| head -3`). **STOP the schedule if it does not: the release does not proceed without a working nightly off-host copy** (CHECKLIST B5a) | owner, attended, production root | C1 |
| C2a | Owner read-only check, once between C2 and P2: what on production or streamanator probes backup freshness (`systemctl list-timers --all`, `crontab -l` as arm, and `grep -l 'scheduled-backup.sh' /etc/systemd/system/*.service`). Until P2 the checkout is `7d92042f`, whose `scheduled-backup.sh status` has no sealed-state setting (0 `SEALED_STATE` lines; 4 at CAND-M), so a probe of it reads an arm `last-backup.json` that stops advancing after C2 and reports a stale backup | owner | C2 |
| C3 | Endpoint M: provisioned (Option 2) and installed through M's own admin path: verifier `--role offhost`, the reviewed r10 pull scripts, a pull key generated on M and added on production under `rrsync -ro /var/lib/afldb-backup/published` | owner | C2 (the published source), C1 |
| C4 | The first scheduled 03:10 night after C2+C3 (and the 02:20 backup publishing into the new source the same night) | timer | C2, C3 |
| C5 | `candidate-version` and `candidate-g0 <that date>` on that Melbourne day, each exit 3 COMPLETE | owner (workstation) | C4 |
| C6 | Qualification record (template), second reader, pin commit `QREV` | owner + reviewer | C5 |
| C7 | Production Phase 4 (4.0–4.6) | owner, attended, production root | C1, C2; by the "Phase 4 by" day of §3.1 |
| C8 | Dated revision for D (seven literals; wrapper release rule D and D+1 at `afldb-verify-call.sh`:394; `build-sums.sh`; new `P_VERIFY` at OWNER-PROCEDURE:115/188; new `SREV4` and manifest in RUNBOOK §0; harness reruns incl. phase4 `op-p4-clock` with a 119-state fixture), plus the Thu 31 variant stacked on it (§3.4) | Claude, on owner instruction | C1 (date); best combined with C6 in one head |
| C9 | Release review (RUNBOOK §5 item 8a): **DONE 23 Dec**, the consolidated independent review covering `7d92042f..3439bb3f` (READY-WITH-CONDITIONS, 0 CRIT/HIGH/MED; `docs/v2/evidence/overnight-20261222/coord/CANDM-REVIEW-CONSOLIDATED.md`). Left: the owner's acceptance of the 119 grant (OD-12) and the free-disk floor (OD-14), any day before C11; Stream V's clean run (condition 4) | owner | — |
| C10 | Astra: item 8b on the re-pin `bb6bcb24` **from Wed 23 Dec** (needs: 8b from C1 only; no dependency on C6/C8; `bb6bcb24` exists since 22 Dec); then, on the §3.1 "Astra" day, only the dated diff(s) and the pin on top of it | Astra (external) | 8b: C1. Dated diff: C6, C8 |
| C11 | `APPROVAL-<D>.md` (exact §6 text), merge by merge commit, move `afldb-gate-reviewed` to the new `main`, owner clone at it. **`main` freeze (owner rule): from this tag move until row N closes on D+1, nothing merges to `main`** (any commit there makes `ws-accept` answer `failed=authority` on D and again at row N, RUNBOOK:335-339, until the owner moves the tag again after review). The coordinator holds every other PR. The overnight 22–23 Dec stream merges, and every other pending PR, land **before** the tag move (preferably before C8 branches from `main`, so that the tag covers only reviewed content) | owner | C9, C10 |
| C12 | Sitting D: D's 03:10 receipt; owner 4.4/4.5 afresh; G0 + accept; rows 2–15 | owner + Claude | all above, C7 |
| C13 | Row N on D+1 morning (D+1's 03:10 receipt); closes the `main` freeze | owner + Claude | C12 |

## 3. Provisional schedules

### 3.1 Cut-off table (the one set; worked back from the chain)

| Sitting | C2 (Phases 0–3, E1 switch) + C3 (M installed) complete by | First night (C4) | C5 | C6 + C8 | Astra dated diff + pin (C10) | C11 by | Phase 4 (C7) by |
|---|---|---|---|---|---|---|---|
| Tue 29 19:30–22:00 | Fri 25 evening | Sat 26 | Sat 26 | Sun 27 | Mon 28 | Tue 29 16:00 | Mon 28 |
| Wed 30 19:30–22:00 | Sat 26 evening | Sun 27 | Sun 27 | Mon 28 | Tue 29 | Wed 30 15:00 | Tue 29 |
| Thu 31 13:30–16:00 | Mon 28 evening | Tue 29 | Tue 29 | Tue 29 | Wed 30 | Wed 30 evening (as the first sitting) or Thu 31 11:00 (as the fallback after a Wed 30 NO-GO, after row N closes) | Wed 30 |

**Defer (OD-11) only if C2 + C3 are not complete by Mon 28 evening.** Every row assumes item 8b started on Wed 23 (C10) and a
first-pass Astra PASS on the dated diff; one finding that changes bytes moves the sitting one row down, and on the Thu 31 row it misses
1 Jan. The first risk on every row is C2's Phase 0 (OD-4).

### 3.2 Tue 29 Dec 2026, 19:30–22:00 AEDT (earliest conceivable; not recommended)
Row N Wed 30 morning ← sitting Tue 29 (G0 about 18:49 after 29 Dec 03:10) ← C11 Tue 29 by 16:00 ← Astra dated diff **Mon 28 (public
holiday)** ← C6+C8 Sun 27 ← C5 **Sat 26** (first night Sat 26 03:10) ← C2+C3 complete **Fri 25 evening** ← C1 **Wed 23 morning**.
Requires production work and an Astra review on public holidays with zero slips.

### 3.3 Wed 30 Dec 2026, 19:30–22:00 AEDT (earliest achievable with zero slips; recommended target if C1–C3 land)
**Needs a first-pass PASS from Astra on Tue 29 (8b started Wed 23); one finding that changes bytes moves the sitting to Thu 31, a
second misses 1 Jan.** Row N **Thu 31** morning ← sitting Wed 30 (G0 about 18:49; the Wed 03:30 restore verification precedes it) ←
C11 Wed 30 by 15:00 ← Astra dated diff **Tue 29** ← C6+C8 **Mon 28** (dated revision prepared from Sun 27 once C5 passes; harness runs
on streamanator) ← C5 **Sun 27** (first night Sun 27 03:10) ← C2+C3 complete **Sat 26 evening** ← C1 **Wed 23**. C7 any day
Thu 24–Tue 29. A NO-GO before P2 on Wed 30 costs only that day.
**Why this is the earliest genuine window:** it is the first date that does not need Astra's review on Christmas Day, Boxing Day or
Mon 28, while still leaving Thu 31 as a fallback. It is achievable only if the owner completes C2 (including a working production root
console, OWNER-PROCEDURE:472-480, and the E1 switch) and C3 by Sat 26 evening.

### 3.4 Thu 31 Dec 2026, 13:30–16:00 AEDT (the one fallback form; choose it now)
Row N Fri 1 Jan morning (public holiday) ← sitting Thu 31 13:30 (G0 about 12:49) ← C11 (table) ← Astra Wed 30 (or Tue 29 with the
Wed 30 variant) ← first night Tue 29 at the latest. **One variant, afternoon, for both uses** (first sitting, or fallback after a Wed 30
NO-GO): a 10:00 form cannot follow a post-P2 Wed 30 NO-GO, whose row N must close on Thu 31 morning before the fallback's merge, tag move
and row 0 (row 0 STOPs on an unclosed marker), and each form is a separate set of literals. The afternoon window still leaves about
19 hours before 11:00 1 Jan for a rollback and recovery.
**Preparation (review RA M-5):** prepare the 31 Dec variant as a **commit stacked on the 30 Dec head** (a linear successor, so the later
merge is conflict-free and its `SREV4` is reachable from `main`); Astra reviews both commits on Tue 29. The fallback is merged only
after a Wed 30 NO-GO (and after row N closes, if P2 ran), with its own `APPROVAL-2026-12-31.md`, tag move, clone update and row 0. Its
wrapper rule is a third `P_VERIFY` (`^(2026-12-31|2027-01-01)$`). A rollback on Thu 31 leaves `7d92042f` serving and ISSUE-410's
display flip happens at 11:00 1 Jan (Low).

## 4. The chosen-path day: Wed 30 Dec 2026 (Option 2 endpoint), owner-operated, **NOT EXECUTED**

Preconditions by Wed 30 15:00: C1–C11 complete; `APPROVAL-2026-12-30.md` merged; tag = `main`; the owner's clone `/d/dev/afldb` at it;
**`main` frozen from the tag move until row N closes on Thu 31 (C11); the coordinator holds every other PR**; the 30 Dec 03:10 pull at
M completed (M's pull log END rc=0 and RECEIPT for `afldb_prod-20261230-*.dump`); streamanator's E1 pull also END rc=0 that night (C2);
**Wed 30 morning, owner read-only:** no FAILED marker from the Wed 03:30 weekly restore verification
(`ssh afldb 'ls -la /home/arm/backups/afldb-scheduled/.state/'`; a FAILED marker there makes G0 fail, `../../backlog-20261121/r6-20261125/review-fixes-r7-20261128/verify/bundle/g0-core.sh`:42-45);
the owner's free-disk and memory reading taken on a day before the sitting (OD-14; `df -h /home/arm/afldb-releases /home/arm/backups /tmp;
free -m`, read-only); **the owner stays reachable with an admin root session until the window ends (22:00)**: after Phase 4 `arm`
cannot `sudo`, so the restart (row 9) and a rollback restart (row R) are the owner's.

| Time (AEDT) | Who / where | Step (RUNBOOK row; OWNER-PROCEDURE §A block) |
|---|---|---|
| 17:30 | owner [WS] | new Git Bash: RUNBOOK §0 block (`SUCC4 VERIFIED`), §0a (`PREP VERIFIED`), row 0 `r1-ready.sh` → `READY RESULT PASS`; `SIT=~/afldb-d4-sitting-2026-12-30 && mkdir -- "$SIT"`; then OWNER-PROCEDURE §A `ws-vars`, `ws-kh` **in the same shell** (`ws-kh` defines `ADM`, OWNER-PROCEDURE:131-132) |
| 17:45 | owner [ADM-ROOT] on production ([ADM] = `ADM` from `ws-kh`, then `sudo -k; sudo /usr/bin/bash --noprofile --norc` with afldb-admin's password, OWNER-PROCEDURE:411) | `adm-vars` (values typed from the workstation's `ws-vars` output, OWNER-PROCEDURE:181, :247); 4.4: Phase 2 command with `BOOT-ID`/`ACCESS-EPOCH` lines `\| tee /root/afldb-r9-4.4.txt`; `exit` |
| 17:50 | owner, a **new** [ADM-ROOT] session (OWNER-PROCEDURE:799) | `adm-vars`; 4.5: both install checks and `verify-verify-install.sh --role prod` `\| tee /root/afldb-r9-4.5.txt`; `exit` |
| 17:55 | owner [WS] | 4.5a **at least a minute after the last connection** (OWNER-PROCEDURE:800): copy both files to `~/afldb-r9-accept` |
| 18:05 | owner [WS] | `ws-v7` (PINREV = the reviewed head), `ws-4.6` → `OWNER VERDICT VERSION PASS … access-epoch=<the 4.4 value>` |
| 18:49 | owner [WS] | `ws-gate-g0` with `G0DATE=2026-12-30` (G0 call 18:49, confirm call about 18:50: neither in :16–:18), then at once `ws-accept` → `GATE ACCEPT RELEASE-G0 GO transport=production …` (row 1). Limits (`afldb-gate-accept.sh`:163-166): the verdict ≤ 3 h after 4.4 and 4.5; `ws-accept` within 10 min of the confirm call and within 1 h of the verdict |
| 19:00 | owner [ADM-ROOT] | `adm-hold` with the GO's `access-epoch=` and `boot=` → `PHASE4 HOLD ACTIVE hold-id=<HOLD_ID>` (row 2); leave the session open |
| 19:20 | Claude [WS] (`S='…ssh.exe -o BatchMode=yes afldb'`) | review condition 2 (not a packet row; read-only), **before P1**: `$S 'df -h /home/arm/afldb-releases /home/arm/backups /tmp; free -m'`. Below the OD-14 floor (free disk on the release root's filesystem, or MemAvailable): **STOP before P2**; nothing written; release the hold |
| 19:30 | Claude | row 3 P1 → `P1 RESULT PASS` (records `UNACCEPTED_YEARS`, ledger 118) |
| 19:35 | Claude | row 4 raw-head baseline |
| 19:40 | Claude | row 5 P2 (`"$PREP" <HOLD_ID>`) → `P2 RESULT PASS`, HEAD = CAND-M |
| 19:43 | owner/Claude [WS] | row 5w W1–W4 (pack, upload, `prep`, `ledger … base`) → `LEDGER_OK want=base` |
| 19:54 | Claude [WS] | review RA r2 N-2 (not a packet row; read-only), **after row 5w and before row 5a**: `$S 'free -m; df -h /home/arm/afldb-releases'`. MemAvailable below 2,400 MB or release-root free disk below 10 GB (OD-14): **STOP before 5a**, so migration 119 is not applied; nothing written; release the hold. This is the last exit before 119; the build re-checks its own floors (`deploy/release.mjs`:77-78, :1634-1638) only at row 6 |
| 19:55 | Claude | row 5a A1 backup → `M119 RESULT BACKUP PASS`; A2 apply → `M119 RESULT PASS ledger 118 -> 119 …` |
| 20:05 | Claude | row 5b `ledger … candidate` → `LEDGER_OK want=candidate` |
| 20:07 | Claude | second disk read, **record only** (`df -h /home/arm/afldb-releases`) for the sitting record |
| 20:08 | Claude | row 6 P3 → `PASS the build's site design resolves to classic (source db)…`, `P3 build finished`, `LOG …` (measured: npm ci about 16 s, build 225–248 s on production, §1) |
| ~20:20 | Claude | row 7 P3b → `P3b RESULT BUILD PASS 3439bb3f3c5e-…` (siteDesign classic/db, migrationHead 119, ledger ok) |
| **by 20:50** | owner | the owner's P4 "go" (or NO-GO) |
| ≤ 21:00 cutoff | Claude, owner present | row 8 P4 → `P4 RESULT PROMOTED` |
| ≤ 21:05 | owner [ADM-ROOT] (second session, `adm-vars`) | row 9 `adm-use-restart` with `HOLD_ID` → `PHASE4 USE DONE … command-exit=0`; report the InvocationID |
| 21:08 | Claude | row 10 P5 → `P5 RESULT ACCEPT PASS (1-5)`; then `release` in the hold session → `PHASE4 HOLD DRAINED`, `RELEASED` |
| 21:20 (connections not at 21:16–21:18) | Claude | row 11 raw-head check; row 12 P6 (4 ticks) |
| 21:30 | Claude / owner | row 13 S9; row 14 owner browser incl. ISSUE-410 pages (RELEASE-PACK §8); row 15 journal check |
| ≤ 21:45 | owner [ADM-ROOT] kept open until 22:00, Claude | latest rollback start (row R) on any trigger: Claude runs R1 `links`; the **owner** restarts in [ADM-ROOT] (`systemctl restart afldb`; `arm` has no sudo since Phase 4); Claude runs R2 `verify` and S9 |
| 22:00 | owner | window ends; sitting record `SITTING-20261230.md` (never `APPROVAL-…`) |
| Thu 31 after the 03:10 pull | owner + Claude | row N (1)–(6); its close ends the `main` freeze |

## 5. Re-dating checklist for C8 (for the Claude session the owner instructs; **NOT EXECUTED here**)

1. In a new branch from `main` (after the pending PRs have landed, C11): set `SITTING_DATE='2026-12-30'` in the five scripts,
   `CUTOFF_LOCAL='2026-12-30 21:00'`, `RESTART_BY_LOCAL='2026-12-30 21:05'` in P4; header history lines; regenerate
   `scripts/SHA256SUMS`.
2. Wrapper: `afldb-verify-call.sh`:394 `^(2026-12-30|2026-12-31)$` (check both are +11:00 with zoneinfo), then
   `bash build-sums.sh` and `bash build-sums.sh --check`; new `P_VERIFY` at OWNER-PROCEDURE:115 and :188 with a history note.
3. RUNBOOK §0 `SREV4` (the commit of step 1–2) and manifest; header and §2 text (window 19:30–22:00); PINS §4/§5 (also fix the stale
   lines listed in RELEASE-PACK §14).
4. Harnesses at the new `SREV4` on streamanator: `rehearse-d4`, `printed-check`, `succ4-block-test`, `m119`, `d4p4` (with the
   `op-p4-clock` DATED branch on a 119-state fixture); record them.
5. The Thu 31 variant as **a commit stacked on step 1–4's head**: `SITTING_DATE='2026-12-31'`, `CUTOFF_LOCAL='2026-12-31 15:00'`,
   `RESTART_BY_LOCAL='2026-12-31 15:05'`, wrapper `^(2026-12-31|2027-01-01)$`, its own `P_VERIFY`, `SREV4`, manifest and harness
   reruns. It is merged only after a Wed 30 NO-GO (§3.4).
Do not move `TREE_APP_CAND` to DEV's tree unless the owner and Astra decide it (repin record §11).
