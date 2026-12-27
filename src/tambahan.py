# Tambahkan Royaltrans, rusun, bus wisata, 10C, dan JAK110B ke data.json. Aman diulang (jalur lama dengan nomor yang sama diganti).
# pakai: python src/tambahan.py routes-index.js folder_routes   (dari github.com/fikrizki/tije-live-tracker, folder web/)
# butuh internet untuk lintasan jalan 10C dan JAK110B (router.project-osrm.org, data OpenStreetMap)
import json,sys,pathlib,math,bisect,urllib.request
S=pathlib.Path(__file__).parent;D=json.load(open(S/'data.json',encoding='utf-8'));P=D['places']
obj=lambda f:(lambda t:json.loads(t[t.index('{'):t.rindex('}')+1]))(open(f,encoding='utf-8').read())
I=obj(sys.argv[1]);bit={k:sum(x<<n for n,x in enumerate(v)) for k,v in I['calendar'].items()}
assert [p[0] for p in I['places']]==[p[0] for p in P[:len(I['places'])]],'urutan halte berbeda'
norm=lambda s:s.upper().replace('.','').replace(' ','')
resmi={norm(r[1]) for r in json.load(open(S/'official.json',encoding='utf-8'))}
CAT={'Royaltrans':'royal','Bus Wisata':'wisata','Rusun':'nonbrt'}   # rusun bertarif sama dengan Non-BRT di GTFS
def simplify(p,tol=0.00012):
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
def at(sh,sd,d):
    i=max(1,min(len(sd)-1,bisect.bisect_left(sd,d)));a,b=sd[i-1],sd[i];u=0 if b==a else max(0,min(1,(d-a)/(b-a)))
    return [sh[i-1][k]+(sh[i][k]-sh[i-1][k])*u for k in (0,1)]
def garis(sh,sd,st):
    g=[at(sh,sd,st[0])];gi=[0]
    for a,b in zip(st,st[1:]):
        g+=simplify([at(sh,sd,a)]+[q for q,x in zip(sh,sd) if a<x<b]+[at(sh,sd,b)])[1:];gi.append(len(g)-1)
    return [[round(a,5),round(b,5)] for a,b in g],gi
baru=[]
for r in I['routes']:
    if r['cat'] not in CAT or norm(r['short']) not in resmi: continue   # S12R, S14R, S31R tidak ada di situs resmi
    d=obj(pathlib.Path(sys.argv[2])/r['file']);pola={}
    for p in d['patterns'].values():
        pl=tuple(d['stops'][s]['pl'] for s in p['stops']);assert None not in pl
        pola.setdefault(pl,[]).append(p)
    for pl,ps in pola.items():
        j=[list(x) for x in sorted({(bit[p['service_id']],int(a),int(b),int(h)) for p in ps for a,b,h in p['freq'] if bit[p['service_id']]})]
        if not j or len(pl)<2: continue
        p=ps[0];g,gi=garis(p['shape'],p['shapeDist'],p['stopDist'])
        baru.append({'m':CAT[r['cat']],'r':r['short'],'n':r['long'],'h':p['headsign'],'w':min(x[3] for x in j),'s':list(pl),'t':p['t'],'d':[round(x) for x in p['stopDist']],'g':g,'gi':gi,'j':j})

# ===== 10C dan JAK110B: belum ada di GTFS. Halte dan jam dari peta rute di transjakarta.co.id =====
meter=lambda a,b:math.hypot((a[0]-b[0])*110574,(a[1]-b[1])*110650)
def tempat(nama,lat,lon):
    dekat=[(meter(p[1:3],(lat,lon)),i) for i,p in enumerate(P) if p[0]==nama]
    if dekat and min(dekat)[0]<900: return min(dekat)[1]   # titik resmi GTFS bila ada
    P.append([nama,lat,lon]);return len(P)-1
