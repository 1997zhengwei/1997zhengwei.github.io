const R=require('../rules.js'),assert=require('node:assert/strict'),test=require('node:test');
test('30 stages, 3 to 2 to 1, victory and progression',()=>{
 let d=R.profile();
 for(let i=0;i<30;i++){
  let won=false;
  for(let j=0;j<30&&!won;j++){
   let s=R.start(15434+j*1823,d);assert.equal(s.players.length,[6,8,9,10,12][i%5]);
   const own=s.boats[0];
   while(s.phase!=='end'){
    if(s.phase==='race'&&s.tick%7===0){
     const p=s.players[0];R.think(s,p);let o=R.options(s,p);if(!o.lock&&(o.enemy||o.box))p.act=1
    }
    R.step(s);
    if(s.tick===950)assert.equal(s.boats.filter(b=>b.until>s.t).length,2);
    if(s.tick===1550){assert.equal(s.boats.filter(b=>b.until>s.t).length,1);assert.equal(s.boats[0],own)}
   }
   assert(s.players.every(p=>Number.isFinite(p.x+p.z+p.y)));
   let coins=d.coins,prize=R.settle(s,d);assert.equal(coins+prize.total,d.coins);assert.equal(R.settle(s,d),null);
   won=prize.pass;d=R.profile(d)
  }
  assert(won,'stage '+i);assert.equal(d.level,(i+1)%30)
 }
 assert.equal(d.open,5);assert.equal(d.season,1)
});
test('cosmetics do not alter physics, no duplicate purchase, profile reload',()=>{
 let d=R.profile({coins:9880,bag:[]}),parts=[8,8,8,8,8,8,0,0,0,0,0,0,0];
 for(let i=0;i<9;i++)assert.equal(R.bill(d,[...Array(6).fill(i),...Array(7).fill(0)]).price,R.prices[i]);
 let first=R.start(14,d);assert(R.wear(d,parts));assert.equal(d.coins,0);assert(R.wear(d,parts));assert(!R.wear(d,[7,...parts.slice(1)]));d=R.profile(d);assert.deepEqual(d.parts,parts);
 let second=R.start(14,d);for(let i=0;i<2100;i++){R.step(first);R.step(second)}
 assert.deepEqual(first.players,second.players);assert.deepEqual(first.boats,second.boats)
});
test('free mode, locked worlds, no idle pay and capped upgrades',()=>{
 let d=R.profile({coins:30000});assert(!R.spec(d,{world:1,r:4}).free);
 for(let i=0;i<7;i++){for(let j=0;j<5;j++)assert(R.buy(d,i));assert(!R.buy(d,i))}
 let s=R.start(0,d);while(s.phase!=='end')R.step(s);assert.equal(R.settle(s,d).total,0);
 s=R.start(2,d,{world:0,r:4});assert.equal(s.players.length,12);s.players[0].inputs=3;s.phase='end';assert(R.settle(s,d).pass);assert.equal(d.level,0)
});
test('all hazards trigger; capsized custom hull rights itself',()=>{
 for(let id=0;id<12;id++){let s=R.start(8);s.plan=[{id,at:1,x:2}];for(let j=0;j<90;j++)R.step(s);assert(s.plan[0].fired)}
 let s=R.start(0);s.boats[0].stress=.999;s.boats[0].r=.4;R.step(s);assert(s.boats[0].flip);assert(s.players[0].wet);
 for(let j=0;j<108;j++)R.step(s);assert.equal(s.boats[0].flip,0);assert.equal(s.players[0].wet,0)
});
