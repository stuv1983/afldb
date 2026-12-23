# D-R2 / ISSUE-351 endpoint runbooks and ISSUE-352 L-6 / L-7 (c24, stream K, 24 Dec 2026)

**Records, tooling and tests only.**
- No provider was contacted, no account was opened, and nothing was bought.
- Production was not contacted. Shared DEV and `afldb_dev` were not written.
- Nothing was installed on any host: no cron, timer or systemd change.
- CAND-M `3439bb3f` is untouched. No owner decision is recorded.
- Starts from the accepted c23b record [`../../cycle-20261223b/dr2/`](../../cycle-20261223b/dr2/README.md), whose
  ENDPOINT-RUNBOOK the runbooks below reuse step by step.

| File | What it is |
|---|---|
| [PROVIDER-RECHECK.md](PROVIDER-RECHECK.md) | Published-documentation re-check (24 Dec). **New:** Vultr's own docs say local instance storage "resides on the same physical host" [V13]. The strongest form is a physical server (Vultr Bare Metal, Melbourne). The Q-items each option cannot meet without a written answer. |
| [RUNBOOK-A-PREFERRED.md](RUNBOOK-A-PREFERRED.md) | Preferred independent endpoint: Vultr `vc2-1c-1gb`, Melbourne, with its Bare Metal variant (§14). Covers versions, measured sizing, identity, credentials, SSH, acquisition, retention, integrity, restore testing (L-7), alerts (L-6), receipts, recovery and the owner actions in order. |
| [RUNBOOK-B-ALTERNATIVE.md](RUNBOOK-B-ALTERNATIVE.md) | Alternative qualifying endpoint: Linode `g6-nanode-1`, `au-mel` (W1 required). BinaryLane as third choice (§12). |
| [RUNBOOK-C-STREAMANATOR-SECONDARY.md](RUNBOOK-C-STREAMANATOR-SECONDARY.md) | streamanator as a SECONDARY recovery copy only (never M, never a G0 input): current state, gaps, proposed host changes P-C1 to P-C4 for owner approval. |
| [ENDPOINT-SCHEDULE.md](ENDPOINT-SCHEDULE.md) | Earliest and realistic qualification date per path, the critical path and the owner gates (input to stream R). |
| `../../../../../tools/maintenance/offhost-receipt-check.sh` | **L-6:** alarms when the newest RECEIPT is older than 26 h (STALE, NONE, FUTURE, UNREADABLE). 11 vitest cases in `tests/deploy-web-unit.test.ts`. Limit: a failure of the relay shared with the pull account's route is seen only by the missing weekly heartbeat (runbook A §5, §11). |
| `kit/alarm-email.sh` | Revision 2 of the c23b sender: `AFLDB_ALARM_SUBJECT` (printable ASCII only, so no header injection). |
| `tests/t-c24-components.sh` | The c23b harness revised for `main`'s F-B1-fixed bytes, with new failure paths and the L-6 cases. 73 cases. |
| `tests/t-c24-l7-restore.sh` | **L-7:** the restore check on a DEV-shaped dump (phase A), through production's own `backup.sh` chain (phase B), and under a 1 CPU / 700 MiB cap (phase C). |
| `sources/provider-recheck-20261224.json` | Extracts and full-response hashes of everything read. |
| `validation/` | Console output, redacted L-7 output and the Linux Node 22 test logs (see its README). |
| `SHA256SUMS` | Hashes of every file in this directory and of the repository script. |

**Results:** see [validation/README.md](validation/README.md) and the stream K return.

**Finding K-1 (LOW, documentation).** `pg_dump` ignores `--no-owner` for custom-format archives, so production's dumps carry
ownership. Every repository restore path already passes `--no-owner` to `pg_restore`. Two sentences claim otherwise:
`backup.sh`:112 and `docs/backup-restore.md`:27. See runbook A §10.
