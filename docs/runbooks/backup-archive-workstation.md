# Workstation copy of the backup archive: installation and operation (AFLDB-ISSUE-352)

**Status: prepared and tested, NOT installed, reviewed twice by an independent agent. The owner has not approved it.** Do not record here, in an issue or in a commit where a key is
kept, how the workstation is secured or connected, or its address. Fill in the `<...>` on paper or in a private file.

## 1. What it does

- Once a day and after each start, `afldb-archive-fetch.ps1` fetches new encrypted dumps from the archive tool's export directory
  (`backup-archive.md`, section 8) and keeps **90 daily, 52 weekly and 60 monthly** ones by its own rule.
- **It does not trust the server.** New names only, one per calendar date, none dated before the newest accepted one or in the future; at most three new
  files per day of absence; complete, matching the manifest and encrypted. A changed file under a known name is an alarm and replaces nothing.
- **It cannot tell a good encrypted file from a useless one.** Only the monthly decryption test can (section 6). So nothing newer than the last file proved
  good is deleted, such files push nothing out, and a week or month keeps its proved file in preference to a later one. No test yet: no deletion at all.
- A file counts when its receipt exists; the receipt is written last. Kept files are read again every week.
- A second task, `Watch`, runs in the owner's session, only reads, and shows a notification when something is wrong. **It works when the server is
  completely dead:** newest copy older than 3 days, or no run for 3 days.

**The two accounts.** The fetch runs in a Windows account of its own that nobody works in, owns the fetch key and may write the archive. The daily account,
and everything that runs in it, may read the files and the status, and write nothing, test records included.

| The separate account protects against | It does not protect against |
|---|---|
| a mistake, a script or any other program in the daily account that deletes, encrypts or changes the copy | anyone who gets administrator rights on that computer, including through the daily account |
| a false test record, which would release old files for deletion | theft, fire or failure of the computer or its disk |
| use of the fetch key by programs in the daily account | bad files from the server: that is the test's job |

It does not change what the release gate requires.

## 2. Check first (READ-ONLY)

In Windows PowerShell on the workstation:

```powershell
# READ-ONLY
$PSVersionTable.PSVersion                                            # 5.1
Get-Item C:\Windows\System32\OpenSSH\sftp.exe                         # the built-in client; the program uses no other
Get-Partition -DriveLetter <letter> | Get-Disk | Select-Object BusType  # NVMe, SATA, SAS, ATA or RAID
Get-Volume -DriveLetter <letter>                                      # NTFS, Fixed, more than 100 GB free
```

On the server:

