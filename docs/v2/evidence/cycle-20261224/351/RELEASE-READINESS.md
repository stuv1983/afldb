# ISSUE-351 release readiness after C8 (24 Dec 2026, cycle c24 stream R)

**PROVISIONAL. NOT APPROVED. No owner decision is recorded here as made except OD-R1** (remediation and qualification only, not
release approval; quoted in [C8-CHANGE-RECORD.md](C8-CHANGE-RECORD.md) §1). This replaces, for planning, the dates of
`../../cycle-20261223/351/RELEASE-PREP-REFRESH.md` §2 and `../../cycle-20261223b/351/RELEASE-BLOCKERS-20261223b.md`. Those files are
records and are unchanged.

## 1. What changed since 23 Dec (b)

* **N1 (migration 120 makes row 5a STOP): fixed in the C8 logic revision and qualified on isolated copies** (`SREV4` `b924365b`,
  manifest `004d0814…`, C8 r2 after the internal review RR; C8 r1 `659f92e3` / `5fac1590…` superseded; [README.md](README.md)). It still needs the dated revision, the remaining harnesses and Astra's review (C10).
* **The owner's 24 Dec instruction (§9):** "I have not accepted the existing backup independence risk." "I have not authorised
  purchasing a VPS." "Do not assume the production release must occur before January if the mandatory safeguards cannot be
  satisfied." The off-host endpoint chain (rows 3-12 and 24 of the 23 Dec table) cannot start before a purchase authorisation.

## 2. Honest statement: the ISSUE-410 deadline

ISSUE-410's production obligation is CAND-M serving before **11:00 AEDT Fri 1 Jan 2027** (2027-01-01T00:00Z). **It will almost
certainly be missed, and this plan does not assume otherwise.** The last window on the 23 Dec table (T31, Thu 31 Dec) needed the
endpoint account by Sun 27, production Phases 0-3 and the pull install by Mon 28, a qualifying 03:10 night by Tue 29, C8 dated by
Tue 29 and Astra by Wed 30, each on its first attempt and across the 25, 26 and 28 Dec public holidays. With no endpoint purchase
authorised on 24 Dec, and the provider's activation time and written storage confirmation still unverified, that is not realistic,
and C8 now asks Astra to review new logic as well as dated literals.

**What missing it means.** Production serves `7d92042f`, whose AFL player profile header decides "still playing" from the wall
clock (`finalSeason >= the current UTC year`, `src/app/players/[slug]/page.tsx`:223-224 at `7d92042f`; ISSUE-410). From
2027-01-01T00:00Z every AFL player whose last season is 2026 is shown with a closed career span, read as finished, until a release
with the clock-free rule (CAND-M) serves. It is display-only: no data is written or lost, AFLW is unaffected, and it corrects itself
when CAND-M serves. There is no faster path: any production release, an application-only hotfix included, goes through the same G0
gate, which needs the qualified endpoint. **Owner decision OD-11 (accept the ISSUE-410 display change for the deferral) is due before
1 Jan**; it is not recorded as made.

## 3. Blockers: owner, dependency, earliest realistic date

X = the day the owner authorises an independent endpoint (OD-1 / D-R2, with the purchase). Day offsets assume each step succeeds
the first time and no step waits on a holiday; slip any one and every later row slips.

