# Rakit ../index.html dari page.html, engine.js, data.json, official.json
import pathlib,datetime,base64,json,re,hashlib
S=pathlib.Path(__file__).parent
read=lambda f:(S/f).read_text(encoding='utf-8')
safe=lambda f:read(f).replace('</','<\\/')
html=read('page.html').replace('__ENGINE__',read('engine.js').split("if(typeof module")[0])
for k,f in(('__LEAFLET_CSS__','vendor/leaflet.css'),('__LEAFLET_JS__','vendor/leaflet.js')): html=html.replace(k,read(f))
html=html.replace('__DATA__',safe('data.json')).replace('__ROUTES__',safe('official.json')).replace('__ADS__',safe('iklan.json')).replace('__INFO__',safe('info.json')).replace('__KONTAK__',safe('kontak.json'))
html=html.replace('__KENDARAAN__',json.dumps({f.stem:'data:image/webp;base64,'+base64.b64encode(f.read_bytes()).decode() for f in sorted((S/'kendaraan').glob('*.webp'))}))
t=datetime.date.today();BULAN='Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split()
html=html.replace('__TANGGAL__',f'{t.day} {BULAN[t.month-1]} {t.year}')
# hanya tiga skrip bawaan (dicocokkan sidiknya) yang boleh berjalan; skrip sisipan dari isi kiriman pemain diblokir browser
sidik=' '.join("'sha256-"+base64.b64encode(hashlib.sha256(x.encode()).digest()).decode()+"'" for x in re.findall(r'<script>(.*?)</script>',html,re.S))
html=html.replace('__CSP__',"default-src 'none'; script-src "+sidik+"; style-src 'unsafe-inline'; img-src data: blob: https://tile.openstreetmap.org https://*.susercontent.com https://shopee.co.id https://*.shopee.co.id; connect-src https://script.google.com https://script.googleusercontent.com https://*.susercontent.com https://shopee.co.id https://*.shopee.co.id; base-uri 'none'; form-action 'none'")
(S.parent/'index.html').write_text(html,encoding='utf-8')
