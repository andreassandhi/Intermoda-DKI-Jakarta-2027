// ===== MESIN TARIF & RUTE =====
const MODE={mikro:['Mikrotrans','#38bdf8','#04263a'],nonbrt:['TJ Non-BRT','#f59e0b','#2b1a00'],brt:['TransJakarta BRT','#0b2e6f'],tjd:['Transjabodetabek','#7c3aed'],mrt:['MRT Jakarta','#15803d'],lrt:['LRT Jakarta','#dc2626'],lrtj:['LRT Jabodebek','#db2777'],krl:['KRL Commuter Line','#92400e'],bandara:['KA Bandara Soetta','#0d9488'],royal:['Royaltrans','#86198f'],wisata:['Bus Wisata','#be185d']};
const REL=['lrtj','krl','bandara'],LUAR=[...REL,'royal','wisata']; // di luar tarif integrasi, dibayar terpisah
// Royaltrans (GTFS Transjakarta, November 2026): Rp20.000, S14 Rp35.000. Tidak ditemukan sumber bahwa ia ikut integrasi atau promo Rp1. Bus wisata gratis
const royalFare=l=>l.r==='S14'?35000:20000;
// Transbandara (nomor SH2, Blok M - Bandara) tidak ikut tarif integrasi (paparan Pemprov DKI Desember 2026); Rp15.000 sejak 1 September 2026 (Kepgub 685/2026).
// Belum ada sumber apakah ikut promo Rp1, jadi tetap Rp15.000
const TRANSBANDARA=15000,transbandara=l=>l.m==='tjd'&&l.r==='SH2',diLuar=l=>LUAR.includes(l.m)||transbandara(l);
const PROMO=['2026-12-24','2026-12-25','2026-12-31','2027-01-01'];
const NEWDATE='2027-01-02';
const rail=m=>m==='mrt'||m==='lrt';
// PERKIRAAN tarif MRT tunggal: Rp3.000 - Rp14.000 sebanding jarak
const mrtFare=km=>Math.min(14000,3000+Math.round(km*11/15.7)*1000);
const integrated=km=>Math.min(10000,2500+Math.round(km*250/50)*50);
const plain=l=>l.m==='mikro'?2000:(l.m==='brt'||l.m==='nonbrt')?5000:l.m==='tjd'?10000:l.m==='mrt'?mrtFare(l.km):5000;

// LRT Jabodebek (KAI) dibayar terpisah: tidak ditemukan sumber bahwa ia masuk tarif integrasi DKI
// Kemenhub (KM 67/2023): Rp5.000 km pertama + Rp700/km. Maksimal Rp20.000 hanya pada jam sibuk hari kerja (06.00-08.59 dan 16.00-19.59); selain itu Rp10.000
// libur nasional yang jatuh di hari kerja (SKB 3 Menteri 15 September 2026, setneg.go.id); cuti bersama tidak dihitung
const LIBUR=['2026-12-25',...['01-01','01-05','03-08','03-10','03-11','03-26','05-06','05-17','05-20','06-01','08-17'].map(x=>'2027-'+x)];
const sibuk=(date,menit)=>{const m=Math.floor(menit)%1440,t=new Date(date+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+Math.floor(menit/1440));
  return ![0,6].includes(t.getUTCDay())&&!LIBUR.includes(t.toISOString().slice(0,10))&&(m>=360&&m<540||m>=960&&m<1200)};
