# ISSUE-357 install kit: ISR prune job and pulled disk alarm (PREPARED; NOT INSTALLED; needs a separate owner approval)

Implements the owner-approved operating proposal P1–P11 (5 Dec 2026, for implementation and review only:
`docs/v2/evidence/open-issues-pass-20261205/ISSUE-357-OPERATING-PROPOSAL.md`, records PR #15). Nothing here has run on
production. **The beta gate stays on** throughout; retiring it needs the proposal's §5 acceptance and an owner record.

Take every file from one checkout of the merge commit of the implementation PR, and record its sha256 at install time.

**The owner accepted the prune script's hash `f4ebfb73…` in writing on 6 Dec 2026** (`README.md` §8; "Authorised all
5", item 5). That acceptance covers exactly those bytes and is **not** approval to install, which stays a separate
owner decision. History: the owner's P3 row approved the
"tested, unchanged" script of the proposal's §2 pin. This PR replaces those bytes twice: the batched rewrite
(`04e0c6a0…`, the bytes the 136 s DEV trial timed) and the Astra review fixes (`f4ebfb73…`, held-directory deletion,
tests 30/30 and a 106 s timed trial on DEV, outside a systemd unit; see `README.md` §6). A review PASS is not that acceptance.
The second review round (`README.md` §7) left those prune-script bytes unchanged and changed the wrapper, the status
script, the tests and this kit. Those revisions **were** run on Linux: the non-root DEV run of the reviewed revision
`f19c4fc5` passed 35/35 (`raw/rereview-vitest.log`), and the wrapper, run directly with a stub `systemctl`, deleted
138,000 eligible entries in 105.93 s, exit 0, with zero eligible on the immediate repeat (`README.md` §7). The third
review round (`README.md` §8) again leaves the prune-script bytes unchanged; its wrapper, status-script and test
changes (`be777fd4`) passed 37/37 non-root on DEV (`raw/thirdreview-vitest.log`). The fourth review round
(`README.md` §9) again leaves the prune-script bytes unchanged (so the timed trial was not repeated); it corrects the
directory-identity wording below, makes the status script fail closed on a serving tree it cannot enter, and adds
tests; `3f3b8da0` passed 39/39 non-root on DEV (`raw/fourthreview-vitest.log`) with the wrapper at
`b86b185bae3c6ed20ec7d7ea5899d744fb41386b59a227460b7b4dd875882618`, the status script at
`c8b4a0213d8e32895d64f3d84f43264046396882848a32dfcbc0a0375d2cdae0` and the test file at
`55487b67021a4a5159d3bc2cabf63036930a96edec852b6f213a001b9398ddfc` (`README.md` §9). **Still unproven on any host, by design of the DEV trial:** the systemd
sandbox of the unit (`ProtectSystem=strict`, `ProtectHome=read-only`, `ReadWritePaths=`; the DEV trial could not apply
it under a user manager), which §3's first manual run and Phase B's first `mode=delete` run test; and delivery of the
alarm email, which §4's delivery test proves.

**What the prune script protects, exactly (re-review finding 1, corrected in the fourth review), so the acceptance is
of the right thing.** The guarantee is this, and no more: every pruned route-prefix directory was, when the prune
opened it, physically at `<ROOT>/<prefix>`, where `ROOT` is the physical path of the validated directory when the
prune started. After that open the prefix is held, and every deletion happens inside that held directory: whatever is
put at the prefix's pathname afterwards (a symlink to another release, a new directory) is never touched, and a prefix
directory that is itself renamed or moved on the same filesystem after its open is still pruned where it now is, even
if that is outside the release. The script also resolves the path it is given before checking it, so run by hand on a
path that passes through a link it prunes the resolved tree. The scheduled wrapper narrows the START: it opens the
serving tree once, refuses (exit 6) unless the physical path of that open directory lies inside the running release,
and hands the prune script that open directory (`/proc/self/fd/7`), so a component of the serving path moved between
the check and the prune's start does not change where the prune starts (third review, HIGH).

**Residual (fourth review, MED; not closed).** The wrapper's descriptor does not carry through the run. The pinned
script turns it into a pathname string (`prune-not-found.sh:84`, `ROOT=$(cd -- "$TARGET" && pwd -P)`) and opens each
prefix BY PATHNAME, `$ROOT/<prefix>` (`:85`, `:99-102`), listing each before opening the next, so the window lasts as
long as the listing (seconds on a large tree). If a component of that path is replaced by a **real directory** in that
window, the remaining prefixes are opened in the replacement, pass the script's own physical-path check, and are
pruned. A **symlink** put there instead is refused (exit 3, nothing deleted). So the job does **not** guarantee that
every pruned prefix belongs to the directory object the wrapper validated. The tests pin both cases as a documented
limit. Closing it needs a change to the pinned bytes (enter the root by descriptor and open `./<prefix>` relative to
it), hence a new hash, a new owner acceptance and a repeat of the timed trial. **The owner accepted this residual in
writing on 6 Dec 2026** (`README.md` §9, verbatim) instead of that fix, so the pinned script stays `f4ebfb73…`.

Nothing in the job re-checks containment during the delete phase. **The owner accepted the identity boundary on
5 Dec 2026 ("accept the identity boundary"), the hash `f4ebfb73…` on 6 Dec 2026 and the residual above on 6 Dec 2026;
none of these decisions is approval to install, which stays a separate owner decision.**

| File (repository) | Installed as | Host |
|---|---|---|
| `tools/maintenance/prune-not-found.sh` (batched, held-directory deletion; sha256 `f4ebfb73…540eb`) | `/home/arm/afldb-ops-prod/prune-not-found.sh` | production |
| `deploy/afldb-isr-prune.sh` | `/home/arm/afldb-ops-prod/afldb-isr-prune.sh` | production |
| `deploy/afldb-disk-status.sh` | `/home/arm/afldb-ops-prod/afldb-disk-status.sh` (forced command) | production |
| `deploy/afldb-isr-prune.service`, `deploy/afldb-isr-prune.timer` | `/etc/systemd/system/` | production (sudo) |
| `deploy/afldb-isr-prune.service.d/phase-b-delete.conf` | `/etc/systemd/system/afldb-isr-prune.service.d/` | production, **Phase B only** |
| `deploy/afldb-disk-check.sh` | `/home/arm/afldb-ops/afldb-disk-check.sh` | streamanator |

## 1. Before installing (production, read-only, as `arm`)

Measure the baselines P10 says are not yet recorded for production, so the thresholds can be confirmed or amended:

```
d=$(readlink /proc/$(systemctl show afldb.service -p MainPID --value)/cwd)/.next/standalone/.next/server/app
echo "$d"; find "$d" -type f | wc -l; du -sm "$d"; df -Pk "$d" | tail -1
```

If the file count is near or above 30,000 or the size near 2 GiB, set `AFLDB_DISK_MAX_APP_FILES` / `AFLDB_DISK_MAX_APP_MIB`
in the forced command (step 4) to the owner's amended values instead of shipping a permanently LOW alarm.

## 2. Production files (as `arm`, no sudo, after the stop below)

**On every reinstall or update, first DISABLE and stop the job and prove it has stopped (owner, sudo).** Replacing
the scripts under an enabled timer, or under a run that is still deleting, is not covered by the mode proof in §3:
that proof is about the *next* start. Stopping alone is not enough: a timer that is stopped but still enabled is
started again by a reboot, and during a reinstall from Phase B the previous delete drop-in may still be in force
(third review, MED). So the timer is **disabled** here and stays disabled until §3 has verified the Phase A
configuration and enables it. On a first install the units do not exist yet; `disable`/`stop` then report that and
the checks below still apply.

```
sudo systemctl disable --now afldb-isr-prune.timer
sudo systemctl stop afldb-isr-prune.service
systemctl is-enabled afldb-isr-prune.timer
systemctl show afldb-isr-prune.timer afldb-isr-prune.service -p Id -p ActiveState -p SubState
pgrep -u arm -fa 'afldb-isr-prune\.sh|prune-not-found\.sh' || echo no-prune-process
```

Required before any file is replaced: `is-enabled` prints `disabled` (or the unit is not found, on a first install);
the timer is `inactive` (or not loaded); the service is `inactive` or `failed`, never `activating` or
`deactivating`; and the last line is `no-prune-process`. `systemctl stop` returns only when the stop job has finished
(the run receives SIGTERM, the wrapper records a `terminated` event, and the next status pull reports it: expected).
**If a process is still listed, stop here**: wait and repeat the checks; do not replace files. A reboot mid-install
no longer restarts deletion (the timer is disabled), but if the host restarts, repeat these checks before going on.

```
install -d -m 700 /home/arm/afldb-ops-prod /home/arm/afldb-ops-prod/state
install -m 644 tools/maintenance/prune-not-found.sh deploy/afldb-isr-prune.sh deploy/afldb-disk-status.sh /home/arm/afldb-ops-prod/
sha256sum /home/arm/afldb-ops-prod/*.sh   # prune-not-found.sh MUST be f4ebfb73d553dcec93f9ab0d4951e3eb2ae8962159cb28b8258f35d2d31540eb
```

## 3. Units, Phase A (owner, sudo)

Install and reload, **without starting anything**:

```
sudo install -m 644 -o root -g root deploy/afldb-isr-prune.service deploy/afldb-isr-prune.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/afldb-isr-prune.service /etc/systemd/system/afldb-isr-prune.timer
```

**Then prove the effective mode BEFORE the first start.** A drop-in overrides the base unit, and a Phase B drop-in left
behind by an earlier install (the rollback in §6 used to leave it) would make this "dry run" delete. On every install
and every reinstall:

```
ls -la /etc/systemd/system/afldb-isr-prune.service.d/ 2>&1      # must be: No such file or directory
systemctl show afldb-isr-prune.service -p DropInPaths -p Environment
systemctl cat afldb-isr-prune.service | grep -n AFLDB_ISR_PRUNE_MODE
```

Required, all three: the directory does not exist; `DropInPaths=` is empty and `Environment=` contains
`AFLDB_ISR_PRUNE_MODE=dry-run` and no `AFLDB_ISR_PRUNE_MODE=delete`; `systemctl cat` shows exactly one
`AFLDB_ISR_PRUNE_MODE` line, the base unit's `dry-run`. **Anything else: stop. Do not start the service.** Remove the
drop-in (§6), `daemon-reload`, and repeat this check from the top. On a reinstall also repeat §2's stop checks here
(timer `disabled` and `inactive`, `no-prune-process`): the mode proof is only worth something if nothing started in
between.
Only then:

```
sudo systemctl start afldb-isr-prune.service; systemctl show afldb-isr-prune.service -p Result -p ExecMainStatus
journalctl -u afldb-isr-prune -n 3 --no-pager
cat /home/arm/afldb-ops-prod/state/isr-prune.last
```

Expect `Result=success ExecMainStatus=0`, `isr-prune.last` reading `completed=<epoch> rc=0 mode=dry-run elapsed_s=N`, and one line
`afldb-isr-prune: mode=dry-run rc=0 elapsed_s=N target=/home/arm/afldb-releases/releases/<running id>/.next/standalone/.next/server/app | would delete (dry run): entries=N disk_KiB=K`.
The `<running id>` must be the release `afldb.service` runs (`readlink /proc/<MainPID>/cwd`). **This first manual run is the
first test of the unit's sandbox** (`ProtectSystem=strict`, `ProtectHome=read-only`, `ReadWritePaths=`): the DEV trial ran
under a user manager, which cannot apply it (218/CAPABILITIES). A dry run proves the sandbox lets the job READ the
tree and write its state directory; it does **not** prove that Phase B may delete there. Any other result: stop, do not
enable the timer.
Then: `sudo systemctl enable --now afldb-isr-prune.timer; systemctl list-timers afldb-isr-prune.timer`.

## 4. Pulled disk alarm (P9)

streamanator, as `arm`: `ssh-keygen -t ed25519 -N '' -C afldb-disk-status -f ~/.ssh/afldb_disk_status`, then
`install -m 700 deploy/afldb-disk-check.sh /home/arm/afldb-ops/afldb-disk-check.sh`.
Production, as `arm`, append exactly one line to `~/.ssh/authorized_keys` (the public key from streamanator):

```
command="/bin/sh /home/arm/afldb-ops-prod/afldb-disk-status.sh",restrict ssh-ed25519 <key> afldb-disk-status
```

streamanator, first manual run: `sh /home/arm/afldb-ops/afldb-disk-check.sh; echo rc=$?` → expect `rc=0` and
`rc=0 AFLDB_DISK_STATUS OK …` in `/home/arm/afldb-ops/state/disk-check.log`. Then the hourly line (`crontab -e`, keep the
existing lines; minute 47, away from the settle check's 17):

```
47 * * * * AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh /bin/sh /home/arm/afldb-ops/afldb-disk-check.sh
```

> **Amended 7 Dec 2026 (AFLDB-ISSUE-357).** This line and the delivery test below gave
> `AFLDB_ALARM_CMD='/bin/sh /home/arm/afldb-ops/alarm-email.sh'`. `alarm-email.sh` is a bash script, and `/bin/sh` is
> `dash` on streamanator, so the alarm was logged but never sent. The 6 Dec install failed its delivery test on that
> form. The owner authorised the bare executable path, the form the :17 settle check already uses, and confirmed delivery
> ([install record](../issue357-install-20261206/README.md) §4 steps 5–6, §6 item 1). The kit now matches what is
> installed. The comment in `deploy/afldb-disk-check.sh:11` still names the old form. It is left unchanged because the
> script is installed at its reviewed bytes; correct it at the next reviewed change to that script.

What the hourly pull can and cannot deliver: it samples the state once an hour. A condition present at the sample
(low disk, app down, unit failed, a run stalled past 15 min, no completed prune for 2 h) alarms. A prune failure,
refusal, interrupted run or over-long run that a later run has replaced is still reported for 75 minutes
(`isr-prune.event`), so one pull sees it. It is one alarm per pull, not one per event: two problems inside one window
show as the most recent, and an event can be missed if the pull that would have sampled it fails (that failure raises
its own alarm). If the owner needs every event delivered individually, that is a different mechanism (push from
production, which has no mail transport) and a new decision.

**Delivery test (§5 item 5; a log line is not delivery):**
`AFLDB_PROD_SSH=arm@afldb-disk-test.invalid AFLDB_ALARM_CMD=/home/arm/afldb-ops/alarm-email.sh sh /home/arm/afldb-ops/afldb-disk-check.sh`
(no production contact) and the owner confirms the email **arrives**.

## 5. Phases and acceptance

- **Phase A (P6):** 14 days as installed (dry run). Per run, the journal line carries entries, KiB and `elapsed_s`:
  `journalctl -u afldb-isr-prune --since -14d -o cat | grep '^afldb-isr-prune:'`.
- **Phase B (P7), separate owner decision:**
  `sudo install -D -m 644 deploy/afldb-isr-prune.service.d/phase-b-delete.conf /etc/systemd/system/afldb-isr-prune.service.d/phase-b-delete.conf && sudo systemctl daemon-reload`;
  then confirm the mode before the next tick: `systemctl show afldb-isr-prune.service -p DropInPaths -p Environment`
  shows the drop-in and `AFLDB_ISR_PRUNE_MODE=delete`. The first `mode=delete` run is the first test that the sandbox
  permits deletion in the running release. At least 7 consecutive days of `rc=0` lines with `mode=delete`.
  Back to Phase A: first §2's disable, stop and checks (a run started in delete mode keeps deleting after the drop-in
  is gone, and an enabled timer would restart on a reboot before the drop-in is removed), then
  `sudo rm /etc/systemd/system/afldb-isr-prune.service.d/phase-b-delete.conf`,
  `sudo rmdir /etc/systemd/system/afldb-isr-prune.service.d`, `sudo systemctl daemon-reload`, then the §3 mode check,
  and only then `sudo systemctl enable --now afldb-isr-prune.timer`.
- §5 items 3 (seeded beta-cookie 404s removed and still 404) and 4 (`release.mjs` VERIFY PASS after a prune) are run on
  production during Phase B. Item 2 (timed cleanup) is the DEV trial in `README.md` here.

## 6. Rollback (P11)

```
sudo systemctl disable --now afldb-isr-prune.timer
sudo systemctl stop afldb-isr-prune.service
systemctl show afldb-isr-prune.timer afldb-isr-prune.service -p Id -p ActiveState -p SubState   # timer inactive; service inactive or failed
pgrep -u arm -fa 'afldb-isr-prune\.sh|prune-not-found\.sh' || echo no-prune-process          # must print no-prune-process
sudo rm -f /etc/systemd/system/afldb-isr-prune.service.d/phase-b-delete.conf
sudo rmdir /etc/systemd/system/afldb-isr-prune.service.d 2>/dev/null
sudo systemctl daemon-reload
systemctl show afldb-isr-prune.service -p DropInPaths -p Environment   # DropInPaths= empty; MODE=dry-run only
```

Stopping the timer does not stop a run it has already started, and `systemctl show` reports the configuration of the
next start, not the mode of a run in progress: a `--delete` run begun before the rollback keeps deleting until it ends.
So the rollback stops the service too and is complete only when the service is not `activating`/`deactivating` and
`no-prune-process` is printed. If a process remains, wait and repeat those two lines before going on.
The rollback removes the Phase B drop-in as well as stopping the timer: a drop-in left in place would make the first
manual run of a later reinstall a deleting run. §3's mode check is still mandatory on any reinstall; do not rely on
this step having been done. Then remove the streamanator cron line and the `afldb-disk-status` `authorized_keys` line;
keep or restore the beta gate. Deleted entries regenerate on the next request; nothing to restore.
