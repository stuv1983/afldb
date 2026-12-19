# P1b addendum: approved deletion of the nine ISSUE-388 DEV workspaces (10 Dec 2026)

This addendum is deliberately **not** listed in any `SHA256SUMS`. The P1b manifest (`p1b/SHA256SUMS`, 2,171 entries) and
the baseline, P1a and reference manifests are left byte-for-byte unchanged. Where `README.md`,
`ADDENDUM-20261210-dev-deploy.md` or `ADDENDUM-20261210-dev-return-main.md` say a workspace, backup or archive is "kept"
or "for the owner to delete", this addendum is current.

## What changed (owner-approved, 10 Dec 2026: "Delete the ISSUE-388 DEV workspaces")

Deleted on the DEV host `streamanator`, after DEV had returned to `dev-v2-main` at `f9fe2837`:

- **The seven P1b loopback workspaces:** `/mnt/ssd/afldb-i388-p1b-{base,pre,kit}-20261209T0032Z` and
  `/mnt/ssd/afldb-i388-p1b-{cand,fr,sd,ca}-20261209T0057Z`, with their builds, traced-build logs, bundles, baseline
  copies, staff HTML and the 0600 temporary-admin address file. Last recorded sizes (README, 9 Dec 05:10Z, before the
  fonts runs added builds): base 3.5G, pre 3.7G, cand 5.7G, fr 4.1G, sd 4.1G, ca 4.1G, kit 1.1G.
- **The P1b DEV deploy workspace** `/mnt/ssd/afldb/workspaces/i388-p1b-dev-deploy-20261209T221654Z` (2.2 GB), with:
  - backup `backup-20261209T221721Z` (`afldb_dev-20261209T221721Z.dump` sha256 `40c0aa84…3cf2`, backup `SHA256SUMS`
    sha256 `53486c6f…961d`) and its stopped isolated verify cluster;
  - rollback archive `dev-app-UvYubSGaeyAmWIKwJlR0I.tar` (836,106,240 bytes, sha256
    `bc6c4614fb0c9ad7e201948f295e5cc90d1d7775e853974d66f1f85cd0c8ef6d`);
  - `co` (`git archive` of `82572c61`, tar sha256 `506c17df…7f69`) with its 0600 `.env` copy, `kit` and `out` (the
    temporary-admin address file).
- **The DEV return workspace** `/mnt/ssd/afldb/workspaces/i388-dev-return-main-20261210T000832Z` (2.2 GB), with:
  - backup `backup-20261210T000849Z` (`afldb_dev-20261210T000849Z.dump` sha256
    `0076e23a3c73879008e24d4a5adcfeabdeb4ab395d58103a32c7c52ef4f6c00c`, backup `SHA256SUMS` sha256
    `27a6adb3f195dbdce7b58228aaae4f9a433bf8915d4c63059ed41233c532c97e`) and its stopped isolated verify cluster
    (database `afldb_v2_devbk20261210000849_test`);
  - rollback archive `dev-app-zwje8pHoft6oiSNPo04k6.tar` (842,311,680 bytes, sha256
    `06c3f991b0e8e69a016db514901edf8105c20a48aaa4f8b4fb47d238a4b678cc`);
  - `co`, `kit` and `out`.

