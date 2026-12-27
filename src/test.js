const E=require('./engine.js'),assert=require('assert');
// skrip di halaman jadi harus sah (salah kutip di page.html membuat seluruh halaman kosong)
for(const[,s]of require('fs').readFileSync(__dirname+'/../index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g))new(require('vm').Script)(s);
const f=(a,d='2027-01-02')=>E.fare(a.map(([m,km,start])=>({m,km,start})),d);
assert.equal(f([['mikro',3],['mikro',3]]).net,2000);                     // kartu 1
assert.deepEqual(f([['mikro',2],['nonbrt',3],['brt',4]]).charges,[2000,3000,0]); // 2
assert.deepEqual(f([['tjd',30],['brt',5]]).charges,[10000,0]);           // 3
assert.deepEqual(f([['mikro',1],['lrt',1]]).charges,[2000,1000]);        // 4
assert.deepEqual(f([['tjd',58],['mrt',7]]).charges,[10000,0]);           // 5
let r=f([['mrt',15],['brt',2]]);assert.deepEqual([r.paid,r.cashback,r.net],[14000,7250,6750]);// 6
assert.deepEqual(f([['brt',2],['mrt',15]]).charges,[5000,1750]);         // 7
r=f([['mrt',15],['tjd',30]]);assert.deepEqual([r.paid,r.cashback,r.net],[14000,4000,10000]); // MRT dulu, lalu Transjabodetabek: batas 10.000
{const sh=E.fare([{m:'brt',r:'1',km:5},{m:'tjd',r:'SH2',km:35},{m:'brt',r:'1',km:5}],'2027-01-02');assert.deepEqual(sh.charges,[5000,15000,0]);assert.equal(sh.luar,15000)} // Transbandara di luar integrasi
assert.equal(f([['brt',5,0],['brt',5,200]]).net,10000);                  // lewat 3 jam
assert.equal(f([['brt',5],['brt',5]],'2026-12-27').net,3500);
assert.equal(f([['brt',5],['mrt',5]],'2026-12-31').net,2);
assert.equal(f([['lrtj',24.4]]).net,10000);                              // Sabtu: batas 10.000
assert.equal(f([['lrtj',24.4]],'2027-01-04').net,20000);                 // Senin: batas 20.000
// tabel resmi Kemenhub 18 Agustus 2023 (jam sibuk hari kerja, sebelum batas maksimal)
for(const[a,b,t]of[['Dukuh Atas','Cawang',11300],['Dukuh Atas','Halim',13400],['Harjamukti','Cawang',14800],['Harjamukti','Halim',17600],['Jatimulya','Cawang',16900],['Jatimulya','Halim',14800],['Cawang','Halim',7100],['Dukuh Atas','Jatimulya',20000],['Dukuh Atas','Harjamukti',20000]])assert.equal(E.jbdFare(E.jbdKm(a,b),'2027-01-04',480),t);
assert.equal(E.jbdFare(24.4,'2027-01-04',600),10000);                    // Senin pukul 10.00: di luar jam sibuk
assert.equal(E.jbdFare(24.4,'2027-01-01',480),10000);                    // libur nasional
assert.deepEqual([359,360,539,540,959,960,1199,1200].map(m=>E.sibuk('2027-01-04',m)),[false,true,true,false,false,true,true,false]);
assert.equal(E.sibuk('2027-01-03',1440+420),true);                       // berangkat Minggu, naik Senin 07.00
assert.equal(f([['lrtj',3]],'2027-01-02').net,6400);
assert.deepEqual(f([['brt',5],['lrtj',3]]).charges,[5000,6400]);         // tidak terintegrasi
assert.equal(f([['lrtj',3]],'2026-12-31').net,Math.min(20000,6400));     // tidak ikut promo Rp1
assert.equal(f([['krl',20]]).net,3000);
assert.equal(f([['krl',54.6]]).net,6000);
assert.equal(f([['krl',20],['krl',10]]).net,4000);                        // pindah lin = satu perjalanan
assert.deepEqual(f([['brt',5],['krl',10]]).charges,[5000,3000]);
assert.equal(f([['krl',10]],'2026-12-31').net,3000);
const bnd=(a,b,d='2027-01-02')=>E.fare([{m:'bandara',km:30,ends:[a,b]}],d).net;
assert.equal(bnd('Bogor','Soekarno-Hatta'),85000);
assert.equal(bnd('Soekarno-Hatta','Batu Ceper'),35000);
assert.equal(bnd('Manggarai','Soekarno-Hatta','2026-12-31'),85000);       // tidak ikut promo Rp1
// jadwal: bus tiap 10 menit 05.00-22.00 hari kerja, halte ke-1 berjarak 5 menit dari awal
const bus={t:[0,300],j:[[31,18000,79200,600]]},naik=(l,s,m,d=0)=>E.berikut(l,s,m,d)?.naik;
assert.equal(naik(bus,0,600),605);                                       // tunggu rata-rata setengah jarak
assert.equal(naik(bus,1,290),305);                                       // sebelum buka: bus pertama 05.00 + 5 menit
assert.equal(naik(bus,0,230),undefined);                                 // tunggu lebih dari 60 menit
assert.equal(naik(bus,0,1319),1320);assert.equal(naik(bus,0,1321),undefined);assert.equal(naik(bus,1,1321),1325);
assert.equal(naik(bus,0,600,5),undefined);                               // Sabtu tidak jalan
assert.equal(E.terakhir(bus,1,0,0),1325);assert.equal(E.pertama(bus,1,0,0),305);
const malam={t:[0,1800],j:[[127,0,86399,1200]]};
assert.equal(naik(malam,1,5),15);assert.equal(E.terakhir(malam,1,0,0),null); // bus 24 jam lewat tengah malam
const lewat={t:[0,5400],j:[[16,82800,82800,0]]};                         // Jumat 23.00, tiba di halte ini Sabtu 00.30
assert.equal(naik(lewat,1,10,5),30);assert.equal(naik(lewat,1,10,4),undefined);assert.equal(naik(lewat,1,1450,4),1470);
assert.equal(E.hariKe('2027-01-02'),5);assert.equal(E.hariKe('2027-01-04'),0);
// jalur rahasia Ampera: urutan rute tetap ada di data, dan Ampera 1/2 tidak tertukar
E.prepare(JSON.parse(require('fs').readFileSync(__dirname+'/data.json')));
const satu=[['13','brt',3655,7441],['8','brt',2602,2930],['6H','nonbrt',2930,41]],dua=[['13','brt',3655,7229],['6V','brt',7229,7470],['6H','nonbrt',7470,42]];
for(const x of[satu,dua]){const o=E.rangkai(x,'2027-01-04',480);assert.equal(o.legs.length,3);assert(o.min>30&&o.min<240,o.min);assert.equal(o.fare.paid,5000)}
assert.equal(E.rangkai([['6H','nonbrt',2930,42]],'2027-01-04',480),null);assert(E.rangkai([['6H','nonbrt',7470,41]],'2027-01-04',480).legs[0].stops.includes(2930)); // Ampera 1 baru dilewati setelah berputar di Lebak Bulus
{const D=E.data(),brt=new Set(D.lines.filter(l=>l.m==='brt').flatMap(l=>l.s)),L=D.lines.find(l=>l.r==='S61'&&l.s.filter(p=>brt.has(p)).length>2),h=L.s.filter(p=>brt.has(p)),luar=L.s.find(p=>!brt.has(p)),t=(a,b,d='2027-01-02')=>E.fare([{m:'tjd',r:'S61',km:9,stops:[a,b]}],d).net;
assert.equal(t(h[0],h[2]),5000);assert.equal(t(luar,h[0]),10000);assert.equal(t(h[0],h[2],'2026-12-27'),3500)} // Transjabodetabek antarhalte BRT = tarif BRT
// macet: hanya hari kerja, hanya angkutan jalan raya, 2 kali lebih lama
assert.deepEqual([359,360,479,480,1019,1020,1199,1200].map(m=>E.macet('2027-01-04',m)),[false,true,true,false,false,true,true,false]);
assert(!E.macet('2027-01-02',420));assert(!E.macet('2027-01-01',420));assert(E.macet('2027-01-03',1440+420));   // Sabtu, libur nasional, lewat tengah malam ke Senin
{const L=m=>({m,t:[0,1200]}),k=E.konteks('2027-01-04'),z=(m,p)=>Math.round(E.lamaRuas(L(m),0,p,k)*10)/10;
assert.deepEqual([z('brt',600),z('brt',400),z('mikro',1100),z('mrt',400),z('krl',400),z('brt',470),z('brt',350)],[20,40,40,20,20,25,30])}   // keluar/masuk jam macet di tengah ruas
{const D=E.data(),l=(r,m)=>D.lines.find(x=>x.r===r&&x.m===m),n=(x,s,m,d)=>E.berikut(x,s,m,E.konteks(d))?.naik;
assert(n(l('6A','brt')||l('1A','nonbrt'),0,600,'2027-01-01'));assert.equal(n(l('1K','royal'),0,400,'2027-01-01'),undefined);assert(n(l('1K','royal'),0,400,'2027-01-04'));      // libur: Royaltrans tidak jalan
assert(n(l('1A','nonbrt'),0,60,'2027-01-01'));assert.equal(n(l('1A','nonbrt'),0,60,'2027-01-02'),undefined);assert(n(l('M','mrt'),0,60,'2027-01-01'));assert.equal(n(l('M','mrt'),0,150,'2027-01-01'),undefined);   // malam Tahun Baru sampai 02.00
assert(n(l('10C','nonbrt'),0,600,'2027-01-06'));assert.equal(n(l('10C','nonbrt'),0,600,'2027-01-07'),undefined);
assert.equal(new Set(D.lines.filter(x=>['royal','wisata'].includes(x.m)).map(x=>x.r)).size,13);assert(l('JAK.110B','mikro')&&l('11B','nonbrt'))}
assert.deepEqual(f([['brt',5],['wisata',3],['brt',5]]).charges,[5000,0,0]);assert.equal(E.fare([{m:'royal',r:'S14',km:9},{m:'royal',r:'1K',km:9}],'2026-12-31').net,55000);
// simulasi kendaraan: ada saat jam operasi, kosong di luar jam, lebih banyak saat macet, dan pilihan yang tampil tidak berganti
{const D=E.data(),ls=(m,r)=>D.lines.filter(l=>l.m===m&&l.r===r),S=E.konteks('2027-01-04'),mrt=ls('mrt',D.lines.find(l=>l.m==='mrt').r),n=(x,T,k=S)=>E.armada(x,T,k).length;
assert(n(mrt,600)>5);assert.equal(n(mrt,180),0);assert.equal(n(ls('mikro','JAK.110B'),600,E.konteks('2027-01-03')),0);
const b=ls('nonbrt','6H');assert(n(b,1199)>n(b,720)*1.2);
const x=E.armada(b,600,S),y=new Set(E.armada(b,601,S,3).map(v=>v.id));for(const v of x)assert(v.t[0]<=600&&v.t.at(-1)>600&&v.t.every((q,i)=>!i||q>v.t[i-1]));
assert(E.armada(b,600,S,3).filter(v=>v.t.at(-1)>601).every(v=>y.has(v.id)))}
// rute yang libur atau belum jalan diarahkan ke waktu terdekat yang benar-benar ada kendaraannya
{const D=E.data(),by={};for(const l of D.lines)(by[l.m+'|'+l.r]??=[]).push(l);
assert(E.liburHariIni(by['royal|1K'],'2027-01-02'));assert(!E.liburHariIni(by['royal|1K'],'2027-01-04'));assert.equal(E.adaLagi(by['royal|1K'],'2027-01-02',600).tgl,'2027-01-04');
assert.equal(E.adaLagi(by['nonbrt|6H'],'2027-01-02',150).tgl,'2027-01-02');assert.equal(E.adaLagi(by['nonbrt|10C'],'2027-01-08',600),null);
for(const r in by){const n=E.adaLagi(by[r],'2027-01-02',600);assert(n&&E.armada(by[r],n.jam,E.konteks(n.tgl)).length,r)}}
// tantangan berlevel: tempatnya ada, targetnya bisa dicapai, dan mulai level 2 ada pilihan yang gagal
{const D=E.data(),ada=new Set(D.lines.flatMap(l=>l.s)),cari=n=>D.places.findIndex((p,i)=>p[0]===n&&ada.has(i));
E.TAHAP.slice(0,-1).forEach((x,i)=>{const a=cari(x.dari),b=cari(x.ke);assert(a>=0&&b>=0,x.n);const o=E.options(a,b,x.d,x.j),y=o.map(x.cek);assert(y.includes(true),x.n);assert(!i||y.includes(false),x.n+' tanpa pilihan')})}
console.log('tarif OK');
// info akhir tahun: isian lengkap, tautan https, dan halte benar-benar dilayani
{const I=require('./info.json').butir,D=require('./data.json'),ada=new Set(D.lines.flatMap(l=>l.s).map(i=>D.places[i][0]));
for(const x of I){assert(['acara','jalan','angkutan','belanja','wisata'].includes(x.k),x.n);assert(x.n&&x.w&&x.t&&x.i&&x.s,x.n);assert(/^https:\/\/[^\s"]+$/.test(x.u),x.n);assert(/^\d{4}-\d\d-\d\d$/.test(x.sampai),x.n);assert(!x.halte||(ada.has(x.halte)&&x.tgl),x.n)}}
E.prepare(require('./data.json'));const D=require('./data.json');
const id=n=>{const i=D.places.findIndex(p=>p[0]===n);if(i<0)console.log('MISSING',n);return i};
for(const[a,b]of [['Lebak Bulus','Monas 1'],['Kalideres','Stasiun LRT Velodrome'],['Term. Depok','Stasiun MRT Bundaran HI'],['Tanjung Priok','Blok M'],['Pasar Minggu','Ancol'],['Term. Kampung Melayu','Grogol'],['Stasiun LRT Jabodebek Harjamukti','Stasiun LRT Jabodebek Dukuh Atas'],['Stasiun LRT Jabodebek Jatimulya','Stasiun MRT Bundaran HI'],['Stasiun KRL Bogor','Stasiun MRT Bundaran HI'],['Stasiun KRL Tangerang','Stasiun KRL Bekasi'],['Stasiun KRL Bogor','Stasiun KA Bandara Soekarno-Hatta'],['Lebak Bulus','Stasiun KA Bandara Soekarno-Hatta']]){
  const t=Date.now();const o=E.options(id(a),id(b),'2027-01-02');console.log(a,'->',b,Date.now()-t,'ms');
  for(const x of o)console.log('  ',x.tag,Math.round(x.min),'mnt',x.legs.map(l=>l.m+':'+l.r+' '+l.km.toFixed(1)).join(' > '),x.fare.net);
}
