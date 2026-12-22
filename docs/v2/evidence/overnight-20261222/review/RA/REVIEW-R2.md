# Independent review RA, round 2: narrow re-check of the ISSUE-351 pack fixes

Re-checked: `claude/on-351` head `b1496fa2aee4a58c6c394798cf152e25b59cb97c` (local worktree and `origin` agree) against round 1
(`REVIEW.md`, of `0ae9e48b`) and Stream A's disposition table (`returns\A\RETURN.md` §5a). Read-only; no production contact, no
streamanator contact this round, no sub-agents. Unchanged material was not re-reviewed.

## Verdict: ACCEPT

All 18 round-1 findings are CLOSED. The new build-admission item is confirmed and OD-14 is consistent with it. No new error of MED
or above was introduced. Two new LOW notes (N-1, N-2) are optional and do not hold the pack.

## 1. Scope and integrity

- `git diff 0ae9e48b b1496fa2 --stat`: 8 files, all under `docs/v2/evidence/overnight-20261222/351/` (236 insertions, 108
  deletions). Nothing else touched.
- `SHA256SUMS` at `b1496fa2`: 7/7 OK (each file's blob re-hashed from Git).
- Searched the new head for superseded text: no "sibling", "19:15", "09:15", "about 2 GB", "20:00", "only one is merged", "names or
  e-mail", "one sitting only" or `disable --now` remains. The one "10:00" left (SCHEDULE.md:79) explains why that form was dropped.

## 2. Per-finding status

| Finding | Status | Check |
|---|---|---|
| H-1 nightly off-host copy ends at Phase 3 | **CLOSED** | D-R2-OPTIONS F6 now states the stop; SCHEDULE C2 and D-R2 §7.1 put the forced-command switch in the Phase 3 owner session with a next-morning check and a STOP; CHECKLIST B5a is BLOCKER · PROD and is in E1's list; new risk row in D-R2 §6; RELEASE-PACK §5. The claim that streamanator needs no change is right: the installed wrapper pulls `"$PROD:/"` (kit at `88be90f0`, line 42), and the installed `offhost-pull.sh` (`8ba00067`:35-36, :84-86) takes `*.dump` and `*.dump.sha256` with a one-line `<sha256>  <name>` sidecar, which is what `published/` holds. C2a covers the freshness-probe question as an owner read-only step |
| H-2 OD-4 recommended a power cycle | **CLOSED** | OWNER-DECISIONS OD-4, D-R2 §7.1, CHECKLIST B4 and SCHEDULE C2 now say routes (i)/(ii) reboot production, that this is in substance the R6 reboot held NO-GO, and that the pack makes no recommendation to reboot; choices (A) with five preconditions or (B) are given; OD-11 cross-refers |
| M-1 `ws-vars`/`ws-kh` order | **CLOSED** | SCHEDULE §4: both in the 17:30 row in the same shell; 4.4 at 17:45; 4.5 in a new [ADM-ROOT] session at 17:50; 4.5a at 17:55 "at least a minute after"; `ws-v7`/`ws-4.6` at 18:05. Order matches RUNBOOK row N and OWNER-PROCEDURE:798-801 |
| M-2 disk read after 119 | **CLOSED** | Read moved to 19:20, before P1, STOP before P2; second read at 20:07 is record-only; owner reading on an earlier day is a precondition |
| M-3 three cut-off rules | **CLOSED** | One table, SCHEDULE §3.1; OD-1, D-R2 §0 item 4 and §9, README and CHECKLIST B5/B6 cite it. The three rows are internally consistent with the chain (checked each column); "defer only if C2+C3 not complete by Mon 28 evening" |
| M-4 Wed 30 "realistic"; OD-6 | **CLOSED** | §3.3 heading and text say zero slips and first-pass PASS; OD-6 and C10 start 8b on `bb6bcb24` on Wed 23; CHECKLIST A10 |
| M-5 fallback variant | **CLOSED** | §3.4 and §5 step 5: one afternoon form (13:30–16:00), a commit stacked on the Wed 30 head, merged only after a NO-GO and after row N closes, own approval, tag move, clone update, row 0, third `P_VERIFY` |
| M-6 60 minutes to the cutoff | **CLOSED** | 19:30–22:00, cutoff 21:00 (90 min); P3b about 20:20; owner "go" by 20:50; production build durations cited (npm ci 16 s, build 225–248 s) with their evidence paths |
| M-7 endpoint commands | **CLOSED** | D-R2 §7.2: `systemctl restart cron` after the zone change, with the first-morning `journalctl -t CRON` check; unattended upgrades kept, `Automatic-Reboot "false"` |
| M-8 OD-12 rationale | **CLOSED** | OD-12 and RELEASE-PACK §3 now say `note` is curator free text and `data_overrides` holds curator-entered values. The author did not adopt my sentence "no CAND-M production code path reads either table" and says not every caller was traced: that is the more accurate statement and I accept it |
| M-9 Option 3A precision | **CLOSED** | §5.3 and the §8 decision text state what 3A sets aside (5 Dec decision, r9 merge blocker 1); "exactly two gate uses", re-sit needs a new acceptance; new residual row for earlier root-equivalence; Q3 qualified in §4 (both places) |
| M-10 rollback restart owner | **CLOSED** | SCHEDULE §4 ≤ 21:45 row and preconditions; RELEASE-PACK §4; CHECKLIST B6 |
| M-11 `main` freeze | **CLOSED** | SCHEDULE C11, C13 and §4 preconditions; OD-15; CHECKLIST A12a, in E1's list |
| L-1 G0 minute | **CLOSED** | G0 at :49 (18:49, 12:49); both calls clear of :16–:18 |
| L-2 inspection evidence | **CLOSED** | Addendum in the inspection copy matches what I read on the host in round 1 (same two hashes, 0/0, 28/28/547, same last BEGIN/END); F5 reworded |
| L-3 Stream V condition | **CLOSED** | A19 is "BLOCKER until Stream V reports" and is in E1's list |
| L-4 stale RUNBOOK items | **CLOSED** | Two rows in RELEASE-PACK §14; OD-7a; CHECKLIST A15a |
| L-5 other limits | **CLOSED** | 10 min / 1 h / 3 h in the G0 row; Wed 03:30 FAILED-marker check in the preconditions and RELEASE-PACK §5 |
| §1(c) caveat, I-6 | **CLOSED** | Unverified externals named at D-R2 §0 item 2 and §5.3; M's admin key kept out of automated sessions (§5.2) |

## 3. New item: build admission floors and OD-14

**Confirmed.** At CAND-M `deploy/release.mjs`:77 is `requireAvailableMb: { 'in-build': 3200, 'off-host': 2100 }` and :78 is
`requireFreeGb: 6`. The build reads memory and free disk on the release root at :1627-1628 and refuses at :1634-1636 (memory) and
:1638 (disk). The packet's P3 (`release-18a018d6-successor-20261201/scripts/r1-p3-build.sh`:141-143 on `main`) passes
`--typecheck off-host`, `--smoke-paths` and `--typecheck-evidence` and neither `--require-free-gb` nor `--require-available-mb`,
so the defaults apply: 6 GB and 2,100 MB. Both refusals would come at row 6, after migration 119 is applied.

**OD-14 is consistent.** The proposed floor (10 GB free on the filesystem holding `/home/arm/afldb-releases`, 2,400 MB MemAvailable)
is above both admission values, and it is read before P1 with a STOP before P2 (SCHEDULE §4 19:20; CHECKLIST A17; RELEASE-PACK §6a).
My round-1 "about 2 GB" was below the build's own disk floor and is rightly replaced. The cited November production readings
(2,773–2,986 MB available) clear 2,400 MB, so the floor is passable. I did not open the four cited build logs.

## 4. New notes (LOW, optional)

- **N-1.** README.md:13 still says "OD-1 to OD-14"; the table now also has OD-7a and OD-15. Fix: "OD-1 to OD-15, with OD-7a".
- **N-2.** MemAvailable moves, and the 19:20 reading is 48 minutes before the build's own check at about 20:08. A memory refusal at
  row 6 would still leave 119 applied. Cheap extra exit: repeat `free -m` at about 19:53, after row 5w and before row 5a, and STOP
  before 5a below 2,400 MB (P2 has run by then, so row N is owed, but 119 is not applied). Worth one line in SCHEDULE §4; not
  required.

## 5. Not re-checked

Production state, provider behaviour, and anything unchanged since `0ae9e48b`. Stream V's result is still outside this review
(A19 carries it as a blocker).
