#!/usr/bin/env python3
"""Storage arithmetic for DRIVE.md (ISSUE-352). No input, no network: python3 capacity.py

Measured inputs (names, sizes and dates only):
  production dumps, cycle-20261223/351/D-R2-ASSESSMENT.md section 2, and the off-host copy directory read 27 Dec 2026.
"""
import datetime as dt
from fractions import Fraction

FIRST = (dt.date(2026, 9, 14), 23_903_094)     # oldest recorded production dump
DEC2 = (dt.date(2026, 12, 2), 30_024_523)      # oldest copy held on 27 Dec
NOW = (dt.date(2026, 12, 27), 30_049_308)      # newest copy held on 27 Dec
EXPANDED = 518_000_000                         # production database, 12 Nov 2026 (docs/backup-restore.md section 3)
SIDECAR = 4096 * 3                             # checksum, receipt, marker: one block each
RESERVE = Fraction(1, 5)                       # keep 20 % of the disk free
USABLE = Fraction(98, 100)                     # filesystem metadata; mkfs with -m 0

def rate(a, b):
    return (b[1] - a[1]) / (b[0] - a[0]).days

def kept(today, daily=30, weekly=12, monthly=12):
    """Dates kept with one dump a day: newest day of each of the last 12 ISO weeks and months; each file counted once."""
    days = [today - dt.timedelta(n) for n in range(500)]
    def newest(key, count):
        out = {}
        for d in days:                          # newest first
            out.setdefault(key(d), d)
        return set(list(out.values())[:count])
    return set(days[:daily]) | newest(lambda d: d.isocalendar()[:2], weekly) | newest(lambda d: (d.year, d.month), monthly)

def gb(n):
    return f'{float(n) / 1e9:.2f} GB'

counts = [len(kept(NOW[0] + dt.timedelta(n))) for n in range(365 * 5)]
FILES = max(counts)
print(f'files kept by 30 daily + 12 weekly + 12 monthly: sum 54; distinct {min(counts)} to {FILES} over the next 5 years')

high, low = rate(FIRST, NOW), rate(DEC2, NOW)
print(f'growth: {high:,.0f} B/day since 14 Sep (includes the V2 data work); {low:,.0f} B/day since 2 Dec (off-season)')

scenarios = {
    'measured, off-season rate': lambda y: NOW[1] + low * 365 * y,
    'measured, highest rate': lambda y: NOW[1] + high * 365 * y,
    'planning: +30 MB a dump each year': lambda y: NOW[1] + 30e6 * y,
    'stress: planning x 10': lambda y: 10 * (NOW[1] + 30e6 * y),
}
print(f'\narchive size = {FILES} files at the size reached (over-states it: older files are smaller)')
print(f"{'scenario':36}{'dump now':>10}{'now':>10}{'3 years':>10}{'5 years':>10}")
for name, size in scenarios.items():
    total = [gb(FILES * (size(y) + SIDECAR)) for y in (0, 3, 5)]
    print(f'{name:36}{size(0) / 1e6:>7.0f} MB{total[0]:>10}{total[1]:>10}{total[2]:>10}')

plan5 = scenarios['planning: +30 MB a dump each year'](5)
stress5 = scenarios['stress: planning x 10'](5)
grow = plan5 / NOW[1]
work = 2 * EXPANDED * grow                      # restored database + WAL and sort space
print(f'\nrestore workspace, 5 years: {gb(work)} (server SSD, not the external disk)')
print(f'verification workspace on the disk: one incoming copy, {gb(plan5)}')

print(f"\n{'disk':>6}{'usable':>12}{'less 20 %':>12}{'plan, 5 y':>11}{'stress, 5 y':>13}{'stress + restore on the disk':>30}")
for tb in (1, 2, 4, 5, 8):
    usable = tb * 10**12 * USABLE
    room = usable * (1 - RESERVE)
    plan = (FILES + 1) * plan5
    stress = (FILES + 1) * stress5
    pct = lambda n: f'{100 * n / float(room):.1f} %'
    print(f"{tb:>4}TB{gb(usable):>12}{gb(room):>12}{pct(plan):>11}{pct(stress):>13}{pct(stress + 10 * work):>30}")
