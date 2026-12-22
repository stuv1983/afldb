# CAND-M release preparation, refreshed 23 Dec 2026 (Wed 30 Dec 19:30 target, Thu 31 Dec fallback)

Stream R, cycle 23 Dec 2026. **PROVISIONAL, NOT APPROVED.** The owner's planning targets are a release on **Wed 30 Dec 2026
19:30 AEDT** with a fallback on **Thu 31 Dec 2026**, subject to all gates. These are targets, not approvals, and no owner
decision is recorded as made here. This refresh builds on the overnight pack
(`../../overnight-20261222/351/SCHEDULE.md`, `CHECKLIST.md`, `OWNER-DECISIONS.md`, review RA ACCEPT) and replaces none of it.
Where this file and that pack disagree, this file is the newer reading and says why. The cut-off logic is unchanged: SCHEDULE
§3.1 is still the one cut-off table. This file breaks it down per prerequisite. Australia/Melbourne is +11:00 throughout.
Public holidays: Fri 25, Sat 26, Mon 28 Dec, Fri 1 Jan.

## 1. What changed since the overnight pack (verified 23 Dec, read-only Git)

| # | Change | Evidence | Effect |
|---|---|---|---|
| 1 | `main` moved `4c39faa9` → `8aaf8be0`. Between them, only `deploy/Caddyfile`/`Caddyfile.production` changed in packet-adjacent paths (ISSUE-411 `87625f23`, not in CAND-M) | `git diff --name-status 4c39faa9 8aaf8be0` over the packet, verify, deploy, migrations and maintenance paths | none for the packet: P3 builds CAND-M's own tree |
| 2 | Packet identity at `main` re-derived and unchanged | `scripts/` tree `7eacd2bc` at both `SREV4` `bb6bcb24` and `main`; `scripts/SHA256SUMS` sha256 = `f8a32c8b…` (the RUNBOOK §0 manifest); verify packet tree `c6a60b9e` at CAND-M, `bb6bcb24` and `main`; `verify/SHA256SUMS` sha256 = `f0b2da80…` = `P_VERIFY` at OWNER-PROCEDURE:115, :188; r9 tree `7ec9997f` at CAND-M and `main` | CHECKLIST A5 and A8 still hold at `main` `8aaf8be0` |
| 3 | The review tag still peels to `0ace82f6` (tag object `96f19c3f`), and `refs/heads/main` is `8aaf8be0` | `git ls-remote origin` 23 Dec | §0a STOPs until the owner moves the tag (expected; CHECKLIST A12) |
| 4 | **CHECKLIST A19 (review condition 4) is now DONE.** Stream V's clean CAND-M validation is recorded: DB-free 14,624/0/22; integration tier P 3,828/0/87; lifecycle 45/45 | `issues.md` ISSUE-351, 23 Dec entry; `../../overnight-20261222/V/VALIDATION.md` | remove A19 from E1's blocker list |
| 5 | **OD-12 gains one fact.** ISSUE-419 on `main` (not in CAND-M) reads `player_link_resolutions`, `note` included, through the `afldb_app` pool, so a later release with ISSUE-419 depends on 119's grant | `MIGRATION-119-PRIVILEGES.md` §3.3 | the OD-12 statement text covers it (§6 there). It is not a blocker for CAND-M |
| 6 | **OD-8 context.** ISSUE-417 (stale design re-save) is fixed on `main`, not in CAND-M | overnight MORNING-REPORT, OD-8 line | OD-8's recommendation to refrain from saving a design on production stands for CAND-M |
| 7 | **D-R2 refinement.** Option 2 is confirmed, with a new account at a provider other than production's (DigitalOcean) and a Melbourne region | `D-R2-ASSESSMENT.md` §8 | adds one external risk: **account activation**. Open the account today |
| 8 | Still stale, as recorded: PINS.md:176-177 (TC_EVIDENCE names CAND5; dated-core text); RUNBOOK §5 item 10 text ("DEV has not served CAND-M", :356-359); wrapper release rule `^(2026-12-02\|2026-12-03)$` (`afldb-verify-call.sh`:394); `SITTING_DATE='PENDING'`, `CUTOFF_LOCAL='PENDING'`, `RESTART_BY_LOCAL='PENDING'` | read at `main` | all are fixed by the dated revision C8 (overnight SCHEDULE §5) and OD-7a; unchanged |

## 2. Latest date for each prerequisite

Columns: **W30** is the Wed 30 Dec 19:30–22:00 sitting (cutoff 21:00). **T31** is the Thu 31 Dec 13:30–16:00 sitting (cutoff
15:00), as the *first* sitting. **T31-fb** is the same window as the fallback after a Wed 30 NO-GO. A date is the **latest** day,
assuming everything after it lands first time. **Dep.** shows what the item waits on: **E** is the endpoint decision (OD-1 /
D-R2), **OD-n** is another owner decision, and **—** is neither.

