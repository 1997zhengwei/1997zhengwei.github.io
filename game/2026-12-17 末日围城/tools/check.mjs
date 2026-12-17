import assert from 'node:assert/strict'
import {fresh,tick,buy,select,heroes,atk,maxHP,costs} from '../src/world.mjs'
const idle={x:0,z:0},step=(g,u={},n=1)=>{for(let j=0;j<n;j++)tick(g,{...idle,...u},1/60)}
assert.equal(costs.reduce((a,b)=>a+b),585)
{
 let g=fresh()
 assert(!buy(g,1))
 g.coins=4000
 assert(!buy(g,2))
 g.p.hp*=.5
 for(let i=0;i<4;i++){
 while(g.lv[i]<10)assert(buy(g,i))
 assert(!buy(g,i));assert(Math.abs(g.p.hp/maxHP(g)-.5)<.001)
 }
 assert.equal(g.coins,4000-131-585*4)
 g.team=45;step(g,{team:true});assert(g.all>7&&g.team===0)
}
for(let i=0;i<4;i++){
 let g=fresh();g.coins=200;for(let j=1;j<=i;j++)buy(g,j)
 let e=g.mobs[0];e.hp=e.max=5000;e.x=0;e.z=5
 step(g,{skill:true});assert(g.skill===5&&e.hp<e.max)
 g.rage=100;step(g,{ult:true});assert.equal(g.ult,10);assert.equal(g.rage,0)
 select(g,(i+1)%4);assert.equal(g.ult,10)
}
{
 let g=fresh();g.p.hp=1;g.run=10;g.coins=15;let e=g.mobs[0];e.hp=12;e.x=0;e.z=3;e.cd=0
 step(g,{},18);assert(g.dead);step(g,{},125);assert(!g.dead&&g.run===0&&e.hp===12&&g.coins===15&&g.wave===1)
}
for(let plan of ['recruit','upgrade','idle']){
 let g=fresh(),deaths=0,log=[],last=0
 for(let j=0;j<60*440&&g.wave<19;j++){
 const e=g.mobs.slice().sort((a,b)=>Math.hypot(a.x-g.p.x,a.z-g.p.z)-Math.hypot(b.x-g.p.x,b.z-g.p.z))[0]
 const aim=e&&Math.hypot(e.x-g.p.x,e.z-g.p.z)<6
 step(g,plan==='idle'?{}:{hit:true,skill:aim,ult:aim,team:true})
 if(g.dead===2)deaths++
 if(g.wave!==last){last=g.wave;log.push([last,Math.floor(g.time),g.earned,deaths].join('/'))}
 assert(Number.isFinite(g.p.hp)&&g.mobs.every(e=>Number.isFinite(e.x+e.y+e.z)))
 if(plan==='idle')continue
 let i=g.lv.indexOf(0)
 if(i>0&&(plan==='recruit'||i===1||g.lv[g.id]>=4)){if(buy(g,i))console.log('unlock',i,'wave',g.wave,'second',Math.floor(g.time))}
 else buy(g,g.id)
 }
 console.log(plan,log.join(' '),g.lv,g.kills)
}

