# Workstation copy of the backup archive: installation and operation (AFLDB-ISSUE-352)

**Status: prepared and tested, NOT installed. The owner has not accepted it.** The order of all steps, over both computers, is in `backup-installation.md`: start there. Do not record here, in an issue or in a commit where a key is
kept, how the workstation is secured or connected, or its address. Fill in the `<...>` on paper or in a private file.

## 1. What it does

- Every four hours while the computer is on, and after each start, `afldb-archive-fetch.ps1` fetches new encrypted dumps from the archive tool's export directory
  (`backup-archive.md`, section 8) and keeps **90 daily, 52 weekly and 60 monthly** ones by its own rule.
- **It does not trust the server.** New names only, one per calendar date, none dated before the newest accepted one or in the future; at most three new
  files per day of absence; complete, matching the manifest and encrypted to the owner's key. A changed file under a known name is an alarm and replaces nothing.
- **It cannot tell a good encrypted file from a useless one.** Only the owner's decryption check can (section 6): asked for every third day, alarm after seven. So nothing newer than the last file proved
  good is deleted, and **only a proved file takes the place of a proved one**: the 90/52/60 rule counts the proved files by themselves, and beside them once more over everything. Unproven files have a size
  limit of their own (`max_unproven_gib`, half of the total); when it is reached nothing more is taken and there is an alarm (16). No test yet: no deletion at all.
- A file counts when its receipt exists; the receipt is written last. All kept files are read again every day.
- A second task, `Watch`, runs in the owner's session, only reads, and shows a notification when something is wrong. **It works when the server is
  completely dead:** newest copy older than 3 days, or no run for 3 days. The other way round, the server mails when this computer took nothing for 4 days
  (`backup-installation.md`, step 14).
- **The computer may be off at night, or for days.** The server makes the backups at night; this is a later copy of them:

| Situation | What happens |
|---|---|
| off, asleep or hibernated at 12:30 | nothing wakes it. Windows starts the missed run once it is on; `Watch` first waits for it, so it does not complain about a copy that is just being made |
| off for some days | up to three files per day of absence are taken at once; beyond ten days, or more files than that, exit 24 and one command (section 7) |
| asleep in the middle of a transfer | the hours do not count as transfer time. If the connection is gone, the part is deleted and the file fetched at the next run |
| no internet, or the server does not answer | quiet; next try after four hours. Alarm when the newest copy is older than 3 days |
| two runs at once | the second ends (75) and touches nothing |
| the disk is nearly full | nothing is taken or deleted; alarm (14, 15 or 16) |
| off for weeks | **nothing here can warn.** The server mails after 4 days, if it is honest and its mail works |

**The two accounts.** The fetch runs in a Windows account of its own that nobody works in, owns the fetch key and may write the archive. The daily account,
and everything that runs in it, may read the files and the status, and write nothing, test records included.

| The separate account protects against | It does not protect against |
|---|---|
| a mistake, a script or any other program in the daily account that deletes, encrypts or changes the copy | anyone who gets administrator rights on that computer, including through the daily account |
| a false test record, which would release old files for deletion | theft, fire or failure of the computer or its disk |
| use of the fetch key by programs in the daily account | bad files from the server: that is the check's job |

It does not change what the release gate requires.

## 2. Check first (READ-ONLY)

In Windows PowerShell on the workstation:

```powershell
# READ-ONLY
$PSVersionTable.PSVersion                                            # 5.1
Get-Item C:\Windows\System32\OpenSSH\sftp.exe                         # the built-in client; the program uses no other
Get-Partition -DriveLetter <letter> | Get-Disk | Select-Object BusType  # NVMe, SATA, SAS, ATA or RAID
Get-Volume -DriveLetter <letter>                                      # NTFS, Fixed, more than 100 GB free
& 'C:\Program Files\Git\usr\bin\gpg.exe' --version                   # 2.4 or later; for the check only
& '<folder of PostgreSQL 16>\bin\pg_restore.exe' --version             # 16.x, for the restore of step 7 (`backup-installation.md`)
```