| # | Prerequisite (overnight chain id) | W30 latest | T31 latest | T31-fb | Dep. |
|---|---|---|---|---|---|
| 1 | D-R2 decided (C1) | **Wed 23 (today)** | Thu 24 | (as W30) | OD-1 |
| 2 | Astra asked to start item 8b on `bb6bcb24` (C10 part 1) | **Wed 23 (today)** | Wed 23 | (as W30) | OD-6 |
| 3 | Provider account opened, MFA on, VM created in Melbourne, local disk only, no volume (C3a) | Thu 24 evening (activation time unverified: open it today) | Sun 27 | — | E |
| 4 | M §2 at M's console: host-key fingerprint on paper; `afldb-admin`; prerequisites (python3.12, persistent journald, zone + `systemctl restart cron`, no auto-reboot in 02:30–04:00); verifier `--role offhost`; `verify-verify-install`; first owner checks (Q5). **Needs no production step** | Sat 26 | Mon 28 | — | E |
| 5 | OD-4 Phase 0 route chosen (before the C2 session; no reboot is recommended) | before the C2 session (Thu 24–Sat 26) | before Mon 28's session | — | OD-4 |
| 6 | Production Phases 0–3, with the E1 forced-command switch in the same session (C2) | **Sat 26 evening** | **Mon 28 evening** | — | OD-4; not E |
| 7 | E1 switch verified the next morning on streamanator (END rc=0 and a new dump); **STOP the schedule if not** (C2; CHECKLIST B5a) | Sun 27 morning | Tue 29 morning | — | — |
| 8 | Production's provider firewall admits SSH from M's address (CHECKLIST B7) | Sat 26 evening | Mon 28 evening | — | E |
| 9 | M §3 pull install: reviewed r10 scripts; pull key generated **on M**; owner adds it on production under `rrsync -ro /var/lib/afldb-backup/published`; crontab exactly the r3 pair (C3) | **Sat 26 evening** | **Mon 28 evening** | — | E; needs #6 |
| 10 | First qualifying 03:10 night at M (C4) | Sun 27 | Tue 29 | — | E |
| 11 | `candidate-version`, `candidate-g0 <that date>`, each exit 3 COMPLETE, on that Melbourne day after the pull (C5) | Sun 27 | Tue 29 | — | E |
| 12 | Qualification record, second reader, owner's pin commit `QREV` (C6) | Mon 28 | Tue 29 | — | E |
| 13 | OD-2 date and the fallback form chosen (C1) | Sun 27 morning (C8 starts Sun 27); **recommended today** | Mon 28 morning | already chosen with W30 (stacked variant) | OD-2 |
| 14 | This cycle's PRs (and every other pending PR) merged to `main` **before** C8 branches | Sun 27 morning (before C8 branches; a later merge means rebasing C8; hard limit the tag move, Wed 30 15:00) | Mon 28 morning (same logic; hard limit the tag move) | (as W30) | coordinator and owner merges |
| 15 | OD-7 (`TREE_APP` self-pin) and OD-7a (RUNBOOK item 10 met by DEV Classic) recorded | Mon 28 | Tue 29 | (as W30) | OD-7, OD-7a |
| 16 | Dated revision: seven literals, wrapper rule `^(2026-12-30\|2026-12-31)$`, `build-sums.sh`, new `P_VERIFY`, `SREV4`, manifest, harness reruns on streamanator; plus the Thu 31 variant stacked on it with rule `^(2026-12-31\|2027-01-01)$` and its own `P_VERIFY` (C8) | Mon 28 | Tue 29 | prepared with W30 on Mon 28 | OD-2; pin part needs E |
| 17 | Astra: the dated diff(s) and the pin (C10 part 2); first-pass PASS assumed | Tue 29 | Wed 30 | Tue 29 (both commits) | OD-6; E (pin) |
| 18 | OD-3 Phase 4 approved, after listing what still uses production `arm`'s sudo | Tue 29 morning (recommended now) | Wed 30 morning | (as W30) | OD-3 |
| 19 | Production Phase 4 (4.0–4.6) (C7) | Tue 29 | Wed 30 | (as W30) | OD-3; needs #6 |
| 20 | Owner read-only free-disk and memory reading, a day before (OD-14 floor 10 GB / 2,400 MB) | Tue 29 | Wed 30 | Wed 30 | OD-14 |
| 21 | OD-12 acceptance recorded (CHECKLIST A18 BLOCKER; text in `MIGRATION-119-PRIVILEGES.md` §6) | Wed 30 15:00 | Wed 30 evening / Thu 31 11:00 | Thu 31 11:00 | OD-12 |
| 22 | `APPROVAL-<D>.md`, merge commit, tag move, owner clone at it; **`main` frozen from here until row N closes** (C11) | **Wed 30 15:00** | Wed 30 evening, or Thu 31 11:00 | **Thu 31 11:00, after Wed 30's row N closes** | OD-15 |
| 23 | Sitting morning: no FAILED marker from the Wed 30 03:30 restore verification (read-only) | Wed 30 morning | Thu 31 morning | Thu 31 morning | — |
| 24 | D's own 03:10 receipt at M (END rc=0, RECEIPT for `afldb_prod-<D>-*.dump`), and E1 END rc=0 the same night | Wed 30 03:10 | Thu 31 03:10 | Thu 31 03:10 | E |
| 25 | Sitting rows 0–15 (owner `[WS]` from about 2 h before the window; G0 at :49) | Wed 30 17:30–22:00 | Thu 31 11:30–16:00 | Thu 31 11:30–16:00 | all |
| 26 | Row N on D+1 morning after D+1's 03:10 receipt; closes the `main` freeze | Thu 31 morning | Fri 1 Jan morning (public holiday) | Fri 1 Jan morning | E |
| 27 | Deadline: CAND-M serving before **11:00 AEDT Fri 1 Jan 2027** (ISSUE-410) | met at P4 ≤ 21:00 Wed 30 | met at P4 ≤ 15:00 Thu 31 | met at P4 ≤ 15:00 Thu 31 | — |

