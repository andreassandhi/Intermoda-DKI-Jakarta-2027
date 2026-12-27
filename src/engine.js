// ===== MESIN TARIF & RUTE =====
const MODE={mikro:['Mikrotrans','#38bdf8','#04263a'],nonbrt:['TJ Non-BRT','#f59e0b','#2b1a00'],brt:['TransJakarta BRT','#0b2e6f'],tjd:['Transjabodetabek','#7c3aed'],mrt:['MRT Jakarta','#15803d'],lrt:['LRT Jakarta','#dc2626'],lrtj:['LRT Jabodebek','#db2777'],krl:['KRL Commuter Line','#92400e'],bandara:['KA Bandara Soetta','#0d9488']};
const LUAR=['lrtj','krl','bandara']; // di luar tarif integrasi, dibayar terpisah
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
// kendaraan berikutnya di halte ke-s untuk penumpang yang tiba pada menit `now` (sejak 00.00 tanggal perjalanan)
// -> {naik, wait, tiap, akhir} dalam menit, atau null. Tunggu rata-rata = setengah jarak antar-kendaraan.
function berikut(l,s,now,dow){let best=null;
  for(const hari of[-1,0,1])for(const[mask,a,b,h]of l.j){
    if(!(mask>>((dow+hari+7)%7)&1))continue;
    const geser=hari*1440+l.t[s]/60,awal=a/60+geser,akhir=b/60+geser;
    if(now>akhir)continue;
    const naik=now<=awal?awal:Math.min(now+h/120,akhir);
    if(naik-now<=TUNGGU_MAKS&&(!best||naik<best.naik))best={naik,wait:naik-now,tiap:h/60,akhir,hari};}
  return best}
// kendaraan terakhir di halte ke-s pada hari layanan `hari` (dari berikut()); null = jalan 24 jam
function terakhir(l,s,hari,dow){let z=0;
  for(const[mask,a,b]of l.j)if(mask>>((dow+hari+7)%7)&1){if(b-a>86000)return null;z=Math.max(z,b/60+hari*1440+l.t[s]/60)}
  return z}
// kendaraan pertama di halte ke-s pada hari layanan itu
function pertama(l,s,hari,dow){let z=1e9;
  for(const[mask,a]of l.j)if(mask>>((dow+hari+7)%7)&1)z=Math.min(z,a/60+hari*1440+l.t[s]/60);
  return z}