**PostgreSQL 16 programs missing?** Get them without installing a server or a service: the ZIP archive of the binaries, version 16, for Windows x86-64, which the download page of postgresql.org links to (free). Unpack it into a new folder; its `bin` is
`<folder of PostgreSQL 16>\bin`. Delete the folder after step 7, or keep it for the quarterly restore. Not tried yet with this archive.

On the server:

```bash
# READ-ONLY
ls -l /mnt/ssd/afldb-archive/export | head            # *.dump.gpg, *.sha256, MANIFEST.sha256
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub; cat /etc/ssh/ssh_host_ed25519_key.pub   # fingerprint and line, for section 4, step 3: read here, on the server itself
sudo sshd -T | grep -iE '^(allow|deny)(users|groups)'  # if a list is printed, the new account must be allowed in it: stop and decide
```

Also needed: the owner confirms that nothing on the server can reach the workstation, and that the archive tool has been accepted.

## 3. Install on the server (SYSTEM CHANGES)

An account of its own, never your own login account: **the key may read whatever its account may read** (see "Gap"). The key is activated last.

```bash
# SYSTEM CHANGE 1: the account, still without a key
sudo useradd --system --user-group --no-create-home --home-dir /var/lib/afldb-fetch --shell /usr/sbin/nologin afldb-fetch
sudo install -d -o root -g root -m 0755 /var/lib/afldb-fetch /var/lib/afldb-fetch/.ssh
```

```bash
# READ-ONLY 2: what can the new account read? Prints names only. Do not publish the list
id afldb-fetch                                                         # no group but its own
sudo -u afldb-fetch find / \( -path /proc -o -path /sys -o -path /dev -o -path /usr -o -path /mnt/ssd/afldb-archive/export \) -prune -o -type f -readable \
  \( -iname '*.dump*' -o -iname '*.sql' -o -iname '*.sql.*' -o -iname '*.env' -o -iname '.env*' -o -iname '*.bak' -o -iname '*backup*' -o -iname '*secret*' \
  -o -iname '*passw*' -o -iname '*.pem' -o -iname '*.key' -o -iname 'id_*' -o -iname '*.pgpass' \) -print 2>/dev/null
```

**Stop if the list has a plain dump, an environment file, a backup or a key.** Close that file first, or choose the wall below. The check goes by file name: an empty
list is a good sign, not a proof.

```bash
# SYSTEM CHANGE 3: activate the key. fetch-key.pub is made in section 4, step 3, and copied here
{ printf 'restrict,command="internal-sftp -R -l INFO -d /mnt/ssd/afldb-archive/export" '; cat fetch-key.pub; } | sudo tee /var/lib/afldb-fetch/.ssh/authorized_keys
sudo chmod 0644 /var/lib/afldb-fetch/.ssh/authorized_keys
# READ-ONLY: one line; it starts with restrict,command="internal-sftp -R; its key is that of fetch-key.pub; root 644
sudo cat /var/lib/afldb-fetch/.ssh/authorized_keys; sudo stat -c '%U %a' /var/lib/afldb-fetch/.ssh/authorized_keys
```

- Read only (`-R`), no command, no forwarding, no terminal. The account cannot change its own key file.
- **Gap:** `-d` is the start directory, not a wall. Whoever has this key can also read every other file that all local accounts can read, now and in future.
- **The wall is possible, but changes the server's configuration, so the owner decides.** `ChrootDirectory` needs directories that belong to root. A read-only bind mount
  gives them, whoever owns the original disk. Not tested here:

  ```bash
  # SYSTEM CHANGE, only if chosen: mount point, one line in /etc/fstab, one block at the END of /etc/ssh/sshd_config
  sudo install -d -o root -g root -m 0755 /srv/afldb-fetch /srv/afldb-fetch/export
  #   fstab:        /mnt/ssd/afldb-archive/export  /srv/afldb-fetch/export  none  bind,ro,nofail  0  0
  #   sshd_config:  Match User afldb-fetch
  #                   ChrootDirectory /srv/afldb-fetch
  #                   ForceCommand internal-sftp -R -d /export
  # then: sudo mount /srv/afldb-fetch/export; findmnt /srv/afldb-fetch/export (ro); sudo sshd -t; reload sshd with a second session open
  ```

  `remote_dir` is then `/export`. Afterwards `ls /etc` with this key must fail. If the mount is missing one day, the fetch finds no manifest and alarms (22).

