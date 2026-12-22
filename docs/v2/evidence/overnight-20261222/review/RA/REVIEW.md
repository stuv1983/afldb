# Independent review RA: ISSUE-351 release-preparation pack (Stream A)

Reviewed: branch `claude/on-351` head `0ae9e48b099ee4f0b5315c0e5b206c90b1726a8e`, directory
`docs/v2/evidence/overnight-20261222/351/` (8 files; `SHA256SUMS` verifies 7/7 OK). Read-only review, 23 Dec 2026.
Paths below are relative to `docs/v2/evidence/` unless they start with a pack file name. "OP" = 
`backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md`; "QO" =
`backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/QUALIFY-OFFHOST.md`; "RB" =
`release-18a018d6-successor-20261201/RUNBOOK.md`; "R7" = `backlog-20261121/r6-20261125/review-fixes-r7-20261128`.

## Verdict: ACCEPT-WITH-FIXES

0 CRIT, 2 HIGH, 11 MED, 5 LOW, 6 INFO. The three claims that contradict the 22 Dec record are all confirmed against source, every
fingerprint recomputes, and the D-R2 analysis is honest on its central point (no control on a host survives root on that host). The
pack must not go to the owner as a decision document until H-1 and H-2 are fixed: both would lead the owner into an avoidable
production risk on the recommended path. The MED items are schedule and procedure corrections; none needs packet bytes.

## 1. The three contradicting claims

| Claim | Result | Evidence |
|---|---|---|
| (a) G0 acceptance needs production Phase 4, not only 0–3 | **CONFIRMED** | `backlog-20261121/r6-20261125/review-fixes-r9-20261128/accept/afldb-gate-accept.sh`:199 refuses `OWNER CHECKS RESULT BLOCKED` ("a Phase 3.12 output is pre-Phase-4 evidence"), :200 requires exactly `OWNER CHECKS RESULT PASS`, :196-197 require B1/B2/B3 PASS, :205 prints "post-Phase-4 PASS"; :229-230 separately refuse a 4.5 whose `--as-arm` id still carries `sudo`. OP:673 (3.12 "still BLOCKED on B1, B2 and B3"), OP:675-680 ("Phase 3 ends here, and no Phase 3 output is GO evidence"). RB:334 names Phases 0–4. The 22 Dec record names 0–3 only: `issue351-candm-repin-20261222/README.md`:177, :195-196. |
| (b) streamanator runs r9 pull scripts with no RECEIVED/RECEIPT | **CONFIRMED** (re-read on the host, read-only, 23 Dec) | Installed `/home/arm/afldb-ops/afldb-offhost-pull-daily.sh` sha256 `2ebac1c0…716e24`, `offhost-pull.sh` `a3775aea…3dc2b`; `grep -c RECEI` = 0 in both. Git: `2ebac1c0` is the kit at `88be90f0`, `a3775aea` is `tools/maintenance/offhost-pull.sh` at `8ba00067` (both 0 RECEIVED/RECEIPT lines); the reviewed bytes at CAND-M and `main` are `fd81ca85…` / `d9544e26…` (9 / 7 such lines). The pull log holds 28 BEGIN, 28 END, 547 VERIFIED, OUTPUT lines and no RECEIVED or RECEIPT. QO:136-147 makes a copy without RECEIVED/RECEIPT "possession only", G0 STOP. Also the installed wrapper's source is still `rrsync -ro /home/arm/backups/afldb-scheduled` (its lines 3-4, 42), not `published/` (QO:124). |
| (c) a new independent endpoint is not slower than any streamanator route | **CONFIRMED as reasoning; neither route's feasibility is shown** | Every route needs production Phases 0–4 (a), a root-console install of the off-host verifier role (unknown on streamanator: OP:881), the r10 pull with the Phase-3 source (b), one scheduled night, record + pin, Astra. A streamanator route adds a reviewed `DENY_RE` change (`R7/verify/afldb-verify-call.sh`:94, :169; QO:46-49). So "P-new cannot complete before 1 Jan" (`issue351-candm-repin-20261222/README.md`:192-193) does not follow from that record's own table (:171-181). Unverified externals the pack should name beside the claim: a new provider account may not activate the same day; production's provider firewall must admit M (pack B7 has it); "provisioned in under an hour" (D-R2-OPTIONS.md:131-132) is an estimate, not evidence. |

