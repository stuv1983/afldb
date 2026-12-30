# Installing the backup archive: one runbook over both computers (AFLDB-ISSUE-352)

**Status: prepared, NOT installed, NOT accepted.** It installs only what the owner has decided to install. D-R2, OD-1 and G0 stay open, whatever this runbook ends with.
The present backups (production's own dumps and the 03:10 pull) stay in force, and no step of this runbook changes them. One change to the pull is made **before** it, with an approval of its own ("Before step 0").

This file gives the order, who must be there, what must be true before going on, and the way back. **The commands stand in one place only:**
**[S n]** is section n of `backup-archive.md` (server), **[W n]** section n of `backup-archive-workstation.md` (workstation). Only the change before step 0, the checks of step 0, the key test and the working copy of step 3, the restore of step 7, the key replacement before step 7, step 14 and the nightly check have commands of their own, here.

**Marks.** OWNER: the owner sits there and decides. SUDO: root on the server. ADMIN: an administrator PowerShell on the workstation. AUTO: runs by itself afterwards.

**Rules.** One step after the other. If a check does not give what is written, **stop there**: every step can be left standing or rolled back alone. Never "repair" a check so that it passes.
Write on paper or in a private file: the commit, date, both UUIDs, the key fingerprint, the results. Never in the repository.

## 1. Who and what

| Identity | Where | Can | Cannot |
|---|---|---|---|
| `afldb-archive` | server | read the pull's dumps, write the two archives and the export, send the alarm mail; its taker check reads the **whole** system journal (group `systemd-journal`) | log in, reach another computer, open an encrypted file |
| `afldb-fetch` | server | read what every local account may read, by one key and sftp only | write, run a command, log in with a password |
| `afldb-fetch` | workstation | fetch, write the copy | administer, log on at the screen, write a test record, use the recovery key |
| the owner's daily account | workstation | read the copy, be notified | change it |
| the owner as administrator | workstation | check, record, install | - |

| Key | Made in step | Private part lives | Lost | Stolen |
|---|---|---|---|---|
| **recovery key** (opens the archive), with a passphrase | 3 | two emergency copies in different places chosen by the owner, and a working copy for the checks, readable for administrators only. **Never on the server, and not in the ordinary keyring where it was made: that copy is deleted at the end of step 3.** Where: only in the owner's private notes | **every encrypted copy is worthless**; make a new one while production still runs | with the passphrase: every copy can be read. New key, new archive |
| fetch key | 10 | workstation, readable by the fetch account | make a new one (step 10) | encrypted dumps, and what [W 3] found readable |
| one-time key | each run | memory of the server, seconds | - | - |

## 2. Before the day

| # | Step | Mark | Go on only if | Way back |
|---|---|---|---|---|
| 0 | The owner has sent statement B of `docs/v2/evidence/cycle-20261230b/backup/APPROVALS.md` (the workstation, steps 9 to 14, needs statement C as well). Both computers have the commit named in it. No production release and no change of production (one of its Phases) within two days ([S 2], precondition); reading checksums and replacing the key are allowed. **The two open items of the decision document are closed:** check below | OWNER | all four; an open item is no "later" | - |
| 1 | Check the server: [S 2], with the snapshot of what must stay the same | OWNER, SUDO (reads only) | both disks are the right ones, the USB SSD has over 60 GB free, the household job does not touch the new directory | nothing was changed |
| 2 | Check the workstation: [W 2] | OWNER | internal NTFS disk, over 100 GB free, the programs of PostgreSQL 16 are there (they usually are not: [W 2] says how, without a service), nothing on the server can reach this computer | nothing was changed |
| 3 | Make the recovery key: [S 3], and note `encryption_key_id` ([W 4], step 3). Store the two emergency copies. **Open a test message with each of them now, make the working copy, then delete the key from the ordinary keyring**: below | OWNER, ADMIN | both copies and the working copy open it, with the passphrase as you wrote it down; the daily account cannot read the working copy; no secret key is listed any more | delete the key, its copies and the closed folder and start again; nothing is encrypted to it yet |

**Before step 0: the change of the transfer step.** The nightly pull does not run from the checkout: streamanator has its own copy of `tools/maintenance/offhost-pull.sh`. So a merged change protects nothing until that copy is replaced.
**First the volume, then the script:** the reviewed script refuses a destination that is not on a filesystem of its own of at most 24576 MiB.
Create, activate and check it with the three commands of "The volume" in `tools/maintenance/bounded-pull.md` (SUDO); go on only after `CHECKED`. This writes 24 GiB to the USB SSD and must leave 50 GiB free there, or it refuses.

These are the only changes to the present backups. Each needs the owner's own approval (statement A of `docs/v2/evidence/cycle-20261230b/backup/APPROVALS.md`), then the owner does it, attended, by day and never around 03:10. Take the commit from the record in `issues.md`. The commands work for any reviewed commit:

```bash
# READ-ONLY, on streamanator, in the reviewed checkout, as the owner of the running file
R=$(readlink -f '<running file of the pull, from your notes>'); C=<commit in the record>; F=tools/maintenance/offhost-pull.sh
ls -l "$R"; sha256sum "$R"                                    # write both down
git show "$C:$F" | diff "$R" -                                # what will change. The running copy may differ from every version here:
                                                              # a line that only it has, and that the record does not explain: stop
```

```bash
# CHANGE OF THE PRESENT BACKUP, same window
[ -e "$R.before" ] || cp -p "$R" "$R.before"; cmp "$R" "$R.before" && git show "$C:$F" > "$R.new" && bash -n "$R.new" &&
  chown --reference="$R.before" "$R.new" && chmod --reference="$R.before" "$R.new" && mv "$R.new" "$R" && echo replaced
stat -c '%U:%G %a' "$R" "$R.before"                           # two equal lines
git show "$C:$F" | sha256sum; sha256sum < "$R"                # two equal sums
<command of the daily job, from your notes>; echo "exit $?"   # one attended run: 0, and its log names no error
```

The next morning a new dump must have arrived, checked as always. Then write into `issues.md`: installed on streamanator on (date). **Way back,** at any time; the item is then open again and step 0 does not pass:

```bash
cp -p "$R.before" "$R.new" && mv "$R.new" "$R"; sha256sum "$R"    # the sum you wrote down first
```

The volume may stay: while it is mounted it bounds the old script as well. The old script does not notice when it is not, so run `check` after every restart, or remove the volume too. To remove it, after the script: `pull-volume.sh rollback` (same section).

**The open items of step 0.** `issues.md`, entry AFLDB-ISSUE-352, must say for *bound the transfer step*: closed, reviewed, the commit, **and installed on streamanator on (date)**; and for *the five low findings of the archive tool* (listed in the decision document, section 1): closed, reviewed, the commit.
On **both** computers, in the checkout that will be installed:

```bash
# READ-ONLY. "right commit", then "included" three times (the first is the comparison of every table). Anything less: stop
[ "$(git rev-parse HEAD)" = '<full commit named in statement B>' ] && [ -z "$(git status --porcelain)" ] && echo right commit
for c in f319610a <commit of the transfer step> 2ddeb9a7; do git merge-base --is-ancestor "$c" HEAD && echo included; done
```

On streamanator also, because the checkout says nothing about the copy that runs. The volume first; its last line must be `CHECKED`:

```bash
bash tools/maintenance/pull-volume.sh check '<directory of the pull>' '<directory of the pull>.img' 24576
```

```bash
# READ-ONLY. Must print "the reviewed file is running". STOP: do the block above first
[ "$(git show <commit of the transfer step>:tools/maintenance/offhost-pull.sh | sha256sum)" = "$(sha256sum < '<running file of the pull>')" ] && echo the reviewed file is running || echo STOP
```

**The key test of step 3.** Make the test message in the Git Bash where the key was made:

```bash
echo works | gpg --armor --trust-model always --encrypt --recipient "AFLDB archive" > test.asc
```

Then in a Git Bash started **as administrator**, once per emergency copy, each time reading the copy from the place where it is kept. The keyring is closed to programs of the daily account:

```bash
export GNUPGHOME=$(mktemp -d)
MSYS_NO_PATHCONV=1 icacls "$(cygpath -w "$GNUPGHOME")" /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F'
gpg --import /path/to/the/STORED/copy/archive-SECRET-key.asc
gpg --decrypt test.asc                                       # asks for the passphrase and says "works"
gpgconf --kill all; rm -r "$GNUPGHOME"; unset GNUPGHOME
```

**The working copy,** for the checks between the quarters (`daily` in [W 6]). In the same administrator window, from one of the emergency copies. The folder is new, on the internal disk, not in a synchronised folder; its path goes **only into your private notes**:

```bash
D='<new folder, written as C:/...>'
mkdir "$D" && MSYS_NO_PATHCONV=1 icacls "$D" /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' &&
cp /path/to/the/STORED/copy/archive-SECRET-key.asc "$D/" &&
MSYS_NO_PATHCONV=1 icacls "$D" /setowner '*S-1-5-32-544' /T        # an owner could give the rights back
MSYS_NO_PATHCONV=1 icacls "$D" /T                                  # folder and file: only SYSTEM and Administrators
```

**Never run so far:** copying the key in and changing the owner, because they need an administrator console; only the refusal was seen. Look at the last output with care: two accounts, nothing else.

Open the test message with it as well: the block above, with this file. Then in an **ordinary** Git Bash of the daily account:

```bash
cat '<that folder>/archive-SECRET-key.asc'; ls '<that folder>'       # neither may succeed; ls says "Permission denied"
```

**Only when all three opened it and the daily account was refused,** back in the first window, remove the key from the ordinary keyring; the public one stays:

```bash
gpgconf --kill all                                           # the agent remembers the passphrase for a while
gpg --batch --yes --delete-secret-keys "$(gpg --list-keys --with-colons "AFLDB archive" | awk -F: '/^fpr/ {print $10; exit}')"
gpg --list-secret-keys "AFLDB archive"                       # must say that there is none
rm -f test.asc archive-SECRET-key.asc
```

## 3. The server

| # | Step | Mark | Go on only if | Way back |
|---|---|---|---|---|
| 4 | Accounts, program, configuration, mail, units: [S 4] up to `systemd-analyze` | OWNER, SUDO | `systemd-analyze` is silent about these units; `sha256sum` of the installed files equals the commit | the rollback block of section 5, because the taker's units came along; then [S 10], commands; then its last block, because no backup exists yet |
| 5 | Prepare both destinations: [S 4], `init` | OWNER, SUDO | two times exit 0 | as 4 |
| 6 | First copies and all tests: [S 5] down to and with the wrong-device test. **From here the recovery key must not be lost** | OWNER, SUDO | the test mail arrived; run, verify and restore-check `ok` on both; the sandbox test showed only `lo:`, and mode `0` for every path that must be hidden; the wrong devices were refused (12) and UNCHANGED | the rollback block of section 5, then [S 10]; the copies may stay |
| 7 | **Production's administration key is replaced: below.** Then **open one whole dump of each destination with the REAL recovery key**, the first destination with the first emergency copy, the second with the second; compare with production's checksum, read as in [W 6], step 1, restore one: [S 7], but with the keyring of step 3 and the restore below. Only this finds a wrong key that was installed together with its own fingerprint: every program check passes with it | OWNER, SUDO | the old key's fingerprint is absent from production's list; both dumps opened to the end, checksums equal, plausible row counts; `decrypt-record` accepted at both. Otherwise steps 3 to 6 again: the copies made so far are worthless | as 6. The replaced key stays replaced |
| 8 | Start the five timers: [S 5]; compare the snapshot | OWNER, SUDO, then AUTO | five timers listed; UNCHANGED, or every difference explained | `systemctl disable --now` of [S 10] |

**Before step 7: production's administration key.** Best done first of all, before step 0: it needs nothing from here. The key test of step 7 and every later check compare with production. As long as a key that can change production works
on streamanator, a bad dump could have a matching checksum, and **none of the times of loss in the decision document holds.** The owner, in the owner's own session, on the workstation:

1. Find out what uses the old key. Run the first block of no. 4 once now and write down the old key's fingerprint from it; do not ask `ssh-keygen` about the file directly, a wrong `.pub` beside it would answer. Make a new one, protected by a passphrase, that never touches streamanator; add it on production; log in with it in a **second** window. Try the old key now, with the second block of no. 4: it must say `Server accepts key`, which shows that the test works.
2. Take the old key out of every file on production that the list below shows. Removing its file from streamanator is not enough: copies may exist, a refused key is worthless everywhere. **Leave its file there until no. 5:** the proof needs it.
3. **Two keys of streamanator stay. Delete neither:** the one of the nightly pull, and the one of the hourly settle check. Without the second nobody hears of a failed settle. List what may log in:

```bash
# READ-ONLY, on production: every key of every account, with its options, without the key itself
sudo bash <<'END'
getent passwd | while IFS=: read -r user _ uid _ _ home _; do
  conf=$(sshd -T -C "user=$user,host=localhost,addr=127.0.0.1" < /dev/null)
  [ -n "$conf" ] || { echo "STOP: the login settings for $user cannot be read"; continue; }
  grep -iE '^(authorizedkeyscommand|trustedusercakeys) ' <<< "$conf" | grep -viE ' none$' | sed "s/^/STOP, keys from elsewhere for $user: /"
  for name in $(sed -n 's/^authorizedkeysfile //Ip' <<< "$conf"); do
    name=${name//%h/$home}; name=${name//%u/$user}; name=${name//%U/$uid}
    case $name in none) continue ;; /*) file=$name ;; *) file=$home/$name ;; esac
    [ -f "$file" ] && grep -vE '^[[:space:]]*(#|$)' "$file" | while IFS= read -r line; do
      printf '%s  %s\n    %s\n    %s\n' "$user" "$file" "$(ssh-keygen -lf - <<< "$line" 2>&1)" "$(sed -E 's/AAAA[A-Za-z0-9+/=]{16,}/(key)/g' <<< "$line")"
    done
  done
done
grep -rin '^[[:space:]]*match' /etc/ssh/sshd_config /etc/ssh/sshd_config.d    # a block for certain addresses could name other files: read it
END
```

   | Line of | Must have | Otherwise |
   |---|---|---|
   | the old key | no line anywhere | take it out |
   | the nightly pull | `restrict` **and** `command="..."` with `rrsync -ro` and one directory | without `-ro` it can write: stop |
   | the hourly settle check | `restrict` **and** `command="..."` with the settle status script, nothing else | stop |
   | any other key with a file on streamanator | no line | treat it like the old key |
   | your new key, and others you know | they never were on streamanator | a line you cannot explain: stop |

   `restrict` alone is not enough: such a key can still run every command. Only `command=` ties it to one.
4. **The proof: compare fingerprints.** List every private key file on streamanator. Of all these fingerprints **only two may also stand in the list of no. 3:** the pull and the settle check. The search covers `/root` and `/home`;
   add every other place where you know or suspect keys. A key in a place nobody thought of is not found: then the list of production is the safeguard, and every line in it must be explained.

```bash
# READ-ONLY, on streamanator. A link, because ssh-keygen would otherwise believe a wrong .pub file beside the key
sudo bash <<'END'
T=$(mktemp -d); trap 'rm -r "$T"' EXIT
find /root /home <other places> -type f -size -64k -exec grep -lsE 'BEGIN [A-Z0-9 ]*PRIVATE KEY' {} + | while IFS= read -r key; do
  ln -sfn "$key" "$T/k"; printf '%s\n    %s\n' "$key" "$(ssh-keygen -lf "$T/k" 2>&1 < /dev/null)"
done
END
```

   "is not a key file": look at it. A text or script that only has these words is harmless; an old format under a passphrase hides its fingerprint: whoever knows the passphrase gets it with `ssh-keygen -yf <key file> | ssh-keygen -lf -`; until then the key counts as unknown: stop.
   An old format that others may read gives the same message, even without a passphrase: make a copy that only root can read (`sudo install -m 0600 <key file> /root/key-copy`), take the fingerprint from it (`sudo ssh-keygen -lf /root/key-copy`), and remove the copy.

   **In addition, try the old key: once before no. 2, once now,** at each account where it was allowed. With `sudo`, because a file that cannot be read looks like a refused key:

```bash
# READ-ONLY, on streamanator. -F /dev/null: no other key of your settings is tried
sudo ssh -v -F /dev/null -o UserKnownHostsFile="$HOME/.ssh/known_hosts" -o BatchMode=yes -o IdentitiesOnly=yes -i <key file> <account>@<production> true 2>&1 < /dev/null |
  grep -oE 'Server accepts key|Permission denied|Host key verification failed' | sort -u
```

   | Answer | Means |
   |---|---|
   | `Server accepts key`, also beside `Permission denied` | the key **is allowed**; the second line only says that it has a passphrase. Right before no. 2, wrong now |
   | only `Permission denied` | refused, **if the same command said `Server accepts key` before no. 2**. Otherwise it proves nothing: a file that cannot be read, an old format under a passphrase, or a wrong `.pub` beside it answers the same |
   | nothing, or `Host key verification failed` | production was not reached: proves nothing |

   The two keys that stay, each at its account, by the same command without `-v` and without the `grep` line, then `echo "exit $?"`:

   | Key | Right answer |
   |---|---|
   | nightly pull | a message of rrsync that the command is not rsync, exit 1. Exit 0 without a word: the key can run commands, stop |
   | hourly settle check | a first line `AFLDB_SETTLE_STATUS ...`; exit 0, or 1 or 2 when it reports a problem of the settle |

5. **Only now** remove the file of the old key from streamanator, and from wherever else you know of a copy.
6. **Look once whether somebody was there before you.** The new key cannot undo what was changed with the old one. Is anything in these lists unknown to you? Then stop: production itself is suspect. Nothing unknown is a good sign, not a proof.

```bash
# READ-ONLY, on production
getent passwd | grep -vE '(nologin|false|sync)$'; getent group sudo adm docker; sudo ls -l /etc/sudoers.d
systemctl list-timers --all --no-pager; systemctl list-unit-files --state=enabled --no-pager
sudo ls -l /etc/cron.d /etc/cron.daily /etc/cron.hourly /var/spool/cron/crontabs; sudo find /etc/systemd/system /usr/local -newermt '<a date you trust>' -type f
```

**Go on only if** of all fingerprints of no. 4 only the two that stay are in the list of no. 3, those two answer as above, the next night's pull has brought a dump, and the settle check has run again. Not possible yet: stop before step 7, without timers and
without a claim about a takeover. **Way back:** add the new key's line, or a line of the two others that was removed by mistake, again in the window that is still open; never the old key.

**The restore of step 7,** on the workstation in Git Bash, beside the decrypted `NAME.dump`. A temporary PostgreSQL 16 of its own, reachable from this computer only; no installed server is needed or touched.
It was run on Linux with a synthetic dump, not yet on Windows:

```bash
PG='<folder of PostgreSQL 16>/bin'
R=$(mktemp -d); export PGPASSWORD=$(head -c 24 /dev/urandom | base64) PGHOST=127.0.0.1 PGPORT=5499 PGUSER=postgres
printf '%s\n' "$PGPASSWORD" > "$R/pw"
"$PG/initdb" -D "$R/data" -U postgres -A scram-sha-256 --pwfile="$R/pw" -E UTF8 --locale=C > /dev/null
"$PG/pg_ctl" -D "$R/data" -o "-p 5499 -c listen_addresses=127.0.0.1 -c unix_socket_directories=" -l "$R/log" -w start
for r in owner app import backup auth; do "$PG/psql" -qc "CREATE ROLE afldb_$r"; done      # a dump holds no roles, only grants to them
"$PG/createdb" -O afldb_owner restored
"$PG/psql" -qd restored -c "CREATE EXTENSION pg_trgm" -c "CREATE EXTENSION unaccent"
"$PG/pg_restore" --dbname=restored --no-owner --no-comments --exit-on-error NAME.dump; echo "restore $?"          # 0
"$PG/psql" -d restored -c "ANALYZE" -c "SELECT relname, reltuples::bigint FROM pg_class WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace ORDER BY 2 DESC LIMIT 15"
"$PG/pg_ctl" -D "$R/data" -m fast -w stop; rm -r "$R"; unset PGPASSWORD PGHOST PGPORT PGUSER; rm NAME.dump          # it holds personal data
```

**You may stop here for days.** The archive then works alone; it does not help if the server is taken over or the house is lost.

## 4. The workstation

| # | Step | Mark | Go on only if | Way back |
|---|---|---|---|---|
| 9 | The fetch account on the server, **still without a key**, and what it can read: [W 3], 1 and 2. Decide about the wall there. Keep the server's fingerprint and key line of [W 2] for step 10 | OWNER, SUDO | the list has no plain dump, environment file, backup or key | [W 9], server block |
| 10 | Account, folders, program, rights, fetch key, pinned server, configuration: [W 4], 1 to 3 | OWNER, ADMIN | three accounts on the key; the fingerprint equals the one read **on the server** in step 9 | [W 9], both blocks, and its last one before a second try |
| 11 | Activate the key on the server: [W 3], 3 | OWNER, SUDO | one line, restricted and read-only, with the key made in step 10; owner root, 644 | delete `authorized_keys` of that account |
| 12 | Prepare, first fetch, test alarm: [W 4], 4; then [W 5], 1 to 3 | OWNER, ADMIN | exit 0; about 30 files or as many as the export has; **you saw the notification**; the daily account is denied everywhere; a wrong server key gives 26 | [W 9]; an empty new folder for the next try |
| 13 | The first decryption check, with an emergency copy: [W 6]. Then the two tasks and the proof that `Watch` warns: [W 4], 5 and 6 | OWNER, ADMIN, then AUTO | the old fingerprint is still absent from production's list (before step 7, no. 3); the check ends with 0 and names the newest file. It proves no file older than production's own 14 days: those stay unproved, unless you wrote down production's checksum in time; the fetch task ends with 0; "2 AFLDB archive tasks looked at"; **you saw the warning of the `Watch` task itself** | [W 9]: remove the tasks |
| 14 | The server watches the workstation: section 5 | OWNER, SUDO, then AUTO | the test mail arrived; the real start names the newest dump | section 5 |

**Until step 13 is done nothing is fetched automatically and nothing watches the workstation.** A copy made by hand in step 12 grows old without a word. Do not stop for long between 12 and 13; step 14 comes directly after it.

## 5. Step 14: the server notices a workstation that no longer copies

The server cannot reach the workstation. It reads its own journal: was a dump of the last four days read to its full size by the fetch account? This proves nothing about what the
workstation did with it, and nothing at all once somebody controls the server. The units came with step 4.

```bash
# SYSTEM CHANGE
sudo install -o root -g root -m 0755 "$SRC/tools/maintenance/archive/afldb-archive-taker.sh" /usr/local/lib/afldb-archive/
sudo systemctl start afldb-archive-taker.service; journalctl -u afldb-archive-taker.service -n 3 --no-pager      # "the newest dump that was taken is ..."
# the mail must arrive: an account that never took anything. Exit 61
sudo systemd-run --quiet --pipe --wait -p User=afldb-archive -p SupplementaryGroups=systemd-journal \
  /usr/local/lib/afldb-archive/afldb-archive-taker.sh /mnt/ssd/afldb-archive/export nobody 4 /usr/local/lib/afldb-archive/alarm-email.sh; echo "exit $?"
sudo systemctl enable --now afldb-archive-taker.timer                      # daily 18:30
```

If the start says that nothing was taken although step 12 worked, look for `internal-sftp` in `journalctl`: `-l INFO` is missing in the key line, or the wall of [W 3] was chosen and logging does not
work inside it. Then do not enable the timer, and write down that this direction is not watched.

```bash
# ROLLBACK (also part of a full rollback, before [S 10])
sudo systemctl disable --now afldb-archive-taker.timer
sudo rm -f /etc/systemd/system/afldb-archive-taker.service /etc/systemd/system/afldb-archive-taker.timer /usr/local/lib/afldb-archive/afldb-archive-taker.sh
sudo systemctl daemon-reload
```

**Full rollback, in this order:** [W 9] workstation, [W 9] server, the block above, [S 10]. Copies are never deleted by it. The present pull goes on.
Production's replaced key stays replaced.

## 6. Seven nights (AUTO; the owner looks once a day, any time after 13:30 with the workstation on)

```bash
# READ-ONLY, on the server
sudo afldb-archive status; echo "status $?"
for u in run verify restore-check; do systemctl show "afldb-archive@$u.service" -p Id -p Result -p ExecMainStatus -p ExecMainExitTimestamp | paste -sd' '; done
sudo cat /mnt/backup/afldb-archive/latest-verified.json /mnt/media/afldb-archive/latest-verified.json; tail -n 1 /mnt/ssd/afldb-archive/export/MANIFEST.sha256
journalctl -u afldb-archive-watch.service -u afldb-archive-taker.service --since -26h --no-pager | grep -E 'health check was|that was taken'
```

```powershell
# READ-ONLY, on the workstation, after loading the commands ([W 4], step 4)
Archive -Mode Status; "status $LASTEXITCODE"
```

**A night passes when every line is true:**

1. Server `status 0`.
2. `run`, `verify` and `restore-check` each show `Result=success`, `ExecMainStatus=0` and **today's** date.
3. Both destinations and the last line of the manifest name **last night's** dump, the same one as the pull.
4. The watch and the taker each found a fresh result within the last day (the taker from the second evening on).
5. Workstation `status 0`, and its newest file is last night's dump.
6. No alarm mail and no alarm notification came. The request "check due" is not an alarm.
7. Nobody started, repaired or changed anything by hand, except the decryption check.

| | What | Count |
|---|---|---|
| **PASS** | all seven lines | +1 |
| **NOT COUNTED** | the workstation was off all day, or the cause lay outside (no internet, no dump from production, power cut) **and the right alarm came as this runbook says**; lines 1 to 4 otherwise true | stays; look again the next day |
| **FAIL** | anything else: a wrong or missing result, an alarm without a cause outside, a missing alarm, a file deleted that the rule keeps, any change to an installed file, unit, task or setting | **back to 0**, after the cause is found and written down |

At most three nights in a row may be NOT COUNTED; then find out why first. During the seven nights these must happen at least once, each on a night that passes:

- [ ] the workstation was off or asleep from before 03:00 until after 08:00, and caught up by itself
- [ ] the workstation was restarted, and nobody signed in for ten minutes: the log shows a fetch
- [ ] a decryption check on the third day or later proved every new file (exit 0)
- [ ] the household backups of the same night succeeded, and the snapshot of [S 5] is UNCHANGED on the first and the last day

**Accepted** when seven are counted, all boxes of [S 5] are ticked, **a whole dump was opened with the real recovery key from both destinations (step 7) and from the workstation (step 13), each time equal to production's checksum,** and the owner has written down the date and the commit. An ordinary restart of the server belongs to [S 5]; do not force one.
Then remove the maintenance hold, if one was set.

## 7. Afterwards: who notices what

| Fails | Noticed by | After |
|---|---|---|
| a copy, a device, a restore; a check stopped at a limit (51); a dump in which a table is empty or missing, or lost more than 2 % of its rows (52) | server, mail | hours, at most one day |
| 2 % or less of a table missing, or values changed | nobody here; older generations are the only help | - |
| the server's health check | a separate small timer on the server, mail | at most 28 hours |
| the whole server, or its mail route | the workstation: no new copy | 3 to 4 days, if it is on |
| the workstation's task, disk or connection | the workstation's event log and notification; the server by mail | a day; 4 to 5 days |
| useless or altered files from the server | **only the decryption check** | 3 to 8 days; every skipped day adds one |
| the notification task on the workstation | the monthly look, [W 6] | up to a month |
| the watch over the workstation (section 5) stopped, or it ended with 2 | the monthly look: `systemctl list-timers afldb-archive-taker.timer; systemctl show afldb-archive-taker.service -p ExecMainStatus -p ExecMainExitTimestamp` | up to a month |
| the server's mail | the quarterly test mail: the second command of section 5 | up to three months |
| both computers off, or the owner away | the next start of either | then |

**Receipts.** Server: `receipts/NAME.json` per dump and destination, written last. Workstation: `receipts`, and `tests` for every file that was opened or proved; `deleted` keeps the receipt of what retention removed.
**Nothing is deleted** that is newer than the last proved file, while any problem is open, above 45 files at once, while a `HOLD` file exists, or that the tool did not write. No tool here can delete a file of the pull or of production.

**Every three days** the check [W 6]. **Every month** a look at the watcher [W 6] and at the taker's timer (table above). **Every three months** a restore of your own [S 7], both emergency copies, a test mail.
