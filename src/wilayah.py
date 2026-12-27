# Wilayah tiap halte: kecamatan dari batas BPS (@nusawilayah/geo-data, CC BY 3.0 IGO),
# kelurahan = titik pusat kelurahan terdekat di kecamatan itu (geografis, MIT) -> PERKIRAAN.
# pakai: python3 -I wilayah.py <folder geografis/package> <folder geo-data/package> data.json
import json,sys,collections,pathlib
G,N,DATA=(pathlib.Path(a) for a in sys.argv[1:4])
V={}
for pr in json.load(open(G/'data/json/collection.json')):
    if pr['code'] not in('31','32','36'): continue
    for c in pr['cities']:
        for d in c['districts']:
            V[d['code']]=([pr['province'],c['city'],d['district']],d['villages'])
K=[]
for p in('31','32','36'):
    for f in json.load(open(N/f'dist/kecamatan/{p}.geojson'))['features']:
        g=f['geometry'];polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
        rs=[r for q in polys for r in q];xs=[a[0] for r in rs for a in r];ys=[a[1] for r in rs for a in r]
        K.append((f['properties']['kode'],rs,min(xs),max(xs),min(ys),max(ys)))
def inside(lat,lon,rs):
    n=0
    for r in rs:
        for a,b in zip(r,r[1:]+r[:1]):
            if (a[1]>lat)!=(b[1]>lat) and lon<a[0]+(lat-a[1])/(b[1]-a[1])*(b[0]-a[0]): n+=1
    return n%2
dist=lambda v,lat,lon:(v['latitude']-lat)**2+(v['longitude']-lon)**2
allv=[(k,v) for k,(_,vs) in V.items() for v in vs]
D=json.load(open(DATA))
used=sorted({s for l in D['lines'] for s in l['s']})
wil=[];ix={};luar=0
for i in used:
    p=D['places'][i];lat,lon=p[1],p[2]
    kec=next((k for k,rs,a,b,c,d in K if a<=lon<=b and c<=lat<=d and k in V and inside(lat,lon,rs)),None)
    if kec: v=min(V[kec][1],key=lambda v:dist(v,lat,lon))
    else: luar+=1;kec,v=min(allv,key=lambda kv:dist(kv[1],lat,lon))
    key=tuple(V[kec][0])+(v['village'],)
    if key not in ix: ix[key]=len(wil);wil.append([x.replace('Kota Administrasi','Kota').replace('Kabupaten Administrasi','Kabupaten') for x in key])
    del p[4:];p.append(ix[key])
D['wil']=wil
json.dump(D,open(DATA,'w'),separators=(',',':'),ensure_ascii=False)
print('halte',len(used),'kelurahan',len(wil),'di luar batas',luar)
print(collections.Counter((w[0],w[1]) for w in wil))
for n in ['Lebak Bulus','Monumen Nasional','Kedoya','Term. Depok','Stasiun MRT Bundaran HI']:
    i=next(i for i in used if D['places'][i][0]==n);print(n,wil[D['places'][i][4]],'| lama:',D['places'][i][3])
