const R=require('../rules.js'),assert=require('node:assert/strict');
for(let level=0;level<30;level++){
 let data=[];
 for(let k of [0,1,1.7]){
 let pass=0,coins=0,peak=0;
 for(let j=0;j<24;j++){
 const d=R.profile({level,levels:Array(4).fill(Math.floor(level/6))}),s=R.start(781+j*13421,d);
 while(s.phase!=='end'){if(k&&s.phase==='race')R.driveAI(s,s.players[0],k);R.step(s)}
 const a=R.settle(s,d);pass+=+a.pass;coins+=a.total;peak+=s.players[0].peak;assert.equal(R.settle(s,d),null)
 }
 data.push([pass,Math.round(coins/24),Math.round(peak/24)])
 }
 console.log(level+1,JSON.stringify(data))
}
