"""Stream 406 (c24b), J2: lowest ring contrast per control kind from ring-sides.cjs JSON files. lowest over each control kind. usage: ring-summ.py <json>..."""
import collections
import json
import sys

for f in sys.argv[1:]:
    d = json.load(open(f, encoding='utf8'))
    g = collections.OrderedDict()
    for r in d['rows']:
        if 'sides' in r:
            g.setdefault((r['theme'], r['name'], r['state'], 'forced' if r['forced'] else ''), []).append(r)
    print(f"## {d['engine']} {d['version']} {d['platform']}; widths {sorted({r['width'] for r in d['rows']})}")
    for k, rs in g.items():
        low = {m: min((r['sides'][s][m], s, r['width'], r['text']) for r in rs for s in r['sides'] if r['sides'][s][m] is not None) for m in ('under', 'outside', 'inside')}
        undrawn = [(r['width'], s, r['sides'][s]['drawn']) for r in rs for s in r['sides'] if r['sides'][s]['drawn'] < r['sides'][s]['points']]
        print(' ', ' '.join(k), f"n={len(rs)}", {m: v for m, v in low.items()}, 'max text pixels under ring', max(r['textPixelsUnderRing'] for r in rs), 'sides not fully drawn', undrawn[:4], 'rings', sorted({r['ring'] for r in rs}))
