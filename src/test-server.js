// Uji server.gs dengan tiruan Google Sheet (tanpa jaringan): node src/test-server.js
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const S={},prop={},rss={},surat=[];
// tiruan aturan Sheet: awalan ' = teks; teks mirip angka/tanggal/rumus diubah
const isi=v=>typeof v!=='string'?v:v[0]==="'"?v.slice(1):/^=HYPERLINK\("[^"]+"\)$/.test(v)?v.slice(12,-2):/^=/.test(v)?'#RUMUS':/^\d+-\d+$/.test(v)?new Date(0):v!==''&&!isNaN(v)?Number(v):v;
const lembar=n=>S[n]&&{deleteRow:i=>S[n].splice(i-1,1),appendRow:r=>S[n].push(r.map(isi)),setFrozenRows(){},getDataRange:()=>({getValues:()=>S[n].map(r=>[...r])}),
  getRange:(b,k,t,l)=>({setValue:v=>{S[n][b-1][k-1]=isi(v)},setValues:v=>v.forEach((r,i)=>r.forEach((x,j)=>{S[n][b-1+i][k-1+j]=isi(x)})),setDataValidation(){},getValues:()=>S[n].slice(b-1,b-1+(t||1)).map(r=>Array.from({length:l||1},(_,i)=>r[k-1+i]??''))}),getLastRow:()=>S[n].length};
const c=vm.createContext({SpreadsheetApp:{newDataValidation:()=>{const v={requireValueInList:()=>v,setAllowInvalid:()=>v,build:()=>v};return v},getActiveSpreadsheet:()=>({getUrl:()=>'SHEET',getSheetByName:lembar,insertSheet:n=>(S[n]=[],lembar(n))})},
  ContentService:{MimeType:{},createTextOutput:t=>({setMimeType:()=>t})},LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})},
  MailApp:{sendEmail:(k,j,i)=>surat.push({k,j,i})},Session:{getEffectiveUser:()=>({getEmail:()=>'pengelola'})},
  Utilities:{computeHmacSha256Signature:(t,k)=>[...new Int8Array(require('crypto').createHmac('sha256',k).update(t).digest())],getUuid:()=>'uuid'+Math.random().toString(36).slice(2,8)},PropertiesService:{getScriptProperties:()=>({getProperty:k=>prop[k],setProperty:(k,v)=>{prop[k]=v}})},
  UrlFetchApp:{fetch:u=>{if(!(u in rss))throw Error('mati');return{getResponseCode:()=>200,getContentText:()=>rss[u]}}}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'server.gs'),'utf8'),c);
