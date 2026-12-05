#!/usr/bin/env python3
"""AFLDB-ISSUE-357 DEV trial seed: a serving server/app tree shaped like Next 16.3.1's persisted ISR entries.

Each page entry is the 7 files a persisted 404/308 writes (caddy357 raw/persist-direct-open.tsv): <name>.html, .meta, .rsc,
and <name>.segments/{_full,_index,_tree}.segment.rsc plus <name>.segments/<prefix>/$d$<param>/__PAGE__.segment.rsc,
about 50 KB apparent / 76 KiB on disk. Page metas are compact JSON; sitemap route metas are pretty-printed
(JSON.stringify(meta, null, 2), "status": 404) beside a .xml.body. Usage: seed.py <server/app dir>
"""
import json, os, sys, time

app = sys.argv[1]
now = time.time()
aged = now - 2 * 3600  # past the 30-minute gate
SIZES = {'html': 21000, 'rsc': 14000, '_full': 13500, '_index': 800, '_tree': 500, 'page': 300}
BLOB = {k: (b'x' * v) for k, v in SIZES.items()}
PARAM = {'players': 'slug', 'clubs': 'slug', 'venues': 'slug', 'honour-teams': 'slug', 'awards': 'slug',
         'matches': 'id', 'seasons': 'year', 'brownlow': 'year'}
made = {'entries': 0, 'files': 0}


def wr(path, data, t):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o644)
    os.write(fd, data)
    os.close(fd)
    os.utime(path, (t, t))
    made['files'] += 1


def page(prefix, name, status, t):
    d = os.path.join(app, prefix)
    base = os.path.join(d, name)
    p = PARAM[prefix]
    meta = {'headers': {'x-nextjs-stale-time': '300', 'x-nextjs-prerender': '1',
                        'x-next-cache-tags': f'_N_T_/layout,_N_T_/{prefix}/layout,_N_T_/{prefix}/[{p}]/page,_N_T_/{prefix}/{name}'}}
    if status is not None:
        meta['status'] = status
    meta['segmentPaths'] = ['/_tree', '/_full', '/_index', f'/{prefix}/$d${p}/__PAGE__']
    seg = base + '.segments'
    os.makedirs(os.path.join(seg, prefix, f'$d${p}'), exist_ok=True)
    wr(base + '.html', BLOB['html'], t)
    wr(base + '.rsc', BLOB['rsc'], t)
    for s in ('_full', '_index', '_tree'):
        wr(os.path.join(seg, s + '.segment.rsc'), BLOB[s], t)
    wr(os.path.join(seg, prefix, f'$d${p}', '__PAGE__.segment.rsc'), BLOB['page'], t)
    wr(base + '.meta', json.dumps(meta, separators=(',', ':')).encode(), t)  # .meta last, as Next does
    made['entries'] += 1


def route(name, status, t):
    base = os.path.join(app, 'sitemap', name)
    wr(base + '.body', b'<?xml version="1.0"?><urlset/>', t)
    wr(base + '.meta', json.dumps({'headers': {'content-type': 'application/xml'}, 'status': status}, indent=2).encode(), t)
    made['entries'] += 1


for prefix in ('players', 'clubs', 'venues', 'honour-teams', 'matches', 'seasons', 'brownlow', 'sitemap', 'awards'):
    os.makedirs(os.path.join(app, prefix), exist_ok=True)

# ELIGIBLE: 138,000 aged 404/308 entries
plan = [('players', 95000, 404, 'probe-{}-{}'), ('players', 10000, 308, 'wrong-slug-{}-{}'), ('clubs', 10000, 404, 'probeclub{}{}'),
        ('venues', 10000, 404, 'probevenue{}{}'), ('honour-teams', 8000, 404, 'probeteam{}{}'), ('matches', 2000, 404, '9{}{}'),
        ('seasons', 1500, 404, '2{}{}'), ('brownlow', 500, 404, '3{}{}')]
eligible = 0
for prefix, n, status, fmt in plan:
    for i in range(n):
        page(prefix, fmt.format(i, 900000 + i) if '-' in fmt else fmt.format('', 100000 + i), status, aged)
    eligible += n
for i in range(1000):
    route(f'{2000 + i}.xml', 404, aged)
eligible += 1000

# SURVIVORS: must all remain after --delete
surv = 0
for i in range(5000): page('players', f'real-player-{i}-{10000 + i}', None, aged); surv += 1   # prebuilt 200s
for i in range(100): page('clubs', f'real-club-{i}', None, aged); surv += 1
for i in range(130): page('seasons', str(1897 + i), None, aged); surv += 1
for i in range(2000): page('players', f'young-{i}-{800000 + i}', 404, now); surv += 1       # younger than 30 min
for i in range(500): page('awards', f'probeaward{i}', 404, aged); surv += 1                  # unmanaged prefix
for i in range(20): route(f'{i}.xml', 200, aged); surv += 1                                  # valid route, "status": 200
for i in range(10): page('players', f'status4040-{i}-{i + 1}', 4040, aged); surv += 1
print(json.dumps({'eligible_seeded': eligible, 'survivors_seeded': surv, **made, 'seconds': round(time.time() - now, 1)}))
