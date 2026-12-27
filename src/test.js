const E=require('./engine.js'),assert=require('assert');
const f=(a,d='2027-01-02')=>E.fare(a.map(([m,km,start])=>({m,km,start})),d);
assert.equal(f([['mikro',3],['mikro',3]]).net,2000);                     // kartu 1
assert.deepEqual(f([['mikro',2],['nonbrt',3],['brt',4]]).charges,[2000,3000,0]); // 2
assert.deepEqual(f([['tjd',30],['brt',5]]).charges,[10000,0]);           // 3
assert.deepEqual(f([['mikro',1],['lrt',1]]).charges,[2000,1000]);        // 4
assert.deepEqual(f([['tjd',58],['mrt',7]]).charges,[10000,0]);           // 5
let r=f([['mrt',15],['brt',2]]);assert.deepEqual([r.paid,r.cashback,r.net],[14000,7250,6750]);// 6
assert.deepEqual(f([['brt',2],['mrt',15]]).charges,[5000,1750]);         // 7
assert.equal(f([['brt',5,0],['brt',5,200]]).net,10000);                  // lewat 3 jam
assert.equal(f([['brt',5],['brt',5]],'2026-12-27').net,3500);
assert.equal(f([['brt',5],['mrt',5]],'2026-12-31').net,2);
console.log('tarif OK');
E.prepare(require('./data.json'));const D=require('./data.json');
const id=n=>{const i=D.places.findIndex(p=>p[0]===n);if(i<0)console.log('MISSING',n);return i};
for(const[a,b]of [['Lebak Bulus','Monas 1'],['Kalideres','Stasiun LRT Velodrome'],['Term. Depok','Stasiun MRT Bundaran HI'],['Tanjung Priok','Blok M'],['Pasar Minggu','Ancol'],['Term. Kampung Melayu','Grogol']]){
  const t=Date.now();const o=E.options(id(a),id(b),'2027-01-02');console.log(a,'->',b,Date.now()-t,'ms');
  for(const x of o)console.log('  ',x.tag,Math.round(x.min),'mnt',x.legs.map(l=>l.m+':'+l.r+' '+l.km.toFixed(1)).join(' > '),x.fare.net);
}
