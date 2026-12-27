#!/usr/bin/env python3
"""Retention and capacity arithmetic for CAPACITY.md (ISSUE-352). No input, no network: python3 capacity.py

Dump sizes and growth are the measurements of ../backup/capacity.py; device sizes and free space were read on
streamanator on 27 Dec 2026, 08:23 AEDT (df), the lowest free space of 95 days from its own metrics store.
"""
import datetime as dt

TODAY = dt.date(2026, 12, 27)
DUMP = 30_049_308                 # newest production dump
SIDECARS = 3 * 4096               # checksum, receipt, marker
RESTORED = 518_000_000            # production database restored (12 Nov)
HIGH, LOW = 59_098, 991           # measured bytes per day per dump: since 14 Sep, since 2 Dec
PLAN = 30_000_000                 # planning growth of one dump per year
GB = 1e9

POLICIES = {                      # daily, weekly, monthly, yearly
    '7 daily': (7, 0, 0, 0),
    '14 daily': (14, 0, 0, 0),
    '30 daily (the pull today)': (30, 0, 0, 0),
    '12 weekly': (0, 12, 0, 0),
    '12 monthly': (0, 0, 12, 0),
    '7 + 4 weekly + 12 monthly': (7, 4, 12, 0),
    '14 + 8 weekly + 12 monthly': (14, 8, 12, 0),
    '30 + 12 weekly + 12 monthly': (30, 12, 12, 0),
    '30 + 12 + 12 + 5 yearly': (30, 12, 12, 5),
    'workstation: 90 + 52 + 60 monthly': (90, 52, 60, 0),
}

def kept(today, daily, weekly, monthly, yearly):
    """Dates kept, one dump a day for ever: the newest day of each period. A file that fills several places counts once."""
    days = [today - dt.timedelta(n) for n in range(366 * 7)]
    def newest(key, count):
        out = {}
        for d in days:
            out.setdefault(key(d), d)
        return set(list(out.values())[:count])
    return (set(days[:daily]) | newest(lambda d: d.isocalendar()[:2], weekly)
            | newest(lambda d: (d.year, d.month), monthly) | newest(lambda d: d.year, yearly))

GROWTH = {'measured, off-season': LOW * 365, 'measured, highest': HIGH * 365, 'plan': PLAN}

def size(per_year, years, factor=1):
    return factor * (DUMP + per_year * years) + SIDECARS

print(f"{'retention':36}{'files':>9}{'oldest':>12}{'now':>9}{'3 y plan':>10}{'5 y plan':>10}{'5 y, x10':>10}")
most = {}
for name, policy in POLICIES.items():
    sets = [kept(TODAY + dt.timedelta(n), *policy) for n in range(0, 365 * 2, 3)]
    counts = [len(s) for s in sets]
    most[name] = max(counts)
    oldest = min((TODAY + dt.timedelta(3 * i) - min(s)).days for i, s in enumerate(sets))
    cells = [max(counts) * size(*a) / GB for a in ((0, 0), (PLAN, 3), (PLAN, 5), (PLAN, 5, 10))]
    spread = f'{min(counts)}-{max(counts)}' if min(counts) != max(counts) else str(max(counts))
    print(f'{name:36}{spread:>9}{oldest:>7} days' + ''.join(f'{c:>6.1f} GB' if i == 0 else f'{c:>7.1f} GB' for i, c in enumerate(cells)))
print('files: distinct files, after the history has filled; oldest: the guaranteed age of the oldest one; size: files x size reached (over-states it)')

name = '30 + 12 + 12 + 5 yearly'
print(f'\n{name}: {most[name]} files by growth rate')
for label, rate in GROWTH.items():
    print(f'  {label:22}' + ''.join(f'{y} y {most[name] * size(rate, y) / GB:5.2f} GB   ' for y in (0, 3, 5)).rstrip())
print(f'new data per day: {DUMP / 1e6:.0f} MB per copy now, {(DUMP + 5 * PLAN) / 1e6:.0f} MB in five years (plan)')
work = 2 * RESTORED
print(f'restore check workspace (database, WAL, sort): {work / GB:.1f} GB now, {work * size(PLAN, 5) / size(0, 0) / GB:.1f} GB in five years (plan)')

# device: total, free now, lowest free in 95 days (GB, decimal), free space AFLDB must leave, cap on AFLDB's own directory
DEVICES = {
    'SATA SSD /mnt/ssd': (1007, 421, 191, 50, 40),
    'USB SSD /mnt/backup': (983, 260, 0, 50, 20),
    'RAID 5 array /mnt/media': (24002, 6731, 4359, 500, 20),
    'system SSD /': (248, 54, 0.23, None, 0),
}
plan5, stress5 = (most[name] * size(PLAN, 5, f) / GB for f in (1, 10))
print(f"\n{'device':28}{'total':>9}{'free':>9}{'lowest':>9}{'floor':>8}{'cap':>7}{'plan 5 y':>10}{'share of free':>15}")
for dev, (total, free, low, floor, cap) in DEVICES.items():
    if floor is None:
        print(f'{dev:28}{total:>6} GB{free:>6} GB{low:>6} GB   never used for backups')
        continue
    print(f'{dev:28}{total:>6} GB{free:>6} GB{low:>6} GB{floor:>5} GB{cap:>4} GB{plan5:>7.1f} GB{100 * plan5 / free:>13.1f} %')
print(f'growth x10 reaches the 20 GB cap at about {20 / stress5 * 100:.0f} % of its five-year size: the tool must then refuse and alarm, never delete history early')
