// Uji server.gs dengan tiruan Google Sheet (tanpa jaringan): node src/test-server.js
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const S={};
// tiruan aturan Sheet: awalan ' = teks; teks mirip angka/tanggal/rumus diubah
const isi=v=>typeof v!=='string'?v:v[0]==="'"?v.slice(1):/^=/.test(v)?'#RUMUS':/^\d+-\d+$/.test(v)?new Date(0):v!==''&&!isNaN(v)?Number(v):v;
const lembar=n=>S[n]&&{appendRow:r=>S[n].push(r.map(isi)),setFrozenRows(){},getDataRange:()=>({getValues:()=>S[n].map(r=>[...r])}),
  getRange:(b,k)=>({setValue:v=>{S[n][b-1][k-1]=v},setDataValidation(){}})};
const c=vm.createContext({SpreadsheetApp:{newDataValidation:()=>{const v={requireValueInList:()=>v,setAllowInvalid:()=>v,build:()=>v};return v},getActiveSpreadsheet:()=>({getSheetByName:lembar,insertSheet:n=>(S[n]=[],lembar(n))})},
  ContentService:{MimeType:{},createTextOutput:t=>({setMimeType:()=>t})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'server.gs'),'utf8'),c);
const get=()=>JSON.parse(c.doGet()).ads,post=d=>JSON.parse(c.doPost({postData:{contents:JSON.stringify(d)}}));
const iklan={id:'12345678',nama:'Uji',promo:'10-12',alamat:'=1+1',kontak:'081234567890',jam:48,lat:-6.2,lon:106.8,ikon:'☕'};
assert.deepStrictEqual(get(),[]);
assert(post({jenis:'iklan',iklan,token:'0099'}).ok);
const status=v=>{S.iklan[1][11]=v};
assert.equal(S.iklan[1][11],'Menunggu');assert.deepStrictEqual(get(),[]);            // belum dikurasi = tidak tampil
status('Tidak layak');assert.deepStrictEqual(get(),[]);status('Layak tayang');
assert.deepStrictEqual(get(),[iklan]);                                             // kembali utuh, nol depan tetap, tanpa '
assert(!post({jenis:'iklan',iklan,token:'x'}).ok);                                 // id ganda
assert(!post({jenis:'iklan',iklan:{...iklan,id:'b',nama:'Slot gacor'},token:'x'}).ok);
assert(!post({jenis:'iklan',iklan:{...iklan,id:'c',lat:0},token:'x'}).ok);
assert(!post({jenis:'iklan',iklan:{...iklan,id:'d',kontak:' '},token:'x'}).ok);
assert(!post({jenis:'hapus',id:iklan.id,token:'99'}).ok);assert.equal(get().length,1); // token salah
assert(post({jenis:'hapus',id:iklan.id,token:'0099'}).ok);assert.equal(get().length,0);
assert(post({jenis:'masukan',rute:'1',nilai:'5',pesan:'bagus'}).ok);assert(!post({jenis:'masukan'}).ok);
assert(post({jenis:'lapor',id:'a',nama:'b'}).ok);
console.log('server OK');
