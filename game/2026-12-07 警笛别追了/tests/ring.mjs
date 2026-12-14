import {step, freshMeta,createRun} from '../src/rules.mjs';
import {LOOP,BEND} from '../src/city.mjs';
import assert from 'node:assert/strict';
// Sample the centre line every metre. Start at the bay and steer through both
// routes using normal controls, with pursuit, collisions and the stock car enabled.
const path=[];
for(let j=0;j<4;j++){
 const cs=Math.round(Math.cos(j*Math.PI/2)),sn=Math.round(Math.sin(j*Math.PI/2));
 const add=(x,z)=>path.push({x:x*cs-z*sn,z:x*sn+z*cs});
 for(let x=BEND-LOOP;x<LOOP-BEND;x++)add(x,-LOOP);
 for(let i=0;i<79;i++)add(LOOP-BEND+BEND*Math.sin(i*Math.PI/158),BEND-LOOP-BEND*Math.cos(i*Math.PI/158));
}
for(const dir of [1,-1]){
 const s=createRun(freshMeta(),1912),p=s.player;
 const visited=[s.area];
 let i=150,maxError=0;
 const at=n=>path[(n+path.length*2)%path.length];
 for(let f=0;f<60*100;f++){
  const dist=n=>Math.hypot(at(n).x-p.x,at(n).z-p.z);
  if(p.z < -179 || visited.length>2 ||i!==150){
   let best=i;
   for(let k=1;k<=25;k++)if(dist(i+dir*k)<dist(best))best=i+dir*k;
   i=best;
   if(Math.abs(i-150)>45)maxError=Math.max(maxError,dist(i));
  }
  let target=p.z>-179&&i===150?{x:0,z:-200}:at(i+dir*14);
  step(s,1/60,{aim:Math.atan2(target.x-p.x,target.z-p.z),skill:s.skillT<=0,throttle:1});
  if(s.area!==visited.at(-1))visited.push(s.area);
  if(s.over || dir*(i-150)>=path.length)break;
 }
 console.log({dir,i,visited,t:s.t,maxError,hp:p.hp,score:s.score,over:s.over});
 assert.deepEqual(visited,dir===1?[0,1,2,3,4,1]:[0,1,4,3,2,1]);
 assert.ok(!s.over && dir*(i-150)>=path.length);
}

