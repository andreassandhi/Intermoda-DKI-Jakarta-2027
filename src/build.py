import json,math
from collections import Counter
routes=json.load(open('raw.json'))
idx_t=open('/home/user/fikrizki/tije-live-tracker/web/routes-index.js').read()
places_src=json.loads(idx_t[idx_t.index('{'):idx_t.rstrip().rstrip(';').rindex('}')+1])['places']
CAT={'BRT':'brt','Angkutan Umum Integrasi':'nonbrt','Transjabodetabek':'tjd','Mikrotrans':'mikro'}
LABEL={'brt':'TransJakarta BRT','nonbrt':'TransJakarta Non-BRT','tjd':'Transjabodetabek','mikro':'Mikrotrans','mrt':'MRT Jakarta','lrt':'LRT Jakarta'}
places=[[p[0],round(p[1],5),round(p[2],5)] for p in places_src]
lines=[];full=[]
for r,d in routes:
    pats=[d['patterns'][k] for k in d['order']]
    mode=CAT.get(r['cat'])
    # daftar lengkap: semua varian
    for p in pats:
        full.append((r['cat'],r['short'],r['long'],p['label'],p['direction_id'],p['service_id'],[d['stops'][s] for s in p['stops']]))
    if not mode: continue
    day=[p for p in pats if p['service_id'] in('SH','HK','HR') and any(a<=36000<b for a,b,h in p['freq'])]
    if not day: day=[p for p in pats if p['service_id'] in('SH','HK','HR')] or pats
    seen=set()
    for p in day:
        pl=[d['stops'][s]['pl'] for s in p['stops']]
        if tuple(pl) in seen or any(x is None for x in pl): continue
        seen.add(tuple(pl))
        hw=[h for a,b,h in p['freq'] if a<=36000<b] or [h for a,b,h in p['freq']]
        lines.append({'m':mode,'r':r['short'],'n':r['long'],'h':p['headsign'],'w':min(hw),'s':pl,
          't':p['t'],'d':[round(x) for x in p['stopDist']]})
# Rel: koordinat & jarak PERKIRAAN
MRT=[('Lebak Bulus',-6.2893,106.7749),('Fatmawati',-6.2924,106.7925),('Cipete Raya',-6.2784,106.7973),('Haji Nawi',-6.2666,106.7973),('Blok A',-6.2557,106.7972),('Blok M BCA',-6.2444,106.7981),('ASEAN',-6.2388,106.7985),('Senayan',-6.2266,106.8025),('Istora',-6.2223,106.8085),('Bendungan Hilir',-6.2150,106.8180),('Setiabudi',-6.2091,106.8216),('Dukuh Atas',-6.2008,106.8228),('Bundaran HI',-6.1919,106.8229)]
LRT=[('Kelapa Gading',-6.1573,106.9140),('Boulevard Utara',-6.1579,106.9055),('Boulevard Selatan',-6.1691,106.9060),('Pulomas',-6.1780,106.8955),('Equestrian',-6.1834,106.8920),('Velodrome',-6.1924,106.8912),('Rawamangun',-6.1928,106.8838),('Pramuka',-6.1922,106.8745),('Matraman',-6.1990,106.8575),('Proklamasi',-6.2045,106.8485),('Manggarai',-6.2100,106.8502)]
def hv(a,b):
    R=6371000;p1,p2=math.radians(a[1]),math.radians(b[1])
    x=math.sin((p2-p1)/2)**2+math.cos(p1)*math.cos(p2)*math.sin(math.radians(b[2]-a[2])/2)**2
    return 2*R*math.asin(math.sqrt(x))
def rail(m,code,name,st,total_m,total_s,w):
    cum=[0]
    for a,b in zip(st,st[1:]): cum.append(cum[-1]+hv(a,b))
    base=len(places)
    for s in st: places.append([f'Stasiun {m.upper()} {s[0]}',s[1],s[2]])
    ids=list(range(base,base+len(st)))
    d=[round(c/cum[-1]*total_m) for c in cum]; t=[round(c/cum[-1]*total_s) for c in cum]
    lines.append({'m':m,'r':code,'n':name,'h':st[-1][0],'w':w,'s':ids,'t':t,'d':d})
    lines.append({'m':m,'r':code,'n':name,'h':st[0][0],'w':w,'s':ids[::-1],'t':[total_s-x for x in t[::-1]],'d':[total_m-x for x in d[::-1]]})
