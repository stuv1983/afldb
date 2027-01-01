# C8 r5: what enforces each rule of option 4, and what does not (ISSUE-351, 30 December 2026)

**PROPOSAL. Nothing here is approved, installed or in force.** The rules are those of [section 1 of the owner's paper](../../cycle-20261228/backup/OWNER-DECISION.md), word for word; this table changes none of them.
"Row 0" is `r1-ready.sh`; "wrapper" is `afldb-verify-call.sh`; "checker" is `afldb-gate-accept.sh`; "row N" is `r1-next-morning.sh`. Case names: `Bnn`, `Cnn`, `Nnn` in [rows-cases.sh](tests/rows-cases.sh); `Onn` in [wrapper-cases.sh](tests/wrapper-cases.sh); `Dnn` in [verifier-test.sh](tests/verifier-test.sh).

**A program can check a file, a date and a checksum. It cannot check who wrote the file or whether a sentence in it is true.** The last column says where that matters.

## Preparations

| | Enforced by | Evidence | Positive | Negative | On failure | Left to the owner |
|---|---|---|---|---|---|---|
| **a** Phases 0 to 4 done on production | row 0: the signed sitting statement, date on or before the sitting. Checker: owner checks and re-verification made after Phase 4 | `ohc-sitting-<D>.txt`; transcripts 4.4 and 4.5 | B01, D01 | B38, B07, D15, D16, D17 | `PENDING endpoint`; NO-GO | doing the Phases; the date is true |
| **b** the 03:10 pull switched with Phase 3; a new dump the next morning | row 0: both dates in the statement, in order | the statement | B01 | B39, B40 | `PENDING endpoint` | all of it: **no program looks at the pull's directory** |
| **c** production's administration key removed from streamanator and replaced | row 0: date in the statement, before the sitting day | the statement | B01 | B41 | `PENDING endpoint` | all of it: **no program tests that the old key is dead** |
| **d** archives healthy; workstation copy at most 3 days old; decryption check within 7 days | row 0: the three dates in the statement, against the sitting | the statement | B01 | B42, B43 | `PENDING endpoint` | reading the archive's and the check's results truthfully. Their files are **not** read, on purpose: they are no evidence for the gate |

## Conditions

| | Enforced by | Evidence | Positive | Negative | On failure | Left to the owner |
|---|---|---|---|---|---|---|
| **1** production's half passes unchanged on day D; owner checks after Phase 4 pass | wrapper: authenticated G0a answer, same call, same day. Checker: 4.4 and 4.5 | `g0.txt`, 4.4 and 4.5 | O03, D01 | O29 to O34, D13 to D17 | STOP; NO-GO | nothing more than for the endpoint route |
| **2** the copy lies on the workstation's own fixed, encrypted disk | wrapper: asks Windows before and after the checksum | the answer of Windows | O03 | O13 to O25, O61, O64 | STOP `invalid-evidence` or `execution-failure` | **that the disk is inside the computer** (an enclosure that reports itself as an internal disk is not told apart) |
| **3** the wrapper itself computes SHA-256 and compares it with production's answer; it takes a path, never a checksum | wrapper; checker compares again | `copy-sha256=` in the PASS line | O03, D01 | O05, O07, O11, O12, O59, O60, D06 to D08 | STOP; NO-GO | – |
| **4** the file is not opened before its checksum matches | wrapper: the order of its steps | the transcript | O03 | O28 (the first look at the content comes after the match) | STOP | not opening it by hand |
| **5** the owner makes the call, in the owner's window, and keeps the transcript | `ws-gate-g0` and `ws-accept` refuse a window without a terminal or with an automated session's variables; the wrapper itself refuses those variables; earlier transcripts are put aside, never overwritten | the transcript files | C08, C09 | C01, C10, C13, C14, O65 | STOP | **being the person at the keyboard. The check stops a mistake, not somebody who wants to get round it** |
| **6** nothing on streamanator reaches the workstation | row 0 and wrapper: `workstation-inbound=none` and the sentence in the statement | statement, policy file | B01, O03 | B16, O37 | PENDING; STOP | that it is true |
| **7** the file stays until row N; row N needs a new file and a new check | row N: today's name, a digest other than the sitting's, today's transcripts | `sitting-<D>/`, today's `g0.txt` | N03, O04 | N04, N05, N17 to N19, O05, O53 | `NEXT-MORNING RESULT …`, never PASS | keeping the file; deleting it by D + 3 and recording it (row N's `close` reminds) |
| **8** production's weekly restore succeeded at most 9 days before D | row 0 and wrapper: the date in the policy file, equal to the statement's | policy file, statement | B01, O52 | B24, B44, O45, O46 | PENDING; STOP | **reading the date on production.** No program compares it with production |
| **9** every verdict line carries the class label | wrapper, checker | every line | O03, D01 | D09, D10, N06; label on refusals: O-cases, `outcomes.txt` | a line without it is refused | – |

**End of the class** (30 June 2027, or an endpoint is qualified): row 0 B09, B19, B20; wrapper O42, O54; checker D22. **streamanator is never an endpoint:** O55, D11. **No program sends, asks or reads anything there for this class.**

## Approval

| Rule | Enforced by | Cases |
|---|---|---|
| statements E, F1, F2 and the sitting statement are present, exact, filled and dated | row 0 | B07, B25 to B37, B45 to B50, B54 |
| F2 names a reviewed commit whose wrapper and checker are byte for byte those in use | row 0 | B31, B51 |
| the statement names this candidate, this script revision, this manifest, this sitting | row 0 | B17, B33 to B36 |
| the policy is the one row 0 read | `ws-v7`, checker | C02, D03 |
| the policy names the owner's statement for its own sitting | row 0, wrapper, checker | B25, O68, D24 |
| expiry two days after the sitting, by the clock | row 0, wrapper | B52, B53, O51 |
| the release approval (RUNBOOK §6) is separate | row 0 input 4 | B56 |
| **a policy file alone, or statements alone, approve nothing** | row 0 | B05, B06 |

**Rows 1 and N read the policy and the digest of the sitting statement; only row 0 reads the words of E, F1 and F2.** Row 0 must therefore have passed on the same `PREP`.
**What no program can enforce: that the owner wrote or sent the statements.** Whoever can commit to `main` and move the reviewed tag can also commit these files. The defence is the same as for the release approval: the owner reads the merge that contains them. The workstation can make the gate say PASS; statement F1 says so in those words.
