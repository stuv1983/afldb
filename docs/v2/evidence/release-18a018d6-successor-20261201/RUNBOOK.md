# Successor release packet for CAND a21eeb05 (owner decision D4 as amended 2 Dec 2026): DATED for 2 Dec 2026 21:00–23:00; PREPARED; NOT REVIEWED; NOT APPROVED; the 2 Dec sitting is NO-GO (§2)

| Item | Value |
|---|---|
| Release candidate (CAND, the build target) | `a21eeb05c18f9885bb7fc7605e056a92201f23de`, release ids `a21eeb05c18f-<BUILD_ID>`. D4 amended (owner, 2 Dec): it replaces `18a018d6` (D4, 1 Dec), which replaced `17822b29` ([decision record](../../../../issues.md), ISSUE-351). CAND = `18a018d6` plus the typings fix to `tests/deploy-release.test.ts` (+4/−2, PR #8, AFLDB-ISSUE-378); every other path is byte-identical (`deploy/release.mjs` blob `7b192a9a`, `package-lock.json` `984b4422…`). |
| Reviewed base (PREP) | **Not a packet literal (dated packet, 2 Dec).** PREP is the commit that `main` and the peeled tag `afldb-gate-reviewed` both name **on the day**, read from the authority remote and verified by the printed §0a block (`PREP VERIFIED <40-hex>`), which rows 0, 3 and 5 require. Merging this packet moves `main` (and the owner must move the tag to it, §5 item 5); a later owner commit (the approval file) moves both again; §0a always yields the current one, so no commit has to carry the previous merge SHA. PREP is never built: P1/P2 compare it with `origin/main` (P2's drift refusal is unchanged) and P2 builds CAND exactly. History: `1175f212` (2 Dec, the merge of PR #8; tag object `a9cbdb93`), then `d28d716007e681a3d13329fa27672fd068416b9c` (2 Dec, the merge of PR #7, M^1 `1175f212`, M^2 `585a606d`, tree `b8e29f54`; tag object `bf763ae87861812313c79da2473729a9e510f45a` peels to it), the base this dated revision was prepared from. |
| Stale candidates | OLD `17822b29e6de2b6248cd7ada4221800fd81e0003`: its `deploy/release.mjs` (blob `a0c82aa2`) has neither `--access-hold` nor `--not-after`, so every path that would release it STOPs (§4; Phase 4 scenario `hostgate-old-tool`). The production checkout was left at OLD by the 24 Nov P2 ([sitting record](../release-17822b29-20261124/SITTING-20261124.md):198). The superseded CAND `18a018d6` is not a start state either (P1/P2 refuse it). |
| Serving now, rollback target (live state, re-checked by P1 on the day) | `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (revision `7d92042f`), previous `c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC`, as recorded on 24 Nov. |
| Scripts | `scripts/` in this directory, thirteen members plus `SHA256SUMS` (fourteen entries), staged only from `SREV4` (§0). Nothing is staged from the historical `release-17822b29-20261124/scripts/`. |
| Sitting date and window | **Dated (owner input, 2 Dec): sitting date `2026-12-02`, window 21:00–23:00 Australia/Melbourne, cutoff `2026-12-02 22:00`, restart deadline `2026-12-02 22:05`.** P1, P2, P3 and `r1-rawhead.sh` carry `SITTING_DATE='2026-12-02'`; P4 carries `CUTOFF_LOCAL='2026-12-02 22:00'` and `RESTART_BY_LOCAL='2026-12-02 22:05'` (§0 `SREV4`, §2). **The 2 Dec sitting is NO-GO** ([SITTING-20261202.md](SITTING-20261202.md)); these bytes are usable for no sitting, and a replacement date means re-dating (§2). |
| Out of scope | Production contact of any kind, the build, P2's fast-forward, promotion, any install, R6 and the reboot (each needs its own approval). The verify bundle's re-dating (§5). |

**Status.** This file supersedes, *for future use only*, the historical RUNBOOK's §0 staging blocks, its §2 dates and its §4 rows for
P1–P6, raw head, S9, browser and rollback ([historical RUNBOOK](../release-17822b29-20261124/RUNBOOK.md)). The historical RUNBOOK,
[APPROVAL-20261124.md](../release-17822b29-20261124/APPROVAL-20261124.md), the [sitting record](../release-17822b29-20261124/SITTING-20261124.md),
its PARSER logs, `scripts/` and every `review-fixes-r*` record are records and are unchanged: no SHA or date in them was rewritten, **except two
files re-dated in place by the dated packet (2 Dec):** `review-fixes-r7-20261128/verify/` (`bundle/g0-core.sh`:18, `afldb-verify-call.sh`:84,
:91 and :378, and the two `SHA256SUMS`) and `review-fixes-r8-20261128/OWNER-PROCEDURE.md` (its `REV`, `P_VERIFY` and `P_BUNDLE` pin sites and a
history note). In place is forced: the path is pinned by `P_ACCEPT` and by row 0. R6's `ATTENDED-PLAN-R6-20261125.md` therefore names superseded
pins, and R6's own amendment must re-pin (R6 stays NO-GO).
Where this file is silent, the historical RUNBOOK §3 (route), §4.1/§4.1a (G0 owner path and its installation preconditions), §4.2,
§4.3, §5, §6 (rollback; the scripts now come from `"$SUCC4/…"`) and §7 still describe the procedure, **with the substitutions
below**, and OWNER-PROCEDURE §A is still the only active form of every owner block.

**History of this file.** 1 Dec: prepared for CAND `18a018d6` with `SREV4` `f83c19ccd9bf44e68f019fd0bbf36c5299acf83e` and manifest
`fe9431c5c710e6bdeb1603d570aeb6114f1241456adaf816339cbb186ac1e501` (eleven members), PR #7. 2 Dec (D4 amended): CAND `a21eeb05`, PREP
`1175f212`, the six PR #7 review findings (a)–(f) fixed in the scripts, `SREV4` and manifest re-pinned (§0). The 1 Dec values are
superseded for every future use and are kept only in the commits that carried them. 2 Dec, later (Astra r1, her review of `afe99c12`):
P2 STOPs on a failed `git fetch origin`; row N binds its dates to the preserved sitting and the authenticated G0 verdict; row 0 validates
one complete §6 approval statement (after the review of `576b0ba2`: the whole approval file, plain ASCII, must be that statement and
nothing else); P4 checks the sitting date; row 0's endpoint check is "pin present"; a failed raw-head baseline is
kept only as a diagnostic; `SREV4` and the manifest re-pinned again (§0; evidence README, "Astra r1"). 2 Dec, dated (this revision): the six literals carry the
sitting date 2026-12-02, cutoff 22:00 and restart deadline 22:05 (window 21:00–23:00), the role comments say PREP is read on the day (§0a), the G0
verify packet is re-dated in place to accept 2026-12-02 and 2026-12-03, `SREV4` `3ba4f3ea…` and the manifest `3549d933…` are re-pinned (§0), and
OWNER-PROCEDURE's `REV`, `P_VERIFY` and `P_BUNDLE` with them (§5 item 2). [DATED.diff](DATED.diff) shows every member at the dated `SREV4` against
`1ccc333f`, and the verify packet against `b83a7130`. [AMENDED.diff](AMENDED.diff) shows every member at
the Astra r1 `SREV4` against the 1 Dec one; [PREDECESSOR.diff](PREDECESSOR.diff) (1 Dec) still shows the 1 Dec members against their predecessors.

| Historical text (17822b29 RUNBOOK) | Read instead, for this packet |
|---|---|
| §4.2 :456 restart "no later than 11:35" | by P4's `RESTART_BY_LOCAL`, `2026-12-02 22:05` (printed by P4, not clock-enforced; §2) |
| §4.2 :467 expected journal line `… release <NEW_ID> revision 17822b29e6de2b6248cd7ada4221800fd81e0003` | `[afldb] serving build <NEW_BUILD> release <NEW_ID> revision a21eeb05c18f9885bb7fc7605e056a92201f23de` (`<NEW_ID>` = `a21eeb05c18f-<NEW_BUILD>`); a line naming `17822b29…` or `18a018d6…` after a promote is a STOP (wrong release serving). After a rollback, unchanged: `… release 7d92042fd110-XWruOm_9nLCSMY8nGPqYU revision 7d92042f…` |
| §4.3 :481-482 `cd "$ST/$R/scripts"` then `node.exe r1-browser.cjs …` | row 14 below: the origin and a **new** output directory are arguments; no working-directory label is written any more |
| §6 :542 rollback "start no later than 12:15" | **22:45** on 2026-12-02 (window end 23:00 − 15 min; owner procedure, not script-enforced; §2) |
| §6 :544 "refuses unless `current` is a 17822b29e6de-* release" | refuses unless `current` is a `a21eeb05c18f-*` release (`r1-rollback.sh`) |
| §7 :559 record in `release-17822b29-20261124/SITTING-20261124.md` | record in a **new** file `docs/v2/evidence/release-18a018d6-successor-20261201/SITTING-<YYYYMMDD>.md` named for the sitting date. Never append to or edit `SITTING-20261124.md` or any other historical record |

**Script header run lines.** Every member's header run line now reads `"$SUCC4/<script>"` (reviewer F-001, closed 2 Dec). They are
still not instructions: run a script only as its §4 row prints it. A shell in which the historical §0 block also ran must not be used;
open a new shell and repeat §0 of this file. Of the owner-path pins, `P_BACKUP`, `P_OWNERCHECKS`,
`P_PHASE4` and `P_ACCEPT` are byte-identical at `b83a7130`, CAND, PREP and the dated `SREV4`; the dated packet moves `REV` to `3ba4f3ea…` and
re-pins `P_VERIFY` and `P_BUNDLE` for the re-dated verify packet (§5 item 2; [PINS.md](PINS.md) §3).

**D2 (owner, 1 Dec): the four evidence-freshness limits are accepted unchanged, as policy values and not measurements.** 3 h, 1 h,
10 min and 5 min stay exactly as enforced at `../backlog-20261121/r6-20261125/review-fixes-r9-20261128/accept/afldb-gate-accept.sh`:163-166
(`MAXEV=10800`, `MAXCHK=3600`, `SKEW=300`, `MAXCF=600`; blob `44394298`, `P_ACCEPT` `9e57adfe…`, identical at `b83a7130`, CAND, PREP and the dated `SREV4`).
No byte changes. The words "proposed defaults pending owner acceptance" at OWNER-PROCEDURE :69, :264, :694, :772, :831 and the
historical RUNBOOK :319 and :381 are superseded by D2 and are left unedited as records. D2's limits bound how old the gate evidence may
be; how long the access hold lasts is bounded by P4's cutoff (§2), dated `2026-12-02 22:00`.

**Roles never merge.** `SREV4` (the tested commit of these scripts) is not CAND and not PREP. The old invariant "`SREV` =
OWNER-PROCEDURE `REV`" (historical RUNBOOK :141, :158) is retired for this packet. In the dated packet `REV` (the installed bundles) moved
to `3ba4f3ea…`, the same commit as `SREV4`, because the scripts and the re-dated verify packet changed in that one commit (F-007); the
roles stay distinct: `REV` pins OWNER-PROCEDURE's installed bundles, and `SREV4` names only this directory.

## 0. Staging (workstation Git Bash, in the owner's clone after `git -C /d/dev/afldb fetch origin`)

Stage once, verify, and use only the staged copy. The block is one checked chain in a private directory. It sets `SUCC4` only when
every step succeeded, and otherwise prints `SUCC4 STOP`, leaves `SUCC4` unset and returns 1. It uses new names (`SREV4`, `SD4`,
`SUCC4`), so the historical block (which sets `SUCC` for the 17822b29 scripts and still prints `SUCC VERIFIED` for them) cannot
satisfy any row below (rehearsal n5d).

```bash
SREV4=3ba4f3eac1373cfbc518ba3af644bb8da317d19f
SD4=docs/v2/evidence/release-18a018d6-successor-20261201/scripts
unset SUCC4 SU4 SM4 SN4
if SU4=$(mktemp -d /tmp/afldb-d4-succ.XXXXXX) && git -C /d/dev/afldb archive --format=tar --output="$SU4/succ.tar" "$SREV4" "$SD4" && mkdir "$SU4/x" && tar -xf "$SU4/succ.tar" -C "$SU4/x" && (cd "$SU4/x/$SD4" && sha256sum -c --strict SHA256SUMS) && SM4=$(sha256sum < "$SU4/x/$SD4/SHA256SUMS") && [ "${SM4:0:64}" = 3549d9331ee3b88c3e51cc3d7acbff0af0bbc8f8bada455c89f1f564cad43b6c ] && SN4=$(find "$SU4/x/$SD4" -mindepth 1 -maxdepth 1 -printf x) && [ "$SN4" = xxxxxxxxxxxxxx ]; then SUCC4="$SU4/x/$SD4"; echo "SUCC4 VERIFIED $SUCC4"; else unset SUCC4; echo "SUCC4 STOP"; false; fi
```

STOP before row 0 unless the thirteen member lines say `OK` and the last line is `SUCC4 VERIFIED <path>`: the manifest digest is
`3549d9331ee3b88c3e51cc3d7acbff0af0bbc8f8bada455c89f1f564cad43b6c` at `SREV4` and the directory holds exactly the manifest and its thirteen members (fourteen entries). `SUCC4 STOP`, or any
`git`, `mktemp`, `tar`, `sha256sum` or `find` error, means STOP. Every row in §4 uses only `"$SUCC4/<script>"` and starts with
`: "${SUCC4:?}" &&` (F-011), so a shell without `$SUCC4` fails before it runs anything. A new shell has no `$SUCC4`: repeat this
block, never fall back to a bare filename or to the historical `scripts/` directory.

### 0a. PREP: obtain and verify the reviewed `main` (same shell, directly after §0, before row 0)

PREP is **never a packet literal**. Merging this packet moves `main`, and so does any later owner commit (the approval file, an
endpoint pin), so no committed file can name the commit that will be `main` on the day without needing yet another commit. PREP is
therefore read from the authority remote on the day and verified before any row uses it. The block is one checked chain: it sets
`PREP` only when every check passed and prints `PREP VERIFIED <40-hex>`; otherwise it prints `PREP STOP`, leaves `PREP` unset and
returns 1.

```bash
unset PREP PU4 PL4 PM4 PD4 PT4 PS4
if : "${SUCC4:?}" && PU4=https://github.com/stuv1983/afldb.git && [ "$(git -C /d/dev/afldb remote get-url origin)" = "$PU4" ] && PL4=$(git -C /d/dev/afldb ls-remote -- "$PU4" refs/heads/main refs/tags/afldb-gate-reviewed 'refs/tags/afldb-gate-reviewed^{}') && PM4=$(awk -F'\t' '$2 == "refs/heads/main" { print $1 }' <<< "$PL4") && PD4=$(awk -F'\t' '$2 == "refs/tags/afldb-gate-reviewed" { print $1 }' <<< "$PL4") && PT4=$(awk -F'\t' '$2 == "refs/tags/afldb-gate-reviewed^{}" { print $1 }' <<< "$PL4") && PT4=${PT4:-$PD4} && echo "PREP READ origin=$PU4 main=$PM4 afldb-gate-reviewed=$PT4" && [[ $PM4 =~ ^[0-9a-f]{40}$ ]] && [ "$PT4" = "$PM4" ] && [ "$(git -C /d/dev/afldb rev-parse --verify --quiet refs/remotes/origin/main)" = "$PM4" ] && [ "$(git -C /d/dev/afldb rev-parse --verify --quiet HEAD)" = "$PM4" ] && git -C /d/dev/afldb merge-base --is-ancestor "$SREV4" "$PM4" && git -C /d/dev/afldb merge-base --is-ancestor a21eeb05c18f9885bb7fc7605e056a92201f23de "$PM4" && PS4=$(git -C /d/dev/afldb cat-file blob "$PM4:$SD4/SHA256SUMS" | sha256sum) && [ "${PS4:0:64}" = "${SM4:0:64}" ]; then PREP=$PM4; echo "PREP VERIFIED $PREP"; else unset PREP; echo "PREP STOP"; false; fi
```

STOP before row 0 unless the last line is `PREP VERIFIED <40-hex>`. The block requires, from **one** `git ls-remote` snapshot of the
authority remote (the constant URL the `ws-accept` checker uses; the clone's `origin` must be that URL), read by exact ref name (a
pattern matches by tail, so an exact-name parse is required), with its exit status checked: `refs/heads/main` is one 40-hex commit;
`afldb-gate-reviewed` names the same commit (peeled `^{}` for the annotated tag; a lightweight tag is read directly, as the checker
reads it); the clone's `origin/main` (the §0 `fetch`) and the clone's `HEAD` are that commit (row 0 reads the approval, the endpoint
pin and the verify packet at the clone's `HEAD`, and `ws-accept` requires the checker checkout to be `main` = tag); `SREV4` and CAND
are ancestors of it (a squash merge, which would orphan `SREV4`, STOPs); and the `scripts/SHA256SUMS` committed at it is the manifest
§0 verified (so the `main` being released ships exactly the staged scripts). Rows 0, 3 and 5 start with `: "${PREP:?}"`, so a shell
in which this block did not pass cannot run them. `PREP` is consumed by P1 (which checks `git ls-remote origin refs/heads/main` =
PREP on the host) and P2 (which STOPs on a failed `git fetch origin` and on `origin/main` ≠ PREP, "unexpected remote drift", and
requires CAND to be an ancestor of PREP); both checks are unchanged, so `main` moving between this block and P2 still STOPs. If
`main` or the tag moves after this block, repeat §0a (and row 0) in a new shell; never type a SHA in its place.

## 1. What CAND changes, and the tested basis

* `17822b29..CAND` changes six non-record files (pinned as one raw-delta digest in P2, `D4_DELTA` `37bfa08a…`): `deploy/release.mjs`
  (blob `7b192a9a`: `--access-hold`, `--not-after`), `deploy/post-install-check.sh` (wording), `tools/maintenance/scheduled-backup.sh`
  (an opt-in status variable; **production's backup units run this checkout copy, so P2 changes the file the nightly units run**;
  with the variable unset the behaviour is unchanged), `tools/maintenance/offhost-pull.sh` (off-host receipt output) and two
  `tests/*.ts` files (`tests/deploy-release.test.ts` is blob `082ef080` at CAND, the ISSUE-378 typings fix). No `src/`, migration,
  package, `next.config.ts`, unit, drop-in or `deploy/server-cluster.mjs` change: SUP_NEW stays `4e8ea9b5…` (blob `c365d465`, the
  same at OLD and CAND).
* The basis P2 enforces: `69538980` (Astra: READY FOR ATTENDED APPLICATION RELEASE) is an ancestor of OLD, OLD of CAND, CAND of PREP;
  OLD's application tree equals `69538980`'s (`TREE_APP` `a8c3623f…`, unchanged); CAND's equals `69538980`'s except the six paths
  (`TREE_APP_D4` `70807dd4…`, unchanged: the six are excluded). All five P2 digests were re-derived on 2 Dec from Git objects
  ([PINS.md](PINS.md) §2, with the commands).
* **Type-check: CAND PASSES.** 1 Dec, owner-authorised DEV run of a clean `git archive` of `a21eeb05` (tar commit id = CAND) after a
  fresh `npm ci`: `npm run typecheck` exit 0 (0 TS errors) and `vitest run tests/deploy-release.test.ts` 64/64
  ([evidence README](evidence/README.md) run 11, `evidence/typecheck/i378tc-fix-run.txt`); the same harness on `18a018d6` still finds the
  five TS2345 errors (run 12). P3's `TC_EVIDENCE` literal names that run and the full CAND, and P3 passes it to
  `release.mjs build --typecheck off-host` (`deploy/release.mjs`:1018 requires evidence "where this exact revision passed
  `npm run typecheck`"). The 2 Dec rerun under the new harness `tc-d4.sh` is recorded in the evidence README.
* Evidence at CAND (DEV, from clean exports; [evidence README](evidence/README.md)): the Phase 4 container harness on CAND's real
  `release.mjs` and these scripts (including operator-form P1/P2/P3/raw-head/rollback scenarios), the release rehearsal (P1–P6
  functions, P2's real fast-forward, real promote/rollback, systemd user units, S9 and the browser runner against a loopback stub, the
  next-morning and readiness scripts on fixtures), the printed §0 block harness, and the type-check harness.

## 2. Sitting date, window, cutoffs and timing: DATED 2026-12-02; the 2 Dec sitting is NO-GO

**Owner input (2 Dec 2026; all times Australia/Melbourne).**
- Sitting date D = `2026-12-02` (Wednesday). Next morning N = `2026-12-03` (Thursday), when the owner reviews the evidence after the scheduled 03:10 pull.
- Window **21:00–23:00**.
- Promotion cutoff **22:00** (`CUTOFF_LOCAL='2026-12-02 22:00'`).
- Restart deadline **22:05** (`RESTART_BY_LOCAL='2026-12-02 22:05'`).
- Latest rollback start **22:45**.

**The literals (at `SREV4`, §0).**
- P1, P2, P3 and `r1-rawhead.sh` carry `SITTING_DATE='2026-12-02'`. Each (raw-head in baseline mode; check mode reads the literal only
  for the dated baseline file name, W1-001) STOPs before any lease, node call or checkout change unless the Australia/Melbourne date of the run is exactly that date (real zone data; F-003). The STOP reads `STOP today is <date> (Australia/Melbourne), not the approved sitting date 2026-12-02`.
- P4 carries the two wall times above and accepts only that exact format (checked before `date -d`, with a round trip). It STOPs unless the restart deadline is after the cutoff and at most 30 minutes after it (F-010), and unless today is the cutoff's date (R2-008). It refuses to promote from 1 ms after 22:00:00.000.
- No value is an argument or an environment variable.
- The re-dated G0 verify packet (§5 item 2) accepts exactly `2026-12-02` and `2026-12-03`.

**Zone check (done on DEV before the bytes were written; reviewer D-008).** On streamanator (tzdata `2026f-0ubuntu0.24.04.1`), `TZ=Australia/Melbourne date -d "<t>" "+%F %T %z %Z"` printed:

```text
2026-12-02 00:00:00 +1100 AEDT
2026-12-02 21:00:00 +1100 AEDT
2026-12-02 22:00:00 +1100 AEDT
2026-12-02 22:05:00 +1100 AEDT
2026-12-02 23:00:00 +1100 AEDT
2026-12-03 03:10:00 +1100 AEDT
2026-12-03 23:59:00 +1100 AEDT
```

Both D and N are +11:00 (AEDT), as the wrapper's fixed `AEDT=39600` requires. The log is `evidence/dated/zone-check-dev.txt`.

**Budget shape: it holds** against the 24 Nov budgets (historical RUNBOOK §2):
- the window is 120 minutes (at least 120);
- the cutoff, 22:00, is the window start + 60 minutes;
- the restart deadline, 22:05, is the cutoff + 5 minutes (P4 enforces at most 30);
- the latest rollback start, 22:45, is the window end − 15 minutes.

**What the scripts enforce:**
- the sitting date (P1, P2, P3, raw-head baseline, P4);
- the cutoff (P4);
- the restart deadline 1–30 minutes after the cutoff (P4 and row 0);
- the approval's fields, including start before the cutoff and end no earlier than the restart deadline (row 0);
- the G0 date (the G0 core and the wrapper).

**What is owner procedure only:**
- The restart deadline 22:05 is **printed** to the owner by P4 (`P4 RESULT PROMOTED … no later than 2026-12-02 22:05`). No clock check enforces it.
- The window start and end, the latest rollback start and the connection exclusions below.

**Connection exclusions.** Streamanator's r2 check connects at minutes :16–:18 (historical RUNBOOK :123), so no new connection may open at minute :16–:18 of any hour:
- inside the window: **21:16–21:18** and **22:16–22:18**;
- **23:16–23:18**, for a rollback or observation that runs past 23:00.

The cutoff (22:00) and the restart deadline (22:05) fall outside these exclusions. A rollback whose R2 (`r1-rollback.sh … verify`) or S9 connection would start at 22:13–22:18 waits until 22:19; the 22:45 limit leaves room. Next-morning row N connections also avoid :16–:18 of every hour (the 03:10 pull on N precedes 03:16).

**The 2 Dec sitting is NO-GO.** The main session determined this at 20:46 AEDT on 2 Dec; it is recorded here and not re-litigated. No row was run, and neither production nor any off-host machine was contacted. The reasons:
1. `review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` is absent (QUALIFY-OFFHOST.md:18: "No machine is qualified today"), and the owner confirms that the live off-host endpoint is unassigned. G0 therefore ends `OWNER VERDICT G0 STOP … qualification=none`, and row 0 STOPs on `endpoint`.
2. With no qualified endpoint there is no qualifying independent off-host receipt for 2 Dec, that is, a linked scheduled 03:10 dispatch to the endpoint on D. The 3 Dec 03:10 pull is next-morning evidence and cannot qualify the 2 Dec G0 retrospectively.
3. Also unmet before the 22:00 cutoff:
   - Astra's review of this dated revision;
   - the owner's reinstall of the re-dated verify bundle (OWNER-PROCEDURE Phase 3);
   - the merge with a merge commit and the tag move (§5 item 5);
   - the owner's §6 approval file.

The record is [SITTING-20261202.md](SITTING-20261202.md). P2 did not run, so row N is not required, and `r1-next-morning.sh preserve` must not be run for 2026-12-02.

**State of these bytes.** They are committed and rehearsed on DEV (evidence README, "Dated packet"). They are **NOT reviewed by Astra, NOT approved and NOT installed, and are usable for no sitting.** After 2 Dec, P1, P2, P3, raw-head baseline and P4 refuse on the date, and G0 accepts only 2 and 3 Dec.

**A replacement date is the owner's choice; this packet proposes none.** Any replacement date means re-dating, which needs all of:
- new script and verify-packet bytes;
- a new `SREV4`, manifest pin, `P_VERIFY` and `P_BUNDLE`;
- the harnesses rerun at the new pins;
- Astra's review;
- a new owner approval.

## 3. Route and identity

Unchanged from the historical RUNBOOK §3. CAND's supervisor blob equals OLD's, so P3b, P5 and rollback verify the same `SUP_NEW` and `SUP_OLD`.

## 4. Procedure (rows that select a script)

Claude runs each arm row with `S='C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb'`, only after §0 printed `SUCC4 VERIFIED`,
only after §0a printed `PREP VERIFIED` in the same shell, only after row 0 printed `READY RESULT PASS`, and only under a new owner approval statement (§6). The owner rows are OWNER-PROCEDURE §A
blocks, as printed there. **Directly after row 0 prints `READY RESULT PASS`**, in the same shell, make the sitting's evidence
directory once: `SIT=~/afldb-d4-sitting-<SITTING_DATE> && mkdir -- "$SIT"` (STOP if it already exists; never reuse an earlier
sitting's directory). So `$SIT` exists before any production row, including a rollback entered from rows 8–12. Rows 13, 14 and R
start with `: "${SIT:?}" &&` and create their own subdirectories in it, refusing one that exists (re-pin r2, R2-004).

**No row is runnable.** The 2 Dec sitting is NO-GO (§2). With this revision merged, the tag moved and the clone at it, row 0 STOPs on
two pending inputs (approval, endpoint); on any day other than 2026-12-02, P1, P2, P3, raw-head baseline and P4 STOP on the sitting date
before any production write, and G0 refuses any date but 2026-12-02 and 2026-12-03. Rehearsal evidence of each refusal:
[evidence README](evidence/README.md).

| Order | Step | Command | PASS line |
|---|---|---|---|
| 0 | **Readiness** (workstation; reads the staged scripts and Git objects of the owner's clone; no network, no writes) | `: "${SUCC4:?}" && : "${PREP:?}" && [ "$(git -C /d/dev/afldb rev-parse HEAD)" = "$PREP" ] && bash "$SUCC4/r1-ready.sh" /d/dev/afldb "$SREV4" "${SM4:0:64}"` | `READY RESULT PASS` (exit 0). In a shell where §0a did not print `PREP VERIFIED`, or with the clone's `HEAD` no longer PREP, the prefix fails and nothing runs. Anything else: STOP before row 1. It checks (re-pin r2) that the staged scripts verify, that their manifest is the digest passed and is `SHA256SUMS` at `SREV4` in the clone (`packet`, R2-001), and that no earlier next-morning cycle is left unclosed (`next-morning`, R2-002); then the four `SITTING_DATE` literals are one real date, the window (same date, restart-by 1–30 min after the cutoff), `TC_EVIDENCE` names CAND, `APPROVAL-<SITTING_DATE>.md` in this directory at the clone's HEAD **being exactly one complete §6 statement and nothing else** (Astra r1, whole file: every field equal to its packet input, see §6; a placeholder, a second statement, fields scattered, any heading or other text before or after the statement, a file that is not plain ASCII or not a regular file, or a verify packet that is not `OWNER-PROCEDURE.md`'s one `P_VERIFY` is `PENDING approval`), `QUALIFIED-ENDPOINT` at HEAD (**pin present** only: whether the endpoint is qualified is G0's to judge at row 1), and that the reviewed G0 core and wrapper accept the sitting date and the next day. With this revision merged by merge commit, the tag moved, the clone checked out at it and no unclosed next-morning marker: `READY RESULT STOP: 2 input(s) pending (approval endpoint)` (rehearsed by printed-check on a fixture clone, evidence README "Dated packet"; not observed in the owner's clone). Before the merge §0a prints `PREP STOP` and the row's prefix refuses, so `r1-ready.sh` does not run |
| 1 | **G0** (owner path) and acceptance | OWNER-PROCEDURE §A `ws-vars`, `ws-kh`, `ws-v7`, `ws-4.6`, `ws-gate-g0` with `G0DATE=<the sitting date>`, `ws-accept` | `GATE ACCEPT RELEASE-G0 GO transport=production` (historical §4.1). **Blocked (§5 items 2, 3, 5; the 2 Dec sitting is NO-GO, §2)** |
| 2 | **H** access hold | §A `adm-hold` with the GO's `access-epoch=` and `boot=` | `PHASE4 HOLD ACTIVE hold-id=<HOLD_ID>` |
| 3 | **P1** serving release and route | `: "${SUCC4:?}" && : "${PREP:?}" && tr -d '\r' < "$SUCC4/r1-p1-precheck.sh" \| $S bash -s -- "$PREP"` | `P1 RESULT PASS`. Before any checkout tool runs it requires: the sitting date; `git status` to **succeed** with empty output; HEAD on `main` and one of 7d92042f, 17822b29 or CAND; the `afldb` service `ActiveState=active` and `NRestarts=0` (otherwise STOP, never PASS) |
| 4 | **Baseline** raw head | `: "${SUCC4:?}" && tr -d '\r' < "$SUCC4/r1-rawhead.sh" \| $S bash -s -- baseline <UNACCEPTED_YEARS>` | `RAWHEAD RESULT baseline PASS` and `RAWHEAD BASELINE WRITTEN …`; it writes `/home/arm/r1-rawhead-baseline-a21eeb05-<SITTING_DATE>.json` (dated, F-006; never overwritten) **only from a passing sample** (Astra r1, R2-012b). A failing sample prints `RAWHEAD RESULT baseline FAIL` and `RAWHEAD DIAGNOSTIC …` and is kept only as `…-<SITTING_DATE>.FAILED-<UTC time>.json`; the baseline path stays free, so the row may be repeated the same day (owner decides). A connection error leaves no file at all |
| 5 | **P2** fast-forward to CAND exactly | `: "${SUCC4:?}" && : "${PREP:?}" && tr -d '\r' < "$SUCC4/r1-p2-ff.sh" \| $S bash -s -- "$PREP" <HOLD_ID>` | `LEASE ACTIVE …`, `origin/main = <PREP>` (the §0a value), `P2 RESULT PASS`, HEAD = CAND. If `git fetch origin` fails, P2 prints `STOP git fetch origin failed (exit …)` and exits 1 before reading `origin/main` (Astra r1 MED 1: a cached `origin/main` is never taken for the remote's); HEAD and the working tree are unchanged |
| 6 | **P3** build CAND | `: "${SUCC4:?}" && tr -d '\r' < "$SUCC4/r1-p3-build.sh" \| $S bash -s -- <HOLD_ID>` | `LEASE ACTIVE …`, `P3 build finished`, `LOG …` (it checks HEAD = CAND and a clean checkout under the lease, then builds with the type-check evidence above) |
| 7 | **P3b** | `: "${SUCC4:?}" && tr -d '\r' < "$SUCC4/r1-p3b-build-check.sh" \| MSYS_NO_PATHCONV=1 $S bash -s -- <LOG>` | `P3b RESULT BUILD PASS a21eeb05c18f-…` |
| 8 | **P4** host gate + promote (owner present) | `: "${SUCC4:?}" && tr -d '\r' < "$SUCC4/r1-p4-gate-promote.sh" \| $S bash -s -- <NEW_ID> <HOLD_ID>` | `PASS sitting date …`, `LEASE ACTIVE …`, both `… ENFORCED …` lines exactly once, `P4 RESULT PROMOTED`. Before the checkout check and the lease it requires today's Australia/Melbourne date to be the date of `CUTOFF_LOCAL` (Astra r1, R2-008), so a leftover unpromoted build is never promoted on another day. On any day other than 2026-12-02 it STOPs: `STOP today is <date> (Australia/Melbourne), not the approved sitting date 2026-12-02; nothing was read or changed` |
| 9 | **Restart** (owner) | §A `adm-use-restart` with `HOLD_ID`, by `RESTART_BY_LOCAL` | `PHASE4 USE DONE hold-id=<HOLD_ID> command-exit=0` |
| 10 | **P5** acceptance, then `release` in the hold session | `: "${SUCC4:?}" && tr -d '\r' < "$SUCC4/r1-p5-accept.sh" \| $S bash -s -- <NEW_ID> <INV> <HOLD_ID>` | `LEASE ACTIVE …`, `TOOLS BOUND …`, `P5 RESULT ACCEPT PASS (1-5)`; `PHASE4 HOLD DRAINED`, `RELEASED`. P5 runs `release.mjs`, `post-install-check.sh` and `revalidate-season.ts` only from a private `git archive` of CAND taken from the checkout's object database and checked against seven sha256 pins, never from the working tree; check 5 (service active, `NRestarts=0`) is a rollback trigger |
| 11 | **Raw-head check** | `: "${SUCC4:?}" && tr -d '\r' < "$SUCC4/r1-rawhead.sh" \| $S bash -s -- check <UNACCEPTED_YEARS>` | `RAWHEAD RESULT check PASS` (it reads this sitting's dated baseline) |
| 12 | **P6** observation | `: "${SUCC4:?}" && tr -d '\r' < "$SUCC4/r1-p6-observe.sh" \| $S bash -s -- <NEW_ID> <INV>` | `P6 RESULT OBSERVATION PASS (4 ticks)` |
| 13 | **S9** (workstation) | `: "${SUCC4:?}" && : "${SIT:?}" && bash "$SUCC4/r1-s9-public-smoke.sh" https://beta.afldb.com "$SIT/s9-promote" <NEW_BUILD> XWruOm_9nLCSMY8nGPqYU` | `S9 CONFIG origin=https://beta.afldb.com mode=live evidence=$SIT/s9-promote …`, then `S9 RESULT PASS`; transcript `$SIT/s9-promote/s9.txt`. The origin is an argument; an inherited `S9_BASE` is refused; curl runs with `-q --noproxy '*'`; `--print-config` as a fifth argument prints the configuration and contacts nothing |
| 14 | **B** browser (owner) | `: "${SUCC4:?}" && : "${SIT:?}" && "/c/Program Files/nodejs/node.exe" "$SUCC4/r1-browser.cjs" https://beta.afldb.com "$SIT/browser" <UNACCEPTED_YEARS>` | `BROWSER CONFIG origin=https://beta.afldb.com mode=live … headless=no cookie-seam=no`, then `VERDICT PASS n/n`. With the live origin `R1_BROWSER_BASE`, `R1_BROWSER_OUT`, `R1_BROWSER_COOKIE`, `R1_HEADLESS` and `R1_PLAYWRIGHT` are refused; an existing output directory is refused before a browser starts |
| 15 | **Owner journal check**, end of P6 (admin session) | the two lines P6 prints (historical §4.2 :470-473) | `JOURNAL PASS rc=0 entries=0` |
| N | **Next-morning backup acceptance** (workstation + owner path; read-only on production), required **whenever P2 ran**, including a sitting deferred or refused after P2 | in order: (1) `: "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" preserve <SITTING_DATE>` (moves the sitting's `~/afldb-r9-accept` to `~/afldb-r9-accept-sitting-<SITTING_DATE>`, never overwriting, and starts an empty one; Astra r1: `<SITTING_DATE>` must be the `SITTING_DATE` literal of the staged P2, any other date is refused, exit 2, nothing moved); (2) the owner's §A `ws-vars`, `ws-kh`, 4.4, 4.5 and 4.5a afresh, transferring this morning's 4.4 and 4.5 files, then `ws-v7` and `ws-4.6`; (3) `: "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" check`; (4) §A `ws-gate-g0` with `G0DATE=<the next day's date>` and `ws-accept`; (5) `: "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" classify <the next day's date>`; (6), whatever (5) said, once the owner has read it: `: "${SUCC4:?}" && bash "$SUCC4/r1-next-morning.sh" close <the next day's date>` (moves the morning's `~/afldb-r9-accept`, marker included, to `~/afldb-r9-accept-morning-<the next day's date>`, never overwriting, and leaves none, so a later sitting starts afresh; re-pin r2, R2-002) | (1) `NEXT-MORNING PRESERVED …`; (3) `NEXT-MORNING EVIDENCE FRESH` (otherwise `EVIDENCE STOP`: stale or missing owner evidence, repeat (2); **not** a backup failure); (5) `NEXT-MORNING RESULT PASS: GATE ACCEPT RELEASE-G0 GO transport=production …`. Astra r1 (MED 2): steps (4)–(6) take **exactly** the next calendar date after the preserved sitting (derived by the script from the marker; month and year ends included); `classify` or `close` with any other date STOPs, exit 2, and changes nothing. PASS also needs g0.txt to hold exactly one `OWNER VERDICT ` line, the `OWNER VERDICT G0 PASS transport=production` line, with exactly one `date=` equal to that date and `g0a-at=` equal to the GO line's `verdict-at=`; a missing or ambiguous verdict or date is `RESULT EVIDENCE` (repeat the gate), and a valid GO for another day is `RESULT WRONG-DATE` (not an acceptance, not a failure: owner). `RESULT BACKUP FAILURE` (a failed backup check with the wrapper's authenticated STOP verdict) is an incident for ISSUE-352 before any further sitting; `RESULT BLOCKED` (the gate never judged the backup: date not accepted or no qualified endpoint), `RESULT EVIDENCE` and `RESULT UNCLASSIFIED` go to the owner. (6) `NEXT-MORNING CLOSED …`; until it runs, row 0 of any later sitting STOPs (`PENDING next-morning`). A retry of (2)–(5) on the same morning needs no close. Not required for 2 Dec: P2 did not run, so row N does not apply and `preserve` must not be run for 2026-12-02 ([SITTING-20261202.md](SITTING-20261202.md)) |
| R | **Rollback** (historical §6) | R1: `: "${SUCC4:?}" && tr -d '\r' < "$SUCC4/r1-rollback.sh" \| $S bash -s -- links`; after the owner's bare restart, R2: `… -- verify <INV> <NEW_BUILD>`, then `: "${SUCC4:?}" && : "${SIT:?}" && bash "$SUCC4/r1-s9-public-smoke.sh" https://beta.afldb.com "$SIT/s9-rollback" XWruOm_9nLCSMY8nGPqYU <NEW_BUILD>`. If R1 STOPs with `… tools cannot be bound` (CAND's objects missing, `mktemp`/`tar` failure, or a pin mismatch; nothing was run), the owner decides between freeing `/tmp` and repeating R1, or a named manual `release.mjs rollback --attended --to 7d92042fd110-XWruOm_9nLCSMY8nGPqYU --ledger-head 118_fixtures_unconfirmed_participants.sql` from a checkout that passes `r1_at_cand` (re-pin r2, R2-013) | as historical §6. `current` must be a `a21eeb05c18f-*` release and the target the retained `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`; `links` and `verify` run `release.mjs`, `post-install-check.sh` and `revalidate-season.ts` only from the bound copy of CAND (as P5), so a drifted or moved checkout cannot change what runs; `verify` requires `<NEW_BUILD>` to be the BUILD_ID of `previous` (F-008) |

### 4a. Stop boundaries: what can already have been written when a later row refuses

A refusal at a later row does not undo an earlier row. The writes that can precede a refusal, and what each requires:

| Row that wrote | What it leaves | If a later row refuses |
|---|---|---|
| 0, 3, 7, 12, 13 (print-config) | nothing on production | — |
| 1 | the owner's workstation evidence (`~/afldb-r9-accept`) and the verifier's own records (OWNER-PROCEDURE §A) | nothing to undo; row N's `preserve` keeps them |
| 2 | the access hold on production | release or drain it as OWNER-PROCEDURE §A prints |
| 4 | `/home/arm/r1-rawhead-baseline-a21eeb05-<SITTING_DATE>.json` (a passing sample only) | stays; a later sitting uses its own dated file |
| 4 failing | only the diagnostic `/home/arm/r1-rawhead-baseline-a21eeb05-<SITTING_DATE>.FAILED-<UTC time>.json` (none after a connection error); an existing baseline is unchanged | stays as evidence; the baseline path is free, so row 4 may be repeated the same day (owner) |
| 5 refusing at its fetch | at most what the failed `git fetch origin` itself left (partial objects); P2 reads no ref after it and moves neither HEAD nor the working tree | nothing to undo; no row N (P2 did not move HEAD) |
| 5 refusing after its fetch | `git fetch origin` has updated the checkout's objects and remote-tracking refs; HEAD and the working tree are unchanged | nothing to undo; no row N (P2 did not move HEAD) |
| 5 | the production checkout fast-forwarded to CAND, which changes the `scheduled-backup.sh` the nightly backup units run | **row N is required the next morning**; the checkout stays at CAND (a start state for the next sitting) |
| 6 | an unpromoted `releases/a21eeb05c18f-<BUILD_ID>`, its build log, the build script `/home/arm/r1-build-<TS>.sh` and its tmux session | stays unpromoted (obsolete; recorded); the script and session are the owner's to remove |
| 9 | the restart: the new release is serving | as row 8 promoting |
| 10 | two `events.log` `status-pass` lines, the email-intake POST and the season cache expiry (`r1-p5-accept.sh` header) | stay; a rollback re-expires the cache (row R2) |
| 11 | nothing on production (it reads the dated baseline) | — |
| 8 refusing (cutoff passed, restart-by more than 30 min after the cutoff, not the sitting date, the checkout not a clean CAND, host gate) | before it switches any link: `current`/`previous` unchanged | no rollback; rows 4–6's writes stay as above and row N applies |
| 8 promoting, then a rollback trigger | `current` = the new release | rollback (row R), then row N. Triggers: P5 checks 1, 2, 3 and 5 (P5 prints `NOT a rollback trigger` for check 4); a failed S9 or browser verdict, or a failed P6 or raw-head check, is decided with the owner |

## 5. Pending owner inputs and blocking dependencies (nothing here is chosen by this packet)

0. **Type-check evidence: RESOLVED by D4 amended (2 Dec).** The owner chose (a), a new candidate that fixes the five test typings:
   `a21eeb05` passes `npm run typecheck` (run 11); P3's `TC_EVIDENCE` names it. The scoped-evidence alternative (b) is withdrawn.
   AFLDB-ISSUE-378 is resolved.
1. **Sitting date and window: DATED (2 Dec), and the 2 Dec sitting is NO-GO** (§2).
   - The owner supplied 2026-12-02, 21:00–23:00, cutoff 22:00 and restart deadline 22:05. The six literals carry them in new bytes at `SREV4` `3ba4f3ea…` (§0); the harnesses were rerun at the dated revision (evidence README, "Dated packet").
   - A replacement date is the owner's choice and means re-dating (§2).
   - Fixed in this revision, from the 1 Dec independent review's script items:
     - F-001: header run lines;
     - F-003: the sitting-date literal;
     - F-006: the dated baseline file;
     - F-007: the stale browser label (the output directory is now an argument);
     - F-008: the rollback `verify` bound to `previous`;
     - F-010: the 30-minute proximity bound;
     - F-011: the `: "${SUCC4:?}" &&` row prefixes.
   - F-012 (P1 live pins in PINS.md) stays open, because the live values can be read only on the day (PINS.md §4).
   - The 2 Dec independent review of the delivered packet (R2-001…R2-014) is answered in re-pin r2 (evidence README, "Re-pin r2").
2. **G0 gate date: re-dated in place in the verify bundle (2 Dec); not installed and not reviewed.**
   - `review-fixes-r7-20261128/verify/bundle/g0-core.sh`:18 and the wrapper `verify/afldb-verify-call.sh`:378 accept exactly `^(2026-12-02|2026-12-03)$`.
   - The comment on the wrapper's `AEDT=39600` (:91) names both dates. Both are +11:00 AEDT (DEV zoneinfo, §2). Daylight time ends in early April 2027, so any later re-dating must check the offset again.
   - The wrapper's `BUNDLE_SHA` (:84) and both manifests were regenerated only by `verify/build-sums.sh`, then `--check` (F-003). The new pins are `P_VERIFY` `1064e0166e3abc38f952ee37449b8ba04c47665984d789a93f0b68fa3b0d5be7` and `P_BUNDLE` `4f80528ebd6087b18ab4f29f47a40b8d8c6776a4b27f82015ea09f35b9b5c820`, at `REV` `3ba4f3eac1373cfbc518ba3af644bb8da317d19f`.
   - `OWNER-PROCEDURE.md` carries them at every pin site, plus a history note (F-004). Its other four pins are unchanged at `REV` (F-005 checks, evidence README).
   - **Superseded 4 Dec 2026 (qualify-before-sitting; PREPARED, NOT REVIEWED, NOT INSTALLED):** `g0-core.sh` is date-independent (any real date, only on that Melbourne day) and `candidate-g0` accepts any real date in 2026–2030; the wrapper's release rule still accepts exactly 2026-12-02 and 2026-12-03, so row 0's `g0-date` check (`r1-ready.sh`) reads the same result. `REV`, `P_VERIFY` and `P_BUNDLE` in `OWNER-PROCEDURE.md` move to `c911a53e…`, `f0b2da80…` and `a3682630…`. A future re-dating changes only the wrapper's release rule (:394 at `c911a53e`) and `P_VERIFY`; the installed bundle stays. Record: `docs/v2/evidence/qualify-before-sitting-20261204/README.md`.
   - Still needed: Astra's review, then the owner's reinstall (OWNER-PROCEDURE Phase 3). G0 refuses an installed bundle that was not reinstalled.
   - Left unedited as records: the r9–r12 `offhost/tests/r*q-wrapper-test.sh` (`D=2026-11-25`) and the `test-gate-accept*` suites no longer run against the HEAD wrapper.
   - `a2-core.sh` (same blob, :174) and `r6-pre-verify.sh` (2026-11-25) are R6's and are unchanged. R6 stays NO-GO.
3. **Qualified off-host endpoint.** `review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` is absent, which is the fail-closed state:
   G0 answers `qualification=none` and STOPs, and row 0 STOPs. Creating it is Stu's qualification act (QUALIFY-OFFHOST.md), which includes a
   genuine scheduled 03:10 transfer to the endpoint. This is the first NO-GO reason for 2 Dec (§2).
4. **Owner installs and Phases 0–4** of OWNER-PROCEDURE, unchanged.
5. **Authority after merge.** `ws-accept`'s checker requires `refs/heads/main` and `afldb-gate-reviewed` to name one commit and the
   checker checkout to be it. Merging this branch moves `main`; the owner must then move the tag to the new `main` (or `failed=authority`),
   and again after every later commit to `main` (the approval file included), and check out that commit in the clone `/d/dev/afldb`
   (§0a requires the clone's `HEAD` = `main` = the tag). Merge with a merge commit only: a squash makes `SREV4` unreachable from `main`
   and voids §0 (§0a STOPs on it).
6. **R6 scripts** still bind 17822b29 release ids and 25 Nov: R6 stays NO-GO and needs its own amendment.
7. **Live production state** assumed from the 24 Nov record and re-checked only on the day by P1/P2: checkout at OLD (or 7d92042f/CAND),
   `current`/`previous` links, the leftover unpromoted `17822b29e6de-dbJRijbyEKVd4WDNTmOju` (obsolete; P1 records it).
8. **Astra's review** of this packet, and a new owner approval statement naming `SREV4`, the manifest pin and the window. Recorded
   2 Dec (owner, via the main session): Astra gave **OVERALL: PASS** for the prepared, unapproved packet at `585a606d` (PR #7 head,
   merged as `d28d7160`) and confirmed CAND `a21eeb05`. That verdict covers the undated packet only; the dated revision prepared from
   `d28d7160` (§0a and the dated literals) is new bytes and **needs Astra's review** before the owner's §6 approval. Not given before the 2 Dec cutoff (NO-GO reason 3, §2);
   the dated revision is usable for no sitting, so a replacement date needs a re-dated revision and Astra's review of that.

## 6. Owner approval statement (template only; not approved)

Recorded, when given, as `APPROVAL-<SITTING_DATE>.md` in this directory (row 0 reads it at the clone's HEAD). **The file is exactly
the four lines below, with every `<…>` filled, and nothing else** (only line wrapping and surrounding whitespace may differ): no heading, no quotation marks, no label, no note and no decision
line before or after it.

```text
I approve the attended release of CAND a21eeb05c18f9885bb7fc7605e056a92201f23de on <date> between <start> and <end>
Australia/Melbourne, with promotion cutoff <CUTOFF_LOCAL> and restart deadline <RESTART_BY_LOCAL>, using the successor scripts at
SREV4 <40-hex> with manifest <64-hex>, G0 by my owner path with the reviewed verify packet <P_VERIFY>, inside an access hold.
Production release only; R6 and the reboot are not approved.
```

Until every `<…>` is filled by Stu and §5 items 1–5 are met, the release is NO-GO. Explanatory notes, context, conditions and
instructions for the sitting (the kind `APPROVAL-20261124.md` carried) go in the sitting record `SITTING-<YYYYMMDD>.md` (§7
substitution above), never in the approval file.

How row 0 reads it (Astra r1 MED 3, whole-file form; engineering form, for the owner to confirm, wording unchanged). The file must be
committed as a regular file (not a symlink) in **plain ASCII**: printable characters, tabs and line breaks only (CRLF is fine; a
UTF-8 byte-order mark, UTF-16, a non-breaking space or any other byte is `PENDING approval`, with its own message; Windows
PowerShell 5.1 `Out-File -Encoding utf8` writes a byte-order mark, so use an editor that saves plain text). Row 0 then normalises the
**whole file** (CR removed, tabs and line breaks made spaces, runs of spaces made one, leading and trailing whitespace dropped; nothing
else is removed) and requires the result to **be** the statement above, case for case, anchored at both ends. Line wrapping and
surrounding blank lines or indentation are therefore free; any other text in the file, before, after or inside the statement
(backticks included), is `PENDING approval`, whatever it says. The template prints no heading, so a heading is refused too. `<date>` is the sitting date `YYYY-MM-DD` and must equal the
four `SITTING_DATE` literals; `<start>` and `<end>` are Australia/Melbourne `HH:MM` on that date (no packet literal holds them: row 0
requires start before end, start before the cutoff time and the restart deadline no later than the end; the 24 Nov budget shape in
§2 is not enforced); `<CUTOFF_LOCAL>` and `<RESTART_BY_LOCAL>` are P4's literals exactly (`YYYY-MM-DD HH:MM`); `SREV4` and the
manifest are the §0 values; `<P_VERIFY>` is the sha256 of `review-fixes-r7-20261128/verify/SHA256SUMS` at the clone's HEAD (the
packet row 0's G0-date check reads), and it must also be the one `P_VERIFY=` value in `review-fixes-r8-20261128/OWNER-PROCEDURE.md`
at the clone's HEAD, the reviewed pin that `ws-gate-g0` and `ws-accept` pass (review A1-002; a re-dated verify packet updates both,
§5 item 2). Also refused: any `<…>` or `PENDING` left in the file, a second statement, and a reworded, partial or split sentence. Row
0 checks the text's form and fields; it cannot prove who wrote it.
