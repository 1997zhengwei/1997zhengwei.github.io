const R=require('../rules.js'),assert=require('node:assert/strict'),test=require('node:test');
test('all 30 stages with real race steps and persisted progress',()=>{
 let d=R.profile();for(let level=0;level<30;level++){
  d.levels=Array(4).fill(Math.floor(level/6));
  let won=false;
  for(let j=0;j<120&&!won;j++){
   const s=R.start(781+j*13421,d);
   assert.equal(s.cfg.world,Math.floor(level/5));assert.equal(s.players.length,6+level%5);
   while(s.phase!=='end'){if(s.phase==='race')R.driveAI(s,s.players[0],1);R.step(s)}
   const coins=d.coins,prize=R.settle(s,d);assert.equal(prize.total+coins,d.coins);
   assert.equal(R.settle(s,d),null);won=prize.pass;
   if(!won)assert.equal(d.level,level);
   d=R.profile(d);
  }
  assert(won,'stage '+level);assert.equal(d.level,(level+1)%30)
 }
 assert.equal(d.season,1);assert.equal(d.open,5);assert(d.showcase)
});
test('DIY receipts, retained record recipe and no duplicate costs',()=>{
 let d=R.profile({coins:5880}),set=[6,6,6,6,6,0,0,0,0];
 for(let i=0;i<7;i++)assert.equal(R.bill(d,[i,i,i,i,i,0,0,0,0]).price,R.prices[i]);
 assert(!R.wear(d,[...set.slice(0,8),6]));assert.equal(d.coins,5880);
 assert(R.wear(d,set));assert.equal(d.coins,0);assert(R.wear(d,set));
 let s=R.start(0,d);s.phase='end';R.settle(s,d);assert(R.wear(d,Array(9).fill(0)));
 assert.deepEqual(R.profile(d).showcase,set);assert(!R.wear(d,[-1]))
});
test('no idle win, locked maps, free play and all permanent upgrades',()=>{
 let d=R.profile({coins:7840});assert(!R.spec(d,{world:1,r:2}).free);
 for(let i=0;i<4;i++){for(let j=0;j<5;j++)assert(R.buy(d,i));assert(!R.buy(d,i))}
 assert.equal(d.coins,0);
 let s=R.start(1,d);s.phase='end';assert(!R.settle(s,d).pass);
 s=R.start(2,d,{world:0,r:4});s.players[0].moves=1;s.phase='end';assert(R.settle(s,d).pass);assert.equal(d.level,0)
});
test('tenth player gets gifts and obstacles only once, shield and heavy hits',()=>{
 const s=R.start(2,R.profile({level:4})),p=s.players[9];s.objects=[];p.x=p.tx=4;
 for(let i=0;i<9;i++)s.players[i].tx=s.players[i].x=-4;
 let o={id:9,kind:'gift',x:4,z:.2,used:0};s.objects=[o];R.step(s);assert.equal(o.used,1023);assert(p.bubble||p.fire||p.mag||p.power);
 p.bubble=1;s.objects=[{...o,kind:'glove',used:0,z:.41}];R.step(s);assert.equal(p.bubble,0);assert.equal(p.score,3);
 s.objects=[];let q=s.players[0];q.x=q.tx=p.x-1;q.power=1;p.shield=0;R.steer(s,0,q.x,true);R.step(s);assert.equal(p.score,0);assert.equal(s.objects.filter(o=>o.kind==='drop').length,3)
});