// jarak tarif resmi antarstasiun (km) dari rilis Kemenhub 18 Agustus 2023; pasangan lain memakai panjang lintasan di data
const JBD_KM={'Dukuh Atas|Jatimulya':28,'Dukuh Atas|Harjamukti':25,'Harjamukti|Jatimulya':33,'Cawang|Dukuh Atas':10,'Dukuh Atas|Halim':13,'Cawang|Harjamukti':15,'Halim|Harjamukti':19,'Cawang|Jatimulya':18,'Halim|Jatimulya':15,'Cawang|Halim':4};
const jbdKm=(a,b,km)=>JBD_KM[[a,b].sort().join('|')]??km;
const jbdFare=(km,date,menit=480)=>Math.min(sibuk(date,menit)?20000:10000,5000+Math.ceil(Math.max(0,km-1))*700);
// KRL: Rp3.000 untuk 25 km pertama + Rp1.000 per 10 km berikutnya
const krlFare=km=>3000+Math.max(0,Math.ceil((km-25)/10))*1000;
// KA Bandara: tarif per pasangan stasiun, dicek di situs pemesanan resmi airport-train.kci.id pada 27 Desember 2026.
// Bogor/Depok Baru - bandara masih harga promo (normal Bogor Rp130.000 menurut KAI Commuter)
const BANDARA={'Bogor':85000,'Depok Baru':85000,'Manggarai':85000,'BNI City':85000,'Duri':70000,'Rawa Buaya':40000,'Batu Ceper':35000};
const stasiun=i=>DATA.places[i][0].replace(/^Stasiun (KRL|KA Bandara|LRT Jabodebek) /,'');
function bandaraFare(l){const[a,b]=l.ends||[stasiun(l.stops[0]),stasiun(l.stops.at(-1))];
  if(a==='Soekarno-Hatta'||b==='Soekarno-Hatta')return BANDARA[a==='Soekarno-Hatta'?b:a]??85000;
  return[a,b].includes('Bogor')?45000:35000}
// tglLuar: tanggal untuk moda di luar integrasi (dipakai saat membandingkan dengan tarif lama)
function fare(legs,date,tglLuar=date){
  const lain=core(legs.filter(l=>!diLuar(l)),date);let j=0,extra=0,prev='',km=0,bayar=0,awal=0;
  const charges=legs.map(l=>{if(!diLuar(l)){prev='';return lain.charges[j++]}
    if(transbandara(l)){prev='';extra+=TRANSBANDARA;return TRANSBANDARA}
    if(l.m==='wisata'){prev='';return 0}
    if(l.m==='royal'){prev='';const c=royalFare(l);extra+=c;return c}
    // pindah lin pada operator yang sama tanpa keluar stasiun = satu perjalanan
    if(l.m==='bandara'){prev='';const c=bandaraFare(l);extra+=c;return c}
    if(prev!==l.m){km=0;bayar=0;awal=l}prev=l.m;km+=l.km;   // jam sibuk dihitung dari jam naik pertama
    const c=Math.max(0,(l.m==='krl'?krlFare(km):jbdFare(awal.stops?jbdKm(stasiun(awal.stops[0]),stasiun(l.stops.at(-1)),km):km,tglLuar,awal.naik??480))-bayar);bayar+=c;extra+=c;return c});
  return{...lain,charges,paid:lain.paid+extra,net:lain.net+extra,luar:extra};
}
// legs: [{m,km,start(menit sejak tap pertama)}] -> {charges[], paid, cashback, net}
function core(legs,date){
  if(PROMO.includes(date)){
    // Rp1 per operator; Mikrotrans gratis sebelum 2 Jan
    let prev=null;const c=legs.map(l=>{const op=l.m==='mikro'?'mikro':rail(l.m)?l.m:'tj';const x=l.m==='mikro'||op===prev?0:1;prev=op;return x});
    const p=c.reduce((a,b)=>a+b,0);return{charges:c,paid:p,cashback:0,net:p,scheme:'promo'};
  }
  if(date<NEWDATE){
    let prev=null;const c=legs.map(l=>{let x=l.m==='mikro'?0:l.m==='mrt'?mrtFare(l.km):l.m==='lrt'?5000:(l.m==='brt'&&prev==='brt')?0:3500;prev=l.m;return x});
    const p=c.reduce((a,b)=>a+b,0);return{charges:c,paid:p,cashback:0,net:p,scheme:'lama'};
  }
  // Transjabodetabek yang naik dan turunnya di halte BRT dihitung sebagai BRT
  legs=legs.map(l=>l.m==='tjd'&&l.stops&&HALTE_BRT.has(l.stops[0])&&HALTE_BRT.has(l.stops.at(-1))?{...l,m:'brt'}:l);
  let charges=[],cashback=0,w=[],paid=0,windows=1,t0=legs.length?legs[0].start||0:0,total=0;
  const close=()=>{const km=w.reduce((a,l)=>a+l.km,0);
    if(w.length>1&&w.some(l=>rail(l.m)))cashback+=Math.max(0,paid-(w.some(l=>l.m==='tjd')?10000:integrated(km)));};
  for(const l of legs){
    if((l.start||0)-t0>180){close();w=[];paid=0;t0=l.start;windows++;}
    w.push(l);
    const km=w.reduce((a,x)=>a+x.km,0);let target;
    if(w.some(x=>x.m==='tjd'))target=10000;
    else if(!w.some(x=>rail(x.m)))target=w.some(x=>x.m!=='mikro')?5000:2000;
    else if(w.length===1)target=plain(l);
    else target=integrated(km);
    const c=Math.max(0,target-paid);paid+=c;total+=c;charges.push(c);
  }
  close();
  return{charges,paid:total,cashback,net:total-cashback,scheme:'baru',windows};
}