rail('mrt','M','MRT Utara-Selatan',MRT,15700,1800,600)
rail('lrt','S','LRT Jakarta',LRT,12200,1680,600)
json.dump({'places':places,'lines':lines},open('data.json','w'),separators=(',',':'),ensure_ascii=False)
print('places',len(places),'lines',len(lines))
# Excel
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
wb=Workbook()
def sheet(ws,head,rows,widths):
    ws.append(head)
    for c in ws[1]: c.font=Font(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor='9B1C1C')
    for r in rows: ws.append(r)
    for i,w in enumerate(widths): ws.column_dimensions['ABCDEFGHIJ'[i]].width=w
    ws.freeze_panes='A2';ws.auto_filter.ref=ws.dimensions
ws=wb.active;ws.title='Sumber & Catatan'
sheet(ws,['Item','Keterangan'],[
 ['Data bus','GTFS PT Transjakarta (https://gtfs.transjakarta.co.id/files/file_gtfs.zip, CC BY 4.0), feed 30 Okt 2026'],
 ['Cara diperoleh','Salinan olahan pihak ketiga: github.com/fikrizki/tije-live-tracker. Kode rute dicocokkan ke transjakarta.co.id/rute pada 27 Des 2026: semua rute BRT, Non-BRT, Transjabodetabek, Mikrotrans di GTFS ada di situs. Situs juga memuat 10C dan JAK110B yang belum ada di data ini. Urutan halte BELUM diverifikasi (situs menampilkannya sebagai gambar).'],
 ['Stasiun MRT & LRT','LRT: nama dan urutan 11 stasiun sesuai lrtjakarta.co.id (27 Des 2026). MRT: 13 stasiun disusun manual, belum terverifikasi dari situs resmi. Koordinat, jarak, waktu keduanya PERKIRAAN.'],
 ['Rusun/Royaltrans/Wisata','Ada di daftar, tidak dipakai di game (di luar skema tarif pada infografik).'],
],[26,120])
count=Counter(r['cat'] for r,_ in routes)
sheet(wb.create_sheet('Ringkasan'),['Jenis layanan','Jumlah rute'],[[k,v] for k,v in count.items()]+[['MRT Jakarta (lin)',1],['LRT Jakarta (lin)',1]],[30,14])
sheet(wb.create_sheet('Daftar Rute'),['Jenis','Kode','Nama rute'],[[r['cat'],r['short'],r['long']] for r,_ in routes],[26,10,60])
uniq={}
for cat,code,long,lab,dr,svc,st in full:
    for s in st:
        k=(cat,s['name'])
        u=uniq.setdefault(k,[set(),s['lat'],s['lon']]);u[0].add(code)
for cat,title in [('Mikrotrans','Mikrotrans'),('BRT','TJ BRT'),('Angkutan Umum Integrasi','TJ Non-BRT'),('Transjabodetabek','Transjabodetabek'),('Royaltrans','Royaltrans'),('Rusun','Rusun'),('Bus Wisata','Bus Wisata')]:
    rows=[[n,', '.join(sorted(v[0])),v[1],v[2]] for (c,n),v in sorted(uniq.items()) if c==cat]
    sheet(wb.create_sheet(title),['Titik henti','Dilayani rute','Lat','Lon'],rows,[48,40,12,12])
    print(title,len(rows))
for title,st in [('MRT Jakarta',MRT),('LRT Jakarta',LRT)]:
    sheet(wb.create_sheet(title),['No','Stasiun','Lat (perkiraan)','Lon (perkiraan)'],[[i+1,s[0],s[1],s[2]] for i,s in enumerate(st)],[6,28,18,18])
rows=[]
for cat,code,long,lab,dr,svc,st in full:
    for i,s in enumerate(st): rows.append([cat,code,lab,svc,i+1,s['name']])
sheet(wb.create_sheet('Urutan Halte per Rute'),['Jenis','Kode','Varian lintasan','Hari','Urutan','Titik henti'],rows,[24,8,50,8,8,48])
print('urutan',len(rows))
wb.save('/home/user/naik-angkot/daftar-halte-transum-jakarta.xlsx')
