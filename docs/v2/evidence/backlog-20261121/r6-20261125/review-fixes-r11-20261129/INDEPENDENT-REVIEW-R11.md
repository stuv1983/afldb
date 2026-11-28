# R6 r11 independent review (draft PR 5)

Reviewed head: `8434f2e6e3733d0dc297a665b4007e97ca5099f0` (pin commit; `git diff --name-only bd17aa8b 8434f2e6` outside `evidence/`
is `OWNER-PROCEDURE.md` only, placeholders replaced by values). Base of the round: `233a7ec9`. Reviewer: independent agent, did
not write any of this work. Date: 2026-11-28 21:19-21:40 UTC.

Nothing in the repository was edited. Production (209.38.87.252, alias `afldb`) was never contacted. GitHub was contacted only by
read-only `git ls-remote` (directly, and through the checker's own production path). DEV (streamanator) was used for three short
SSH sessions under the `D:/tmp/r11-devssh.lock` lock: two disposable `--network none` containers (label `r11rev.run=1`, residue 0)
and the printed `enrol` function (two connections, 8 s apart).

Paths: `R7..R11` = `docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r{7,8,9,10,11}-…`. `OP` = `$R8/OWNER-PROCEDURE.md`,
`QO` = `$R9/offhost/QUALIFY-OFFHOST.md`, `CHK` = `$R9/accept/afldb-gate-accept.sh`, `P4` = `$R10/phase4/afldb-phase4.sh`,
`PLAN` = `docs/v2/evidence/backlog-20261121/ATTENDED-PLAN-R6-20261125.md`, `RB` = `docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md`.

## 1. Verdicts

| # | Requirement | Verdict |
|---|---|---|
| 1 | Revocation effective at acceptance | **MET** for the checker checkout and the pin (as the requirement is worded). One adjacent gap, F1 (MED): the export that ran the wrapper is not bound to the reviewed revision, and the documents say it is. |
| 2 | Qualification from a fresh workstation | **MET** for OP §A and QO §3a. LOW findings F11, F15. |
| 3 | Access change after confirmation | **MET** at the tooling level, with the unserialisable release steps identified and left to D3. LOW findings F6, F7, F9, F14. |
| 4 | Installation instructions as printed | **PARTLY**. OP §A and RB §4.1a use the reviewed pin table and the workstation blocks pass as printed. Not met: PLAN still gives r10 pins as current (F2), NG-PRE has no as-printed block (F3), `ADM` cannot work on a clean workstation (F4), the r11 README's Case 4 record is an unfilled placeholder and no passing printed-command run exists at the review head (F5). |
| also | Harness success distinguished from each caller's exit | **MET** |
| also | Whole-A-2 STOP kept separate from backup attribution | **MET** |
| also | Cases 1 (receipt) and 4 (Phase 4 selection/recovery) not regressed | **MET** on the committed evidence (not re-run by me) |

## 2. Evidence per requirement

### Requirement 1

Read: `CHK:334-390` (part i), `CHK:392-414` (part g), `OP:192-205` (`ws-accept`).

Ran (my own script `work/auth.sh`, log `auth-rehearsal.log`): a disposable bare `file://` remote and clones holding the real
checker bytes at their real paths. Each run executes the **printed `ws-accept` block** (extracted from `git show 8434f2e6:OP`) with
only ` --rehearsal --now … --authority-remote file://…` appended to the checker's command line.

| Run | Situation | Result |
|---|---|---|
| 1 | clone and export at reviewed A | `GATE ACCEPT REHEARSAL RELEASE-G0 GO … pin-rev=A checker-rev=A authority-record=A`, accept.exit=0 |
| 2 | pin revoked at reviewed B; clone and export still at A | `NO-GO failed=authority … stale checkout: checker HEAD A is not the reviewed B`, exit 1 |
| 2b | same, without the authority flag (r10 behaviour) | GO (the gap r11 closes) |
| 2c | clone fetched B and the moved tag, HEAD still A | `failed=authority` stale checkout, exit 1 |
| 2d | clone updated to B, export A | `failed=pin` (HEAD has no pin), exit 1 |
| 3 | pin superseded at B′; clone at A | `failed=authority`, exit 1 |
| 3b | positive control: clone, export and inputs at B′ | GO with `checker-rev=B′ authority-record=B′`, exit 0 |
| 3c | clone B′, export and inputs A | `failed=pin` (pin differs from HEAD's), exit 1 |
| 4 | checker files copied out of the clone | `failed=authority` (not in a git work tree) |
| 5 | production mode with `--authority-remote` | usage, exit 2 |
| 6 | production mode with `AFLDB_ACCEPT_AUTHORITY_STUB`, everything agreeing | `ACCEPT authority FAIL stub: …never gives GO` |
| 7 / 7b | revoked at D, clone at B′; then `url.<stale mirror>.insteadOf` set in the clone | stale checkout; then `authority unreachable: git configuration … rewrites the authority remote` |
| 9 / 9b | checker edited in the clone | block stops at `sha256sum -c` (no `accept.txt`, exit 1); run directly: `not the checkout's committed bytes` |
| 10 / 11 | main past the tag; remote deleted | `unreviewed tip`; `authority unreachable: git ls-remote exited 128` |
| **8** | **wrapper superseded at reviewed W, pin unchanged; clone at W, export and `--pin-rev` still B′** | **GO**, exit 0 (finding F1) |

I could not make a stale or stray-edited r11 checker say GO. Also ran:

* the repository's own suites in a scratch clone at 8434f2e6: `test-gate-accept-r11.sh` → `GATE ACCEPT TESTS RESULT PASS cases=106`
  (`accept-suite.log`); the claims 106/106 reproduce;
* the printed `ws-accept` block in **production mode** from a scratch clone (`run1-correct.log`): the checker reached GitHub and
  printed `ACCEPT authority FAIL the review record refs/tags/afldb-gate-reviewed is absent on the authority remote`, accept.exit=1.
  So the production authority path does run against GitHub and STOPs today, as the README says (D1);
* production mode through a dead proxy: `authority unreachable: git ls-remote exited 128`; with `GIT_SSL_NO_VERIFY=1`: refused;
  with `GIT_SSL_NO_VERIFY=` (empty): **not** refused (F10) (`production-authority-probes.log`).

GO prints `pin-rev=… checker-rev=… authority-record=…` (seen in runs 1, 3b, 8). The production GO path itself cannot run before
D1 and has never run.

### Requirement 2

Read: `OP:136-175` (`ws-v7`, `ws-kh`), `QO:140-175` (`q-vc`, `q-enrol`, `q-candidate`), the wrapper diff (`--known-hosts`).

Ran:

* `ws-vars`, `ws-stage`, `ws-v7` (PINREV=REV), `q-vc` as printed, one bash process, scratch HOME, scratch clone (`run1-correct.log`):
  every line PASS; `V7` and `VC` set; `qualification pin sha256 none`.
* the printed `enrol` function (cut from `ws-kh`) with Windows OpenSSH against streamanator (`enrol-as-printed.log`): wrong
  fingerprint → `STOP … nothing enrolled`, rc 1, file 0 bytes; the fingerprint recorded in the r11 evidence → `PASS enrolled`,
  one line, `ssh-keygen -lf` matches. The line carries one CR byte (Windows OpenSSH); the wrapper strips CR when it reads the file.
* `r11q-wrapper-test.sh`: `R11Q LOCAL RESULT PASS (65 tests)` reproduced (`r11q.out`).

Not re-run: the DEV scenario `o` (candidate-version/candidate-g0 exit 3 from an empty file). I read its transcript
(`$R11/evidence/verify/r7v-tbd17aa8b/tbd17aa8b-o-fresh-workstation.txt`): o1 exit 1 before enrolment, o3 wrong fingerprint STOP,
o5 and o6 exit 3 with `CANDIDATE EVIDENCE … COMPLETE` and no `OWNER VERDICT`.

`V7` is defined once (`ws-v7`), used by `ws-3.13`, `ws-4.6` and `ws-gate-g0` (G0 and confirm); the checker runs from `CK`. A STOP
in `ws-v7` unsets `V7` and `PINREV` (then `ws-accept` exits 2 on the empty `--pin-rev`).

### Requirement 3

Read: `P4:131-186` (lock, `lock_refused`, lock taken at line 185-186 for apply, backout and invalidate before any other check),
`P4:590-665` (hold, hold-status), `OP:598-644`, `RB` row H, `PLAN:280` (E-1).

Ran on DEV as root in disposable containers, real `afldb-phase4.sh` bytes (`sha256sum -c` OK, phase4 pin `7420e35d…`), my own
scenario scripts (`dev-hold-scenarios.log`, `dev-hold-scenarios-2.log`):

* **Change first:** `invalidate` then `hold --epoch <old>` → `PHASE4 HOLD REFUSED: VOID …`, exit 1; with `-- COMMAND` the command
  did not run; the lock was left free.
* **Consumption first:** hold ACTIVE, then `invalidate` → `REFUSED: an access hold is active`, exit 1, epoch file and
  `changes.log` unchanged; `hold-status --hold-id` exit 0; another id → MISMATCH exit 1; a second hold refused; `release ` (trailing
  space), an empty line and `RELEASE` do not release; `release` → `RELEASED … refused-changes=1`; the change then passes.
* **Interrupt and retry:** TERM, INT and HUP to the real hold process → `RELEASED … interrupted=<sig>`, exits 143/130/129, record
  removed, a change proceeds, the old GO is then VOID. `kill -9` → stale record reported, a retry is ACTIVE with a new id, and
  `hold-status --hold-id <old id>` fails (so a bracket cannot be faked across a killed hold).
* **Action as child:** a change during the action is refused; exit 7 propagates; `kill -9` of the hold during the action keeps the
  lock until the action exits.
* **Race stress, 60 rounds, both start orders:** hold ACTIVE 17 times (the concurrent change refused all 17 times, the action read
  the hold's epoch before and after), VOID 15, lock-busy 28, **0 violations**.
* Epoch file rewritten by hand during a hold: `hold-status` FAIL exit 1, release exit 4.

Two checks in my first run and one in my second failed because of my own harness (I signalled a wrapper subshell, and I matched
the word `RELEASED`, which the `PROTECTS` line also contains). The second run signals the real process and passes.

Not run by me: `apply` and `backout` under a hold (the pinned base image has no sudo package and I used no network). They take the
lock at the same line as `invalidate` (`P4:185-186`), and the committed runs cover them (`$R11/evidence/phase4/tbd17aa8b-summary.txt`,
38/38; procedure harness `hold-blocks-backout`, `hold-void-after-change`).

Time limits: `git log -S` confirms `MAXEV=10800`, `MAXCHK=3600` and `SKEW=300` first appear in `89e09ba4`, and `MAXCF=600` in
`67c80882`; the r9 review text does say "within a few hours" and "for example 2 h"; R2-3 in the r10 review records the gap, not
the value. All four are labelled "proposed default pending owner acceptance" (`$R11/README.md` 'Time limits', `OP:24-26`,
`OP:644-645`). Expiry is kept separate: the hold checks no time (see F6 for the consequence).

The unserialisable action is identified: release P2–P5 and the restart run outside the hold's process tree; marked PENDING STU'S
DECISION in `OP:638-643` and `RB` row H; no exclusive maintenance interval is recorded as approved.

### Requirement 4

* Pin table: I recomputed all six `SHA256SUMS` digests and the wrapper's `BUNDLE_SHA` at `bd17aa8b` and at `8434f2e6`; they equal
  `P_BACKUP … P_ACCEPT` in `OP:49-55` and §0. `sha256sum -c` passes in a Windows working tree (`.gitattributes` forces LF).
* The workstation blocks pass as printed (above). `ws-accept` with an edited checker stops and leaves no `accept.txt`.
* `OP` 3.8 and 3.13, and `RB` §4.1a, now point to the pin table; `$R10` is set in `ws-vars` and `adm-vars` before first use.
* I did not run the `adm-*` blocks. The only printed-command run committed at the review head is `dev1`:
  `PRINTED COMMANDS RESULT FAIL`, against a throwaway document commit. A passing run (`final1`, doc-rev 8434f2e6) exists only in
  the later local commit `a8124db5` (see F5).
* The gaps are F2, F3, F4, F5, F15.

### The "also" items

* Harness vs caller: every harness line names the caller's exit, e.g. `[HARNESS] CHECK o5-candidate-version: PASS (expected wrapper
  exit 3; a harness PASS here is on an expected NONZERO wrapper exit)`; `authority-rehearsal.sh` and `pc-run.sh` print their own
  result line separately.
* A-2: scenario c prints `OWNER VERDICT A2 STOP … backup-origin=attributed … exit=1`; `CHK:263` refuses an A2 STOP whatever
  `backup-origin=` says.
* Cases 1 and 4: the verifier bundle digest is unchanged from r10 (`P_BUNDLE 059f2ad4…`), receipt scenario m passes at bd17aa8b,
  and the 26 r10 Phase 4 scenarios are inside the 38/38 run.

## 3. Findings

### F1 (MED) Acceptance does not bind the export that ran the wrapper to the reviewed revision
`CHK:392-414` (`:407` ancestor test); `QO:244-250`; `OP:712-714`.
The checker binds the pin's bytes and requires `--pin-rev` to be an ancestor of the reviewed commit. It never looks at the wrapper.
**Scenario (my run 8):** a reviewed commit W fixes the wrapper and leaves the pin alone; the owner updates `CK` to W but keeps the
old `V7` export (an open shell, `ws-v7` not repeated). `ws-accept` prints GO with `checker-rev=W`, although 4.6, G0 and the confirm
ran from superseded wrapper bytes. OP:712-714 admits the checker binds only the pin and leaves the wrapper to `ws-v7`, which a kept export never repeats. QO says "every reviewed change take[s] effect at acceptance" and "an export still at the old
commit gives `failed=authority`"; both are untrue for the export.
**Fix:** in part (g)/(i) require `git rev-parse "$PFULL:$R7/verify"` = `HEAD:$R7/verify` (and the same for `$R9/offhost`), so a
`--pin-rev` whose wrapper tree differs from the reviewed one is NO-GO; apply it to ng-pre too by taking the export revision as an
argument. Correct the two sentences in QO.

### F2 (MED) The R6 plan still presents r10 pins and an r10 `V7` as current, and prints the gate calls without `--known-hosts`
`PLAN:958` (r10 revision `6d0e75ad…`, `e253e975…`, `8bed5629…`, `6d49ce2a…`, ending "The r9 values are superseded"), `PLAN:1003-1008`
(`V7` "r10: at `6d0e75ad…`", then `bash "$V7/afldb-verify-call.sh" version`), `PLAN:124` (A-2), `PLAN:127` (A-4r7), `PLAN:945`.
r11 changed only the E-1 and NG-PRE rows of the plan. RB had the same passages struck through; the plan did not.
**Scenario:** the owner follows the plan's own A-2 row, which sends him to "the r7 note of the last amendment" for `$V7`: he
exports r10 bytes. With F1, the checker cannot tell.
**Fix:** strike the r9/r10 values in the plan as RB does, point items 1–4 at the reviewed pin table and §A, and make A-2 and
A-4r7 name the §A blocks.

### F3 (MED) NG-PRE has no command block that can be run as printed
`OP:188-189`, `OP:198`; `PLAN:340`.
§A says "Nothing else is to be edited", but for NG-PRE the owner must rewrite `ws-gate-g0` from a prose sentence containing `…`
and hand-edit three options of `ws-accept`. The arguments (`CURRENT_ID`, `R4`, `WINDOW`, `TUESDAY`, `ATTESTED`) are not set by any
§A block.
**Scenario:** on the reboot day the owner edits the release block under time pressure; a slip is fail-closed (the checker wants
`mode=a2`), but the 10-minute confirm limit then expires and the gate is lost.
**Fix:** print `ws-gate-ngpre` and `ws-accept-ngpre` blocks with input lines for the seven arguments.

### F4 (MED) `ADM` cannot work from a clean workstation, and no rehearsal ran it
`OP:387-397` (definition), `OP:82`, `OP:124`, 4.5a.
`ADM` uses `-F none`, `StrictHostKeyChecking=yes`, the **default** `~/.ssh/known_hosts` and `HostKeyAlias=<name>`, where `<name>`
is "the name under which `~/.ssh/known_hosts` already holds production's key". A clean workstation has none, so 1.11, `ws-send`,
`ws-sendkey` and 4.5a all stop (fail-closed). The printed-command harness replaced `ADM` with a stand-in. `ws-kh` is placed after
the blocks that need `ADM`.
**Fix:** run `ws-kh` before 1.11 and define `ADM` with `-o UserKnownHostsFile="$KH" -o GlobalKnownHostsFile="$KH"` against
`$PROD_ADDR`, without `HostKeyAlias`.

### F5 (MED) The r11 record is unfinished at the review head
`$R11/README.md:8` (`@@RESULTS@@`), `$R11/README.md:109` (`@@CASE4@@`); `$R11/evidence/printed/dev1-summary.txt` (last line FAIL).
The Case 4 section is an unfilled placeholder. At 8434f2e6 the only printed-command evidence is a FAIL on a throwaway commit. The
PASS run sits in `a8124db5`, which is after the reviewed head, is not on GitHub (`origin` branch is still `233a7ec9`), and still
leaves both placeholders.
**Fix:** fill both sections, cite `final1`, and name the new head for review.

### F6 (LOW) Nothing bounds or checks the GO at consumption
`P4:26-31`, `P4:617-650`.
`hold` accepts any epoch and boot equal to the live values. A GO of any age on the same boot and epoch can be consumed, more than
once, and so can values copied from the 4.4 file with no GO at all.
**Fix:** take the GO line (or its `checked-at=`, `checker-rev=`, `authority-record=`) as arguments, refuse a line without the r11
fields or older than a proposed limit, and log the consumption.

### F7 (LOW) A hold whose input is not a terminal prints ACTIVE and releases at once
`P4:649`. Observed: `hold … < /dev/null` → `ACTIVE`, `PROTECTS`, `RELEASED`, exit 0.
**Scenario:** the block is run through `ADM '…'` or a script; the transcript shows ACTIVE, nothing is held.
**Fix:** without a COMMAND, refuse when stdin is not a tty.

### F8 (INFO) `hold -- COMMAND` releases when the command returns, not when its work ends
Observed with a detaching command: a change passed while the detached work still ran. OP states this for `systemctl reboot`.

### F9 (LOW) A hung hold session blocks the back-out with no printed way to clear it
`P4:170-181`; `OP:659-661`. A half-open SSH session keeps the hold, and the back-out (the recovery path) is refused until that
process dies. The refusal names the hold-id but not the pid; the Back-out section does not mention it.
**Fix:** print the pid and "from [CON]: `kill <pid>`, then repeat" in the refusal and in the Back-out section.

### F10 (LOW) The TLS guard misses an empty `GIT_SSL_NO_VERIFY`
`CHK:364` tests `${GIT_SSL_NO_VERIFY:-}`; git disables verification when the variable merely exists. Observed: the checker
proceeds. `GIT_SSL_CAINFO`, `http.sslCAInfo` and proxies are not considered either.
**Fix:** `unset GIT_SSL_NO_VERIFY GIT_SSL_CAINFO GIT_SSL_CAPATH` with the other git variables at `CHK:90-91`, or test `+x`.
(I did not demonstrate the bypass against a TLS interceptor.)

### F11 (LOW) `q-enrol` continues after its STOP, and `enrol` is tied to the block that empties `$KH`
`QO:158-159`; `OP:154-164`. `[ -f "$KH" ] … || echo STOP` is followed by `enrol` on the next line regardless. `enrol` is defined
only in `ws-kh`, whose first line truncates `$KH`: a new shell that needs `enrol` must rerun `ws-kh`, which drops every enrolled
key and contacts production again.
**Fix:** define `enrol` in `ws-vars`; create `$KH` only when absent; chain the `q-enrol` lines with `&&`.

### F12 (LOW) D1 does not say how to merge, and a stale `CK` is found only at the end
`OP:68` requires `REV` (`bd17aa8b`) to exist in the clone. A squash or rebase merge of PR 5 followed by a fresh clone gives
`STOP 2.1.1`. Separately, `ws-vars` does not check `CK` against the authority, so a stale clone surfaces only at `ws-accept`,
after the gate call.
**Fix:** state "merge commit" in D1 (or re-pin after merge); add a read-only authority preflight to `ws-vars`.

### F13 (LOW) "Immediately" conflicts with the connection rule
`OP:309-313` (at least a minute between new connections) against `OP:182-186` (G0, then the confirm at once). A firewall refusal of
the confirm call costs 10 minutes against a 10-minute limit.
**Fix:** say which rule wins and what to repeat.

### F14 (LOW) E-1 and row H omit the `sha256sum -c` prefix that `adm-hold` has
`PLAN:280`; `RB` row H. They run `/root/afldb-r10-phase4/afldb-phase4.sh` directly. **Fix:** name the `adm-hold` block, or print
the prefix.

### F15 (LOW) Inputs a clean workstation needs that no block states
Generating `~/.ssh/afldb_verify` (assumed by `OP:124`), creating the `Host afldb` alias (assumed by `OP:163` and the wrapper),
`PROD_ADDR` "written down at Phase 0" (`OP:161`; Phase 0 has no such step), and `TAR_SHA` retyped in every later `adm-vars`
(`OP:96`).

### F16 (INFO) A checker older than r11 still prints GO
Human reading of `checker-rev=`/`authority-record=` is the only control. For release-g0 an honest stale pre-r11 checkout cannot
hold a pin, so this matters for NG-PRE. F6's fix would close it on the production side.

### F17 (INFO) The review record is an unsigned tag that this workstation's stored credential can move
No tag protection exists yet (D1 recommends it). `main` is also the application branch, so any push blocks every acceptance until
the tag is moved.

### F18 (INFO) The dated gates end today
`g0` accepts 2026-11-24..29 and A-2 is dated 2026-11-25; no real gate can run without the re-dating the README lists.

### F19 (INFO) Time limits are unlabelled where they appear inline
`OP` 4.4 row and the `RB` G0 row state 3 h and 1 h without "proposed"; the label is in `OP:24-26` and the README.

## 4. What I could not verify

* The production GO path of part (i) (needs D1), and any wrapper call against production or a real candidate.
* `apply` and `backout` under a hold, and the `adm-*` blocks as root: read and reasoned from code, plus the committed runs.
* The full `ws-kh` block (its `ssh -G afldb` line) and `ws-3.13`, `ws-4.6`, `ws-gate-g0`, `q-candidate`: they name production.
* F10's bypass in practice.
* The DEV harness runs r7v, r8p, p4 and `final1` were read, not repeated.

## 5. What I left behind

* Worktree `D:/tmp/r11-review` (detached at 8434f2e6), registered in the closeout repository as the brief instructed; remove with
  `git -C D:/dev/afldb-closeout-20261127 worktree remove D:/tmp/r11-review` when no longer wanted.
* `D:/tmp/r11-review-out/`: this file, the logs named above, and `work/` (my scripts and the extracted blocks). Scratch clones
  were deleted. DEV residue: 0 containers, 0 workspaces.
