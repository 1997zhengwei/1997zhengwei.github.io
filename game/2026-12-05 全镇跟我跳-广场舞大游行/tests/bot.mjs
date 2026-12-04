// Robot dancers: node tests/bot.mjs [runs]
import {fresh,freshMeta,advance,start,angle,clamp,readyStage,fanRadius,songEarnings} from '../src/rules.mjs';
import {findPath} from '../src/nav.mjs';
export const skills={
 ace:{gain:2.6,noise:0,react:1/60,eye:9,fanMin:2,stageAt:60},
 ok:{gain:2.2,noise:.5,react:.12,eye:6,fanMin:2,stageAt:50},
 sloppy:{gain:1.7,noise:1.1,react:.25,eye:0,fanMin:1,stageAt:35}
};
export function makePilot(skill){
 let path=null,goal=null,repath=0;
 return (s,dt,rnd)=>{
  repath-=dt;
  if(repath<=0){
   repath=.35;goal=null;
   const st=readyStage(s);
   if(st&&s.line.length>=4&&s.energy<skill.stageAt)goal=st;
   else{let bd=Infinity;for(const p of s.free){if(p.flee>0)continue;const d=Math.hypot(p.x-s.x,p.z-s.z);if(d<bd){bd=d;goal=p}}}
   path=goal?findPath(s.x,s.z,goal.x,goal.z,s.open):null;
  }
  let tx=s.x+Math.sin(s.heading),tz=s.z-Math.cos(s.heading);
  if(path){while(path.length>2&&Math.hypot(path[1].x-s.x,path[1].z-s.z)<1.6)path.shift();const w=path[1]||path[0];tx=w.x;tz=w.z}
  const want=Math.atan2(tx-s.x,-(tz-s.z));let steer=angle(want-s.heading)*skill.gain;
  const fx=Math.sin(s.heading),fz=-Math.cos(s.heading);
  for(const c of s.cars){const rx=c.x-s.x,rz=c.z-s.z,ah=rx*fx+rz*fz,sd=rx*-fz+rz*fx;if(ah>0&&ah<skill.eye&&Math.abs(sd)<2.6)steer+=(sd>0?-1:1)*(1-ah/skill.eye)*1.4}
  const near=s.free.filter(p=>Math.hypot(p.x-s.x,p.z-s.z)<fanRadius(s.gear)).length;
  return {steer:clamp(steer+(rnd()-.5)*skill.noise,-1,1),fan:near>=skill.fanMin};
 };
}
export function play(seed,skill,meta=freshMeta()){
 const s=fresh(meta,seed);start(s);let r=seed*99991%2147483647||5;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
 const pilot=makePilot(skill),tally={cut:0,honk:0,stage:0,bump:0,fan:0,lamp:0};let input={steer:0},hold=0;
 while(!s.over&&s.time<600){
  if(hold<=0){input=pilot(s,skill.react,rnd);hold=skill.react}hold-=1/60;
  advance(s,1/60,input);input.fan=false;
  for(const e of s.events.splice(0))if(e.type in tally)tally[e.type]++;
 }
 return {s,len:Math.round(s.time),peak:s.peak,end:s.line.length,rec:s.recruits,coins:songEarnings(s),lost:s.lost,...tally};
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('bot.mjs')){
 const runs=+process.argv[2]||6;
 for(const [name,skill] of Object.entries(skills))for(const gear of [{speaker:0,fan:0,shoes:0},{speaker:5,fan:5,shoes:5}]){
  const res=[];for(let i=1;i<=runs;i++){const m=freshMeta();m.gear=gear;res.push(play(i,skill,m))}
  const avg=k=>(res.reduce((a,b)=>a+b[k],0)/res.length).toFixed(1);
  console.log(name.padEnd(7),gear.fan?'maxed':'stock','len',avg('len'),'peak',avg('peak'),'rec',avg('rec'),'coins',avg('coins'),'| stage',avg('stage'),'lamp',avg('lamp'),'cut',avg('cut'),'lost',avg('lost'),'honk',avg('honk'),'bump',avg('bump'),'fan',avg('fan'));
 }
}
