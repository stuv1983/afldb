# AFLDB development cycle, 24 December 2026 (b) (c24b): report

Cycle under the owner's two instructions of 24 December 2026. **Production was not contacted.** CAND-M `3439bb3f` (the ISSUE-351 release
candidate) is unchanged, and nothing merged in this cycle is in it. Sources: the stream returns and reviews, checked against the merged repository.

**Status: DRAFT.** Items marked **TODO-DEPLOY** are filled in after the consolidated validation, the DEV deployment and the cleanup.

## 1. Summary

- **Twelve PRs** (#137 to #148), each independently reviewed and merged as a merge commit at its reviewed head. No migration merged; `main` ends at 120.
- **ISSUE-351 is still NOT READY.** The reboot pre-check (B22) and the branch clean-up (B21) are done in preparation. The endpoint purchase, OD-12 and
  Astra's review are outstanding, so no sitting date exists.
- **ISSUE-362:** the approved evidence is redacted forward: 148 files, 477 lines. Published history is unchanged.
- **ISSUE-429 and ISSUE-430** are fixed and merged; they wait for their DEV checks.
- **ISSUE-406:** every reproduced defect is fixed. The Safari and NVDA checks are **not done**, so it stays open.
- **ISSUE-409, 419, 426, 428** are prepared and rehearsed. Each now waits for an owner decision or an attended owner run.
- **New:** 430, 431, 432, 433 (open) and 434 (resolved). Open issues: 19 to 23.
- **Consolidated validation at `0658beff`: TODO-DEPLOY.** It must exit 0 on a clean full DB-free run before DEV is deployed.

## 2. Revisions

| | Start | End |
|---|---|---|
| `origin/main` | `5ef8bff7` (PR #136) | `0658beff` (PR #148), final candidate; the records PR merges on top |
| DEV release | `035bc2ad104a-HgCxvmhDU-a2rWn8Ut3EA` (rollback `1dd263245056-vjr5_HaCN44E-TEZNYNLH`) | TODO-DEPLOY |
| DEV migration ledger | 120 | TODO-DEPLOY (120 expected; no migration merged) |
| CAND-M | `3439bb3f` | `3439bb3f` |

## 3. Pull requests

The reviewed head is the merge's second parent. "MWF" is MERGE-WITH-FIXES. Reviews are internal; none is Astra's.

| PR | Issue and scope | Reviewed head | Merge | Review |
|---|---|---|---|---|
| #137 | 428, DEV host maintenance policy (not installed) | `521ec86e` | `18ecc91b` | round 1 MWF (3 MED, 5 LOW); round 2 MERGE |
| #138 | 351 C8 r4, reboot pre-check, Astra packet part 1; 352 checklist, K-1 | `62aef6df` | `66efb1f6` | rounds 1 and 2 MWF (2 MED, 7 LOW; 1 MED, 4 LOW); round 3 MERGE |
| #139 | Worktree bootstrap for the cycle layout | `399bae75` | `20564bd0` | round 1 MWF (1 MED, 6 LOW); round 2 MERGE |
| #140 | 351, OD-16 option A in the RUNBOOK | `fee8ce11` | `6bd4f474` | round 4 MWF (1 MED, 4 LOW); round 5 MERGE (3 LOW owed before any sitting) |
| #141 | 430, beta return path | `e2045708` | `0c57b9b1` | round 1 MERGE (2 LOW, fixed); round 2 MERGE |
| #142 | 429, binding by provider match id | `91b14160` | `8724467f` | MERGE (4 LOW, addressed in #145) |
| #143 | 362, redaction of tiers B1 to B3; 408 verify packet r2 | `22c807d8` | `3a40d882` | round 1 MWF (1 HIGH, 1 MED, 5 LOW); round 2 MERGE (1 LOW, fixed in #146) |
| #144 | 409, 419, 426 | `5ade9046` | `89dc1ca0` | rounds 1 and 2 MWF; round 3 MERGE (3 LOW, record text, fixed in the records PR) |
| #145 | 429, data-integrity rule | `fb8a44e0` | `8f786b06` | round 2 MERGE as classification (1 MED, fixed); round 3 MERGE (4 LOW, recorded) |
| #146 | 362, two checksum reports and three DEV digest lines | `d68c38a3` | `514c301d` | MWF at `111841e4` (2 wording fixes, made in `d68c38a3`) |
| #147 | 434, test placeholder | `06646b62` | `75b49c0b` | MERGE |
| #148 | 406, accessibility; register updates 332, 357, 384 | `179045b9` | `0658beff` | round 1 MWF (2 MED, 5 LOW); round 2 MERGE |

## 4. Checks, failed runs included

Totals are passed / failed / skipped, from each suite's own log. DB-free means the full `npm run test:unit` on streamanator, Node 22.23.2.

| PR | Check | Revision | Result | Exit |
|---|---|---|---|---|
| #137 | DB-free | `51eec882` | 14,995 / 0 / 24 | 0 |
| | `deploy-release`; `qualify.sh` | `521ec86e` | 133 / 0 / 0; 51 / 0 | 0 |
| #138 | reboot-check simulation; printed-check; succ4 | `70bd202c` | 156 / 0; 82 / 0; 13 / 0 | 0 |
| | m119 | `8a70d8b2` | 180 / 0 | 0 |
| #139 | DB-free | `d83b9e5f` | 15,005 / **1** / 24: 30 s timeout in `db-test-rebuild` | **1** |
| | that file alone | `d83b9e5f` | 1,221 / 0 / 1 | 0 |
| #140 | reboot-check simulation; printed-check; succ4 | `cd297d1e` | 192 / 0; 82 / 0; 13 / 0 | 0 |
| #141 | DB-free | `fb6a4d68` | 15,038 / 0 / 24 | 0 |
| | gate-on build with browser and HTTP run | `fb6a4d68` | 60 / 0 | 0 |
| | DB-free | `932a95c7` | 15,067 / **1** / 24: 30 s timeout in `db-test-rebuild` | **1** |
| | that file alone, twice | `932a95c7` | 1,218 / **3** / 1 each time (timeouts) | **1** |
| | that file alone, again; and the reviewer's run on the merged tree | `932a95c7` | 1,221 / 0 / 1; 1,221 / 0 / 1 | 0 |
| #142 | DB-free; fixture integration | `aafbbe1a` | 14,981 / 0 / 24; 111 / 0 / 0 | 0 |
| #143 | DB-free | `f77fd2dd` | 14,806 / **120** / 25: no `psycopg` in the workspace, source snapshots not staged | **1** |
| | DB-free | `22c807d8` | 14,966 / 0 / 24 | 0 |
| | verify packet r2, synthetic rehearsal | `22c807d8` | 110 / 0 | 0 |
| #144 | DB-free, run 1 (void: workspace not prepared) | `61967f42` ([CHECKS.md](data/common/CHECKS.md)) | 20 failed tests, 106 failed files | **1** |
| | DB-free, run 2 | `af75c348` | 14,966 / **1** / 25: timeout | **1** |
| | DB-free, run 3 | `8af6c6c8` | 15,038 / 0 / 23 | 0 |
| #145 | DB-free; fixture integration | `fb8a44e0` | 15,137 / 0 / 25; 111 / 0 / 0 | 0 |
| #146 | redaction verify, residue, evidence check | `d68c38a3` | PASS. Full suite not run (documents and baseline only) | 0 |
| #147 | the eight OpenSSL-engine cases with "RC" forced into the path: old code; new code | `06646b62` | 2 / **6**; 8 / 0 | n/a; 0 |
| | whole file | `06646b62` | 1,221 / 0 / 1 | 0 |
| #148 | DB-free | `969175ea` | 14,965 / **2** / 24: load timeouts; the two files alone 1,275 / 0 / 1 | **1** |
| | DB-free | `80236b1c` | 15,111 / **15** / 25: `deploy-release` port already in use; that file alone 133 / 0 / 0 | **1** |
| | DB-free, first run | `3061f292` | 15,121 / **6** / 25: the ISSUE-434 fault | **1** |
| | DB-free, second run | `3061f292` | 15,127 / 0 / 25 | 0 |
| | axe, four designs | see [record](406/README.md) | 40 / 0 each; 0 WCAG A/AA violations | 0 |

**The 30 s timeouts.** Several streams saw timeouts in tests that walk large file trees while other heavy jobs ran. Host disk load and a cold cache are
the best-supported cause, **not proven**. No timeout or assertion was changed.

**Consolidated validation at `0658beff`: TODO-DEPLOY** (DB-free, typecheck, lint gate, integration, build, browser pass; exit codes).

## 5. Issues

| Issue | Result | Open because |
|---|---|---|
| 351 | C8 r4 (`SREV4` `f60ee471`), RUNBOOK rows 0r, 7r, 0p, Z; readiness reconciled ([record](351/RELEASE-READINESS.md)) | see section 7 |
| 352 | endpoint checklist; K-1 corrected in the document | OD-1; D-HO-7 at R7 |
| 362 | 148 files redacted; baseline 2,546 to 2,298, removal only ([record](362/README.md)) | owner decisions in section 8 |
| 406 | staff fields, season panels, sort arrows, focus rings ([record](406/README.md)) | Safari and NVDA checks not done; DEV check |
| 408 | verify packet r2 prints counts and EQUAL or DIFFER only | waits for the production release and its own approval |
| 409 | plan made on DEV read-only; correction and rollback rehearsed ([record](data/409/README.md)) | owner approval of the DEV write |
| 419 | both kinds proven on private copies, the backlog case with one synthetic figure ([record](data/419/README.md)) | owner decisions on the DEV first use |
| 426 | preservation procedure; pre-cutover warning ([procedure](data/426/PRESERVATION-PROCEDURE.md)) | not run on production; retirement not finalised |
| 428 | complete host change, qualified in isolation ([packet](428/INSTALL-PACKET.md)) | attended installation |
| 429 | provider match id first; uncertain fixtures stay listed ([rules and limits](429b/README.md)) | DEV check |
| 430 | filters survive the beta gate ([record](430/README.md)) | DEV probe; Caddy log filter on each host |
| 431 | not shipped, replaced by 432; branch `claude/c24b-431` must never be merged | closes with 432 |
| 432 | design approved with changes; local build only | build and review; its migration may not reach origin before ISSUE-351 row N |
| 433 | fix on `claude/c24b-433`; review: do not merge yet (3 MED) | fixes and re-review; not in this deployment |
| 434 | **resolved** (#147) | |
| 332, 357, 384, 425 | records brought up to date | unchanged |

## 6. DEV deployment

**TODO-DEPLOY:** release id, date, ledger, rollback release, after-checks, the beta gate probe (`430/dev-gate-probe.sh`), the "Unplayed — check" admin
badge (VISUAL: UNVERIFIED at merge), the ISSUE-406 pages, the discrepancies page at 390 px.

Known before the deployment: the landing after beta admission cannot be tested on DEV without a code or a mailbox. DEV's live Caddy configuration is not
the repository file, so its log filter needs its own reviewed edit by the owner.

## 7. Production blockers (ISSUE-351)

1. OD-1, the off-host endpoint purchase, with the Q2 basis. Nothing was bought.
2. Astra's review of the packet. Part 1 is prepared and **not sent**.
3. OD-12, migration 119's reads in CAND-M. **Pending.**
4. RUNBOOK wording R5-L1 to R5-L3 before any sitting, then a rebuilt Astra file list.
5. `rehearse-d4`, `d4p4` and `g0date` not run for C8 r4.
6. Until row N closes, no migration numbered 121 or above on any origin branch.

The ISSUE-410 display correction will not be on production by 11:00 AEDT on 1 January 2027; the owner has accepted that (OD-11).

## 8. Owner decisions

**Made in this cycle:**

| Decision | Owner's words | Limits |
|---|---|---|
| OD-11 (ISSUE-410) | "I accept a temporary deferral of the ISSUE-410 production display correction if the release cannot safely occur before 1 January 2027 at 11:00 AEDT." | "temporary acceptance of the known display limitation only"; no other requirement waived; still required in the next production release |
| OD-16 (351) | option A: "pause the droplet-agent-update timer for the release window" | one timer, in an approved window |
| 428 | "I approve Option A as the preferred maintenance policy." | "The actual host installation remains separately attended." |
| 429 | "I approve option 1 as the preferred implementation approach: authoritative provider match ID binding." | later: "A genuine unplayed fixture must not be hidden, cancelled, superseded or incorrectly associated with a completed match because of stale scheduling information." |
| 409 | "I approve option A beginning with the documented O1 read-only plan." | no DEV write without a later approval |
| 426 | retirement approved "as the preferred future direction, conditional on preserving existing legitimate decisions and historical evidence" | "Do not adopt migration 122."; not finalised |
| 384 | "For ISSUE-384, retain Option A: release the correction before Round 1 on 17 March 2027." | the release itself needs its own approval |
| 362 | redaction of tiers B1, B2, B3; then two checksum reports and three DEV digest lines | "No history rewrite, force push or GitHub Support purge."; no password testing |
| 406, J2 | "fix the Footy Record More button focus ring now" | |
| 406, other rows | "keep the other accessibility items as recommended" | J1 changed later, next row |
| 406, J1 | "Darken the sort arrows where improved contrast is required." | |
| 431 | "allow admins to void replaced fixtures, as recommended" | later: "Do not ship an irreversible void action that cannot satisfy these requirements." |
| 432 | "I approve development of a permanent administrative mechanism for explicitly associating superseded or postponed fixtures with their replacement fixture." | "Do not apply additional migrations to shared DEV or production without separate approval." |

**Open:**

- 351: OD-1 and the Q2 basis; sending Astra part 1; OD-12.
- 362: the rest of tiers B4 and B5; three lint reports; the history packet (recommended: nothing now); the DEV `postgres` password check and the published
  admin login; whether the commit-identity check should fail instead of warn.
- 409: the DEV write. 419: O-419-DEV-1, O-419-DEV-2, the DEV restore as rollback, the birth-date run.
- 426: the production count and export before the first promotion. 428: the attended installation.
- 430: the Caddy log filter on each host. 432: the remaining risk (a wrong decision can take a genuine game off the upcoming panel).
- 384, 367, 376, 408: their production release approvals. 357: the assessment packet can be run now.

## 9. Open issues by severity

- **High (1):** 367
- **Medium (11):** 332, 351, 352, 357, 376, 419, 428, 429, 430, 432, 433
- **Low (11):** 362, 383, 384, 405, 406, 408, 409, 414, 425, 426, 431

**TODO-DEPLOY:** 429 and 430 may close after their DEV checks.

## 10. Privacy

Every branch was checked with `npm run evidence:check` before its merge; the baseline only shrank. Commits in this repository now use the owner's GitHub
no-reply address (repository setting only). Images are not scanned by the checker; they were looked at by eye.

## 11. Workspace and cleanup

- Remote branches `claude/c24-425`, `claude/c24-426` and `claude/c24-426-schema` were archived as verified bundles and deleted from origin; the local
  branches are kept. Two merged local branches were deleted (`release-17822b29-prep`, `successor-packet-d4`).
- `.codex/` was added to the local `.git/info/exclude` with the owner's approval; every copy was left in place.
- **TODO-DEPLOY:** cycle worktrees, merged branches, host workspaces and running processes. Keep `claude/c24b-431`, `claude/c24b-432-schema` and
  `claude/c24b-433`.
