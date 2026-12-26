# Capacity and retention with existing storage (ISSUE-352)

27 December 2026. Device sizes: [INVENTORY.md](INVENTORY.md). Script: [capacity.py](capacity.py).

## 1. Answer

- **Space is not a limit.** The recommended history needs about 1.6 GB once filled and 9.4 GB in five years, on devices with 260 GB or more free.
- **Recommended on streamanator: 30 daily, 12 weekly, 12 monthly, 5 yearly** (47 to 52 files, because one file can fill several places), on two devices besides today's 30 files. A shorter rule (14 + 8 + 12) would recover almost as well and save under a gigabyte: not worth a second rule.
- **Recommended on the workstation: 90 daily, 52 weekly, 60 monthly.** It is the only copy streamanator cannot change, so it should reach furthest back. The monthly files alone give five years. It reaches 33 GB in five years by the plan, plus up to about 6 GB for files not yet covered by a decryption test, because those are never deleted ([ARCHITECTURE.md](ARCHITECTURE.md) section 4).

## 2. Measured

| | |
|---|---|
| Newest compressed dump | 30,049,308 B (27 Dec) |
| Database when restored | 518 MB (12 Nov) |
| Growth of one dump | 59,098 B a day since 14 Sep; 991 B a day since 2 Dec. No full playing season is on record |
| Planning figure | +30 MB per dump every year, about 1.4 times the highest measured rate |
| Today's off-host directory | 30 files, 918 MB |

## 3. Arithmetic

```text
retention                               files      oldest      now  3 y plan  5 y plan  5 y, x10
7 daily                                     7      6 days   0.2 GB    0.8 GB    1.3 GB   12.6 GB
14 daily                                   14     13 days   0.4 GB    1.7 GB    2.5 GB   25.2 GB
30 daily (the pull today)                  30     29 days   0.9 GB    3.6 GB    5.4 GB   54.0 GB
12 weekly                                  12     71 days   0.4 GB    1.4 GB    2.2 GB   21.6 GB
12 monthly                                 12    304 days   0.4 GB    1.4 GB    2.2 GB   21.6 GB
7 + 4 weekly + 12 monthly               19-21    304 days   0.6 GB    2.5 GB    3.8 GB   37.8 GB
14 + 8 weekly + 12 monthly              28-31    304 days   0.9 GB    3.7 GB    5.6 GB   55.8 GB
30 + 12 weekly + 12 monthly             44-48    304 days   1.4 GB    5.8 GB    8.6 GB   86.4 GB
30 + 12 + 12 + 5 yearly                 47-52   1098 days   1.6 GB    6.2 GB    9.4 GB   93.6 GB
workstation: 90 + 52 + 60 monthly     182-185   1765 days   5.6 GB   22.2 GB   33.3 GB  333.1 GB
files: distinct files, after the history has filled; oldest: the guaranteed age of the oldest one; size: files x size reached (over-states it)

30 + 12 + 12 + 5 yearly: 52 files by growth rate
  measured, off-season  0 y  1.56 GB   3 y  1.62 GB   5 y  1.66 GB
  measured, highest     0 y  1.56 GB   3 y  4.93 GB   5 y  7.17 GB
  plan                  0 y  1.56 GB   3 y  6.24 GB   5 y  9.36 GB
new data per day: 30 MB per copy now, 180 MB in five years (plan)
restore check workspace (database, WAL, sort): 1.0 GB now, 6.2 GB in five years (plan)

device                          total     free   lowest   floor    cap  plan 5 y  share of free
SATA SSD /mnt/ssd             1007 GB   421 GB   191 GB   50 GB  40 GB    9.4 GB          2.2 %
USB SSD /mnt/backup            983 GB   260 GB     0 GB   50 GB  20 GB    9.4 GB          3.6 %
RAID 5 array /mnt/media      24002 GB  6731 GB  4359 GB  500 GB  20 GB    9.4 GB          0.1 %
system SSD /                   248 GB    54 GB  0.23 GB   never used for backups
growth x10 reaches the 20 GB cap at about 21 % of its five-year size: the tool must then refuse and alarm, never delete history early
```

## 4. Limits, so that AFLDB never takes space from anything else

| Device | Free space AFLDB must leave | Most that the archive directory may hold | Why |
|---|---|---|---|
| Data SSD `/mnt/ssd` | 50 GB | 40 GB (pull and restore-check workspace) | shared with DEV and downloads |
| USB SSD `/mnt/backup` | 50 GB | 20 GB | household backups fill it; AFLDB must never take the last space. On this rule the copy would have paused on 7 of the last 95 days |
| Array `/mnt/media` | 500 GB | 20 GB | media has priority |
| System SSD `/` | never used | 0 | a full system disk stops the server; it had 0.23 GB left on 30 October |

- **The free-space rule is checked before each copy, for the whole file plus the floor.** Below it the tool refuses, writes nothing, deletes nothing and alarms. The other device still gets its copy.
- **Unexpected growth:** a dump more than twice the size of the last one should raise a warning and still be kept. Reaching 80 % of the directory limit should warn. The limit is raised by a person, never by deleting history early.
- The restore check needs about 1 GB on the data SSD now, 6 GB in five years.
- Quotas in the filesystem would be stronger, but need a remount of household storage ([INVENTORY.md](INVENTORY.md) section 4).

The tool being adapted by stream backup-tool has a setting for both limits per device (`reserve_gib`, `max_total_gib`; 1 GiB = 1.07 GB) and refuses a dump above 300 MiB. That work is not yet reviewed. The two warnings are requests to that stream.
