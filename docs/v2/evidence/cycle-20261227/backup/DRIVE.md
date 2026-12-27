# External disk: capacity and purchase recommendation (ISSUE-352)

> **Superseded for purchases by [backup-zero](../backup-zero/ARCHITECTURE.md) (27 December 2026): the owner decided to buy nothing and to use existing equipment.** The assessment of requirements and facts below stays valid as a record.

27 December 2026. Prices are list prices read on that day from the pages linked; stock changes. Nobody was contacted and nothing was bought.

## 0. What to buy

**One WD Elements 1 TB portable USB disk (`WDBDTV0010BBK-WESN`), about AUD 139.**

- **1 TB is enough.** The whole archive is 1.4 GB today and under 9 GB in five years by the plan below. Even a tenfold underestimate uses about 11 % of the space.
- **A bigger disk protects nothing more.** What one connected disk lacks is a copy that a compromised server cannot reach. A spare computer or an immutable bucket gives that better than a second disk, once its missing step is built (F1: a history job; E: an upload step)
  ([ARCHITECTURE.md](ARCHITECTURE.md) sections 0 and 3).
- **Buy a second identical-size disk (AUD 278 together) only if you want neither of those.** Among the disk-only choices, two rotated disks are the only one that always keeps a copy unplugged. Read the limits in ARCHITECTURE section 2 first.
- **If F1 is chosen,** M may need a second disk for its longer history, unless it already has one. Do not buy it before that job is designed.
- **Before buying:** this does not open the release gate.

## 1. Capacity

Measured: 30 production dumps from 2 to 27 Dec 2026, newest 30,049,308 B; oldest recorded dump 23,903,094 B (14 Sep). Database when restored: 518 MB (12 Nov). No size from a full playing season
is recorded, so the plan assumes +30 MB per dump every year, about 1.4 times the highest rate measured. Script: [capacity.py](capacity.py); its output:

```text
files kept by 30 daily + 12 weekly + 12 monthly: sum 54; distinct 44 to 48 over the next 5 years
growth: 59,098 B/day since 14 Sep (includes the V2 data work); 991 B/day since 2 Dec (off-season)

archive size = 48 files at the size reached (over-states it: older files are smaller)
scenario                              dump now       now   3 years   5 years
measured, off-season rate                30 MB   1.44 GB   1.50 GB   1.53 GB
measured, highest rate                   30 MB   1.44 GB   4.55 GB   6.62 GB
planning: +30 MB a dump each year        30 MB   1.44 GB   5.76 GB   8.64 GB
stress: planning x 10                   300 MB  14.42 GB  57.62 GB  86.42 GB

restore workspace, 5 years: 6.21 GB (server SSD, not the external disk)
verification workspace on the disk: one incoming copy, 0.18 GB

  disk      usable   less 20 %  plan, 5 y  stress, 5 y  stress + restore on the disk
   1TB   980.00 GB   784.00 GB      1.1 %       11.3 %                        19.2 %
   2TB  1960.00 GB  1568.00 GB      0.6 %        5.6 %                         9.6 %
   4TB  3920.00 GB  3136.00 GB      0.3 %        2.8 %                         4.8 %
   5TB  4900.00 GB  3920.00 GB      0.2 %        2.3 %                         3.8 %
   8TB  7840.00 GB  6272.00 GB      0.1 %        1.4 %                         2.4 %
```

- **No double counting:** 30 + 12 + 12 is 54 places but only 44 to 48 files, because a daily file can also be the weekly and monthly one.
- **Restore space** is on the server's SSD (over 400 GB free), not on the external disk. The last column shows that even keeping it on the disk would fit.
- **If DEV and test databases were archived too** (similar dump size), multiply by three: still under 30 GB in five years.

| Capacity | Verdict |
|---|---|
| **1 TB** | **minimum sensible and recommended.** Smaller disks are hardly sold |
| 2 TB | fine if 1 TB is out of stock; no benefit otherwise |
| 4, 5 TB | no benefit; about twice the price of 1 TB |
| 8 TB | no benefit; needs its own power supply |

## 2. Portable or desktop

| | Portable 2.5", powered by USB | Desktop 3.5", own power supply |
|---|---|---|
| Power | one cable. A USB 3.0 port supplies up to 900 mA; streamanator has free USB 3.0 ports by its controller's count | one more adapter that can fail. No UPS was seen on the host |
| Rotation and storage away | easy | awkward |
| Smallest capacity seen | 1 TB | far larger than needed |
| Speed | 30 MB a night: irrelevant, even at USB 2.0 speed | same |
| Recording | assume SMR: slow for long random writes, harmless for a few files a night | often CMR at 8 TB and above by user reports; not documented by the maker |