## 4. Install on the workstation (SYSTEM CHANGES)

One **administrator** Windows PowerShell for all of it. `$Src` is a reviewed checkout. **In a new console** load the commands as in step 4 and set `$Src` and `$Daily` again: the file does not know them.
A second try after a stop in the middle: first section 9 and its last lines, because the account and the two folders must be new.

```powershell
# SYSTEM CHANGE 1: account, folders, program. $Program and $Archive are on an internal disk, not in a synchronised folder
$Src = '<checkout>'; $Program = '<program folder>'; $Archive = '<archive folder>'; $Daily = "$env:COMPUTERNAME\<daily account>"
$Fetch = "$env:COMPUTERNAME\afldb-fetch"
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)      # nobody needs this password
New-LocalUser -Name afldb-fetch -Password (ConvertTo-SecureString ([Convert]::ToBase64String($b)) -AsPlainText -Force) -PasswordNeverExpires -UserMayNotChangePassword
New-Item -ItemType Directory $Program, $Archive                                                     # both must be new
icacls $Program /inheritance:r /grant:r 'SYSTEM:(OI)(CI)F' 'Administrators:(OI)(CI)F' "${Fetch}:(OI)(CI)RX" "${Daily}:(OI)(CI)RX"
icacls $Archive /inheritance:r /grant:r 'SYSTEM:(OI)(CI)F' 'Administrators:(OI)(CI)F' "${Fetch}:(OI)(CI)M" "${Daily}:(OI)(CI)RX"
Copy-Item "$Src\tools\maintenance\archive-workstation\*.ps1" $Program
Copy-Item "$Src\tools\maintenance\archive-workstation\config.example.json" "$Program\config.json"
New-EventLog -LogName Application -Source AFLDB-Archive
```

2. **Rights of the account:** `secpol.msc`, Local Policies, User Rights Assignment: add `afldb-fetch` to *Log on as a batch job* and to *Deny log on
   locally*. It belongs to no group, and not to Administrators.
3. **Keys and the pinned server.** `ssh-keygen` gives the account that runs it rights on the key. The block replaces the whole list and the owner:

   ```powershell
   # SYSTEM CHANGE 3
   & C:\Windows\System32\OpenSSH\ssh-keygen.exe -t ed25519 -N '""' -C afldb-fetch -f "$Program\fetch-key"
   # key rights: begin
   $system = New-Object Security.Principal.SecurityIdentifier 'S-1-5-18'; $admins = New-Object Security.Principal.SecurityIdentifier 'S-1-5-32-544'
   $acl = New-Object Security.AccessControl.FileSecurity
   $acl.SetAccessRuleProtection($true, $false); $acl.SetOwner($admins)
   foreach ($x in @($system, 'FullControl'), @($admins, 'FullControl'), @((New-Object Security.Principal.NTAccount $Fetch), 'Read')) {
     $acl.AddAccessRule((New-Object Security.AccessControl.FileSystemAccessRule($x[0], $x[1], 'Allow')))
   }
   [IO.File]::SetAccessControl("$Program\fetch-key", $acl)
   (Get-Acl "$Program\fetch-key").Access | ForEach-Object { "$($_.IdentityReference) $($_.FileSystemRights)" }
   # key rights: end
   (Get-Acl "$Program\fetch-key").Owner                                                                         # Administrators
   Set-Content -Encoding ascii "$Program\known_hosts" '<server address> <the line of ssh_host_ed25519_key.pub, read on the server itself>'
   & C:\Windows\System32\OpenSSH\ssh-keygen.exe -lf "$Program\known_hosts"                                      # the fingerprint of section 2
   notepad "$Program\config.json"
   ```

   **The list must show exactly three accounts: SYSTEM, Administrators, `afldb-fetch`.** Windows OpenSSH refuses the key (exit 27) when any account has rights on it that is
   not SYSTEM, Administrators or *the one running the fetch*. So **every fetch runs as the fetch account, those by hand too**: never start `-Mode Fetch` in a console.
   Now copy `fetch-key.pub` to section 3, change 3. Never fill `known_hosts` with `ssh-keyscan`.
   `encryption_key_id` is the id of the encryption **subkey**, not of the key: `gpg --list-keys --with-colons "AFLDB archive" | awk -F: '$1=="sub" {print $5}'`.
   **The private key that opens the archive is never put into this folder or the configuration, and never given to the fetch account.** Only the check asks for it.
