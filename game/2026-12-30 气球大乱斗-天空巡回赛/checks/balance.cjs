const R=require('../rules.js'),assert=require('node:assert/strict');
for(let world=0;world<5;world++)for(let round=0;round<5;round++){
 let stats=[];
 for(const skill of [0,1,1.5,2.2]){
  let passes=0,pops=0,alive=0,time=0;
  for(let j=0;j<60;j++){
   let d=R.profile({round,world,cups:world,levels:[world,world,world]}),s=R.start(j*11413+9123,d);
   while(s.phase!=='end'){
    if(skill&&s.phase==='fight')R.think(s,s.players[0],skill);
    R.step(s)
   }
   let end=R.settle(s,d);
   assert.equal(s.players.length,round+6);assert.equal(R.settle(s,d),null);
   assert.equal(d.coins,end.total);passes+=+end.pass;pops+=s.players[0].score;alive+=Number(s.players[0].hp>0);time+=s.t
  }
  stats.push([passes,pops/60,time/60].map(x=>+x.toFixed(1)))
 }
 console.log(world*5+round+1,JSON.stringify(stats))
}
