// Uji server.gs dengan tiruan Google Sheet (tanpa jaringan): node src/test-server.js
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const S={},prop={},rss={};
// tiruan aturan Sheet: awalan ' = teks; teks mirip angka/tanggal/rumus diubah
const isi=v=>typeof v!=='string'?v:v[0]==="'"?v.slice(1):/^=HYPERLINK\("[^"]+"\)$/.test(v)?v.slice(12,-2):/^=/.test(v)?'#RUMUS':/^\d+-\d+$/.test(v)?new Date(0):v!==''&&!isNaN(v)?Number(v):v;
const lembar=n=>S[n]&&{deleteRow:i=>S[n].splice(i-1,1),appendRow:r=>S[n].push(r.map(isi)),setFrozenRows(){},getDataRange:()=>({getValues:()=>S[n].map(r=>[...r])}),
  getRange:(b,k,t,l)=>({setValue:v=>{S[n][b-1][k-1]=v},setDataValidation(){},getValues:()=>S[n].slice(b-1,b-1+(t||1)).map(r=>Array.from({length:l||1},(_,i)=>r[k-1+i]??''))}),getLastRow:()=>S[n].length};
const c=vm.createContext({SpreadsheetApp:{newDataValidation:()=>{const v={requireValueInList:()=>v,setAllowInvalid:()=>v,build:()=>v};return v},getActiveSpreadsheet:()=>({getSheetByName:lembar,insertSheet:n=>(S[n]=[],lembar(n))})},
  ContentService:{MimeType:{},createTextOutput:t=>({setMimeType:()=>t})},LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})},
  Utilities:{getUuid:()=>'uuid'+Math.random().toString(36).slice(2,8)},PropertiesService:{getScriptProperties:()=>({getProperty:k=>prop[k],setProperty:(k,v)=>{prop[k]=v}})},
  UrlFetchApp:{fetch:u=>{if(!(u in rss))throw Error('mati');return{getResponseCode:()=>200,getContentText:()=>rss[u]}}}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'server.gs'),'utf8'),c);
const get=()=>JSON.parse(c.doGet()).ads,gbr=id=>JSON.parse(c.doGet({parameter:{gambar:id}})).gambar,post=d=>JSON.parse(c.doPost({postData:{contents:JSON.stringify(d)}}));
const iklan={id:'12345678',nama:'Uji',promo:'10-12',alamat:'=1+1',kontak:'081234567890',jam:48,lat:-6.2,lon:106.8,ikon:'☕',kategori:'Jasa',shopee:'https://shopee.co.id/toko?a=1'};
const foto='data:image/jpeg;base64,/9j/'+'A'.repeat(44973)+'+=/1'.replace('=','B')+'C'.repeat(60000);   // potongan sel ke-2 dimulai di tengah
assert.deepStrictEqual(get(),[]);
assert(post({jenis:'iklan',iklan:{...iklan,gambar:foto},token:'0099'}).ok);
assert.equal(S.iklan[1][14],'https://andreassandhi.github.io/Intermoda-DKI-Jakarta-2027/#tinjau=12345678.0099');
{const t=post({jenis:'tinjau',id:iklan.id,token:'0099'});assert(t.ok&&t.gambar===foto&&t.status==='Tayang otomatis')}
assert(!post({jenis:'tinjau',id:iklan.id,token:'salah'}).ok);
const status=v=>{S.iklan[1][11]=v};
assert.equal(S.iklan[1][11],'Tayang otomatis');assert.equal(get().length,1);assert.equal(gbr(iklan.id),foto);   // langsung tampil
status('Menunggu');assert.deepStrictEqual(get(),[]);assert.equal(gbr(iklan.id),'');  // disembunyikan pengelola: gambar pun tidak bocor
status('Tidak layak');assert.deepStrictEqual(get(),[]);status('Layak tayang');
assert.deepStrictEqual(get(),[{...iklan,gambar:true}]);assert.equal(gbr(iklan.id),foto);assert.equal(gbr('id'),'');                                             // kembali utuh, nol depan tetap, tanpa '
assert(!post({jenis:'iklan',iklan,token:'xxxx'}).ok);                                 // id ganda
assert(!post({jenis:'iklan',iklan:{...iklan,id:'bbbbbb',nama:'Slot gacor'},token:'xxxx'}).ok);
assert(!post({jenis:'iklan',iklan:{...iklan,id:'cccccc',lat:0},token:'xxxx'}).ok);
assert(!post({jenis:'iklan',iklan:{...iklan,id:'dddddd',kontak:' '},token:'xxxx'}).ok);
const tolak=(ubah,pesan,token='xxxx')=>{const j=post({jenis:'iklan',iklan:{...iklan,id:'eeeeee',...ubah},token});assert(!j.ok&&j.pesan.includes(pesan),pesan)};
tolak({shopee:'https://shopee.co.id.jahat.com/x'},'Shopee');tolak({shopee:'https://shopee.co.id@jahat.com'},'Shopee');tolak({shopee:'javascript:alert(1)'},'Shopee');
tolak({gambar:'data:image/svg+xml;base64,AAAA'},'Gambar');tolak({gambar:'data:image/jpeg;base64,/9j/'+'A'.repeat(140000)},'Gambar');
tolak({id:'a")&IMPORTXML("'},'Kode');tolak({},'Kode','x")');
{const h=fs.readFileSync(path.join(__dirname,'page.html'),'utf8'),k=t=>t.match(/KATEGORI ?= ?(\[[^\]]+\])/)[1];assert.equal(k(h),k(fs.readFileSync(path.join(__dirname,'server.gs'),'utf8')))}   // daftar kategori sama
assert(!post({jenis:'hapus',id:iklan.id,token:'99'}).ok);assert.equal(get().length,1); // token salah
assert(post({jenis:'hapus',id:iklan.id,token:'0099'}).ok);assert.equal(get().length,0);
assert(post({jenis:'masukan',rute:'1',nilai:'5',pesan:'bagus'}).ok);assert(!post({jenis:'masukan'}).ok);
assert(post({jenis:'lapor',id:'a',nama:'b'}).ok);
// tautan afiliasi pengelola
{const ref=()=>JSON.parse(c.doGet()).ref,g='https://down-id.img.susercontent.com/file/id-1_a';assert.deepEqual(ref(),[]);
 S.referal.push(['https://s.shopee.co.id/a','Tas',118300,'Toko A','Fashion','Bandung',g,''],['https://jahat.com/a','X','','','','','',''],['https://s.shopee.co.id/b','Topi','Rp5.000','','','','https://jahat.com/file/x','Tayang'],['https://s.shopee.co.id/c','Baju','','','','','','Sembunyi']);
 assert.deepEqual(ref().map(x=>[x.nama,x.promo,x.kota,x.gambar]),[['Tas','Rp118.300','Bandung',g],['Topi','Rp5.000','','']]);
 const r=/GAMBAR_SHOPEE ?= ?(\/.+?\/i);/;assert.equal(fs.readFileSync(path.join(__dirname,'page.html'),'utf8').match(r)[1],fs.readFileSync(path.join(__dirname,'server.gs'),'utf8').match(r)[1])}