4. **Prepare, first fetch, close `tests`.** The file below defines `$Program`, `$Archive`, `Archive` (everything but a fetch) and `ArchiveFetch` (one fetch as the fetch
   account, by a task that is removed again; it prints the end of the log and the exit code). Load it in every later administrator console too:

   ```powershell
   # SYSTEM CHANGE 4
   Set-ExecutionPolicy -Scope Process RemoteSigned
   . '<program folder>\afldb-archive-attended.ps1'
   Archive -Mode Initialize                  # refuses a folder that is not empty
   icacls "$Archive\tests" /inheritance:r /grant:r 'SYSTEM:(OI)(CI)F' 'Administrators:(OI)(CI)F' "${Fetch}:(OI)(CI)RX" "${Daily}:(OI)(CI)RX"
   ArchiveFetch                              # normally 24, "BURST: 30 new files": look at the list on the server, then
   ArchiveFetch -AcceptNew 30                # 0
   Archive -Mode TestAlarm                   # an error with source AFLDB-Archive in the event log, and a notification. The warning about missing tasks is right here
   ```
5. **Tasks**, only after section 5, steps 1 to 4:

   ```powershell
   # SYSTEM CHANGE 5
   $Src = '<checkout>'; $Daily = "$env:COMPUTERNAME\<daily account>"       # empty in a new console
   foreach ($t in @('fetch', '__FETCH_ACCOUNT__', $Fetch), @('watch', '__OWNER__', $Daily)) {
     $xml = [IO.File]::ReadAllText("$Src\tools\maintenance\archive-workstation\afldb-archive-$($t[0]).task.xml").Replace($t[1], $t[2]).Replace('__PROGRAM_DIR__', $Program)
     Register-ScheduledTask -TaskName "AFLDB archive $($t[0])" -Xml $xml
   }
   Start-ScheduledTask 'AFLDB archive fetch'; Start-Sleep 60
   (Get-ScheduledTaskInfo 'AFLDB archive fetch').LastTaskResult          # 0
   Archive -Mode TestAlarm                   # exit 0 and "2 AFLDB archive tasks looked at"
   ```
6. **Prove that the `Watch` task itself warns.** `TestAlarm` runs in this console; only this shows that the task, in the owner's session, reaches the owner. A file that is not from the tool is a real problem for it:

   ```powershell
   # SYSTEM CHANGE 6: one empty file, removed again
   New-Item "$Archive\files\alarm-test.txt" | Out-Null
   Start-ScheduledTask 'AFLDB archive watch'; do { Start-Sleep 5 } while ((Get-ScheduledTask 'AFLDB archive watch').State -eq 'Running')
   (Get-ScheduledTaskInfo 'AFLDB archive watch').LastTaskResult          # 31, and YOU SAW a notification that names alarm-test.txt
   Remove-Item "$Archive\files\alarm-test.txt"
   Start-ScheduledTask 'AFLDB archive watch'; do { Start-Sleep 5 } while ((Get-ScheduledTask 'AFLDB archive watch').State -eq 'Running')
   (Get-ScheduledTaskInfo 'AFLDB archive watch').LastTaskResult          # 0
   ```

   No notification: stop. Look at the notification settings of Windows and at who is signed in; do not go on without it.

## 5. Acceptance

1. `Archive -Mode Status` prints about 30 files and exits 0 (`$LASTEXITCODE`).
2. **The daily account can change nothing.** In an ordinary PowerShell of the daily account, each line must say *denied*:

   ```powershell
   $Program = '<program folder>'; $Archive = '<archive folder>'; Get-ChildItem $Archive, $Program     # must list both folders
   foreach ($d in 'files', 'receipts', 'tests', 'state') { New-Item "$Archive\$d\try.txt" }; New-Item "$Program\try.txt"; Get-Content "$Program\fetch-key"
   ```
