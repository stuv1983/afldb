"""Stream 406 (c24b): one-line-per-design summary of the Windows Firefox probes. usage: ff-summ.py <out dir> <design>..."""
import json
import os
import sys

out = sys.argv[1]
for d in sys.argv[2:]:
    c = json.load(open(os.path.join(out, f'c-{d}.json'), encoding='utf8'))
    groups = [(p, t) for p in c['pages'] for t in p.get('text', [])]
    low = [(p, t) for p, t in groups if t['ratio'] < t['req']]
    exempt = [(p, t) for p, t in low if t['disabled'] or all(s['text'].strip() in '↕↑↓' for s in t['sample'])]
    real = [(p, t) for p, t in low if (p, t) not in exempt]
    print(f"## {d}: {c['engine']} {c['version']}, {len(c['pages'])} pages, {len(groups)} text groups, "
          f"{len(low)} below required = {len(exempt)} disabled or aria-hidden sort glyph + {len(real)} other; errors {len(c['errors'])}")
    for p, t in real:
        print('   ', p['route'], p['theme'], t['cat'], t['ratio'], t['req'], t['sample'][0])
    fields = [f for p in c['pages'] for f in p.get('fields', [])]
    rings = [f for p in c['pages'] for f in p.get('focus', [])]
    edge = [max(f.get('boundaryVsOutside') or 0, f.get('fillVsOutside') or 0) for f in fields if not f['disabled']]
    ring = [f['outline']['vsAdjacent'] if f.get('outline') and f['outline']['width'] else None for f in rings]
    print(f"    fields {len(edge)}, edge or fill below 3:1 {sum(1 for e in edge if e < 3)}, lowest {min(edge) if edge else None}; "
          f"focus rings {len(ring)}, none drawn {sum(1 for r in ring if r is None)}, below 3:1 {sum(1 for r in ring if r is not None and r < 3)}, "
          f"lowest {min((r for r in ring if r is not None), default=None)}")
    for f in rings:
        o = f.get('outline')
        if not o or not o['width'] or (o['vsAdjacent'] or 0) < 3:
            print('        ring', json.dumps(f)[:260])
    for tag, name in (('w', 'consent answered'), ('wn', 'banner unanswered')):
        w = json.load(open(os.path.join(out, f'{tag}-{d}.json'), encoding='utf8'))
        rows = [r for r in w['rows'] if not r['inChrome']]
        tall = lambda r: r['bottom'] - r['top'] > 400
        bad = [r for r in rows if r['covered'] or r['partChrome'] or r['partClip'] or r['centre'] == 'offscreen']
        print(f"    walk, {name}: {len(w['rows'])} steps; not wholly clear {len(bad)}, of which regions taller than half the viewport "
              f"{sum(1 for r in bad if tall(r))}; errors {len(w['errors'])}")
        for r in bad:
            if not tall(r):
                print('       ', r['route'], r['dir'], r['step'], r['tag'], repr(r['text'][:30]), r['top'], r['bottom'], 'vis', r['vis'], r['by'], r['ringBy'], 'clip', r['clip'])
