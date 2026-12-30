const R=require('../rules.js');
for(let level=0;level<30;level++){
 let log=[];
 for(let mode=0;mode<3;mode++){
 let wins=0,coins=0,score=0,flips=0;
 for(let j=0;j<12;j++){
 const d=R.profile({level,levels:Array(7).fill(Math.floor(level/6))}),s=R.start(15434+j*1823,d);
 if(s.players.length!==R.counts[level%5])throw Error('count');while(s.phase!=='end'){
 if(mode&&s.phase==='race'&&s.tick%(mode===1?16:7)===0){
 const p=s.players[0];R.think(s,p);if(mode===2&&!p.wet&&!p.stun&&!p.air){let o=R.options(s,p);if(!o.lock&&(o.enemy||o.box))p.act=1}
 }
 R.step(s)
 }
 const x=R.settle(s,d);wins+=+x.pass;coins+=x.total;score+=s.players[0].score;flips+=s.boats[0].flips
 }
 log.push([wins,Math.round(score/12),Math.round(coins/12),flips])
 }
 console.log(level+1,JSON.stringify(log))
}
