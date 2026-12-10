# ISSUE-392 cut-over: DEV onto the release route (runbook §6 L0–L4, 10 Dec 2026)

Owner (10 Dec 2026): "Re-display the exact L2 sudo commands so I can execute them. Resume L3 and L4 immediately after I provide
the output." L0/L1 ran earlier the same evening (completion run 2); L2's `sudo` steps were the owner's; L2's arm steps, L3 and
L4 were run by Claude. Host `streamanator`, unit `afldb`, release root `/home/arm/afldb-releases`. Production untouched.

| Step | Result |
|---|---|
| **L0** (07:22Z, read only) | **PASS.** Installed unit = repository unit, no drop-in; `check-ignore` of `.afldb-release-route` rc=1; InvocationID present; `AFLDB_ENV=development`; tracing on; 75 GB free; release root absent; Node v22.23.2; port 3199 free; `PORT=3100`. Serving `j4b8alNTzPzBIgtNwxeeP` on all 4 workers, checkout `0878299f`. No non-owner role reads `afldb_meta` |
| **L1** (07:23Z, arm) | **DONE.** `release.mjs adopt` → `0878299f1f9f-j4b8alNTzPzBIgtNwxeeP`, 13,066 files, `current`; `verify` PASS; design `classic` (env) |
| **L2 owner `sudo`** (07:56Z) | Staged drop-in `~/i392-l2/release-route.conf` sha256 `f2e0672f…7f361` = `deploy/afldb.service.d/release-route.conf` at `4bd63b47`. Owner ran `install -D … /etc/systemd/system/afldb.service.d/release-route.conf` (hash re-read equal), `daemon-reload`, `systemctl cat` shows `WorkingDirectory=/home/arm/afldb-releases/current` and the `ReadWritePaths=` reset to `releases/` and `-/var/www/afldb-soon`, `restart`; then `active/running`, MainPID 416614, `NRestarts=0` |
| **L2 arm** (07:57–07:58Z) | Tripwire `touch .afldb-release-route`; `git check-ignore -q` **rc=1** (not ignored); porcelain 11 → 12. MainPID 416614 cwd = `releases/0878299f1f9f-j4b8alNTzPzBIgtNwxeeP`. `status --expect 0878299f1f9f-j4b8alNTzPzBIgtNwxeeP` **STATUS PASS** (health ok, `_buildManifest.js` 200). `site-design-check --expect classic --player alan-ruthven-174 --workers 4 --expect-build j4b8alNTzPzBIgtNwxeeP` **PASS** (7 paths). 8× `/api/health`: workers 1–4 ×2, all `j4b8alNTzPzBIgtNwxeeP`. `/_next/static/chunks/1777-7e657dc243897fea.js` 200 |
| **L3 assess** | `sync-dev.ps1 -Phase assess -ExpectedRevision 4bd63b47… -RemoteRef dev-v2-main -ExpectedBranch dev-v2-main -BackupDir …/integration-dev-deploy-20261210T064809Z/backup-20261210T070054Z -SiteDesignPlayer alan-ruthven-174` (window 19:00–22:00 AEDT): every check PASS incl. the new route checks (release route state, current verified, verify, host gate, release script and files from the pin, tripwire); only PREP = window not yet open (exit 41, record `…075927Z…assess-425906.txt`) |
| **L3 execute, attempt 1** (07:59:55Z) | exit 41 before the window opened; nothing changed (`…075955Z…execute-429523.txt`) |
| **L3 execute, attempt 2** (08:01Z) | Hung in the opening `git fetch --prune` (GitHub `git-upload-pack` idle 3 min while `git ls-remote` answered in 2.6 s). Before the gate and any change. Claude ended the hung `ssh` transport it had started; git exited 128 with no `.lock` left; DEV re-read unchanged (`dev-v2-main` `0878299f`, porcelain 12, MainPID 416614) |
| **L3 execute, attempt 3** (08:03:39Z) | **exit 0.** Gate PASS; fast-forward to `4bd63b47`; `npm ci`; ledger 119 → 119; `release.mjs build` in `builds/20261210T080415Z-4bd63b473852-c11471` (npm ci 14 s, build 336 s, min MemAvailable 23,970 MB); **`VERIFY PASS`** and **`RELEASE READY 4bd63b473852-urK2fBnLyCKIe_b1PS5qs`** (13,045 files, manifest `f7998c35…`, design `classic` env, unchanged); host gate: 2 WARNINGs (below); **`PROMOTED`**, `previous` = the L1 adopted release; `sudo -n` unavailable → respawn **416614 → 450957**; **`STATUS PASS`** (process in `releases/4bd63b473852-…`, health ok, new `_buildManifest.js` 200, previous 404, owner-attested restart InvocationID `30f41b33…`); in-script **`SITE DESIGN CHECK PASS classic`** (7 paths, workers 1–4, all HIT). Record `…080339Z…execute-437156.txt` |
| **L4** | Records (this file, the issue, index, changelog); issue resolved |

**Host-gate warnings at promote (INFO, not 392 scope):** "reboot pending (0 kernel package(s))" and "needrestart hold missing for
afldb and postgresql: an unattended upgrade restarts it". `deploy/host-policy/` holds the hold files; installing them on DEV is an
owner `sudo` decision, not part of this runbook.

**P1b-F6 (ISSUE-388 6a-3) measured after L3:** preview-key SHA-256 prefixes from each release's `prerender-manifest.json`:
adopted in-place build `f056146e57c4` (equal to the live checkout's in-place `.next`), first release-route build
`b4a42a0dc2dc`; no `builds/*/src/.next/cache/.previewinfo` exists.

## Files

| File | sha256 |
|---|---|
| `20261210T075927Z-streamanator-0878299f1f9f-assess-425906.txt` (final assess, PREP window only) | `43b48520…0d91` |
| `20261210T080339Z-streamanator-0878299f1f9f-execute-437156.txt` (the successful execute) | `648484c0…91e5` |
| `l3-execute-console.txt` (workstation console of attempt 3, unredirected run, captured by the harness) | in `SHA256SUMS` |

Other gate records on the host (`/mnt/ssd/afldb/records/deploy-preflight/`): `…075839Z…assess-418641.txt` `ebe67fc5…`,
`…075906Z…assess-422338.txt` `947adfc7…`, `…075955Z…execute-429523.txt` `b08e2562…`.
