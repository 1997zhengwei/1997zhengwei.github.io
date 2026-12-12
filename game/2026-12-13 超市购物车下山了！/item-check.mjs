import assert from 'node:assert/strict'
import {game,step} from './rules.mjs'
import {cast,rollItem} from './battle.mjs'
import {tracks,course} from './track.mjs'
import {simulate} from './check.mjs'
import {deposit,restore} from './shop.mjs'
function setup(d=0,gap=8){
 const p=game(tracks[0],[],undefined,87)
 p.s=90;p.speed=24;p.d=d;p.bots.length=1
 const b=p.bots[0]
 Object.assign(b,{s:p.s+gap,speed:24,d,target:d,think:100})
 p.shelves=[]
 return [p,b]
}
function tick(p,t,u={}){
 for(let i=0;i<Math.round(t*100);i++)step(p,u,.01)
}
function run(){
 for(const track of tracks){
  const variants=new Set()
  const items=course(track)
  for(let seed=0;seed<18;seed++){
   const p=game(track,items,undefined,seed)
   assert.ok(p.shelves.length>=8)
   variants.add(JSON.stringify(p.bags.map(o=>o.d)))
   for(const {bags,s} of p.shelves){
    assert.ok(bags.length>=2&&s<track.length-30)
    assert.ok(bags.some(b=>b.d>0)&&bags.some(b=>b.d<0))
    for(const b of bags)assert.ok(!items.some(o=>Math.abs(o.s-s)<4&&Math.abs(o.d-b.d)<o.w/2+1))
   }
   tick(p,2.6);assert.ok(p.held);assert.equal(p.used,0)
   assert.ok(cast(p));assert.ok(!cast(p));assert.equal(p.used,1)
  }
  assert.ok(variants.size>10)
 }
 {
  const [p,b]=setup(1,-11)
  p.held='banana';assert.ok(cast(p));tick(p,.4)
  assert.ok(b.skid>0&&b.speed<20&&!p.skid);assert.equal(p.bananaHits,1)
  tick(p,.9);assert.equal(p.peels.length,0)
  const [q,r]=setup(1,-13);r.d=r.target=-4;q.held='banana';cast(q);tick(q,.8)
  assert.ok(!r.skid);tick(q,6);assert.equal(q.peels.length,0)
 }
 {
  const [p,b]=setup(0,20);p.held='paper';cast(p);tick(p,.51)
  assert.ok(b.wrap>1&&b.speed<20);assert.equal(p.paperHits,1)
  tick(p,2);assert.equal(b.wrap,0)
  const [q,r]=setup(0,-21);q.held='paper';assert.ok(!cast(q)&&q.held==='paper')
  r.held='paper';cast(q,r);tick(q,.35,{turn:.94});tick(q,.72)
  assert.ok(!q.wrap&&q.events.some(e=>e.type==='dodge'))
  const [z,c]=setup(0,-32);c.held='paper';cast(z,c);tick(z,1.05)
  assert.ok(z.wrap&&z.speed<20);assert.equal(z.cargo,6)
 }
 {
  const [p,b]=setup(0,1.2);b.d=b.target=1.86;p.held='giant';cast(p);tick(p,.3)
  assert.ok(b.d>2.8&&p.grow===1&&p.pushHits===1)
  tick(p,4.3);assert.equal(p.grow,0)
 }
 {
  const [p]=setup(2,39)
  p.items=[{k:'coin',s:97,d:-4,w:1.16},{k:'coin',s:97,d:-4,w:1.16,energy:true}]
  p.held='magnet';cast(p);tick(p,.6);assert.equal(p.tickets,1);assert.equal(p.pickups,1)
  const s=restore();deposit(s,p);deposit(s,p);assert.equal(s.wallet,1)
  const [q]=setup(2,55);q.s=330;q.side=1;q.items=[{k:'coin',s:336,d:-3,w:1.16}]
  q.held='magnet';cast(q);tick(q,.5);assert.equal(q.tickets,0)
 }
 {
  const [p]=setup(0,32),[q]=setup(0,32);p.held='cola';cast(p);tick(p,3.1);tick(q,3.1)
  assert.equal(p.cola,0);assert.ok(p.s>q.s+23)
  const [z]=setup(0,35);z.held='cola';cast(z);tick(z,1,{brake:true});assert.ok(z.speed<10)
  const fresh=game(p.track);assert.ok(!fresh.held&&!fresh.peels.length&&!fresh.rolls.length&&!fresh.used)
  fresh.held='giant';fresh.done=true;assert.ok(!cast(fresh));fresh.done=false;fresh.intro=true;assert.ok(!cast(fresh))
 }
 // Same compact 22 m pack, with and without a 3 second cola boost.
 const places=[]
 for(const boost of [false,true]){
  const p=game(tracks[0],[],undefined,13)
  Object.assign(p,{s:85,speed:24,shelves:[]})
  p.bots.forEach((b,i)=>Object.assign(b,{s:p.s+4+i*3,d:i%2?3:-3,target:i%2?3:-3,think:50,speed:24}))
  step(p,{},.01);assert.equal(p.rank,8)
  if(boost){p.held='cola';cast(p)}
  tick(p,3);places.push(p.rank)
 }
 assert.equal(places[1],1);assert.ok(places[0]>places[1])
 console.log('Pack test, place from 8th after 3s without and with cola',places)
 const [leader]=setup(0,-10),[tail]=setup(0,10)
 leader.rank=1;tail.rank=8
 let first=0,last=0
 for(let i=0;i<2000;i++){
  const a=rollItem(leader,leader),b=rollItem(tail,tail)
  assert.notEqual(a,'paper');assert.notEqual(b,'banana')
  first+=a==='cola';last+=b==='cola'
 }
 assert.ok(last>first*2)
 console.log('All item tests passed. Cola rate if leading / trailing:',first/2000,last/2000)
}
run()
const n=Number(process.argv[2]||0)
if(n)for(const t of tracks){
 const stats={};let used=0,ai=0,finished=0,rank=0,wins=0,magnetPickups=0
 for(let i=0;i<n;i++){
  const p=simulate(t.id,'expert',i*453+7)
  used+=p.used;ai+=p.bots.reduce((a,b)=>a+b.used,0);magnetPickups+=p.pulled
  if(p.complete){finished++;rank+=p.rank;wins+=p.rank===1}
  for(const e of p.events)stats[e.type]=(stats[e.type]||0)+1
 }
 const list=['banana','magnet','paper','giant','cola','peelHit','paperHit','shove','slipped','wrapped','shoved']
 console.log(t.id,{n,used,ai,finished,wins,rank:+(rank/finished).toFixed(2),magnetPickups},Object.fromEntries(list.map(k=>[k,stats[k]||0])))
}
