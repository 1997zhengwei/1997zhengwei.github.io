// Long-run progression: robot starts from zero, banks each song, buys the cheapest upgrade
// or outfit it can afford. node tests/career.mjs [runs]
import {freshMeta,bank,upgrades,outfits,buyUpgrade,buyOutfit,rankOf,regularsOf,wornSet,slots} from '../src/rules.mjs';
import {play,skills} from './bot.mjs';
const runs=+process.argv[2]||40;
for(const name of ['sloppy','ok']){
 const meta=freshMeta(),rows=[];let openedAt=0,discoAt=0,goldAt=0;
 for(let r=1;r<=runs;r++){
  const res=play(r*7+name.length,skills[name],meta),b=bank(meta,res.s);
  if(b.openedB&&!openedAt)openedAt=r;if(b.unlocked.includes('goldfan'))goldAt=r;
  for(;;){
   const opts=[...upgrades.map(u=>({k:'u',id:u.id,c:u.cost[meta.gear[u.id]]})),...outfits.filter(o=>o.price!=null&&!meta.owned.includes(o.id)).map(o=>({k:'o',id:o.id,c:o.price}))].filter(o=>o.c!==undefined&&o.c<=meta.coins).sort((a,b)=>a.c-b.c);
   if(!opts.length)break;const o=opts[0];o.k==='u'?buyUpgrade(meta,o.id):buyOutfit(meta,o.id);
  }
  if(['afro','sequin','neon'].every(i=>meta.owned.includes(i))&&!discoAt){discoAt=r;meta.wear={hat:'afro',top:'sequin',fan:'neon'}}
  rows.push({r,len:res.len,peak:res.peak,coins:b.earned,lv:rankOf(meta.total),levels:Object.values(meta.gear).reduce((a,b)=>a+b,0),reg:regularsOf(meta)});
 }
 console.log('==',name,'district B opens at run',openedAt,'| disco set at run',discoAt,'| gold fan at run',goldAt);
 for(const [a,b] of [[1,3],[4,8],[9,15],[16,25],[26,40],[41,60]]){const w=rows.filter(x=>x.r>=a&&x.r<=b);if(!w.length)continue;const avg=k=>(w.reduce((s,x)=>s+x[k],0)/w.length).toFixed(0);
  console.log(`runs ${a}-${b}: len ${avg('len')}s peak ${avg('peak')} coins ${avg('coins')} | Lv${w.at(-1).lv} upgrades ${w.at(-1).levels}/15 regulars ${w.at(-1).reg}`)}
}
