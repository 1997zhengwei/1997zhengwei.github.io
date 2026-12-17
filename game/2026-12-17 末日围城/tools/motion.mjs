import assert from 'node:assert/strict'
import {fresh,tick,surface,trees} from '../src/world.mjs'
const step=(g,n,u={})=>{for(let j=0;j<n;j++)tick(g,{x:0,z:0,...u},1/60)}
function setup(x=0,z=0,id=0){
 const g=fresh()
 Object.assign(g.p,{x,z});g.id=id;g.lv[id]=1;g.mobs=[];g.delay=30
 return g
}
for(let id=0;id<4;id++){
 for(const t of trees){
 const g=setup(0,t.z,id)
 step(g,90,{x:Math.sign(t.x)})
 assert(Math.abs(g.p.x)<4.53&&Math.abs(g.p.x)>4.5)
 assert(g.p.run<.001)
 }
 const g=setup(0,9,id)
 step(g,90,{x:1})
 assert(g.p.x<4.53&&g.p.x>4.51)
 step(g,15,{x:1,z:1});assert(g.p.z>10&&g.p.x<4.53)
 step(g,60,{x:1,z:1});assert(g.p.x>6)
 const b=setup(0,9,id);step(b,21,{x:1});step(b,1,{x:1,jump:true,leap:true});step(b,55,{x:1,jump:id===3})
 assert(b.p.x>7.5)
 const c=setup(0,0,id)
 step(c,30,{x:1});const v=c.p.mx
 step(c,1,{x:-1});assert(c.p.mx>0&&c.p.mx<v)
 step(c,18);assert(Math.abs(c.p.mx)<.01)
}
{
 const g=setup(0,9);step(g,60,{x:1});g.cars=g.cars.filter(e=>e.x!==6||e.z!==9)
 step(g,35,{x:1});assert(g.p.x>8)
}
for(const t of [0,1,2,3,4]){
 const g=fresh(),e=g.mobs[0];g.mobs=[e]
 Object.assign(e,{x:0,z:4.45,hp:500,max:500,cd:0,t})
 step(g,1);assert(e.wind>0)
 step(g,1,{hit:true});assert(e.stun>0&&!e.wind&&e.hp<500)
 step(g,14);assert.equal(g.p.hp,170);assert(e.z>4.45)
 step(g,300);assert(g.p.hp<170,'mob '+t)
}
{
 const g=fresh(),e=g.mobs[0];g.mobs=[e]
 Object.assign(e,{x:0,z:4.45,hp:1500,max:1500,b:1,cd:0})
 step(g,1);step(g,1,{hit:true});assert(e.wind>0&&e.stun>0)
 step(g,75,{hit:true});assert(g.p.hp<170)
}
console.log('PASS: 4 hero start/stop, 4 trees, sliding, jump/flight, wreck clearance, melee and special interruption, boss resistance')


