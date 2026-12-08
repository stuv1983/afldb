# P1.0 baseline addendum: approved cleanup (8 Dec 2026)

This addendum is deliberately **not** listed in `SHA256SUMS`: `README.md` is hashed there (line 1), so the
baseline as frozen at P1.0 (`SHA256SUMS` SHA-256 `8cc992510151b343f90de15813df93173cb198eadb081f9ede4d9af6db46d6c4`)
is left byte-for-byte unchanged. Where `README.md` says otherwise, this addendum is current.

## What changed after P1.0 (owner-approved, 8 Dec 2026)

- **Disposable workspaces deleted:** `/mnt/ssd/afldb-i388-p10-a-20261208T0906Z` (3.5 GB) and
  `/mnt/ssd/afldb-i388-p10-b-20261208T0906Z` (3.4 GB), including their `.env` copies, raw and staff HTML and
  logs. They stay deleted; later phases reuse this verified baseline and do not rebuild it. (`README.md` rows
  "Workspace A/B ... kept" are superseded.)
- **`nl_search_log` rows deleted:** the 12 rows with `run_tag = 'afldb-issue388-p10'` on `afldb_dev`, in one
  owner-role transaction that asserted `afldb_dev` and exactly 12 rows; re-count 0. (`README.md` "They were
  left in place" is superseded.)

## Verification status of `SHA256SUMS` (125 entries)

- **117 entries still verify locally:** `sha256sum -c --ignore-missing SHA256SUMS` from this folder, with the
  images in `reports/ui-evidence/2026-12-08-issue388-p10/` present (re-checked 8 Dec 2026: 117 OK).
- **8 entries are recorded hashes only:** the raw and normalised staff HTML (`/admin`, `/admin/settings`) of
  builds A and B, listed under host paths in the deleted workspace A. Their source files no longer exist, so
  these lines cannot be re-verified. They remain the baseline values: a later phase compares a fresh capture
  of `/admin` and `/admin/settings`, normalised by `tools/normalise-html.cjs` (normaliser SHA-256
  `b592474302ee0a0cddf41ee744bdddf1abc620323c759336a31b9e7c2022a66a`), against these recorded hashes. Staff
  HTML is still never committed.

## `/privacy` overflow

Confirmed from this baseline's own captures as a pre-existing defect and tracked as **AFLDB-ISSUE-389**
(not part of ISSUE-388; not fixed in P1a).
