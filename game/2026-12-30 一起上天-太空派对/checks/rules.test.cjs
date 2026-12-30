'use strict';
const R=require('../rules.js'),test=require('node:test'),assert=require('node:assert/strict');
test('all seats count, overloading never pays, disco multiplies only successful flights',()=>{
 for(let c=1;c<9;c++){
  for(let n=0;n<18;n++){
   const ok=n>0&&n<=c?(n===c?3:1):0;
   assert.equal(R.score(n,c),ok);assert.equal(R.score(n,c,2),ok*2)
  }
 }
 const s=R.game(1,89);assert(!R.select(s,3));assert(!R.select(s,-1));assert(R.select(s,2));assert(!R.select(s,2));
 while(s.phase==='pick')R.tick(s);
 assert(!R.select(s,0));assert.equal(s.seats[0],2)
});

test('streak resets, gold doubles launch payouts but not checkpoint rewards',()=>{
 let p=R.wallet(),combo=0;
 for(const [base,expected] of [[3,30],[3,50],[6,80],[3,80],[1,10],[3,30],[0,0],[3,30]]){
  const b=R.payout(p,combo,base,base>=3,false,1);assert.equal(b.earned,expected);
  p=b.state;combo=b.combo
 }
 const s=R.game(1,71,{levels:[5,5,5],lights:1});
 s.seats=[1,1,1,0,0,2,2,2];s.caps=[2,3,3];s.tick=s.cfg.seconds*20-1;s.distance=4;
 R.tick(s);assert.equal(s.distance,8);assert.equal(s.pilot.coins,160);assert.equal(s.prize,100);
 while(s.phase!=='end')R.tick(s);
 R.tick(s);assert.equal(s.pilot.coins,160);assert.equal(s.takings,160)
});
test('all 15 upgrades, insufficient funds, migration and tier limits',()=>{
 assert.equal(R.migrate({xp:11,energy:40}).coins,150);
 let p=R.wallet({coins:7500});assert.equal(R.buy(p,3),p);
 for(let i=0;i<3;i++){
  for(let j=1;j<=5;j++){
   p=R.buy(p,i);assert.equal(p.levels[i],j)
  }
  assert.equal(R.buy(p,i),p)
 }
 assert.equal(p.coins,0);const empty=R.wallet();assert.equal(R.buy(empty,0),empty)
});
test('perfect launches light the engine across retries, normal flights cannot charge it',()=>{
 for(let level=1;level<=5;level++){
  let p=R.wallet({levels:[level,0,0]});
  for(let k=1;k<=7-level;k++){
   const b=R.payout(p,0,6,true,false,1);
   assert.equal(b.bonus,Number(k===7-level));
   p=R.game(1,13,b.state).pilot;
   assert.equal(R.payout(p,0,1,false,false,1).state.lights,p.lights)
  }
  assert.equal(p.lights,0)
 }
});
test('only overloaded passengers can be rescued, no coins or combo on rescue',()=>{
 const p=R.wallet({levels:[5,5,5],lights:1});
 for(const [over,roll,ok] of [[false,0,false],[true,.3,false],[true,.29,true]]){
  const b=R.payout(p,3,0,false,over,roll);
  assert.equal(b.rescue,ok);assert.equal(b.earned,0);assert.equal(b.combo,0);assert.deepEqual(b.state,p)
 }
 const s=R.game(31,1,p);s.seats.fill(0);s.tick=s.cfg.seconds*20-1;s.seed=0xa17e523b^1972;
 R.tick(s);assert(s.board.rescue);assert.equal(s.lives,3);assert.equal(s.distance,1)
});
test('30 checkpoints, every event, capacity conservation, reachable goals and result holds',()=>{
 const events=new Set();
 for(let lv=1;lv<=30;lv++){
  let wins=0,loss=0;
  for(let j=0;j<60;j++){
   const s=R.game(lv,12345+j*78345);let ticks=0,total=0;
   while(s.phase!=='end'){
    if(s.phase==='pick'){
     if(s.tick===0){events.add(s.event.kind);assert(s.cfg.n>=8&&s.cfg.n<=15);assert(s.caps.every(n=>n>0))}
     if(j&&s.tick===8)R.select(s,0);
     const left=Math.round((s.cfg.seconds-s.t)*20);
     if(j&&[55,35,22,9].includes(left)){
      const v=R.view(s);let pts=v.nums.map((n,i)=>R.score(n+(v.seats[0]===i?0:1),v.caps[i],v.mult[i])+.01*(v.seats[0]===i));R.select(s,pts.indexOf(Math.max(...pts)))
     }
    }
    const phase=s.phase;R.tick(s);assert(++ticks<1100);
    if(s.phase==='fly'&&phase==='pick'){
     assert(s.seats.slice(1).every(k=>k!==-1));let b=s.board;
     assert.equal(b.nums.reduce((n,m)=>m+n,0),s.seats.filter(k=>k>=0).length+s.loads.reduce((n,m)=>n+m,0));
     if(s.event.kind===6)assert(s.event.abduct>0);
     if(s.event.kind===7)assert(s.freeze);
     total+=b.gain
    }
   }
   assert.equal(total,s.distance);assert.equal(s.win,s.distance>=s.cfg.goal);
   if(s.win)wins++;else loss++;
   assert(s.history.length<=5);let before=JSON.stringify(s);R.tick(s);assert.equal(JSON.stringify(s),before)
  }
  assert(wins>=2&&loss>0,'unbalanced '+lv)
 }
 assert.equal(events.size,8)
});
test('endless ends on the third missed flight; replay with same seed is reproducible',()=>{
 const a=R.game(31,3345),b=R.game(31,3345);
 for(let t=0;t<750;t++){R.tick(a);R.tick(b)}
 assert.deepEqual(a,b);assert.equal(a.phase,'end');assert.equal(a.lives,0);assert.equal(a.distance,0);assert.equal(a.round,2)
});
test('endless rules remain valid at maximum speed',()=>{
 const s=R.game(31,152);
 for(let i=0;i<80;i++){
  while(s.phase==='pick')R.tick(s);
  assert(s.cfg.seconds>=3.3);
  assert(s.seats.slice(1).every(k=>k!==-1));assert(s.history.length<=5);
  s.lives=3;
  while(s.phase==='fly')R.tick(s)
 }
 assert.equal(s.round,80)
});
