// Server gratis untuk iklan self-service & masukan: Google Apps Script yang menempel pada Google Sheet.
// Pasang: Google Sheet baru > Ekstensi > Apps Script > tempel file ini > Deploy > New deployment > Web app
//   Execute as: Me · Who has access: Anyone. Salin URL /exec ke "server" di src/kontak.json.
// Setelah ditempel, pilih fungsi "siapkan" lalu klik Run sekali.
// Iklan baru langsung tampil dengan status "Tayang otomatis". Pilih "Tidak layak" di kolom "status" untuk menurunkannya.
var KOLOM = {iklan:['waktu','id','token','nama','promo','alamat','kontak','jam','lat','lon','ikon','status','kategori','shopee','pratinjau','buka','menu','info','asal_lokasi'],
             masukan:['waktu','rute','nilai','pesan','nama','status','id','balas','suka','tidak'], lapor:['waktu','id','nama'], gambar:['id','b1','b2','b3'],
             referal:['link','produk','harga','toko','kategori','kota','gambar','status'],   // tautan afiliasi pengelola, diisi sendiri
             info:['id','jenis','judul','sampai','url','sumber','terbit','status','asal'],
             nama:['waktu','nama','kunci','status'],   // satu nama untuk satu pemain; kunci = sidik acak dari browser pemain. Hapus barisnya untuk melepas nama
             contoh:['id','nama','promo','kategori','status'],   // perubahan iklan contoh dari halaman kurasi; id = nama asli di src/iklan.json
             kunjungan:['tanggal','kunjungan','pengunjung','pengunjung_baru']};   // hanya jumlah, tanpa data pribadi
