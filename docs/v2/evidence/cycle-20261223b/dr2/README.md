# D-R2 independent off-host endpoint: provider comparison, enquiry, runbook and component tests (c23b, Stream B, 23 Dec 2026)

**Records and tests only.** Stream B contacted no provider, opened no account and bought nothing. It did not contact
production and changed no live infrastructure. CAND-M `3439bb3f` is unchanged, and no owner decision is recorded. Owner
instruction §8, ISSUE-351 (D-R2) and ISSUE-352 (endpoint M).

| File | What it is |
|---|---|
| [PROVIDER-COMPARISON.md](PROVIDER-COMPARISON.md) | The providers' facts with URL and read date, Q1–Q7 matrix, costs incl. GST, the W1–W8 written-confirmation list, and the recommendation (Vultr Melbourne `vc2-1c-1gb`; BinaryLane runner-up). It is not an owner decision. |
| [PROVIDER-ENQUIRY.md](PROVIDER-ENQUIRY.md) | The enquiry the owner can send: Vultr text, BinaryLane and Linode variants, and how to read the answers. |
| [ENDPOINT-RUNBOOK.md](ENDPOINT-RUNBOOK.md) | Installation and qualification runbook for M. PREPARED, NOT EXECUTED; aligned with QUALIFY-OFFHOST §2–§4. |
| `kit/endpoint-restore-verify.sh` | PROPOSED: weekly restore of M's own copy into a throwaway PostgreSQL 16 cluster. |
| `kit/alarm-email.sh` | PROPOSED: M's alarm sender (its own relay credential, 0600 env file, TLS verified). |
| `tests/t-dr2-components.sh`, `tests/fake-smtp.py` | The disposable-infrastructure harness (unprivileged; user-space sshd, private PG16, fake relay) and its test relay. |
| `tests/evidence/` | Console output and run artefacts of the final runs. No private keys or secrets. |
| `sources/provider-api-extract-20261223.json` | The unauthenticated public API extracts the comparison cites. |
| `SHA256SUMS` | Hashes of every file above. |

**Result:** two consecutive final harness runs gave 55 pass / 0 fail / 0 skip, exit 0. The finding is F-B1: after a pull the
copy directory carries the source root's mode (0750), not 0700. A one-line fix is proposed and tested. The reviewed script is
unchanged, and the owner/coordinator decides. Details are in the runbook §2 M-9 and §9.
