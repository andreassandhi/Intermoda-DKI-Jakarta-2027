import json,pathlib,collections
G=pathlib.Path('../geo'); ids=json.load(open(G/'ids.json'))
RENAME={'Tangerang':'Kota Tangerang'}
polys=[]
for name,i in ids.items():
    name=name if name.startswith(('Jakarta','Kota','Kabupaten')) else {'Tangerang':'Kota Tangerang','Tangerang Selatan':'Tangerang Selatan'}[name]
    els=json.load(open(G/f'r{i}.json'))['elements'] if (G/f'r{i}.json').exists() else None
    if els is None:
        exec(open(G/'find.py').read().split('for pid')[0]); els=get(f'relation/{i}/full.json')['elements']
        json.dump({'elements':els},open(G/f'r{i}.json','w'))
    N={e['id']:(e['lat'],e['lon']) for e in els if e['type']=='node'}
    W={e['id']:e['nodes'] for e in els if e['type']=='way'}
    rel=next(e for e in els if e['type']=='relation' and e['id']==i)
    seg=[(N[a],N[b]) for m in rel['members'] if m['type']=='way' and m.get('role') in('outer','inner','') for a,b in zip(W[m['ref']],W[m['ref']][1:])]
    polys.append((name,seg))
def region(lat,lon):
    for name,seg in polys:
        n=0
        for (a,b),(c,d) in seg:
            if (a>lat)!=(c>lat) and lon<b+(lat-a)/(c-a)*(d-b): n+=1
        if n%2: return name
    return 'Lainnya'
D=json.load(open('data.json'))
used={s for l in D['lines'] for s in l['s']}
for i,p in enumerate(D['places']): p[3:]=[region(p[1],p[2]) if i in used else '']
json.dump(D,open('data.json','w'),separators=(',',':'),ensure_ascii=False)
print(collections.Counter(D['places'][i][3] for i in used))
for q in ['Term. Depok','Blok M','Kalideres','Stasiun MRT Bundaran HI','Stasiun LRT Velodrome','Ancol','Monumen Nasional','Term. Pulo Gebang']:
    print(q,[p[3] for p in D['places'] if p[0]==q])
from openpyxl import load_workbook
from openpyxl.styles import Font,PatternFill
NAMA={'mikro':'Mikrotrans','brt':'TJ BRT','nonbrt':'TJ Non-BRT','tjd':'Transjabodetabek','mrt':'MRT','lrt':'LRT'}
u=collections.defaultdict(lambda:(set(),set()))
for l in D['lines']:
    for s in l['s']:
        p=D['places'][s];x=u[(p[3],p[0])];x[0].add(NAMA[l['m']]);x[1].add(l['r'])
wb=load_workbook('/home/user/naik-angkot/daftar-halte-transum-jakarta.xlsx')
ws=wb.create_sheet('Per Daerah',1);ws.append(['Daerah','Titik henti','Moda','Rute'])
for (r,n),(m,rt) in sorted(u.items()): ws.append([r,n,', '.join(sorted(m)),', '.join(sorted(rt))])
for c in ws[1]: c.font=Font(bold=True,color='FFFFFF');c.fill=PatternFill('solid',fgColor='9B1C1C')
for c,w in zip('ABCD',(22,48,34,44)): ws.column_dimensions[c].width=w
ws.freeze_panes='A2';ws.auto_filter.ref=ws.dimensions
wb.save('/home/user/naik-angkot/daftar-halte-transum-jakarta.xlsx')
