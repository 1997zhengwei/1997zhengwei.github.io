// Robot police dogs: node tests/bot.mjs [runs]
import {fresh,freshMeta,advance,start,angle,thiefVisible,DOGS} from '../src/rules.mjs';
import {findPath,clearLine} from '../src/nav.mjs';
// lead: how well it cuts the thief off; aim: how close it waits before pouncing (×reach);
// jitter: wobbly thumb; react: how often it looks again (s); sniff: uses the nose when he hides.
export const skills={
 ace:{lead:.9,aim:.92,jitter:.08,react:1/30,sniff:1},
 ok:{lead:.5,aim:.85,jitter:.35,react:.12,sniff:.7},
 sloppy:{lead:.1,aim:1.25,jitter:.8,react:.25,sniff:.3}
};
export function makePilot(skill){
 let path=null,repath=0,last=null;
 return (s,dt,rnd)=>{
  const out={move:{x:0,z:0},act:false,sniff:false};const t=s.thief;
  repath-=dt;
  if(!t||t.state!=='flee')return out;
  const seen=thiefVisible(s);
  if(seen)last={x:t.x,z:t.z};else if(s.sniffCool<=0&&rnd()<skill.sniff)out.sniff=true;
  const dist=Math.hypot(t.x-s.x,t.z-s.z);
  let tx=(last||t).x,tz=(last||t).z;
  if(seen){const lead=Math.min(1.2,dist/s.speed)*skill.lead;tx+=t.vx*lead;tz+=t.vz*lead}
  if(!clearLine(s.x,s.z,tx,tz,s.open)){if(repath<=0||!path){repath=.5;path=findPath(s.x,s.z,tx,tz,s.open)}
   if(path){while(path.length>2&&Math.hypot(path[1].x-s.x,path[1].z-s.z)<1.2)path.shift();const w=path[1]||path[0];tx=w.x;tz=w.z}}else path=null;
  const a=Math.atan2(tx-s.x,-(tz-s.z))+(rnd()-.5)*skill.jitter;
  out.move={x:Math.sin(a),z:-Math.cos(a)};
  // pounce when close and roughly facing him
  const face=Math.abs(angle(Math.atan2(t.x-s.x,-(t.z-s.z))-s.h));
  if(seen&&dist<s.reach*skill.aim&&face<.6&&s.pounceCool<=0)out.act=true;
  return out;
 };
}
export function play(seed,skill,meta=freshMeta(),limit=600){
 const s=fresh(meta,seed);start(s);let r=seed*99991%2147483647||5;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
 const pilot=makePilot(skill),tally={catch:0,escape:0,pounce:0,whiff:0,oops:0,slip:0,juke:0,alarm:0,disguise:0,sniffy:0};let input={move:{x:0,z:0}},hold=0;
 const caseT=[];let since=0;
 while(!s.over&&s.time<limit){
  if(hold<=0){input=pilot(s,skill.react,rnd);hold=skill.react}else{input.act=false;input.sniff=false}hold-=1/60;
  advance(s,1/60,input);since+=1/60;
  for(const e of s.events.splice(0)){if(e.type in tally)tally[e.type]++;if(e.type==='alarm')since=0;if(e.type==='catch')caseT.push(since)}
 }
 const avgCase=caseT.length?caseT.reduce((a,b)=>a+b,0)/caseT.length:0;
 return {s,len:Math.round(s.time),coins:s.coins+s.catches*4,streak:s.bestStreak,caseT:avgCase,...tally};
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('bot.mjs')){
 const runs=+process.argv[2]||6;
 for(const [name,skill] of Object.entries(skills))for(const [label,dog,gear,total] of [['corgi stock','corgi',{paws:0,pounce:0,nose:0,grit:0},0],['shepherd 3','shepherd',{paws:3,pounce:3,nose:3,grit:3},2000],['malinois max','malinois',{paws:5,pounce:5,nose:5,grit:5},6000]]){
  const res=[];for(let i=1;i<=runs;i++){const m=freshMeta();m.gear=gear;m.dog=dog;m.dogs=[dog];m.total=total;res.push(play(i,skill,m))}
  const avg=k=>(res.reduce((a,b)=>a+b[k],0)/res.length).toFixed(1);
  console.log(name.padEnd(7),label.padEnd(13),'len',avg('len'),'coins',avg('coins'),'case',avg('caseT')+'s','| catch',avg('catch'),'escape',avg('escape'),'streak',avg('streak'),'pounce',avg('pounce'),'whiff',avg('whiff'),'oops',avg('oops'),'slip',avg('slip'),'juke',avg('juke'),'hide',avg('disguise'));
 }
}
