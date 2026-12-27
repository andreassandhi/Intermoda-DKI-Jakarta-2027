// Server gratis untuk iklan self-service & masukan: Google Apps Script yang menempel pada Google Sheet.
// Pasang: Google Sheet baru > Ekstensi > Apps Script > tempel file ini > Deploy > New deployment > Web app
//   Execute as: Me · Who has access: Anyone. Salin URL /exec ke "server" di src/kontak.json.
// Iklan tayang tanpa persetujuan. Untuk menurunkan iklan: isi kolom "sembunyi" (apa saja) atau hapus barisnya.
var KOLOM = {iklan:['waktu','id','token','nama','promo','alamat','kontak','jam','lat','lon','ikon','sembunyi'],
             masukan:['waktu','rute','nilai','pesan'], lapor:['waktu','id','nama']};
var TAYANG_HARI = 30, MAKS_PER_JAM = 30;
var TERLARANG = /(slot|gacor|judi|togel|casino|kasino|poker|maxwin|bokep|porn|pinjol|open\s*bo|narkoba)/i;

function sheet(n){var ss=SpreadsheetApp.getActiveSpreadsheet(),s=ss.getSheetByName(n);
  if(!s){s=ss.insertSheet(n);s.appendRow(KOLOM[n])}return s}
function baris(n){return sheet(n).getDataRange().getValues().slice(1).map(function(r){
  var o={};KOLOM[n].forEach(function(k,i){o[k]=r[i]});return o})}
function json(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}
// potong panjang & cegah isian dibaca sebagai rumus spreadsheet
function teks(v,n){v=String(v==null?'':v).trim().slice(0,n);return /^[=+\-@]/.test(v)?"'"+v:v}

function doGet(){
  var batas=Date.now()-TAYANG_HARI*864e5;
  return json({ads:baris('iklan').filter(function(a){return !a.sembunyi&&new Date(a.waktu).getTime()>batas}).map(function(a){
    return {id:String(a.id),nama:String(a.nama),promo:String(a.promo),alamat:String(a.alamat),kontak:String(a.kontak),jam:+a.jam,lat:+a.lat,lon:+a.lon,ikon:String(a.ikon)}})});
}
function doPost(e){
  var kunci=LockService.getScriptLock();kunci.waitLock(10000);
  try{
    var d=JSON.parse(e.postData.contents),now=new Date();
    if(d.jenis==='masukan'){
      if(!teks(d.pesan,600)&&!teks(d.nilai,40))return json({ok:false,pesan:'Masukan kosong.'});
      sheet('masukan').appendRow([now,teks(d.rute,200),teks(d.nilai,40),teks(d.pesan,600)]);return json({ok:true})}
    if(d.jenis==='lapor'){sheet('lapor').appendRow([now,teks(d.id,40),teks(d.nama,80)]);return json({ok:true})}
    if(d.jenis==='hapus'){
      var rows=baris('iklan');for(var i=0;i<rows.length;i++)if(String(rows[i].id)===String(d.id)&&String(rows[i].token)===String(d.token)){
        sheet('iklan').getRange(i+2,KOLOM.iklan.length).setValue('dihapus pemasang');return json({ok:true})}
      return json({ok:false,pesan:'Iklan tidak ditemukan.'})}
    if(d.jenis==='iklan'){
      var a=d.iklan||{},nama=teks(a.nama,60),promo=teks(a.promo,100),alamat=teks(a.alamat,150),kontak=teks(a.kontak,60),lat=+a.lat,lon=+a.lon;
      if(!(nama&&promo&&alamat&&kontak))return json({ok:false,pesan:'Data belum lengkap.'});
      if(!(lat>-6.9&&lat<-5.8&&lon>106.2&&lon<107.4))return json({ok:false,pesan:'Titik di luar wilayah Jabodetabek.'});
      if(TERLARANG.test([nama,promo,alamat,kontak].join(' ')))return json({ok:false,pesan:'Isi iklan mengandung kata terlarang.'});
      var semua=baris('iklan');
      if(semua.filter(function(x){return now-new Date(x.waktu)<36e5}).length>=MAKS_PER_JAM)return json({ok:false,pesan:'Terlalu banyak iklan baru. Coba lagi nanti.'});
      if(semua.some(function(x){return String(x.id)===String(a.id)}))return json({ok:false,pesan:'Iklan ini sudah terkirim.'});
      sheet('iklan').appendRow([now,teks(a.id,40),teks(d.token,40),nama,promo,alamat,kontak,[24,48,72].indexOf(+a.jam)>=0?+a.jam:24,lat,lon,teks(a.ikon,4),'']);
      return json({ok:true})}
    return json({ok:false,pesan:'Permintaan tidak dikenal.'});
  }finally{kunci.releaseLock()}
}