3. Change one character in the middle of the key in `known_hosts`, `ArchiveFetch`: exit 26, nothing fetched; change it back. `destination` on a USB disk: exit 12.
4. The first decryption check, and a restore of one file (section 6).
5. The fetch task itself, not a console, has exit 0 after a restart without signing in. **Its account and rights could not be tested before installation.**
6. Section 4, step 6: the task's own warning was seen. Then the seven nights of `backup-installation.md`.

## 6. The decryption check (owner)

**When:** a notification asks on the third day after the last check, by the calendar. When more than seven days have passed it is an alarm (64), every day until it is done: on the eighth day after a check in the afternoon or evening. Any other day is as good:
one check opens **every** file that came since the last one. A few minutes, most of them for step 1.

1. Show production's own checksums of the last 14 days. **Connect from this workstation directly to production, in your own window. Never through streamanator, never from its copies or its export:** a line that
   passed through it proves nothing. The files are readable for their owner only.

   ```bash
   # READ-ONLY, on production, by the owner. Until Phase 3 of the production change, as the account that makes the backups:
   cat /home/arm/backups/afldb-scheduled/*.dump.sha256
   # From Phase 3 on the dumps are published in another directory, closed to ordinary accounts:
   sudo sh -c 'cat /var/lib/afldb-backup/published/*.dump.sha256'
   ```

   In the days after Phase 3 one check may need the lines of both. No line for the newest file here: stop and find out why (66).
   **This anchor holds only if nobody on streamanator can change production.** While production's administration key works there, its data could be changed before the dump is made; the checksum
   would then match a bad dump. That is why the key is replaced before the first comparison (`backup-installation.md`, "Before step 7").
2. In an **administrator** PowerShell, after loading the commands (section 4, step 4):

   ```powershell
   Archive -Mode Check
   ```

   It asks for the copy of the recovery key (`daily` for the working copy, or `first` and `second` for the two emergency copies), its file, the lines of step 1, then the passphrase.
   Use each emergency copy at least every 100 days (alarm 65).
3. **Exit 0 and "the newest file proved good is ..." with yesterday's or today's date.** Anything else: below.

What it does: the key goes into a temporary keyring that only administrators can read, still under its passphrase, and is removed at the end. First the key must open something the program just
encrypted, so a wrong key or passphrase stops it (2) before any file is blamed. Then each file is opened, and its content only hashed: **the dump is never written to a
disk**. A file is *proved good* when its content has production's checksum. Without the lines of step 1 files are recorded as opened, but prove nothing, and the check ends with 66.
It ends with 0 only when the newest file, and every file of the days for which you gave lines, is proved. **Files older than the oldest line you gave do not change that:** the last lines then say how many stay unproved, and no later check opens them.
Are they younger than 14 days, lines were missing in step 1: record them with `RecordTest` (below), for which the log has both checksums of the file.

**Do not leave it waiting at a question:** as long as it is open no fetch can run (75, quiet), and only the alarm after three days would tell. A file that filled an **older** gap by hand (`-AcceptNew`) is older than the last
proved one, so no check opens it: decrypt it elsewhere and record it with `RecordTest`, or count it as unproven.

What it does not do: restore. The newest dump is restored every day on the server, and one every week on production; older ones are only read again; **every three months restore one yourself**
from a file opened with the first or second copy (`backup-archive.md` section 7), on a computer that is neither, and record it there with `decrypt-record`.
The record is the word of whoever is administrator here: such a person can also write a false one.

**When the check says 50.** The log names the files and the reason. Your data are safe up to the last file proved good, and nothing will be deleted.

1. **Do not delete anything here. Do not log in from the server to anywhere.** Look at production: is it healthy, and are its own dumps there?
2. *your key does not open it*: the server may have been given another key, or be damaged. *NOT the dump that production has*, *an old backup under a new name*: somebody or
   something changed the data after production made it. Treat the server as taken over until you know better.
3. Take a copy of production's newest dump to this computer without using the server.
4. The alarm ends with the next check that finds nothing wrong. Files older than the last proved one are not opened again; the bad ones stay here as evidence.