// opt: {pen: penalti naik (menit), allow: fungsi mode, mulai: menit sejak 00.00, dow: 0=Senin}
function search(from,to,opt){
  const L=DATA.lines,best=new Map(),prev=new Map(),jam=new Map(),h=new Heap(),mulai=opt.mulai??600,dow=opt.dow??0;
  // c = biaya (termasuk penalti), t = menit nyata sejak berangkat
  const go=(k,c,p,e,t)=>{if(c<(best.get(k)??1e9)){best.set(k,c);jam.set(k,t);prev.set(k,[p,e]);h.push([c,k])}};
  best.set('p'+from,0);jam.set('p'+from,0);h.push([0,'p'+from]);
  while(h.a.length){
    const[c,k]=h.pop();if(c>best.get(k))continue;
    if(k==='p'+to)break;const T=jam.get(k);
    if(k[0]==='p'){const p=+k.slice(1);
      for(const[i,s]of ADJ.served[p])if(opt.allow(L[i].m,L[i])){const x=berikut(L[i],s,mulai+T,dow);if(x)go(i+':'+s,c+x.wait+opt.pen,k,['board',i,s,x],T+x.wait)}
      for(const[j,m]of ADJ.walk[p])go('p'+j,c+m*1.5,k,['walk',p,j,m],T+m);
    }else{const[i,s]=k.split(':').map(Number),l=L[i];
      if(s>0)go('p'+l.s[s],c,k,['alight',i,s],T);
      if(s<l.s.length-1){const m=(l.t[s+1]-l.t[s])/60;go(i+':'+(s+1),c+m,k,['ride',i,s],T+m)}
    }
  }
  if(!best.has('p'+to))return null;
  const ev=[];for(let k='p'+to;k!=='p'+from;){const[p,e]=prev.get(k);ev.push(e);k=p}
  ev.reverse();
  const legs=[];let cur=null,clock=0,walkMin=0;
  for(const e of ev){
    if(e[0]==='board'){const l=L[e[1]];const x=e[3];clock+=x.wait;cur={line:e[1],a:e[2],m:l.m,r:l.r,h:l.h,wait:x.wait,start:clock,naik:x.naik,tiap:x.tiap,akhir:terakhir(l,e[2],x.hari,dow),awal:pertama(l,e[2],x.hari,dow)}}
    else if(e[0]==='ride'){const l=L[e[1]];clock+=(l.t[e[2]+1]-l.t[e[2]])/60}
    else if(e[0]==='walk'){clock+=e[3];walkMin+=e[3]}
    else{const l=L[cur.line];cur.b=e[2];if(cur.b>cur.a){cur.min=(l.t[cur.b]-l.t[cur.a])/60;cur.km=Math.max(0,l.d[cur.b]-l.d[cur.a])/1000;cur.stops=l.s.slice(cur.a,cur.b+1);legs.push(cur)}cur=null}
  }
  if(!legs.length)return{legs,min:clock,walkMin,walkOnly:true};
  return{legs,min:clock,walkMin};
}
function options(from,to,date,mulai=600){
  const dow=hariKe(date);
  const all=()=>true;
  const tries=[['Tercepat',{pen:4,allow:all}],['Hanya moda integrasi',{pen:6,allow:(m,l)=>!diLuar(l)}],['Paling sedikit ganti',{pen:30,allow:all}],['Tanpa MRT/LRT',{pen:8,allow:m=>!rail(m)&&!LUAR.includes(m)}],['Utamakan MRT/LRT',{pen:6,allow:m=>rail(m)||LUAR.includes(m)||m==='mikro'||m==='brt'}]];
  const keBandara=[from,to].some(i=>DATA.places[i][0]==='Stasiun KA Bandara Soekarno-Hatta');
  const out=[],seen=new Set();
  for(const[tag,o]of tries){const boleh=o.allow;const r=search(from,to,{mulai,dow,pen:o.pen,allow:(m,l)=>m==='bandara'?keBandara:boleh(m,l)});if(!r||r.walkOnly)continue;
    const key=r.legs.map(l=>l.r+l.a+'-'+l.b).join('|');if(seen.has(key))continue;seen.add(key);
    r.tag=tag;r.mulai=mulai;r.fare=fare(r.legs,date);out.push(r);}
  return out;
}
// perjalanan dengan urutan rute yang sudah ditentukan. langkah: [[nomor rute, mode, titik naik, titik turun], ...]
function rangkai(langkah,date,mulai=600){
  const dow=hariKe(date),legs=[];let clock=0,walkMin=0,di=null;
  for(const[r,m,dari,ke]of langkah){
    if(di!==null&&di!==dari){const w=dist(DATA.places[di],DATA.places[dari])/70+2;clock+=w;walkMin+=w}
    let best=null;
    DATA.lines.forEach((l,i)=>{if(l.r!==r||l.m!==m)return;
      l.s.forEach((p,a)=>{if(p!==dari)return;const b=l.s.indexOf(ke,a+1);if(b<0)return;
        const x=berikut(l,a,mulai+clock,dow);if(!x)return;const min=(l.t[b]-l.t[a])/60,tiba=clock+x.wait+min;
        if(!best||tiba<best.tiba)best={tiba,leg:{line:i,a,b,m,r,h:l.h,wait:x.wait,start:clock+x.wait,naik:x.naik,tiap:x.tiap,akhir:terakhir(l,a,x.hari,dow),awal:pertama(l,a,x.hari,dow),min,km:Math.max(0,l.d[b]-l.d[a])/1000,stops:l.s.slice(a,b+1)}}})});
    if(!best)return null;legs.push(best.leg);clock=best.tiba;di=ke;
  }
  return{legs,min:clock,walkMin,mulai,fare:fare(legs,date)};
}
if(typeof module!=='undefined')module.exports={data:()=>DATA,rangkai,sibuk,jbdKm,berikut,pertama,terakhir,hariKe,fare,jbdFare,krlFare,bandaraFare,prepare,options,integrated};