**Reading the table.**
- The last day on which a slip can still be absorbed is **Mon 28 evening** (#6 and #9, column T31). If C2 + C3 are not complete
  by then, no window meets 1 Jan: accept ISSUE-410's display change (OD-11) rather than weaken Q1–Q5.
- W30 needs #3 and #4 to land on public holidays and #6 and #9 by Sat 26 evening.
- An Astra finding that changes bytes on Tue 29 moves W30 to T31-fb. A second one misses 1 Jan.

## 3. Items that depend on the endpoint decision (D-R2 / OD-1)

All of these wait on D-R2 and on M existing. None can start before OD-1.
- **Provisioning and qualification:** §2 rows 3, 4, 8, 9, 10, 11 and 12, plus the qualification-record template
  (`../../open-issues-pass-20261205/QUALIFICATION-RECORD-TEMPLATE.md`), which is filled with M's facts.
- **The pin and its review:** the pin `QUALIFIED-ENDPOINT` in `$R9/offhost/`, its review, and its place in the C11 head (#16 pin
  part, #17 pin part). `ws-v7`'s `PINREV`, which must carry the pin, and the pin provenance check (QUALIFY-OFFHOST §4 step 6).
- **On the night:** row 1 G0 (`ws-gate-g0` and `ws-accept --gate release-g0 … --pin-rev`), and row N's G0 on D+1, both needing
  M's receipt for that night (#24, #26).
- **Checklist items:** C3, C4, C5 and C6, and B7.
- **RELEASE-PACK fields:** M's `host`, `address` and `hostkey`, `qual-sha256`, `QREV` and `PINREV`.
- **Not endpoint-dependent, although close to it:** the E1 forced-command switch (#6, #7) is needed under every option, because
  it keeps the only existing nightly off-host copy alive across Phase 3. Phase 4 (#19) is needed under every option.

## 4. Items that depend on other owner decisions (OD-1 to OD-15)

| OD | What waits on it | Latest (W30 / T31) |
|---|---|---|
| OD-2 (D-R3 date, fallback form) | C8 literals, wrapper rule, `P_VERIFY`, `SREV4`, manifest, harness DATED branches, `APPROVAL-<D>.md` name, the §4 day plan | Sun 27 morning / Mon 28 morning (§2 #13) |
| OD-3 (Phase 4) | C7; G0 acceptance (`afldb-gate-accept.sh`:196-205 refuses pre-Phase-4 owner checks); row 9 and row R restarts become owner [ADM-ROOT] steps | Tue 29 / Wed 30 (#18, #19) |
| OD-4 (Phase 0 route) | C2 start; whether a reboot happens | before the C2 session (#5) |
| OD-5 | satisfied 23 Dec (consolidated review); no wait | — |
| OD-6 (Astra) | C10 (8b, then dated diff and pin) | 8b today; dated diff Tue 29 / Wed 30 (#2, #17) |
| OD-7 (`TREE_APP` pin) | C8 content | Mon 28 / Tue 29 (#15) |
| OD-7a (RUNBOOK item 10) | RUNBOOK:390 NO-GO lifting | Mon 28 / Tue 29 (#15) |
| OD-8 (no production design save) | post-release conduct (ISSUE-417 not in CAND-M) | after P5 |
| OD-9 (383/384/408 data steps) | post-release windows | after row N |
| OD-10 (D-R5 guard) | none if the rule is kept (recommended) | — |
| OD-11 (accept the ISSUE-410 display change) | the defer path only | Mon 28 evening, if C2 + C3 miss |
| OD-12 (119 grant) | CHECKLIST A18 BLOCKER; the sitting record line | by C11 (#21) |
| OD-13 (optional env Classic) | none if the packet is kept (recommended) | — |
| OD-14 (disk/memory floor) | 19:20 and 19:54 STOP thresholds (T31: 13:20 and 13:54); the owner's reading a day before | Tue 29 / Wed 30 (#20) |
| OD-15 (`main` freeze) | C11 tag move through C13 | at the tag move (#22) |

**Independent of every open decision (done, or read on the day):** CHECKLIST A1–A9, A16, A17 (the sitting-day reads), A19 (now
DONE), B1, B2, D1–D3, the Wed 03:30 marker read (#23) and the 22 Dec lifecycle evidence.

## 5. Do the packet and runbook references still resolve? (main `8aaf8be0`, CAND-M `3439bb3f`)

Method: every backticked file reference in the six overnight pack files (73 distinct reference forms) was resolved by
`tools/refcheck.mjs` at both revisions. It checks existence and that every cited line number is within the file. Results are in
`REFERENCE-CHECK.tsv`; blob identity between the two revisions is in `REFERENCE-BLOBS.txt`. Then 20 load-bearing citations were
read for content.

| Result | Count | Meaning |
|---|---|---|
| resolves at both, line numbers in range | 55 | OK |
| resolves at `main`, absent at CAND-M | 11 | expected: records written after CAND-M (the overnight pack itself, the coordinator's `PROD-LEDGER.md` and `CANDM-REVIEW-CONSOLIDATED.md`, the repin README and its lifecycle log). CAND-M is the application candidate; records are read from `main` |
| absent at both | 7 | expected: files that do not exist until the sitting (`APPROVAL-2026-12-30.md`, `APPROVAL-2026-12-31.md`, `SITTING-20261230.md`) or production runtime files (`release.json`, `current/release.json`, `last-backup.json`, `site-design.build.json`) |
| a cited line beyond the end of its file | 0 | — |

**Blob identity:** 34 resolved files are byte-identical at CAND-M and `main`; 10 are absent at CAND-M (the records above). The
10 that differ are all packet files that were re-pinned after CAND-M (`RUNBOOK.md`, `PINS.md` and eight `scripts/r1-*.sh`).
That is expected: the packet is staged from `SREV4` `bb6bcb24`, whose `scripts/` tree equals `main`'s (§1 #2), never from
CAND-M. The application files the pack cites are identical at both: `deploy/release.mjs`, migrations 118 and 119,
`tools/maintenance/offhost-pull.sh`, `scheduled-backup.sh`, the verify packet, the accept checker and QUALIFY-OFFHOST.

**Content spot-checks, all as the pack states:**
- `afldb-gate-accept.sh`:196-205 (BLOCKED is pre-Phase-4);
- `afldb-verify-call.sh`:94 (`DENY_RE`), :169 (the refusal), :394 (release rule still 2 and 3 Dec);
- OWNER-PROCEDURE:115/:188 (`P_VERIFY`), :472-483 (Phase 0 routes), :651-657 and :675-680 (installer guard; Phase 3 STOP),
  :881 (streamanator root UNKNOWN), :893-901 (the pull-source change is an unprivileged edit of arm's files);
- RUNBOOK:334-339 (Phases 0–4; authority after merge), :356-359 (item 10), :390 (NO-GO rule), :402-404 (row 0 checks);
- CAND-M `deploy/release.mjs`:77-78 and :1628-1638 (admission 2,100 MB / 6 GB);
- `g0-core.sh`:42-45 (FAILED marker);
- QUALIFY-OFFHOST:51-64, :115-154 and :266-268.

**Nothing in the pack points at a moved or missing reviewed artefact.**

## 6. Checklist delta (apply when the coordinator next edits the pack; overnight CHECKLIST is otherwise current)

- A19 → **DONE** (Stream V clean validation; issues.md ISSUE-351, 23 Dec). Remove it from E1's list.
- A5, A8 → re-verified at `main` `8aaf8be0` (§1 #2).
- A12 → the tag still `0ace82f6`; `main` `8aaf8be0`.
- A18 / OD-12 → statement text in `MIGRATION-119-PRIVILEGES.md` §6 (adds scope, residual risk, the ISSUE-419 dependency and
  reversal).
- C3 → the recommendation is refined (`D-R2-ASSESSMENT.md` §8). New C4a: the provider account opened today; activation is an
  unverified external.
- D10 / OD-8 → ISSUE-417 fixed on `main`, not in CAND-M; the recommendation is unchanged.
