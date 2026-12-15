import assert from 'node:assert/strict'
import {start,step,launchZone,prices,levels,reward,heights} from '../src/race.mjs'
function isolate(type,d,x=0,skin=0,lv=1){
 const r=start(0,42,skin,lv)
 r.t=7
 for(const c of r.runners.slice(1)){c.s=-50;c.done=true}
 const idx=r.tests.findIndex(o=>o.type===type),o=r.tests[idx],p=r.p
 Object.assign(p,{idx,s:o.s-d,x,v:22,press:true,height:1})
 return {r,o,p}
}
function cross(r,hold,x=r.p.x){
 const idx=r.p.idx
 for(let i=0;i<500&&r.p.idx===idx;i++)step(r,1/90,{hold,x})
 assert.equal(r.p.idx,idx+1)
}
let windows=0
for(const skin of [0,1,2,3,4,5])for(let lv=1;lv<=3;lv++)for(const v of [16,22,30,36,41,46])for(const point of [0,.25,.5,.75,1]){
 const {p,r,o}=isolate('g',10,0,skin,lv)
 p.v=v
 const {near,far}=launchZone(p)
 p.s=o.s-near-(far-near)*point
 cross(r,false)
 assert.equal(p.fall,0,'bad green zone at '+[skin,lv,v,point])
 assert.equal(p.hops,1);windows++
}
for(const d of [30,13,2]){
 const {r,p}=isolate('g',d);cross(r,false)
 assert.equal(p.dunk>0,d!==13)
}
for(const d of [10,35,73]){
 const {r,p}=isolate('b',d);cross(r,false)
 assert.equal(p.hops,0);assert.equal(p.clean,1)
}
for(const way of ['middle','blue','green','blueWrong','greenWrong']){
 const {r,p,o}=isolate('f',18)
 p.evo=2;p.x=way==='middle'?0:way.startsWith('blue')?o.x:-o.x
 if(way==='greenWrong')p.press=false,p.height=0
 cross(r,way==='green'||way==='blueWrong')
 assert.equal(p.evo,({middle:1,blue:3,green:4,blueWrong:0,greenWrong:1})[way])
}
{
 const {r,p}=isolate('b',13);p.evo=5;cross(r,true)
 assert.equal(p.evo,0);assert(p.spin>0)
}
{
 const {r,p,o}=isolate('p',45);p.press=false;p.height=0;p.x=o.x
 cross(r,false)
 assert(p.boost>1.8);assert.equal(p.stars,1);assert.equal(p.evo,1)
}
for(const lv of [1,2,3]){
 const duck=isolate('g',2,0,2,lv);cross(duck.r,true)
 assert(Math.abs(duck.p.dunk-1.05*(1-.22*lv))<.001)
 const rocket=isolate('g',13,0,3,lv)
 cross(rocket.r,false)
 rocket.p.boost=0
 while(rocket.p.air)step(rocket.r,1/90,{hold:false,x:0})
 assert.equal(rocket.p.boost,.4*lv)
}
assert.equal(heights[5],8)
const cost=prices.reduce((a,b)=>a+b)+6*(levels[2]+levels[3])
assert.equal(cost,1417)
for(let l=0;l<3;l++){
 const r=start(l)
 assert(r.tests.filter(o=>o.type==='f').length>=3)
 assert.equal(r.p.place,6)
 assert.equal(r.tests.length,r.stars.length)
 assert(reward({...r.p,stars:r.stars.length,place:1})<levels[2])
}
console.log('PASS',windows,'green jumps, early/late falls, both gates and center, shrink, chain, skills, prices')
