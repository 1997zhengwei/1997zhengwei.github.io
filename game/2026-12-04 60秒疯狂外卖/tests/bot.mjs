// Headless robot riders: node tests/bot.mjs [runs]
import {fresh,freshMeta,advance,start,activeTarget,angle,clamp,rating} from '../src/rules.mjs';
import {routePath,pointAhead} from '../src/nav.mjs';
const runs=+process.argv[2]||8;
export function pilot(s,skill,rnd){
 const t=activeTarget(s),path=routePath(t.id,s.x,s.z,14,s.y),p=pointAhead(path,skill.look);
 const want=Math.atan2(p.x-s.x,-(p.z-s.z)),diff=angle(want-s.heading);
 // Glance at traffic: swerve from a car in the cone ahead.
 let dodge=0;const fx=Math.sin(s.heading),fz=-Math.cos(s.heading);
 for(const c of s.cars){const rx=c.x-s.x,rz=c.z-s.z,ah=rx*fx+rz*fz,sd=rx*-fz+rz*fx;if(ah>0&&ah<skill.eye&&Math.abs(sd)<2.6)dodge+=(sd>0?-1:1)*(1-ah/skill.eye)}
 return {gas:true,steer:clamp(diff*skill.gain+dodge*1.4+(rnd()-.5)*skill.noise,-1,1)};
}
export function play(seed,skill,gear,total=0){
 const meta=freshMeta();meta.gear={...meta.gear,...gear};meta.total=total;
 const s=fresh(meta,seed);start(s);let r=seed*99991%2147483647||5;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
 const tally={crash:0,bump:0,hard:0,spill:0,near:0,smash:0,jump:0,boost:0,hot:0};let input={gas:true,steer:0},hold=0;
 while(!s.over&&s.time<400){
  if(hold<=0){input=pilot(s,skill,rnd);hold=skill.react}
  hold-=1/60;advance(s,1/60,input);
  for(const e of s.events.splice(0)){if(e.type in tally)tally[e.type]++;if(e.type==='bump'&&e.hard)tally.hard++}
 }
 return {spill:0,...{},cash:s.cash,shieldUsed:s.shieldUsed,del:s.delivered,perfect:s.perfect,len:Math.round(s.time),combo:s.bestCombo,stars:rating(s.cash,s.goals),...tally};
}
export const skills={ace:{look:5,gain:2.6,noise:0,react:1/60,eye:9},ok:{look:4.5,gain:2.2,noise:.5,react:.12,eye:6},sloppy:{look:4,gain:1.7,noise:1.1,react:.22,eye:0}};
if(process.argv[1].endsWith("bot.mjs"))for(const [name,skill] of Object.entries(skills))for(const gear of [{},{motor:5,tyres:5,bag:5,shield:5,tips:5,alarm:5}]){
 const res=[];for(let i=1;i<=runs;i++)res.push(play(i,skill,gear));
 const avg=k=>(res.reduce((a,b)=>a+b[k],0)/res.length).toFixed(1);
 console.log(name.padEnd(7),gear.motor?'maxed':'stock','cash',avg('cash'),'[',Math.min(...res.map(r=>r.cash)),'-',Math.max(...res.map(r=>r.cash)),'] del',avg('del'),'perf',avg('perfect'),'len',avg('len'),'combo',avg('combo'),'stars',avg('stars'),'| crash',avg('crash'),'hard',avg('hard'),'spill',avg('spill'),'near',avg('near'),'smash',avg('smash'),'jump',avg('jump'));
}
