# Qualify an off-host endpoint before a sitting is chosen (4 Dec 2026)

This record traces the scheduling loop and the correction for it. It covers off-host qualification, the first scheduled receipt,
verifier installation, pinning, review and release. **PREPARED, NOT INSTALLED. Astra: FAIL at `eca6fd06`, corrected in `68698e10` (§8); FAIL at `19dea057`, corrected in `0d94ab4d` (§9); PASS at `7918ef7b` (§10). Merged on 4 Dec as `0ace82f6`.** It proposes no sitting
date. It is not a release packet, and nothing in it expires on a date.

It does not create a `QUALIFIED-ENDPOINT` or `APPROVAL-*` file. Production was not contacted. Streamanator (denylisted: its `arm` is
root-equivalent) and the USB drive are not treated as endpoints.

Citations of the form `file:line` are to the base `c3823de1` (draft PR #9 head) unless marked `@A`. Short names:
`R7` = `docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128`, `R9` = `…/review-fixes-r9-20261128`,
`SUCC` = `docs/v2/evidence/release-18a018d6-successor-20261201`.

| Commit | Content |
|---|---|
| **A** `c911a53e9856e2650a1bffa6126a8ccf94e62c7a` | The correction (four verify-packet files) and the three test drivers. **`REV` of OWNER-PROCEDURE.** |
| `d2515d5861de9a547f3fa4601a4554388bcc750a` | Two harness check fixes found by the DEV shakeout `qbs1`. The verify tree equals A's (`c6a60b9e`). **The tested revision of every final run.** |
| `e80ec47ba591937e2af689cfd6c10461450eadc3` | The re-pinned OWNER-PROCEDURE and the QUALIFY-OFFHOST and RUNBOOK notes. Records only. |
| `bdb503d9` and the next commit | This README and `evidence/` (the `.log` files are force-added past `.gitignore` in the second). Records only. **`eca6fd06` is the head Astra reviewed: FAIL.** |
| `68698e106c4a664f4274c676837b131cc354eca6` | The correction for Astra's finding (§8): QUALIFY-OFFHOST and OWNER-PROCEDURE procedure text only, plus the new `qbs-redate-export-test.sh`. No executable, pin or verify byte changed. |
| `19dea05739c81bb27bc88a71c24d2c78665ffa55` | This README §8 and `evidence/local-qbs-redate-export-68698e10.log`. Records only. **The head Astra re-reviewed: FAIL (§9).** |
| `0d94ab4ddf37416856fbca973c189d26f9af45cb` | The correction for her second verdict (§9): QUALIFY-OFFHOST and OWNER-PROCEDURE text, and the extended `qbs-redate-export-test.sh`. No executable, pin or verify byte changed. |
| `7918ef7b7befd2a86ff80a665dc01943d648544c` | This README §9 and `evidence/local-qbs-redate-export-0d94ab4d.log`. Records only. **The head Astra reviewed a third time: PASS (§10).** |
| `0ace82f682795985b17542363b7c396896c4af7b` | The merge into `main` (parents `449c6faf` and `7918ef7b`), 4 Dec (§10). |

## 1. The loop, from the records

1. **Q7 requires a scheduled night's candidate evidence.** The night's `candidate-g0` output goes into the qualification record
   (`R9/offhost/QUALIFY-OFFHOST.md`:57, §3a :139-183, §4 step 1 :187-192). It comes before the pin, its review and its commit
   (:11-16, :185-215).
2. **`candidate-g0` used the release G0's dated rule.**
   - The wrapper turns `candidate-g0` into `MODE=g0` (`R7/verify/afldb-verify-call.sh`:363).
   - It then applies the release rule `^(2026-12-02|2026-12-03)$` (:378).
   - Its G0a call runs the production core, which had the same window (`R7/verify/bundle/g0-core.sh`:18) and also requires the date to be
     today in Melbourne (:21).
   - Candidate evidence could therefore be collected only on 2 or 3 Dec 2026. QUALIFY-OFFHOST says so (:59-67: "cannot be completed in
     production with these bytes: a reviewed change that re-dates the window … must come first").
3. **The window is set by re-dating for a sitting.** A replacement date needs new verify-packet bytes and new `P_VERIFY` and `P_BUNDLE`
   values (`SUCC/RUNBOOK.md`:202-207, §5 item 2 :287-294; `SUCC/SITTING-20261202.md`:55-60).
4. **Every re-dating changed the installed bundle.**
   - `g0-core.sh` is in the bundle, so its digest is the wrapper's `BUNDLE_SHA` (:84).
   - Every RESULT line must carry that digest (:314). That includes the endpoint's own answers.
   - So production (OWNER-PROCEDURE Phase 3) and the endpoint (QUALIFY-OFFHOST §2 steps 5–6) both had to be reinstalled for each date.
     The 2 Dec NO-GO lists that reinstall as unmet (`SUCC/RUNBOOK.md`:194).
5. **A sitting needs a qualified endpoint first.**
   - The first 2 Dec NO-GO reason is the missing pin (`SUCC/RUNBOOK.md`:190).
   - The second is the missing receipt (:191; `SITTING-20261202.md`:23-32).
   - "The qualified endpoint, with a genuine scheduled 03:10 transfer to it, is needed first" (`SITTING-20261202.md`:62).

**Result:** qualification needed a sitting window, and a sitting needed qualification. This is the loop the owner described.

**Proof.** The negative control runs this branch's test against the `c3823de1` wrapper packet
(`evidence/local-qbs-negative-control-c3823de1.log`). It exits **1** with 12 failures, and they are exactly the non-sitting candidate
cases (T70–T76, T83–T87). Each ends in usage with exit **2** before any call. The r12q cases T01–T69 still pass.

## 2. The real dependency sequence

| # | Step | Who | Date-independent? | Evidence it rests on |
|---|---|---|---|---|
| 1 | Production prerequisites: OWNER-PROCEDURE Phases 0–2 (independent admin path, F1, sealed backup) | owner | **yes** | `R8/OWNER-PROCEDURE.md` Phases 0–2; QUALIFY-OFFHOST §5 :258 |
| 2 | Endpoint provisioning M, Q1–Q5 (not on streamanator; own storage, admin and keys; pull account `arm` not root-equivalent) | owner | **yes** | QUALIFY-OFFHOST :51-55, §2 :73-96 |
| 3 | Verifier/bundle install: production Phase 3, M by §2 steps 5–6 | owner | **before: no** (bundle carried the date, §1 item 4); **after: yes, once** | `BUNDLE_SHA` @A :90; OWNER-PROCEDURE `REV`/`P_BUNDLE` |
| 4 | Pull install on M (§3 table), M's pull key under production's forced `rrsync -ro` | owner | **yes**: `offhost-pull.sh`, the kit wrapper and `scheduled-backup.sh` hold no date literal; the off-host core takes any real date (`bundle/g0b-core.sh`:39-42) and so does the dispatcher (`bundle/afldb-verify-dispatch`:33) | QUALIFY-OFFHOST :100-112 |
| 5 | **First scheduled 03:10 receipt** on M: any night after 4 | automatic (cron) | **yes** | QUALIFY-OFFHOST :114-137; `tools/maintenance/offhost-pull.sh`:17-19, :40-45 |
| 6 | Candidate evidence §3a: `candidate-version` | owner | **yes** (no date) | wrapper :370-376 |
| 6 | Candidate evidence §3a: `candidate-g0 <that night's date>` | owner | **before: no** (:363 → :378; core :18). **After: yes**: any real date in 2026–2030 (@A :391-392), run on that Melbourne day after the pull ended (the core's today check, @A :24, is kept) | §3 below |
| 7 | Qualification record, second reader, pin commit (`QUALIFIED-ENDPOINT`) | owner, reviewer | **yes** | QUALIFY-OFFHOST §4 :185-215 |
| 8 | Merge, move `afldb-gate-reviewed`, `ws-v7` with `PINREV`, `ws-3.13` | owner | **yes** | QUALIFY-OFFHOST :216-237; OWNER-PROCEDURE :222-227 |
| 9 | Astra's review of this correction and of the qualification record | Astra | **yes** | RUNBOOK §5 item 8 |
| 10 | **Re-dating for a chosen sitting**: P1, P2, P3, raw-head `SITTING_DATE`, P4 `CUTOFF_LOCAL`/`RESTART_BY_LOCAL`, the wrapper's release rule (@A :394), `SREV4`, the manifest and `P_VERIFY` | Claude prepares, owner chooses the date | **no, genuinely**: it binds the reviewed packet to the approved date. **After the correction it changes no installed byte**: `P_BUNDLE` stays, so there is no reinstall (DEV run r3, §4) | RUNBOOK §2, §5 items 1–2 |
| 11 | Astra's review of the re-dated revision, merge, tag move | Astra, owner | no (it reviews dated bytes) | RUNBOOK §5 items 5, 8 |
| 12 | §6 approval file (date, window, cutoff, restart-by, `SREV4`, manifest, `P_VERIFY`) | owner, attended | **no, genuinely** | RUNBOOK §6 :313-345; row 0 |
| 13 | Sitting day D: the scheduled 03:10 receipt **of D** on the qualified M, G0 on D, `ws-accept` within the freshness limits (3 h, 1 h, 10 min, 5 min), rows 0–15, cutoff, restart-by; row N the next morning | owner + Claude | **no, genuinely** | RUNBOOK :55-59, §4; `R9/accept/afldb-gate-accept.sh`:163-166 |

One night to avoid for step 5: the first Sunday of October. Local 02:00–02:59 does not exist that night, but production's
backup timer is set for 02:20 (`deploy/afldb-backup.timer`:9), and the off-host core accepts only a dump stamped 02:20–02:30
(`g0b-core.sh`:42). That night's candidate evidence would therefore be INCOMPLETE. Use any other night. (INFO; this is existing
production behaviour and was not changed here.)

Steps 1–9 can all be done before a date is chosen, once the correction is reviewed and installed. Step 5 and the evidence for step 7
come from whatever night M first runs. Steps 10–13 remain for an authorised release, and each of them needs the date.

## 3. Where the date was required, and whether that is genuine

| Site | Requirement | Genuine? | Disposition |
|---|---|---|---|
| `g0-core.sh`:18 | the window `^(2026-12-02\|2026-12-03)$` | **No.** `:21` already binds G0a to the current Melbourne day. The window only repeated the review date, and it put that date into the installed bundle. | **Changed** (@A :21): any real calendar date. The today check, :21 at the base, is kept (@A :24). |
| wrapper :378 for `candidate-g0` | the release window | **No.** Candidate mode never prints an `OWNER VERDICT` and never exits 0 (:328-331), so nothing can accept it. | **Changed** (@A :391-392): any real date in `MEL_YEARS` 2026–2030. |
| wrapper :91 `AEDT=39600` | a fixed offset, valid only for summer dates | **Yes**: the 03:10 window must use the real offset. | **Replaced** by `mel_off` (@A :97-104), the Victorian rule. On DEV it equals zoneinfo for all 1,826 days of 2026–2030 (`evidence/zone-rule-dev.txt`). It gives 39600 on 2 and 3 Dec, the same as before. |
| wrapper release `g0` rule (@A :394) | 2026-12-02/03 only | **Yes**: the reviewed release gate is bound to the approved sitting. | **Kept** unchanged, byte for byte. Row 0's `g0-date` sed (`SUCC/scripts/r1-ready.sh`:128-129) reads this same line and the same result. |
| successor `SITTING_DATE`, `CUTOFF_LOCAL`, `RESTART_BY_LOCAL`; §6 approval; freshness limits; the receipt of D | the sitting | **Yes** | **Kept**; none was touched. |

**Why the release control is not weakened.** A G0 PASS for a non-sitting date now needs a wrapper with a different release rule.
That wrapper has a different packet digest (`wrapper-packet=` = `P_VERIFY`). `ws-gate-g0`, `ws-accept` and the checker require the
reviewed `P_VERIFY` (OWNER-PROCEDURE :248-257, :280), and row 0 requires it in the approval. A candidate line is never an
`OWNER VERDICT` (r12q T34–T43, unchanged).

## 4. Tests and DEV runs (tested revision `d2515d58`, verify tree = A)

| Run | Where | Result | Exit |
|---|---|---|---|
| `evidence/local-qbs-at-c911a53e.log` (`qbs-wrapper-test.sh` from a `git archive` of A) | workstation, stub ssh | `QBS LOCAL RESULT PASS (89 tests)`: r12q T01–T69 at D=2026-12-02 plus T70–T87 | 0 |
| `evidence/local-qbs-negative-control-c3823de1.log` (same test, `c3823de1` wrapper packet) | workstation | `QBS LOCAL RESULT FAIL (12 of 89)`: exactly T70–T76 and T83–T87 (usage, exit 2) | 1 |
| `evidence/zone-rule-dev.txt` (`zone-rule-check.sh`, bytes from a `git archive` of A) | DEV streamanator, tzdata 2026f | `ZONE RULE RESULT PASS days=1826 mismatches=0 core-cases=15 core-fail=0` | 0 |
| `evidence/owner-procedure-pins.txt` | workstation, git objects | All seven `ws-stage` pin checks (OWNER-PROCEDURE :155-161 at the base) PASS at `REV` = A. There is one distinct `P_VERIFY`, no superseded dated value is left in `=` form, and the verify tree is `c6a60b9e` at both A and `d2515d58`. | — |
| `evidence/row0-g0date-seds.txt` | workstation, git objects | Row 0's two seds read the generic core rule and the unchanged release rule. Row 0 says `ok g0-date` for 2026-12-02 (as at the base) and `pend g0-date` for any other sitting until the release rule is re-dated. | — |
| `evidence/dev/qbs2-*` (`qbs-run.sh d2515d58 qbs2`) | DEV containers: the real timer, cron, `offhost-pull.sh`, dispatcher and cores; the real wrapper on the workstation | `QBS DEV RESULT PASS (non-sitting day 2026-12-04: c1 c2 c3 c4 r1 r2 r3 PASS)`. c2: `CANDIDATE EVIDENCE G0 COMPLETE` with `dispatch-at=2026-12-04T01:43:01Z received-at=…01:43:02Z complete-at=…01:43:02Z` and `G0 PROD RESULT PASS`. r3: `OWNER VERDICT G0 PASS` with `BUNDLE_SHA` `a3682630…` unchanged. Cleanup: 0 containers, 0 images, 0 workspaces (`evidence/dev/cleanup-check.txt`). | 0 |
| `evidence/dev/qbs1-*` (shakeout at A) | same | `FAIL (3)`: harness check bugs only. c1 omitted `--utc-offset`; c2 and r3 compared lines cut at 300 characters. The wrapper outputs were correct: c2 `CANDIDATE EVIDENCE G0 COMPLETE` exit 3, r3 `OWNER VERDICT G0 PASS` exit 0. **Not final evidence.** | 1 |

The qbs2 scenarios are listed in the `qbs-run.sh` header:
- c1 `candidate-version`: exit 3.
- c2 `candidate-g0` for today, which is not a sitting date: exit 3, with all five scheduled-transfer fields, `G0 PROD RESULT PASS` and no `OWNER VERDICT`.
- c3 yesterday's date: exit 1, refused by the production core's today check.
- c4 a streamanator candidate: exit 1, refused before any call.
- r1 release `g0` for today: exit 2, usage.
- r2 release `g0` for 2026-12-02: exit 1, G0a STOP.
- r3 a FIXTURE re-dating of the wrapper alone: exit 0, `OWNER VERDICT G0 PASS`, with the unchanged installed bundle (`BUNDLE_SHA` the same). This shows that a re-dating needs no reinstall.

Containers and workspaces are removed at exit. The borrowed image `r7v-sysd-t67c80882:1` is kept.

**Not rehearsed:**
- production;
- a real endpoint;
- the owner's install;
- a real scheduled night on an independent machine;
- `afldb-gate-accept.sh` against these bytes. Its code is unchanged, and it never sees candidate lines (r10 scenario n).

The successor packet's own harnesses (`SUCC/rehearsal/g0date/g0date-run.sh`, F-005 checks) and the r9–r12 wrapper tests are dated
records. They parse the old core line 18 or use 24–29 Nov dates, and they do not run against these bytes. `qbs-wrapper-test.sh` and
`qbs-run.sh` replace them for this change.

## 5. The 4 Dec manual USB copy: recovery evidence only

- Production dump `/home/arm/backups/afldb-usb-20261204T011012Z/afldb_prod-20261204-121012.dump`, created 2026-12-04 12:10:13 AEDT,
  30,024,641 B, sha256 `951e6e828989fc0d5c7437d6e93459efe2b1570d8a58bc0e3b639d90cff01b80`, made by `backup.sh --dir … --keep 1000` as `afldb_backup`.
- Staged on streamanator at `/mnt/ssd/afldb-usb-staging-20261204T011012Z/`.
- An isolated restore test passed, with 12 of 12 parity values equal to live.
- The owner published the copy to `streamanator:/mnt/backup/afldbBackup(4-12)/` on 4 Dec 2026 (`PUBLISH_OK`, 12:47:54 AEDT).

**It is valuable recovery evidence** (a restorable, parity-checked copy). **It is not** a scheduled-transfer receipt, and **it is not**
endpoint qualification:
- It was not made by the 03:10 dispatch of a pull account's crontab on a qualified endpoint. "A manual run, a retry or an `at` job never links" (QUALIFY-OFFHOST :132).
- Its name is not an overnight sealed dump (02:20–02:30): `g0b-core.sh`:42 refuses it, and G0a names only the sealed dump (`g0-core.sh` @A :27-31, :49).
- It is held on streamanator and USB, which are denylisted (QUALIFY-OFFHOST §0 :32-42; wrapper `DENY_RE` :88).

Do not place it in any endpoint's copy directory `/mnt/ssd/afldb-offhost-prod`. A dump already present before 03:10 makes that night
**possession only** (QUALIFY-OFFHOST :127-133, "never pre-place the night's dump by hand").

## 6. What remains genuinely date-dependent (for a future authorised release)

- Re-dating:
  - the wrapper's release rule (@A :394), with `P_VERIFY`, the OWNER-PROCEDURE `P_VERIFY` pin sites and a check of `mel_off` for the
    two dates (already covered for 2026–2030);
  - the six successor literals, `SREV4` and the manifest.
- Astra's review of the re-dated revision, then the merge and the tag move.
- The attended §6 approval, with the cutoff and the restart deadline.
- On D:
  - the scheduled 03:10 receipt of D on the qualified endpoint;
  - G0 and `ws-accept` within the freshness limits;
  - rows 0–15 with the date gates, the cutoff (P4) and the printed restart-by;
  - row N on D+1.
- From 2031, `MEL_YEARS` needs a reviewed extension after a new zoneinfo check.

## 7. Findings (this round)

| ID | Grade | Finding | State |
|---|---|---|---|
| QBS-1 | HIGH | The scheduling loop (§1). Candidate qualification required the sitting window, and each re-dating forced a reinstall on production and on the endpoint. | **Corrected** in A; Astra PASS at `7918ef7b` (§10). The owner's one-time install is still pending |
| QBS-2 | LOW | When the release rule does not cover a new sitting, row 0's `g0-date` pend text (`SUCC/scripts/r1-ready.sh`:134) still says "owner reinstall". After A, only the wrapper needs re-dating. Changing the text would change `SREV4` and the manifest. | Open: fold it into the next re-dating, which changes the scripts anyway |
| QBS-3 | LOW | The `c3823de1` `QUALIFY-OFFHOST.md`:169 comment ("only 2026-11-24..29") and the r9–r12 wrapper tests and `g0date` harnesses are dated records. They do not run against these bytes. | **Reopened by Astra at `eca6fd06`:** the active `q-candidate` input line still said only 24–29 Nov. **Fixed in `68698e10`** (§8). The dated harnesses stay superseded by `qbs-wrapper-test.sh` and `qbs-run.sh` |
| QBS-6 | blocking (Astra) | The printed procedure exported the qualification commit after a re-dating (Astra at `eca6fd06`; residual sites at `19dea057`: OWNER-PROCEDURE row S and §8 summary item 3). | **Corrected** in `68698e10` and `0d94ab4d` (§8, §9) |
| QBS-7 | LOW | The checker's message for a missing `--pin-rev` still says "the reviewed commit that adds the qualification pin". Its bytes are pinned by `P_ACCEPT` at `REV`, so changing it re-pins `REV` and drops the DEV coverage of the executable bytes. A `QREV` given there after a re-dating is refused (`failed=pin`). | Open: the procedure says to read it as `PINREV` (QUALIFY-OFFHOST §4 step 6, OWNER-PROCEDURE (g)); reword it at the next re-pin. **Deferral accepted by Astra at `7918ef7b`** (§10) |
| QBS-8 | blocking (Astra) | The provenance line printed PASS when both commits lacked the pin (empty `git show` output hashed equal). Astra at `19dea057`, R2. | **Corrected** in `0d94ab4d` (§9) |
| QBS-4 | INFO | `MEL_YEARS` bounds `candidate-g0` to 2026–2030. A reviewed extension and a new zoneinfo check are due before 2031. | Noted |
| QBS-5 | INFO | Avoid the first Sunday of October as the qualification night (§2). | Noted |

## 8. Astra's verdict at `eca6fd06` and the correction (4 Dec 2026)

**Verdict: FAIL**, on one blocking finding. She reviewed it against closeout `main` `449c6faf`; no main-side change shares a path with this PR.

**The finding.** The sequence commits the endpoint qualification first and re-dates the wrapper later. `QUALIFY-OFFHOST.md` §4 step 4
told the operator to use the qualification commit as `--pin-rev` for every later release. After a re-dating:
- `ws-v7` of that commit fails its `P_VERIFY` check and unsets `V7` and `PINREV`;
- even if the operator obtained the re-dated wrapper some other way, the prescribed `--pin-rev` makes the checker refuse the old
  `$R7/verify` tree.

The design fails closed, but an operator following the printed procedure could not obtain release acceptance.

**Her seven decisions at `eca6fd06`:**
1. Release date binding: **accepted** under the stated owner-workstation trust model.
2. Candidate output: no reviewed release or acceptance path can consume it as a pass.
3. Scheduled receipt before a date is chosen: **yes, on DEV**.
4. A date-only change needs no verify-bundle reinstall after the one-time install. The stale export instruction was the remaining
   obstacle.
5. `mel_off`: correct.
6. The retained `d2515d58` results cover the executable bytes at the head. What was missing was the re-dated export through acceptance.
7. Findings: QBS-2 deferral accepted (LOW); **QBS-3 reopened** (the active `q-candidate` date line, LOW); QBS-4 and QBS-5 accepted.

**Correction in `68698e106c4a664f4274c676837b131cc354eca6`** (procedure text and a new test; no executable, pin or verify byte changed):
- **QUALIFY-OFFHOST:**
  - header and r10 note: the pin commit is provenance, not the export;
  - §3a `q-candidate` `C_DATE`: any real date in 2026–2030, on that Melbourne day after the pull (QBS-3);
  - §4 step 4: record the commit as `QREV`, the provenance;
  - step 5: `ws-v7` with `PINREV` set to the reviewed head;
  - step 6: `--pin-rev "$PINREV"`, plus a printed provenance line that checks that the pin at `PINREV` is byte-equal to the one `QREV` added and that `QREV` is an ancestor; otherwise it prints STOP.
- **OWNER-PROCEDURE:**
  - the `ws-v7` placeholder: `PINREV` is the current reviewed head, and `QREV` is provenance only;
  - the §8 summary item 2;
  - Saved evidence (g).

The checker already implemented the rule: it takes a `--pin-rev` whose pin equals HEAD's and whose `$R7/verify` tree equals HEAD's.

**The check Astra asked for:** `qbs-redate-export-test.sh`, from a `git archive` of `68698e10` on the workstation, gave
`QBS REDATE EXPORT RESULT PASS runs=7 as-expected=7` (`evidence/local-qbs-redate-export-68698e10.log`).
- **Fixture:** a disposable authority holds Q (adds a rehearsal-format pin, packet `f0b2da80…` = this head's) and D (re-dates the
  release rule to a fixture date and regenerates the packet with `build-sums.sh`: packet `624a05c3…`; pin and `BUNDLE_SHA`
  `a3682630…` unchanged). The tag is at D and the owner's clone is at D.
- **The printed `ws-v7` block** (extracted from OWNER-PROCEDURE, only the placeholder line replaced) and the **real checker**, run
  through its entry point with `--rehearsal --authority-remote` and the r13 suite inputs restamped:

| Run | What | Result |
|---|---|---|
| v7-Q | `ws-v7` with `PINREV` = Q (the old instruction) | STOP `ws-v7 verify packet pin`; `V7` and `PINREV` unset |
| v7-D | `ws-v7` with `PINREV` = D (the corrected instruction) | PASS; the pin sha256 equals Q's pin |
| a-Q | checker, inputs from D's wrapper, `--pin-rev` Q | NO-GO `failed=pin` (the wrapper packet tree at Q is not HEAD's) |
| a-D | the same inputs, `--pin-rev` D | **GO**, `pin-rev`=D, `wrapper-packet`=D's packet |
| a-Qs | inputs from Q's stale wrapper, `--pin-rev` Q | NO-GO `failed=pin,wrapper` |
| prov / prov-neg | the printed provenance line, `QREV`=Q with `PINREV`=D, then a later commit with a changed pin | PASS / STOP |

The retained DEV `qbs2` results still cover every executable byte: the verify tree is `c6a60b9e`, the checker directory `59935b5b`,
the successor `scripts/` `78026082` and `offhost-pull.sh` `64294960`, all equal at `eca6fd06` and `68698e10`. The pins are
unchanged (`P_VERIFY` `f0b2da80…`, `P_BUNDLE` `a3682630…`, `P_ACCEPT` `9e57adfe…`). QBS-2 stays deferred to the next
re-dating, as she accepted.

## 9. Astra's verdict at `19dea057` and the second correction (4 Dec 2026)

**Verdict: FAIL.** She confirmed the live head. GitHub reports the PR's base as `37aeb72a`, the main at the PR's creation; the merge
is against the current main `449c6faf`, and `git merge-tree` of the two is clean.

- **R1:** the executable steps are correct: `ws-v7` and `ws-accept` take the reviewed head D. Three sites still named the pin commit:
  1. OWNER-PROCEDURE row S ("the gate from an export of that commit");
  2. OWNER-PROCEDURE §8 summary item 3 ("export of the reviewed pin commit");
  3. the checker's message for a missing `--pin-rev`.
- **R2: FAIL.** If both revisions resolve, `QREV` is an ancestor and neither holds the pin, both `git show` calls fail, both hashes
  are of empty input, and the line printed `PASS pin provenance`. (The checker separately rejects an absent release pin.)
- **R3:** QBS-3 **closed**.
- **R4: PASS** for the re-dating regression.

Q1–Q6 remain accepted.

**Correction in `0d94ab4ddf37416856fbca973c189d26f9af45cb`** (documents and the test; no executable, pin or verify byte changed):
- **R1, sites 1 and 2:** row S and summary item 3 now name the current reviewed head that carries the pin (`PINREV`), and `QREV` as
  provenance only.
- **R1, site 3 (QBS-7, deferred):** `ws-stage` compares the sha256 of `$R9/accept/SHA256SUMS` **at `REV`**, the tested
  revision, with `P_ACCEPT` (OWNER-PROCEDURE `ws-stage`; `ws-vars` only sets the pin value). *(Attribution corrected 5 Dec: this
  line first named `ws-vars`.)* Rewording the checker would therefore move `REV` and leave the DEV `qbs2` results no longer covering the executable bytes.
  The procedure (QUALIFY-OFFHOST §4 step 6 and OWNER-PROCEDURE (g)) now says to read that message as `PINREV`; the wording changes at
  the next re-pin. This needs Astra's acceptance; the alternative is re-pinning `REV` now, with a DEV re-run.
- **R2:** the printed line now requires both revisions to be non-empty and both pin lookups (`git rev-parse --verify -q
  "<rev>:$PP"`) to succeed. The pin at `PINREV` must be a blob, the two Git object IDs must be equal, and `QREV` must be an ancestor
  of `PINREV`. It prints `PASS pin provenance blob <oid>`, otherwise STOP.

**Test:** `qbs-redate-export-test.sh` from a `git archive` of `0d94ab4d` gave `QBS REDATE EXPORT RESULT PASS runs=15 as-expected=15`
(`evidence/local-qbs-redate-export-0d94ab4d.log`). Its seven earlier cases are unchanged; `prov` now checks the blob ID. The new cases:

| Case | `QREV` → `PINREV` | Result |
|---|---|---|
| prov-absent-old | N1 → N2, two related commits that both lack the pin, run with the **old `68698e10` line** | PASS: reproduces her R2 |
| prov-absent | the same, with the printed line | STOP |
| prov-pinrev-absent | Q → N1 | STOP |
| prov-qrev-absent | N1 → D | STOP |
| prov-badrev | an unknown revision → D | STOP |
| prov-empty | both empty | STOP |
| prov-unrelated | O → D: a parentless commit with D's tree, so the same pin blob on unrelated history | STOP |
| prov-reversed | D → Q | STOP |

The verify tree `c6a60b9e`, the checker directory `59935b5b`, the successor `scripts/` `78026082` and `offhost-pull.sh` `64294960`
are equal at `eca6fd06` and `0d94ab4d`, so the DEV `qbs2` results still cover the executable bytes.

## 10. Astra's verdict at `7918ef7b` and the merge (4 Dec 2026; recorded 5 Dec)

**Verdict: PASS** at `7918ef7b7befd2a86ff80a665dc01943d648544c`: S1 PASS; S2 the QBS-7 deferral accepted (the checker's message
for a missing `--pin-rev` is reworded at the next re-pin, and QBS-2 is folded into the next re-dating); S3 PASS. Sources: the
merge commit message and the `afldb-gate-reviewed` annotation (object `96f19c3f`).

- **Merge:** `0ace82f682795985b17542363b7c396896c4af7b`, GitHub merge commit, 2026-12-04 03:32:50 UTC. Parents `449c6faf`
  (`main` after PR #10) and `7918ef7b`; tree `f1ed4f6c3478f9c8d360e0b4224665838871a2a3`.
- **Tag, at the closeout:** the annotated `afldb-gate-reviewed` was object `96f19c3f42e6d8ea99ab188d75f7b214e2f1d8d8`, peeling
  to `0ace82f6`, then `main`; moved with a lease on `3160fd7d` (which peeled to `449c6faf`). A dated fact: when `main` advances,
  the tag stays at `0ace82f6` until the next reviewed move.
- **Bytes:** the verify tree `c6a60b9e`, checker tree `59935b5b`, successor `scripts/` tree `78026082` and `offhost-pull.sh`
  `64294960` are identical at `d2515d58`, `7918ef7b` and `0ace82f6`, so the DEV `qbs2` results cover the merged executable bytes.
- **Still owed:** nothing here is installed. The PASS approves no installation, endpoint, date or release. The owner's one-time
  bundle install (production Phase 3 and the endpoint) and the endpoint nomination remain. QBS-7 stays deferred to the next
  re-pin and QBS-2 to the next re-dating. Production release and the R6 reboot stay **NO-GO**.
