const R=require('../rules.js'),assert=require('node:assert/strict');
const N=Number(process.argv[2]||300);
console.log('level  goal  blue-win%  largest-win%  watch-win%  watch-avg  peak  blue-safe%');
for(let lv=1;lv<=30;lv++){
 const wins=[0,0,0];let best=0,sum=0,safe=0,total=0;
 for(let j=0;j<N;j++)for(let strat=0;strat<3;strat++){
  const s=R.game(lv,j*261013+lv*2719);
  let n=0;
  while(s.phase!=='end'){
   assert(++n<1200);
   if(s.phase==='pick'){
    const left=Math.round((s.cfg.seconds-s.t)/R.step);
    if(s.tick===9)R.select(s,strat===1?s.caps.indexOf(Math.max(...s.caps)):2);
    if(strat===2&&[55,35,22,9].includes(left)){
      const v=R.view(s),pred=v.nums.map((a,k)=>R.score(a+(k===s.seats[0]?0:1),v.caps[k],s.mult[k])+.01*(k===s.seats[0]));
      R.select(s,pred.indexOf(Math.max(...pred)))
    }
   }
   R.tick(s)
  }
  wins[strat]+=Number(s.win);
  if(!strat)for(const b of s.history){total++;safe+=b.gain>0}
  if(strat===2){best=Math.max(best,s.distance);sum+=s.distance}
 }
 console.log(lv,R.config(lv).goal,...wins.map(x=>Math.round(x*100/N)),(sum/N).toFixed(1),best,Math.round(100*safe/total));
 assert(wins[2]>0)
}
