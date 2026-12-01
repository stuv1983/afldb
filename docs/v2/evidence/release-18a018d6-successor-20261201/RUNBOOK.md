# Successor release packet for CAND 18a018d6 (owner decision D4, 1 Dec 2026): PREPARED; NOT APPROVED; NOT RUNNABLE until the owner inputs in §5 exist

| Item | Value |
|---|---|
| Release candidate (CAND, the build target) | `18a018d6c0862f4bf4c24e3f352ece3607bfff65`, release ids `18a018d6c086-<BUILD_ID>`. D4 (owner, 1 Dec): it replaces `17822b29` ([decision record](../../../../issues.md), ISSUE-351 "D4 APPROVED"). |
| Reviewed base (BASE) | `origin/main` = `dbbfc524f1c6436d58d902229042a0b72a977972` on 1 Dec, the merge of PR #6 (parents `18a018d6`, `df0d043b`). The tag `afldb-gate-reviewed` peels to it. BASE is the PREP that P1/P2 compare with `origin/main`; it is never built. P2 builds CAND exactly. |
| Stale candidate (OLD) | `17822b29e6de2b6248cd7ada4221800fd81e0003`. Its `deploy/release.mjs` (blob `a0c82aa2`) has neither `--access-hold` nor `--not-after`, so every path that would release it STOPs (§4; Phase 4 scenario `hostgate-old-tool` and release rehearsal section P4, [evidence README](evidence/README.md) runs 6 and 9). The production checkout was left at OLD by the 24 Nov P2 ([sitting record](../release-17822b29-20261124/SITTING-20261124.md):198). |
| Serving now, rollback target (live state, re-checked by P1 on the day) | `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (revision `7d92042f`), previous `c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC`, as recorded on 24 Nov. |
| Scripts | `scripts/` in this directory, eleven members plus `SHA256SUMS`, staged only from `SREV4` (§0). Nothing is staged from the historical `release-17822b29-20261124/scripts/`. |
| Window | **PENDING (owner input).** P4 carries `CUTOFF_LOCAL='PENDING'` and `RESTART_BY_LOCAL='PENDING'` as literals and STOPs on them (§2). |
| Out of scope | Production contact of any kind, the build, P2's fast-forward, promotion, any install, Phase 4, R6 and the reboot (each needs its own approval). The verify bundle's re-dating (§5). |

**Status.** This file supersedes, *for future use only*, the historical RUNBOOK's §0 staging blocks, its §2 dates and its §4 rows for
P1–P6, raw head, S9, browser and rollback ([historical RUNBOOK](../release-17822b29-20261124/RUNBOOK.md)). The historical RUNBOOK,
[APPROVAL-20261124.md](../release-17822b29-20261124/APPROVAL-20261124.md), the [sitting record](../release-17822b29-20261124/SITTING-20261124.md),
its PARSER logs, `scripts/` and every `review-fixes-r*` record are records and are unchanged: no SHA or date in them was rewritten.
Where this file is silent, the historical RUNBOOK §3 (route), §4.1/§4.1a (G0 owner path and its installation preconditions), §4.2,
§4.3, §5, §6 (rollback; the scripts now come from `"$SUCC4/…"`) and §7 still describe the procedure, **with the substitutions
below**, and OWNER-PROCEDURE §A is still the only active form of every owner block.

| Historical text (17822b29 RUNBOOK) | Read instead, for this packet |
|---|---|
| §4.2 :456 restart "no later than 11:35" | by P4's `RESTART_BY_LOCAL` (PENDING, §2) |
| §4.2 :467 expected journal line `… release <NEW_ID> revision 17822b29e6de2b6248cd7ada4221800fd81e0003` | `[afldb] serving build <NEW_BUILD> release <NEW_ID> revision 18a018d6c0862f4bf4c24e3f352ece3607bfff65` (`<NEW_ID>` = `18a018d6c086-<NEW_BUILD>`); a line naming `17822b29…` after a promote is a STOP (wrong release serving). After a rollback, unchanged: `… release 7d92042fd110-XWruOm_9nLCSMY8nGPqYU revision 7d92042f…` |
| §4.3 :481-482 `cd "$ST/$R/scripts"` then `node.exe r1-browser.cjs …` | `"/c/Program Files/nodejs/node.exe" "$SUCC4/r1-browser.cjs" <UNACCEPTED_YEARS>` (run from a scratch working directory; it still writes `.local-r1-browser-20261124/` there, a stale label in pinned bytes) |
| §6 :542 rollback "start no later than 12:15" | **PENDING**: window end − 15 min of the approved window (§2) |
| §6 :544 "refuses unless `current` is a 17822b29e6de-* release" | refuses unless `current` is a `18a018d6c086-*` release (`r1-rollback.sh`) |
| §7 :559 record in `release-17822b29-20261124/SITTING-20261124.md` | record in a **new** file `docs/v2/evidence/release-18a018d6-successor-20261201/SITTING-<YYYYMMDD>.md` named for the sitting date. Never append to or edit `SITTING-20261124.md` or any other historical record |

**Script header run lines are superseded.** The usage comments inside the pinned scripts still read as the historical packet's
(`"$SUCC"` / `SUCC VERIFIED` in P2–P5, bare file names in the others; reviewer F-001). They are not instructions: run a script only
as its §4 row prints it, from `"$SUCC4"`. A shell in which the historical §0 block also ran must not be used; open a new shell and
repeat §0 of this file. The header lines are corrected at the next re-pin (§5 item 1). Their pins (`REV b83a7130`, `P_BACKUP`, `P_VERIFY`, `P_BUNDLE`, `P_OWNERCHECKS`, `P_PHASE4`,
`P_ACCEPT`) are byte-identical at `b83a7130`, CAND and BASE ([PINS.md](PINS.md) §3), so they are not candidate-dependent and do not change.

**D2 (owner, 1 Dec): the four evidence-freshness limits are accepted unchanged, as policy values and not measurements.** 3 h, 1 h,
10 min and 5 min stay exactly as enforced at `../backlog-20261121/r6-20261125/review-fixes-r9-20261128/accept/afldb-gate-accept.sh`:163-166
(`MAXEV=10800`, `MAXCHK=3600`, `SKEW=300`, `MAXCF=600`; blob `44394298`, `P_ACCEPT` `9e57adfe…`, identical at `b83a7130`, CAND and BASE).
No byte changes. The words "proposed defaults pending owner acceptance" at OWNER-PROCEDURE :69, :264, :694, :772, :831 and the
historical RUNBOOK :319 and :381 are superseded by D2 and are left unedited as records. D2's limits bound how old the gate evidence may
be; how long the access hold lasts is bounded by P4's cutoff (§2), which stays PENDING.

**Roles never merge.** `SREV4` (the tested commit of these scripts) is not CAND and not BASE. The old invariant "`SREV` =
OWNER-PROCEDURE `REV`" (historical RUNBOOK :141, :158) is retired for this packet: `REV` stays `b83a7130` (the installed bundles), and
`SREV4` names only this directory.

## 0. Staging (workstation Git Bash, in the owner's clone after `git -C /d/dev/afldb fetch origin`)

Stage once, verify, and use only the staged copy. The block is one checked chain in a private directory. It sets `SUCC4` only when
every step succeeded, and otherwise prints `SUCC4 STOP`, leaves `SUCC4` unset and returns 1. It uses new names (`SREV4`, `SD4`,
`SUCC4`), so the historical block (which sets `SUCC` for the 17822b29 scripts and still prints `SUCC VERIFIED` for them) cannot
satisfy any row below (rehearsal n5d).

```bash
SREV4=f83c19ccd9bf44e68f019fd0bbf36c5299acf83e
SD4=docs/v2/evidence/release-18a018d6-successor-20261201/scripts
unset SUCC4 SU4 SM4 SN4
if SU4=$(mktemp -d /tmp/afldb-d4-succ.XXXXXX) && git -C /d/dev/afldb archive --format=tar --output="$SU4/succ.tar" "$SREV4" "$SD4" && mkdir "$SU4/x" && tar -xf "$SU4/succ.tar" -C "$SU4/x" && (cd "$SU4/x/$SD4" && sha256sum -c --strict SHA256SUMS) && SM4=$(sha256sum < "$SU4/x/$SD4/SHA256SUMS") && [ "${SM4:0:64}" = fe9431c5c710e6bdeb1603d570aeb6114f1241456adaf816339cbb186ac1e501 ] && SN4=$(find "$SU4/x/$SD4" -mindepth 1 -maxdepth 1 -printf x) && [ "$SN4" = xxxxxxxxxxxx ]; then SUCC4="$SU4/x/$SD4"; echo "SUCC4 VERIFIED $SUCC4"; else unset SUCC4; echo "SUCC4 STOP"; false; fi
```

STOP before P1 unless the eleven member lines say `OK` and the last line is `SUCC4 VERIFIED <path>`: the manifest digest is
`fe9431c5c710e6bdeb1603d570aeb6114f1241456adaf816339cbb186ac1e501` at `SREV4` and the directory holds exactly the manifest and its eleven members (twelve entries). `SUCC4 STOP`, or any
`git`, `mktemp`, `tar`, `sha256sum` or `find` error, means STOP. Every row in §4 uses only `"$SUCC4/<script>"`. A new shell has no
`$SUCC4`: repeat this block, never fall back to a bare filename or to the historical `scripts/` directory.

## 1. What CAND changes, and the tested basis

* `17822b29..CAND` changes six non-record files (pinned as one raw-delta digest in P2, `D4_DELTA` `fa15ea41…`): `deploy/release.mjs`
  (blob `7b192a9a`: `--access-hold`, `--not-after`), `deploy/post-install-check.sh` (wording), `tools/maintenance/scheduled-backup.sh`
  (an opt-in status variable; **production's backup units run this checkout copy, so P2 changes the file the nightly units run**;
  with the variable unset the behaviour is unchanged), `tools/maintenance/offhost-pull.sh` (off-host receipt output) and two
  `tests/*.ts` files. No `src/`, migration, package, `next.config.ts`, unit, drop-in or `deploy/server-cluster.mjs` change: SUP_NEW
  stays `4e8ea9b5…` (blob `c365d465`, the same at OLD and CAND).
* The basis P2 enforces: `69538980` (Astra: READY FOR ATTENDED APPLICATION RELEASE) is an ancestor of OLD, OLD of CAND, CAND of PREP;
  OLD's application tree equals `69538980`'s (`TREE_APP` `a8c3623f…`, unchanged); CAND's equals `69538980`'s except the six paths
  (`TREE_APP_D4` `70807dd4…`). Every pin is in [PINS.md](PINS.md) with the command that derives it.
* Evidence at CAND (DEV, from clean exports; [evidence README](evidence/README.md)): the Phase 4 container harness on CAND's real
  `release.mjs` and these scripts, the release rehearsal (P1–P6 functions, P2's real fast-forward, real promote/rollback, a systemd
  user unit), and the printed §0 block harness.
* **Type-check: CAND FAILS `npm run typecheck`** (1 Dec, owner-authorised DEV run of a clean `git archive` of `18a018d6` after a clean
  `npm ci`): exactly five TS2345 errors, all in `tests/deploy-release.test.ts` (:638, :1245, :1296, :1299, :1317: the JSDoc-inferred
  literal types of `release.mjs`'s `ACCESS_PATHS` and `parseAccessHold`). `vitest run tests/deploy-release.test.ts` passes 64/64, and
  `tsc --noEmit` over the same project with only that one file added to `tsconfig.json`'s exclude list passes (exit 0). `release.mjs
  build --typecheck off-host` requires evidence "where this exact revision passed `npm run typecheck`" (`deploy/release.mjs`:1018),
  and the in-build type-check covers `tests/**/*.ts` (`tsconfig.json` include), so **P3 carries `TC_EVIDENCE='PENDING'` and STOPs
  before the lease and before any build** (§5 item 0).

## 2. Window, cutoffs and timing: PENDING

**No sitting date, window, cutoff or restart deadline is chosen here.** P4 carries two literals, `CUTOFF_LOCAL='PENDING'` and
`RESTART_BY_LOCAL='PENDING'` (Australia/Melbourne wall time `YYYY-MM-DD HH:MM`). It STOPs on `PENDING` before it takes the lease, and
it accepts only that exact format (checked before `date -d`, with a round trip), so an empty value, words like `tomorrow`, a date
without a time or a nonexistent time all STOP. The cutoff is never an argument or an environment variable. When Stu supplies a
window: the two literals change in new bytes, which means a new tested commit, a new `SREV4`, a new manifest pin, the harnesses rerun at
the new pin, a new review and a new owner approval naming that pin. The 24 Nov budgets (historical RUNBOOK §2) still give the shape:
a window of at least 120 minutes, promotion cutoff at window start + 60 min, owner restart by cutoff + 5 min, rollback start no later
than window end − 15 min. The sitting must also avoid minutes :16–:18 for new connections (historical RUNBOOK :123).

## 3. Route and identity

Unchanged from the historical RUNBOOK §3. CAND's supervisor blob equals OLD's, so P3b, P5 and rollback verify the same `SUP_NEW` and `SUP_OLD`.

## 4. Procedure (rows that select a script)

Claude runs each arm row with `S='C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes afldb'`, only after §0 printed `SUCC4 VERIFIED`,
and only under a new owner approval statement (§6). The owner rows are OWNER-PROCEDURE §A blocks, as printed there.

**No row is runnable today: no approval (§6) exists.** Only P3 and P4 carry a PENDING STOP of their own. P1 contacts production,
row 4 writes `/home/arm/r1-rawhead-baseline-18a018d6.json` (which then makes the real sitting's baseline STOP) and P2 fast-forwards
the checkout (which changes the `scheduled-backup.sh` the nightly units run) without any PENDING guard; nothing but the missing
approval and the missing G0 GO stops them. Never run rows 3–5 as "preparation". At the window re-pin a sitting-date literal is added to
P1, P2 and raw-head baseline so that every pending item refuses before the first production write (§5 item 1).

| Order | Step | Command | PASS line |
|---|---|---|---|
| 1 | **G0** (owner path) and acceptance | OWNER-PROCEDURE §A `ws-vars`, `ws-kh`, `ws-v7`, `ws-4.6`, `ws-gate-g0` with `G0DATE=<the sitting date>`, `ws-accept` | `GATE ACCEPT RELEASE-G0 GO transport=production` (historical §4.1). **Blocked today (§5 items 2, 3, 5):** the installed-bundle G0 accepts 2026-11-24..29 only, and no endpoint is qualified (`qualification=none`) |
| 2 | **H** access hold | §A `adm-hold` with the GO's `access-epoch=` and `boot=` | `PHASE4 HOLD ACTIVE hold-id=<HOLD_ID>` |
| 3 | **P1** serving release and route | `tr -d '\r' < "$SUCC4/r1-p1-precheck.sh" \| $S bash -s -- <PREP>` | `P1 RESULT PASS`; start HEAD 7d92042f, 17822b29 or CAND |
| 4 | **Baseline** raw head | `tr -d '\r' < "$SUCC4/r1-rawhead.sh" \| $S bash -s -- baseline <UNACCEPTED_YEARS>` | `RAWHEAD RESULT baseline PASS`; it writes `/home/arm/r1-rawhead-baseline-18a018d6.json` (the 24 Nov file `r1-rawhead-baseline.json` exists and baseline mode never overwrites) |
| 5 | **P2** fast-forward to CAND exactly | `tr -d '\r' < "$SUCC4/r1-p2-ff.sh" \| $S bash -s -- <PREP> <HOLD_ID>` | `LEASE ACTIVE …`, `P2 RESULT PASS`, HEAD = CAND |
| 6 | **P3** build CAND | `tr -d '\r' < "$SUCC4/r1-p3-build.sh" \| $S bash -s -- <HOLD_ID>` | `LEASE ACTIVE …`, `P3 build finished`, `LOG …`. Today it STOPs: `STOP type-check evidence PENDING` (§5 item 0) |
| 7 | **P3b** | `tr -d '\r' < "$SUCC4/r1-p3b-build-check.sh" \| MSYS_NO_PATHCONV=1 $S bash -s -- <LOG>` | `P3b RESULT BUILD PASS 18a018d6c086-…` |
| 8 | **P4** host gate + promote (owner present) | `tr -d '\r' < "$SUCC4/r1-p4-gate-promote.sh" \| $S bash -s -- <NEW_ID> <HOLD_ID>` | `LEASE ACTIVE …`, both `… ENFORCED …` lines exactly once, `P4 RESULT PROMOTED`. Today it STOPs: `STOP promotion cutoff PENDING` |
| 9 | **Restart** (owner) | §A `adm-use-restart` with `HOLD_ID`, by `RESTART_BY_LOCAL` | `PHASE4 USE DONE hold-id=<HOLD_ID> command-exit=0` |
| 10 | **P5** acceptance, then `release` in the hold session | `tr -d '\r' < "$SUCC4/r1-p5-accept.sh" \| $S bash -s -- <NEW_ID> <INV> <HOLD_ID>` | `LEASE ACTIVE …`, `P5 RESULT ACCEPT PASS (1-4)`; `PHASE4 HOLD DRAINED`, `RELEASED` |
| 11 | **Raw-head check** | `tr -d '\r' < "$SUCC4/r1-rawhead.sh" \| $S bash -s -- check <UNACCEPTED_YEARS>` | `RAWHEAD RESULT check PASS` |
| 12 | **P6** observation | `tr -d '\r' < "$SUCC4/r1-p6-observe.sh" \| $S bash -s -- <NEW_ID> <INV>` | `P6 RESULT OBSERVATION PASS (4 ticks)` |
| 13 | **S9** (workstation) | `bash "$SUCC4/r1-s9-public-smoke.sh" <NEW_BUILD> XWruOm_9nLCSMY8nGPqYU` | `S9 RESULT PASS` |
| 14 | **B** browser (owner) | historical §4.3 with `"$SUCC4/r1-browser.cjs"` (substitution table above) | `VERDICT PASS n/n` |
| 15 | **Owner journal check**, end of P6 (admin session) | the two lines P6 prints (historical §4.2 :470-473) | `JOURNAL PASS rc=0 entries=0` |
| N | **Next-morning backup acceptance** (owner path; read-only), required **whenever P2 ran**, including a sitting deferred after P2 | the same blocks as row 1 with `G0DATE=<the next day's date>`: the first sealed 02:20 backup and its off-host copy produced under CAND's `scheduled-backup.sh` | as row 1 (`GATE ACCEPT RELEASE-G0 GO transport=production`) for that date; any other answer is an incident for ISSUE-352 before any further sitting. Blocked by the same gate re-dating as row 1 (§5 item 2) |
| R | **Rollback** (historical §6) | `tr -d '\r' < "$SUCC4/r1-rollback.sh" \| $S bash -s -- links`, then `verify <INV> <NEW_BUILD>` after the owner's bare restart | as historical §6; `current` must be a `18a018d6c086-*` release. Pass the `<NEW_BUILD>` of this sitting's promoted release, never the leftover `dbJRijbyEKVd4WDNTmOju` (`verify` does not bind it to `previous`; reviewer F-008) |

