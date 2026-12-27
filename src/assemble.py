# Rakit ../index.html dari page.html, engine.js, data.json, official.json
import pathlib,datetime,base64,json
S=pathlib.Path(__file__).parent
read=lambda f:(S/f).read_text(encoding='utf-8')
safe=lambda f:read(f).replace('</','<\\/')
html=read('page.html').replace('__ENGINE__',read('engine.js').split("if(typeof module")[0])
for k,f in(('__LEAFLET_CSS__','vendor/leaflet.css'),('__LEAFLET_JS__','vendor/leaflet.js')): html=html.replace(k,read(f))
html=html.replace('__DATA__',safe('data.json')).replace('__ROUTES__',safe('official.json')).replace('__ADS__',safe('iklan.json')).replace('__INFO__',safe('info.json')).replace('__KONTAK__',safe('kontak.json'))
html=html.replace('__KENDARAAN__',json.dumps({f.stem:'data:image/webp;base64,'+base64.b64encode(f.read_bytes()).decode() for f in sorted((S/'kendaraan').glob('*.webp'))}))
t=datetime.date.today();BULAN='Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split()
html=html.replace('__TANGGAL__',f'{t.day} {BULAN[t.month-1]} {t.year}')
(S.parent/'index.html').write_text(html,encoding='utf-8')
