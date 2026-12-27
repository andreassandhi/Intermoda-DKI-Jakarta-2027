# Tambahkan LRT Jabodebek (stasiun & lintasan © kontributor OpenStreetMap) ke data.json
# pakai: python3 -I lrtjabodebek.py folder_batas_osm data.json
import json,sys,math,pathlib,urllib.request,time
geo,DATA=pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2])
def get(u):
    f=geo/(u.replace('/','_'))
    if f.exists(): return json.load(open(f))
    r=urllib.request.Request('https://api.openstreetmap.org/api/0.6/'+u,headers={'User-Agent':'transit-edu-game/1.0'})
    d=json.load(urllib.request.urlopen(r,timeout=120));json.dump(d,open(f,'w'));time.sleep(1);return d
def hv(a,b):
    return math.hypot((a[0]-b[0])*110600,(a[1]-b[1])*111000*math.cos(math.radians(a[0])))
ids=json.load(open(geo/'ids.json'));polys=[]
for name,i in ids.items():
    els=json.load(open(geo/f'r{i}.json'))['elements']
    N={e['id']:(e['lat'],e['lon']) for e in els if e['type']=='node'};W={e['id']:e['nodes'] for e in els if e['type']=='way'}
    rel=next(e for e in els if e['type']=='relation' and e['id']==i)
    name={'Tangerang':'Kota Tangerang'}.get(name,name)
    polys.append((name,[(N[a],N[b]) for m in rel['members'] if m['type']=='way' for a,b in zip(W[m['ref']],W[m['ref']][1:])]))
def region(lat,lon):
    for name,seg in polys:
        if sum(1 for (a,b),(c,d) in seg if (a>lat)!=(c>lat) and lon<b+(lat-a)/(c-a)*(d-b))%2: return name
    return 'Lainnya'
D=json.load(open(DATA))
assert not any(l['m']=='lrtj' for l in D['lines']),'sudah ditambahkan'
station={}
def place(nm,lat,lon):
    if nm not in station:
        station[nm]=len(D['places']);D['places'].append([f'Stasiun LRT Jabodebek {nm}',round(lat,5),round(lon,5),region(lat,lon)])
    return station[nm]
for rid,code,nama in [(16036440,'CB','Lin Cibubur'),(16036441,'CB','Lin Cibubur'),(16079478,'BK','Lin Bekasi'),(16079479,'BK','Lin Bekasi')]:
    els=get(f'relation/{rid}/full.json')['elements']
    N={e['id']:e for e in els if e['type']=='node'};W={e['id']:e['nodes'] for e in els if e['type']=='way'}
    rel=next(e for e in els if e['type']=='relation' and e['id']==rid)
    stops=[N[m['ref']] for m in rel['members'] if m['type']=='node' and m['role'].startswith('stop')]
    # sambung way lintasan menjadi satu garis
    path=[]
    segs=[[(N[n]['lat'],N[n]['lon']) for n in W[m['ref']]] for m in rel['members'] if m['type']=='way' and m['role']=='']
    for s in segs:
        if not path: path=s[:];continue
        end=min((hv(path[-1],s[0]),0),(hv(path[-1],s[-1]),1),(hv(path[0],s[0]),2),(hv(path[0],s[-1]),3))[1]
        if end>=2: path.reverse()
        path+= s if end in(0,2) else s[::-1]
    first=(stops[0]['lat'],stops[0]['lon'])
    if hv(path[-1],first)<hv(path[0],first): path.reverse()
    gi=[];last=0
    for s in stops:
        last=min(range(last,len(path)),key=lambda i:hv(path[i],(s['lat'],s['lon'])));gi.append(last)
    cum=[0]
    for a,b in zip(path,path[1:]): cum.append(cum[-1]+hv(a,b))
    d=[round(cum[i]-cum[gi[0]]) for i in gi]
    names=[s['tags']['name'].replace('Stasiun ','').replace('LRT ','').replace(' Bank Syariah Indonesia','') for s in stops]
    D['lines'].append({'m':'lrtj','r':code,'n':f'{nama}: {names[0]} - {names[-1]}','h':names[-1],'w':480,
      's':[place(n,s['lat'],s['lon']) for n,s in zip(names,stops)],'t':[round(x/9.2) for x in d],'d':d,
      'g':[[round(a,5),round(b,5)] for a,b in path[gi[0]:gi[-1]+1]],'gi':[i-gi[0] for i in gi]})
    print(code,round(d[-1]/1000,1),'km',names)
json.dump(D,open(DATA,'w'),separators=(',',':'),ensure_ascii=False)
