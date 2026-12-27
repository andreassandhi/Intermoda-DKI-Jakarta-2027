// Server gratis untuk iklan self-service & masukan: Google Apps Script yang menempel pada Google Sheet.
// Pasang: Google Sheet baru > Ekstensi > Apps Script > tempel file ini > Deploy > New deployment > Web app
//   Execute as: Me · Who has access: Anyone. Salin URL /exec ke "server" di src/kontak.json.
// Setelah ditempel, pilih fungsi "siapkan" lalu klik Run sekali.
// Kurasi: iklan baru berstatus "Menunggu" dan TIDAK tampil. Pilih "Layak tayang" di kolom "status" untuk menayangkan.
var KOLOM = {iklan:['waktu','id','token','nama','promo','alamat','kontak','jam','lat','lon','ikon','status','kategori','shopee','pratinjau'],
             masukan:['waktu','rute','nilai','pesan'], lapor:['waktu','id','nama'], gambar:['id','b1','b2','b3']};
var KOL_STATUS = KOLOM.iklan.indexOf('status')+1;
var GAME = 'https://andreassandhi.github.io/Intermoda-DKI-Jakarta-2027/';
var KATEGORI = ['Makanan & Minuman','Fashion','Kecantikan & Kesehatan','Elektronik & Servis','Jasa','Oleh-oleh & Kerajinan','Rumah Tangga','Lainnya'];   // samakan dengan src/page.html
var SHOPEE = /^https:\/\/([a-z0-9-]+\.)*(shopee\.co\.id|shope\.ee|shp\.ee)(\/[^\s"'<>\\]*)?$/i;
var GAMBAR = /^data:image\/(jpeg;base64,\/9j\/|webp;base64,UklGR)[A-Za-z0-9+\/]+=*$/, SEL = 45000;   // satu sel Sheet maksimal 50.000 huruf, jadi gambar dibagi 3 sel
var MENUNGGU='Menunggu', LAYAK='Layak tayang', TOLAK='Tidak layak', DIHAPUS='Dihapus pemilik';
var TAYANG_HARI = 30, MAKS_PER_JAM = 30;
var TERLARANG = /(slot|gacor|judi|togel|casino|kasino|poker|maxwin|bokep|porn|pinjol|open\s*bo|narkoba)/i;

function sheet(n){var ss=SpreadsheetApp.getActiveSpreadsheet(),s=ss.getSheetByName(n);
  if(!s){s=ss.insertSheet(n);s.appendRow(KOLOM[n])}return s}
function baris(n){return sheet(n).getDataRange().getValues().slice(1).map(function(r){
  var o={};KOLOM[n].forEach(function(k,i){o[k]=r[i]});return o})}
function json(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
// potong panjang & simpan sebagai teks murni: tanda ' mencegah rumus, nol depan nomor HP hilang, dan "10-12" jadi tanggal
function teks(v,n){v=String(v==null?'':v).trim().slice(0,n);return v?"'"+v:v}

// Jalankan SEKALI dari editor Apps Script: buat semua lembar + email ringkasan harian ke akun Anda
function siapkan(){
  Object.keys(KOLOM).forEach(function(n){var s=sheet(n);s.getRange(1,1,1,KOLOM[n].length).setValues([KOLOM[n]]);s.setFrozenRows(1)});
  ScriptApp.getProjectTriggers().forEach(function(t){if(t.getHandlerFunction()==='ringkasanHarian')ScriptApp.deleteTrigger(t)});
  ScriptApp.newTrigger('ringkasanHarian').timeBased().everyDays(1).atHour(7).create();
}
// email hanya dikirim bila ada iklan yang menunggu kurasi, atau laporan/masukan baru dalam 24 jam terakhir
function ringkasanHarian(){
  var batas=Date.now()-864e5,baru=function(n){return baris(n).filter(function(x){return new Date(x.waktu).getTime()>batas})};
  var iklan=baris('iklan').filter(function(x){return x.status===MENUNGGU}),lapor=baru('lapor'),masukan=baru('masukan');
  if(!(iklan.length+lapor.length+masukan.length))return;
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(),'Kurasi game Intermoda: '+iklan.length+' iklan menunggu, '+lapor.length+' laporan, '+masukan.length+' masukan baru',
    iklan.map(function(a){return '- ['+a.kategori+'] '+a.nama+' | '+a.promo+' | '+a.alamat+' | '+a.kontak+'\n  Lihat: '+a.pratinjau}).join('\n')+'\n\nBuka sheet: '+SpreadsheetApp.getActiveSpreadsheet().getUrl()+'\nKolom "status": pilih "Layak tayang" atau "Tidak layak".');
}

// gambar disimpan terpisah supaya daftar iklan tetap ringan; hanya dibaca saat iklannya dibuka
function idGambar(){var s=sheet('gambar');return s.getRange(1,1,s.getLastRow(),1).getValues().map(function(r){return String(r[0])})}
function bacaGambar(id){var i=idGambar().indexOf(String(id));return i<1?'':sheet('gambar').getRange(i+1,2,1,3).getValues()[0].join('')}
function doGet(e){
  var batas=Date.now()-TAYANG_HARI*864e5,p=e&&e.parameter||{};
  var tayang=baris('iklan').filter(function(a){return a.status===LAYAK&&new Date(a.waktu).getTime()>batas});
  if(p.gambar)return json({gambar:tayang.some(function(a){return String(a.id)===p.gambar})?bacaGambar(p.gambar):''});
  var ada=tayang.length?idGambar():[];
  return json({ads:tayang.map(function(a){return publik(a,ada.indexOf(String(a.id))>0)})});
}
function publik(a,gambar){
    return {id:String(a.id),nama:String(a.nama),promo:String(a.promo),alamat:String(a.alamat),kontak:String(a.kontak),jam:+a.jam,lat:+a.lat,lon:+a.lon,ikon:String(a.ikon),
      kategori:String(a.kategori||'Lainnya'),shopee:String(a.shopee||''),gambar:gambar};
}
function doPost(e){
  var kunci=LockService.getScriptLock();kunci.waitLock(10000);
  try{
    var d=JSON.parse(e.postData.contents),now=new Date();
    if(d.jenis==='masukan'){
      if(!teks(d.pesan,600)&&!teks(d.nilai,40))return json({ok:false,pesan:'Masukan kosong.'});
      sheet('masukan').appendRow([now,teks(d.rute,200),teks(d.nilai,40),teks(d.pesan,600)]);return json({ok:true})}
    if(d.jenis==='lapor'){sheet('lapor').appendRow([now,teks(d.id,40),teks(d.nama,80)]);return json({ok:true})}
    if(d.jenis==='tinjau'){   // pratinjau untuk kurasi: butuh kode rahasia iklan, dari kolom "pratinjau"
      var t=baris('iklan').filter(function(x){return String(x.id)===String(d.id)&&String(x.token)===String(d.token)})[0];
      if(!t)return json({ok:false,pesan:'Iklan tidak ditemukan.'});
      var g=bacaGambar(t.id);return json({ok:true,status:String(t.status),iklan:publik(t,!!g),gambar:g})}
    if(d.jenis==='hapus'){
      var rows=baris('iklan');for(var i=0;i<rows.length;i++)if(String(rows[i].id)===String(d.id)&&String(rows[i].token)===String(d.token)){
        sheet('iklan').getRange(i+2,KOL_STATUS).setValue(DIHAPUS);return json({ok:true})}
      return json({ok:false,pesan:'Iklan tidak ditemukan.'})}
    if(d.jenis==='iklan'){
      var a=d.iklan||{},nama=teks(a.nama,60),promo=teks(a.promo,100),alamat=teks(a.alamat,150),kontak=teks(a.kontak,60),lat=+a.lat,lon=+a.lon,shopee=String(a.shopee||'').trim(),gambar=String(a.gambar||'');
      if(!/^[a-z0-9]{6,40}$/i.test(a.id)||!/^[a-z0-9]{4,40}$/i.test(d.token))return json({ok:false,pesan:'Kode iklan tidak sah.'});
      if(shopee&&(shopee.length>500||!SHOPEE.test(shopee)))return json({ok:false,pesan:'Link harus dari Shopee (shopee.co.id atau shp.ee).'});
      if(gambar&&(gambar.length>SEL*3||!GAMBAR.test(gambar)))return json({ok:false,pesan:'Gambar tidak sah atau terlalu besar.'});
      if(!(nama&&promo&&alamat&&kontak))return json({ok:false,pesan:'Data belum lengkap.'});
      if(!(lat>-6.9&&lat<-5.8&&lon>106.2&&lon<107.4))return json({ok:false,pesan:'Titik di luar wilayah Jabodetabek.'});
      if(TERLARANG.test([nama,promo,alamat,kontak,shopee].join(' ')))return json({ok:false,pesan:'Isi iklan mengandung kata terlarang.'});
      var semua=baris('iklan');
      if(semua.filter(function(x){return now-new Date(x.waktu)<36e5}).length>=MAKS_PER_JAM)return json({ok:false,pesan:'Terlalu banyak iklan baru. Coba lagi nanti.'});
      if(semua.some(function(x){return String(x.id)===String(a.id)}))return json({ok:false,pesan:'Iklan ini sudah terkirim.'});
      if(gambar)sheet('gambar').appendRow([teks(a.id,40)].concat([0,1,2].map(function(i){return teks(gambar.slice(i*SEL,(i+1)*SEL),SEL)})));
      sheet('iklan').appendRow([now,teks(a.id,40),teks(d.token,40),nama,promo,alamat,kontak,[24,48,72].indexOf(+a.jam)>=0?+a.jam:24,lat,lon,teks(a.ikon,4),MENUNGGU,
        KATEGORI.indexOf(a.kategori)>=0?a.kategori:'Lainnya',teks(shopee,500),'=HYPERLINK("'+GAME+'#tinjau='+a.id+'.'+d.token+'")']);
      sheet('iklan').getRange(semua.length+2,KOL_STATUS).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList([MENUNGGU,LAYAK,TOLAK,DIHAPUS],true).setAllowInvalid(false).build());
      return json({ok:true})}
    return json({ok:false,pesan:'Permintaan tidak dikenal.'});
  }finally{kunci.releaseLock()}
}