## 2. Values presented as verified (recomputed from Git in `D:\dev\afldb-on-351`)

All match: CAND-M is a commit; tree `2a75e8b5ef998239149ddfbec254c8faa2b287b6` (`f270a540^{tree}` is the same tree, so the pack's
note on the consolidated review's wording is right); `deploy/release.mjs` sha256 `06d79995…e06228`, blob `f5518391`; `package.json`
`a80915f4…d365d4`; `package-lock.json` `b00efd0c…9d702d`; migration 119 `506dc73e…c939a`; 119 names, digest `e8692e64…003cf`; first
118 names, digest `e3ffb49e…d8a0b`; the profile at CAND-M carries the same six ledger values; the six named ancestors are ancestors,
`210ebdc6` and `4c39faa9` are descendants (`3439bb3f..210ebdc6` touches records only; `..4c39faa9` also touches
`src/db/queries/player-links.ts` and tests, as the pack says); packet manifest `f8a32c8b…bd2f36` at `bb6bcb24` and at `4c39faa9`,
`bb6bcb24` an ancestor of `main`; `R7/verify/SHA256SUMS` sha256 `f0b2da80…834f2` = `P_VERIFY` at OP:115 and :188; `REV` `c911a53e…`
OP:113, `P_BUNDLE` `a3682630…` OP:116; tag object `96f19c3f…` peels to `0ace82f6…`, `main` `4c39faa9` (`git ls-remote`). The cited
script lines (the five `SITTING_DATE` literals, P4:81-82, wrapper :394, `TC_EVIDENCE` P3:129, PINS.md:176-177) are as stated. The
4 Dec verify bundle is Astra PASS at `7918ef7b` and inside the tag (`c911a53e` is an ancestor of `0ace82f6`), so installing it in
Phase 3 before the next Astra review is in order.

## 3. Findings

### HIGH

**H-1. The recommended path silently ends the only nightly off-host copy from the night production Phase 3 is installed.**
D-R2-OPTIONS.md:51 (F6: "E1 remains good recovery evidence (ISSUE-352), unchanged"), SCHEDULE.md:22-23 (C2, C3), CHECKLIST.md:43, :55.
After the sealed backup install the nightly 02:20 unit writes only to `/var/lib/afldb-backup/published` (`R7/DESIGN.md`:46, :51-58,
:69-72; `R7/backup/README.md`:164-166 shows the old directory returns only on rollback); `/home/arm/backups/afldb-scheduled` then
receives only the weekly verify dump (`R7/DESIGN.md`:57-58). The install procedure makes the pull-source change a prerequisite
(`R7/backup/README.md` §5 step 5, :153-157; `R7/DESIGN.md`:114-115; OP:899). The pack lists that change only under Option 1
(D-R2-OPTIONS.md:188) and gives M its own new key line (SCHEDULE.md:23), so streamanator's existing key stays confined to the old
directory and E1 stops receiving nightly dumps. On the proposed dates (Phase 3 on 23–24 Dec, M's first night 27 Dec) production has
no nightly off-host copy for three or more nights, in the week that also carries a possible power cycle, an access change and a
release with a migration; if M slips, longer. Related, not verified on the host: until P2 the production checkout is `7d92042f`,
whose `scheduled-backup.sh status` has no sealed-state setting (0 occurrences of `SEALED_STATE`; 4 at CAND-M), so any probe of it
reads a `last-backup.json` that stops advancing.
Fix text:
- D-R2-OPTIONS.md F6, replace the consequence with: "E1 is good recovery evidence today. **It stops receiving nightly dumps the
  night production Phase 3 is installed** (the sealed unit publishes only to `/var/lib/afldb-backup/published`; R7 backup README §5
  step 5) unless its source is switched in the same session."
- SCHEDULE.md C2, append: "Same session, owner (an unprivileged edit of production `arm`'s `authorized_keys`, OP:899): change the
  existing streamanator pull key's forced command from `rrsync -ro /home/arm/backups/afldb-scheduled` to
  `rrsync -ro /var/lib/afldb-backup/published`; add `AFLDB_BACKUP_SEALED_STATE_DIR=/var/lib/afldb-backup/state` to the status probes.
  Next morning confirm streamanator's pull log shows END rc=0 and a new `afldb_prod-<that date>-*.dump`. STOP the schedule if it
  does not: the release does not proceed without a working nightly off-host copy."
- CHECKLIST.md: new row B5a "E1 pull source switched with Phase 3; first post-switch night verified", class BLOCKER · PROD.
- D-R2-OPTIONS.md §6: new risk row "No nightly off-host copy between Phase 3 and M's first night" (Option 2: present unless the
  E1 switch is done; Options 1/3: present until the r10 upgrade).
- Ask the coordinator to confirm read-only what, if anything, runs `scheduled-backup.sh status` on production between Phase 3 and P2.

**H-2. OD-4 recommends a provider power cycle of production without saying it is the reboot that ISSUE-351 holds NO-GO.**
OWNER-DECISIONS.md:11 ("if locked, (i) in a quiet hour … the release is impossible without one of them"), D-R2-OPTIONS.md:149-150,
SCHEDULE.md:22, :49. OP:476-478 states that routes (i) and (ii) need "a reboot or outage (the Wednesday reboot is NO-GO today)".
R6 (the attended reboot) is NO-GO and its gates need a qualified off-host endpoint, which does not exist yet (IssuesIndex.md:484-490).
RELEASE-PACK.md:33-36 itself records 64 unattended-upgrade runs since 1 Dec, so a power cycle boots whatever kernel and packages are
pending, unattended by any gate, over the holidays. The pack treats it as "a short outage".
Fix text for OWNER-DECISIONS.md OD-4, Recommendation cell: "Try the Recovery Console first (no outage). **If root is locked, routes
(i) and (ii) reboot production. That is in substance the R6 reboot, which is NO-GO, and its backup gates cannot be met before an
endpoint is qualified. This pack makes no recommendation to reboot.** The owner chooses between: (A) accept an ungated reboot, only
after reading `/var/run/reboot-required` and the pending kernel (read-only), with that day's dump copied off-host and its sha256
compared with production's, the console open, an attended daytime window outside 02:00–05:30, and a decision in advance on what to
do if the service does not return; or (B) no reboot, no release before 1 Jan, and ISSUE-410's display change accepted (Low). Route
(iii) qualifies only if it logs in as root directly (OP:482-483)." Add the same sentence to D-R2-OPTIONS.md §7.1 and mark Phase 0 in
SCHEDULE.md §3 as the first schedule risk ("UNKNOWN whether a console root login exists; nothing after C2 starts until it does").

### MED

**M-1. SCHEDULE §4 puts `ws-vars` and `ws-kh` after the steps that need them.** SCHEDULE.md:69-70. 4.5a at 18:20 uses `ADM`, which
`ws-kh` defines (OP:131-132, :800), and `adm-vars` takes values typed from the workstation's `ws-vars`/`ws-stage` output (OP:181,
:247); RB row N gives the order "`ws-vars`, `ws-kh`, 4.4, 4.5 and 4.5a afresh … then `ws-v7` and `ws-4.6`". As written 4.5a fails
(`ADM: command not found`). Fix: in the 18:00 row append "then OWNER-PROCEDURE §A `ws-vars`, `ws-kh` in the same shell"; in the
18:50 row delete "`ws-vars`, `ws-kh`," leaving "`ws-v7` (PINREV = the reviewed head), `ws-4.6`"; in the 18:20 row add "4.5 in a
**new** [ADM-ROOT] session (OP:799); 4.5a at least a minute after the last connection (OP:800)".

**M-2. The free-disk read is scheduled after migration 119 is applied.** SCHEDULE.md:79 (20:37, after row 5a at 20:25),
CHECKLIST.md:23, RELEASE-PACK.md:99-101. A STOP there leaves production at 119 serving `7d92042f` (the D-R5 state, RB §4a "5a
apply") and burns the dated revision. The review's condition is "before the build"; nothing requires it to be after 5a. Fix: move
the row to 19:58, before row 3 ("read-only, before P1: `$S 'df -h /home/arm/afldb-releases /home/arm/backups /tmp'`; below the
OD-14 floor: STOP before P2, nothing written"), keep a second read before row 6 as a record only, and add a read-only reading by
the coordinator on a day before the sitting so the floor is not first tested on the night.

**M-3. Three different "last day" rules for the owner's production work.** D-R2-OPTIONS.md:22-23 ("Phases 0–4 … by about Sun 27
Dec, [else] no option delivers"), :218-219 (Tue 29 needs completion Sat 26 evening, first night Sun 27), OWNER-DECISIONS.md:8
("cannot be finished by Sat 26 Dec, defer"), SCHEDULE.md:38-40 (Tue 29 needs C3 on Fri 25, first night Sat 26), :45 (Wed 30 needs
Sat 26), :53 (Thu 31: "first night Mon 28 or Tue 29"), :27 (Phase 4 "any day before D"). By the pack's own chain the Thu 31 10:00
fallback is reachable with C2+C3 complete by **Mon 28 evening** (first night Tue 29; C5, C6, C8 Tue 29; Astra Wed 30), and Phase 4
may run as late as Tue 29/Wed 30. OD-1 as written tells the owner to defer two days early. Fix: one table in SCHEDULE.md §3, cited
by the other two files in place of their own dates:
"| Sitting | C2 (Phases 0–3) + C3 (M installed) complete by | First night | C5 | C6+C8 | Astra | C11 | Phase 4 by |
| Tue 29 20:00 | Fri 25 evening | Sat 26 | Sat 26 | Sun 27 | Mon 28 | Tue 29 17:00 | Mon 28 |
| Wed 30 20:00 | Sat 26 evening | Sun 27 | Sun 27 | Mon 28 | Tue 29 | Wed 30 15:00 | Tue 29 |
| Thu 31 10:00 | Mon 28 evening | Tue 29 | Tue 29 | Tue 29 | Wed 30 | Wed 30 evening | Wed 30 |
Defer (OD-11) only if C2+C3 are not complete by Mon 28 evening." Correct D-R2-OPTIONS.md:218 (Tue 29 needs first night Sat 26).

**M-4. "Earliest genuinely achievable … realistic Wed 30" rests on a first-pass Astra PASS, and OD-6 puts the largest review last.**
SCHEDULE.md:42-49, D-R2-OPTIONS.md:219, OWNER-DECISIONS.md:9, :13. The chain gives Astra one day (Tue 29) for the re-pin
`bb6bcb24` (item 8b, the largest item, RB:343), two or three dated variants and the pin, with no round for findings. The last Astra
review of this packet family went FAIL, FAIL, PASS (IssuesIndex.md:486). Item 8b depends on neither the date nor the endpoint:
`bb6bcb24` has existed since 22 Dec. Fix: (i) OD-6 recommendation: "Ask Astra to start item 8b on `bb6bcb24` on Wed 23 Dec; on Tue
29 she reviews only the dated diff and the pin on top of it." (ii) SCHEDULE.md:42 heading: "earliest achievable with zero slips;
needs a first-pass PASS from Astra on Tue 29; one finding that changes bytes moves the sitting to Thu 31, a second misses 1 Jan."
(iii) Add to C10 "Needs: 8b from C1 (no dependency on C6/C8)".

**M-5. The Thu 31 fallback is two or three more reviewed variants and a second merge on the last day; "only one is merged" hides
that.** SCHEDULE.md:53-58, :101. After a Wed 30 NO-GO the 30 Dec variant is already on `main`; a sibling-branch 31 Dec variant
conflicts with it in the same literal lines, in OP:115/:188 and in RB §0, and must be resolved by hand on reviewed bytes on the
morning of the sitting; its wrapper rule (31 Dec and 1 Jan) is a third `P_VERIFY`; a new `APPROVAL-2026-12-31.md` and a tag move
follow; the 14:00 form is a further set of literals. Fix: replace "on a sibling branch" (:101) and "only one is merged" (:55) with
"prepare the 31 Dec variant as a commit stacked on the 30 Dec head (a linear successor, so the later merge is conflict-free and its
`SREV4` is reachable from `main`); Astra reviews both commits on Tue 29; the fallback is merged only after a Wed 30 NO-GO, with its
own approval file, tag move, clone update and row 0. Choose 10:00 or 14:00 for the fallback now: each is a separate variant."

**M-6. Sixty minutes before the cutoff for rows 3–8 is asserted without timing evidence.** SCHEDULE.md:13-15, :73-82. The 2 Dec
shape predates rows 5w, 5a, 5b and the disk read; RB §2 says a window "should allow for both". The plan reaches P3b "~20:50" with
the cutoff at 21:00, and the production build time is not cited anywhere in the pack. A missed cutoff after 5a leaves 119 live under
D-R5, owes row N and costs the date; the 24 Nov sitting ended exactly there (IssuesIndex.md:172). Row 0 enforces only start before end, start
before the cutoff and restart-by no later than the end (RB:402-404), so the owner may choose a longer lead. Fix: OD-2 recommendation "19:30–22:00, cutoff 21:00, restart-by
21:05 (90 minutes before the cutoff)", shift 4.4 to 17:45 and G0 to about 18:49, and add to SCHEDULE §4: "the owner's P4 'go' is
given by 20:50; cite the lifecycle's measured build duration here".

**M-7. Two of the printed commands for the new endpoint would cost a night or weaken the host.** D-R2-OPTIONS.md:163, :165.
(i) `timedatectl set-timezone Australia/Melbourne` with `cron` already running: cron keeps the zone it started with until it is
restarted, so the `10 3 * * *` job fires at 03:10 UTC (14:10 AEDT) and the night has no dispatch in [D 03:10, D 03:11) (QO:133-134):
"possession only", one release day lost. (ii) `systemctl disable --now apt-daily-upgrade.timer` leaves an internet-facing backup
host unpatched; that timer does not reboot by itself. Fix: line :163 becomes
"`timedatectl set-timezone Australia/Melbourne && systemctl restart cron && date && systemctl show cron -p ActiveEnterTimestamp`
(cron must be restarted after the zone change; on the first morning check `journalctl -t CRON --since 03:09 --until 03:12` shows
the dispatch)"; line :165 becomes "keep unattended upgrades; set `Unattended-Upgrade::Automatic-Reboot "false";` (or
`Automatic-Reboot-Time "05:30";`) in `/etc/apt/apt.conf.d/50unattended-upgrades`".

**M-8. OD-12's acceptance text overstates the migration header.** OWNER-DECISIONS.md:19 and RELEASE-PACK.md:52-53 say "neither
table holds names or e-mail (migration header :22-25)". The header says `admin_user_id` is an integer id, never a name or e-mail,
and "`note` is a curator's free text" (`src/db/migrations/119_draftguru_gate_app_read.sql`:23-25 at CAND-M). Fix, both places:
"`admin_user_id` is an integer id (no name or e-mail column); `note` is curator free text and `data_overrides` holds
curator-entered values, so the public application's role can then read whatever curators typed there. No CAND-M production code
path reads either table (only the DEV bridge gate does)." Keep the suggested owner sentence.

**M-9. Option 3A is not yet precise enough to sign.** D-R2-OPTIONS.md:112-128, :139, :205-209.
(i) The decision text does not say what it sets aside. Add: "This sets aside, for that use only, my 5 Dec decision to keep Q1–Q5
and the wrapper's refusal of streamanator (Astra's r9 merge blocker 1)." The pack says so for 3B (:119-121) but 3A has the same
effect for `release-g0`.
(ii) "One sitting only" does not cover row N, which makes a second `release-g0` call on D+1 (RB row N step 4). Replace with "exactly
two gate uses: G0 on sitting day D and row N's G0 on D+1; a re-sit needs a new acceptance".
(iii) The residual table implies root-level forgery ends once F1 is remedied (:139 "with F1 unremediated, root-level forgery too").
A host whose operator account has been root-equivalent since installation cannot be shown clean by removing groups. Add a row:
"Earlier root-equivalence of `arm` | C2 removes future escalation only; persistence from before C2 cannot be excluded short of a
reinstall, so root-level forgery stays unexcluded under Options 1 and 3", and qualify D-R2-OPTIONS.md:73 and :83 ("Q3 holds only
going forward, and only if the host was not altered while `arm` was root-equivalent, which cannot be shown").

**M-10. The rollback's restart is an owner root step after Phase 4, and the schedule assigns nobody.** SCHEDULE.md:87 ("≤ 21:45 | —").
Row R needs "the owner's bare restart" (RB row R); after Phase 4 `arm` cannot `sudo`, and the hold is released at 21:08
(SCHEDULE.md:84). Fix: "≤ 21:45 | owner [ADM-ROOT] kept open until 22:00, Claude | latest rollback start: Claude runs R1 `links`;
the **owner** restarts in [ADM-ROOT] (`systemctl restart afldb`; `arm` has no sudo since Phase 4); Claude runs R2 `verify` and S9".
Add to the preconditions (:63): "the owner stays reachable with an admin root session until the window ends".

**M-11. No freeze of `main` between the tag move and the close of row N.** SCHEDULE.md:31, :63-64. `ws-accept` requires
`refs/heads/main` = the tag = the clone's HEAD (RB:335-339; QO "main that moved past the tag gives failed=authority"), on D and again
for row N on D+1. This cycle has seven other streams with branches waiting to merge. Fix: add to C11 and to §4's preconditions:
"From the tag move until row N closes on D+1, nothing merges to `main` (any commit there makes `ws-accept` answer `failed=authority`
until the owner moves the tag again after review). The coordinator holds every other PR."

