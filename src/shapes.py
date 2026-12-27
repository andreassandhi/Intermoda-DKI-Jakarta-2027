# Tambahkan geometri jalan (GTFS shapes) dan garis batas wilayah ke data.json
# pakai: python3 shapes.py raw.json folder_batas_osm
import json,sys,math,pathlib,bisect
S=pathlib.Path(__file__).parent
D=json.load(open(S/'data.json'));raw=json.load(open(sys.argv[1]));geo=pathlib.Path(sys.argv[2])
def simplify(p,tol):
    if len(p)<3: return p
    keep={0,len(p)-1};st=[(0,len(p)-1)]
    while st:
        a,b=st.pop();(x1,y1),(x2,y2)=p[a],p[b];dx,dy=x2-x1,y2-y1;L=dx*dx+dy*dy;best=0;bi=None
        for i in range(a+1,b):
            x,y=p[i];t=max(0,min(1,((x-x1)*dx+(y-y1)*dy)/L)) if L else 0
            d=math.hypot(x-x1-t*dx,y-y1-t*dy)
            if d>best: best,bi=d,i
        if best>tol: keep.add(bi);st+=[(a,bi),(bi,b)]
    return [p[i] for i in sorted(keep)]
def at(shape,dist,d):
    i=max(1,min(len(dist)-1,bisect.bisect_left(dist,d)));a,b=dist[i-1],dist[i]
    u=0 if b==a else max(0,min(1,(d-a)/(b-a)))
    return [shape[i-1][k]+(shape[i][k]-shape[i-1][k])*u for k in (0,1)]
pats={}
for r,d in raw:
    for p in d['patterns'].values():
        pl=tuple(d['stops'][s]['pl'] for s in p['stops'])
        pats.setdefault((r['short'],pl),p)
miss=0
for L in D['lines']:
    if L['m'] in('mrt','lrt'): continue
    p=pats.get((L['r'],tuple(L['s'])))
    if not p: miss+=1;continue
    sh,sd,st=p['shape'],p['shapeDist'],p['stopDist']
    g=[at(sh,sd,st[0])];gi=[0]
    for a,b in zip(st,st[1:]):
        seg=[at(sh,sd,a)]+[pt for pt,x in zip(sh,sd) if a<x<b]+[at(sh,sd,b)]
        g+=simplify(seg,0.00012)[1:];gi.append(len(g)-1)
    L['g']=[[round(a,5),round(b,5)] for a,b in g];L['gi']=gi
# batas wilayah (© kontributor OpenStreetMap)
ids=json.load(open(geo/'ids.json'));B=[]
for i in ids.values():
    els=json.load(open(geo/f'r{i}.json'))['elements']
    N={e['id']:(e['lat'],e['lon']) for e in els if e['type']=='node'};W={e['id']:e['nodes'] for e in els if e['type']=='way'}
    rel=next(e for e in els if e['type']=='relation' and e['id']==i)
    B+=[m['ref'] for m in rel['members'] if m['type']=='way' and m.get('role') in('outer','inner','')]
    for w in W: pass
ways={}
for i in ids.values():
    els=json.load(open(geo/f'r{i}.json'))['elements']
    N={e['id']:(e['lat'],e['lon']) for e in els if e['type']=='node'}
    for e in els:
        if e['type']=='way' and e['id'] in B: ways[e['id']]=[[round(N[n][0],4),round(N[n][1],4)] for n in e['nodes']]
D['batas']=[simplify(w,0.0008) for w in ways.values()]
json.dump(D,open(S/'data.json','w'),separators=(',',':'),ensure_ascii=False)
print('tanpa shape:',miss,'garis batas:',len(D['batas']))