## 5. Pending owner inputs and blocking dependencies (nothing here is chosen by this packet)

0. **Type-check evidence for the candidate (owner decision; blocks P3 before any build).** Either (a) a new candidate that fixes the five
   test typings (a new D4-style decision, a new packet revision and P2 pins), or (b) Stu approves a scoped evidence text (the full
   `npm run typecheck` fails only in `tests/deploy-release.test.ts`, which vitest passes 64/64; the rest of the project type-checks
   clean) and whether the build then runs `--typecheck off-host` with that text. Either way: new P3 bytes, a new `SREV4`, pin, review.
   Tracked as AFLDB-ISSUE-378.
1. **Sitting date and window** (§2): Stu supplies or approves them; then new P4 bytes, a new `SREV4` and pin, rerun harnesses, review, approval.
   That re-pin also carries the independent review's script items (1 Dec, [evidence README](evidence/README.md)): a sitting-date
   literal that STOPs P1, P2 and raw-head baseline unless it matches the Melbourne date (F-003); `$SUCC4` header run lines (F-001); and,
   if accepted, a date-named baseline file (F-006), stale-label cleanup (F-007), rollback `verify` bound to `previous` (F-008), a
   proximity bound on the cutoff and restart-by (F-010), `: "${SUCC4:?}" &&` row prefixes (F-011) and the P1 live pins in PINS.md (F-012).