```bash
# READ-ONLY
ls -l /mnt/ssd/afldb-archive/export | head            # *.dump.gpg, *.sha256, MANIFEST.sha256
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
{ printf 'restrict,command="internal-sftp -R -d /mnt/ssd/afldb-archive/export" '; cat fetch-key.pub; } | sudo tee /var/lib/afldb-fetch/.ssh/authorized_keys
sudo chmod 0644 /var/lib/afldb-fetch/.ssh/authorized_keys
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub       # compare with section 4, step 3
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

One **administrator** Windows PowerShell for all of it. `$Src` is a reviewed checkout.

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
   & C:\Windows\System32\OpenSSH\ssh-keygen.exe -lf "$Program\known_hosts"                                      # the fingerprint of section 3
   notepad "$Program\config.json"
   ```

   **The list must show exactly three accounts: SYSTEM, Administrators, `afldb-fetch`.** Windows OpenSSH refuses the key (exit 27) when any account has rights on it that is
   not SYSTEM, Administrators or *the one running the fetch*. So **every fetch runs as the fetch account, those by hand too**: never start `-Mode Fetch` in a console.
   Now copy `fetch-key.pub` to section 3, change 3. Never fill `known_hosts` with `ssh-keyscan`.
   **The key that decrypts the archive is never needed here and never given to this program, its account or its folders.**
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
   Archive -Mode TestAlarm                   # an error with source AFLDB-Archive in the event log, and a notification
   ```
5. **Tasks**, only after section 5, steps 1 to 4:

   ```powershell
   # SYSTEM CHANGE 5
   foreach ($t in @('fetch', '__FETCH_ACCOUNT__', $Fetch), @('watch', '__OWNER__', $Daily)) {
     $xml = [IO.File]::ReadAllText("$Src\tools\maintenance\archive-workstation\afldb-archive-$($t[0]).task.xml").Replace($t[1], $t[2]).Replace('__PROGRAM_DIR__', $Program)
     Register-ScheduledTask -TaskName "AFLDB archive $($t[0])" -Xml $xml
   }
   Start-ScheduledTask 'AFLDB archive fetch'; Start-Sleep 60
   (Get-ScheduledTaskInfo 'AFLDB archive fetch').LastTaskResult          # 0
   ```

## 5. Acceptance

1. `Archive -Mode Status` prints about 30 files and exits 0 (`$LASTEXITCODE`).
2. **The daily account can change nothing.** In an ordinary PowerShell of the daily account, each line must say *denied*:

   ```powershell
   $Program = '<program folder>'; $Archive = '<archive folder>'; Get-ChildItem $Archive, $Program     # must list both folders
   foreach ($d in 'files', 'receipts', 'tests', 'state') { New-Item "$Archive\$d\try.txt" }; New-Item "$Program\try.txt"; Get-Content "$Program\fetch-key"
   ```
3. Change one character in the middle of the key in `known_hosts`, `ArchiveFetch`: exit 26, nothing fetched; change it back. `destination` on a USB disk: exit 12.
4. Decryption test and restore of one file (section 6).
5. The fetch task itself, not a console, has exit 0 after a restart without signing in. **Its account and rights could not be tested before installation.**
6. Seven days without help. Then switch the network of the workstation off for four days, or set `max_age_days` to 1 for a day: a notification must appear.

## 6. The monthly decryption test (owner)

An alarm (64) comes when no file was newly proved good for 35 days, or when the newest proved file is more than 50 days old. Recording the same file again changes neither. Not on streamanator; with a **stored** copy of the key, so that this copy is proved too.

1. Take the newest file from `files`; an older one now and then in addition. Decrypt it and take both checksums:

   ```bash
   sha256sum NAME.dump.gpg
   gpg --output NAME.dump --decrypt NAME.dump.gpg && sha256sum NAME.dump
   ```
2. **Compare the second with the checksum that production itself gives for that dump** (its `.sha256`), not with one from streamanator. Production keeps a dump
   for 14 days. An altered dump, encrypted correctly, decrypts without an error; only this comparison finds it.
3. Restore it into a throwaway database as in `docs/backup-restore.md` section 2, look at the row counts, drop the database.
4. In an administrator PowerShell on the workstation, after loading the commands (section 4, step 4):

   ```powershell
   Archive -Mode RecordTest -TestedFile NAME.dump.gpg -TestedSha256 <first> -DecryptedSha256 <second> -ProductionSha256 <production's>
   ```

   It refuses when a value does not fit. Without `-ProductionSha256` the test is recorded, but proves nothing: nothing is released for deletion and the
   alarm stays. **The program compares typed values, it does not see the test:** someone with administrator rights can record a test that never took place.
5. **Look at the watcher too: nothing reports that the `Watch` task itself has stopped** (disabled, not signed in, notifications off). `Archive -Mode Status` must exit 0,
   `(Get-ScheduledTaskInfo 'AFLDB archive watch').LastRunTime` must be of the last day, `LastTaskResult` of both
   tasks must be 0, and `Archive -Mode TestAlarm` must show a notification and exit 0: it also fails, and names the task, when one lacks `-Operational`.
6. **Delete the decrypted dump** and remove the private key from where it was imported. The dump holds password hashes and audit history.

## 7. When an alarm arrives

Load the commands (section 4, step 4). `Archive -Mode Status`, then `state\fetch.log`. The exit code is the first of the problems; all are logged.

| Exit | Meaning | Do |
|---|---|---|
| 4 | an alarm could not be delivered | look at the log; then `TestAlarm`. "refused" there means a start without `-Operational`, which the tasks, `Archive` and `ArchiveFetch` pass, or a console with `AFLDB_TEST_RUN`. A task without the switch does nothing and ends with 4 every time: register it again from its file |
| 12 | the destination is not the prepared one (drive, link, marker) | nothing was written; find out what changed |
| 14, 16 | free-space reserve or own size limit | make room or raise the limit; the tool never deletes to make room |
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
| **61** | **the newest copy is older than 3 days** | is the server alive? is the archive tool? |
| 64 | decryption test due, or only old files tested | section 6 |
| 75 | another run is active | - |

**"The task 'AFLDB archive fetch by hand' exists already":** the console was closed, or the computer restarted, during an `ArchiveFetch`. The task has no trigger and
does nothing by itself. When its state is not `Running`, remove it and start again:

```powershell
(Get-ScheduledTask 'AFLDB archive fetch by hand').State
Unregister-ScheduledTask -TaskName 'AFLDB archive fetch by hand' -Confirm:$false
```

**"Windows did not start the task within two minutes":** the right *Log on as a batch job* is missing (section 4, step 2).

**After 32.** Usual cause: a monthly test was late or missed, so more than 45 files expired at once. The number only grows until you act; nothing is lost meanwhile.

1. Compare `keep_daily`, `keep_weekly`, `keep_monthly` in `config.json` with 90, 52, 60. Something else there: put it back, `ArchiveFetch`, done.
2. The alarm and the log give the number and the first and last name. All must be older than the last file proved good (`Archive -Mode Status` names it). If in
   doubt, do nothing, or copy the folder first.
3. `ArchiveFetch -AllowDelete <that number>`. It is good for this one run and for at most that many files. Never deleted, whatever the number: the last file proved
   good, anything newer, and what the 90/52/60 rule keeps.

## 8. Restore from this copy

Production or streamanator are not needed for it. Copy the newest file **proved good** (`tests`), or a newer one and decrypt it, to any computer with `gpg` and
PostgreSQL 16; decrypt as in section 6; then `docs/backup-restore.md`, section 6. Without the private key every file here is useless.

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
sudo userdel afldb-fetch && sudo rm /var/lib/afldb-fetch/.ssh/authorized_keys && sudo rmdir /var/lib/afldb-fetch/.ssh /var/lib/afldb-fetch
```

The archive on the server and the nightly pull are not affected. Delete the archive folder by hand only when another copy has been tested.

## 10. One hash for the release tooling

`afldb-archive-fetch.ps1 -HashForGate <full path>` prints `<sha256>  <name>` of one local file and changes nothing; exit 0, or not 0 and nothing printed.
As a function: `. .\afldb-archive-fetch.ps1` and `Get-AfldbGateHash <path>` (Name, Bytes, Sha256). It is meant for the **plain** dump of a release day,
outside the archive folder; it compares and decides nothing. The hash of a `.dump.gpg` is that of the ciphertext and never equals production's.

## 11. What has not been tested

The separate account (batch logon, rights, the disk query and key access from it), the registered tasks, **a fetch by hand through its one-time task (`ArchiveFetch`)**, giving the key to
Administrators in an elevated console, the check of section 3 and its bind mount, a notification seen by a person, the server account with
`nologin`, a real full disk, a power failure, and months of operation. Tested: `docs/testing.md`, section 13.