const get=()=>JSON.parse(c.doGet()).ads,gbr=id=>JSON.parse(c.doGet({parameter:{gambar:id}})).gambar,post=d=>JSON.parse(c.doPost({postData:{contents:JSON.stringify(d)}}));
const foto='data:image/jpeg;base64,/9j/'+'A'.repeat(44973)+'+=/1'.replace('=','B')+'C'.repeat(60000);   // potongan sel ke-2 dimulai di tengah
const iklan={id:'12345678',nama:'Uji',promo:'10-12',alamat:'=1+1',kontak:'081234567890',jam:48,lat:-6.2,lon:106.8,ikon:'☕',kategori:'Jasa',shopee:'https://shopee.co.id/toko?a=1',buka:'Setiap hari 08.00–21.00',menu:'=Nasi uduk | 15000\nEs teh | 5000',info:'0812',depan:foto};
assert.deepStrictEqual(get(),[]);
assert(post({jenis:'iklan',iklan:{...iklan,gambar:foto},token:'0099'}).ok);
assert.equal(S.iklan[1][14],'https://andreassandhi.github.io/Intermoda-DKI-Jakarta-2027/#tinjau=12345678.0099');
{const t=post({jenis:'tinjau',id:iklan.id,token:'0099'});assert(t.ok&&t.gambar===foto&&t.depan===foto&&t.status==='Tayang otomatis')}
assert(!post({jenis:'tinjau',id:iklan.id,token:'salah'}).ok);
const status=v=>{S.iklan[1][11]=v};
assert.equal(S.iklan[1][11],'Tayang otomatis');assert.equal(get().length,1);assert.equal(gbr(iklan.id),foto);   // langsung tampil
status('Menunggu');assert.deepStrictEqual(get(),[]);assert.equal(gbr(iklan.id),'');assert.equal(gbr(iklan.id+'-depan'),'');  // disembunyikan pengelola: gambar pun tidak bocor
status('Tidak layak');assert.deepStrictEqual(get(),[]);status('Layak tayang');
assert.deepStrictEqual(get(),[{...iklan,gambar:true,depan:true}]);assert.equal(gbr(iklan.id+'-depan'),foto);assert.equal(gbr(iklan.id),foto);assert.equal(gbr('id'),'');                                             // kembali utuh, nol depan tetap, tanpa '
assert(!post({jenis:'iklan',iklan,token:'xxxx'}).ok);                                 // id ganda
assert(!post({jenis:'iklan',iklan:{...iklan,id:'bbbbbb',nama:'Slot gacor'},token:'xxxx'}).ok);
assert(!post({jenis:'iklan',iklan:{...iklan,id:'cccccc',lat:0},token:'xxxx'}).ok);
assert(!post({jenis:'iklan',iklan:{...iklan,id:'dddddd',kontak:' '},token:'xxxx'}).ok);
const tolak=(ubah,pesan,token='xxxx')=>{const j=post({jenis:'iklan',iklan:{...iklan,id:'eeeeee',...ubah},token});assert(!j.ok&&j.pesan.includes(pesan),pesan)};
tolak({shopee:'https://shopee.co.id.jahat.com/x'},'Shopee');tolak({shopee:'https://shopee.co.id@jahat.com'},'Shopee');tolak({shopee:'javascript:alert(1)'},'Shopee');
tolak({gambar:'data:image/svg+xml;base64,AAAA'},'Gambar');tolak({gambar:'data:image/jpeg;base64,/9j/'+'A'.repeat(140000)},'Gambar');
tolak({depan:''},'wajib');tolak({depan:'data:image/svg+xml;base64,AAAA'},'depan toko');tolak({id:'a")&IMPORTXML("'},'Kode');tolak({},'Kode','x")');tolak({buka:'kapan saja'},'Jam buka');tolak({menu:'Chip poker'},'terlarang');
{const k=f=>fs.readFileSync(path.join(__dirname,f),'utf8').match(/BUKA ?= ?(\/\^.+?\$\/);/)[1].replace(/[()]/g,'');assert.equal(k('page.html'),k('server.gs'))}   // pola jam buka sama
{const h=fs.readFileSync(path.join(__dirname,'page.html'),'utf8'),k=t=>t.match(/KATEGORI ?= ?(\[[^\]]+\])/)[1];assert.equal(k(h),k(fs.readFileSync(path.join(__dirname,'server.gs'),'utf8')))}   // daftar kategori sama
assert(!post({jenis:'hapus',id:iklan.id,token:'99'}).ok);assert.equal(get().length,1); // token salah
assert(post({jenis:'hapus',id:iklan.id,token:'0099'}).ok);assert.equal(get().length,0);
const msk=()=>JSON.parse(c.doGet({parameter:{masukan:'1'}})).masukan;
S.masukan||=[['waktu','rute','nilai','pesan','nama','status','id','balas','suka','tidak']];S.masukan.push([new Date(),'UJI','5','lama']);assert.deepEqual(msk(),[]);   // masukan lama tetap privat
const K=x=>x.repeat(32),daftar=(nama,kunci)=>post({jenis:'nama',nama,kunci});
assert(daftar(' Budi ',K('a')).ok);assert.equal(S.nama[1][1],'Budi');assert.notEqual(S.nama[1][2],K('a'));assert(daftar('Ani',K('b')).ok);                      // kunci asli tidak disimpan
for(const n of['Budi','budi','B u-d i','ＢＵＤＩ'])assert(daftar(n,K('c')).pesan.includes('sudah dipakai'),n);                                                        // satu nama satu pemain
assert.equal(daftar('Lain',K('a')).nama,'Budi');for(const n of['x','Admin','a@b.co','081234567890','slot gacor','👍👍'])assert(!daftar(n,K('c')).ok,n);assert(!daftar('Cici','pendek').ok);assert.equal(S.nama.length,3);
assert(post({jenis:'masukan',pesan:'halo',nama:'Budi'}).masuk);assert(post({jenis:'masukan',pesan:'halo',nama:'Budi',kunci:K('c')}).masuk);                    // tanpa masuk tidak bisa mengirim atau menyamar
{const j=post({jenis:'masukan',kunci:K('a'),rute:'1',nilai:'5 · Sangat membantu',pesan:'=bagus, hubungi 0812-3456-7890 atau a@b.co',nama:'Palsu'});assert(j.ok);const[m]=msk();assert(post({jenis:'masukan',kunci:K('a'),pesan:'x',balas:m.id}).pesan.includes('sendiri'));assert.deepEqual(j.masukan,[m]);assert.equal(m.nilai,5);assert.equal(m.nama,'Budi');assert.equal(m.pesan,'=bagus, hubungi [nomor disamarkan] atau [email disamarkan]');
 const b=x=>post({jenis:'masukan',kunci:K('b'),pesan:'setuju',nama:'Ani',nilai:'5 · x',balas:x});assert(b(m.id).ok);let t=msk();assert.equal(t.length,1);assert.deepEqual(t[0].balasan.map(x=>[x.nama,x.pesan,x.nilai]),[['Ani','setuju',0]]);
 assert(!b('tidakada').ok);assert(!b(t[0].balasan[0].id).ok);assert(post({jenis:'masukan',kunci:K('b'),balas:m.id}).pesan.includes('Tulis'));          // balasan hanya satu tingkat dan wajib berisi
 const J=(nilai,lama)=>{const j=post({jenis:'jempol',id:m.id,nilai,lama});return[j.suka,j.tidak]};assert.deepEqual(J(1,0),[1,0]);assert.deepEqual(J(1,0),[2,0]);assert.deepEqual(J(-1,1),[1,1]);assert.deepEqual(J(0,-1),[1,0]);assert.deepEqual(J(0,-1),[1,0]);assert.equal(msk()[0].suka,1);
 assert(!post({jenis:'jempol',id:m.id,nilai:9}).ok);assert(!post({jenis:'jempol',id:'',nilai:1}).ok);
 const L=()=>post({jenis:'lapor',id:t[0].balasan[0].id});L();L();assert.equal(msk()[0].balasan.length,1);L();assert.equal(msk()[0].balasan.length,0);surat.push(surat.find(x=>x.j.includes('masukan baru')));
 const k=surat.at(-1).i.match(/#kurasi=(\w+)\.(\w+)\.(\w+)/).slice(1);assert.equal(k[0],'masukan');assert(!post({jenis:'kurasi',apa:k[0],id:k[1],kunci:'0'.repeat(32),putusan:'tolak'}).ok);
 assert.equal(post({jenis:'kurasi',apa:k[0],id:k[1],kunci:k[2],putusan:'layak'}).status,'Layak tayang');assert.equal(msk().length,1);assert.equal(post({jenis:'kurasi',apa:k[0],id:k[1],kunci:k[2],putusan:'tolak'}).status,'Sembunyi');assert.deepEqual(msk(),[]);assert(post({jenis:'masukan',kunci:K('a'),pesan:'slot gacor'}).pesan.includes('terlarang'))}
assert(!post({jenis:'masukan'}).ok);
assert(post({jenis:'lapor',id:'a',nama:'b'}).ok);assert.equal((S.lapor||[]).slice(1).filter(r=>String(r[1]).replace(/^'/,'')==='a').length,0);   // laporan untuk kiriman yang tidak ada tidak disimpan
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
// kiriman warga, email kurasi, laporan, dan penghitung
{const wib=n=>new Date(Date.now()+n*864e5+7*36e5).toISOString().slice(0,10),info=()=>JSON.parse(c.doGet({parameter:{info:'1'}})).berita.filter(x=>x.kiriman),kode=s=>s.i.match(/#kurasi=(\w+)\.(\w+)\.([0-9a-f]{32})/).slice(1);
 const x={jenis:'acara',judul:'Festival Buku Jakarta di Lapangan Banteng',sampai:wib(5),url:'https://news.detik.com/kiriman/1'},kirim=u=>post({jenis:'info',info:{...x,...u}});
 let n=surat.length;assert.deepEqual(kirim({}),{ok:true,tayang:true});assert.equal(info().length,1);assert.equal(surat.length,n+1);
 assert(!kirim({}).ok);assert(!kirim({url:'http://a.id/x'}).ok);assert(!kirim({url:'javascript:alert(1)'}).ok);assert(!kirim({url:'https://a.id/2',sampai:wib(-1)}).ok);assert(!kirim({url:'https://a.id/2',sampai:wib(200)}).ok);assert(!kirim({url:'https://a.id/2',jenis:'x'}).ok);assert(!kirim({url:'https://a.id/2',judul:'Slot gacor malam ini'}).ok);
 assert.deepEqual(kirim({url:'https://detik.com.jahat.id/1'}),{ok:true,tayang:false});assert.deepEqual(kirim({url:'https://jahatdetik.com/1',judul:'=1+1 judul panjang'}),{ok:true,tayang:false});assert.equal(info().length,1);   // tidak dikenal: menunggu
 const [apa,id,kunci]=kode(surat.at(-1));assert(!post({jenis:'kurasi',apa,id,kunci:'0'.repeat(32),putusan:'layak'}).ok);assert(!post({jenis:'kurasi',apa:'iklan',id,kunci}).ok);assert.equal(info().length,1);
 assert.equal(post({jenis:'kurasi',apa,id,kunci}).status,'Menunggu');assert.equal(post({jenis:'kurasi',apa,id,kunci,putusan:'layak'}).status,'Tayang');assert.equal(info().length,2);assert.equal(post({jenis:'kurasi',apa,id,kunci,putusan:'tolak'}).status,'Sembunyi');assert.equal(info().length,1);
 S.info.find(r=>r[8]==='kiriman')[3]=wib(-1);assert.equal(info().length,0);                       // lewat tanggal: hilang sendiri
 n=surat.length;assert(post({jenis:'iklan',iklan:{...iklan,id:'surat1'},token:'abcd'}).ok);assert.equal(surat.length,n+1);assert(!surat.at(-1).i.includes("'"));const q=kode(surat.at(-1));assert.deepEqual(q.slice(0,2),['iklan','surat1']);
 const L=()=>post({jenis:'lapor',id:'surat1',nama:'x'}),ada=()=>get().some(a=>a.id==='surat1');L();L();assert(ada());L();assert(!ada());                        // 3 laporan: turun sementara
 assert.equal(post({jenis:'kurasi',apa:q[0],id:q[1],kunci:q[2],putusan:'layak'}).status,'Layak tayang');L();L();L();assert(ada());                 // sudah diperiksa: laporan tidak menurunkan
 n=surat.length;c.ringkasanHarian();assert.equal(surat.length,n+1);
 for(let i=0;i<60;i++)c.kabari('a','b','info','c');assert(surat.length<=40);
 assert.deepEqual(JSON.parse(c.doGet()).kunjung,{kunjungan:0,pengunjung:0,hariIni:0});post({jenis:'kunjungan',baru:true,harian:true});post({jenis:'kunjungan'});S.kunjungan.splice(1,0,['2026-01-01',7,5,4]);
 assert.deepEqual(post({jenis:'kunjungan',harian:true}).kunjung,{kunjungan:10,pengunjung:5,hariIni:2});assert.equal(S.kunjungan.length,3)}
{const kunci='7'.repeat(64),k=(aksi,d={})=>post({jenis:'kelola',aksi,kunci,...d}),K=x=>x.repeat(32);assert.match(c.KELOLA,/^[0-9a-f]{64}$/);assert(!k('daftar').ok);   // kunci salah ditolak
 const asli=c.KELOLA;c.KELOLA=c.sidikKelola(kunci);assert(!post({jenis:'kelola',aksi:'daftar'}).ok);
 post({jenis:'nama',nama:'Nakal',kunci:K('9')});post({jenis:'masukan',kunci:K('9'),pesan:'tes kurasi'});const mid=msk()[0].id;post({jenis:'iklan',iklan:{...iklan,id:'kurasi01'},token:'0099'});
 let t=k('daftar');assert(t.ok&&t.iklan.some(x=>x.id==='kurasi01')&&t.info);assert(!JSON.stringify(t).includes('0099'));assert(!JSON.stringify(t).includes(S.nama.at(-1)[2]));                       // kode hapus iklan & sidik nama tidak ikut
 const n=t.nama.at(-1);assert.deepEqual([n.nama,n.jumlah,n.status],['Nakal',1,'Belum dicek']);assert.equal(k('gambar',{id:'kurasi01'}).depan,foto);
 assert(k('status',{apa:'iklan',id:'kurasi01',status:'Tidak layak'}).ok);assert(!get().some(x=>x.id==='kurasi01'));assert(k('status',{apa:'iklan',id:'kurasi01',status:'Layak tayang'}).ok);assert(get().some(x=>x.id==='kurasi01'));
 for(const d of[{apa:'iklan',id:'kurasi01',status:'Tayang'},{apa:'nama',id:n.id,status:'Layak'},{apa:'iklan',id:'x',status:'Tidak layak'},{apa:'masukan',id:'',status:'Sembunyi'},{apa:'iklan',id:iklan.id,status:'Layak tayang'}])assert(!k('status',d).ok);
 assert(k('nama',{id:n.id,status:'Diblokir'}).ok);assert(!msk().some(x=>x.id===mid));assert(post({jenis:'masukan',kunci:K('9'),pesan:'lagi'}).masuk);assert(!post({jenis:'nama',nama:'nakal',kunci:K('8')}).ok);   // diblokir: tidak bisa mengirim, nama tetap terkunci
 assert(k('nama',{id:n.id,status:'lepas'}).ok);assert(post({jenis:'nama',nama:'nakal',kunci:K('8')}).ok);assert(!k('hapus').ok);
 const u=(apa,id,isi)=>k('ubah',{apa,id,isi}),pub=()=>JSON.parse(c.doGet());                                  // ubah & sembunyikan iklan, afiliasi, contoh
 const pi={...iklan,nama:'Uji Baru',promo:'10-12',kategori:'Jasa',kontak:'0812',menu:'=A | 1'};assert(u('iklan','kurasi01',pi).ok);const ub=get().find(x=>x.id==='kurasi01');assert.deepEqual([ub.nama,ub.promo,ub.kontak,ub.menu,ub.lat],['Uji Baru','10-12','0812','=A | 1',iklan.lat]);
 for(const x of[{nama:''},{kategori:'X'},{buka:'pagi'},{shopee:'https://jahat.com'}])assert(!u('iklan','kurasi01',{...pi,...x}).ok);assert(!u('iklan','tidakada',pi).ok);assert(!u('nama','x',{}).ok);
 S.referal=[c.KOLOM.referal.slice(),['https://s.shopee.co.id/a','Tas',118300,'Toko A','Fashion','','',''],['https://jahat.com/a','X','','','','','','']];
 const r=k('daftar').referal;assert.deepEqual(r.map(x=>x.status),['Tayang','Data belum sah']);assert.equal(r[0].harga,'Rp118.300');
 assert(k('status',{apa:'referal',id:r[0].id,status:'Sembunyi'}).ok);assert.equal(pub().ref.length,0);assert(k('status',{apa:'referal',id:r[0].id,status:'Tayang'}).ok);assert.equal(pub().ref.length,1);
 assert(u('referal',r[0].id,{...r[0],produk:'Tas baru',link:'https://s.shopee.co.id/z'}).ok);assert.equal(pub().ref[0].nama,'Tas baru');assert(!u('referal',r[0].id,r[0]).ok);assert(!u('referal','1|https://jahat.com/a',r[1]).ok);
 assert.deepEqual(pub().contoh,[]);assert(k('status',{apa:'contoh',id:'Kopi',status:'Sembunyi'}).ok);assert(pub().contoh[0].sembunyi);assert(k('status',{apa:'contoh',id:'Kopi',status:'Tayang'}).ok);
 assert(u('contoh','Kopi',{nama:'Kopi B',promo:'P',kategori:'Jasa'}).ok);assert.deepEqual(pub().contoh,[{id:'Kopi',nama:'Kopi B',promo:'P',kategori:'Jasa',sembunyi:false}]);assert(!k('status',{apa:'contoh',id:'',status:'Tayang'}).ok);c.KELOLA=asli;S.nama.pop();S.iklan.pop();S.masukan.pop()}
if(require.main===module)console.log('server OK');
module.exports={konteks:c,S,surat,prop,get:p=>c.doGet({parameter:p}),post:t=>c.doPost({postData:{contents:t}})};   // untuk uji halaman secara lokal
