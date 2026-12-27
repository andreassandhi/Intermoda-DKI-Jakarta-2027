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
assert.equal(f([['lrtj',24.4]]).net,10000);                              // Sabtu: batas 10.000
assert.equal(f([['lrtj',24.4]],'2027-01-04').net,20000);                 // Senin: batas 20.000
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
console.log('tarif OK');
E.prepare(require('./data.json'));const D=require('./data.json');
const id=n=>{const i=D.places.findIndex(p=>p[0]===n);if(i<0)console.log('MISSING',n);return i};
for(const[a,b]of [['Lebak Bulus','Monas 1'],['Kalideres','Stasiun LRT Velodrome'],['Term. Depok','Stasiun MRT Bundaran HI'],['Tanjung Priok','Blok M'],['Pasar Minggu','Ancol'],['Term. Kampung Melayu','Grogol'],['Stasiun LRT Jabodebek Harjamukti','Stasiun LRT Jabodebek Dukuh Atas'],['Stasiun LRT Jabodebek Jatimulya','Stasiun MRT Bundaran HI'],['Stasiun KRL Bogor','Stasiun MRT Bundaran HI'],['Stasiun KRL Tangerang','Stasiun KRL Bekasi'],['Stasiun KRL Bogor','Stasiun KA Bandara Soekarno-Hatta'],['Lebak Bulus','Stasiun KA Bandara Soekarno-Hatta']]){
  const t=Date.now();const o=E.options(id(a),id(b),'2027-01-02');console.log(a,'->',b,Date.now()-t,'ms');
  for(const x of o)console.log('  ',x.tag,Math.round(x.min),'mnt',x.legs.map(l=>l.m+':'+l.r+' '+l.km.toFixed(1)).join(' > '),x.fare.net);
}
