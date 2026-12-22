# CAND-M sitting schedules: PROVISIONAL, NOT APPROVED (Stream A, 22–23 Dec 2026)

No date here is chosen or approved. D-R3 (the date) and D-R2 (the endpoint) are the owner's. Deadline: CAND-M serving on
production before **2027-01-01T00:00Z = 11:00 AEDT Fri 1 Jan 2027** (ISSUE-410). Australia/Melbourne is +11:00 throughout
(daylight time ends 4 Apr 2027). Weekdays: Tue 22, Wed 23, Thu 24, **Fri 25 (Christmas)**, **Sat 26 (Boxing Day)**, Sun 27,
**Mon 28 (public holiday in lieu)**, Tue 29, Wed 30, Thu 31 Dec, **Fri 1 Jan (public holiday)**.

## 1. Fixed timings every window respects

Production: backup 02:20, weekly restore verification Wed 03:30, settles 04:30 and 05:00 (finish about 05:07), ISR prune
:07/:22/:37/:52; no new production connection at :16–:18 (streamanator's hourly settle check at :17). Off-host: the 03:10 pull at the
qualified endpoint. Sitting shape (RUNBOOK §2:228-233): window ≥ 120 min, cutoff ≥ 60 min before the end, restart deadline 1–30 min
after the cutoff, latest rollback start end − 15 min, rows 5w/5a/5b add about 15–20 minutes. Evening shape used below:
**20:00–22:00, cutoff 21:00, restart-by 21:05, latest rollback 21:45.** Daytime alternative: 10:00–12:00, cutoff 11:00, restart-by
11:05, latest rollback 11:45 (after the 05:07 settle; G0 then runs about 09:15).

## 2. The dependency chain (every endpoint option; D-R2-OPTIONS §9)

| # | Step | Owner of the step | Needs |
|---|---|---|---|
| C1 | D-R2 and D-R3 decisions; Phase 4 approval (removes production `arm`'s sudo) | owner | — |
| C2 | Production OWNER-PROCEDURE Phases 0–3 (root console; admin account; owner checks; sealed backup and verifier `--role prod`; Phase 3 creates `/var/lib/afldb-backup/published`, the reviewed pull source) | owner, attended, production root | C1 |
| C3 | Endpoint M: provisioned (Option 2) and installed through M's own admin path: verifier `--role offhost`, the reviewed r10 pull scripts, a pull key generated on M and added on production under `rrsync -ro /var/lib/afldb-backup/published` | owner | C2 (the published source), C1 |
| C4 | The first scheduled 03:10 night after C2+C3 (and the 02:20 backup publishing into the new source the same night) | timer | C2, C3 |
| C5 | `candidate-version` and `candidate-g0 <that date>` on that Melbourne day, each exit 3 COMPLETE | owner (workstation) | C4 |
| C6 | Qualification record (template), second reader, pin commit `QREV` | owner + reviewer | C5 |
| C7 | Production Phase 4 (4.0–4.6) | owner, attended, production root | C1, C2; any day before D |
| C8 | Dated revision for D (seven literals; wrapper release rule D and D+1 at `afldb-verify-call.sh`:394; `build-sums.sh`; new `P_VERIFY` at OWNER-PROCEDURE:115/188; new `SREV4` and manifest in RUNBOOK §0; harness reruns incl. phase4 `op-p4-clock` with a 119-state fixture) | Claude, on owner instruction | C1 (date); best combined with C6 in one head |
| C9 | Release review (RUNBOOK §5 item 8a): **DONE 23 Dec**, the consolidated independent review covering `7d92042f..3439bb3f` (READY-WITH-CONDITIONS, 0 CRIT/HIGH/MED; `D:\tmp\overnight-20261222\coord\CANDM-REVIEW-CONSOLIDATED.md`). Left: the owner's acceptance of the 119 grant (OD-12) and the free-disk floor (OD-14), any day before C11; Stream V's clean run (condition 4) | owner | — |
| C10 | Astra's review of: the re-pin `bb6bcb24` (item 8b), the dated revision, and the pin (one combined head recommended) | Astra (external) | C6, C8 |
| C11 | `APPROVAL-<D>.md` (exact §6 text), merge by merge commit, move `afldb-gate-reviewed` to the new `main`, owner clone at it | owner | C9, C10 |
| C12 | Sitting D: D's 03:10 receipt; owner 4.4/4.5 afresh; G0 + accept; rows 2–15 | owner + Claude | all above, C7 |
| C13 | Row N on D+1 morning (D+1's 03:10 receipt) | owner + Claude | C12 |

## 3. Provisional schedules

### Tue 29 Dec 2026, 20:00–22:00 AEDT (earliest conceivable; not recommended)
Working back: row N Wed 30 morning ← sitting Tue 29 (G0 ~19:15 after 29 Dec 03:10) ← C11 Tue 29 by 17:00 ← C10 Astra **Mon 28
(public holiday)** ← C6+C8 Sun 27 ← C5 **Sat 26** (first night Sat 26 03:10) ← C3 complete **Fri 25 evening** ← C2 **Wed 23/Thu 24**
← C1 **Wed 23 morning**. Requires production work and an Astra review on public holidays with zero slips. Fallback Wed 30 and Thu 31.

### Wed 30 Dec 2026, 20:00–22:00 AEDT (earliest genuinely achievable; recommended target if C1–C3 land)
Working back: row N **Thu 31** morning ← sitting Wed 30 (G0 ~19:15; the Wed 03:30 restore verification precedes it) ← C11 Wed 30 by
15:00 ← C10 Astra **Tue 29** ← C6+C8 **Mon 28** (dated revision prepared from Sun 27 once C5 passes; harness runs on streamanator) ←
C5 **Sun 27** (first night Sun 27 03:10) ← C3 complete **Sat 26 evening** ← C2 **Wed 23–Thu 24** ← C1 **Wed 23**. C7 any day Thu 24–Tue
29. C9 by Tue 29. One fallback day remains (Thu 31), and a NO-GO before P2 on Wed 30 costs only that day.
**Why this is the earliest genuine window:** it is the first date that does not need the owner's production work or Astra's review on
Christmas Day, Boxing Day or Mon 28, while still leaving Thu 31 as a fallback before the rollover. It is achievable only if the owner
completes C2 (including a working production root console, OWNER-PROCEDURE:472-480) and C3 by Sat 26.

### Thu 31 Dec 2026 fallback, 10:00–12:00 AEDT (preferred over the evening)
Working back: row N Fri 1 Jan morning (public holiday) ← sitting Thu 31 10:00 (G0 ~09:15 after 31 Dec 03:10 and the settles) ← C11
Wed 30 evening ← C10 Wed 30 ← first night Mon 28 or Tue 29. The daytime window leaves about 23 hours before 11:00 1 Jan for a rollback
and recovery, against about 13 hours after an evening window. **To make it a real fallback for a Wed 30 NO-GO**, prepare and have Astra
review both dated variants (30 Dec, and 31 Dec 10:00) in the same Tue 29 review; only one is merged. A Wed 30 NO-GO **after P2** still
owes row N on Thu 31 morning, which must close before the Thu sitting's row 0 (it STOPs on an unclosed marker); with a 10:00 window
that morning is tight, so after a post-P2 NO-GO on Wed 30 the Thu 31 sitting should move to 14:00–16:00 (cutoff 15:00, restart-by
15:05, latest rollback 15:45), which needs that variant's literals instead. A rollback on Thu 31 leaves `7d92042f` serving and
ISSUE-410's display flip happens at 11:00 1 Jan (Low).

## 4. The chosen-path day: Wed 30 Dec 2026 (Option 2 endpoint), owner-operated, **NOT EXECUTED**

Preconditions by Wed 30 15:00: C1–C11 complete; `APPROVAL-2026-12-30.md` merged; tag = `main`; the owner's clone `/d/dev/afldb` at it;
the 30 Dec 03:10 pull at M completed (check M's pull log END rc=0 and RECEIPT for `afldb_prod-20261230-*.dump`).

| Time (AEDT) | Who / where | Step (RUNBOOK row; OWNER-PROCEDURE §A block) |
|---|---|---|
| 18:00 | owner [WS] | new Git Bash: RUNBOOK §0 block (`SUCC4 VERIFIED`), §0a (`PREP VERIFIED`), row 0 `r1-ready.sh` → `READY RESULT PASS`; `SIT=~/afldb-d4-sitting-2026-12-30 && mkdir -- "$SIT"` |
| 18:20 | owner [ADM-ROOT] on production ([ADM] = `ADM` from `ws-kh`, then `sudo -k; sudo /usr/bin/bash --noprofile --norc` with afldb-admin's password, OWNER-PROCEDURE:411) | `adm-vars`; Phase 2 command with `BOOT-ID`/`ACCESS-EPOCH` lines `\| tee /root/afldb-r9-4.4.txt` (4.4); new [ADM-ROOT] session, `adm-vars`, both install checks and `verify-verify-install.sh --role prod` `\| tee /root/afldb-r9-4.5.txt` (4.5); 4.5a copy both to the workstation |
| 18:50 | owner [WS] | `ws-vars`, `ws-kh`, `ws-v7` (PINREV = the reviewed head), `ws-4.6` |
| 19:15 (not :16–:18) | owner [WS] | `ws-gate-g0` with `G0DATE=2026-12-30`, then at once `ws-accept` → `GATE ACCEPT RELEASE-G0 GO transport=production …` (row 1). Evidence must be ≤ 3 h old (MAXEV 10800, `afldb-gate-accept.sh`:163-166) |
| 19:30 | owner [ADM-ROOT] | `adm-hold` with the GO's `access-epoch=` and `boot=` → `PHASE4 HOLD ACTIVE hold-id=<HOLD_ID>` (row 2); leave the session open |
| 20:00 | Claude [WS] (`S='…ssh.exe -o BatchMode=yes afldb'`) | row 3 P1 → `P1 RESULT PASS` (records `UNACCEPTED_YEARS`, ledger 118) |
| 20:05 | Claude | row 4 raw-head baseline |
| 20:10 | Claude | row 5 P2 (`"$PREP" <HOLD_ID>`) → `P2 RESULT PASS`, HEAD = CAND-M |
| 20:13 | owner/Claude [WS] | row 5w W1–W4 (pack, upload, `prep`, `ledger … base`) → `LEDGER_OK want=base`; avoid 20:16–20:18 |
| 20:25 | Claude | row 5a A1 backup → `M119 RESULT BACKUP PASS`; A2 apply → `M119 RESULT PASS ledger 118 -> 119 …` |
| 20:35 | Claude | row 5b `ledger … candidate` → `LEDGER_OK want=candidate` |
| 20:37 | Claude | review condition 2 (not a packet row; read-only): `$S 'df -h /home/arm/afldb-releases /tmp'`; STOP for the owner below the OD-14 floor (proposed about 2 GB; the build tree reaches about 638 MB) |
| 20:38 | Claude | row 6 P3 → `PASS the build's site design resolves to classic (source db)…`, `P3 build finished`, `LOG …` (build takes minutes) |
| ~20:50 | Claude | row 7 P3b → `P3b RESULT BUILD PASS 3439bb3f3c5e-…` (siteDesign classic/db, migrationHead 119, ledger ok) |
| ≤ 21:00 cutoff | Claude, owner present | row 8 P4 → `P4 RESULT PROMOTED` |
| ≤ 21:05 | owner [ADM-ROOT] (second session, `adm-vars`) | row 9 `adm-use-restart` with `HOLD_ID` → `PHASE4 USE DONE … command-exit=0`; report the InvocationID |
| 21:08 | Claude | row 10 P5 → `P5 RESULT ACCEPT PASS (1-5)`; then `release` in the hold session → `PHASE4 HOLD DRAINED`, `RELEASED` |
| 21:15 (connections not at 21:16–21:18) | Claude | row 11 raw-head check; row 12 P6 (4 ticks) |
| 21:30 | Claude / owner | row 13 S9; row 14 owner browser incl. ISSUE-410 pages (RELEASE-PACK §8); row 15 journal check |
| ≤ 21:45 | — | latest rollback start (row R) on any trigger |
| 22:00 | owner | window ends; sitting record `SITTING-20261230.md` (never `APPROVAL-…`) |
| Thu 31 after the 03:10 pull | owner + Claude | row N (1)–(6) |

## 5. Re-dating checklist for C8 (for the Claude session the owner instructs; **NOT EXECUTED here**)

1. In a new branch from `main`: set `SITTING_DATE='2026-12-30'` in the five scripts, `CUTOFF_LOCAL='2026-12-30 21:00'`,
   `RESTART_BY_LOCAL='2026-12-30 21:05'` in P4; header history lines; regenerate `scripts/SHA256SUMS`.
2. Wrapper: `afldb-verify-call.sh`:394 `^(2026-12-30|2026-12-31)$` (check both are +11:00 with zoneinfo), then
   `bash build-sums.sh` and `bash build-sums.sh --check`; new `P_VERIFY` at OWNER-PROCEDURE:115 and :188 with a history note.
3. RUNBOOK §0 `SREV4` (the commit of step 1–2) and manifest; header and §2 text; PINS §4/§5 (also fix the stale lines listed in
   RELEASE-PACK §14).
4. Harnesses at the new `SREV4` on streamanator: `rehearse-d4`, `printed-check`, `succ4-block-test`, `m119`, `d4p4` (with the
   `op-p4-clock` DATED branch on a 119-state fixture); record them.
5. Same for the 31 Dec fallback variant on a sibling branch.
Do not move `TREE_APP_CAND` to DEV's tree unless the owner and Astra decide it (repin record §11).