**A leftover keyring.** If the console is closed during a check, a folder `afldb-check-...` stays in the temporary folder. The key in it has its passphrase, but delete the folder by hand.

**Look at the watcher too, each month: nothing here reports that the `Watch` task has stopped** (disabled, not signed in, notifications off). `(Get-ScheduledTaskInfo 'AFLDB archive watch').LastRunTime`
must be of the last day the computer was on, `LastTaskResult` of both tasks must be 0, and `Archive -Mode TestAlarm` must show a notification and exit 0: it also fails, and names the task,
when one lacks `-Operational`. A missing task is named, and once a decryption check was recorded it is a failure too (4); use the administrator console, others may not see both.

**A file decrypted elsewhere** can be recorded with `Archive -Mode RecordTest -TestedFile NAME.dump.gpg -TestedSha256 <of the encrypted file> -DecryptedSha256 <of the dump>
-ProductionSha256 <production's>`. It compares typed values and does not see the test.

## 7. When an alarm arrives

Load the commands (section 4, step 4). `Archive -Mode Status`, then `state\fetch.log`. The exit code is the first of the problems; all are logged.

| Exit | Meaning | Do |
|---|---|---|
| 4 | an alarm could not be delivered | look at the log; then `TestAlarm`. "refused" there means a start without `-Operational`, which the tasks, `Archive` and `ArchiveFetch` pass, or a console with `AFLDB_TEST_RUN`. A task without the switch does nothing and ends with 4 every time: register it again from its file |
| 12 | the destination is not the prepared one (drive, link, marker) | nothing was written; find out what changed |
| 14, 16 | free-space reserve or own size limit | make room or raise the limit; the tool never deletes to make room. `max_unproven_gib`: do the check (section 6). **Good files older than production's 14 days count here too, and no check can prove them:** record one with `RecordTest` if you have production's checksum for it, for example from your notes; otherwise raise the number. If useless files fill it: copy them elsewhere as evidence, then raise the number |
| 15 | this disk is full or gave an error | make room; check the disk |
| 20 | no connection. Alone it gives no alarm; 61 follows after 3 days | - |
| 22 | a file or the manifest is missing, incomplete, unreadable or wrong, over a good connection | usually gone the next day; otherwise look at the export directory |
| **23** | **a known file has other content on the server** | **do not delete anything.** One innocent cause: the export was rebuilt from the other archive, which has other ciphertext for the same dumps (`backup-archive.md`, section 8). If nobody did that, treat the server as suspect |
| 24 | more new files than allowed; none taken | expected after a long absence: check the list, `ArchiveFetch -AcceptNew N` |
| 25, 28 | an unencrypted dump; a second file for a date, or a date before the newest or in the future | look at the server. A second file is reported once. To fill a gap, for example after a 22: `ArchiveFetch -AcceptNew N` |
| **26** | **the server does not have the pinned key** | reinstalled? Otherwise do not connect |
| 27 | the key was refused | the message "bad permissions": the rights of section 4, step 3, or a fetch not run as the fetch account. Otherwise: `user`, the key on the server |
| 30 | a kept file or receipt is damaged; it is in `quarantine` | check the disk. The file is fetched again if the server still has it. Then delete the damaged file in `quarantine` by hand and leave its `.json`: it remembers the name and hash |
| 31 | something in the folder is not from this tool | move it away; nothing is deleted until then |
| 32 | more than 45 deletions wanted, or a file `HOLD` exists. New files are still taken | **see below**. `HOLD` stops all deletion |
| 60 | the last run had a problem, or none ran for 3 days | log; Task Scheduler |
| **61** | **the newest copy is older than 3 days, or dated in the future** | is the server alive? is the archive tool? A date in the future: was this computer's clock wrong? Correct it; move the file and its receipt out of the folder by hand |
| **50** | **the last check found files that are useless although they arrived correctly** | **section 6, "When the check says 50"** |
| 40 | a file is encrypted to another key; refused | the server's key file was changed: compare its fingerprint. If you did not change it, treat the server as suspect |
| 64 | no check proved a new file for 7 days, or only old ones | section 6 |
| **66** | **the check opened the newest file, or one of the days you gave lines for, but production has no line with its name** | were all lines pasted? Look on production whether the dump exists. If not, treat the server as suspect: a renamed or invented dump |
| 65 | the first or second stored copy of the recovery key was not used for 100 days | use that copy in the next check |
| 75 | another run is active | - |

