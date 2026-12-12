import assert from 'node:assert/strict'
import {tracks,course} from './track.mjs'
import {restore,buy,deposit} from './shop.mjs'
import {cast} from './battle.mjs'
import {game,step,drag,clamp} from './rules.mjs'
import {pathToFileURL} from 'node:url'
export function pilot(p,type,rand){
 const horizon=type==='expert'?30:23
 const danger=p.items.find(o=>!o.hit&&o.s>p.s-1&&o.s<p.s+horizon&&o.k!=='coin'&&o.k!=='ramp'&&Math.abs(o.d-p.d)<o.w/2+.93)
 const ramp=p.items.find(o=>o.s>p.s+5.9&&o.s-p.s<35&&o.k==='ramp')
 const coupon=p.items.find(o=>!o.hit&&o.s>p.s&&o.s-p.s<22&&o.k==='coin'&&Math.abs(o.d-p.d)<4.5)
 let dest=p.d
 if(Math.abs(p.d)>4.85)dest=p.d*.7
 if(danger){
  const side=Math.abs(danger.d)>2.5?-Math.sign(danger.d):(p.d-danger.d>0?1:-1)
  dest=danger.d+side*(danger.w/2+1.3)
 }
 if(type==='expert'&&ramp&&!danger)dest=ramp.d
 if(type==='expert'&&coupon&&!danger&&!ramp&&!p.air)dest=coupon.d
 const f=p.track.forks[p.fork]
 if(type==='expert'&&f&&p.s>f.s-37&&p.s<f.s+46)dest=f.fast*3.45
 if(p.side&&dest*p.side<1)dest=p.side*3.4
 if(type==='casual'&&rand()<.32)dest=p.d
 const axis=clamp(.28*(dest-p.d)+(rand()-.5)*(type==='expert'?.065:.33),-1,1)
 return {turn:axis,brake:!!danger&&type==='casual'&&p.speed>20&&rand()<.38}
}
export function simulate(level,type,seed,dt=1/60,profile=restore()){
 let z=seed,rand=()=>((z=Math.imul(z,1664525)+1013904223>>>0)/4294967296)
 const p=game(tracks[level],undefined,profile,seed);let next=0,u={}
 for(let i=0;i<180/dt&&!p.done;i++){
  if(next<=p.time){
   if(type!=='idle'&&p.held&&p.time-p.bagTime>.45)cast(p)
   u=type==='idle'?{}:pilot(p,type,rand)
   next=p.time+(type==='expert'?.065:.18)+rand()*.075
  }
  step(p,u,dt)
  assert.ok(p.air>=0&&p.cargo>=0&&p.cargo<=6&&Math.abs(p.d)<=6.241&&Number.isFinite(p.speed))
 }
 assert.ok(p.done)
 const before=p.s
 step(p,{},.01);assert.equal(before,p.s)
 return p
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log("Map Pilot Finishes Rank Time Picked Earned Wins")
 const n=Number(process.argv[2]||35)
 regression()
 for(const level of tracks.keys())for(const skill of ['idle','casual','expert','turbo','pro']){
  const data=['pro','turbo'].includes(skill)?restore({pro:skill==='pro',levels:[4,4,4],owned:[true,true,true],model:2}):restore()
  const results=Array.from({length:skill==='idle'?2:n},(_,i)=>simulate(level,['pro','turbo'].includes(skill)?'expert':skill,1303+i*92,1/60,data))
  for(const p of results)deposit(data,p)
  const wins=results.filter(x=>x.complete)
  let mean=(prop,arr=wins)=>+(arr.reduce((a,p)=>a+p[prop],0)/Math.max(1,arr.length)).toFixed(2)
  if(['expert','turbo','pro'].includes(skill))assert.ok(wins.length)
  console.log([level,skill, wins.length,mean('rank'),mean('time'),mean('tickets',results),data.wallet/results.length,wins.filter(x=>x.rank===1).length].join(' '))
 }
}
function regression(){
 for(let i=1;i<100;i++)assert.equal(drag(i*.01),-drag(-i*.01))
 for(const track of tracks){
  const items=course(track);items[0].hit=true
  const r=game(track,items)
  assert.ok(r.items.every(o=>!o.hit));assert.equal(r.bots.length,7)
  for(const [i,f] of track.forks.entries())for(const side of [-1,1]){
   const p=game(track)
   Object.assign(p,{fork:i,s:f.s-.01,d:side*3.4,speed:27})
   p.bots.length=0
   step(p,{},.01)
   assert.equal(p.side,side);assert.equal(p.fast,side===f.fast)
   for(let j=0;j<1300&&p.s<f.e&&!p.launch;j++){
    if(p.s>=f.s)assert.ok(p.d*side>=.8299)
    step(p,{turn:side===f.fast&&p.s<f.s+48?0:-side*.6},.01)
   }
   assert.equal(p.side,0);assert.equal(p.fork,i+1);assert.ok(!p.launch)
  }
  for(const fps of [30,60,90,120])simulate(track.id,'expert',13,1/fps)
 }
 const old=restore({wallet:152,level:2,owned:[true,true,true],model:2,levels:[3,2,3],best:[null,{time:68,rank:1},null,null,null,{time:76,rank:2}]})
 assert.equal(old.wallet,152);assert.equal(old.level,2);assert.equal(old.model,2);assert.deepEqual(old.levels,[3,2,3])
 assert.equal(old.best[1].rank,1);assert.equal(old.best[2+tracks.length].rank,2);assert.equal(old.best[5],null)
 const bad=restore({model:2,levels:[5,-1,null],wallet:-1000,owned:[],level:8,best:[{time:'bad'}]})
 assert.deepEqual(bad,restore());assert.equal(buy(bad,'part',0),false)
 const wallet=restore({wallet:1500})
 assert.ok(buy(wallet,'cart',1));assert.equal(wallet.wallet,1408)
 assert.equal(buy(wallet,'cart',1),false);buy(wallet,'cart',2);buy(wallet,'cart',1);assert.equal(wallet.wallet,1173)
 for(let i=0;i<3;i++){for(let j=0;j<4;j++)assert.ok(buy(wallet,'part',i));assert.ok(!buy(wallet,'part',i))}
 const p=game(tracks[0],[{k:'coin',s:2,d:3,w:1.16},{k:'van',s:6,d:0,w:3.15}],wallet)
 p.bots.length=0;p.cargo=4;p.pickups=p.tickets=p.paid=11
 for(let j=0;j<150;j++)step(p,{},.01)
 assert.equal(p.shield,5);assert.equal(p.cargo,5);assert.equal(p.tickets,12)
 const start=wallet.wallet
 deposit(wallet,p);deposit(wallet,p);assert.equal(wallet.wallet,start+1)
 p.done=true;deposit(wallet,p);deposit(wallet,p);assert.equal(wallet.wallet,start+1);assert.equal(wallet.races,1)
 const full=simulate(1,'expert',27,1/60,restore({pro:true,levels:[4,4,4]}))
 assert.ok(full.complete);deposit(wallet,full);const before=JSON.stringify(wallet);deposit(wallet,full)
 assert.equal(before,JSON.stringify(wallet));assert.ok(wallet.best[tracks.length+1]);assert.ok(!wallet.best[1])
 assert.deepEqual(restore(JSON.parse(before)),wallet)
 console.log('PASS all fork paths, input symmetry, restart, 30/60/90/120 Hz, garage, save, shield, refill, deposit, separate pro record')
}
