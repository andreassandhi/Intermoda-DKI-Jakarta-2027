import re,json,html,collections
t=open('off/rute.html').read()
rows=[]
for cap,cat in re.findall(r'data-caption="([^"]+)"\s+data-fancybox="([^"]*)"',t):
    a,_,b=html.unescape(cap).partition('|')
    rows.append([cat.strip(),a.strip(),' '.join(b.split())])
json.dump(rows,open('official.json','w'))
print(len(rows),collections.Counter(r[0] for r in rows))
raw=json.load(open('raw.json'));n=lambda s:s.upper().replace('.','').replace(' ','')
g={n(r['short']):r['long'] for r,_ in raw}
for r in rows:
    if r[1] in('1','3F','8','9','13','13B','L13E','14','JAK.01','JAK.02'): print(r,'| GTFS:',g.get(n(r[1])))
