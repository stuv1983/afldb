# Owner decisions prepared, 10 Dec 2026 (completion run c; nothing executed on production)

Sources: `docs/v2/evidence/completion-20261210b/PRODUCTION-PLAN.md` (O-1 to O-13) and
`docs/v2/evidence/owner-packet-20261208/README.md` (§2 endpoint, §4 G0b). This file supersedes neither. It refreshes the two
forms that wait on the owner, records the D-R1b approval, and groups O-1 to O-13 into sittings.

## 1. D-R1b approved: re-pin to CAND6 (planning only)

Owner, 10 Dec 2026: "Approve D-R1b planning to build a new release candidate from current main." This replaces D-R1 (CAND5
`24a21815`, "Keep the release pinned to 24a21815 unless I explicitly change it") **for planning**. Execution of the re-pin is a
separate session (its prompt is §1.2); the release itself keeps every approval gate (O-3, O-4).

### 1.1 Facts the plan starts from (read 10 Dec)

- `24a21815..4bd63b47`: 124 commits; 126 runtime files changed under `src`, `deploy`, `tools`, `package*.json`,
  `next.config.ts` (+9,105 / -253). **No new migration**: the ledger stays 119, as CAND5's re-pin already assumed (migration-119
  row and `--accept-schema-ahead 119_draftguru_gate_app_read.sql` in SREV4 `0da4fe66`).
- `deploy/release.mjs`, `deploy/sync-dev*.{ps1,sh}` and `deploy/afldb.service.d/release-route.conf` changed (ISSUE-388 P1a
  site-design gate and check, ISSUE-392 DEV release route, header comment only for the drop-in). So the packet's manifest, the
  harness and every pinned hash of `release.mjs` must be re-derived, not carried over.
- Production gains: ISSUE-384 A-01 (needed before 2027 round 2), ISSUE-391 self-hosted fonts (no Google Fonts download in the
  release build), ISSUE-389, ISSUE-393, and ISSUE-388's Classic-only plumbing (admin "Site design" section, preview, ~9.5 KB gzip
  inert design CSS; Classic HTML proven equal). The release must assert `siteDesign` `classic` (`release.mjs build` records it).
- CAND6 = the `main` merge commit after this run's records PR (records only, so its app tree equals `4bd63b47`'s). Name the
  exact 40-hex at the start of the re-pin session; never a branch name.

### 1.2 Re-pin session prompt (fresh session, after this run's records PR is merged)

```text
Task: re-pin the AFLDB successor release packet docs/v2/evidence/release-18a018d6-successor-20261201/ from CAND5
24a21815706dbff29991bb2bdd32cab253f498db (SREV4 0da4fe66) to CAND6 = <40-hex main merge commit, read with git rev-parse
origin/main>, per docs/v2/evidence/completion-20261210c/OWNER-DECISIONS.md §1 (owner D-R1b, 10 Dec 2026).

Authority: as the CAND5 re-pin (docs/v2/evidence/successor-repin-20261208/REPIN-SESSION-PROMPT.md): scoped inspection, local
edits, a local branch and commits, focused tests and rehearsals in fresh disposable workspaces on streamanator (Node 22.23.2 on
PATH explicitly). No production contact, push, PR or merge without a specific approval.

Steps:
1. Confirm D-R1b is recorded in issues.md (ISSUE-351). If absent, stop and ask.
2. New branch from main. CAND literals and header history lines in the 12 scripts and 3 rehearsal scripts (successor-repin-20261208
   README §4 table): CAND5 -> CAND6.
3. Keep the migration-119 row and --accept-schema-ahead exactly as SREV4 (no new migration; assert git diff --name-only
   24a21815 CAND6 -- src/db/migrations is empty and stop if not).
4. Re-derive every pin that covers deploy/release.mjs, env-in-standalone.mjs and the manifest (PINS.md §3); add a check that
   the built release.json records siteDesign {design: classic}.
5. A CAND6 check on streamanator in a fresh workspace (git archive of CAND6): npm ci, typecheck, npx vitest run
   tests/deploy-release.test.ts, a release.mjs build with --site-design classic, and record its out file as TC_EVIDENCE (P3).
6. Leave the packet UNDATED. Regenerate SHA256SUMS, PINS.md §3, RUNBOOK header/§1/§5/§6 and a re-pin README.
7. Rerun rehearse-d4.sh, phase4, the release rehearsal and printed-check.sh at the new SREV; record counts against SREV4's
   (succ4 13/13, printed 72/0, D4 473/0, phase4 22/22, m119 29/0).
8. Update ISSUE-351/367/376/383/384, the Open Issues table and IssuesIndex.md. No CHANGELOG entry.
9. Commit locally; return the commit, the counts and the approval text for push/PR, independent review, merge and tag move.
```

## 2. O-1 / D-R2: off-host endpoint nomination (ISSUE-351)

Unchanged requirement: no machine in the records qualifies (streamanator fails Q3/Q4; production is the source; the USB drive
fails Q2; HomePi is outside the project). Everything dated in the release path waits on this.

**To nominate, fill and return** (owner packet §2, verbatim fields):

