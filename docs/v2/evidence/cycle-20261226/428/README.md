# ISSUE-428: re-check after a real reboot, and rehearsal of what follows a reboot (26 Dec 2026, c1226)

Nothing is installed. No sudo, reboot, service change or e-mail. **The ten policy files, the installer and their SHA-256 are
unchanged since 24 Dec**, so the owner procedure is the same document, with one step added (verify once after the first reboot):
`docs/v2/evidence/cycle-20261224b/428/INSTALL-PACKET.md`. Policy: `docs/dev-host-maintenance.md`.

## What the host really did, 25-26 Dec (AEDT, read-only from the journal and apt's logs)

| Time | Event |
|---|---|
| 25 Dec 06:42 | unattended-upgrades installed libc6 2.39-0ubuntu8.14 (no kernel), found `reboot-required`, ran `shutdown -r 03:00` |
| 26 Dec 03:00:00 | logind rebooted on that schedule; the owner-made unit also fired and found a shutdown in progress |
| 03:01:15 | kernel up (6.8.0-163, unchanged); `/run` born 03:01:17, `reboot-required` gone |
| 03:02:31-33 | PostgreSQL, `afldb` and Caddy active; no failed unit |
| 03:16:24 | owner-made dist-upgrade, 15 min after boot: libexpat1; completed 03:16:48; its 48 h now count from here |
| 06:23 | daily security run: nothing to install, stamp updated |

This is what the policy assumes, with one addition now in the document: a library update alone also causes a reboot. The owner's
nightly backups had finished at 02:12 and 02:36. Nothing asked whether work was running: the gap this issue closes is still open.

## Drift

All seven pinned host files are unchanged, and none of the ten targets exists. The real `preflight`, run as arm on the live host,
printed two STOPs, both expected: not root, and another stream's rebuild running. Everything else was `ok`.

## Rehearsal

| Run (streamanator, checkout `95ccc05f`) | Result | Exit |
|---|---|---|
| `cycle-20261224b/428/qualify.sh`, repeated | 51 passed, 0 failed | 0 |
| `rehearse.sh` ([output](rehearse-output.txt)) | 49 passed, 0 failed | 0 |

The first `rehearse.sh` run was 35 passed, 8 failed, exit 1: its fake root lacked `/etc/passwd` and a dpkg file list. Only the script
was corrected.

| Asked for | Shown by |
|---|---|
| Upgrade scheduling | the real systemd timer asks again one interval after a skipped run and after a failed gate, and the job runs once the gate allows it |
| Automatic restart | the installed unattended-upgrades' own function calls `/sbin/shutdown -r 03:00` today and makes no call with the new file (call recorded, not run) |
| Deployment and database protection | live release lock, restore and database tools defer all three jobs (`qualify.sh`); a restore defers the reboot even past the hold limit |
| Maximum holds | the real 25 Dec flag replayed: holds defer 26, 27 and 28 Dec; on 29 Dec (92 h) the hold is overruled with a warning |
| Failure recovery | a reboot during a dist-upgrade: the check alarms on the unfinished run and the half-configured package, no reboot until repaired, then normal |
| Security updates continue | apt's effective configuration differs in one setting, `Automatic-Reboot`; origins and daily runs stay; a hold never skips them |
| After a host reboot | the hold directory returns by the real `systemd-tmpfiles` rule, no hold survives, a dead or reused lock pid is ignored, no reboot loop |

Still only provable by the attended installation: files installed as root, a real 03:00 window, a delivered test mail.
