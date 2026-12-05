// Long-run progression: a robot starts from zero with one persistent town, banks every run
// and buys the cheapest upgrade or pattern it can afford. Once its districts are painted it
// switches to the owned pattern that covers the least of the town (repainting pays too).
// node tests/career.mjs [runs]
import {freshMeta,freshWorld,bank,upgrades,PATTERNS,buyUpgrade,buyPattern,rankOf,openOf,coverage,patCoverage,totalDone,patIndex,encodeWorld,decodeWorld,nextSeason,seasonRules,capOf} from '../src/rules.mjs';
import {setSeason,SEASONS,seasonOf} from '../src/world.mjs';
import {play,skills} from './bot.mjs';
const runs=+process.argv[2]||100;
const totalUp=upgrades.reduce((a,u)=>a+u.cost.length,0),paid=PATTERNS.filter(p=>p.price).length;
for(const name of ['sloppy','ok','ace']){
 setSeason(0);const meta=freshMeta();let world=freshWorld();const rows=[];const at={};const seasonEnds=[];
 for(let r=1;r<=runs;r++){
  // Repaint with something else once everything open is covered.
  const open=openOf(meta.total);let cov=0;for(let d=0;d<open;d++)cov+=coverage(world,d)/open;
  if(cov>.9&&totalDone(world)>=44){let best=meta.pattern,bc=Infinity;for(const id of meta.owned){let c=0;for(let d=0;d<open;d++)c+=patCoverage(world,d,patIndex(id));if(c<bc){bc=c;best=id}}meta.pattern=best}
  const res=play(r*7+name.length,skills[name],meta,world),b=bank(meta,res.s);
  if(b.opened===1&&!at.B)at.B=r;if(b.opened===2&&!at.C)at.C=r;
  if(b.seasonDone){const ns=nextSeason(meta);world=ns.world;seasonEnds.push(r)}
  for(;;){
   const opts=[...upgrades.map(u=>({k:'u',id:u.id,c:(meta.gear[u.id]||0)<capOf(meta,u.id)?u.cost[meta.gear[u.id]||0]:undefined})),...PATTERNS.filter(p=>p.price&&!meta.owned.includes(p.id)).map(p=>({k:'p',id:p.id,c:p.price}))].filter(o=>o.c!==undefined&&o.c<=meta.coins).sort((a,b)=>a.c-b.c);
   if(!opts.length)break;const o=opts[0];if(o.k==='u')buyUpgrade(meta,o.id);else{buyPattern(meta,o.id);meta.pattern=o.id}
   if(!at.first)at.first=r;
  }
  // Round-trip the save every run, like the browser does.
  world=decodeWorld(JSON.parse(JSON.stringify(encodeWorld(world))));
  const levels=Object.values(meta.gear).reduce((a,b)=>a+b,0),pats=meta.owned.filter(id=>PATTERNS.find(p=>p.id===id).price).length;
  if(['width','tank','speed','magnet'].every(k=>meta.gear[k]>=5)&&!at.t5)at.t5=r;
  if(levels===totalUp&&!at.upg)at.upg=r;
  if(levels===totalUp&&pats===paid&&!at.all)at.all=r;
  rows.push({r,season:res.s.season,len:res.len,area:res.area,re:res.re,coins:b.earned,streets:res.streets,lv:rankOf(meta.total),levels,pats,done:totalDone(world)});
 }
 const size=JSON.stringify(encodeWorld(world)).length;
 console.log(`== ${name}: first buy run ${at.first} | 码头 run ${at.B} | 夜市 run ${at.C} | tier-5 all run ${at.t5} | everything maxed run ${at.upg} | ALL bought run ${at.all} | save ${(size/1024).toFixed(1)} KB`);
 console.log('   seasons finished at runs: '+seasonEnds.map((r,i)=>SEASONS[i%4].name+(i>=4?'²':'')+' '+r).join(' · '));
 for(let n=0;n<=Math.min(7,meta.season);n++){const w=rows.filter(x=>x.season===n);if(!w.length)continue;const avg=k=>(w.reduce((s,x)=>s+x[k],0)/w.length).toFixed(0);console.log(`   ${SEASONS[n%4].name}${n>=4?'(第2年)':''}: ${w.length} runs, len ${avg('len')}s, coins ${avg('coins')}, new ${avg('area')}m², re ${avg('re')}m²`)}
 for(const [a,b] of [[1,1],[2,3],[4,8],[9,15],[16,25],[26,35],[36,50],[51,75],[76,100]]){const w=rows.filter(x=>x.r>=a&&x.r<=b);if(!w.length)continue;const avg=k=>(w.reduce((s,x)=>s+x[k],0)/w.length).toFixed(0);
  console.log(`runs ${a}-${b}: len ${avg('len')}s new ${avg('area')}m² re ${avg('re')}m² coins ${avg('coins')} streets ${avg('streets')} | Lv${w.at(-1).lv} upg ${w.at(-1).levels}/${totalUp} pats ${w.at(-1).pats}/${paid} streetsDone ${w.at(-1).done}/48`)}
}
