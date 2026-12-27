# Tambahkan jam operasi & frekuensi ke tiap jalur di data.json (kolom 'j').
# pakai: python src/jadwal.py routes-index.js folder_routes
#   (kedua sumber dari github.com/fikrizki/tije-live-tracker, folder web/)
# j = [[hari, mulai, selesai, jarak], ...]
#   hari   : bit Senin=1 ... Minggu=64, 127 = setiap hari
#   mulai & selesai : detik sejak 00.00, jam berangkat dari halte PERTAMA jalur
#   jarak  : detik antar-kendaraan; 0 = satu keberangkatan tepat pada 'mulai'
import json,sys,pathlib,collections
S=pathlib.Path(__file__).parent;D=json.load(open(S/'data.json',encoding='utf-8'));P=D['places']
obj=lambda f:(lambda t:json.loads(t[t.index('{'):t.rindex('}')+1]))(open(f,encoding='utf-8').read())
I=obj(sys.argv[1]);bit={k:sum(x<<n for n,x in enumerate(v)) for k,v in I['calendar'].items()}
assert [p[0] for p in I['places']]==[p[0] for p in P[:len(I['places'])]],'urutan halte berbeda'
pola=collections.defaultdict(list)
for r in I['routes']:
    d=obj(pathlib.Path(sys.argv[2])/r['file'])
    for p in d['patterns'].values(): pola[r['short'],tuple(d['stops'][x]['pl'] for x in p['stops'])].append(p)

# KERETA: jam dari pemberitaan (Gapeka 1 Des 2026 untuk KRL & KA Bandara). Yang bertanda ~ perkiraan sendiri.
jam=lambda t:int(t[:2])*3600+int(t[3:])*60
KERJA,LIBUR,TIAP=31,96,127
w=lambda h,a,b,mnt:[h,jam(a),jam(b),mnt*60]
MRT=[w(KERJA,'05.00','07.00',10),w(KERJA,'07.00','09.00',5),w(KERJA,'09.00','17.00',10),w(KERJA,'17.00','19.00',5),w(KERJA,'19.00','23.30',10),w(LIBUR,'05.00','23.30',10)]
LRT=[w(TIAP,'05.00','23.30',10)]                                                                  # ~jarak
JBD=lambda akhir:[w(KERJA,'05.00','06.00',12),w(KERJA,'06.00','09.00',8),w(KERJA,'09.00','16.00',12),w(KERJA,'16.00','20.00',8),w(KERJA,'20.00',akhir,12),w(LIBUR,'05.00',akhir,16)]  # ~jarak, dari 430/270 perjalanan per hari
KRL={('B','Stasiun KRL Jakarta Kota'):[w(TIAP,'04.37','22.55',10)],('B','Stasiun KRL Bogor'):[w(TIAP,'04.00','22.55',10)],   # ~akhir
 'nambo':{'Stasiun KRL Jakarta Kota':[w(TIAP,'06.15','21.15',60)],'Stasiun KRL Nambo':[w(TIAP,'04.55','21.55',60)]},        # ~awal dari Kota
 ('C','Stasiun KRL Cikarang'):[w(TIAP,'04.10','21.55',15)],                                                                  # ~akhir
 ('R','Stasiun KRL Rangkasbitung'):[w(TIAP,'03.55','22.25',10)],('R','Stasiun KRL Tanah Abang'):[w(TIAP,'04.48','22.30',10)],# ~akhir
 ('T','Stasiun KRL Tangerang'):[w(TIAP,'04.27','23.15',15)],('T','Stasiun KRL Duri'):[w(TIAP,'05.10','23.30',15)],          # ~akhir
 ('TP','Stasiun KRL Tanjung Priuk'):[w(TIAP,'05.30','22.30',30)],('TP','Stasiun KRL Jakarta Kota'):[w(TIAP,'05.00','22.00',30)]} # ~akhir
satu=lambda *t:[[TIAP,jam(x),jam(x),0] for x in t]
BDR={'Stasiun KRL Bogor':satu('04.52','09.00','20.00'),'Stasiun KA Bandara Soekarno-Hatta':satu('06.57','17.57','19.57')}
BDRM={True:[w(TIAP,'06.00','23.00',30)],False:[w(TIAP,'05.00','21.30',30)]}                        # ~Manggarai <-> bandara, sumber tidak seragam

D['lines']=[L for L in D['lines'] if not(L['m']=='bandara' and 'Manggarai' in L['n'])]
for L in D['lines']:
    a,m=P[L['s'][0]][0],L['m']
    if L['r'] in('10C','JAK.110B'): continue   # jadwalnya dari tambahan.py
    if m=='mrt': L['j']=MRT
    elif m=='lrt': L['j']=LRT
    elif m=='lrtj': L['j']=JBD('22.55' if L['r']=='CB' else '22.50')
    elif m=='krl':
        L['j']=KRL['nambo'][a] if 'Nambo' in L['n'] else KRL[L['r'],a]
        if 'Nambo' in L['n']: L['w']=3600
    elif m=='bandara': L['j']=BDR[a];L['w']=5*3600
    else:
        q=pola[L['r'],tuple(L['s'])];assert q,('jadwal tidak ada',L['r'],L['n'])
        L['j']=[list(x) for x in sorted({(bit[p['service_id']],int(x),int(y),int(h)) for p in q for x,y,h in p['freq']})]
# KA Bandara relasi pendek Manggarai <-> bandara = potongan jalur Bogor
baru=[]
for L in [x for x in D['lines'] if x['m']=='bandara']:
    k=next(i for i,s in enumerate(L['s']) if 'Manggarai' in P[s][0]);turun=P[L['s'][0]][0].endswith('Hatta')
    r=slice(0,k+1) if turun else slice(k,None);g=L['gi'][r]
    baru.append({**L,'n':'KA Bandara: Bandara Soekarno Hatta - Manggarai' if turun else 'KA Bandara: Manggarai - Bandara Soekarno Hatta','h':'Manggarai' if turun else L['h'],'w':1800,
        's':L['s'][r],'t':[x-L['t'][r][0] for x in L['t'][r]],'d':[x-L['d'][r][0] for x in L['d'][r]],'g':L['g'][g[0]:g[-1]+1],'gi':[x-g[0] for x in g],'j':BDRM[turun]})
D['lines']+=baru
assert all(L['j'] for L in D['lines'])
json.dump(D,open(S/'data.json','w',encoding='utf-8'),separators=(',',':'),ensure_ascii=False)
print('jalur berjadwal:',len(D['lines']))
