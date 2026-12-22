# ISSUE-351 §3B — read-only production migration-head check (owner-authorised, overnight 22–23 Dec 2026)

- **When:** 2026-12-22T11:27:39Z (22:27 AEDT), outside the :16–:18 settle window. ONE SSH session (Windows OpenSSH, alias
  `afldb`), script fed on stdin (`prod-ledger-ro.sh`, sha256 in `SHA256SUMS`), no file created on the host, DB session
  `default_transaction_read_only=on` (confirmed `on`), role `afldb_backup`. Credentials parsed in-shell, never printed.
  ssh exit 0, psql exit 0. Raw output: `PROD-LEDGER-RAW.txt`.
- **Nothing written**: no production write, upload, configuration, release, service or privilege change.

| Fact | Observed | Expected (profile at CAND-M / RUNBOOK §5 item 12) | Result |
|---|---|---|---|
| Host / user | `afldb-prod` / `arm`; ED25519 host key `SHA256:onvWB/gRr8b9SfJCOYp5TEu7hPYpY8FfA9hej80mEyg` | `EXPECT_HOST=afldb-prod`, `EXPECT_USER=arm` | MATCH |
| Serving release | `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (revision `7d92042fd11010eaa20966e2f49ae7a93e286568`); `release.mjs status` → `STATUS PASS`, exit 0; health 200 | `7d92042f` serving | MATCH |
| Serving `release.json` `migrationHead` | `118_fixtures_unconfirmed_participants.sql` (release.json sha256 `5b5a83be…bdbd5`) | `118_fixtures_unconfirmed_participants.sql` (P1 precondition, review G-011) | MATCH — G-011 production fact now read |
| Serving `release.json` `migrationLedger` / `siteDesign` | absent / absent (fields introduced after `7d92042f`; expected absent on this older release) | not required by P1 | INFO |
| Database identity | `afldb_prod`, oid `66668`, system id `7674454702926115004`, cluster `16/main`, PostgreSQL 16.15 | `EXPECT_DB`, `EXPECT_OID`, `EXPECT_SYSID`, `EXPECT_CLUSTER` | MATCH |
| Live ledger | 118 rows, last `118_fixtures_unconfirmed_participants.sql` (then 117, 116) | `RELEASE_BASE_LEDGER_ROWS=118`, `_LAST` | MATCH |
| Live ledger names digest | `e3ffb49ed6c57416d7d8773be318c0087edd4a0777a9efccf865e700363d8a0b` | `RELEASE_BASE_LEDGER_NAMES_DIGEST` same | MATCH |

**Conclusion:** production is exactly at CAND-M's declared release base (ledger 118, names digest `e3ffb49e…`), and the
serving release records `migrationHead` 118, so RUNBOOK §5 item 12 / review G-011 is satisfied as of this reading. A
re-read is still made by P1 on the sitting day.

Observed in passing (no further investigation; ISSUE-351 core): `release.mjs status` reports the app service restarted
since the promote and 64 unattended-upgrade apt runs since 2026-12-01 — consistent with the ISSUE-351 defect itself.