var KOL_STATUS = KOLOM.iklan.indexOf('status')+1;
var GAME = 'https://andreassandhi.github.io/Intermoda-DKI-Jakarta-2027/';
var KATEGORI = ['Makanan & Minuman','Fashion','Kecantikan & Kesehatan','Elektronik & Servis','Jasa','Oleh-oleh & Kerajinan','Rumah Tangga','Lainnya'];   // samakan dengan src/page.html
var SHOPEE = /^https:\/\/([a-z0-9-]+\.)*(shopee\.co\.id|shope\.ee|shp\.ee)(\/[^\s"'<>\\]*)?$/i;
var GAMBAR_SHOPEE = /^https:\/\/([a-z0-9-]+\.)*(susercontent\.com|shopee\.co\.id)\/file\/[\w.@-]+$/i;   // samakan dengan src/page.html
var GAMBAR = /^data:image\/(jpeg;base64,\/9j\/|webp;base64,UklGR)[A-Za-z0-9+\/]+=*$/, SEL = 45000;   // satu sel Sheet maksimal 50.000 huruf, jadi gambar dibagi 3 sel
var BUKA = /^(Setiap hari|Senin–Jumat|Senin–Sabtu|Sabtu–Minggu) ([01]\d|2[0-3])\.[0-5]\d–([01]\d|2[0-3])\.[0-5]\d$/;   // samakan dengan src/page.html
var OTOMATIS='Tayang otomatis', MENUNGGU='Menunggu', LAYAK='Layak tayang', TOLAK='Tidak layak', DIHAPUS='Dihapus pemilik';
var TAYANG_HARI = 30, MAKS_PER_JAM = 30;
var TERLARANG = /(slot|gacor|judi|togel|casino|kasino|poker|maxwin|bokep|porn|pinjol|open\s*bo|narkoba)/i;

function sheet(n){var ss=SpreadsheetApp.getActiveSpreadsheet(),s=ss.getSheetByName(n);
  if(!s){s=ss.insertSheet(n);s.appendRow(KOLOM[n])}return s}
function baris(n){return sheet(n).getDataRange().getValues().slice(1).map(function(r){
  var o={};KOLOM[n].forEach(function(k,i){o[k]=r[i]});return o})}
function json(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
// potong panjang & simpan sebagai teks murni: tanda ' mencegah rumus, nol depan nomor HP hilang, dan "10-12" jadi tanggal
function teks(v,n){v=String(v==null?'':v).trim().slice(0,n);return v?"'"+v:v}

// Jalankan SEKALI dari editor Apps Script: buat semua lembar + email ringkasan harian + pencarian berita tiap 6 jam
// ===== EMAIL KURASI: dikirim saat ada kiriman baru, berisi tautan untuk membiarkan tayang atau menurunkan =====
var MAKS_EMAIL = 30, LAPOR_TURUN = 3, MAKS_LAPOR = 20;   // email langsung per hari; sisanya masuk ringkasan pagi
function rahasia(){var p=PropertiesService.getScriptProperties(),r=p.getProperty('rahasia');if(!r){r=Utilities.getUuid()+Utilities.getUuid();p.setProperty('rahasia',r)}return r}
function tandaKurasi(jenis,id){return Utilities.computeHmacSha256Signature(jenis+'|'+id,rahasia()).map(function(x){return ('0'+(x&255).toString(16)).slice(-2)}).join('').slice(0,32)}
function linkKurasi(jenis,id){return GAME+'#kurasi='+jenis+'.'+id+'.'+tandaKurasi(jenis,id)}
function kabari(judul,isi,jenis,id){   // gagal kirim email tidak boleh menggagalkan kiriman pemain
  try{var p=PropertiesService.getScriptProperties(),k='email-'+tgl(new Date()),d=String(p.getProperty('email')||'').split('|'),n=d[0]===k?+d[1]:0;if(n>=MAKS_EMAIL)return;
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(),'Game Intermoda: '+judul,isi+'\n\nPeriksa, biarkan tayang, atau turunkan:\n'+linkKurasi(jenis,id)+'\n\nTautan ini khusus pengelola. Jangan diteruskan.\nSheet: '+SpreadsheetApp.getActiveSpreadsheet().getUrl());
    p.setProperty('email',k+'|'+(n+1))}catch(e){}}
function kurasi(d){
  var jenis=String(d.apa),id=String(d.id);if(['iklan','info','masukan'].indexOf(jenis)<0||String(d.kunci)!==tandaKurasi(jenis,id))return {ok:false,pesan:'Tautan kurasi tidak sah.'};
  var r=baris(jenis),i=r.map(function(x){return String(x.id)}).indexOf(id);if(i<0)return {ok:false,pesan:'Kiriman ini sudah tidak ada (mungkin sudah lewat tanggalnya).'};
  if(d.putusan){if(String(r[i].status)===DIHAPUS)return {ok:false,pesan:'Iklan ini sudah dihapus pemiliknya.'};
    r[i].status=d.putusan==='layak'?(jenis==='info'?TAYANG:LAYAK):(jenis==='iklan'?TOLAK:SEMBUNYI);sheet(jenis).getRange(i+2,KOLOM[jenis].indexOf('status')+1).setValue(r[i].status)}
  var x=r[i],baca=jenis==='iklan'?[['Nama',x.nama],['Promo',x.promo],['Kategori',x.kategori],['Alamat',x.alamat],['Kontak',x.kontak],['Shopee',x.shopee],['Jam buka',x.buka],['Produk',x.menu],['Info lain',x.info],['Titik di peta',x.lat+', '+x.lon],['Asal lokasi',x.asal_lokasi||'']]:jenis==='masukan'?[['Nama',x.nama],['Rute',x.rute],['Penilaian',x.nilai],['Masukan',x.pesan]]:[['Judul',x.judul],['Jenis',x.jenis],['Berlaku sampai',tglSel(x.sampai)],['Tautan',x.url]];
  return {ok:true,status:String(x.status),isi:baca.map(function(y){return [y[0],String(y[1])]}),gambar:jenis==='iklan'?bacaGambar(id):'',depan:jenis==='iklan'?bacaGambar(id+'-depan'):''}}

// ===== INFO & PROMO KIRIMAN WARGA =====
// Tautan ke media dan situs resmi langsung tampil; tautan lain menunggu persetujuan lewat email.
var TEPERCAYA = /(^|\.)(go\.id|detik\.com|cnnindonesia\.com|cnbcindonesia\.com|antaranews\.com|kompas\.com|kompas\.tv|tempo\.co|liputan6\.com|mediaindonesia\.com|medcom\.id|metrotvnews\.com|republika\.co\.id|beritasatu\.com|okezone\.com|sindonews\.com|tribunnews\.com|kumparan\.com|idntimes\.com|thejakartapost\.com|transjakarta\.co\.id|jakartamrt\.co\.id|lrtjakarta\.co\.id|kai\.id|ancol\.com|tamanmini\.com)$/i;
var JENIS_KIRIM = ['acara','jalan','angkutan','belanja','wisata'], MAKS_INFO_JAM = 15, MAKS_INFO_HARI = 90;
function kirimInfo(d){
  var x=d.info||{},judul=String(x.judul||'').replace(/\s+/g,' ').trim(),url=String(x.url||'').trim(),m=url.match(/^https:\/\/([a-z0-9.-]+\.[a-z]{2,})(\/[^\s"'<>\\]*)?$/i),kini=tgl(new Date()),sampai=String(x.sampai||'');
  if(JENIS_KIRIM.indexOf(x.jenis)<0)return {ok:false,pesan:'Pilih jenis info.'};
  if(judul.length<10||judul.length>140)return {ok:false,pesan:'Judul 10 sampai 140 huruf.'};
  if(!m||url.length>400)return {ok:false,pesan:'Tautan sumber harus diawali https:// dan tanpa spasi.'};
  if(!/^20\d\d-\d\d-\d\d$/.test(sampai)||isNaN(new Date(sampai))||sampai<kini||sampai>tgl(new Date(Date.now()+MAKS_INFO_HARI*864e5)))return {ok:false,pesan:'Tanggal berakhir harus antara hari ini dan '+MAKS_INFO_HARI+' hari ke depan.'};
  if(TERLARANG.test(judul+' '+url))return {ok:false,pesan:'Isi mengandung kata terlarang.'};
  var ada=baris('info');
  if(ada.some(function(y){return String(y.url).split('?')[0]===url.split('?')[0]}))return {ok:false,pesan:'Info dengan tautan ini sudah pernah dikirim.'};
  if(ada.filter(function(y){return y.asal==='kiriman'&&Date.now()-new Date(y.terbit).getTime()<36e5}).length>=MAKS_INFO_JAM)return {ok:false,pesan:'Terlalu banyak kiriman. Coba lagi nanti.'};
  var id=Utilities.getUuid().replace(/-/g,'').slice(0,12),aman=TEPERCAYA.test(m[1]);
  sheet('info').appendRow([teks(id,12),x.jenis,teks(judul,140),teks(sampai,10),teks(url,400),teks(m[1].replace(/^www\./i,''),60),new Date(),aman?TAYANG:MENUNGGU,'kiriman']);
  kabari((aman?'info baru sudah tampil':'info baru MENUNGGU persetujuan')+': '+judul,'Jenis: '+x.jenis+'\nJudul: '+judul+'\nSampai: '+sampai+'\nTautan: '+url+(aman?'':'\n\nBelum tampil karena tautannya bukan media atau situs resmi yang dikenal.'),'info',id);
  return {ok:true,tayang:aman}}

// ===== PENGHITUNG PENGUNJUNG: satu baris per hari =====
function catatKunjungan(d){var s=sheet('kunjungan'),n=s.getLastRow(),kini=tgl(new Date()),x=n>1?s.getRange(n,1,1,4).getValues()[0]:[];
  if(tglSel(x[0])!==kini){s.appendRow([teks(kini,10),0,0,0]);n=s.getLastRow();x=[kini,0,0,0]}
  s.getRange(n,1,1,4).setValues([[teks(kini,10),(+x[1]||0)+1,(+x[2]||0)+(d.harian?1:0),(+x[3]||0)+(d.baru?1:0)]])}
function jumlahKunjungan(){var kini=tgl(new Date()),o={kunjungan:0,pengunjung:0,hariIni:0};baris('kunjungan').forEach(function(x){o.kunjungan+=+x.kunjungan||0;o.pengunjung+=+x.pengunjung_baru||0;if(tglSel(x.tanggal)===kini)o.hariIni+=+x.pengunjung||0});return o}

function siapkan(){
  Object.keys(KOLOM).forEach(function(n){var s=sheet(n);s.getRange(1,1,1,KOLOM[n].length).setValues([KOLOM[n]]);s.setFrozenRows(1)});
  ScriptApp.getProjectTriggers().forEach(function(t){if(['ringkasanHarian','perbaruiInfo'].indexOf(t.getHandlerFunction())>=0)ScriptApp.deleteTrigger(t)});
  ScriptApp.newTrigger('ringkasanHarian').timeBased().everyDays(1).atHour(7).create();
  ScriptApp.newTrigger('perbaruiInfo').timeBased().everyHours(6).create();
  perbaruiInfo();
}
// ringkasan pagi: hanya bila ada kiriman, laporan, atau masukan dalam 24 jam terakhir, atau info yang masih menunggu
function ringkasanHarian(){
  var batas=Date.now()-864e5,baru=function(n){return baris(n).filter(function(x){return new Date(x.waktu).getTime()>batas})};
  var iklan=baru('iklan').filter(function(x){return x.status===MENUNGGU||x.status===OTOMATIS}),info=baris('info').filter(function(x){return x.status===MENUNGGU}),lapor=baru('lapor'),masukan=baru('masukan');
  if(!(iklan.length+info.length+lapor.length+masukan.length))return;
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(),'Game Intermoda, ringkasan: '+iklan.length+' iklan baru, '+info.length+' info menunggu, '+lapor.length+' laporan, '+masukan.length+' masukan',
    [['IKLAN BARU',iklan.map(function(a){return '- ['+a.kategori+'] '+a.nama+' | '+a.promo+' | '+a.alamat+' | '+a.kontak+'\n  '+linkKurasi('iklan',a.id)})],
     ['INFO MENUNGGU',info.map(function(a){return '- '+a.judul+' | '+a.url+'\n  '+linkKurasi('info',a.id)})],
     ['LAPORAN',lapor.map(function(a){return '- '+a.nama})],
     ['MASUKAN',masukan.map(function(a){return '- '+[a.rute,a.nilai,a.pesan].filter(String).join(' | ')})]]
     .filter(function(x){return x[1].length}).map(function(x){return x[0]+'\n'+x[1].join('\n')}).join('\n\n')+'\n\nBuka sheet: '+SpreadsheetApp.getActiveSpreadsheet().getUrl());
}

// ===== BERITA OTOMATIS (tab Promo) =====
// Tiap 6 jam: hapus baris lembar "info" yang tanggal "sampai"-nya lewat, lalu cari berita baru dari RSS resmi media.
// Yang disimpan hanya judul, sumber, dan tautan. Sembunyikan satu berita: ubah "status" menjadi Sembunyi (jangan hapus barisnya, nanti muncul lagi).
// Menambah sendiri: isi jenis, judul, sampai (2027-01-31), url (https://...), sumber, status Tayang.
var RSS = [['detikNews','https://news.detik.com/berita/rss'],['CNN Indonesia','https://www.cnnindonesia.com/nasional/rss'],['CNN Indonesia','https://www.cnnindonesia.com/gaya-hidup/rss'],
  ['Antara','https://www.antaranews.com/rss/metro.xml'],['Antara','https://www.antaranews.com/rss/terkini.xml'],['Antara','https://megapolitan.antaranews.com/rss/terkini.xml'],
  ['Media Indonesia','https://mediaindonesia.com/feed/all'],['Medcom','https://www.medcom.id/feed'],['Republika','https://www.republika.co.id/rss/news']];
var TAYANG='Tayang', SEMBUNYI='Sembunyi', MAKS_JENIS=8;
var WILAYAH = /jakarta|jabodetabek|\bdki\b|bundaran hi\b|sudirman|thamrin|\bmonas\b|\bancol\b|\bdufan\b|\btmii\b|taman mini|ragunan|kota tua|kemayoran|jiexpo|\bjis\b|\bgbk\b|senayan|blok m\b|\bmrt\b|\blrt\b|\bkrl\b|commuter line/i;
var LUAR_KOTA = /surabaya|bandung|yogya|jogja|\bsolo\b|semarang|medan\b(?! merdeka)|makassar|\bbali\b|palembang|lampung|malang|puncak/i;
var BUANG = /tewas|meninggal|korban|kecelakaan|tabrak|bunuh|mayat|jasad|tangkap|begal|tawuran|narkoba|sabu|korupsi|suap|curi|maling|perkosa|cabul|pelecehan|bentrok|kebakaran|terbakar|tersangka|penipu|hoaks|ricuh|demo\b|unjuk rasa|sidang|gugat|judi|dikeroyok|aniaya|copet|rusuh|dprd|golkar|partai|presiden|prabowo|mensesneg|cuaca|\bfoto\b|ootd|fancam|fanchant|lagu\b|omzet|dampak ekonomi|personel|khawatir|usul|keluhkan/i;
var UMUM = /^(jakarta|konser|tahun|baru|natal|libur|nataru|jadwal|tiket|gratis|tarif|acara|festival|malam|desember|januari|lokasi|daftar|harga|2026|2027|2028|transjakarta|selama|untuk|dari|dengan|saat|yang|pada|catat|kembang|pesta|hingga|jam|operasional|rute|lalu|lintas|rekayasa|sekitar|dki|mrt|lrt|krl|ini|dan|ada|cek|bisa|jalan)$/;   // kata biasa, tidak dihitung sebagai topik
var JENIS_INFO = [
  ['jalan',/(jalan|ruas|lalu lintas|lalin|arus|tol).{0,50}(ditutup|penutupan|tutup|dialihkan|pengalihan|rekayasa)|(penutupan|pengalihan|rekayasa|tutup).{0,30}(jalan|arus|lalu lintas|lalin)|car free|bebas kendaraan|ganjil.genap|contraflow|kantong parkir/i],
  ['angkutan',/(trans ?jakarta|\btransj\b|\bmrt\b|\blrt\b|\bkrl\b|commuter|mikrotrans|jaklingko|transjabodetabek|transum|transportasi umum).{0,90}(tarif|jadwal|rute|\bjam\b|operasi|gratis|tambah|perpanjang|halte|stasiun|rp ?1\b)|(tarif|jadwal|rute|\bjam\b|gratis|tambah|perpanjang).{0,90}(trans ?jakarta|\btransj\b|\bmrt\b|\blrt\b|\bkrl\b|commuter|mikrotrans|jaklingko|transjabodetabek)/i],
  ['belanja',/\b(mal|mall|outlet|pusat (per)?belanja(an)?)\b.{0,60}(diskon|sale|promo|bazar)|(diskon|sale|promo|bazar).{0,60}\b(mal|mall|outlet|pusat (per)?belanja(an)?)\b|midnight sale|jakarta fair|pekan raya/i],
  ['wisata',/(ancol|dufan|tmii|taman mini|ragunan|monas|museum|kota tua|planetarium|wisata).{0,70}(gratis|tiket|promo|diskon|jam buka|jam operasional|dibuka)|(gratis|tiket|promo|diskon|jam buka|jam operasional).{0,70}(ancol|dufan|tmii|taman mini|ragunan|monas|museum|kota tua|planetarium|wisata)/i],
  ['acara',/(?=.*(konser|festival|pameran|kembang api|tahun baru|karnaval|panggung|pertunjukan|drone show|video mapping|bazar|air mancur))(?=.*(jadwal|lokasi|tiket|harga|gratis|daftar|catat|cek\b|digelar|gelar\b|panduan|parkir|shuttle|rute|hadir|meriah|sambut|lewat|\bdi (ancol|monas|gbk|tmii|jis|kota tua|bundaran)))/i]];
var BULAN = {jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,ags:7,sep:8,okt:9,nov:10,des:11};

function tgl(d){return new Date(d.getTime()+7*36e5).toISOString().slice(0,10)}   // tanggal WIB
function tglSel(v){return Object.prototype.toString.call(v)==='[object Date]'?tgl(v):String(v).slice(0,10)}
function polos(s){return String(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/&quot;/g,'"').replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g,"'")
  .replace(/&#(\d+);/g,function(_,n){return n<65536?String.fromCharCode(n):''}).replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()}
function jenisBerita(judul){
  if(!WILAYAH.test(judul)||BUANG.test(judul)||(LUAR_KOTA.test(judul)&&!/jakarta/i.test(judul)))return '';
  for(var i=0;i<JENIS_INFO.length;i++)if(JENIS_INFO[i][1].test(judul))return JENIS_INFO[i][0];return ''}
// tanggal terakhir yang disebut (paling jauh 60 hari setelah terbit); bila tidak ada: 3 hari untuk jalan & angkutan, 7 hari untuk lainnya
function sampaiTanggal(isi,terbit,jenis){
  var ada=0,m,re=/(\d{1,2})\s+(jan|feb|mar|apr|mei|jun|jul|agu|ags|sep|okt|nov|des)[a-z]*\.?(?:\s+(20\d\d))?|\((\d{1,2})\/(\d{1,2})(?:\/(20\d\d))?\)/gi,th=terbit.getUTCFullYear();
  while((m=re.exec(isi))){var h=+(m[1]||m[4]),b=m[2]?BULAN[m[2].toLowerCase()]:m[5]-1,y=+(m[3]||m[6]||0);
    if(h<1||h>31||b<0||b>11)continue;
    var t=Date.UTC(y||th,b,h);if(!y&&t<terbit.getTime()-90*864e5)t=Date.UTC(th+1,b,h);
    if(t>terbit.getTime()&&t<terbit.getTime()+60*864e5)ada=Math.max(ada,t)}
  return ada?new Date(ada).toISOString().slice(0,10):tgl(new Date(terbit.getTime()+(jenis==='jalan'||jenis==='angkutan'?3:7)*864e5))}
function bacaRSS(xml,sumber,situs){
  return (String(xml).match(/<item[\s>][\s\S]*?<\/item>/g)||[]).map(function(x){
    var ambil=function(t){var m=x.match(new RegExp('<'+t+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+t+'>'));return m?polos(m[1]):''};
    var judul=ambil('title'),url=ambil('link').split('?')[0],terbit=new Date(ambil('pubDate')),jenis=jenisBerita(judul);
    if(!jenis||judul.length<15||isNaN(terbit)||url.length>400||!/^https:\/\/[^\s"'<>\\]+$/.test(url)||url.split('/')[2].split('.').slice(-2).join('.')!==situs.split('/')[2].split('.').slice(-2).join('.'))return null;
    return {jenis:jenis,judul:judul.slice(0,180),url:url,sumber:sumber,terbit:terbit,sampai:sampaiTanggal(judul+' '+ambil('description'),terbit,jenis)}}).filter(Boolean)}
function kunciJudul(j){return String(j).toLowerCase().replace(/[^a-z0-9 ]/g,'').split(' ').filter(function(k){return k.length>3}).sort()}
function topik(j){return String(j).toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(' ').filter(function(k){return k.length>2&&!UMUM.test(k)})}
function mirip(a,b){var n=a.filter(function(k){return b.indexOf(k)>=0}).length;return n/Math.max(1,Math.min(a.length,b.length))>=.6}
function perbaruiInfo(){
  var kunci=LockService.getScriptLock();if(!kunci.tryLock(1000))return;
  try{
    var s=sheet('info'),kini=tgl(new Date()),r=baris('info');
    for(var i=r.length-1;i>=0;i--)if(/^20\d\d-\d\d-\d\d$/.test(tglSel(r[i].sampai))&&tglSel(r[i].sampai)<kini)s.deleteRow(i+2);
    var balas=[];RSS.forEach(function(x){try{var j=UrlFetchApp.fetch(x[1],{muteHttpExceptions:true,followRedirects:true});
      if(j.getResponseCode()===200)balas=balas.concat(bacaRSS(j.getContentText(),x[0],x[1]))}catch(e){}});   // satu media gagal tidak menghentikan yang lain
    var ada=baris('info'),url=ada.map(function(x){return String(x.url)}),judul=ada.map(function(x){return kunciJudul(x.judul)}),n={},t={},batas=Date.now()-7*864e5;
    ada.forEach(function(x){if(x.status!==TAYANG)return;n[x.jenis]=(n[x.jenis]||0)+1;topik(x.judul).forEach(function(k){t[x.jenis+k]=(t[x.jenis+k]||0)+1})});
    balas.sort(function(a,b){return b.terbit-a.terbit}).forEach(function(x){var k=kunciJudul(x.judul);
      if(x.sampai<kini||x.terbit.getTime()<batas||(n[x.jenis]||0)>=MAKS_JENIS||url.indexOf(x.url)>=0||judul.some(function(j){return mirip(j,k)})||topik(x.judul).some(function(w){return t[x.jenis+w]>=2}))return;   // paling banyak 2 berita per topik
      topik(x.judul).forEach(function(w){t[x.jenis+w]=(t[x.jenis+w]||0)+1});
      n[x.jenis]=(n[x.jenis]||0)+1;url.push(x.url);judul.push(k);
      s.appendRow([teks(Utilities.getUuid().slice(0,8),8),x.jenis,teks(x.judul,180),teks(x.sampai,10),teks(x.url,400),x.sumber,x.terbit,TAYANG,'otomatis'])});
    PropertiesService.getScriptProperties().setProperty('info',new Date().toISOString());
  }finally{kunci.releaseLock()}
}
function infoTayang(){var kini=tgl(new Date());return baris('info').filter(function(x){return x.status===TAYANG&&tglSel(x.sampai)>=kini&&/^https:\/\//.test(x.url)&&x.judul}).map(function(x){
  var t=new Date(x.terbit);return {jenis:String(x.jenis),judul:String(x.judul),sampai:tglSel(x.sampai),url:String(x.url),sumber:String(x.sumber),terbit:isNaN(t)||!x.terbit?'':tgl(t),kiriman:x.asal==='kiriman'}})
  .sort(function(a,b){return a.terbit<b.terbit?1:-1})}

// masukan pemain yang tampil di game: hanya yang berstatus "Tayang" (masukan lama tanpa status tetap privat); nomor telepon dan email disamarkan
var MAKS_MASUKAN = 100, MAKS_BALASAN = 50, NILAI = /^[1-5] · /;
function samarkan(v){return String(v).replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g,'[email disamarkan]').replace(/\+?\d(?:[\s.-]*\d){8,}/g,'[nomor disamarkan]')}
// balasan (kolom "balas" = id masukan induk) ikut hilang bila induknya diturunkan
function masukanTampil(x){return !!x.id&&(x.status===TAYANG||x.status===LAYAK)}
function masukanTayang(){var semua=baris('masukan').filter(masukanTampil),anak={};
  var rapi=function(x){return {id:String(x.id),tanggal:tglSel(x.waktu),nama:samarkan(x.nama),rute:String(x.rute),nilai:+String(x.nilai).charAt(0)||0,pesan:samarkan(x.pesan),suka:+x.suka||0,tidak:+x.tidak||0}};
  semua.forEach(function(x){if(x.balas)(anak[x.balas]=anak[x.balas]||[]).push(rapi(x))});
  return semua.filter(function(x){return !x.balas}).slice(-MAKS_MASUKAN).reverse().map(function(x){var y=rapi(x);y.balasan=(anak[y.id]||[]).slice(-MAKS_BALASAN);return y})}

// gambar disimpan terpisah supaya daftar iklan tetap ringan; hanya dibaca saat iklannya dibuka
function idGambar(){var s=sheet('gambar');return s.getRange(1,1,s.getLastRow(),1).getValues().map(function(r){return String(r[0])})}
// foto depan toko (wajib) memakai kode id + '-depan'; id iklan sendiri = gambar produk (boleh kosong)
function simpanGambar(id,g){sheet('gambar').appendRow([teks(id,50)].concat([0,1,2].map(function(i){return teks(g.slice(i*SEL,(i+1)*SEL),SEL)})))}
function bacaGambar(id){var i=idGambar().indexOf(String(id));return i<1?'':sheet('gambar').getRange(i+1,2,1,3).getValues()[0].join('')}
function doGet(e){
  var batas=Date.now()-TAYANG_HARI*864e5,p=e&&e.parameter||{};
  var tayang=baris('iklan').filter(function(a){return (a.status===LAYAK||a.status===OTOMATIS)&&new Date(a.waktu).getTime()>batas});
  if(p.masukan)return json({masukan:masukanTayang()});
  if(p.info)return json({berita:infoTayang(),diperbarui:PropertiesService.getScriptProperties().getProperty('info')||''});
  if(p.gambar)return json({gambar:tayang.some(function(a){return String(a.id)===p.gambar.replace(/-depan$/,'')})?bacaGambar(p.gambar):''});
  var ada=tayang.length?idGambar():[];
  return json({ads:tayang.map(function(a){return publik(a,ada.indexOf(String(a.id))>0,ada.indexOf(a.id+'-depan')>0)}),ref:refTayang(),contoh:contohUbahan(),kunjung:jumlahKunjungan()});
}
// sheet "referal": cukup isi link + produk; status "Sembunyi" = tidak tampil
function refTayang(){return baris('referal').filter(function(x){return SHOPEE.test(String(x.link).trim())&&String(x.produk).trim()&&x.status!=='Sembunyi'}).slice(0,200).map(function(x){
  var h=hargaRef(x.harga),g=String(x.gambar).trim();
  return {shopee:String(x.link).trim(),nama:String(x.produk).trim().slice(0,150),promo:h.slice(0,60),toko:String(x.toko).slice(0,60),kategori:String(x.kategori),kota:String(x.kota).trim().slice(0,40),gambar:GAMBAR_SHOPEE.test(g)?g:''}})}
function contohUbahan(){return baris('contoh').filter(function(x){return x.id}).map(function(x){return {id:String(x.id),nama:String(x.nama),promo:String(x.promo),kategori:String(x.kategori),sembunyi:x.status===SEMBUNYI}})}
function hargaRef(v){return typeof v==='number'?'Rp'+String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g,'.'):String(v)}
function publik(a,gambar,depan){
    return {id:String(a.id),nama:String(a.nama),promo:String(a.promo),alamat:String(a.alamat),kontak:String(a.kontak),jam:+a.jam,lat:+a.lat,lon:+a.lon,ikon:String(a.ikon),
      kategori:String(a.kategori||'Lainnya'),shopee:String(a.shopee||''),buka:String(a.buka||''),menu:String(a.menu||''),info:String(a.info||''),gambar:gambar,depan:depan};
}
// nama dianggap sama bila huruf dan angkanya sama: "Joni", "joni", dan "Jo-ni" satu nama
function intiNama(v){return String(v).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')}
var NAMA_KHUSUS=['admin','administrator','pengelola','moderator','pemain'];
function namaDari(kunci){if(!/^[0-9a-f]{32}$/.test(String(kunci)))return '';var k=tandaKurasi('nama',String(kunci)),x=baris('nama').filter(function(x){return String(x.kunci)===k&&x.status!==BLOKIR})[0];return x?String(x.nama):''}
// ===== KURASI LOKAL (kurasi/server.mjs di laptop pengelola) =====
// KELOLA hanya sidik (HMAC) dari kunci acak 256 bit, jadi aman terlihat publik. Kuncinya hanya ada di laptop pengelola.
var KELOLA='3200c8b5ba8eb13d4e7b17a056c1950fbe1088fd8f5c71650651f3fc56775c7c', BLOKIR='Diblokir';
function sidikKelola(k){return Utilities.computeHmacSha256Signature(String(k),'intermoda-kelola').map(function(x){return ('0'+(x&255).toString(16)).slice(-2)}).join('')}
// kolom iklan yang boleh diubah pengelola beserta panjang maksimumnya; w = wajib diisi
var UBAH={iklan:{w:['nama','promo','alamat','kontak'],nama:60,promo:100,kategori:30,alamat:150,kontak:60,buka:40,menu:1200,info:400,shopee:500},
          referal:{w:['link','produk'],produk:150,harga:60,toko:60,kategori:30,kota:40,link:500,gambar:500}, contoh:{w:['nama','promo'],nama:60,promo:100,kategori:30}};
// baris ke berapa di sheet (mulai 2). Id tautan afiliasi = "nomor|tautan": bila barisnya sudah bergeser, ditolak
function cariBaris(jenis,id){
  var r=baris(jenis),i;
  if(jenis==='referal'){i=parseInt(id,10);return r[i]&&i+'|'+r[i].link===id?i+2:0}
  i=r.map(function(x){return String(x.id)}).indexOf(id);if(i>=0)return i+2;
  if(jenis!=='contoh'||!id||id.length>60)return 0;
  sheet('contoh').appendRow([teks(id,60),'','','','']);return r.length+2}
function ubahIklan(d){
  var jenis=String(d.apa),isi=d.isi||{},u=UBAH.hasOwnProperty(jenis)?UBAH[jenis]:null,v={},salah='';
  if(!u)return {ok:false,pesan:'Perintah tidak sah.'};
  Object.keys(u).forEach(function(k){if(k!=='w')v[k]=String(isi[k]==null?'':isi[k]).trim().slice(0,u[k])});
  if(u.w.some(function(k){return !v[k]}))salah='Data wajib belum lengkap.';
  else if(KATEGORI.indexOf(v.kategori)<0)salah='Pilih kategori yang tersedia.';
  else if(v.buka&&!BUKA.test(v.buka))salah='Jam buka tidak sah. Contoh: Setiap hari 08.00–21.00';
  else if((v.shopee&&!SHOPEE.test(v.shopee))||(jenis==='referal'&&!SHOPEE.test(v.link)))salah='Link harus dari Shopee (shopee.co.id atau shp.ee).';
  else if(v.gambar&&!GAMBAR_SHOPEE.test(v.gambar))salah='Alamat gambar harus dari Shopee (https://down-id.img.susercontent.com/file/…).';
  if(salah)return {ok:false,pesan:salah};
  var n=cariBaris(jenis,String(d.id||''));if(!n)return {ok:false,pesan:'Iklan ini sudah berubah atau tidak ada. Muat ulang dulu.'};
  if(jenis==='iklan'&&baris('iklan')[n-2].status===DIHAPUS)return {ok:false,pesan:'Iklan ini sudah dihapus pemiliknya.'};
  Object.keys(v).forEach(function(k){sheet(jenis).getRange(n,KOLOM[jenis].indexOf(k)+1).setValue(teks(v[k],u[k]))});return {ok:true}}
function kelola(d){
  if(!/^[0-9a-f]{64}$/.test(String(d.kunci))||sidikKelola(d.kunci)!==KELOLA)return {ok:false,pesan:'Kunci pengelola tidak cocok dengan server.'};
  var wkt=function(v){var t=new Date(v);return isNaN(t)?'':t.toISOString()},id=String(d.id||'');
  if(d.aksi==='daftar'){
    var lp={},ms=baris('masukan'),punya={},induk={};baris('lapor').forEach(function(x){lp[x.id]=(lp[x.id]||0)+1});
    ms.forEach(function(x){var n=intiNama(x.nama);punya[n]=(punya[n]||0)+1;if(x.id)induk[x.id]=String(x.nama||'Pemain')});
    return {ok:true,kunjung:jumlahKunjungan(),
      iklan:baris('iklan').map(function(a){var o=publik(a,false,false);o.waktu=wkt(a.waktu);o.status=String(a.status);o.asal=String(a.asal_lokasi||'');o.laporan=lp[a.id]||0;return o}),
      masukan:ms.map(function(x){return {id:String(x.id||''),waktu:wkt(x.waktu),nama:String(x.nama||''),rute:String(x.rute),nilai:String(x.nilai),pesan:String(x.pesan),suka:+x.suka||0,tidak:+x.tidak||0,status:String(x.status||'Lama, tidak tampil'),balasanUntuk:x.balas?induk[x.balas]||'masukan yang sudah tidak ada':'',laporan:x.id?lp[x.id]||0:0}}),
      contoh:contohUbahan(),
      referal:baris('referal').map(function(x,i){var sah=SHOPEE.test(String(x.link).trim())&&String(x.produk).trim();
        return {id:i+'|'+x.link,link:String(x.link),produk:String(x.produk),harga:hargaRef(x.harga),toko:String(x.toko),kategori:String(x.kategori||'Lainnya'),kota:String(x.kota),gambar:String(x.gambar),status:x.status===SEMBUNYI?SEMBUNYI:sah?TAYANG:'Data belum sah'}}),
      info:baris('info').map(function(x){return {id:String(x.id),waktu:wkt(x.terbit),judul:String(x.judul),kelompok:String(x.jenis),sampai:tglSel(x.sampai),url:String(x.url),asal:String(x.asal||''),status:String(x.status)}}),
      nama:baris('nama').map(function(x){return {id:String(x.kunci).slice(0,16),waktu:wkt(x.waktu),nama:String(x.nama),jumlah:punya[intiNama(x.nama)]||0,status:String(x.status||'Belum dicek')}})}}
  if(d.aksi==='gambar')return {ok:true,gambar:bacaGambar(id),depan:bacaGambar(id+'-depan')};
  if(d.aksi==='ubah')return ubahIklan(d);
  if(d.aksi==='status'&&(d.apa==='referal'||d.apa==='contoh')){
    var bn=[TAYANG,SEMBUNYI].indexOf(d.status)<0?0:cariBaris(d.apa,id);if(!bn)return {ok:false,pesan:'Iklan ini sudah berubah atau tidak ada. Muat ulang dulu.'};
    sheet(d.apa).getRange(bn,KOLOM[d.apa].indexOf('status')+1).setValue(d.status);return {ok:true}}
  if(d.aksi==='status'){
    var boleh={iklan:[LAYAK,TOLAK],masukan:[LAYAK,SEMBUNYI],info:[TAYANG,SEMBUNYI]},jenis=String(d.apa);
    if(!boleh.hasOwnProperty(jenis)||boleh[jenis].indexOf(d.status)<0||!id)return {ok:false,pesan:'Perintah tidak sah.'};
    var r=baris(jenis),i=r.map(function(x){return String(x.id)}).indexOf(id);
    if(i<0)return {ok:false,pesan:'Kiriman ini sudah tidak ada.'};
    if(r[i].status===DIHAPUS)return {ok:false,pesan:'Iklan ini sudah dihapus pemiliknya.'};
    sheet(jenis).getRange(i+2,KOLOM[jenis].indexOf('status')+1).setValue(d.status);return {ok:true}}
  if(d.aksi==='nama'){
    var nn=baris('nama'),ni=nn.map(function(x){return String(x.kunci).slice(0,16)}).indexOf(id);
    if(['Layak',BLOKIR,'lepas'].indexOf(d.status)<0||id.length!==16)return {ok:false,pesan:'Perintah tidak sah.'};
    if(ni<0)return {ok:false,pesan:'Nama ini sudah tidak ada.'};
    if(d.status==='lepas'){sheet('nama').deleteRow(ni+2);return {ok:true}}
    sheet('nama').getRange(1,1,1,KOLOM.nama.length).setValues([KOLOM.nama]);sheet('nama').getRange(ni+2,KOLOM.nama.indexOf('status')+1).setValue(d.status);
    if(d.status===BLOKIR)baris('masukan').forEach(function(x,k){if(x.id&&intiNama(x.nama)===intiNama(nn[ni].nama))sheet('masukan').getRange(k+2,KOLOM.masukan.indexOf('status')+1).setValue(SEMBUNYI)});
    return {ok:true}}
  return {ok:false,pesan:'Perintah tidak dikenal.'}}
function doPost(e){
  var kunci=LockService.getScriptLock();kunci.waitLock(10000);
  try{
    var d=JSON.parse(e.postData.contents),now=new Date();
    if(d.jenis==='nama'){   // masuk dengan nama, tanpa kata sandi
      var nb=String(d.nama||'').trim().replace(/\s+/g,' ').slice(0,30),inti=intiNama(nb),punya=namaDari(d.kunci),semuaNama=baris('nama');
      if(!/^[0-9a-f]{32}$/.test(String(d.kunci)))return json({ok:false,pesan:'Kunci tidak sah.'});
      if(punya)return json({ok:true,nama:punya});
      if(inti.length<2||/\d{8,}|@/.test(nb))return json({ok:false,pesan:'Nama tidak bisa dipakai. Isi minimal 2 huruf, tanpa nomor telepon atau email.'});
      if(TERLARANG.test(nb)||NAMA_KHUSUS.indexOf(inti)>=0)return json({ok:false,pesan:'Nama ini tidak boleh dipakai. Coba nama lain.'});
      if(semuaNama.some(function(x){return intiNama(x.nama)===inti}))return json({ok:false,pesan:'Nama ini sudah dipakai pemain lain. Coba nama lain.'});
      if(semuaNama.filter(function(x){return now-new Date(x.waktu)<36e5}).length>=MAKS_PER_JAM*2)return json({ok:false,pesan:'Terlalu banyak pemain baru. Coba lagi nanti.'});
      sheet('nama').appendRow([now,teks(nb,30),teks(tandaKurasi('nama',d.kunci),32)]);return json({ok:true,nama:nb})}
    if(d.jenis==='masukan'){
      var pengirim=namaDari(d.kunci);if(!pengirim)return json({ok:false,masuk:true,pesan:'Masuk dengan nama dulu. Bila formulirnya belum muncul, muat ulang halaman ini.'});
      var ps=teks(d.pesan,600),nl=NILAI.test(d.nilai)?teks(d.nilai,40):'',nm=teks(pengirim,40),rt=teks(d.rute,200),mid=Utilities.getUuid().replace(/-/g,'').slice(0,12),induk=String(d.balas||''),ada=baris('masukan');
      if(induk){nl=rt='';if(!ps)return json({ok:false,pesan:'Tulis balasannya dulu.'});
        if(!ada.some(function(x){return String(x.id)===induk&&!x.balas&&masukanTampil(x)}))return json({ok:false,pesan:'Masukan yang dibalas sudah tidak ada.'});
        if(ada.some(function(x){return String(x.id)===induk&&intiNama(x.nama)===intiNama(pengirim)}))return json({ok:false,pesan:'Masukan sendiri tidak bisa dibalas.'})}
      if(!ps&&!nl)return json({ok:false,pesan:'Masukan kosong.'});
      if(TERLARANG.test(ps+' '+nm))return json({ok:false,pesan:'Masukan mengandung kata terlarang.'});
      if(ada.filter(function(x){return now-new Date(x.waktu)<36e5}).length>=MAKS_PER_JAM*2)return json({ok:false,pesan:'Terlalu banyak masukan baru. Coba lagi nanti.'});
      sheet('masukan').appendRow([now,rt,nl,ps,nm,TAYANG,teks(mid,20),teks(induk,20),0,0]);
      kabari(induk?'balasan baru sudah tampil':'masukan baru sudah tampil',[nm||'Tanpa nama',rt,nl,ps].filter(String).map(function(v){return v.replace(/^'/,'')}).join('\n'),'masukan',mid);
      return json({ok:true,masukan:masukanTayang()})}
    if(d.jenis==='jempol'){   // 1 = ke atas, -1 = ke bawah, 0 = dibatalkan; "lama" = pilihan sebelumnya di perangkat yang sama
      var baru=+d.nilai,lama=+d.lama||0,jm=baris('masukan'),ji=jm.map(function(x){return String(x.id)}).indexOf(String(d.id));
      if([-1,0,1].indexOf(baru)<0||[-1,0,1].indexOf(lama)<0)return json({ok:false,pesan:'Pilihan tidak sah.'});
      if(!d.id||ji<0||!masukanTampil(jm[ji]))return json({ok:false,pesan:'Masukan ini sudah tidak ada.'});
      var su=Math.max(0,(+jm[ji].suka||0)+(baru===1)-(lama===1)),ti=Math.max(0,(+jm[ji].tidak||0)+(baru===-1)-(lama===-1));
      sheet('masukan').getRange(ji+2,KOLOM.masukan.indexOf('suka')+1,1,2).setValues([[su,ti]]);return json({ok:true,suka:su,tidak:ti})}
    if(d.jenis==='kunjungan'){catatKunjungan(d);return json({ok:true,kunjung:jumlahKunjungan()})}
    if(d.jenis==='info')return json(kirimInfo(d));
    if(d.jenis==='kelola')return json(kelola(d));
    if(d.jenis==='kurasi')return json(kurasi(d));
    if(d.jenis==='lapor'){   // hanya kiriman yang ada; laporan berlebihan tidak disimpan supaya sheet tidak bisa dibanjiri
      var lapor=baris('lapor'),kode=String(d.id||'');
      if(!kode||!baris('iklan').concat(baris('masukan')).some(function(x){return String(x.id)===kode}))return json({ok:true});
      if(lapor.filter(function(x){return String(x.id)===kode}).length>=MAKS_LAPOR||lapor.filter(function(x){return now-new Date(x.waktu)<36e5}).length>=MAKS_PER_JAM*2)return json({ok:true});
      sheet('lapor').appendRow([now,teks(d.id,40),teks(d.nama,80)]);
      // pengelola tidak selalu berjaga: iklan yang belum diperiksa diturunkan sementara setelah beberapa laporan; yang sudah "Layak tayang" tidak
      var kena=baris('iklan'),k=kena.map(function(x){return String(x.id)}).indexOf(String(d.id)),jml=baris('lapor').filter(function(x){return String(x.id)===String(d.id)}).length;
      if(k>=0&&kena[k].status===OTOMATIS){var turun=jml>=LAPOR_TURUN;if(turun)sheet('iklan').getRange(k+2,KOL_STATUS).setValue(MENUNGGU);
        if(jml===1||turun)kabari((turun?'iklan diturunkan sementara':'iklan dilaporkan')+': '+kena[k].nama,'Jumlah laporan: '+jml+'\n'+kena[k].nama+' | '+kena[k].promo+' | '+kena[k].kontak,'iklan',String(d.id))}
      var ms=baris('masukan'),mk=ms.map(function(x){return String(x.id)}).indexOf(String(d.id));
      if(d.id&&mk>=0&&ms[mk].status===TAYANG){var mt=jml>=LAPOR_TURUN;if(mt)sheet('masukan').getRange(mk+2,KOLOM.masukan.indexOf('status')+1).setValue(MENUNGGU);
        if(jml===1||mt)kabari(mt?'masukan disembunyikan sementara':'masukan dilaporkan','Jumlah laporan: '+jml+'\n'+ms[mk].nama+': '+ms[mk].pesan,'masukan',String(d.id))}
      return json({ok:true})}
    if(d.jenis==='tinjau'){   // pratinjau untuk kurasi: butuh kode rahasia iklan, dari kolom "pratinjau"
      var t=baris('iklan').filter(function(x){return String(x.id)===String(d.id)&&String(x.token)===String(d.token)})[0];
      if(!t)return json({ok:false,pesan:'Iklan tidak ditemukan.'});
      var g=bacaGambar(t.id),dp=bacaGambar(t.id+'-depan');return json({ok:true,status:String(t.status),iklan:publik(t,!!g,!!dp),gambar:g,depan:dp})}
    if(d.jenis==='hapus'){
      var rows=baris('iklan');for(var i=0;i<rows.length;i++)if(String(rows[i].id)===String(d.id)&&String(rows[i].token)===String(d.token)){
        sheet('iklan').getRange(i+2,KOL_STATUS).setValue(DIHAPUS);return json({ok:true})}
      return json({ok:false,pesan:'Iklan tidak ditemukan.'})}
    if(d.jenis==='iklan'){
      var a=d.iklan||{},nama=teks(a.nama,60),promo=teks(a.promo,100),alamat=teks(a.alamat,150),kontak=teks(a.kontak,60),lat=+a.lat,lon=+a.lon,shopee=String(a.shopee||'').trim(),gambar=String(a.gambar||''),depan=String(a.depan||''),asal=teks(a.asal,80),jamBuka=String(a.buka||''),menu=teks(a.menu,1200),info=teks(a.info,400);
      if(!/^[a-z0-9]{6,40}$/i.test(a.id)||!/^[a-z0-9]{4,40}$/i.test(d.token))return json({ok:false,pesan:'Kode iklan tidak sah.'});
      if(shopee&&(shopee.length>500||!SHOPEE.test(shopee)))return json({ok:false,pesan:'Link harus dari Shopee (shopee.co.id atau shp.ee).'});
      if(gambar&&(gambar.length>SEL*3||!GAMBAR.test(gambar)))return json({ok:false,pesan:'Gambar tidak sah atau terlalu besar.'});
      if(!depan)return json({ok:false,pesan:'Foto depan toko wajib diisi.'});
      if(depan.length>SEL*3||!GAMBAR.test(depan))return json({ok:false,pesan:'Foto depan toko tidak sah atau terlalu besar.'});
      if(jamBuka&&!BUKA.test(jamBuka))return json({ok:false,pesan:'Jam buka tidak sah.'});
      if(!(nama&&promo&&alamat&&kontak))return json({ok:false,pesan:'Data belum lengkap.'});
      if(!(lat>-6.9&&lat<-5.8&&lon>106.2&&lon<107.4))return json({ok:false,pesan:'Titik di luar wilayah Jabodetabek.'});
      if(TERLARANG.test([nama,promo,alamat,kontak,shopee,menu,info].join(' ')))return json({ok:false,pesan:'Isi iklan mengandung kata terlarang.'});
      var semua=baris('iklan');
      if(semua.filter(function(x){return now-new Date(x.waktu)<36e5}).length>=MAKS_PER_JAM)return json({ok:false,pesan:'Terlalu banyak iklan baru. Coba lagi nanti.'});
      if(semua.some(function(x){return String(x.id)===String(a.id)}))return json({ok:false,pesan:'Iklan ini sudah terkirim.'});
      simpanGambar(a.id+'-depan',depan);if(gambar)simpanGambar(a.id,gambar);
      sheet('iklan').appendRow([now,teks(a.id,40),teks(d.token,40),nama,promo,alamat,kontak,[24,48,72].indexOf(+a.jam)>=0?+a.jam:24,lat,lon,teks(a.ikon,4),OTOMATIS,
        KATEGORI.indexOf(a.kategori)>=0?a.kategori:'Lainnya',teks(shopee,500),'=HYPERLINK("'+GAME+'#tinjau='+a.id+'.'+d.token+'")',jamBuka,menu,info,asal]);
      sheet('iklan').getRange(semua.length+2,KOL_STATUS).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList([OTOMATIS,MENUNGGU,LAYAK,TOLAK,DIHAPUS],true).setAllowInvalid(false).build());
      var bersih=function(v){return String(v).replace(/^'/,'')};
      kabari('iklan baru sudah tayang: '+bersih(nama),[['Nama',nama],['Promo',promo],['Alamat',alamat],['Kontak',kontak],['Shopee',shopee],['Jam buka',jamBuka],['Produk',menu],['Info lain',info],['Titik di peta',lat+', '+lon],['Asal lokasi',asal]].filter(function(x){return x[1]}).map(function(x){return x[0]+': '+bersih(x[1])}).join('\n')+'\nFoto depan toko bisa dilihat di tautan bawah.','iklan',String(a.id));
      return json({ok:true})}
    return json({ok:false,pesan:'Permintaan tidak dikenal.'});
  }finally{kunci.releaseLock()}
}
