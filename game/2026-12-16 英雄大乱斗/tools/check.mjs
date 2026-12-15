// v0.6 HP-bar rules: damage values, HP-empty elimination, ring-out elimination, ledge grab,
// grab/throw, the 8 supers, knockback growing with lost HP, and the 90 s ranking by HP.
import assert from 'node:assert/strict'
import {start,tick,dist,HP,DMG,damageFor,ratings,stats} from '../src/match.mjs'
function duel(id=2,keep=1){
 let r=start(id),p=r.p,q=r.all[1]
 for(let b of r.all.slice(1+keep))b.out=true
 Object.assign(p,{x:0,z:0,energy:100})
 Object.assign(q,{x:0,z:1.65,stun:0,cd:9})
 return {r,p,q}
}
function step(r,n=1,u={}){
 for(let i=0;i<n;i++)tick(r,{x:0,z:0,...u},1/60)
}
const near=(a,b,msg)=>assert(Math.abs(a-b)<1e-6,`${msg}: ${a} != ${b}`)
// light hit
{
 let {r,p,q}=duel()
 step(r,1,{tap:true});near(q.hp,HP-damageFor(p,q,DMG.jab),'jab damage');assert(q.stun>0&&!q.out)
}
// 8 supers: every one costs HP (or, for the shield, reflects onto the attacker)
const superDmg=[DMG.thunder,DMG.dash,DMG.slam,DMG.vine,DMG.disc,DMG.meteor,null,null]
for(let i=0;i<8;i++){
 let {r,p,q}=duel(i)
 if(i===3)q.z=5
 step(r,1,{power:true})
 assert(p.energy===0&&p.ultCD===8,'super fired '+i)
 if(i===2)assert.equal(q.held,p)
 if(i===3)assert(dist(q,p)<2)
 if(i===7){assert(p.shield>2);q.stun=0;q.cd=0;q.attack=.001;q.force=.6}
 step(r,45)
 assert(q.hp<HP,'hero '+i+' deals damage')
 if(superDmg[i]!=null)near(q.hp,HP-damageFor(p,q,superDmg[i]),'super '+i+' damage')
 if(i===6)assert(q.hp<=HP-damageFor(p,q,DMG.wind),'wind')
 if(i===7)assert.equal(p.hp,HP,'shield reflects, holder unhurt')
}
// chase + grab + throw
{
 let {r,p,q}=duel()
 q.z=3.8
 step(r,1,{tap:true});assert(p.chase)
 step(r,26);assert(q.hp<HP&&q.stun>0)
 for(let n=0;n<40&&!p.carry;n++)step(r,1,{z:1})
 assert.equal(p.carry,q)
 const before=q.hp
 step(r,1,{tap:true,x:1});assert(!p.carry&&q.vx>5);near(q.hp,before-damageFor(p,q,DMG.toss),'throw damage')
}
// ledge grab once, then a ring-out eliminates (one life)
{
 let {r,p}=duel()
 p.x=8.3;step(r);assert(p.edge>0);step(r,1,{tap:true})
 assert(!p.edge&&!p.out);step(r,210);assert.equal(p.save,0)
 p.x=8.3;step(r);assert(p.out&&p.cause==='ring'&&!p.spawn,'ring-out eliminates')
 assert(r.over&&r.rank===2)
}
// HP empty eliminates on the spot (knock-down, no sinking)
{
 let {r,p,q}=duel()
 q.hp=5;step(r,1,{tap:true})
 assert(q.out&&q.down&&q.cause==='hp'&&q.hp===0,'HP-empty knock-down');assert.equal(p.ko,1)
 assert(r.over&&r.rank===1)
 step(r,30);assert.equal(q.y,0)
}
// charged hit damage, and knockback grows with lost HP
{
 let push=[]
 for(const hp of [HP,30]){
  let {r,p,q}=duel()
  q.stun=8;q.hp=hp;step(r,54,{down:true});assert.equal(p.charge,1)
  step(r,1,{tap:true});near(q.hp,hp-damageFor(p,q,DMG.jab+DMG.charge),'charged damage');assert(!p.carry)
  push.push(q.vz)
 }
 assert(push[0]>3&&push[1]>push[0]*1.8,'knockback grows with lost HP '+push.map(v=>v.toFixed(1)))
}
// 90 s: ranked by HP left
{
 let {r,p,q}=duel(2,2),o=r.all[2]
 Object.assign(o,{x:-1.25,z:0,cd:9});q.z=1.25;q.cd=9 // ring is at its smallest by 90 s
 p.hp=40;q.hp=70;o.hp=50;r.t=89.99;step(r,2)
 assert(r.over);assert.equal(r.rank,3)
}
console.log('PASS: damage values, 8 supers, grab/throw, ledge grab, ring-out & HP-empty elimination, charged hit, knockback vs lost HP, time-out ranking by HP')

assert.equal(HP,150)
assert.equal(new Set(ratings.map(v=>v.join())).size,8)
for(const v of ratings){
 assert.equal(v.length,6);assert.equal(v.reduce((a,b)=>a+b),20)
 assert(v.every(i=>Number.isInteger(i)&&i>=1&&i<=5))
}
for(const [k,key] of ['attack','defense','speed','stun','push','resist'].entries())
 for(let i=0;i<8;i++)for(let j=0;j<8;j++)
 assert.equal(Math.sign(stats[i][key]-stats[j][key])||0,Math.sign((ratings[i][k]-ratings[j][k])*([1,5].includes(k)?-1:1))||0)
for(const [hp,ko,rank,tie] of [[149,2,2,false],[150,1,1,false],[150,0,1,true]]){
 const {r,p,q}=duel()
 Object.assign(p,{x:9,hp,ko,save:0});Object.assign(q,{x:-9,save:0})
 step(r);assert(p.out&&q.out);assert.equal(r.rank,rank);assert.equal(r.tie,tie)
}
{
 const {r,p,q}=duel();r.t=89.99;p.ko=1;q.z=1.1
 step(r);assert(r.timeout&&r.rank===1&&!r.tie)
}
for(let m=1;m<5;m++){
 const {r,p}=duel();r.map=m;r.t=3.1;step(r);assert(r.zone&&!r.zone.on);assert.equal(p.hp,HP)
 r.t=m===3?3.8:4.7
 if(m===2||m===3)p.z=-4.08
 step(r);assert(r.zone.on)
 if(m===1)assert(p.x>0)
 else assert.equal(p.hp,HP-[0,0,9,19,12][m])
}
console.log('PASS: ratings, simultaneous exits, timeout KO, hazard warnings & effects')

{
 const r=start(0),p=r.p
 Object.assign(p,{x:0,z:0,energy:100})
 for(const q of r.all.slice(1))Object.assign(q,{x:q.x*.5,z:q.z*.5,hp:q.j===1?1:HP})
 step(r,1,{power:true});assert.equal(p.ko,1);assert.equal(p.energy,0)
 step(r,150,{power:true});assert.equal(p.energy,0)
 p.energy=100;step(r,60,{power:true});assert.equal(r.events.filter(e=>e.player&&e.type==='power').length,1)
}
{
 const {r,p,q}=duel(2);q.z=6;step(r,1,{power:true});assert.equal(p.energy,100);assert.equal(p.ultCD,0)
}
console.log('PASS: no instant refund, cooldown on full rage, failed grab free')
