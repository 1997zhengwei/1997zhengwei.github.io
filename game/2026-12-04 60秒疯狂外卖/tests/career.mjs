// Long-run progression: a robot rider starts from zero, banks each run and buys the
// cheapest affordable part. node tests/career.mjs [runs] [skill]
import {freshMeta,parts,upgrade,rankOf,starGoals,rating} from '../src/rules.mjs';
import {play,skills} from './bot.mjs';
const runs=+process.argv[2]||60,names=process.argv[3]?[process.argv[3]]:['sloppy','ok','ace'];
for(const name of names){
 const meta=freshMeta();const rows=[];
 for(let r=1;r<=runs;r++){
  const res=play(r*13+name.length,skills[name],meta.gear,meta.total);
  meta.wallet+=res.cash;meta.total+=res.cash;
  for(;;){const opts=parts.map(p=>({p,c:p.cost[meta.gear[p.id]]})).filter(o=>o.c!==undefined&&o.c<=meta.wallet).sort((a,b)=>a.c-b.c);if(!opts.length)break;upgrade(meta,opts[0].p.id)}
  const lv=rankOf(meta.total),levels=Object.values(meta.gear).reduce((a,b)=>a+b,0);
  rows.push({r,cash:res.cash,stars:res.stars,lv,levels,len:res.len,del:res.del,spill:res.spill});
 }
 console.log('==',name);
 for(const [a,b] of [[1,5],[6,10],[11,20],[21,30],[31,40],[41,50],[51,60],[61,80]]){const w=rows.filter(x=>x.r>=a&&x.r<=b);if(!w.length)continue;const avg=k=>(w.reduce((s,x)=>s+x[k],0)/w.length).toFixed(1);
  console.log(`runs ${a}-${b}: cash ${avg('cash')} stars ${avg('stars')} [0★ ${w.filter(x=>x.stars==0).length}] del ${avg('del')} len ${avg('len')} spill ${avg('spill')} | rank Lv${w.at(-1).lv} goals ${starGoals(w.at(-1).lv)} | upgrades ${w.at(-1).levels}/30`)}
}