let DATA,ADJ,HALTE_BRT=new Set();
const STASIUN=/^Stasiun (MRT|LRT|KRL)/;   // jalan kaki maksimal: antar-stasiun 550 m (mis. LRT-KRL Manggarai), stasiun-halte 400 m, antar-halte 250 m
const dist=(a,b)=>{const x=(a[2]-b[2])*110500,y=(a[1]-b[1])*111000;return Math.hypot(x,y)};
function prepare(data){
  DATA=data;const P=data.places;
  HALTE_BRT=new Set(data.lines.filter(l=>l.m==='brt').flatMap(l=>l.s));
  const served=P.map(()=>[]);
  data.lines.forEach((L,i)=>L.s.forEach((p,k)=>{if(k<L.s.length-1)served[p].push([i,k])}));
  const used=new Set();data.lines.forEach(L=>L.s.forEach(p=>used.add(p)));
  const cell=p=>Math.floor(p[1]/0.004)+','+Math.floor(p[2]/0.004);
  const grid={};used.forEach(i=>(grid[cell(P[i])]??=[]).push(i));
  const walk=P.map(()=>[]);
  used.forEach(i=>{const a=Math.floor(P[i][1]/0.004),b=Math.floor(P[i][2]/0.004);
    const st=STASIUN.test(P[i][0]),R=st?2:1;for(let x=-R;x<=R;x++)for(let y=-R;y<=R;y++)for(const j of grid[(a+x)+','+(b+y)]||[]){
      if(i===j)continue;const d=dist(P[i],P[j]);
      const lim=st&&STASIUN.test(P[j][0])?550:st||STASIUN.test(P[j][0])?400:250;
      if(d<=lim)walk[i].push([j,d/70+2]);}});
  ADJ={served,walk,used};
}
class Heap{constructor(){this.a=[]}push(x){const a=this.a;let i=a.push(x)-1;while(i){const p=(i-1)>>1;if(a[p][0]<=x[0])break;a[i]=a[p];i=p}a[i]=x}
 pop(){const a=this.a,top=a[0],x=a.pop();if(a.length){let i=0;for(;;){let c=2*i+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1][0]<a[c][0])c++;if(a[c][0]>=x[0])break;a[i]=a[c];i=c}a[i]=x}return top}}