// berita otomatis
{const hari=n=>new Date(Date.now()+n*864e5),wib=n=>new Date(hari(n).getTime()+7*36e5).toISOString().slice(0,10),info=()=>JSON.parse(c.doGet({parameter:{info:'1'}}));
 const it=(judul,url,n=0,isi='')=>`<item><title><![CDATA[${judul}]]></title><link>${url}</link><description>${isi}</description><pubDate>${hari(n).toUTCString()}</pubDate></item>`,D='https://news.detik.com/berita/';
 assert.deepEqual(info(),{berita:[],diperbarui:''});
 rss[D+'rss']='<rss>'+[it('Jalan Sudirman Jakarta Ditutup untuk Car Free Night &amp; Konser',D+'d-1?utm=x'),it('Jalan Sudirman Jakarta Ditutup untuk Car Free Night, Konser',D+'d-2'),
  it('Konser di Jakarta, Dua Orang Tewas, Cek Lokasi',D+'d-3'),it('Midnight Sale Mal di Surabaya',D+'d-4'),it('Festival Kopi Digelar di Monas Jakarta',"javascript:alert(1)"),it('Festival Teh Digelar di Monas Jakarta','https://jahat.com/x'),
  it('Tarif Transjakarta =HYPERLINK Berubah',D+'d-5',-2),it('Jadwal MRT Jakarta Diperpanjang Lama Sekali',D+'d-6',-6)].join('')+'</rss>';
 c.perbaruiInfo();let b=info().berita;                                                // media lain mati, tetap jalan
 assert.deepEqual(b.map(x=>x.url),[D+'d-1',D+'d-5']);assert.equal(b[0].judul,'Jalan Sudirman Jakarta Ditutup untuk Car Free Night & Konser');assert.equal(b[0].jenis,'jalan');assert.equal(b[0].sampai,wib(3));
 assert(info().diperbarui);c.perbaruiInfo();assert.equal(info().berita.length,2);      // tidak dobel
 S.info[1][7]='Sembunyi';c.perbaruiInfo();assert.deepEqual(info().berita.map(x=>x.url),[D+'d-5']);
 S.info[2][3]=wib(-1);S.info.push(['m','acara','Acara buatan pengelola',hari(5),'https://contoh.id/a','Pengelola','','Tayang','']);assert.deepEqual(info().berita.map(x=>x.sampai),[wib(5)]);
 rss[D+'rss']='<rss></rss>';c.perbaruiInfo();assert.deepEqual(S.info.slice(1).map(x=>x[4]),[D+'d-1','https://contoh.id/a']);   // yang lewat dihapus dari Sheet
 const T=(s,t)=>c.sampaiTanggal(s,new Date(t),'acara');
 assert.equal(T('Kamis (31/12/2026)','2026-12-24T05:00:00Z'),'2026-12-31');assert.equal(T('acara 2 Januari','2026-12-24T05:00:00Z'),'2027-01-02');assert.equal(T('Minggu (27/12)','2026-12-27T05:00:00Z'),'2027-01-03');}
if(require.main===module)console.log('server OK');
module.exports={S,get:p=>c.doGet({parameter:p}),post:t=>c.doPost({postData:{contents:t}})};   // untuk uji halaman secara lokal