**"The task 'AFLDB archive fetch by hand' exists already":** the console was closed, or the computer restarted, during an `ArchiveFetch`. The task has no trigger and
does nothing by itself. When its state is not `Running`, remove it and start again:

```powershell
(Get-ScheduledTask 'AFLDB archive fetch by hand').State
Unregister-ScheduledTask -TaskName 'AFLDB archive fetch by hand' -Confirm:$false
```

**"Windows did not start the task within two minutes":** the right *Log on as a batch job* is missing (section 4, step 2).

**After 32.** Usual cause: no check for more than six weeks, so more than 45 files expired at once. The number only grows until you act; nothing is lost meanwhile.

1. Compare `keep_daily`, `keep_weekly`, `keep_monthly` in `config.json` with 90, 52, 60. Something else there: put it back, `ArchiveFetch`, done.
2. The alarm and the log give the number and the first and last name. All must be older than the last file proved good (`Archive -Mode Status` names it). If in
   doubt, do nothing, or copy the folder first.
3. `ArchiveFetch -AllowDelete <that number>`. It is good for this one run and for at most that many files. Never deleted, whatever the number: the last file proved
   good, anything newer, and what the 90/52/60 rule keeps, of the proved files and of all.

## 8. Restore from this copy

Production or streamanator are not needed for it. Copy the newest file **proved good** (`tests`), or a newer one and decrypt it, to any computer with `gpg` and
PostgreSQL 16; `gpg --output NAME.dump --decrypt NAME.dump.gpg`; then `docs/backup-restore.md`, section 6. Without the private key every file here is useless.

New Windows or another computer: copy the whole archive folder first, then sections 4 and 5 with a new fetch key, without `Initialize`; `-Mode Verify`
reads every file. Remove the old key's line on the server.

## 9. Roll back

```powershell
# SYSTEM CHANGE (administrator). The files stay
$Program = '<program folder>'
Get-ScheduledTask 'AFLDB archive *' | Unregister-ScheduledTask -Confirm:$false            # fetch, watch, and 'fetch by hand' if one was left behind
Remove-Item "$Program\fetch-key", "$Program\fetch-key.pub"; Remove-LocalUser afldb-fetch; Remove-EventLog -Source AFLDB-Archive
```

```bash
# SYSTEM CHANGE on the server
sudo userdel afldb-fetch; sudo rm -f /var/lib/afldb-fetch/.ssh/authorized_keys; sudo rmdir /var/lib/afldb-fetch/.ssh /var/lib/afldb-fetch    # also when no key was activated yet
```

The archive on the server and the nightly pull are not affected. Delete the archive folder by hand only when another copy has been tested.

**Before a second try of the installation** the account and both folders must be gone. Only when nothing was fetched yet:

```powershell
Get-ChildItem '<archive folder>\files'                                # must print nothing; otherwise rename the folder instead
Remove-Item -Recurse '<archive folder>', '<program folder>'
```

## 10. One hash for the release tooling

`afldb-archive-fetch.ps1 -HashForGate <full path>` prints `<sha256>  <name>` of one local file and changes nothing; exit 0, or not 0 and nothing printed.
As a function: `. .\afldb-archive-fetch.ps1` and `Get-AfldbGateHash <path>` (Name, Bytes, Sha256). It is meant for the **plain** dump of a release day,
outside the archive folder; it compares and decides nothing. The hash of a `.dump.gpg` is that of the ciphertext and never equals production's.

## 11. What has not been tested

The separate account (batch logon, rights, the disk query and key access from it), the registered tasks, **a fetch by hand through its one-time task (`ArchiveFetch`)**, giving the key to
Administrators in an elevated console, the check of section 3 and its bind mount, a notification seen by a person, **a check in an elevated console and the rights of its temporary keyring there**, Windows making up a missed run after sleep, the server account with
`nologin`, a real full disk, a power failure, and months of operation. Tested: `docs/testing.md`, section 13.
