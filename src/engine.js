// ===== MESIN TARIF & RUTE =====
const MODE={mikro:['Mikrotrans','#38bdf8','#04263a'],nonbrt:['TJ Non-BRT','#f59e0b','#2b1a00'],brt:['TransJakarta BRT','#0b2e6f'],tjd:['Transjabodetabek','#7c3aed'],mrt:['MRT Jakarta','#15803d'],lrt:['LRT Jakarta','#dc2626']};
const PROMO=['2026-12-24','2026-12-25','2026-12-31','2027-01-01'];
const NEWDATE='2027-01-02';
const rail=m=>m==='mrt'||m==='lrt';
// PERKIRAAN tarif MRT tunggal: Rp3.000 - Rp14.000 sebanding jarak
const mrtFare=km=>Math.min(14000,3000+Math.round(km*11/15.7)*1000);
const integrated=km=>Math.min(10000,2500+Math.round(km*250/50)*50);
const plain=l=>l.m==='mikro'?2000:(l.m==='brt'||l.m==='nonbrt')?5000:l.m==='tjd'?10000:l.m==='mrt'?mrtFare(l.km):5000;

// legs: [{m,km,start(menit sejak tap pertama)}] -> {charges[], paid, cashback, net}
function fare(legs,date){
  if(PROMO.includes(date)){
    // Rp1 per operator; Mikrotrans gratis sebelum 2 Jan
    let prev=null;const c=legs.map(l=>{const op=l.m==='mikro'?'mikro':rail(l.m)?l.m:'tj';const x=l.m==='mikro'||op===prev?0:1;prev=op;return x});
    const p=c.reduce((a,b)=>a+b,0);return{charges:c,paid:p,cashback:0,net:p,scheme:'promo'};
  }
  if(date<NEWDATE){
    let prev=null;const c=legs.map(l=>{let x=l.m==='mikro'?0:l.m==='mrt'?mrtFare(l.km):l.m==='lrt'?5000:(l.m==='brt'&&prev==='brt')?0:3500;prev=l.m;return x});
    const p=c.reduce((a,b)=>a+b,0);return{charges:c,paid:p,cashback:0,net:p,scheme:'lama'};
  }
  let charges=[],cashback=0,w=[],paid=0,windows=1,t0=legs.length?legs[0].start||0:0,total=0;
  const close=()=>{const km=w.reduce((a,l)=>a+l.km,0);
    if(w.length>1&&w.some(l=>rail(l.m))&&!w.some(l=>l.m==='tjd'))cashback+=Math.max(0,paid-integrated(km));};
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

let DATA,ADJ;
const dist=(a,b)=>{const x=(a[2]-b[2])*110500,y=(a[1]-b[1])*111000;return Math.hypot(x,y)};
function prepare(data){
  DATA=data;const P=data.places;
  const served=P.map(()=>[]);
  data.lines.forEach((L,i)=>L.s.forEach((p,k)=>{if(k<L.s.length-1)served[p].push([i,k])}));
  const used=new Set();data.lines.forEach(L=>L.s.forEach(p=>used.add(p)));
  const cell=p=>Math.floor(p[1]/0.004)+','+Math.floor(p[2]/0.004);
  const grid={};used.forEach(i=>(grid[cell(P[i])]??=[]).push(i));
  const walk=P.map(()=>[]);
  used.forEach(i=>{const a=Math.floor(P[i][1]/0.004),b=Math.floor(P[i][2]/0.004);
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(const j of grid[(a+x)+','+(b+y)]||[]){
      if(i===j)continue;const d=dist(P[i],P[j]);
      const lim=/^Stasiun (MRT|LRT)/.test(P[i][0])||/^Stasiun (MRT|LRT)/.test(P[j][0])?400:250;
      if(d<=lim)walk[i].push([j,d/70+2]);}});
  ADJ={served,walk,used};
}
class Heap{constructor(){this.a=[]}push(x){const a=this.a;let i=a.push(x)-1;while(i){const p=(i-1)>>1;if(a[p][0]<=x[0])break;a[i]=a[p];i=p}a[i]=x}
 pop(){const a=this.a,top=a[0],x=a.pop();if(a.length){let i=0;for(;;){let c=2*i+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1][0]<a[c][0])c++;if(a[c][0]>=x[0])break;a[i]=a[c];i=c}a[i]=x}return top}}
// opt: {pen: penalti naik (menit), allow: fungsi mode}
function search(from,to,opt){
  const L=DATA.lines,best=new Map(),prev=new Map(),h=new Heap();
  const go=(k,c,p,e)=>{if(c<(best.get(k)??1e9)){best.set(k,c);prev.set(k,[p,e]);h.push([c,k])}};
  best.set('p'+from,0);h.push([0,'p'+from]);
  while(h.a.length){
    const[c,k]=h.pop();if(c>best.get(k))continue;
    if(k==='p'+to)break;
    if(k[0]==='p'){const p=+k.slice(1);
      for(const[i,s]of ADJ.served[p])if(opt.allow(L[i].m))go(i+':'+s,c+L[i].w/120+opt.pen,k,['board',i,s]);
      for(const[j,m]of ADJ.walk[p])go('p'+j,c+m*1.5,k,['walk',p,j,m]);
    }else{const[i,s]=k.split(':').map(Number),l=L[i];
      if(s>0)go('p'+l.s[s],c,k,['alight',i,s]);
      if(s<l.s.length-1)go(i+':'+(s+1),c+(l.t[s+1]-l.t[s])/60,k,['ride',i,s]);
    }
  }
  if(!best.has('p'+to))return null;
  const ev=[];for(let k='p'+to;k!=='p'+from;){const[p,e]=prev.get(k);ev.push(e);k=p}
  ev.reverse();
  const legs=[];let cur=null,clock=0,walkMin=0;
  for(const e of ev){
    if(e[0]==='board'){const l=L[e[1]];const wait=l.w/120;clock+=wait;cur={line:e[1],a:e[2],m:l.m,r:l.r,h:l.h,wait,start:clock}}
    else if(e[0]==='ride'){const l=L[e[1]];clock+=(l.t[e[2]+1]-l.t[e[2]])/60}
    else if(e[0]==='walk'){clock+=e[3];walkMin+=e[3]}
    else{const l=L[cur.line];cur.b=e[2];if(cur.b>cur.a){cur.min=(l.t[cur.b]-l.t[cur.a])/60;cur.km=Math.max(0,l.d[cur.b]-l.d[cur.a])/1000;cur.stops=l.s.slice(cur.a,cur.b+1);legs.push(cur)}cur=null}
  }
  if(!legs.length)return{legs,min:clock,walkMin,walkOnly:true};
  return{legs,min:clock,walkMin};
}
function options(from,to,date){
  const all=()=>true;
  const tries=[['Tercepat',{pen:4,allow:all}],['Paling sedikit ganti',{pen:30,allow:all}],['Tanpa MRT/LRT',{pen:8,allow:m=>!rail(m)}],['Utamakan MRT/LRT',{pen:6,allow:m=>rail(m)||m==='mikro'||m==='brt'}]];
  const out=[],seen=new Set();
  for(const[tag,o]of tries){const r=search(from,to,o);if(!r||r.walkOnly)continue;
    const key=r.legs.map(l=>l.r+l.a+'-'+l.b).join('|');if(seen.has(key))continue;seen.add(key);
    r.tag=tag;r.fare=fare(r.legs,date);out.push(r);}
  return out;
}
if(typeof module!=='undefined')module.exports={fare,prepare,options,integrated};