```
D-R2 nomination, ISSUE-351 off-host endpoint
Host name: ________   Address (LAN IP or public DNS/IP): ________
Kind: physical / VM (hypervisor: ________ ; its admin accounts and API credentials never held by streamanator)
Administered by: ________ (person), from: owner workstation / the host itself only
Q1  physical, or a VM whose hypervisor admin and API credentials streamanator never held: yes / no
Q2  findmnt and lsblk show only local devices (no NFS/SMB/iSCSI/Ceph or other network storage on ANY mount);
    /mnt/ssd/afldb-offhost-prod will be on one of them: yes / no
Q3  administered only with keys/passwords created on the owner workstation or on this host, none ever held by streamanator's arm: yes / no
Q4  streamanator has no administrative route in and no account on it: yes / no
Q5  can host a non-privileged local pull account `arm` that passes the R8 owner checks (group D not applicable): yes / no
Root console reachable: yes / no      OS: Debian / Ubuntu ____ with /usr/bin/python3.12: yes / no
Time zone Australia/Melbourne: yes / no      Cron available: yes / no
```

Qualifying kinds: (a) a small physical machine on the owner's network, administered only from the workstation, not HomePi, with
no storage streamanator mounts; (b) a VPS in a cloud account whose credentials streamanator never held, local disk only.

**Timing consequence.** The release date (O-3) is the first weekday other than a Tuesday at least 2 days after the endpoint's
first genuine 03:10 receipt. To be live before the 350 capture on **Fri 19 Feb 2027**, the endpoint must receive its first
scheduled pull by about **Mon 15 Feb 2027**; working back through provisioning, the verifier install, the pull install, the
qualification record and review, a nomination by **mid-January 2027** keeps that target.

## 3. O-10: ISSUE-332 G0b statement for signature (refreshed 10 Dec)

Criterion (`docs/v2/afl-api-2027-season-operations-successor-2026-11-02.md`:136): the forced-command pull check runs hourly from
the owner host and one deliberate test alarm has arrived; or a written owner record that the per-round manual check stands in.

New since the 8 Dec packet: ISSUE-387's catch-up alarm was installed on streamanator on 10 Dec 2026 (installer exit 0, script
`8e3afb35…`), its deliberate test raised "hourly runs were missed", and the owner confirmed the email on 10 Dec. The first scheduled
run of the new script (19:17 AEDT, `08:17:01Z`) logged `rc=0` with no catch-up finding; ISSUE-387 is resolved.

> ISSUE-332 G0b: I record G0b as met by the automated route. The forced-command check has run hourly from streamanator since
> 22 Nov 2026 (cron `17 * * * *`, first run 15:17 AEDT rc=0). The deliberate test alarm raised from the cron environment at 14:58:17
> AEDT on 22 Nov reached my inbox. On 8 Dec 2026, 380 of 384 expected hourly runs were present and all OK; the one gap was the
> 8 Dec streamanator outage. Since 10 Dec 2026 the check also alarms when its own hourly runs were missed (ISSUE-387), and that
> alarm's deliberate test reached my inbox on 10 Dec. I accept the recorded limits: no real FAILED or UNKNOWN status was induced,
> and the procedure 04 §8 blind spots stand. A further liveness reading is taken with G0 before Opening Round. G0, G0c and G1–G7
> remain open.
> Signed: ________ Date: ________

Signing it closes nothing by itself: ISSUE-332 resolves on G0b signed, G0 by 10 Mar, G0c on the first nightly after the opening.

## 4. O-1 to O-13 grouped into sittings (minimum practical: one desk reply and four sittings)

Production execution keeps every existing approval gate; grouping only removes waits.

| Sitting | When | Items | Production contact |
|---|---|---|---|
| **Desk reply (now)** | any time, by message | **O-1** endpoint nomination (§2); **O-10** G0b signature (§3); O-2 recorded (D-R1b, §1) | none |
| **S1: housekeeping sitting** | on or after **Thu 7 Jan 2027** (the 357 assessment opens 20 Dec and its output exists by then) | **O-7** 357 Phase B + beta-gate decision (from the assessment output); **O-8** 362 R5 disposal (owner runs it); **O-9** 352 D-HO-7 per-database disposal at R7; then, last and as its own step, **O-12** the attended kernel reboot | yes (attended) |
| **S2: release sitting** | the O-3 date (rule in §2; window 10:30–12:30 AEDT, cutoff 11:30, rollback by 12:15; not Fri 19 Feb or Tue 23 Feb); **O-3** itself is a desk reply once the first 03:10 receipt is recorded | **O-4** release execution approval (CAND6 packet), then **O-5** 383 data step and **O-6** 384 reload, each with its own approval inside the sitting | yes |
| **S3: 2027 opening** | **Fri 19 Feb 2027** capture, then the opening (planned Tue 23 Feb 11:00 AEDT) | 350 read-only capture at the serving revision, the re-derived plan, **O-11** its execution approval | yes |
| Later, separate | after ISSUE-388 P6 and readiness | **O-13** production design switch (its own release, production tracing on) | yes |

Why not fewer: S1 cannot be earlier than 7 Jan (O-8/O-9 timing) and must not carry the release (O-12 "not inside the release
sitting"); S2 depends on the endpoint's first receipt; S3 is pinned to the 19 Feb capture. If the endpoint is qualified early
enough that S2 falls on or after 7 Jan, S1's O-7/O-8/O-9 can run in the same visit as S2 **before** the release steps, with O-12
moved to its own day; that is the only further merge that keeps every rule.