def jalur(m,r,n,h,halte,kmh,j,**x):
    s=[tempat(*q) for q in halte];koord=';'.join(f'{P[i][2]},{P[i][1]}' for i in s)
    o=json.load(urllib.request.urlopen(urllib.request.Request(f'https://router.project-osrm.org/route/v1/driving/{koord}?overview=false&steps=true&geometries=geojson&continue_straight=false',headers={'User-Agent':'game-edukasi-rute'}),timeout=60))['routes'][0]
    g=[[P[s[0]][1],P[s[0]][2]]];gi=[0];d=[0]
    for leg in o['legs']:
        t=[[b,a] for st in leg['steps'] for a,b in st['geometry']['coordinates']]
        g+=simplify(t)[1:] or [g[-1]];gi.append(len(g)-1);d.append(d[-1]+round(leg['distance']))
    return {'m':m,'r':r,'n':n,'h':h,'w':j[0][3],'s':s,'t':[round(x/kmh*3.6)+20*k for k,x in enumerate(d)],'d':d,'g':[[round(a,5),round(b,5)] for a,b in g],'gi':gi,'j':j,**x}
JAM5,JAM22=18000,79200
# titik Pelabuhan = Terminal Penumpang di OpenStreetMap; jarak antar-bus 30 menit perkiraan (aslinya mengikuti kedatangan kapal)
A=('Tanjung Priok',-6.10959,106.88214);B=('Pelabuhan Tanjung Priok',-6.10375,106.88182)
for a,b in((A,B),(B,A)): baru.append(jalur('nonbrt','10C','Tanjung Priok - Pelabuhan Tanjung Priok',b[0],[a,b],15,[[127,JAM5,JAM22,1800]],tgl=['2026-12-18','2027-01-06']))
# JAK110B: letak titik yang tidak ada di GTFS dari busway.id; Jln. Cakung Cilincing 1, 2, dan Jln. Inspeksi Kirana (arah pulang) dilewati karena letaknya belum diketahui. Jarak antar-kendaraan perkiraan
RK=('Rusun Komarudin',-6.20878,106.94251);LB=('Jln. Lombok',-6.14106,106.93706)
pergi=[RK,('Simpang Tiga 2',-6.21098,106.93935),('Jln. Inspeksi Pam',-6.180363,106.9427),('Jln. Raya Cakung Cilincing Barat 1',-6.176553,106.94263),('Jln. Raya Cakung Cilincing Barat 2',-6.171729,106.94239),('Jln. Cakung Cilincing Raya 1',-6.16708,106.9417),('Jln. Komplek Meda',-6.16367,106.9411),('Jln. Komplek Bunga Plus Logistik',-6.16003,106.94054),('Jln. PT Malindo',-6.15535,106.94029),('Jln. Underpass Inspeksi Kirana',-6.15225,106.94003),('Jln. Komplek PT Komatsu',-6.14903,106.9368),('Jln. Jawa',-6.14449,106.93244),LB]
pulang=[LB,('Jln. Rorotan Lama',-6.15521,106.94105),('Jln. Komplek Harapan Masa',-6.15933,106.94175),('Jln. Komplek Wira',-6.163,106.94168),('Jln. Green Sedayu Boulevard',-6.1663,106.94464),('SPBU Cakung Cilincing',-6.17051,106.94294),('Jln. Dahlia 10',-6.176465,106.94342),('Jln. Inspeksi Kayu Tinggi',-6.180735,106.94333),('Simpang Pangeran Komarudin 2',-6.18484,106.94326),('Simpang Pangeran Komarudin 3',-6.18578,106.94331),('Gg. Umbang Lingkar Timur',-6.18929,106.94454),('YPI Asyaadah',-6.191129,106.94382),('Jln. Pulau Sangiyang Lingkar Timur',-6.1934,106.94377),('Gg. Damai Lingkar Timur',-6.19493,106.9439),('Jln. Komarudin Timur Lingkar Timur',-6.19623,106.944),('Gg. Barokah Lingkar Timur',-6.19658,106.94403),('Gg. Bhakti Lingkar Timur',-6.19708,106.94408),('Gg. Rukun Lingkar Timur',-6.19864,106.94443),('Gg. Sabar Lingkar Timur',-6.19958,106.94472),('Gg. Sabar 2 Lingkar Timur',-6.19992,106.94488),('Gg. Sejahtera Lingkar Timur',-6.20059,106.9452),('Sentra Timur',-6.20556,106.94787),('Komplek DPR Bumi Sanggraha',-6.20613,106.94833),('Flyover Pulo Gebang 2',-6.21044,106.95062),('Raya Pulo Gebang Akses St. Cakung',-6.21668,106.95301),RK]
for h,hl in(('Putaran Balik Babek TNI',pergi),('Rusun Komarudin',pulang)): baru.append(jalur('mikro','JAK.110B','Rusun Komarudin - Putaran Balik Babek TNI',h,hl,12,[[31,JAM5,JAM22,900]]))
# wilayah titik yang baru dipakai: batas administrasi OpenStreetMap (Overpass); bila gagal, titik terdekat yang wilayahnya sudah diketahui
W=D['wil'];tahu=[p for p in P if len(p)==5];nama3={tuple(W[p[4]][:2]):p[3] for p in tahu if W[p[4]]};perlu=sorted({i for L in baru for i in L['s'] if len(P[i])<5});kira=[]
def batas(ids):
    q='[out:json][timeout:120];'+''.join(f'is_in({P[i][1]},{P[i][2]})->.a;area.a[boundary=administrative][admin_level~"^[4567]$"];out tags;out count;' for i in ids)
    import urllib.parse
    e=json.load(urllib.request.urlopen(urllib.request.Request('https://overpass-api.de/api/interpreter',data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'game-edukasi-rute'}),timeout=150))['elements']
    out=[{}]
    for x in e:
        if x['type']=='count': out.append({})
        else: out[-1][x['tags']['admin_level']]=x['tags']['name']
    return out[:len(ids)]
