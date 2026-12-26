# Failure scenarios (ISSUE-352)

27 December 2026. By reasoning from [INVENTORY.md](INVENTORY.md) and the design in [ARCHITECTURE.md](ARCHITECTURE.md). **None of these failures was produced on real hardware.** The tool's simulated tests are recorded by stream backup-tool.

Copies: **P** live database and 14 dumps on production. **S** 30 pulled dumps on the data SSD. **U** archive on the USB SSD. **R** archive on the array. **W** workstation copy.
Options: Today = P + S. A = the same, better managed. B = P + S + a plain copy on U or R. C = P + S + archive on U or R. E = P + S + W. F = P + S + U + R + W, and production's administration key removed from streamanator. D adds nothing that survives anything more than A.

Recovery times: a database restore was measured at 7 s on a DEV-class host and is planned at up to 1 hour with stopping, checking and swapping (`docs/backup-restore.md` section 3). Rebuilding production on a new server has never been rehearsed: **half a day to two days is an estimate.**

## 1. What is left, and how much is lost

"none" means no usable copy. Loss is the longest likely gap, for data that cannot be loaded again.

| # | Scenario | Today and A | B and C | E | **F** | Largest loss with F |
|---|---|---|---|---|---|---|
| 1 | Production lost for good | S | S, U or R | S, W | **S, U, R, W** | about 25 h; about 49 h if one pull was missed |
| 2 | Production's account taken over, dumps deleted or falsified there | S: good dumps from before, at least 10 nights | S, a year of history | S, W | **S, U, R, W** | back to the last good dump |
| 3 | Production's dumps deleted by mistake | live database, S | same + U or R | same + W | **all but P's dumps** | none |
| 4 | Database damaged, noticed late | P 14 days, S about 26 days | + a year | + five years | **+ a year, five years on W** | back to the last good dump |
| 5 | streamanator's system SSD fails | P; S intact on its disk | same + archive | same + W | **all** | none |
| 6 | Data SSD fails | P only | P, U or R | P, W | **P, U, R, W** | none |
| 7a | USB SSD fails | not used | P, S | not used | **P, S, R, W** | none |
| 7b | One array disk fails | not used | nothing lost | not used | **all** | none |
| 7c | Two array disks, or its filesystem, fail | not used | P, S | not used | **P, S, U, W** | none |
| 8 | streamanator's mainboard or power supply fails | P; disks readable elsewhere | same | + W | **P, W; the disks elsewhere** | none; no new copies until repaired |
| 9 | `arm` on streamanator taken over | **possibly none:** it reaches P, S | **possibly none** | W | **P, W** | none if P is untouched; **else everything since the last copy proved good** (section 1b) |
| 10 | Root on streamanator taken over | **possibly none** | **possibly none** | W | **P, W** | as 9 |
| 11 | Ransomware on streamanator | P, unless it also uses the key | same | P, W | **P, W** | none |
| 11b | Ransomware on the workstation | P and S, unless it uses the keys or the network access it already has | same | W lost; as Today | **P, S, U, R, with the same condition** | none, or everything online: see section 4 |
| 12 | The backup program deletes wrongly | the other places | the other places | the other places | **at least three layers with separate rules** | none |
| 13 | A copy is damaged | refused or found at the nightly re-hash | found weekly | found by checksum | **repaired from another layer** | none |
| 14 | Transfer interrupted | not counted as a copy; next night | same | same | **same** | none; up to a day older |
| 15 | Internet at home down for long | P; S grows older | same | same | **same** | none, unless production is lost as well: then the length of the outage |
| 16 | Server restarts unexpectedly | a missed 03:10 pull waits a day | archive catches up after start | same | **same** | up to a day older |
| 17 | Power cut | as 16 | as 16, small risk to the file being written | W runs if it is on | **as 16; no power protection was seen** | up to a day older |
| 18 | Theft, fire or electrical damage at home | P | P | P, W if elsewhere | **P** (W only if it is elsewhere) | none, unless production is lost at the same time |

## 1a. Loss and recovery time of the other options

The same as F, except here.

| # | Today and A | B and C | E (without the key change) |
|---|---|---|---|
| 1 | same | same | same |
| 4 | damage must be noticed within about 26 days | within about a year | within five years |
| 6 | history older than 14 days is lost | same as F | same as F |
| 9, 10 | **everything**, if production is attacked too; then a rebuild from public sources, weeks, without the owner's decisions, accounts and audit history | **same as today** | everything since the last copy proved good, and production is more easily lost with it; then half a day to 2 days (estimate) |
| 11 | none, but as 9 if the key is used | same | none, but as 9 if the key is used |
| 13 | a damaged file on S is replaced from P while P still has it (14 days) | same as F | from P or W |
| 16 | up to a day older | same | up to a day older |

