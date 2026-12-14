import {BUILDINGS} from '../src/data.mjs';
import {createRound,step,BRAINS} from '../src/rules.mjs';
import {HEROES} from '../src/data.mjs';
const n=+(process.argv[2]||10);
const results=HEROES.map(({name},hero)=>{
 let fraction=0,stars=0,games=0,saved=0;
 for (let bi=0;bi<BUILDINGS.length;bi++) for(const brain of [BRAINS.casual,BRAINS.good]) for(let i=0;i<n;i++){
 const r=createRound({bi,hero,seed:1009*bi+17*i+79,brain,up:{}});
 while(!r.over && r.time<210)step(r,1/30);
 if(!r.over)throw Error(name);
 games++;fraction+=r.saved/r.total;stars+=r.result.n;saved+=r.saved;
 }
 return {name,games,pct:+(100*fraction/games).toFixed(2),saved:+(saved/games).toFixed(2),stars:+(stars/games).toFixed(2)};
});
console.table(results.sort((a,b)=>a.pct-b.pct || a.saved-b.saved));
