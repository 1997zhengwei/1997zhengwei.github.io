const R=require('../rules.js'),test=require('node:test'),assert=require('node:assert/strict');
test('all five stages wait on results, pay once and cycle into a harder cup',()=>{
 const d=R.profile();
 for(let r=0;r<5;r++){
  const s=R.start(24,d);assert.equal(s.players.length,6+r);
  s.players[0].score=3;s.players[0].earned=24;s.tick=s.cfg.seconds*50-1;
  R.step(s);while(s.phase!=='end')R.step(s);
  const m=R.settle(s,d),balance=d.coins;assert(m.unlock&&m.pass);assert.equal(d.open,r+1);
  for(let i=0;i<200;i++)R.step(s);
  assert.equal(s.phase,'end');assert.equal(R.settle(s,d),null);assert.equal(d.coins,balance)
 }
 assert.equal(d.round,0);assert.equal(d.cups,1);assert(R.spec(d).power>R.spec(R.profile()).power)
});
test('elimination banks hits and holds the stage; idle timeout fails',()=>{
 const d=R.profile({round:3}),s=R.start(24,d);s.players[0].hp=0;s.players[0].earned=40;
 while(s.phase!=='end')R.step(s);
 assert(!R.settle(s,d).pass);assert.equal(d.round,3);assert.equal(d.coins,40);
 assert(!R.qualified(R.start(1,d)))
});
test('first tap pops a balloon and bounty stacks with a knockout',()=>{
 const s=R.start();s.wanted=1;s.players[1].hp=1;R.steer(s,0,0,false,true);
 for(let i=0;i<20;i++)R.step(s);
 assert.equal(s.players[0].score,1);assert.equal(s.players[0].kills,1);
 assert.equal(s.players[0].earned,30)
});
test('shop enforces prices and maximums, locked outfits stay locked',()=>{
 const d=R.profile({coins:2880,look:5});assert.equal(d.look,0);
 for(let i=0;i<3;i++){for(let j=0;j<5;j++)assert(R.buy(d,i));assert(!R.buy(d,i))}
 assert.equal(d.coins,0);assert(!R.buy(R.profile(),1));assert(!R.buy(d,4));
 const s=R.start(1,d),p=s.players[0];R.steer(s,0,0,false,true);
 assert(p.cd<.65);assert.equal(p.guard,5);assert.equal(p.lift,5)
});
test('overdrive removes pickups and changes stage difficulty',()=>{
 const s=R.start(1,R.profile({round:2}));s.tick=50*(s.cfg.seconds-7)-1;
 s.prize={x:0,y:2,until:40};R.step(s);
 assert(s.duel);assert.equal(s.prize,null);assert(s.events.some(e=>e.type==='duel'))
})

test('25 stages and replay with retained maps',()=>{
 let d=R.profile();
 assert(!R.spec(d,{world:4,r:4}).free);
 for(let i=0;i<25;i++){
  const s=R.start(1,d);assert.equal(s.cfg.world*5+s.cfg.r,i);
  s.phase='end';s.players[0].score=3;assert(R.settle(s,d).pass);
  d=R.profile(d);assert.equal(d.unlocked,Math.min(4,Math.floor((i+1)/5)))
 }
 assert.equal(d.world,0);
 const s=R.start(1,d,{world:4,r:3});assert.equal(s.players.length,9);
 s.phase='end';s.players[0].score=2;s.players[0].earned=16;
 assert.equal(R.settle(s,d).total,16);assert.equal(d.round,0);assert.equal(d.world,0)
});
test('old saves, gated gifts, full outfit pricing and ownership',()=>{
 const d=R.profile({look:5,cups:1,coins:4159}),p=[8,7,8,8];
 assert.deepEqual(d.parts,R.preset(5));assert(!R.equip(R.profile(),R.preset(5)));
 assert.equal(R.quote(d,p).total,4160);assert(!R.equip(d,p));assert.equal(d.coins,4159);
 d.coins++;assert(R.equip(d,p));assert(R.equip(d,p));assert.equal(d.coins,0);
 assert.deepEqual(R.profile(d).parts,p);assert(!R.equip(d,[0,0,0,9]));
 for(let i=0;i<6561;i++)assert.equal(R.quote(d,[0,1,2,3].map(j=>Math.floor(i/9**j)%9)).gate,0)
});
