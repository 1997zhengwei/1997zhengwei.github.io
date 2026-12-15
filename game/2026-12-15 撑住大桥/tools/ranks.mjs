import {ORDER,HEROES} from '../src/data.mjs';
import {createRound,step} from '../src/rules.mjs';
import assert from 'node:assert/strict';
for(const level of [0,3]){
  let prev;
  for(const hero of ORDER){
    const r=createRound({si:4,hero,up:{str:level,rec:level,cd:level}});
    while(r.phase==='intro')step(r,1/60);
    r.sag=.35;r.hero.st=.55;
    step(r,1/60,{hold:true});
    const {sag,hero:{st,cdMax}}=r;
    step(r,1/60,{hold:false});
    const gain=r.hero.st-st;
    const cost=HEROES[hero].cost;
    if(prev)assert(cost>prev.cost && sag<prev.sag && st>prev.st && gain>prev.gain && cdMax<prev.cdMax);
    prev={cost,sag,st,gain,cdMax};
    if(hero===6){
      r.hero.cd=0;r.hero.st=.2;
      step(r,1/60,{power:true});
      assert(r.hero.st>=.7);
    }
  }
}
console.log('PASS: price, lift, endurance, recovery, cooldown, wind bonus');
