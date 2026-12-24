"""Stream 406 (c24b): visible strip of each focused region over 400 px tall, between the bars. usage (in the output directory): strip.py <design>..."""
import json,sys
B={'classic':(55,53,201),'footy-record':(0,0,209),'stats-desk':(0,56,201),'club-archive':(0,0,201)}
for d in sys.argv[1:]:
    top,tab,ban=B[d]; o=[]
    for f,b in ((f'w-{d}.json',0),(f'wn-{d}.json',ban)):
        for r in json.load(open(f))['rows']:
            if not r['inChrome'] and r['bottom']-r['top']>400:
                o.append((round(min(r['bottom'],800-tab-b)-max(r['top'],top)),'banner' if b else 'answered',r['route'],r['dir'],r['step'],r['top'],r['bottom']))
    o.sort(); print(d,len(o),o[:4])
