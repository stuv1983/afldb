# ISSUE-348 re-seal candidate, 5 Dec 2026 (RE-SEAL CANDIDATE, not approved, no load)

This is a **candidate for Astra's review**. It approves nothing, runs no load and does not change the 12 Jan 2027 reservation.
`issues.md`, `IssuesIndex.md`, `blockers.md` and `CHANGELOG.md` are not edited. Nothing contacted production, the DEV app or the DEV database.

## Why

The sealed runner `../backlog-20261121/issue348-acquisition/sealed/i348-load.sh` pinned two tool blobs that changed after the
22 Nov seal: `1d3b3f19` (the parsed-row pin check) and `2bec8060`. On `origin/main` `f66286c3` its `verify` therefore stopped with rc 3:
"candidate tool files are not the reviewed blobs". The 5 Dec follow-on record shows this
(`docs/v2/evidence/followon-20261205/sequence-348-350-332/` on `claude/followon-records-20261205`, F-1).

## What changed (only what the seal requires)

| Item | Superseded (sealed 22 Nov) | RE-SEAL CANDIDATE 5 Dec 2026 |
|---|---|---|
| `tools/rebuild/draftguru/import_draftguru.py` pin | `fd7b0abba14bba5de2f2436e60c5ddc6cc52a703204905075fe9750a980e19a2` | `fa56694ea677c456917e889532a7dd3a4afe635fb8c4a07c5a45fb4bfe699248` |
| `tools/rebuild/draftguru/draftguru-contract.json` pin | `cc5e0858c60499c61330363c82996b48ad52034b9e0b0177d638d99e1ee44296` | `9cb11d67a60b106524ca4900acf19eb4fd29acd4d36976ce0d604fac78e044f0` |
| Runner `sealed/i348-load.sh` | `61f44acb10cd63bbc7465e56289759b3a8bddd49713228ebc358683c10429c0d` | `2a702f554016cacc53d1de43a2e80d089309052d2d879428f9ebab93f784eb61` |

**Unchanged (nothing in them chains from the runner):**
- the transfer tar `478d4f80…7afb` and `i348-transfer.SHA256SUMS` `632aefe9…1326` (the 92 entries hold pages, the bridge child and the reconciliation, not the runner);
- manifest `26ca190b…`, reconciliation `cf49f6a5…`, effect digest `ff8ef1b8…`, guard report `91d1da0e…`, digest SQL `ae742dcc…`;
- the other three tool pins;
- `i348-postload-check.sh` `d75def8c…`;
- `expected-pre.txt` `97a3230e…` and `expected-post.txt` `454b67e5…`.

They stay unchanged because the rehearsal below reproduced them from the 5 Dec 2026 02:25 AEDT production backup
`afldb_prod-20261205-022542.dump` (sha256 `50f22abb8fb465b40066c13f22b37c8d165fe73929af11181ed4a375b85fdb50`, a verified off-host copy: verification marker, matching sidecar, computed sha256 and a successful restore are retained; the driver selects this fixed filename, so the evidence does not show that no newer verified copy existed).

The documents now carry the new values, marked as candidate, with the old values kept as superseded:
- `SEALED-PLAN.md` §1;
- `LOAD-WINDOW-PROPOSAL.md` §1 and the §4 approval text;
- `F2-DECISION-REVIEW.md` (runner row).

`DECISIONS-20261122c.md` is a dated decision record and is left as it is.

## End-to-end rehearsal of the pushed commit

The rehearsal ran on streamanator from a clean checkout of `daba3fe9302b3a93ecddfa30765d679b5345cfe9` (the pushed branch head; `git status` was clean). It used the **unmodified** re-sealed runner on a fresh isolated copy (`afldb_v2_r348_reh_test`, cluster `127.0.0.1:61655`), made from a template restored from that backup. The rehearsal overrides are the runner's own `I348_*` variables for root, env file, database, host and python. Driver: `logs/reseal.sh`; output: `logs/reseal-run.log`.

**Evidence files (added after Astra's review of `9f8d2f49`, which found them absent).** `logs/` and `*.log` are gitignored, so the commit that added this README did not carry `logs/reseal.sh`, `logs/reseal-run.log`, `logs/load.log`, `logs/digest-pre.txt`, `logs/digest-post.txt` or `logs/compare.out`. They are force-added in a later commit of this PR, unchanged from the files copied off streamanator on 5 Dec. Until that commit is reviewed, the table below is the candidate author's report. `reseal-run.log` line 1 records `checkout HEAD daba3fe9… status-lines=0`. Byte identity between these copies and the original host files is not independently provable from the repository.

| Step | Result |
|---|---|
| `verify` | `VERIFY OK`, rc 0 (tar, 92 sums, 5 tool blobs, pages, reconciliation, child, psycopg, offline `--validate-only` with the parsed-row pin) |
| `digest pre` | `DIGEST pre MATCHES`, rc 0 (`logs/digest-pre.txt` = `sealed/expected-pre.txt`) |
| `i348-postload-check.sh snap pre` | `SNAP pre OK` |
| `load` | `import rc=0`; effect digest `ff8ef1b8…6452` |
| `digest post` | `DIGEST post MATCHES`, rc 0 (`logs/digest-post.txt` = `sealed/expected-post.txt`) |
| `snap post`, `compare` | `POSTLOAD RESULT PASS`, 146 PASS, 0 FAIL (`logs/compare.out`) |
| second `load` | `STOP` rc 5 (never re-run) |

**Earlier loads on 5 Dec bypassed the runner's `verify`.** In the follow-on rehearsal (the `reh1` and `reh2` databases), the runner was not used for the loads; `import_draftguru.py` was called directly with the sealed reconciliation. Separate setup checks stood in for `verify`:
- tar sha, 92 sums, pages, reconciliation, child, psycopg and `--validate-only` all passed;
- the unmodified 22 Nov runner's `verify` was run on its own and stopped at the tool blobs (rc 3).

The rehearsal recorded here is the first one in which `verify` passed through the runner itself.

## Owner wording (to fill; nothing is approved by this PR)

- Re-seal: "I approve the ISSUE-348 re-seal of `i348-load.sh` to sha256 `2a702f554016cacc53d1de43a2e80d089309052d2d879428f9ebab93f784eb61`, which re-pins `import_draftguru.py` `fa56694ea677c456917e889532a7dd3a4afe635fb8c4a07c5a45fb4bfe699248` and `draftguru-contract.json` `9cb11d67a60b106524ca4900acf19eb4fd29acd4d36976ce0d604fac78e044f0` to the blobs published at `f66286c3`; every other sealed digest and `expected-pre/post` are unchanged."
- Load: the `LOAD-WINDOW-PROPOSAL.md` §4 text with runner `2a702f55…eb61`, a date, and a fresh verified backup.

## Left on streamanator for owner disposal

- `/mnt/ssd/afldb-issue348-reseal-20261205` (545 MB).
- `/mnt/ssd/afldb-followon-20261205-seq` (1.8 GB; holds a production backup copy).
- `/mnt/ssd/afldb-followon-20261205-seq-pg` (3.5 GB; cluster stopped).
