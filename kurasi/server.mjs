// Kurasi lokal: node kurasi/server.mjs lalu buka http://127.0.0.1:8790
// Hanya bisa dibuka dari laptop ini. Data diambil langsung dari Google Sheet lewat Apps Script, tidak disimpan di laptop.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomBytes,createHmac} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const SINI=path.dirname(fileURLToPath(import.meta.url)),PORT=+process.env.KURASI_PORT||8790,ALAMAT=`127.0.0.1:${PORT}`;
const FOLDER=process.env.KURASI_FOLDER||path.join(os.homedir(),'.intermoda-kurasi'),BERKAS=path.join(FOLDER,'kunci.txt');
// kunci pengelola dibuat sekali, hanya ada di laptop ini (di luar repo). Server hanya menyimpan sidiknya (KELOLA di src/server.gs)
if(!fs.existsSync(BERKAS)){fs.mkdirSync(FOLDER,{recursive:true});fs.writeFileSync(BERKAS,randomBytes(32).toString('hex'),{mode:0o600,flag:'wx'})}
const KUNCI=fs.readFileSync(BERKAS,'utf8').trim(),SIDIK=createHmac('sha256','intermoda-kelola').update(KUNCI).digest('hex');
if(process.argv.includes('--sidik')){console.log(SIDIK);process.exit()}
const TUJUAN=process.env.KURASI_TUJUAN||JSON.parse(fs.readFileSync(path.join(SINI,'../src/kontak.json'),'utf8')).server;
if(!/^(https:\/\/script\.google\.com\/|http:\/\/127\.0\.0\.1:)/.test(TUJUAN))throw Error('Alamat server tidak dikenal');
const AKSI=['daftar','gambar','status','nama','ubah'];
const contoh=()=>JSON.parse(fs.readFileSync(path.join(SINI,'../src/iklan.json'),'utf8'));   // iklan contoh ada di dalam game; server hanya menyimpan perubahannya
const kirim=(r,kode,isi,jenis='application/json')=>{r.writeHead(kode,{'content-type':jenis+';charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY',
  'content-security-policy':"default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';connect-src 'self';img-src data: https://*.susercontent.com;base-uri 'none';form-action 'none';frame-ancestors 'none'"});r.end(typeof isi==='string'?isi:JSON.stringify(isi))};
http.createServer(async(q,r)=>{try{
  if(q.headers.host!==ALAMAT&&q.headers.host!==`localhost:${PORT}`)return kirim(r,403,{pesan:'Ditolak'});
  if(q.method==='GET'&&q.url==='/')return kirim(r,200,fs.readFileSync(path.join(SINI,'halaman.html'),'utf8'),'text/html');
  if(q.method!=='POST'||q.url!=='/api')return kirim(r,404,{pesan:'Tidak ada'});
  if(q.headers.origin!==`http://${q.headers.host}`||q.headers['x-kurasi']!=='1')return kirim(r,403,{pesan:'Ditolak'});   // situs lain tidak bisa memakai program ini
  let b='';for await(const d of q){b+=d;if(b.length>1e4)return kirim(r,413,{pesan:'Terlalu besar'})}
  const d=JSON.parse(b);if(!AKSI.includes(d.aksi))return kirim(r,400,{pesan:'Perintah tidak dikenal'});
  const j=await fetch(TUJUAN,{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify({jenis:'kelola',aksi:d.aksi,apa:d.apa,id:d.id,status:d.status,isi:d.isi,kunci:KUNCI}),signal:AbortSignal.timeout(40000)}).then(x=>x.json());
  if(d.aksi==='daftar'&&j.ok){const u=j.contoh||[];j.contoh=contoh().map(a=>{const g=u.find(x=>x.id===a.nama)||{};return{id:a.nama,nama:g.nama||a.nama,promo:g.promo||a.promo,kategori:g.kategori||a.kategori,daerah:a.daerah.join(', '),status:g.sembunyi?'Sembunyi':'Tayang'}})}
  kirim(r,200,j);
}catch(e){if(!r.headersSent)kirim(r,502,{ok:false,pesan:'Server Google belum bisa dihubungi. Coba lagi.'})}}).listen(PORT,'127.0.0.1',()=>console.log(`Kurasi siap: http://${ALAMAT}`));