**Portable is preferable here.** Use a USB 3.0 port and the supplied cable, no hub.

## 3. Drives

| | Model | Price, 27 Dec | Warranty | Seen at |
|---|---|---|---|---|
| **Preferred** | WD Elements 1 TB USB 3.2 Gen 1, `WDBDTV0010BBK-WESN` | **AUD 139** (list 191) | 3 years | [Centre Com](https://www.centrecom.com.au/western-digital-wd-elements-1tb-usb-3-2-gen-1-2-5-portable-external-hdd): in stock at most Melbourne stores; the page contradicts itself on online sale |
| **Alternative** | WD Elements 2 TB USB-C, `WDBDTV0020BBK-WESN` | AUD 189 | 3 years | [Centre Com](https://www.centrecom.com.au/western-digital-wd-elements-portable-2tb-usb-c-external-hard-drive): in stores |
| Alternative | WD Elements 2 TB, `WDBU6Y0020BBK-WESN` | AUD 175; AUD 189 | not stated; 2 years | [Umart](https://www.umart.com.au/product/western-digital-2tb-usb3-0-external-hard-drive-black-wdbu6y0020bbk-wesn-91505); [PLE](https://ple.com.au/products/668626/wd-elements-usb-30-portable-25-hdd-2tb) (Western Australia only; none in Victoria) |
| For comparison | WD Elements 4 TB | AUD 269; AUD 279 | -; 2 years | [Centre Com](https://www.centrecom.com.au/western-digital-wd-elements-4tb-25-portable-external-hard-drive) (price from its category page); [PLE](https://ple.com.au/products/668627/wd-elements-usb-30-portable-25-hdd-4tb) |
| For comparison | WD My Passport for Mac 5 TB | AUD 312 | - | [Centre Com](https://www.centrecom.com.au/wd-my-passport-for-mac-5tb-usb-32-portable-hard-drive-deep-blue) (price from its category page) |
| For comparison | WD Elements Desktop 8 TB | about AUD 340 to 400 | - | search results only; no page opened, **not verified** |

**If a second disk is bought, a different maker** would avoid one shared fault. The candidates were not confirmed: Toshiba Canvio Basics 1 TB showed about AUD 108 at one shop in a search result (page not opened), and one shop marks an older version as discontinued. Buying the two WD disks at different times or shops is a partial substitute.

**Seagate is not preferred, for one documented reason.** Linux 6.8 disables the SMART pass-through for every Seagate USB disk under the fast USB driver: "All Seagate disk enclosures have broken ATA pass-through support"
([kernel source](https://raw.githubusercontent.com/torvalds/linux/v6.8/drivers/usb/storage/uas-detect.h)). It would still store backups.

| Property | WD Elements portable | Basis |
|---|---|---|
| Linux | standard USB storage; sold formatted NTFS, so it must be reformatted (attended, runbook) | common knowledge; not tested here |
| SMART over USB | expected: smartmontools' database on the host lists all WD USB devices with `-d sat` | database entry read; **this model not tested**. Check on arrival with `smartctl -d sat -i` |
| Recording technology | assume SMR | WD does not state it for this product on the page opened. Search results report WD's 2020 list naming 1 and 2 TB 2.5" WD Blue drives as SMR; the list itself could not be opened |
| Enclosure | user reports of a USB socket built onto the drive's own board, so the drive may not be readable through SATA if the socket breaks | user reports, not documented |
| Spin-down | expected after idle time; the first access then waits some seconds | not verified |
| Unplugging while in use | the filesystem reports errors; the tool must fail and not write elsewhere | tool tests, stream backup-tool |
| Life | no maker figure for shelf life was found; hence the weekly re-read of every file, and never the disk as the only copy | - |

## 4. One large or two small

**If the money is to go into disks, two small.** One 2 TB disk costs AUD 189 and has one failure, one place and one connection. Two 1 TB disks cost AUD 278: one failure is survivable, one copy is offline, and one can be kept away from the house. The offline copy is safe from a compromised server only until the next swap, unless each disk is checked on another computer first. Do not combine them as a RAID or mirror: both would be
connected, and a deletion would reach both.

## 5. Not verified

Scorptec, Officeworks and JB Hi-Fi refused automated reading (HTTP 403 or 429), as did Mwave; Amazon was not tried. Stock at the time of purchase, the exact drive inside, and SMART, idle and power behaviour on streamanator are to be checked on arrival, while the disk can still be returned.