2. **G0 gate date (installed verify bundle, not this packet).** `review-fixes-r7-20261128/verify/bundle/g0-core.sh`:18 accepts
   `^2026-11-2[4-9]$` only; the wrapper `verify/afldb-verify-call.sh`:378 does the same and :91 fixes `AEDT=39600`, which is right only
   while Melbourne is on daylight time (it ends in early April 2027; the date must be checked against zoneinfo when re-dating, and
   the regex's year changes too). All are inside `verify/SHA256SUMS`, so re-dating means a new `P_VERIFY` and `P_BUNDLE`, a review, and
   the owner's reinstall (OWNER-PROCEDURE Phase 3). Until then the packet cannot reach GO even with a window. Not edited this round.
   (`a2-core.sh`:174 and `r6-pre-verify.sh` (2026-11-25) are R6's; R6 stays NO-GO.)
3. **Qualified off-host endpoint.** `review-fixes-r9-20261128/offhost/QUALIFIED-ENDPOINT` is absent, which is the fail-closed state:
   G0 answers `qualification=none` and STOPs. Creating it is Stu's qualification act (QUALIFY-OFFHOST.md); this packet does not create it.
4. **Owner installs and Phases 0–4** of OWNER-PROCEDURE, unchanged.
5. **Authority after merge.** `ws-accept`'s checker requires `refs/heads/main` and `afldb-gate-reviewed` to name one commit and the
   checker checkout to be it. Merging this branch moves `main`; the owner must then move the tag to the new `main` (or `failed=authority`).
   Merge with a merge commit only: a squash makes `SREV4` unreachable from `main` and voids §0.
6. **R6 scripts** still bind 17822b29 release ids and 25 Nov: R6 stays NO-GO and needs its own amendment.
7. **Live production state** assumed from the 24 Nov record and re-checked only on the day by P1/P2: checkout at OLD (or 7d92042f/CAND),
   `current`/`previous` links, the leftover unpromoted `17822b29e6de-dbJRijbyEKVd4WDNTmOju` (obsolete; P1 records it).
8. **Astra's review** of this packet, and a new owner approval statement naming `SREV4`, the manifest pin and the window.

## 6. Owner approval statement (template only; not approved)

"I approve the attended release of CAND `18a018d6c0862f4bf4c24e3f352ece3607bfff65` on `<date>` between `<start>` and `<end>`
Australia/Melbourne, with promotion cutoff `<CUTOFF_LOCAL>` and restart deadline `<RESTART_BY_LOCAL>`, using the successor scripts at
`SREV4 <40-hex>` with manifest `<64-hex>`, G0 by my owner path with the reviewed verify packet `<P_VERIFY>`, inside an access hold.
Production release only; R6 and the reboot are not approved." Until every `<…>` is filled by Stu and §5 items 1–5 are met, the
release is NO-GO.
