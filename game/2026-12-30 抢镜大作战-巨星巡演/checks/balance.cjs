const R=require('../rules.js'),assert=require('assert/strict');
function run(seed,style){
 const s=R.start(seed),p=s.players[0],seen=[];let i=0;
 while(s.phase!=='end'){
  if(s.phase==='print'){R.advancePhoto(s,s.snap);continue}
  if(s.phase==='pick'){
   const slot=p.options.indexOf(9);
   R.select(s,0,slot>=0?slot:seed%3);seen.push(p.options[p.choice])
  }
  let c=R.camera(s),k=style==='idle'?0:3;
  const cmd={x:k*(c.x-p.x),z:k*(c.z-p.z),dash:style==='dash'&&s.left<1.33&&s.left>1.267,jump:style==='jump'&&s.left<.63&&s.left>.54};
  R.tick(s,style==='bots'?{}:{0:cmd});assert(++i<6200)
 }
 assert.equal(s.history.length,9);assert.equal(seen.length,2);
 for(const q of s.players){
  assert.equal(q.score,s.history.reduce((v,r)=>v+r[q.i].points,0));
  assert.equal(q.fans,q.score);assert(Number.isFinite(q.x+q.z))
 }
 let last=s.history.at(-1),prev=s.players.map(q=>q.score-last[q.i].points);
 return [p.score,p.peak,p.peak>=2,p.peak>=5,s.players.every(q=>q.score<=p.score),s.players.some(q=>q.peak>=5),s.history.some(r=>r.some(q=>q.bounty)),Math.max(...prev)-prev[0]>200]
}
for(let style of ['idle','center','dash','jump','bots']){
 let n=+process.argv[2]||60,tot=Array(8).fill(0);
 for(let i=0;i<n;i++)run(i*193731+777,style).forEach((x,j)=>tot[j]+=Number(x));
 console.log(style,n,'score peak 2x 5x win hot bounty behind',tot.map((x,i)=>i<2?+(x/n).toFixed(2):x).join(' '))
}