| # | Blocker | Owner | Depends on | Earliest realistic |
|---|---|---|---|---|
| B1 | **Endpoint decision and purchase authorisation (OD-1 / D-R2).** The backup independence risk is not accepted; streamanator alone is not a qualifying endpoint | owner | Stream K's endpoint runbooks and provider review (`docs/v2/evidence/cycle-20261224/dr2/`; not written by this stream) | X (owner's choice; not before Stream K delivers) |
| B2 | Provider account, MFA, VM in Melbourne, host-local disk, no volume (C3a); the provider's written storage confirmation | owner | B1 | X (activation time unverified) |
| B3 | Endpoint console setup (M §2: host key, `afldb-admin`, prerequisites, verifier `--role offhost`, first owner checks) | owner | B2 | X+1 |
| B4 | OD-4 Phase 0 route, then production Phases 0-3 with the E1 forced-command switch (C2) | owner (production session) | OD-4; not the endpoint | any owner session; for the chain by X+2 |
| B5 | Pull install on the endpoint (M §3: reviewed scripts, pull key generated on M, `rrsync -ro` on production, the r3 crontab) (C3) | owner | B3, B4 | X+2 evening |
| B6 | First qualifying 03:10 night at the endpoint (C4); `candidate-version` and `candidate-g0 <date>` exit 3 COMPLETE that day (C5) | owner | B5 | X+3 |
| B7 | Qualification record, second reader, the owner's `QUALIFIED-ENDPOINT` pin commit (C6); RUNBOOK §5 item 3 | owner + reviewer | B6 | X+4 |
| B8 | **Sitting date and window (OD-2 / D-R3)** | owner | the chain above | before B9 (the date must be at least X+6) |
| B9 | **Dated C8 revision**: re-dating procedure ([C8-CHANGE-RECORD.md](C8-CHANGE-RECORD.md) §5); the freeze check; seven literals; the verify packet release rule, `build-sums.sh`, new `P_VERIFY`; new `SREV4` and manifest | coordinator | B8; every pending PR merged first; no migration ≥ 121 on `main` | B8 + half a day (X+4 at the earliest) |
| B10 | Harness reruns at the dated revision, including **rehearse-d4, d4p4 and g0date** (not run in c24: systemd user units, docker and other streams' ports are outside the c24 rules) | coordinator | B9; the cycle's authorisation for those harnesses | with B9 |
| B11 | **Astra's review (C10)**, scope §4 | Astra (external), requested by the owner (OD-6) | B9, B10, B7 (for the pin) | B9 + Astra's turnaround (unknown; at least X+5) |
| B12 | OD-3 Phase 4 approval, then production Phase 4 (C7) | owner | B4 | X+5 |
| B13 | OD-7 (`TREE_APP` self-pin) and OD-7a (RUNBOOK §5 item 10, DEV Classic evidence) recorded | owner | none | before B9 |
| B14 | OD-12 (the 119 grant; CHECKLIST A18) recorded; the ISSUE-425 privilege work may change what is asked | owner | ISSUE-425's outcome | by B16 |
| B15 | RUNBOOK §5 item 12 (G-011): the owner reads the serving `release.json` `migrationHead` (read-only) | owner | none | any day before B9 |
| B16 | `APPROVAL-<D>.md`, merge commit, tag move, the owner's clone at it; row 0 (with its `refs` input) passes; **`main` frozen until row N** (C11, OD-15) | owner | B7, B11, B12, B13, B14, B21 | X+6 |
| B17 | OD-14 free-disk and memory reading the day before | owner | none | D-1 |
| B18 | The sitting (rows 0-15), after D's own 03:10 receipt at the endpoint | owner + Claude | all above | **D = X+6 at the earliest** |
| B19 | Row N the next morning (closes the freeze) | owner | B18 | X+7 |
| B20 | After the release: D-R4 records commit (and N4: `main`'s pending list cut to `120_…` only), OD-9 data steps, ISSUE-410 production check | coordinator / owner | B19 | after X+7 |
| B21 | **Sitting precondition: no migration collision on origin** (review RR I-4). Inside the row 5a bracket every `origin` branch not merged into CAND-M is in the runner's collision check, and row 5a's delta pin requires `CAND..PREP` to be exactly the excluded 120. So at the freeze: (i) no unmerged `origin` branch may carry a different file under a migration name that CAND-M, PREP or another branch has, or a second name for one migration number (each STOPs row 5a; `duplicate-name` / `duplicate-number`); (ii) no further migration may be merged to `main` before row N (the delta pin STOPs; a new reviewed C8 revision would be needed). **This cycle has unmerged schema branches:** `claude/c24-425` (`f8290d19`, `121_narrow_app_read_curator_decisions.sql`, provisional) and `claude/c24-426-schema` (`f90f591c`, `122_data_issue_adjudications_internal_dob.sql`, provisional; BLOCKED by review RJ HIGH-1). On 24 Dec (`origin/main` `1c9dc445`) row 0's ref check reads PASS over 17 refs (CAND, PREP and 15 unmerged origin branches): the two do not collide today. Both are **PRESERVED and must NOT merge, per the owner's 24 Dec continuation instruction ("Preserve: claude/c24-425. claude/c24-426-schema. Do not merge migrations 121 or 122.") and §14 (schema-dependent changes on a separate clearly documented branch); not before the CAND-M release (review RR3's condition for fix A′; 122 is also BLOCKED by review RJ HIGH-1)**. Before the freeze the owner chooses one: **(a)** bundle each to retained storage, verify the bundle, then delete both from `origin`, so row 0/5a sees no same-numbered migration; or **(b)** keep them, re-run the row 0/5a check at the sitting and accept the STOP if numbering collides. Row 0 input 8 shows any collision before the freeze. The superseded `claude/c24-426` (`bf3d09ef`, unmerged, retained on `origin` as the only copy of its round-1 run records; disposition recorded under ISSUE-426) carries no migration and does not affect B21 or row 5a | coordinator / owner | the ISSUE-425 and ISSUE-426 decisions | before B16 (the freeze) |
| B22 | **Sitting precondition: no reboot or upgrade in the window, read on production by the owner (READ-ONLY)** (stream H, c24, relayed by the coordinator). CAND-M `3439bb3f`'s frozen `deploy/release.mjs` host gate has none of stream H's new checks (logind scheduled shutdown, unattended-upgrades `Automatic-Reboot`, reboot timers, overdue kernel). DEV's reboots came from three mechanisms (u-u `Automatic-Reboot` 03:00, an owner-made `apt-auto-upgrade.timer` with `NEEDRESTART_MODE=a`, `apt-auto-reboot-if-required.timer`). Production's reboot settings have **not been read since 2026-11-14**. The owner runs, in the attended session, at sitting start and again immediately before the promote (row 7), the read-only commands of §3a; STOP rule there. CAND-M is not changed. **Not done this cycle:** these commands must enter the dated C8 RUNBOOK text before the sitting (review RR round 2 note) | owner (production session; Claude may not contact production) | none (stream H's DEV evidence: `docs/v2/evidence/cycle-20261224/reboot/`) | D (sitting start) and before row 7; a first read on any owner day before B16 is recommended, so a finding can be fixed in an owned window |

### 3a. B22: the owner's read-only production reboot pre-check (stream H's proposal, recorded, not run)

Run in the owner's attended production session, READ-ONLY, at sitting start and again immediately before the promote:

```
ls -l /var/run/reboot-required /var/run/reboot-required.pkgs 2>&1; cat /var/run/reboot-required.pkgs 2>/dev/null
busctl get-property org.freedesktop.login1 /org/freedesktop/login1 org.freedesktop.login1.Manager ScheduledShutdown
apt-config dump | grep -E '^Unattended-Upgrade::Automatic-Reboot'
systemctl list-timers --all --no-pager | grep -E -i 'reboot|upgrade'
uname -r; ls /boot/vmlinuz-*
```

**STOP rule:** do not start (or do not promote) if a shutdown or reboot is scheduled; or `/var/run/reboot-required` exists while
`Automatic-Reboot` is "true" or a `*reboot*` timer is enabled; or any `*reboot*`/`*upgrade*` timer other than `apt-daily-upgrade`
(already gated by CAND-M's host gate) is due before the sitting's end. The owner then reschedules or cancels (`shutdown -c`), or
reboots first in an owned window. An overdue kernel (running older than the newest installed) is the owner's choice to reboot before
the sitting. Source: stream H's return, §5 item 3 (DEV evidence; production state unread since 2026-11-14). These commands are not in
the frozen packet or the RUNBOOK; adding them to RUNBOOK row 0 or row 7 text belongs to the dated C8 revision (C8-CHANGE-RECORD §5).

**Critical path:** B1 -> B2 -> B3 -> B5 -> B6 -> B7 -> B11 (pin part) -> B16 -> B18 -> B19, with B8 -> B9 -> B10 -> B11 joining at
Astra. B4 and B12 are on the path only if they are not done earlier: both can be done in owner sessions before B1. **Earliest
realistic sitting: X+6.** Example: if the owner authorises an endpoint on Mon 4 Jan 2027, the sitting is about Sun 10 Jan at the
earliest, later if the provider, Astra or a qualifying night needs a second attempt.

## 4. Astra (external) review: what C10 must cover

An internal review is never Astra approval. None of this cycle's work has been reviewed by Astra. C8 has had one independent
**internal** review (RR, 24 Dec, MERGE-WITH-FIXES: 0 CRIT/HIGH, 2 MED, 3 LOW, all applied in C8 r2; [C8-CHANGE-RECORD.md](C8-CHANGE-RECORD.md)
§4a). RR's round 2 (24 Dec, MERGE, 0 findings) re-reviewed C8 r2 (`ef723207..4d6a8a34`); it too is internal, is not Astra's
and does not replace C10 (records update, cycle c24 stream L).

1. **8b (OD-6, requested since 23 Dec):** the CAND-M re-pin bytes, `bb6bcb24` against `0da4fe66` (P2's five-entry class rule,
   `TREE_APP_CAND`, P1's site-design and `migrationHead` checks, P3's design check, P3b, the state block's names digest, the bound tools,
   rollback `links`, rows 5w/5b).
2. **C8 logic** ([C8.diff](C8.diff), `bb6bcb24..b924365b`, C8 r2): the exclusion pin, the ref bracket (including the new production write
   class: two refs in the production checkout's `.git` for the row's duration), the repair and trap paths (the dead-session trap of r2), row 0's input 8, row 5a's
   PREP argument, and the RUNBOOK §4a/§5 text.
3. **The dated diff** (exactly the seven literals) and the verify packet: the 4 Dec qualify-before-sitting packet (`c911a53e`,
   "PREPARED, NOT REVIEWED, NOT INSTALLED"), the release-rule change and the new `P_VERIFY`.
4. **The endpoint pin** (`QUALIFIED-ENDPOINT`, `QREV`) once B7 exists.

## 5. Pending owner decisions this stream depends on (none recorded as made)

OD-1 / D-R2 (endpoint, purchase), OD-2 / D-R3 (date), OD-3 (Phase 4), OD-4 (Phase 0 route), OD-6 (ask Astra; scope §4), OD-7 and
OD-7a, OD-11 (accept the ISSUE-410 display change for the deferral; due before 1 Jan), OD-12 (119 grant), OD-14, OD-15. OD-5 was
satisfied on 23 Dec (consolidated review); D-R4 and D-R5 stand (22 Dec).