// ===== JADWAL =====  l.j = [[hari (bit Senin=1..Minggu=64), mulai, selesai, jarak]] dalam detik dari halte pertama; jarak 0 = satu keberangkatan pasti
const hariKe=tgl=>(new Date(tgl+'T00:00:00Z').getUTCDay()+6)%7;
const TUNGGU_MAKS=60; // menit; lebih lama dari ini dianggap tidak ada angkutan
// ===== HARI LIBUR, MACET, MALAM TAHUN BARU =====
const geserTgl=(tgl,n)=>{const t=new Date(tgl+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const hariLayanan=tgl=>LIBUR.includes(tgl)?6:hariKe(tgl);   // libur nasional memakai jadwal hari Minggu
// keterangan tanggal perjalanan untuk pencarian: hari layanan kemarin, hari ini, besok
const konteks=tgl=>{const t=[-1,0,1].map(n=>geserTgl(tgl,n));return{tgl:t,hari:t.map(hariLayanan)}};
// simulasi macet: bus dan Mikrotrans 2 kali lebih lama pada hari kerja pukul 06.00-08.00 dan 17.00-20.00; kereta tidak terpengaruh
const JAM_MACET=[[360,480],[1020,1200]],MACET=2,dijalan=m=>!rail(m)&&!REL.includes(m);
const macet=(tgl,menit)=>{const m=(Math.floor(menit)%1440+1440)%1440;return JAM_MACET.some(([a,b])=>m>=a&&m<b)&&hariLayanan(geserTgl(tgl,Math.floor(menit/1440)))<5};
// lama satu ruas (menit) bila dilewati mulai menit `pada`; yang keluar dari jam macet di tengah ruas kembali normal
function lamaRuas(l,s,pada,k){const n=(l.t[s+1]-l.t[s])/60;if(!k.tgl||!dijalan(l.m))return n;
  let sisa=n,t=pada;for(let i=0;i<4&&sisa>0;i++){const x=macet(k.tgl[1],t),h=((t%1440)+1440)%1440,batas=[...JAM_MACET.flat(),1440].find(b=>b>h)-h,f=x?MACET:1,bisa=batas/f;if(sisa<=bisa){t+=sisa*f;sisa=0}else{t+=batas;sisa-=bisa}}
  return t-pada+sisa}
// malam Tahun Baru: keberangkatan tambahan setelah jadwal biasa, dari pengumuman operator (src/info.json). [jam terakhir, jarak detik]; KRL dan jarak antar-kendaraan perkiraan
const SAMPAI2=['1A','1W','2A','3F','3H','4B','4K','5C','6M','7B','7D','9C','9D','9H'],SEMALAM=['JAK.36','JAK.47','JAK.52','JAK.75'];
function tambahanMalam(l,tgl){
  if(l.m==='lrt'&&['2026-12-29','2026-12-31','2027-01-01'].includes(tgl))return[26,600];
  if(tgl!=='2026-12-31')return null;
  return l.m==='mrt'?[26,600]:l.m==='lrtj'?[25,960]:l.m==='krl'?[26,3600]:SEMALAM.includes(l.r)?[29,1200]:(l.m==='brt'||l.m==='nonbrt')&&SAMPAI2.includes(l.r)?[26,1200]:null}
// jadwal satu jalur pada hari layanan `n` (-1 kemarin, 0 hari ini, 1 besok). k = konteks(tanggal), atau nomor hari 0=Senin
function jadwalHari(l,n,k){
  const hari=k.hari?k.hari[n+1]:(k+n+7)%7,tgl=k.tgl?.[n+1];
  if(l.tgl&&tgl&&(tgl<l.tgl[0]||tgl>l.tgl[1]))return[];
  const j=l.j.filter(x=>x[0]>>hari&1),x=tgl&&j.length?tambahanMalam(l,tgl):null;if(!x)return j;
  const z=Math.max(...j.map(y=>y[2]));return z>=86000||x[0]*3600<=z?j:[...j,[127,z,x[0]*3600,x[1]]]}
// kendaraan berikutnya di halte ke-s untuk penumpang yang tiba pada menit `now` (sejak 00.00 tanggal perjalanan)
// -> {naik, wait, tiap, akhir} dalam menit, atau null. Tunggu rata-rata = setengah jarak antar-kendaraan.
function berikut(l,s,now,k){let best=null;
  for(const hari of[-1,0,1])for(const[,a,b,h]of jadwalHari(l,hari,k)){
    const geser=hari*1440+l.t[s]/60,awal=a/60+geser,akhir=b/60+geser;
    if(now>akhir)continue;
    const naik=now<=awal?awal:Math.min(now+h/120,akhir);
    if(naik-now<=TUNGGU_MAKS&&(!best||naik<best.naik))best={naik,wait:naik-now,tiap:h/60,akhir,hari};}
  return best}
// SIMULASI (bukan GPS): kendaraan yang menurut jadwal sedang berjalan pada menit T. t = menit tiba di tiap halte, sudah termasuk macet.
// langkah = tampilkan 1 dari sekian; pilihannya tetap sama saat waktu berjalan supaya ikon tidak hilang di tengah jalan
function armada(ls,T,k,langkah=1){const ada=[];
  ls.forEach((l,li)=>{const paling=(l.t.at(-1)-l.t[0])/60*MACET;
    for(const n of[-1,0,1])for(const[,a,b,h]of jadwalHari(l,n,k)){
      const awal=a/60+n*1440,akhir=Math.min(T,b/60+n*1440),w=h/60;
      for(let i=w?Math.max(0,Math.ceil((T-paling-awal)/w)):0;;i++){
        const pergi=awal+i*w;if(pergi>akhir)break;
        if(!((i+li)%langkah)&&pergi>=T-paling){const t=[pergi];for(let s=0;s<l.s.length-1;s++)t.push(t[s]+lamaRuas(l,s,t[s],k));if(t.at(-1)>T)ada.push({id:`${li}|${n}|${a}|${i}`,l,t})}
        if(!w)break}}});
  return ada}
// setengah jam terdekat sesudah menit T (tanggal tgl) yang ada kendaraannya, sampai 7 hari ke depan -> {tgl, jam} atau null
function adaLagi(ls,tgl,T){for(let d=Math.floor(T/1440),z=d+7,awal=T-d*1440;d<=z;d++,awal=-1){const h=geserTgl(tgl,d),k=konteks(h);
  for(let m=(Math.floor(awal/30)+1)*30;m<1440;m+=30)if(armada(ls,m,k).length)return{tgl:h,jam:m}}
  return null}
const liburHariIni=(ls,tgl)=>!ls.some(l=>jadwalHari(l,0,konteks(tgl)).length);
// kendaraan terakhir di halte ke-s pada hari layanan `hari` (dari berikut()); null = jalan 24 jam
function terakhir(l,s,hari,k){let z=0;
  for(const[,a,b]of jadwalHari(l,hari,k)){if(b-a>86000)return null;z=Math.max(z,b/60+hari*1440+l.t[s]/60)}
  return z}
// kendaraan pertama di halte ke-s pada hari layanan itu
function pertama(l,s,hari,k){let z=1e9;
  for(const[,a]of jadwalHari(l,hari,k))z=Math.min(z,a/60+hari*1440+l.t[s]/60);
  return z}
// opt: {pen: penalti naik (menit), allow: fungsi mode, mulai: menit sejak 00.00, k: konteks(tanggal)}
function search(from,to,opt){
  const L=DATA.lines,best=new Map(),prev=new Map(),jam=new Map(),h=new Heap(),mulai=opt.mulai??600,k0=opt.k;
  // c = biaya (termasuk penalti), t = menit nyata sejak berangkat
  const go=(k,c,p,e,t)=>{if(c<(best.get(k)??1e9)){best.set(k,c);jam.set(k,t);prev.set(k,[p,e]);h.push([c,k])}};
  best.set('p'+from,0);jam.set('p'+from,0);h.push([0,'p'+from]);
  while(h.a.length){
    const[c,k]=h.pop();if(c>best.get(k))continue;
    if(k==='p'+to)break;const T=jam.get(k);
    if(k[0]==='p'){const p=+k.slice(1);
      for(const[i,s]of ADJ.served[p])if(opt.allow(L[i].m,L[i])){const x=berikut(L[i],s,mulai+T,k0);if(x)go(i+':'+s,c+x.wait+opt.pen,k,['board',i,s,x],T+x.wait)}
      for(const[j,m]of ADJ.walk[p])go('p'+j,c+m*1.5,k,['walk',p,j,m],T+m);
    }else{const[i,s]=k.split(':').map(Number),l=L[i];
      if(s>0)go('p'+l.s[s],c,k,['alight',i,s],T);
      if(s<l.s.length-1){const m=lamaRuas(l,s,mulai+T,k0);go(i+':'+(s+1),c+m,k,['ride',i,s],T+m)}
    }
  }
  if(!best.has('p'+to))return null;
  const ev=[];for(let k='p'+to;k!=='p'+from;){const[p,e]=prev.get(k);ev.push(e);k=p}
  ev.reverse();
  const legs=[];let cur=null,clock=0,walkMin=0;
  for(const e of ev){
    if(e[0]==='board'){const l=L[e[1]];const x=e[3];clock+=x.wait;cur={line:e[1],a:e[2],m:l.m,r:l.r,h:l.h,wait:x.wait,start:clock,naik:x.naik,tiap:x.tiap,akhir:terakhir(l,e[2],x.hari,k0),awal:pertama(l,e[2],x.hari,k0),min:0}}
    else if(e[0]==='ride'){const m=lamaRuas(L[e[1]],e[2],mulai+clock,k0);clock+=m;cur.min+=m}
    else if(e[0]==='walk'){clock+=e[3];walkMin+=e[3]}
    else{const l=L[cur.line];cur.b=e[2];if(cur.b>cur.a){cur.macet=Math.max(0,cur.min-(l.t[cur.b]-l.t[cur.a])/60);cur.km=Math.max(0,l.d[cur.b]-l.d[cur.a])/1000;cur.stops=l.s.slice(cur.a,cur.b+1);legs.push(cur)}cur=null}
  }
  if(!legs.length)return{legs,min:clock,walkMin,walkOnly:true};
  return{legs,min:clock,walkMin};
}
function options(from,to,date,mulai=600){
  const k=konteks(date);
  const all=()=>true;
  const tries=[['Tercepat',{pen:4,allow:all}],['Hanya moda integrasi',{pen:6,allow:(m,l)=>!diLuar(l)}],['Paling sedikit ganti',{pen:30,allow:all}],['Tanpa MRT/LRT',{pen:8,allow:m=>!rail(m)&&!REL.includes(m)}],['Utamakan MRT/LRT',{pen:6,allow:m=>rail(m)||REL.includes(m)||m==='mikro'||m==='brt'}]];
  const keBandara=[from,to].some(i=>DATA.places[i][0]==='Stasiun KA Bandara Soekarno-Hatta');
  const out=[],seen=new Set();
  for(const[tag,o]of tries){const boleh=o.allow;const r=search(from,to,{mulai,k,pen:o.pen,allow:(m,l)=>m==='bandara'?keBandara:boleh(m,l)});if(!r||r.walkOnly)continue;
    if(r.min>360)continue;   // berjam-jam menunggu di tengah malam: bukan rute yang masuk akal
    const key=r.legs.map(l=>l.r+l.a+'-'+l.b).join('|');if(seen.has(key))continue;seen.add(key);
    r.tag=tag;r.mulai=mulai;r.fare=fare(r.legs,date);out.push(r);}
  return out;
}
// perjalanan dengan urutan rute yang sudah ditentukan. langkah: [[nomor rute, mode, titik naik, titik turun], ...]
function rangkai(langkah,date,mulai=600){
  const k=konteks(date),legs=[];let clock=0,walkMin=0,di=null;
  for(const[r,m,dari,ke]of langkah){
    if(di!==null&&di!==dari){const w=dist(DATA.places[di],DATA.places[dari])/70+2;clock+=w;walkMin+=w}
    let best=null;
    DATA.lines.forEach((l,i)=>{if(l.r!==r||l.m!==m)return;
      l.s.forEach((p,a)=>{if(p!==dari)return;const b=l.s.indexOf(ke,a+1);if(b<0)return;
        const x=berikut(l,a,mulai+clock,k);if(!x)return;let min=0;for(let s=a;s<b;s++)min+=lamaRuas(l,s,x.naik+min,k);const tiba=clock+x.wait+min;
        if(!best||tiba<best.tiba)best={tiba,leg:{line:i,a,b,m,r,h:l.h,wait:x.wait,start:clock+x.wait,naik:x.naik,tiap:x.tiap,akhir:terakhir(l,a,x.hari,k),awal:pertama(l,a,x.hari,k),min,macet:Math.max(0,min-(l.t[b]-l.t[a])/60),km:Math.max(0,l.d[b]-l.d[a])/1000,stops:l.s.slice(a,b+1)}}})});
    if(!best)return null;legs.push(best.leg);clock=best.tiba;di=ke;
  }
  return{legs,min:clock,walkMin,mulai,fare:fare(legs,date)};
}
// ===== TANTANGAN BERLEVEL: n nama, c cerita, dari/ke nama tempat, d tanggal, j jam (menit), t target, cek(rute) =====
const kenaMacet=o=>o.legs.reduce((a,l)=>a+(l.macet||0),0);
const TAHAP=[
 {n:'Perjalanan pertama',c:'Akhir pekan santai dari Blok M ke Kota Tua.',dari:'Blok M',ke:'Kota',d:'2027-01-02',j:600,t:'Bayar paling banyak Rp5.000',cek:o=>o.fare.paid<=5000},
 {n:'Tetap di jalur integrasi',c:'KRL memang cepat, tetapi dibayar terpisah.',dari:'Juanda',ke:'Kota',d:'2027-01-03',j:660,t:'Hanya naik angkutan yang ikut integrasi',cek:o=>o.legs.every(l=>!diLuar(l))},
 {n:'Berburu cashback',c:'Kadang urutan naik kendaraan membuat uangmu kembali.',dari:'Stasiun MRT Lebak Bulus',ke:'Monumen Nasional',d:'2027-01-02',j:540,t:'Dapatkan cashback',cek:o=>o.fare.cashback>0},
 {n:'Kejar waktu',c:'Janji temu di Kuningan pukul 10.15.',dari:'Term. Depok',ke:'Kuningan',d:'2027-01-02',j:540,t:'Tiba sebelum pukul 10.15',cek:o=>o.mulai+o.min<615},
 {n:'Anti macet',c:'Senin pagi, jalanan padat. Cari yang tidak lewat jalan raya.',dari:'Term. Kampung Rambutan',ke:'Kota',d:'2027-01-04',j:390,t:'Tidak kena macet sama sekali',cek:o=>kenaMacet(o)<1},
 {n:'Naik kelas',c:'Sekali-sekali duduk nyaman ke kantor.',dari:'Cibubur Junction',ke:'Blok M',d:'2027-01-04',j:390,t:'Naik Royaltrans',cek:o=>o.legs.some(l=>l.m==='royal')},
 {n:'Komuter hemat',c:'Dari Bekasi saat jam macet, dompet harus tetap aman.',dari:'Bekasi Barat',ke:'Blok M',d:'2027-01-04',j:420,t:'Bayar paling banyak Rp10.000',cek:o=>o.fare.paid<=10000},
 {n:'Lintas kota lima ribu',c:'Dari selatan ke utara. Waktumu banyak, uangmu sedikit.',dari:'Lebak Bulus',ke:'Stasiun LRT Kelapa Gading',d:'2027-01-02',j:540,t:'Bayar paling banyak Rp5.000',cek:o=>o.fare.paid<=5000},
 {n:'Pulang malam Tahun Baru',c:'Pukul 01.00, kembang api sudah selesai. Tarif Rp1 masih berlaku.',dari:'Kota',ke:'Term. Kampung Rambutan',d:'2027-01-01',j:60,t:'Bayar hanya Rp1',cek:o=>o.fare.paid===1},
 {n:'Dari rusun ke Monas',c:'Berangkat dari Marunda saat jam macet pagi.',dari:'Rusun Marunda',ke:'Monumen Nasional',d:'2027-01-04',j:420,t:'Bayar paling banyak Rp5.000',cek:o=>o.fare.paid<=5000},
 {n:'Mengejar kapal',c:'Kapal berangkat malam ini dan jalanan mulai macet.',dari:'Blok M',ke:'Pelabuhan Tanjung Priok',d:'2027-01-04',j:1020,t:'Tiba sebelum pukul 19.30 dan bayar paling banyak Rp8.000',cek:o=>o.mulai+o.min<1170&&o.fare.paid<=8000},
 {n:'Jalur rahasia',c:'Hanya sedikit orang yang tahu jalan ini ke Ampera.',dari:'Puri Beta 2',ke:'Ampera 1',d:'2027-01-04',j:600,t:'Lewat jalur rahasia 13 › 8 › 6H',cek:o=>o.legs.map(l=>l.r).join()==='13,8,6H'}];
if(typeof module!=='undefined')module.exports={adaLagi,liburHariIni,armada,TAHAP,data:()=>DATA,rangkai,sibuk,macet,lamaRuas,konteks,jadwalHari,jbdKm,berikut,pertama,terakhir,hariKe,fare,jbdFare,krlFare,bandaraFare,prepare,options,integrated};
