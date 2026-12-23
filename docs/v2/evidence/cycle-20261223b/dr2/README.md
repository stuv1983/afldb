# D-R2 independent off-host endpoint: provider comparison, enquiry, runbook and component tests (c23b, Stream B, 23 Dec 2026)

**Records and tests only.** Stream B contacted no provider, opened no account and bought nothing. It did not contact
production and changed no live infrastructure. CAND-M `3439bb3f` is unchanged, and no owner decision is recorded. Owner
instruction §8, ISSUE-351 (D-R2) and ISSUE-352 (endpoint M).

| File | What it is |
|---|---|
| [PROVIDER-COMPARISON.md](PROVIDER-COMPARISON.md) | The providers' facts with URL and read date, Q1–Q7 matrix, costs incl. GST, the W1–W9 written-confirmation list, and the recommendation (Vultr Melbourne `vc2-1c-1gb`; BinaryLane runner-up). It is not an owner decision. |
| [PROVIDER-ENQUIRY.md](PROVIDER-ENQUIRY.md) | The enquiry the owner can send: Vultr text, BinaryLane and Linode variants, and how to read the answers. |
| [ENDPOINT-RUNBOOK.md](ENDPOINT-RUNBOOK.md) | Installation and qualification runbook for M. PREPARED, NOT EXECUTED; aligned with QUALIFY-OFFHOST §2–§4. |
| `kit/endpoint-restore-verify.sh` | PROPOSED: weekly restore of M's own copy into a throwaway PostgreSQL 16 cluster. |
| `kit/alarm-email.sh` | PROPOSED: M's alarm sender (its own relay credential, 0600 env file, TLS verified). |
| `tests/t-dr2-components.sh`, `tests/fake-smtp.py` | The disposable-infrastructure harness (unprivileged; user-space sshd, private PG16, fake relay) and its test relay. |
| `tests/evidence/` | Console output and run artefacts of the final runs. No private keys or secrets. |
| `sources/provider-api-extract-20261223.json` | The unauthenticated public API extracts the comparison cites. |
| `validation/` | Linux and Node 22 validation of the F-B1 fix: focused 47/0/0; DB-free 14,794/0/24, exit 0; negative control on the pre-fix bytes fails as expected. |
| `SHA256SUMS` | Hashes of every file above. |

**Result.** The harness passed with 55 pass / 0 fail / 0 skip, exit 0, in each of two consecutive runs. It was re-run after review RB;
`tests/evidence/` holds the final run.

**F-B1:** after a pull, `tools/maintenance/offhost-pull.sh` left the copy directory with the source root's mode (0750), not 0700.
- **Fixed on this branch** in a separate commit: `chmod 700 "$DEST"` straight after the rsync.
- A regression case was added to `tests/deploy-web-unit.test.ts`. It fails on the pre-fix bytes.
- The harness keeps the pre-fix bytes `d9544e26…` under test, so its T16 records the finding.
- CAND-M `3439bb3f` and the release packet are not affected.

**Review RB (MERGE-WITH-FIXES).** Applied: both MED items, the LOW items L-1 to L-5, and I-1 and I-5. L-6 (no alarm on a silently
missed night) and L-7 (the restore check was tested only on a synthetic dump) are recorded as open items in runbook §6 and §9.
Whether Vultr's published wording alone satisfies Q2, without a written "yes" to W1, is an owner decision. It is **not made here**.
