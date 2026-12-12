import assert from 'node:assert/strict'
import {restore,deposit,available,cleared,resumeTour} from './shop.mjs'
import {game} from './rules.mjs'
import {tracks} from './track.mjs'
import {simulate} from './check.mjs'
const s=restore()
function round(level,rank,complete=true,pro=false){
 const p=game(tracks[level],[],{...s,pro})
 Object.assign(p,{done:true,time:66,rank,complete})
 deposit(s,p)
 const before=JSON.stringify(s)
 deposit(s,p)
 assert.equal(JSON.stringify(s),before)
 return !!p.unlocked
}
for(let i=0;i<8;i++){
 assert.equal(cleared(s),i)
 assert.ok(available(s,i))
 assert.ok(!available(s,i,true)&&!available(s,i+1))
 assert.ok(!round(i,1,false)&&!round(i,4)&&!available(s,i,true))
 assert.ok(round(i,3)&&available(s,i,true))
 assert.ok(!round(i,4)&&!round(i,1,true,true))
 assert.equal(cleared(restore(s)),i+1)
}
assert.ok(!available(s,8)&&!available(s,-1))
for(let mask=0;mask<256;mask++){
 const old=restore({...s,level:7,pro:true,wallet:999,model:2,owned:[true,true,true]})
 for(let i=0;i<8;i++)if(!(mask&(1<<i)))old.best[i]=null
 resumeTour(old)
 const gap=mask===255?8:Math.log2((mask+1)&~mask)
 assert.equal(cleared(old),gap)
 assert.equal(old.level,Math.min(7,gap))
 assert.equal(old.pro,gap===8)
 assert.equal(old.wallet,999);assert.equal(old.model,2)
 assert.deepEqual(old.best.slice(8),s.best.slice(8))
}
console.log('PASS unlock boundary, DNF, replay, pro, all 256 legacy combinations')
const tour=restore()
for(let i=0;i<tracks.length;i++){
 assert.ok(available(tour,i))
 let attempts=0,p
 do{
  p=simulate(i,'expert',2026+attempts)
  deposit(tour,p)
  attempts++
 }while(!available(tour,i,true)&&attempts<40)
 assert.ok(available(tour,i,true))
 console.log('Map',i+1,'rank',p.rank,'tries',attempts)
}
