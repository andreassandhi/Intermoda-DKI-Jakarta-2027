import json,re,sys,pathlib,math
W=pathlib.Path(sys.argv[1])/'web'
def js(p,start): t=p.read_text(); return t[t.index(start):].rstrip().rstrip(';').rstrip(')') 
idx=json.loads(js(W/'routes-index.js','{'))
routes=[]
for r in idx['routes']:
    t=(W/'routes'/r['file']).read_text()
    d=json.loads(t[t.index(',',t.index('('))+1:t.rstrip().rindex(')')])
    routes.append((r,d))
json.dump(routes,open('raw.json','w'))
print(len(routes), list(idx.keys()))
from collections import Counter
print(Counter(r['cat'] for r,_ in routes))
for r,d in routes[:2]:
    for k,p in list(d['patterns'].items())[:6]: print(k,p['direction_id'],p['service_id'],len(p['stops']),p['freq'][:3],p['length'],p['label'])
