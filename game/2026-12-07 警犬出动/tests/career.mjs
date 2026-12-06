// Long-run progression: start from zero, bank each shift, buy the cheapest thing (a new dog is used at once).
// node tests/career.mjs [runs]
import {freshMeta,bank,upgrades,outfits,DOGS,buyUpgrade,buyOutfit,buyDog,rankOf} from '../src/rules.mjs';
import {play,skills} from './bot.mjs';
const runs=+process.argv[2]||45;
const total=upgrades.reduce((a,u)=>a+u.cost.reduce((x,y)=>x+y,0),0)+outfits.reduce((a,o)=>a+(o.price||0),0)+DOGS.reduce((a,d)=>a+d.price,0);
console.log('everything costs',total);
for(const name of ['sloppy','ok','ace']){
 const meta=freshMeta(),rows=[],dogAt={};let firstBuy=0,allAt=0,beachAt=0,nightAt=0,medalAt=0;
 for(let r=1;r<=runs;r++){
  const res=play(r*7+name.length,skills[name],meta),b=bank(meta,res.s);
  if(b.opened.includes('B'))beachAt=r;if(b.opened.includes('C'))nightAt=r;if(b.unlocked.includes('medal')&&!medalAt)medalAt=r;
  let bought=0;
  for(;;){
   const opts=[...upgrades.map(u=>({k:'u',id:u.id,c:u.cost[meta.gear[u.id]]})),...outfits.filter(o=>o.price!=null&&!meta.owned.includes(o.id)).map(o=>({k:'o',id:o.id,c:o.price})),...DOGS.filter(d=>!meta.dogs.includes(d.id)).map(d=>({k:'d',id:d.id,c:d.price}))].filter(o=>o.c!==undefined&&o.c<=meta.coins).sort((a,b)=>a.c-b.c);
   if(!opts.length)break;const o=opts[0];o.k==='u'?buyUpgrade(meta,o.id):o.k==='o'?buyOutfit(meta,o.id):(buyDog(meta,o.id),dogAt[o.id]=r);bought++;
  }
  if(bought&&!firstBuy)firstBuy=r;
  const left=upgrades.some(u=>meta.gear[u.id]<5)||outfits.some(o=>o.price!=null&&!meta.owned.includes(o.id))||DOGS.some(d=>!meta.dogs.includes(d.id));
  if(!left&&!allAt)allAt=r;
  rows.push({r,len:res.len,coins:b.earned,catch:res.catch,escape:res.escape,caseT:res.caseT,lv:rankOf(meta.total),levels:Object.values(meta.gear).reduce((a,b)=>a+b,0),dog:meta.dog});
 }
 console.log('==',name,'| first buy',firstBuy,'| dogs',JSON.stringify(dogAt),'| beach',beachAt,'| market',nightAt,'| medal',medalAt,'| EVERYTHING',allAt||'>'+runs);
 for(const [a,b] of [[1,1],[2,5],[6,10],[11,20],[21,30],[31,45]]){const w=rows.filter(x=>x.r>=a&&x.r<=b);if(!w.length)continue;const avg=k=>(w.reduce((s,x)=>s+x[k],0)/w.length).toFixed(1);
  console.log(`  runs ${a}-${b}: len ${avg('len')}s coins ${avg('coins')} catches ${avg('catch')} escapes ${avg('escape')} case ${avg('caseT')}s | Lv${w.at(-1).lv} ${w.at(-1).dog} upgrades ${w.at(-1).levels}/20`)}
}
