# Tambahkan KRL Commuter Line (stasiun & lintasan © kontributor OpenStreetMap) ke data.json
# pakai: python3 -I krl.py folder_batas_osm data.json
import sys,pathlib
base=(pathlib.Path(__file__).parent/'lrtjabodebek.py').read_text()
exec(base[:base.index("D=json.load(open(DATA))")])   # get(), hv(), region()
D=json.load(open(DATA))
assert not any(l['m']=='krl' for l in D['lines']),'sudah ditambahkan'
station={}
def place(nm,lat,lon):
    if nm not in station:
        station[nm]=len(D['places']);D['places'].append([f'Stasiun KRL {nm}',round(lat,5),round(lon,5),region(lat,lon)])
    return station[nm]
LIN=[(16877210,'B','Lin Bogor',600),(16877212,'B','Lin Bogor',600),(16877211,'B','Lin Bogor (Nambo)',1800),(16877213,'B','Lin Bogor (Nambo)',1800),
 (2922163,'C','Lin Cikarang',900),(15094545,'C','Lin Cikarang',900),(2922215,'R','Lin Rangkasbitung',600),(15094546,'R','Lin Rangkasbitung',600),
 (2922235,'T','Lin Tangerang',900),(17193463,'T','Lin Tangerang',900),(2922237,'TP','Lin Tanjung Priok',1800),(17193008,'TP','Lin Tanjung Priok',1800)]
for rid,code,nama,w in LIN:
    els=get(f'relation/{rid}/full.json')['elements']
    N={e['id']:e for e in els if e['type']=='node'};W={e['id']:e['nodes'] for e in els if e['type']=='way'}
    rel=next(e for e in els if e['type']=='relation' and e['id']==rid)
    stops=[N[m['ref']] for m in rel['members'] if m['type']=='node' and m['role'].startswith('stop')]
    segs=[[(N[n]['lat'],N[n]['lon']) for n in W[m['ref']]] for m in rel['members'] if m['type']=='way' and m['role']=='']
    if len(segs)>1 and min(hv(segs[0][0],segs[1][0]),hv(segs[0][0],segs[1][-1]))<min(hv(segs[0][-1],segs[1][0]),hv(segs[0][-1],segs[1][-1])): segs[0]=segs[0][::-1]
    path=segs[0][:]
    for s in segs[1:]:
        path+=s if hv(path[-1],s[0])<=hv(path[-1],s[-1]) else s[::-1]
    pt=lambda s:(s['lat'],s['lon'])
    if hv(path[-1],pt(stops[0]))<hv(path[0],pt(stops[0])) and hv(path[0],path[-1])>500: path.reverse()
    gi=[];last=0;far=0
    for s in stops:
        # titik terdekat PERTAMA di depan posisi terakhir (penting untuk jalur melingkar)
        i=next((i for i in range(last,len(path)) if hv(path[i],pt(s))<150),None)
        if i is None: far+=1;i=min(range(last,len(path)),key=lambda j:hv(path[j],pt(s)))
        while i+1<len(path) and hv(path[i+1],pt(s))<hv(path[i],pt(s)): i+=1
        gi.append(i);last=i
    cum=[0]
    for a,b in zip(path,path[1:]): cum.append(cum[-1]+hv(a,b))
    d=[round(cum[i]-cum[gi[0]]) for i in gi]
    names=[s.get('tags',{}).get('name','?').replace('Stasiun ','') for s in stops]
    assert '?' not in names,(rid,'halte tanpa nama')
    g=path[gi[0]:gi[-1]+1]
    D['lines'].append({'m':'krl','r':code,'n':f'{nama}: {names[0]} - {names[-1]}' if names[0]!=names[-1] else f'{nama} (melingkar) dari {names[0]}','h':names[-1],'w':w,
      's':[place(n,*pt(s)) for n,s in zip(names,stops)],'t':[round(x/9.7) for x in d],'d':d,
      'g':[[round(a,5),round(b,5)] for a,b in g],'gi':[i-gi[0] for i in gi]})
    print(code,round(d[-1]/1000,1),'km',len(names),'stasiun',names[0],'->',names[-1],'| jauh:',far,'| lompatan maks',round(max(hv(a,b) for a,b in zip(g,g[1:]))),'m')
print('stasiun unik',len(station),sorted(station))
json.dump(D,open(DATA,'w'),separators=(',',':'),ensure_ascii=False)