## 1b. How much is lost after a takeover of streamanator

This matters only if production is lost as well. The workstation cannot see inside the encrypted files, and a checksum from streamanator proves the transfer, not the content. Anyone can encrypt to the public key.

| What the intruder does | Noticed by | Largest loss |
|---|---|---|
| stops the copies | the age alarm | about 3 days, plus the time until somebody acts |
| **keeps sending files that look right and are useless** | only a decryption test | **everything since the last copy proved good: about 5 weeks with a test each month** (alarm after 35 days), about 100 days with a test each quarter; longer if tests are skipped |
| sends many files, or files with old dates, to push out the good ones | refused: one file per date, no old or future dates, nothing deleted that is newer than the last passed test | as the row above |
| sends bad files only on some days | the test proves only the file that was tested | the other days since the test before; the tested files themselves are always kept |

## 2. What to do, what exists, what improves (option F)

| # | Expected recovery | By hand | Exists today | Added by F | What remains |
|---|---|---|---|---|---|
| 1 | half a day to 2 days (estimate) | new server, restore, DNS | nightly pull, weekly restore test | three more copies | rebuild never rehearsed; production's `.env` needs its own copy |
| 2 | hours to days | find the last good dump, change every key | pull keeps old copies | longer history | how long it stays unnoticed |
| 3 | minutes | none | S | more copies | - |
| 4 | up to 1 h after the cause is known | choose a dump, re-enter later work | 14 and 30 dumps | history to a year and beyond | work after the good dump is lost |
| 5 | half a day: reinstall | reinstall, set up jobs again | copies on another disk | settings in the repository | no pull meanwhile |
| 6 | half a day; production unaffected | move the pull's directory, copy back from the archive | production's dumps | two more devices | no pull meanwhile |
| 7a, 7c | minutes to hours | set up another destination | - | the other device continues, alarm | - |
| 7b | none; days to rebuild | replace a disk (a purchase) | RAID, monthly check | - | a second failure during the rebuild |
| 8 | days: repair or another computer | connect the USB SSD elsewhere | production | portable device, W | no server for DEV either |
| 9, 10 | days (estimate) | shut it off, change every key, reinstall, restore from W | nothing effective | W; key removed from streamanator and replaced | work since the last copy proved good; W must be clean; the recovery key must exist |
| 11 | days | as 10 | no | W | as 10 |
| 12 | minutes | review, hold file | limit of deletions, hold | separate rules in each layer | one shared program for U and R |
| 13 | minutes | none | nightly checksum | weekly re-read, weekly restore, quarantine | encrypted files are only proved by a decryption test: monthly for W, quarterly for U and R |
| 14 | next run | none | verified before it counts | receipt only after re-reading | - |
| 15 | when the line returns | none | alarm after 26 h, **by e-mail, which also needs the line** | workstation warns on screen | long outage and production loss together |
| 16, 17 | next run | none | - | archive jobs catch up; interrupted files are discarded | the 03:10 pull does not catch up; a power cut can damage a disk |
| 18 | production continues; days to replace | everything new | production is elsewhere | - | **no zero-purchase copy at a third place, except the optional detached one** |

## 3. Three kinds of independence

| | Today | F |
|---|---|---|
| **Storage:** separate devices | 2 (production, one SSD) | **5** (production, data SSD, USB SSD, array, workstation) |
| **Administration:** parties that must all be taken over to lose everything | **1** (streamanator reaches production) | 2 if attacked separately (streamanator and production, or streamanator and the workstation); the workstation is trusted, and its compromise is not covered |
| **Location** | 2 (home, production's data centre) | 2, unchanged |

## 4. What cannot be removed with the equipment available

1. **The workstation is a trusted computer for the whole project. Its compromise is not covered by any connected copy.** Only a detached copy (optional, ARCHITECTURE section 6) survives that.
2. **A fire or theft at home together with a loss of production** loses everything online.
3. **An intruder on streamanator can stop new copies, or send bad ones,** until a test or a person notices (section 1b). Such an intruder can also read every new production dump through the pull key, even after the administration key is gone.
4. **streamanator has one power supply and no battery backup was seen.** All its copies share that.
5. **One person** holds every role. Nobody else would notice or recover.
6. If the monitoring e-mail fails, only the workstation's own warning remains.
7. **If every copy of the recovery key is lost, U, R and W are unreadable.** In scenarios 9 and 10 the plain copies are gone too, so the only surviving backup would be lost.