### LOW

- **L-1. G0 at "19:15" puts the confirm call inside :16–:18.** SCHEDULE.md:71 (also :15, :38, :43, :52). `ws-gate-g0` makes the G0
  call, sleeps 61 s, then makes a new production connection (OP:262-265). Fix: "19:19 (so both calls fall after :18)", and 09:19 for
  the daytime form.
- **L-2. F5/F6 are not supported by the committed inspection copy, and one sentence is wrong.** D-R2-OPTIONS.md:50-51;
  `STREAMANATOR-INSPECT-20261222.txt` has no script hashes and no pull-log lines. The log does not show "only BEGIN/END": it has
  OUTPUT and 547 VERIFIED lines (the r9 form). Fix: append the two `sha256sum` lines, the `grep -c` result and the last BEGIN/END
  pair to the inspection copy; reword to "no RECEIVED or RECEIPT lines (r9 VERIFIED lines only)".
- **L-3. Review condition 4 (Stream V's clean run) is not in the blocker list.** CHECKLIST.md:25, :80; V's return was empty when
  this review ran. Fix: class A19 "BLOCKER until Stream V reports", add A19 to E1's list.
- **L-4. Stale RUNBOOK text not in RELEASE-PACK §14.** RB:356-359 (item 10: "DEV has not served CAND-M") and RB:368-375 (item 12:
  "nobody has read it") are both overtaken; RB:390 still requires item 10 "by the owner's recorded decision either way". Fix: two
  rows in §14, and one line in OWNER-DECISIONS ("OD-7a: confirm RUNBOOK §5 item 10 is met by DEV serving CAND-M's application tree
  as Classic, `210ebdc6e781-…`").
- **L-5. Limits other than 3 h are not in the day plan.** SCHEDULE.md:71. Add: "`ws-accept` within 10 min of the confirm call and
  within 1 h of the verdict (`afldb-gate-accept.sh`:163-166); a failed weekly restore verification at Wed 03:30 leaves a FAILED
  marker that G0 reads (`R7/verify/bundle/g0-core.sh`:44-45): check it on Wed morning."

### INFO

- I-1. `SHA256SUMS` 7/7 OK; branch head on origin equals the reviewed commit.
- I-2. The production address in the inspection copy (`Host afldb-prod`) is already in the repository (`deploy/afldb-disk-check.sh`
  and others); no new disclosure. No key material in the copy.
- I-3. streamanator's pull log has 28 runs for 29 nights (23 Nov – 21 Dec); the 8 Dec 03:10 run is absent. It supports F7: a missed
  night is a real event on that host.
- I-4. D-R2's central statements are correct and plainly made: D-R2-OPTIONS.md:9-11, :61-64 (no control on a host survives root on
  that host), §4's genuine/compensating split, C8 as the only control that survives scenario (b) while detached, and the refusal to
  prepare 3B.
- I-5. No step in the pack writes to production outside an owner-labelled step or a RUNBOOK row that runs under the dated approval;
  every D-R2 command is marked NOT EXECUTED. The one non-packet command (`df -h`) is read-only.
- I-6. The owner should keep M's admin key out of every automated session: sessions that hold `~/.ssh/afldb_dev` are
  root-equivalent on streamanator, and using M's key from one would undercut Q3/Q4 in substance though not in wording.

## 4. Method

Read all eight pack files, the author's return and ledger proposal, `PROD-LEDGER.md`, the consolidated review, RB §2–§6, OP §A,
§0, Phases 0, 3, 4, §8, §10, QO §0–§5, `afldb-gate-accept.sh` :1-260, R7 backup README and DESIGN, the 22 Dec re-pin record §6–§11.
Recomputed every fingerprint from Git. Two read-only SSH commands on streamanator (`sha256sum` and `grep -c` on the installed pull
scripts; a record-type tally and tail of the pull log; `systemctl cat` of one unit): no state change, no `lxc`, no production
contact. Not checked: production state (coordinator's record taken as given), the build duration on production, provider behaviour.
