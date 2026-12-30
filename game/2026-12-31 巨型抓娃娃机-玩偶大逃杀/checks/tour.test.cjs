const test=require('node:test'),assert=require('node:assert/strict'),R=require('../rules');
test('20 levels, 8 players, one life, stop on elimination or sole survival',()=>{
 let wins=0;
 for(let l=1;l<=20;l++)for(let seed=1;seed<=10;seed++){
  let s=R.start(seed,l);assert.equal(s.players.length,8);assert.ok(s.players.every(p=>p.hp===1));
  while(s.phase==='race'){assert.ok(s.players[0].hp&&s.out.length<7);R.step(s,[]);assert.ok(s.t<80)}
  assert.equal(new Set(s.out).size,s.out.length);
  if(s.players[0].hp){wins++;assert.equal(s.out.length,7);assert.equal(R.place(s,0),1)}
  else {assert.equal(s.out.at(-1),0);assert.equal(R.place(s,0),9-s.out.length)}
 }
 console.log({wins});assert.ok(wins&&wins<200)
});
test('first catch ends match and cannot revive',()=>{
 const s=R.start();while(s.phase==='race')R.step(s,[0,1,2,3,4,5,6,7]);
 assert.equal(s.players[0].hp,0);assert.equal(R.place(s,0),8);
 const t=s.tick;R.steer(s,0,0,0,2);R.step(s);assert.equal(s.tick,t)
});
test('bear theft eliminates rival and game continues',()=>{
 const s=R.start();R.tutorial(s);R.steer(s,0,0,0,1);for(let j=0;j<30;j++)R.step(s);
 assert.deepEqual(s.out,[7]);assert.equal(s.players[0].perch,2);assert.equal(s.phase,'race')
});