**Space freed: about 35 GB** (`/mnt/ssd` used went from 470G to 435G). The last recorded per-workspace sizes sum to
30.7 GB; the seven loopback workspaces grew after their 9 Dec 05:10Z measurement (the fonts runs' builds).

Not deleted: the gate records in `/mnt/ssd/afldb/records/deploy-preflight/` (outside these workspaces), the live
checkout, `afldb_dev`, temporary admin id 21 and the 358 `nl_search_log` rows tagged `afldb-issue388-p1b`.

DEV after: `dev-v2-main` at `f9fe2837`, BUILD_ID `pyExLe7aJwhDWwXhTn2e4`, healthy.

**Source of the host facts above:** the deletion session's notes. Not re-checked when this record was written: the
470G "before" figure, the absence of the nine directories, and the presence of the gate records. (The 435G figure
was seen again at 02:09Z on 10 Dec, at the start of the ISSUE-391 rehearsal.) One read-only check confirms the last
two: `ls -d /mnt/ssd/afldb-i388-* /mnt/ssd/afldb/workspaces/i388-* 2>&1; ls /mnt/ssd/afldb/records/deploy-preflight/
| grep -c -E '20261209T2219|20261210T00(09|10)'` (expect "No such file" for each path, and 4).

## DEV now has no ready rollback archive

The gate archives the build it replaces, so no archive of the serving build `pyExLe7aJwhDWwXhTn2e4` was ever made. The
only two archives from the P1b runs (`UvYubSGaeyAmWIKwJlR0I`, `zwje8pHoft6oiSNPo04k6`) and both verified backups were
in the deleted workspaces. The 9 Dec P1a backup and archives were already deleted (issues.md, 9 Dec "Cleanup").

The deleted archives were the recovery copies of the older builds (`UvYub…` at `33b05485`, `zwje8…` at `82572c61`),
which DEV no longer serves. Two consequences:

- **Rolling the current build back** to an older revision now means rebuilding that revision (with a fresh verified
  backup first); there is no archive to restore.
- **Protecting the next DEV deploy:** before it, take a fresh verified backup and a fresh archive of the serving build
  `pyExLe7aJwhDWwXhTn2e4`. That archive is what a rollback from the next deploy would restore.

## Verification status of the evidence manifests (re-checked 10 Dec 2026 from `D:\dev\afldb-issue-388` at `4e8ea4f0`)

Each entry was checked relative to its manifest's folder, then relative to the repository root (the manifests mix
both), with the gitignored images under `reports/ui-evidence/` present.

| Manifest | Entries | Verify | Cannot be re-verified |
|---|---|---|---|
| `baseline/SHA256SUMS` | 125 | 117 | 8 (staff HTML in the P1.0 workspace A, deleted 8 Dec; already recorded in `baseline/ADDENDUM-20261208-cleanup.md`) |
| `p1a/SHA256SUMS` | 295 | 295 | 0 |
| `p1b/SHA256SUMS` | 2,171 | 2,170 | 0 because of this deletion; 1 mismatch, see below |
| `reference/SHA256SUMS` | 33 | 33 | 0 |

**No manifest entry points into the nine deleted workspaces**, so this deletion makes no manifest entry unverifiable.

**Pre-existing mismatch, not caused by this deletion:** `p1b/SHA256SUMS` line 1 (`b873138c…2b74 *README.md`) is the
P1b `README.md` as of `0845c90d`/`82572c61`. The records commit `b148005f` (10 Dec, DEV deploy) then edited the README
(5 insertions, 4 deletions) without updating that line, so the current README hashes to `6c07f6ea…89b0`. The manifest is
left as is; line 1 holds the pre-deploy README.

**Recorded values that can no longer be re-verified** (they lived only in the deleted workspaces; the committed
records keep the values):

- the two backup dumps and their backup `SHA256SUMS` (`40c0aa84…3cf2` / `53486c6f…961d`;
  `0076e23a…6c00c` / `27a6adb3…c97e`) and the two verify restores;
- the two rollback archives (`bc6c4614…ef6d`, `06c3f991…78cc`) and their `SHA256SUMS-app` files;
- the `co` archive of `82572c61` (`506c17df…7f69`);
- every other value the P1b README and the two 10 Dec addenda read from a file inside these workspaces: loopback
  build outputs and BUILD_IDs, traced-build logs, bundles and staff HTML. The copies exported to `p1b/results/` and the
  images are unaffected; they are in the manifest and verify.

The gate records' hashes (`643d09aa…c8460`, `911fb1d5…cf7d`, `4b9f7999…a57b`, `d3e455be…d367`) point at
`/mnt/ssd/afldb/records/deploy-preflight/`, which was not deleted.