for k in range(0,len(perlu),40):
    for i,a in zip(perlu[k:k+40],batas(perlu[k:k+40])):
        q=min(tahu,key=lambda p:meter(p[1:3],P[i][1:3]));w=[a.get(x) for x in '4567'];w[0]={'Daerah Khusus Ibukota Jakarta':'DKI Jakarta'}.get(w[0],w[0]);w[1]=w[1] if not w[1] or w[1].startswith('Kabupaten') else next((n[1] for n in nama3 if n[1].removeprefix('Kota ')==w[1].removeprefix('Kota ')),w[1])
        sama=next((n for n,x in enumerate(W) if x[2:]==w[2:]),None) if all(w[2:]) else None
        if sama is not None: P[i][3:]=[next(p[3] for p in tahu if W[p[4]][:2]==W[sama][:2]),sama]
        elif all(w) and tuple(w[:2]) in nama3: W.append(w);P[i][3:]=[nama3[tuple(w[:2])],len(W)-1]
        else: kira.append((P[i][0],w,q[3],round(meter(q[1:3],P[i][1:3]))));P[i][3:]=q[3:]
print('titik diberi wilayah:',len(perlu),'perkiraan titik terdekat:',len(kira),kira[:20])
ganti={(L['m'],L['r']) for L in baru};D['lines']=[L for L in D['lines'] if (L['m'],L['r']) not in ganti]+baru
json.dump(D,open(S/'data.json','w',encoding='utf-8',newline=''),separators=(',',':'),ensure_ascii=False)
print('jalur ditambah:',len(baru),'rute:',len({L['r'] for L in baru}),'tempat:',len(P),'jalur total:',len(D['lines']))
for L in baru: print(L['m'],L['r'],L['h'],len(L['s']),'halte',round(L['d'][-1]/1000,1),'km',round(L['t'][-1]/60),'mnt',L['j'][:2])
