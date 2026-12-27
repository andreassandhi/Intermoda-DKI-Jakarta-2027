// Uji server.gs dengan tiruan Google Sheet (tanpa jaringan): node src/test-server.js
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const S={};
// tiruan aturan Sheet: awalan ' = teks; teks mirip angka/tanggal/rumus diubah
const isi=v=>typeof v!=='string'?v:v[0]==="'"?v.slice(1):/^=HYPERLINK\("[^"]+"\)$/.test(v)?v.slice(12,-2):/^=/.test(v)?'#RUMUS':/^\d+-\d+$/.test(v)?new Date(0):v!==''&&!isNaN(v)?Number(v):v;
const lembar=n=>S[n]&&{appendRow:r=>S[n].push(r.map(isi)),setFrozenRows(){},getDataRange:()=>({getValues:()=>S[n].map(r=>[...r])}),
  getRange:(b,k,t,l)=>({setValue:v=>{S[n][b-1][k-1]=v},setDataValidation(){},getValues:()=>S[n].slice(b-1,b-1+(t||1)).map(r=>Array.from({length:l||1},(_,i)=>r[k-1+i]??''))}),getLastRow:()=>S[n].length};
const c=vm.createContext({SpreadsheetApp:{newDataValidation:()=>{const v={requireValueInList:()=>v,setAllowInvalid:()=>v,build:()=>v};return v},getActiveSpreadsheet:()=>({getSheetByName:lembar,insertSheet:n=>(S[n]=[],lembar(n))})},
  ContentService:{MimeType:{},createTextOutput:t=>({setMimeType:()=>t})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'server.gs'),'utf8'),c);
const get=()=>JSON.parse(c.doGet()).ads,gbr=id=>JSON.parse(c.doGet({parameter:{gambar:id}})).gambar,post=d=>JSON.parse(c.doPost({postData:{contents:JSON.stringify(d)}}));
const iklan={id:'12345678',nama:'Uji',promo:'10-12',alamat:'=1+1',kontak:'081234567890',jam:48,lat:-6.2,lon:106.8,ikon:'☕',kategori:'Jasa',shopee:'https://shopee.co.id/toko?a=1'};
const foto='data:image/jpeg;base64,/9j/'+'A'.repeat(44973)+'+=/1'.replace('=','B')+'C'.repeat(60000);   // potongan sel ke-2 dimulai di tengah
assert.deepStrictEqual(get(),[]);
assert(post({jenis:'iklan',iklan:{...iklan,gambar:foto},token:'0099'}).ok);
assert.equal(gbr(iklan.id),'');                                                    // gambar belum dikurasi tidak bocor
assert.equal(S.iklan[1][14],'https://andreassandhi.github.io/Intermoda-DKI-Jakarta-2027/#tinjau=12345678.0099');
{const t=post({jenis:'tinjau',id:iklan.id,token:'0099'});assert(t.ok&&t.gambar===foto&&t.status==='Menunggu')}
assert(!post({jenis:'tinjau',id:iklan.id,token:'salah'}).ok);
const status=v=>{S.iklan[1][11]=v};
assert.equal(S.iklan[1][11],'Menunggu');assert.deepStrictEqual(get(),[]);            // belum dikurasi = tidak tampil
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
if(require.main===module)console.log('server OK');
module.exports={S,get:p=>c.doGet({parameter:p}),post:t=>c.doPost({postData:{contents:t}})};   // untuk uji halaman secara lokal
