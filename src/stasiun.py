# Rapikan titik stasiun rel di data.json memakai node stasiun OpenStreetMap (© kontributor OpenStreetMap, ODbL):
# titik KRL/KA Bandara/LRT Jabodebek pindah dari ujung peron ke tengah stasiun, LRT Jakarta mendapat titik & lintasan asli,
# Pondok Rajeg (lin Nambo) dan Cikoya (lin Rangkasbitung) ditambahkan karena tidak ada di relasi rute OSM.
# pakai: python -I src/stasiun.py <folder unduhan Overpass> src/data.json
#   o1.json: stasiun light_rail, o2.json: relasi LRT Jakarta (out geom), o3.json: stasiun kereta, wil.json: hasil is_in LRT Jakarta
import json,math,pathlib,sys
F,DATA=pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2])
baca=lambda n:json.load(open(F/n,encoding='utf8'))
D=json.load(open(DATA,encoding='utf8'));P,W=D['places'],D['wil']
assert not any(l['m']=='lrt' and 'g' in l for l in D['lines']),'sudah dijalankan'
hv=lambda a,b:math.hypot((a[0]-b[0])*110600,(a[1]-b[1])*111000*math.cos(math.radians(a[0])))
r5=lambda p:[round(p[0],5),round(p[1],5)]
O={}
for e in baca('o1.json')['elements']+baca('o3.json')['elements']:
    t=e.get('tags',{});c=e.get('center',e)
    if t.get('railway') in('station','halt') and t.get('name'):O.setdefault(t['name'],[]).append(((c['lat'],c['lon']),t.get('network','')))
def wil(*w):
    w=list(w)
    if w not in W:W.append(w)
    return W.index(w)
# 1. titik stasiun yang sudah ada
geser=[]
for i in {i for l in D['lines'] if l['m'] in('krl','bandara','lrtj') for i in l['s']}:
    n=P[i][0].replace('Stasiun LRT Jabodebek ','').replace('Stasiun KRL ','').replace('Stasiun KA ','')
    lj='LRT' in P[i][0]
    c=sorted((hv(P[i][1:3],p),p) for k,v in O.items() if k in(n,'Dukuh Atas Bank Syariah Indonesia' if n=='Dukuh Atas' else n,n.replace('Soekarno-Hatta','Soekarno Hatta')) for p,net in v if ('LRT' in net)==lj)
    if c and c[0][0]<350:P[i][1:3]=r5(c[0][1]);geser.append(c[0][0])
    else:print('tidak dicocokkan',P[i][0],c[:1])
print(len(geser),'titik dirapikan, pergeseran terbesar',round(max(geser)),'m')
# 2. LRT Jakarta
WL=baca('wil.json')
L=lambda n:'Boulevard Utara Summarecon Mall' if n=='Boulevard Utara' else n
for l in [l for l in D['lines'] if l['m']=='lrt']:
    rel=next(e for e in baca('o2.json')['elements'] if e['type']=='relation' and e['tags'].get('network')=='LRT Jakarta' and e['tags']['to']==l['h'])
    seg=[[(q['lat'],q['lon']) for q in m['geometry']] for m in rel['members'] if m['type']=='way' and m['role']=='']
    hal=[(m['lat'],m['lon']) for m in rel['members'] if m['type']=='node']
    if min(hv(seg[0][0],x) for x in(seg[1][0],seg[1][-1]))<min(hv(seg[0][-1],x) for x in(seg[1][0],seg[1][-1])):seg[0].reverse()
    path=seg[0][:]
    for s in seg[1:]:path+=s if hv(path[-1],s[0])<=hv(path[-1],s[-1]) else s[::-1]
    if hv(path[-1],hal[0])<hv(path[0],hal[0]):path.reverse()
    assert len(hal)==len(l['s'])==11 and max(hv(a,b) for a,b in zip(path,path[1:]))<900
    gi=[];k=0
    for h in hal:k=min(range(k,len(path)),key=lambda j:hv(path[j],h));gi.append(k);assert hv(path[k],h)<60,h
    cum=[0]
    for a,b in zip(path,path[1:]):cum.append(cum[-1]+hv(a,b))
    l['d']=[round(cum[i]-cum[gi[0]]) for i in gi];l['t']=[round(l['t'][-1]*x/l['d'][-1]) for x in l['d']]
    l['g']=[r5(p) for p in path[gi[0]:gi[-1]+1]];l['gi']=[i-gi[0] for i in gi]
    for i in l['s']:
        n=L(P[i][0].replace('Stasiun LRT ',''));p=next(p for p,net in O[n] if net=='LRT Jakarta');w=WL[n]
        P[i][1:]=[*r5(p),w['5'],wil('DKI Jakarta','Kota '+w['5'],w['6'],w['7'])]
    print('LRT Jakarta ->',l['h'],l['d'][-1],'m')
# 3. stasiun yang hilang: [nama, wilayah, daerah, tetangga]
for n,reg,w,ttg in[('Pondok Rajeg','Kota Depok',('Jawa Barat','Kota Depok','Cilodong','Jatimulya'),{'Citayam','Cibinong'}),
                   ('Cikoya','Kabupaten Tangerang',('Banten','Kabupaten Tangerang','Solear','Cikasungka'),{'Tigaraksa','Maja'})]:
    p=O[n][0][0];i=len(P);P.append(['Stasiun KRL '+n,*r5(p),reg,wil(*w)]);k=0
    for l in D['lines']:
        if l['m']!='krl':continue
        nm=[P[x][0].replace('Stasiun KRL ','') for x in l['s']]
        for a in range(len(nm)-1):
            if {nm[a],nm[a+1]}!=ttg:continue
            g0,g1=l['gi'][a],l['gi'][a+1];j=min(range(g0+1,g1),key=lambda j:hv(l['g'][j],p));assert hv(l['g'][j],p)<250,(n,hv(l['g'][j],p))
            pj=lambda x,y:sum(hv(l['g'][q],l['g'][q+1]) for q in range(x,y));f=pj(g0,j)/pj(g0,g1)
            l['s'].insert(a+1,i);l['gi'].insert(a+1,j)
            for key in'dt':l[key].insert(a+1,round(l[key][a]+f*(l[key][a+1]-l[key][a])))
            k+=1;break
    assert k==2,(n,k);print('ditambah',n,'di',k,'arah')
json.dump(D,open(DATA,'w',encoding='utf8'),separators=(',',':'),ensure_ascii=False)
